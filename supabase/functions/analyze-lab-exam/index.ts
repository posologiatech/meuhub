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
      { type: "text", text: `Extract all biochemical parameters from this lab exam (${fileContents.length} file(s) — analyze ALL files as parts of the same exam):` },
    ];
    for (const { base64, mimeType } of fileContents) {
      userContent.push({ type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } });
    }

    const messages = [
      {
        role: "system",
        content: `You are a medical lab exam analyzer. Extract ALL biochemical parameters from the lab exam document(s).
Multiple files may represent different pages or sections of the same exam — analyze ALL of them together.
For each parameter found, return: parameter_name, value (numeric), unit, reference_min (numeric), reference_max (numeric), status (one of: "normal", "alto", "baixo").
Return ONLY a JSON array. If you cannot read the document or find no parameters, return an empty array [].`
      },
      { role: "user", content: userContent }
    ];

    const tools = [{
      type: "function",
      function: {
        name: "extract_lab_results",
        description: "Extract lab exam parameters",
        parameters: {
          type: "object",
          properties: {
            results: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  parameter_name: { type: "string" },
                  value: { type: "number" },
                  unit: { type: "string" },
                  reference_min: { type: "number" },
                  reference_max: { type: "number" },
                  status: { type: "string", enum: ["normal", "alto", "baixo"] }
                },
                required: ["parameter_name", "value", "unit", "status"],
                additionalProperties: false
              }
            }
          },
          required: ["results"],
          additionalProperties: false
        }
      }
    }];
    const toolChoice = { type: "function", function: { name: "extract_lab_results" } };

    let extracted: any;
    try {
      extracted = await callAITools(messages, tools, toolChoice, apiKeys, { lovableModel: "google/gemini-2.5-pro" });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }

    const results = extracted.toolArgs?.results || [];

    if (results.length > 0) {
      const inserts = results.map((r: any) => ({
        exam_id,
        parameter_name: r.parameter_name,
        value: r.value,
        unit: r.unit || "",
        reference_min: r.reference_min ?? null,
        reference_max: r.reference_max ?? null,
        status: r.status || "normal",
      }));
      const { error: insertError } = await supabaseAdmin.from("lab_results").insert(inserts);
      if (insertError) console.error("Insert lab_results error:", insertError);
    }

    await supabaseAdmin.from("lab_exams").update({ status: "analyzed", ai_raw_extraction: results }).eq("id", exam_id);

    return new Response(JSON.stringify({ success: true, results_count: results.length, results, provider: extracted.provider }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-lab-exam error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
