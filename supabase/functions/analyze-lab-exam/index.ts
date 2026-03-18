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

    // Download file to get base64
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Extract bucket path from URL
    const urlParts = file_url.split("/storage/v1/object/");
    let fileBytes: Uint8Array;

    if (urlParts.length > 1) {
      // Signed/authenticated URL from Supabase storage
      const pathAfter = urlParts[1].replace(/^(sign|public)\//, "");
      const bucketAndPath = pathAfter.split("/");
      const bucket = bucketAndPath[0];
      const filePath = bucketAndPath.slice(1).join("/");
      
      const { data: fileData, error: downloadError } = await supabaseAdmin.storage
        .from(bucket)
        .download(filePath);
      
      if (downloadError || !fileData) {
        console.error("Download error:", downloadError);
        return new Response(JSON.stringify({ error: "Could not download file" }), { status: 400, headers: corsHeaders });
      }
      fileBytes = new Uint8Array(await fileData.arrayBuffer());
    } else {
      // Direct URL
      const resp = await fetch(file_url);
      fileBytes = new Uint8Array(await resp.arrayBuffer());
    }

    // Convert bytes to base64 in chunks to avoid stack overflow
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
            content: `You are a medical lab exam analyzer. Extract ALL biochemical parameters from the lab exam document.
For each parameter found, return: parameter_name, value (numeric), unit, reference_min (numeric), reference_max (numeric), status (one of: "normal", "alto", "baixo").
Return ONLY a JSON array. Example:
[{"parameter_name":"Glicemia","value":95,"unit":"mg/dL","reference_min":70,"reference_max":99,"status":"normal"}]
If you cannot read the document or find no parameters, return an empty array [].`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Extract all biochemical parameters from this lab exam:" },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }
        ],
        tools: [
          {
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
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_lab_results" } }
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, try again later" }), { status: 429, headers: corsHeaders });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required for AI credits" }), { status: 402, headers: corsHeaders });
      }
      const errText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errText);
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    let results: any[] = [];

    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      results = parsed.results || [];
    }

    // Save results to lab_results table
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

    // Update exam status and raw extraction
    await supabaseAdmin.from("lab_exams").update({
      status: "analyzed",
      ai_raw_extraction: results,
    }).eq("id", exam_id);

    return new Response(JSON.stringify({ success: true, results_count: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-lab-exam error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
