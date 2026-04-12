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

    const { prescription_id, file_url } = await req.json();
    if (!prescription_id || !file_url) {
      return new Response(JSON.stringify({ error: "prescription_id and file_url required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    // Download file
    const urlParts = file_url.split("/storage/v1/object/");
    let fileBytes: Uint8Array;
    if (urlParts.length > 1) {
      const pathAfter = urlParts[1].replace(/^(sign|public)\//, "");
      const bucketAndPath = pathAfter.split("/");
      const bucket = bucketAndPath[0];
      const filePath = bucketAndPath.slice(1).join("/");
      const { data: fileData, error: downloadError } = await supabaseAdmin.storage.from(bucket).download(filePath);
      if (downloadError || !fileData) return new Response(JSON.stringify({ error: "Could not download file" }), { status: 400, headers: corsHeaders });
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

    const messages = [
      {
        role: "system",
        content: `Você é um farmacêutico clínico e farmacologista especialista. Analise a prescrição médica com RIGOR ABSOLUTO realizando DUAS tarefas:

## TAREFA 1: EXTRAÇÃO DE MEDICAMENTOS
Para CADA medicamento, extraia: medication_name, dosage, frequency, duration, notes.

## TAREFA 2: ANÁLISE FARMACÊUTICA COMPLETA
Realize análise clínica incluindo: adverse_reactions, drug_interactions, prescription_validity, clinical_alerts, general_guidance.

Use português brasileiro (pt-BR) com ortografia PERFEITA.`
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Extraia TODOS os medicamentos e realize análise farmacêutica completa desta prescrição:" },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
        ]
      }
    ];

    const tools = [{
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
                      common_reactions: { type: "array", items: { type: "string" } },
                      serious_reactions: { type: "array", items: { type: "string" } }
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
                      drugs: { type: "string" },
                      severity: { type: "string", enum: ["grave", "moderada", "leve"] },
                      mechanism: { type: "string" },
                      recommendation: { type: "string" }
                    },
                    required: ["drugs", "severity", "mechanism", "recommendation"],
                    additionalProperties: false
                  }
                },
                prescription_validity: {
                  type: "object",
                  properties: {
                    prescription_date: { type: "string" },
                    validity_days: { type: "number" },
                    expiry_date: { type: "string" },
                    controlled_medications: { type: "array", items: { type: "string" } },
                    notes: { type: "string" }
                  },
                  required: ["validity_days", "notes"],
                  additionalProperties: false
                },
                clinical_alerts: { type: "array", items: { type: "string" } },
                general_guidance: { type: "string" }
              },
              required: ["adverse_reactions", "drug_interactions", "prescription_validity", "clinical_alerts", "general_guidance"],
              additionalProperties: false
            }
          },
          required: ["medications", "analysis"],
          additionalProperties: false
        }
      }
    }];
    const toolChoice = { type: "function", function: { name: "extract_and_analyze_prescription" } };

    let extracted: any;
    try {
      extracted = await callAITools(messages, tools, toolChoice, apiKeys, { lovableModel: "google/gemini-2.5-pro" });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }

    const medications = extracted.toolArgs?.medications || [];
    const analysis = extracted.toolArgs?.analysis || null;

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

    return new Response(JSON.stringify({ success: true, medications_count: medications.length, medications, analysis, provider: extracted.provider }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-prescription error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
