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

    const [patientRes, labExamsRes, labResultsRes, imagingRes, prescriptionsRes, prescItemsRes, appointmentsRes] = await Promise.all([
      supabaseAdmin.from("patients").select("*").eq("id", patient_id).eq("user_id", userId).single(),
      supabaseAdmin.from("lab_exams").select("*").eq("user_id", userId).eq("patient_id", patient_id).eq("status", "analyzed").order("exam_date", { ascending: false }).limit(5),
      supabaseAdmin.from("lab_results").select("*, lab_exams!inner(exam_date, patient_id, user_id)").order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.from("imaging_exams").select("*").eq("user_id", userId).eq("patient_id", patient_id).order("exam_date", { ascending: false }).limit(10),
      supabaseAdmin.from("prescriptions").select("*").eq("user_id", userId).eq("patient_id", patient_id).order("prescription_date", { ascending: false }).limit(5),
      supabaseAdmin.from("prescription_items").select("*, prescriptions!inner(user_id, patient_id)").limit(50),
      supabaseAdmin.from("appointments").select("*").eq("user_id", userId).eq("patient_id", patient_id).order("date_time", { ascending: false }).limit(5),
    ]);

    const patient = patientRes.data;
    const labExams = labExamsRes.data || [];
    const allLabResults = (labResultsRes.data || []).filter((r: any) => r.lab_exams?.user_id === userId && r.lab_exams?.patient_id === patient_id);
    const imagingExams = imagingRes.data || [];
    const prescriptions = prescriptionsRes.data || [];
    const prescItems = (prescItemsRes.data || []).filter((i: any) => i.prescriptions?.user_id === userId && i.prescriptions?.patient_id === patient_id);
    const appointments = appointmentsRes.data || [];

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
        ...f,
        modality: e.modality,
        body_region: e.body_region,
        exam_date: e.exam_date,
      })));

    const summaryPrompt = `Você é uma IA médica especialista em avaliação de saúde. Com base nos dados recentes do paciente, realize duas tarefas:

1. CLASSIFICAÇÃO: Classifique o status de saúde de cada região corporal.
2. RECOMENDAÇÕES: Proponha soluções práticas e acionáveis para os problemas atuais identificados, e também identifique potenciais problemas futuros com medidas preventivas.

REGRA ABSOLUTA DE IDIOMA: Todos os textos DEVEM ser escritos em português brasileiro (pt-BR) com ortografia, gramática e acentuação PERFEITAS. Revise cada frase antes de incluí-la. Exemplos de erros a evitar:
- "discopatia" e não "discoptia"
- "espondilodiscoartrose" e não "espondilodiscoartorze"
- "hipermetropia" e não "hipermetropa"
- "pressórica" e não "pressórica" (confirme acentuação)
- Use termos médicos corretos e verificados

Paciente: ${patient?.full_name || "Desconhecido"}, ${patient?.gender || ""}, Nascimento: ${patient?.birth_date || "desconhecido"}
Condições crônicas: ${patient?.chronic_conditions || "nenhuma"}
Alergias: ${patient?.allergies || "nenhuma"}

Resultados laboratoriais alterados recentes:
${abnormalParams.map((r: any) => `- ${r.parameter_name}: ${r.value} ${r.unit} (ref: ${r.reference_min}-${r.reference_max}, status: ${r.status})`).join("\n") || "Nenhum"}

Achados de exames de imagem recentes:
${imagingFindings.map((f: any) => `- [${f.modality}] ${f.body_region}: ${f.finding} (gravidade: ${f.severity})`).join("\n") || "Nenhum"}

Medicamentos em uso:
${prescItems.slice(0, 20).map((m: any) => `- ${m.medication_name} ${m.dosage} ${m.frequency}`).join("\n") || "Nenhum"}

Consultas recentes: ${appointments.length}

Classifique cada região corporal e forneça recomendações detalhadas. Use a ferramenta fornecida. Escreva TUDO em português brasileiro correto.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: `Você é uma IA médica de avaliação de saúde. Analise os dados do paciente, classifique regiões corporais e forneça recomendações.

REGRA CRÍTICA: Todos os textos DEVEM estar em português brasileiro (pt-BR) com ortografia e gramática PERFEITAS. Verifique cada termo médico antes de incluí-lo. Não cometa erros de digitação ou ortografia.` },
          { role: "user", content: summaryPrompt }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "classify_health_regions",
              description: "Classify health status by body region and provide recommendations",
              parameters: {
                type: "object",
                properties: {
                  overall_status: { type: "string", enum: ["good", "attention", "alert"] },
                  overall_summary: { type: "string", description: "Resumo geral do estado de saúde do paciente em português brasileiro correto" },
                  regions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        region_id: { type: "string", enum: ["head", "chest", "abdomen", "left_arm", "right_arm", "left_leg", "right_leg", "back", "pelvis"] },
                        status: { type: "string", enum: ["normal", "attention", "alert"] },
                        summary: { type: "string", description: "Resumo da região em português" },
                        related_findings: {
                          type: "array",
                          items: { type: "string" }
                        }
                      },
                      required: ["region_id", "status", "summary"],
                      additionalProperties: false
                    }
                  },
                  recommendations: {
                    type: "array",
                    description: "Recomendações práticas para problemas atuais e prevenção de problemas futuros",
                    items: {
                      type: "object",
                      properties: {
                        type: { type: "string", enum: ["current", "preventive"], description: "'current' para problemas existentes, 'preventive' para prevenção futura" },
                        priority: { type: "string", enum: ["high", "medium", "low"] },
                        title: { type: "string", description: "Título curto da recomendação em português" },
                        description: { type: "string", description: "Descrição detalhada da recomendação em português" },
                        category: { type: "string", enum: ["medication", "lifestyle", "exam", "specialist", "diet", "exercise"], description: "Categoria da recomendação" }
                      },
                      required: ["type", "priority", "title", "description", "category"],
                      additionalProperties: false
                    }
                  }
                },
                required: ["overall_status", "overall_summary", "regions", "recommendations"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "classify_health_regions" } }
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
    let healthSummary = { overall_status: "good", overall_summary: "Sem dados suficientes para avaliação.", regions: [], recommendations: [] };

    if (toolCall?.function?.arguments) {
      healthSummary = JSON.parse(toolCall.function.arguments);
    }

    const response = {
      ...healthSummary,
      stats: {
        total_lab_exams: labExams.length,
        total_imaging_exams: imagingExams.length,
        total_prescriptions: prescriptions.length,
        total_appointments: appointments.length,
        abnormal_params: abnormalParams.length,
        total_params: latestByParam.size,
        active_medications: prescItems.length,
      },
      abnormal_params: abnormalParams.map((r: any) => ({
        name: r.parameter_name,
        value: r.value,
        unit: r.unit,
        status: r.status,
      })),
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("health-summary error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
