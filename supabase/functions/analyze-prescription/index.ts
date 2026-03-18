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

    const { prescription_id, file_url } = await req.json();
    if (!prescription_id || !file_url) {
      return new Response(JSON.stringify({ error: "prescription_id and file_url required" }), { status: 400, headers: corsHeaders });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Download file
    const urlParts = file_url.split("/storage/v1/object/");
    let fileBytes: Uint8Array;

    if (urlParts.length > 1) {
      const pathAfter = urlParts[1].replace(/^(sign|public)\//, "");
      const bucketAndPath = pathAfter.split("/");
      const bucket = bucketAndPath[0];
      const filePath = bucketAndPath.slice(1).join("/");
      const { data: fileData, error: downloadError } = await supabaseAdmin.storage.from(bucket).download(filePath);
      if (downloadError || !fileData) {
        return new Response(JSON.stringify({ error: "Could not download file" }), { status: 400, headers: corsHeaders });
      }
      fileBytes = new Uint8Array(await fileData.arrayBuffer());
    } else {
      const resp = await fetch(file_url);
      fileBytes = new Uint8Array(await resp.arrayBuffer());
    }

    let binary = "";
    const chunkSize = 8192;
    for (let i = 0; i < fileBytes.length; i += chunkSize) {
      const chunk = fileBytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...chunk);
    }
    const base64 = btoa(binary);
    const mimeType = file_url.toLowerCase().includes(".pdf") ? "application/pdf" : "image/jpeg";

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "system",
            content: `Você é um farmacêutico clínico e farmacologista especialista. Analise a prescrição médica com RIGOR ABSOLUTO realizando DUAS tarefas:

## TAREFA 1: EXTRAÇÃO DE MEDICAMENTOS
Para CADA medicamento, extraia com precisão:
1. **medication_name** — Nome comercial E/OU princípio ativo como escrito. Se ambos presentes: "Nome Comercial (Princípio Ativo)". Inclua concentração.
2. **dosage** — Dose EXATA por tomada.
3. **frequency** — Posologia completa com horários e relação com refeições.
4. **duration** — Duração do tratamento. "Uso contínuo" para crônicos, período específico para agudos.
5. **notes** — Instruções especiais.

## TAREFA 2: ANÁLISE FARMACÊUTICA COMPLETA
Realize análise clínica rigorosa incluindo:

1. **adverse_reactions** — Para CADA medicamento, liste as 3-5 reações adversas mais comuns e as reações graves mais relevantes.
2. **drug_interactions** — Identifique TODAS as interações medicamentosas entre os medicamentos prescritos. Classifique cada interação por gravidade (grave, moderada, leve) e explique o mecanismo e a conduta recomendada.
3. **prescription_validity** — Se a prescrição tiver data de validade para compra dos medicamentos (geralmente 30 dias para medicamentos comuns, 30 dias para receita branca, 30 dias para receita azul/B, 30 dias para receita amarela/A, conforme legislação), calcule e informe as datas limite.
4. **clinical_alerts** — Alertas clínicos importantes: doses atípicas, medicamentos de alta vigilância, necessidade de monitoramento laboratorial, contraindicações potenciais.
5. **general_guidance** — Orientações gerais sobre a prescrição como um todo.

REGRAS:
- NÃO omita nenhum medicamento
- NÃO invente informações
- Use português brasileiro (pt-BR) com ortografia PERFEITA
- Seja específico e baseado em evidências farmacológicas`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Extraia TODOS os medicamentos e realize análise farmacêutica completa desta prescrição:" },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_and_analyze_prescription",
              description: "Extrai medicamentos e realiza análise farmacêutica completa",
              parameters: {
                type: "object",
                properties: {
                  medications: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        medication_name: { type: "string" },
                        dosage: { type: "string" },
                        frequency: { type: "string" },
                        duration: { type: "string" },
                        notes: { type: "string" }
                      },
                      required: ["medication_name"],
                      additionalProperties: false
                    }
                  },
                  analysis: {
                    type: "object",
                    properties: {
                      adverse_reactions: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            medication: { type: "string" },
                            common_reactions: { type: "array", items: { type: "string" }, description: "3-5 reações adversas mais comuns" },
                            serious_reactions: { type: "array", items: { type: "string" }, description: "Reações graves relevantes" }
                          },
                          required: ["medication", "common_reactions", "serious_reactions"],
                          additionalProperties: false
                        }
                      },
                      drug_interactions: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            drugs: { type: "string", description: "Par de medicamentos. Ex: 'Losartana + Anti-inflamatório'" },
                            severity: { type: "string", enum: ["grave", "moderada", "leve"] },
                            mechanism: { type: "string", description: "Mecanismo da interação" },
                            recommendation: { type: "string", description: "Conduta recomendada" }
                          },
                          required: ["drugs", "severity", "mechanism", "recommendation"],
                          additionalProperties: false
                        }
                      },
                      prescription_validity: {
                        type: "object",
                        properties: {
                          prescription_date: { type: "string", description: "Data da prescrição se identificada" },
                          validity_days: { type: "number", description: "Dias de validade da receita" },
                          expiry_date: { type: "string", description: "Data limite para compra" },
                          controlled_medications: { type: "array", items: { type: "string" }, description: "Medicamentos controlados identificados" },
                          notes: { type: "string" }
                        },
                        required: ["validity_days", "notes"],
                        additionalProperties: false
                      },
                      clinical_alerts: {
                        type: "array",
                        items: { type: "string" },
                        description: "Alertas clínicos importantes"
                      },
                      general_guidance: { type: "string", description: "Orientações gerais sobre a prescrição" }
                    },
                    required: ["adverse_reactions", "drug_interactions", "prescription_validity", "clinical_alerts", "general_guidance"],
                    additionalProperties: false
                  }
                },
                required: ["medications", "analysis"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_and_analyze_prescription" } }
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      if (aiResponse.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: corsHeaders });
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    let medications: any[] = [];
    let analysis: any = null;

    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      medications = parsed.medications || [];
      analysis = parsed.analysis || null;
    }

    // Insert medication items
    if (medications.length > 0) {
      const inserts = medications.map((m: any) => ({
        prescription_id,
        medication_name: m.medication_name,
        dosage: m.dosage || "",
        frequency: m.frequency || "",
        duration: m.duration || "",
        notes: m.notes || "",
      }));

      const { error: insertError } = await supabaseAdmin.from("prescription_items").insert(inserts);
      if (insertError) console.error("Insert prescription_items error:", insertError);
    }

    // Store analysis in prescription as JSON (using notes-like approach via update)
    if (analysis) {
      // Store analysis as a JSON string in the prescriptions table - we'll use file_url metadata approach
      // Actually, let's return it and store client-side or in a dedicated field
    }

    return new Response(JSON.stringify({ success: true, medications_count: medications.length, medications, analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-prescription error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
