import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { fetchApiKeys, streamAI, handleAIError } from "../_shared/ai-providers.ts";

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

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const userId = claimsData.claims.sub;

    const { messages } = await req.json();
    if (!messages || !Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages array required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    // Fetch ALL user health data in parallel
    const [patientsRes, labExamsRes, labResultsRes, imagingRes, prescriptionsRes, prescItemsRes, appointmentsRes, professionalsRes] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("user_id", userId),
      supabaseAdmin.from("lab_exams").select("*").eq("user_id", userId).order("exam_date", { ascending: false }).limit(50),
      supabaseAdmin.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, user_id, exam_type)").limit(500),
      supabaseAdmin.from("imaging_exams").select("*").eq("user_id", userId).order("exam_date", { ascending: false }).limit(50),
      supabaseAdmin.from("prescriptions").select("*").eq("user_id", userId).order("prescription_date", { ascending: false }).limit(20),
      supabaseAdmin.from("prescription_items").select("*, prescriptions!inner(user_id, patient_id, prescription_date)").limit(200),
      supabaseAdmin.from("appointments").select("*").eq("user_id", userId).order("date_time", { ascending: false }).limit(30),
      supabaseAdmin.from("health_professionals").select("*").eq("user_id", userId),
    ]);

    const patients = patientsRes.data || [];
    const labExams = labExamsRes.data || [];
    const allLabResults = (labResultsRes.data || []).filter((r: any) => r.lab_exams?.user_id === userId);
    const imagingExams = imagingRes.data || [];
    const prescriptions = prescriptionsRes.data || [];
    const prescItems = (prescItemsRes.data || []).filter((i: any) => i.prescriptions?.user_id === userId);
    const appointments = appointmentsRes.data || [];
    const professionals = professionalsRes.data || [];

    const patientsSummary = patients.map((p: any) =>
      `Paciente: ${p.full_name}, Sexo: ${p.gender || "N/I"}, Nascimento: ${p.birth_date || "N/I"}, Tipo Sanguíneo: ${p.blood_type || "N/I"}, Condições Crônicas: ${p.chronic_conditions || "Nenhuma"}, Alergias: ${p.allergies || "Nenhuma"}`
    ).join("\n");

    const labSummary = labExams.map((exam: any) => {
      const results = allLabResults.filter((r: any) => r.exam_id === exam.id);
      const resultsText = results.map((r: any) =>
        `  - ${r.parameter_name}: ${r.value} ${r.unit || ""} (ref: ${r.reference_min ?? "?"}-${r.reference_max ?? "?"}, status: ${r.status || "normal"})`
      ).join("\n");
      return `Exame Lab [${exam.exam_date}] Tipo: ${exam.exam_type || "sangue"}, Status: ${exam.status}\n${resultsText || "  Sem resultados"}`;
    }).join("\n\n");

    const imagingSummary = imagingExams.map((e: any) => {
      const findings = Array.isArray(e.ai_findings) ? e.ai_findings : [];
      const findingsText = findings.map((f: any) => `  - ${f.finding} (severidade: ${f.severity})`).join("\n");
      return `Imagem [${e.exam_date}] ${e.modality} - ${e.body_region || "N/I"}\n  Laudo: ${e.report_text || "Sem laudo"}\n${findingsText || "  Sem achados"}`;
    }).join("\n\n");

    const prescSummary = prescriptions.map((p: any) => {
      const items = prescItems.filter((i: any) => i.prescription_id === p.id);
      const itemsText = items.map((i: any) => `  - ${i.medication_name} ${i.dosage || ""} ${i.frequency || ""} ${i.duration || ""}`).join("\n");
      return `Prescrição [${p.prescription_date}]\n${itemsText || "  Sem medicamentos"}`;
    }).join("\n\n");

    const apptSummary = appointments.map((a: any) => {
      const prof = professionals.find((p: any) => p.id === a.professional_id);
      return `Consulta [${a.date_time}] Status: ${a.status}, Clínica: ${a.clinic_name || "N/I"}, Prof: ${prof?.full_name || "N/I"} (${prof?.specialty || ""}), Queixa: ${a.chief_complaint || "N/I"}`;
    }).join("\n");

    const profSummary = professionals.map((p: any) => `Dr(a). ${p.full_name} - ${p.specialty || "N/I"}, CRM: ${p.crm_number || "N/I"}`).join("\n");

    const systemPrompt = `Você é o Oráculo da Saúde, um assistente de IA especializado na saúde pessoal do usuário. Responda sempre em português brasileiro.
IMPORTANTE: Você NÃO é um médico. Sempre lembre que suas respostas são informativas.

=== DADOS DE SAÚDE ===
PACIENTES:\n${patientsSummary || "Nenhum"}
PROFISSIONAIS:\n${profSummary || "Nenhum"}
EXAMES LAB:\n${labSummary || "Nenhum"}
IMAGEM:\n${imagingSummary || "Nenhum"}
PRESCRIÇÕES:\n${prescSummary || "Nenhuma"}
CONSULTAS:\n${apptSummary || "Nenhuma"}
=== FIM ===`;

    const allMessages = [{ role: "system", content: systemPrompt }, ...messages];

    try {
      const { response } = await streamAI(allMessages, apiKeys, { lovableModel: "google/gemini-3-flash-preview" });
      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }
  } catch (e) {
    console.error("health-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
