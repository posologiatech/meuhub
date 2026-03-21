import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const { patient_id } = await req.json();
    if (!patient_id) {
      return new Response(JSON.stringify({ error: "patient_id required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const alerts: any[] = [];
    const now = new Date();

    // 1. Parâmetros laboratoriais fora da faixa
    const { data: labResults } = await supabaseAdmin
      .from("lab_results")
      .select("*, lab_exams!inner(exam_date, patient_id, user_id, status)")
      .order("created_at", { ascending: false })
      .limit(500);

    const patientLabResults = (labResults || []).filter(
      (r: any) => r.lab_exams?.patient_id === patient_id && r.lab_exams?.user_id === user.id && r.lab_exams?.status === "analyzed"
    );

    // Últimos valores por parâmetro
    const latestByParam = new Map<string, any>();
    for (const r of patientLabResults) {
      if (!latestByParam.has(r.parameter_name)) {
        latestByParam.set(r.parameter_name, r);
      }
    }

    for (const [name, result] of latestByParam) {
      if (result.status === "alto" || result.status === "baixo" || result.status === "high" || result.status === "low") {
        const isHigh = result.status === "alto" || result.status === "high";
        const deviation = result.reference_max && result.reference_min
          ? isHigh
            ? ((result.value - result.reference_max) / result.reference_max * 100).toFixed(0)
            : ((result.reference_min - result.value) / result.reference_min * 100).toFixed(0)
          : null;

        let severity = "medium";
        if (deviation && Math.abs(parseFloat(deviation)) > 50) severity = "critical";
        else if (deviation && Math.abs(parseFloat(deviation)) > 25) severity = "high";

        alerts.push({
          user_id: user.id,
          patient_id,
          alert_type: "parameter",
          title: `${name} ${isHigh ? "acima" : "abaixo"} do normal`,
          description: `Valor: ${result.value} ${result.unit || ""} (ref: ${result.reference_min ?? "?"}-${result.reference_max ?? "?"})${deviation ? `. Desvio de ${deviation}%` : ""}`,
          severity,
          related_data: { parameter_name: name, value: result.value, unit: result.unit, exam_date: result.lab_exams?.exam_date },
        });
      }
    }

    // 2. Tendências de piora — verificar se parâmetro piorou nos últimos resultados
    for (const [name, latest] of latestByParam) {
      const allForParam = patientLabResults
        .filter((r: any) => r.parameter_name === name)
        .sort((a: any, b: any) => new Date(b.lab_exams?.exam_date).getTime() - new Date(a.lab_exams?.exam_date).getTime());

      if (allForParam.length >= 3) {
        const values = allForParam.slice(0, 3).map((r: any) => r.value).filter(Boolean);
        if (values.length === 3) {
          const isIncreasing = values[0] > values[1] && values[1] > values[2];
          const isDecreasing = values[0] < values[1] && values[1] < values[2];
          if ((isIncreasing || isDecreasing) && latest.reference_max && latest.reference_min) {
            const inRange = latest.value >= latest.reference_min && latest.value <= latest.reference_max;
            if (!inRange || (isIncreasing && latest.value > latest.reference_max * 0.9) || (isDecreasing && latest.value < latest.reference_min * 1.1)) {
              alerts.push({
                user_id: user.id,
                patient_id,
                alert_type: "trend",
                title: `Tendência de ${isIncreasing ? "aumento" : "queda"} em ${name}`,
                description: `Últimos 3 valores: ${values.reverse().join(" → ")} ${latest.unit || ""}. ${inRange ? "Ainda dentro da faixa, mas próximo do limite." : "Fora da faixa de referência."}`,
                severity: inRange ? "low" : "medium",
                related_data: { parameter_name: name, trend: isIncreasing ? "increasing" : "decreasing", values },
              });
            }
          }
        }
      }
    }

    // 3. Lembretes de exames periódicos
    const { data: lastExams } = await supabaseAdmin
      .from("lab_exams")
      .select("exam_date, exam_type")
      .eq("user_id", user.id)
      .eq("patient_id", patient_id)
      .order("exam_date", { ascending: false })
      .limit(1);

    if (lastExams && lastExams.length > 0) {
      const lastDate = new Date(lastExams[0].exam_date);
      const daysSinceLast = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
      
      // Paciente tem condições crônicas?
      const { data: patient } = await supabaseAdmin
        .from("patients")
        .select("chronic_conditions")
        .eq("id", patient_id)
        .single();

      const hasChronic = patient?.chronic_conditions && patient.chronic_conditions.trim().length > 0;
      const threshold = hasChronic ? 90 : 180; // 3 meses para crônicos, 6 para outros

      if (daysSinceLast > threshold) {
        alerts.push({
          user_id: user.id,
          patient_id,
          alert_type: "exam_reminder",
          title: "Hora de repetir seus exames laboratoriais",
          description: `Último exame de sangue realizado há ${daysSinceLast} dias (${lastExams[0].exam_date}). ${hasChronic ? "Pacientes com condições crônicas devem repetir exames a cada 3 meses." : "Recomenda-se checkup a cada 6 meses."}`,
          severity: daysSinceLast > threshold * 1.5 ? "high" : "medium",
          related_data: { last_exam_date: lastExams[0].exam_date, days_since: daysSinceLast },
        });
      }
    }

    // 4. Vencimento de prescrições
    const { data: prescriptions } = await supabaseAdmin
      .from("prescriptions")
      .select("id, prescription_date, ai_analysis, prescription_items(medication_name, dosage, frequency, duration)")
      .eq("user_id", user.id)
      .eq("patient_id", patient_id)
      .order("prescription_date", { ascending: false })
      .limit(10);

    for (const presc of (prescriptions || [])) {
      const prescDate = new Date(presc.prescription_date);
      const daysSincePresc = Math.floor((now.getTime() - prescDate.getTime()) / (1000 * 60 * 60 * 24));

      // Prescrição com mais de 6 meses — vencida
      if (daysSincePresc > 180) {
        const meds = (presc.prescription_items || []).map((i: any) => i.medication_name).join(", ");
        alerts.push({
          user_id: user.id,
          patient_id,
          alert_type: "prescription_expiry",
          title: "Prescrição possivelmente vencida",
          description: `Prescrição de ${prescDate.toLocaleDateString("pt-BR")} (${daysSincePresc} dias atrás). Medicamentos: ${meds || "não especificados"}. Consulte seu médico para renovação.`,
          severity: daysSincePresc > 365 ? "high" : "medium",
          related_data: { prescription_id: presc.id, prescription_date: presc.prescription_date, days_since: daysSincePresc },
        });
      }
    }

    // 5. Consultas atrasadas
    const { data: lastAppointment } = await supabaseAdmin
      .from("appointments")
      .select("date_time")
      .eq("user_id", user.id)
      .eq("patient_id", patient_id)
      .eq("status", "completed")
      .order("date_time", { ascending: false })
      .limit(1);

    if (lastAppointment && lastAppointment.length > 0) {
      const lastApptDate = new Date(lastAppointment[0].date_time);
      const daysSince = Math.floor((now.getTime() - lastApptDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSince > 365) {
        alerts.push({
          user_id: user.id,
          patient_id,
          alert_type: "appointment_reminder",
          title: "Consulta de rotina em atraso",
          description: `Última consulta realizada há ${daysSince} dias. Recomenda-se pelo menos uma consulta anual de acompanhamento.`,
          severity: daysSince > 540 ? "high" : "medium",
          related_data: { last_appointment_date: lastAppointment[0].date_time, days_since: daysSince },
        });
      }
    }

    // Clear old alerts and insert new ones
    await supabaseAdmin
      .from("health_alerts")
      .delete()
      .eq("user_id", user.id)
      .eq("patient_id", patient_id);

    if (alerts.length > 0) {
      await supabaseAdmin.from("health_alerts").insert(alerts);
    }

    // Fetch the saved alerts with IDs
    const { data: savedAlerts } = await supabaseAdmin
      .from("health_alerts")
      .select("*")
      .eq("user_id", user.id)
      .eq("patient_id", patient_id)
      .order("severity", { ascending: true })
      .order("created_at", { ascending: false });

    return new Response(JSON.stringify({ alerts: savedAlerts || [], total: alerts.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("health-alerts error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
