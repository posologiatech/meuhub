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

    const { exam_id, file_url } = await req.json();
    if (!exam_id || !file_url) {
      return new Response(JSON.stringify({ error: "exam_id and file_url required" }), { status: 400, headers: corsHeaders });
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
            content: `You are a medical imaging exam report analyzer. Analyze the imaging exam (X-ray, ultrasound, MRI, CT scan, etc.) and extract:
- modality: the type of exam (RX, US, RM, TC)
- body_region: which body part was examined
- report_text: the full report/findings text
- findings: structured list of key findings

Return structured data using the provided tool.`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze this imaging exam and extract the report, findings, modality and body region:" },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_imaging_report",
              description: "Extract imaging exam report and findings",
              parameters: {
                type: "object",
                properties: {
                  modality: { type: "string", enum: ["RX", "US", "RM", "TC", "Outro"] },
                  body_region: { type: "string" },
                  report_text: { type: "string" },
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
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_imaging_report" } }
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: corsHeaders });
      if (aiResponse.status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: corsHeaders });
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    let extracted = { modality: "Outro", body_region: "", report_text: "", findings: [] };

    if (toolCall?.function?.arguments) {
      extracted = JSON.parse(toolCall.function.arguments);
    }

    // Update exam
    await supabaseAdmin.from("imaging_exams").update({
      modality: extracted.modality,
      body_region: extracted.body_region,
      report_text: extracted.report_text,
      ai_findings: extracted.findings,
    }).eq("id", exam_id);

    return new Response(JSON.stringify({ success: true, ...extracted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-imaging-exam error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
