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
    const [patientRes, labResultsRes, imagingRes, prescItemsRes, appointmentsRes, healthScoreRes] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", patient_id).eq("user_id", userId).single(),
      supabaseAdmin.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, user_id, status)").order("created_at", { ascending: false }).limit(500),
      supabaseAdmin.from("imaging_exams").select("*, health_professionals(full_name)").eq("user_id", userId).eq("patient_id", patient_id).order("exam_date", { ascending: false }).limit(20),
      supabaseAdmin.from("prescription_items").select("*, prescriptions!inner(user_id, patient_id, prescription_date, ai_analysis)").limit(100),
      supabaseAdmin.from("appointments").select("*, health_professionals(full_name)").eq("user_id", userId).eq("patient_id", patient_id).order("date_time", { ascending: false }).limit(20),
      supabaseAdmin.from("health_scores").select("*").eq("patient_id", patient_id).eq("user_id", userId).order("calculated_at", { ascending: false }).limit(1),
    ]);

    const patient = patientRes.data;
    if (!patient) {
      return new Response(JSON.stringify({ error: "Patient not found" }), { status: 404, headers: corsHeaders });
    }

    const allLabResults = (labResultsRes.data || []).filter((r: any) => r.lab_exams?.user_id === userId && r.lab_exams?.patient_id === patient_id && r.lab_exams?.status === "analyzed");
    const imagingExams = imagingRes.data || [];
    const prescItems = (prescItemsRes.data || []).filter((i: any) => i.prescriptions?.user_id === userId && i.prescriptions?.patient_id === patient_id);
    const appointments = appointmentsRes.data || [];
    const latestScore = (healthScoreRes.data || [])[0] || null;

    // Build latest values per parameter
    const latestByParam = new Map<string, any>();
    for (const r of allLabResults) {
      if (!latestByParam.has(r.parameter_name)) {
        latestByParam.set(r.parameter_name, r);
      }
    }
    const abnormalParams = [...latestByParam.values()].filter((r: any) => r.status !== "normal");

    const imagingFindings = imagingExams
      .filter((e: any) => Array.isArray(e.ai_findings) && e.ai_findings.length > 0)
      .flatMap((e: any) => (e.ai_findings as any[]).map((f: any) => ({
        ...f, modality: e.modality, body_region: e.body_region, exam_date: e.exam_date,
      })));

    const prompt = `Você é um especialista em saúde gerando um RELATÓRIO MÉDICO CONSOLIDADO para que o paciente compartilhe com seu médico antes de uma consulta.

O relatório deve ser COMPLETO, PROFISSIONAL e em PORTUGUÊS BRASILEIRO PERFEITO.

ESTRUTURA DO RELATÓRIO:
1. **IDENTIFICAÇÃO DO PACIENTE**
   - Nome, gênero, data de nascimento, tipo sanguíneo
   - Condições crônicas, alergias

2. **HEALTH SCORE ATUAL**: ${latestScore ? `${latestScore.overall_score}/100` : 'Não calculado'}
   ${latestScore ? `- Cardiovascular: ${latestScore.cardiovascular ?? 'N/A'}, Metabólico: ${latestScore.metabolic ?? 'N/A'}, Renal: ${latestScore.renal ?? 'N/A'}, Hepático: ${latestScore.hepatic ?? 'N/A'}, Hematológico: ${latestScore.hematologic ?? 'N/A'}, Hormonal: ${latestScore.hormonal ?? 'N/A'}` : ''}

3. **EXAMES LABORATORIAIS ALTERADOS** (listar com valores, referências e tendência)
${abnormalParams.map((r: any) => `   - ${r.parameter_name}: ${r.value} ${r.unit} (ref: ${r.reference_min ?? '?'}-${r.reference_max ?? '?'}) — ${r.status}`).join("\n") || "   Nenhum parâmetro alterado"}

4. **EXAMES DE IMAGEM RELEVANTES**
${imagingFindings.map((f: any) => `   - [${f.modality}] ${f.body_region}: ${f.finding} (${f.severity})`).join("\n") || "   Nenhum achado relevante"}

5. **MEDICAMENTOS EM USO**
${prescItems.slice(0, 30).map((m: any) => `   - ${m.medication_name} ${m.dosage || ''} ${m.frequency || ''} ${m.duration || ''}`).join("\n") || "   Nenhum"}

6. **HISTÓRICO DE CONSULTAS RECENTES** (${appointments.length} consultas)

7. **PONTOS DE ATENÇÃO PARA O MÉDICO** — destaque os itens que requerem avaliação imediata

8. **RESUMO EXECUTIVO** — em 3-5 frases, o estado geral do paciente

DADOS DO PACIENTE:
Nome: ${patient.full_name}
Gênero: ${patient.gender || 'Não informado'}
Nascimento: ${patient.birth_date || 'Não informado'}
Tipo sanguíneo: ${patient.blood_type || 'Não informado'}
Condições crônicas: ${patient.chronic_conditions || 'Nenhuma'}
Alergias: ${patient.allergies || 'Nenhuma'}

Gere o relatório usando a ferramenta fornecida. Todo o texto DEVE estar em português brasileiro com ortografia perfeita.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você é um especialista médico que gera relatórios clínicos profissionais em português brasileiro. Use terminologia médica correta e ortografia perfeita." },
          { role: "user", content: prompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "generate_report",
            description: "Generate a structured medical report",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string", description: "Título do relatório" },
                generated_at: { type: "string", description: "Data/hora de geração ISO" },
                patient_summary: { type: "string", description: "Resumo do paciente (nome, dados demográficos)" },
                health_score_section: { type: "string", description: "Seção do Health Score com detalhes por categoria" },
                lab_section: { type: "string", description: "Seção de exames laboratoriais alterados com análise" },
                imaging_section: { type: "string", description: "Seção de achados de imagem" },
                medications_section: { type: "string", description: "Seção de medicamentos em uso com possíveis interações" },
                appointments_section: { type: "string", description: "Seção de histórico de consultas" },
                attention_points: { type: "string", description: "Pontos que requerem atenção imediata do médico" },
                executive_summary: { type: "string", description: "Resumo executivo em 3-5 frases" },
              },
              required: ["title", "patient_summary", "executive_summary", "attention_points"],
              additionalProperties: false,
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "generate_report" } }
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      if (aiResponse.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: corsHeaders });
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    let report = {
      title: "Relatório de Saúde",
      patient_summary: "",
      health_score_section: "",
      lab_section: "",
      imaging_section: "",
      medications_section: "",
      appointments_section: "",
      attention_points: "",
      executive_summary: "",
      generated_at: new Date().toISOString(),
    };

    if (toolCall?.function?.arguments) {
      report = { ...report, ...JSON.parse(toolCall.function.arguments) };
    }

    return new Response(JSON.stringify(report), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-health-report error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
