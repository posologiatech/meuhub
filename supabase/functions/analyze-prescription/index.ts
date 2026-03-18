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
            content: `Você é um farmacêutico clínico especialista em análise de prescrições médicas. Analise o documento com RIGOR ABSOLUTO e extraia TODOS os medicamentos prescritos.

Para CADA medicamento, você DEVE extrair com precisão:

1. **medication_name** — Nome comercial E/OU princípio ativo exatamente como escrito na prescrição.
   - Se ambos estiverem presentes, use o formato: "Nome Comercial (Princípio Ativo)"
   - Ex: "Glifage XR (Metformina)", "Puran T4 (Levotiroxina)"
   - Inclua a concentração/apresentação se disponível: "Losartana 50mg", "Metformina 850mg"

2. **dosage** — Dose EXATA por tomada conforme prescrito.
   - Ex: "1 comprimido", "50mg", "10 gotas", "1 ampola", "2,5ml"
   - Se houver dosagem escalonada, detalhe: "Semana 1: 25mg; Semana 2: 50mg"

3. **frequency** — Frequência/posologia EXATA.
   - Ex: "1x ao dia pela manhã", "12/12h", "8/8h", "2x ao dia (manhã e noite)"
   - Se tiver horário específico: "1x ao dia às 22h", "Em jejum pela manhã"
   - Inclua relação com refeições: "30min antes do café", "Após o almoço"

4. **duration** — Duração do tratamento.
   - Ex: "Uso contínuo", "7 dias", "30 dias", "Por 3 meses", "Até retorno"
   - Se não especificado explicitamente mas parecer contínuo (anti-hipertensivos, hormônios, etc): "Uso contínuo"
   - Se não especificado e parecer agudo (antibiótico, anti-inflamatório): "Conforme prescrição"

5. **notes** — Instruções especiais, avisos ou observações.
   - Ex: "Tomar com alimento", "Não mastigar", "Manter refrigerado"
   - Inclua interações ou restrições mencionadas
   - Se nenhuma nota, retorne string vazia ""

REGRAS DE RIGOR:
- NÃO omita nenhum medicamento, mesmo que pareça repetido
- NÃO invente informações que não estejam no documento
- Se um campo não for legível ou não estiver presente, coloque "Ilegível" ou ""
- Diferencie entre nomes comerciais e genéricos quando possível
- Medicamentos tópicos (cremes, colírios, pomadas) também devem ser extraídos
- Suplementos e vitaminas prescritos também devem ser incluídos
- Respeite a grafia original da prescrição

Responda SEMPRE em português (pt-BR).`
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Extraia TODOS os medicamentos desta prescrição médica com máximo rigor e detalhamento:" },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_medications",
              description: "Extrai medicamentos de prescrição médica com rigor farmacêutico",
              parameters: {
                type: "object",
                properties: {
                  medications: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        medication_name: { type: "string", description: "Nome do medicamento com concentração. Ex: 'Losartana 50mg', 'Glifage XR 500mg (Metformina)'" },
                        dosage: { type: "string", description: "Dose por tomada. Ex: '1 comprimido', '50mg', '10 gotas'" },
                        frequency: { type: "string", description: "Posologia completa. Ex: '1x ao dia pela manhã', '12/12h', '8/8h após refeições'" },
                        duration: { type: "string", description: "Duração. Ex: 'Uso contínuo', '7 dias', '30 dias'" },
                        notes: { type: "string", description: "Observações especiais. Ex: 'Tomar em jejum', 'Não mastigar'" }
                      },
                      required: ["medication_name"],
                      additionalProperties: false
                    }
                  }
                },
                required: ["medications"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "extract_medications" } }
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

    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      medications = parsed.medications || [];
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

    return new Response(JSON.stringify({ success: true, medications_count: medications.length, medications }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-prescription error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
