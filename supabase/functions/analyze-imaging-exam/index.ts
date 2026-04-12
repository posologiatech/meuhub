import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { fetchApiKeys, callAITools, handleAIError } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function downloadAndEncode(supabaseAdmin: any, fileUrl: string): Promise<{ base64: string; mimeType: string }> {
  const urlParts = fileUrl.split("/storage/v1/object/");
  let fileBytes: Uint8Array;
  if (urlParts.length > 1) {
    const pathAfter = urlParts[1].replace(/^(sign|public)\//, "");
    const bucketAndPath = pathAfter.split("/");
    const bucket = bucketAndPath[0];
    const filePath = bucketAndPath.slice(1).join("/");
    const { data: fileData, error: downloadError } = await supabaseAdmin.storage.from(bucket).download(filePath);
    if (downloadError || !fileData) throw new Error("Could not download file");
    fileBytes = new Uint8Array(await fileData.arrayBuffer());
  } else {
    const resp = await fetch(fileUrl);
    fileBytes = new Uint8Array(await resp.arrayBuffer());
  }
  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < fileBytes.length; i += chunkSize) {
    const chunk = fileBytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const base64 = btoa(binary);
  const mimeType = fileUrl.toLowerCase().includes(".pdf") ? "application/pdf" : "image/jpeg";
  return { base64, mimeType };
}

const VALID_MODALITIES = [
  "RX","TC","RM","US","Mamografia","Densitometria","PET-CT","Cintilografia","Angiografia",
  "Ecocardiograma","Teste Ergométrico","MAPA","Holter","Eletrocardiograma","Cateterismo",
  "Campimetria","Fundoscopia","OCT","Refração","Topografia Corneana","Tonometria","Paquimetria","Biometria Ocular",
  "Espirometria","Eletroneuromiografia","Eletroencefalograma","Polissonografia",
  "Endoscopia","Colonoscopia","Audiometria","Impedanciometria","Nasofibroscopia",
  "Urodinâmica","Histeroscopia","Colposcopia",
];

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

    const body = await req.json();
    const exam_id = body.exam_id;
    const fileUrls: string[] = body.file_urls || (body.file_url ? [body.file_url] : []);
    if (!exam_id || fileUrls.length === 0) {
      return new Response(JSON.stringify({ error: "exam_id and file_url(s) required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    const fileContents = await Promise.all(fileUrls.map(url => downloadAndEncode(supabaseAdmin, url)));
    const userContent: any[] = [
      { type: "text", text: `Analise este exame/procedimento diagnóstico médico (${fileContents.length} arquivo(s)). Extraia o laudo, achados, modalidade e região corporal.` },
    ];
    for (const { base64, mimeType } of fileContents) {
      userContent.push({ type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } });
    }

    const modalityList = VALID_MODALITIES.join('", "');
    const messages = [
      {
        role: "system",
        content: `Você é um classificador rigoroso de exames e procedimentos diagnósticos médicos. Classifique a MODALIDADE com rigor absoluto usando uma das: "${modalityList}", Outro. Extraia região corporal, laudo completo e achados. Responda em português (pt-BR).`
      },
      { role: "user", content: userContent }
    ];

    const tools = [{
      type: "function",
      function: {
        name: "extract_imaging_report",
        description: "Extrai laudo e achados de exame diagnóstico médico",
        parameters: {
          type: "object",
          properties: {
            modality: { type: "string", description: `Modalidade do exame. Deve ser uma das: ${modalityList}, Outro.` },
            body_region: { type: "string", description: "Região corporal examinada" },
            report_text: { type: "string", description: "Texto completo do laudo" },
            findings: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  finding: { type: "string" },
                  severity: { type: "string", enum: ["normal", "leve", "moderado", "grave"] },
                  location: { type: "string" }
                },
                required: ["finding", "severity"],
                additionalProperties: false
              }
            }
          },
          required: ["modality", "body_region", "report_text", "findings"],
          additionalProperties: false
        }
      }
    }];
    const toolChoice = { type: "function", function: { name: "extract_imaging_report" } };

    let extracted: any;
    try {
      extracted = await callAITools(messages, tools, toolChoice, apiKeys, { lovableModel: "google/gemini-2.5-pro" });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }

    const result = extracted.toolArgs || { modality: "Outro", body_region: "", report_text: "", findings: [] };

    if (!VALID_MODALITIES.includes(result.modality) && result.modality !== "Outro") {
      const match = VALID_MODALITIES.find(m => m.toLowerCase() === result.modality?.toLowerCase()?.trim());
      if (match) result.modality = match;
    }

    await supabaseAdmin.from("imaging_exams").update({
      modality: result.modality,
      body_region: result.body_region,
      report_text: result.report_text,
      ai_findings: result.findings,
    }).eq("id", exam_id);

    return new Response(JSON.stringify({ success: true, ...result, provider: extracted.provider }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-imaging-exam error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
