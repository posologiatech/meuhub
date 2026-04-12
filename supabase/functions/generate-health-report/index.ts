import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { fetchApiKeys, callAITools, handleAIError } from "../_shared/ai-providers.ts";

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

    const { patient_id } = await req.json();
    if (!patient_id) {
      return new Response(JSON.stringify({ error: "patient_id required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    const [patientRes, labResultsRes, imagingRes, prescItemsRes, appointmentsRes, healthScoreRes] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", patient_id).eq("user_id", userId).single(),
      supabaseAdmin.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, user_id, status)").order("created_at", { ascending: false }).limit(500),
      supabaseAdmin.from("imaging_exams").select("*, health_professionals(full_name)").eq("user_id", userId).eq("patient_id", patient_id).order("exam_date", { ascending: false }).limit(20),
      supabaseAdmin.from("prescription_items").select("*, prescriptions!inner(user_id, patient_id, prescription_date, ai_analysis)").limit(100),
      supabaseAdmin.from("appointments").select("*, health_professionals(full_name)").eq("user_id", userId).eq("patient_id", patient_id).order("date_time", { ascending: false }).limit(20),
      supabaseAdmin.from("health_scores").select("*").eq("patient_id", patient_id).eq("user_id", userId).order("calculated_at", { ascending: false }).limit(1),
    ]);

    const patient = patientRes.data;
    if (!patient) return new Response(JSON.stringify({ error: "Patient not found" }), { status: 404, headers: corsHeaders });

    const allLabResults = (labResultsRes.data || []).filter((r: any) => r.lab_exams?.user_id === userId && r.lab_exams?.patient_id === patient_id && r.lab_exams?.status === "analyzed");
    const imagingExams = imagingRes.data || [];
    const prescItems = (prescItemsRes.data || []).filter((i: any) => i.prescriptions?.user_id === userId && i.prescriptions?.patient_id === patient_id);
    const appointments = appointmentsRes.data || [];
    const latestScore = (healthScoreRes.data || [])[0] || null;

    const latestByParam = new Map<string, any>();
    for (const r of allLabResults) { if (!latestByParam.has(r.parameter_name)) latestByParam.set(r.parameter_name, r); }
    const abnormalParams = [...latestByParam.values()].filter((r: any) => r.status !== "normal");
    const imagingFindings = imagingExams
      .filter((e: any) => Array.isArray(e.ai_findings) && e.ai_findings.length > 0)
      .flatMap((e: any) => (e.ai_findings as any[]).map((f: any) => ({ ...f, modality: e.modality, body_region: e.body_region, exam_date: e.exam_date })));

    const prompt = `Gere um RELATÓRIO MÉDICO CONSOLIDADO em PORTUGUÊS BRASILEIRO PERFEITO.

PACIENTE: ${patient.full_name}, ${patient.gender || 'N/I'}, Nasc: ${patient.birth_date || 'N/I'}, Sangue: ${patient.blood_type || 'N/I'}
Condições: ${patient.chronic_conditions || 'Nenhuma'}, Alergias: ${patient.allergies || 'Nenhuma'}
HEALTH SCORE: ${latestScore ? `${latestScore.overall_score}/100` : 'Não calculado'}

EXAMES ALTERADOS:
${abnormalParams.map((r: any) => `- ${r.parameter_name}: ${r.value} ${r.unit} (ref: ${r.reference_min ?? '?'}-${r.reference_max ?? '?'}) — ${r.status}`).join("\n") || "Nenhum"}

IMAGEM:
${imagingFindings.map((f: any) => `- [${f.modality}] ${f.body_region}: ${f.finding} (${f.severity})`).join("\n") || "Nenhum"}

MEDICAMENTOS:
${prescItems.slice(0, 30).map((m: any) => `- ${m.medication_name} ${m.dosage || ''} ${m.frequency || ''}`).join("\n") || "Nenhum"}

CONSULTAS: ${appointments.length}`;

    const messages = [
      { role: "system", content: "Você é um especialista médico que gera relatórios clínicos profissionais em português brasileiro." },
      { role: "user", content: prompt }
    ];

    const tools = [{
      type: "function",
      function: {
        name: "generate_report",
        description: "Generate a structured medical report",
        parameters: {
          type: "object",
          properties: {
            title: { type: "string" },
            generated_at: { type: "string" },
            patient_summary: { type: "string" },
            health_score_section: { type: "string" },
            lab_section: { type: "string" },
            imaging_section: { type: "string" },
            medications_section: { type: "string" },
            appointments_section: { type: "string" },
            attention_points: { type: "string" },
            executive_summary: { type: "string" },
          },
          required: ["title", "patient_summary", "executive_summary", "attention_points"],
          additionalProperties: false,
        }
      }
    }];
    const toolChoice = { type: "function", function: { name: "generate_report" } };

    let extracted: any;
    try {
      extracted = await callAITools(messages, tools, toolChoice, apiKeys, { lovableModel: "google/gemini-2.5-flash" });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }

    const report = {
      title: "Relatório de Saúde", patient_summary: "", health_score_section: "",
      lab_section: "", imaging_section: "", medications_section: "",
      appointments_section: "", attention_points: "", executive_summary: "",
      generated_at: new Date().toISOString(),
      ...extracted.toolArgs,
    };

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
