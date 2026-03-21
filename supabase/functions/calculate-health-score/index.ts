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

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const userId = claimsData.claims.sub;

    const { patient_id } = await req.json();
    if (!patient_id) {
      return new Response(JSON.stringify({ error: "patient_id required" }), { status: 400, headers: corsHeaders });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch all patient data
    const [patientRes, labResultsRes, imagingRes, prescItemsRes, appointmentsRes] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", patient_id).eq("user_id", userId).single(),
      supabaseAdmin.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, user_id, status)").order("created_at", { ascending: false }).limit(500),
      supabaseAdmin.from("imaging_exams").select("*").eq("user_id", userId).eq("patient_id", patient_id).order("exam_date", { ascending: false }).limit(20),
      supabaseAdmin.from("prescription_items").select("*, prescriptions!inner(user_id, patient_id)").limit(100),
      supabaseAdmin.from("appointments").select("*").eq("user_id", userId).eq("patient_id", patient_id).order("date_time", { ascending: false }).limit(10),
    ]);

    const patient = patientRes.data;
    const allLabResults = (labResultsRes.data || []).filter((r: any) => r.lab_exams?.user_id === userId && r.lab_exams?.patient_id === patient_id && r.lab_exams?.status === "analyzed");
    const imagingExams = imagingRes.data || [];
    const prescItems = (prescItemsRes.data || []).filter((i: any) => i.prescriptions?.user_id === userId && i.prescriptions?.patient_id === patient_id);
    const appointments = appointmentsRes.data || [];

    // Build latest values per parameter
    const latestByParam = new Map<string, any>();
    for (const r of allLabResults) {
      if (!latestByParam.has(r.parameter_name)) {
        latestByParam.set(r.parameter_name, r);
      }
    }

    const abnormalParams = [...latestByParam.values()].filter((r: any) => r.status !== "normal");
    const totalParams = latestByParam.size;

    const imagingFindings = imagingExams
      .filter((e: any) => Array.isArray(e.ai_findings) && e.ai_findings.length > 0)
      .flatMap((e: any) => (e.ai_findings as any[]).map((f: any) => ({
        ...f, modality: e.modality, body_region: e.body_region, exam_date: e.exam_date,
      })));

    const prompt = `Você é uma IA médica especialista em avaliação quantitativa de saúde. Calcule um Health Score de 0 a 100 para o paciente, e scores parciais (0-100) para cada categoria clínica.

CRITÉRIOS DE PONTUAÇÃO:
- 90-100: Excelente — todos os parâmetros normais, sem achados preocupantes
- 75-89: Bom — poucos parâmetros levemente alterados, sem risco imediato
- 60-74: Atenção — parâmetros moderadamente alterados, necessita acompanhamento
- 40-59: Preocupante — múltiplos parâmetros alterados ou achados significativos
- 0-39: Crítico — valores muito fora da faixa ou condições graves

CATEGORIAS (score 0-100 cada):
- cardiovascular: Baseado em colesterol, triglicerídeos, pressão, achados cardíacos em imagem
- metabolic: Glicose, hemoglobina glicada, insulina, curva glicêmica
- renal: Creatinina, ureia, ácido úrico, TFG, achados renais
- hepatic: TGO/AST, TGP/ALT, GGT, bilirrubinas, fosfatase alcalina
- hematologic: Hemograma completo — hemácias, leucócitos, plaquetas, etc
- hormonal: TSH, T3, T4, hormônios sexuais, vitamina D
- immunologic: PCR, VHS, imunoglobulinas, leucograma
- nutritional: Ferro, ferritina, vitaminas, cálcio, magnésio, proteínas

Se não houver dados suficientes para uma categoria, atribua null.

DADOS DO PACIENTE:
Nome: ${patient?.full_name || "Desconhecido"}
Gênero: ${patient?.gender || "não informado"}
Nascimento: ${patient?.birth_date || "desconhecido"}
Condições crônicas: ${patient?.chronic_conditions || "nenhuma"}
Alergias: ${patient?.allergies || "nenhuma"}

RESULTADOS LABORATORIAIS (${totalParams} parâmetros, ${abnormalParams.length} alterados):
${[...latestByParam.values()].map((r: any) => `- ${r.parameter_name}: ${r.value} ${r.unit} (ref: ${r.reference_min ?? '?'}-${r.reference_max ?? '?'}, status: ${r.status})`).join("\n") || "Nenhum resultado disponível"}

ACHADOS DE IMAGEM:
${imagingFindings.map((f: any) => `- [${f.modality}] ${f.body_region}: ${f.finding} (gravidade: ${f.severity})`).join("\n") || "Nenhum"}

MEDICAMENTOS EM USO:
${prescItems.slice(0, 30).map((m: any) => `- ${m.medication_name} ${m.dosage || ''} ${m.frequency || ''}`).join("\n") || "Nenhum"}

Total de consultas recentes: ${appointments.length}

Calcule os scores com base nos dados disponíveis. Forneça também uma breve justificativa para cada categoria e para o score geral. Escreva tudo em português brasileiro correto.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você é uma IA médica de avaliação quantitativa de saúde. Calcule o Health Score do paciente com base nos dados clínicos. Escreva tudo em português brasileiro correto." },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "calculate_health_score",
            description: "Calculate and return the patient health score with category breakdown",
            parameters: {
              type: "object",
              properties: {
                overall_score: { type: "integer", description: "Score geral de 0 a 100" },
                overall_justification: { type: "string", description: "Justificativa breve do score geral em português" },
                cardiovascular: { type: "integer", description: "Score cardiovascular 0-100 ou null", nullable: true },
                cardiovascular_detail: { type: "string", description: "Justificativa cardiovascular", nullable: true },
                metabolic: { type: "integer", nullable: true },
                metabolic_detail: { type: "string", nullable: true },
                renal: { type: "integer", nullable: true },
                renal_detail: { type: "string", nullable: true },
                hepatic: { type: "integer", nullable: true },
                hepatic_detail: { type: "string", nullable: true },
                hematologic: { type: "integer", nullable: true },
                hematologic_detail: { type: "string", nullable: true },
                hormonal: { type: "integer", nullable: true },
                hormonal_detail: { type: "string", nullable: true },
                immunologic: { type: "integer", nullable: true },
                immunologic_detail: { type: "string", nullable: true },
                nutritional: { type: "integer", nullable: true },
                nutritional_detail: { type: "string", nullable: true },
              },
              required: ["overall_score", "overall_justification"],
              additionalProperties: false,
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "calculate_health_score" } }
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      if (aiResponse.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: corsHeaders });
      const errText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errText);
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    let scores = {
      overall_score: 50,
      overall_justification: "Dados insuficientes para avaliação completa.",
      cardiovascular: null, cardiovascular_detail: null,
      metabolic: null, metabolic_detail: null,
      renal: null, renal_detail: null,
      hepatic: null, hepatic_detail: null,
      hematologic: null, hematologic_detail: null,
      hormonal: null, hormonal_detail: null,
      immunologic: null, immunologic_detail: null,
      nutritional: null, nutritional_detail: null,
    };

    if (toolCall?.function?.arguments) {
      scores = { ...scores, ...JSON.parse(toolCall.function.arguments) };
    }

    // Save to database
    const { error: insertError } = await supabaseAdmin.from("health_scores").insert({
      user_id: userId,
      patient_id,
      overall_score: scores.overall_score,
      cardiovascular: scores.cardiovascular,
      metabolic: scores.metabolic,
      renal: scores.renal,
      hepatic: scores.hepatic,
      hematologic: scores.hematologic,
      hormonal: scores.hormonal,
      immunologic: scores.immunologic,
      nutritional: scores.nutritional,
      details: {
        overall_justification: scores.overall_justification,
        cardiovascular_detail: scores.cardiovascular_detail,
        metabolic_detail: scores.metabolic_detail,
        renal_detail: scores.renal_detail,
        hepatic_detail: scores.hepatic_detail,
        hematologic_detail: scores.hematologic_detail,
        hormonal_detail: scores.hormonal_detail,
        immunologic_detail: scores.immunologic_detail,
        nutritional_detail: scores.nutritional_detail,
      },
    });

    if (insertError) console.error("Insert health_scores error:", insertError);

    // Fetch history for chart
    const { data: history } = await supabaseAdmin
      .from("health_scores")
      .select("overall_score, cardiovascular, metabolic, renal, hepatic, hematologic, hormonal, immunologic, nutritional, calculated_at")
      .eq("patient_id", patient_id)
      .eq("user_id", userId)
      .order("calculated_at", { ascending: true })
      .limit(20);

    return new Response(JSON.stringify({ ...scores, history: history || [] }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("calculate-health-score error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
