import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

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

// Comprehensive modality list covering all common medical exams
const VALID_MODALITIES = [
  // Radiologia
  "RX",           // Raio-X
  "TC",           // Tomografia Computadorizada
  "RM",           // Ressonância Magnética
  "US",           // Ultrassonografia
  "Mamografia",   // Mamografia
  "Densitometria",// Densitometria Óssea (DEXA)
  "PET-CT",       // Tomografia por Emissão de Pósitrons
  "Cintilografia",// Cintilografia
  "Angiografia",  // Angiografia / Angiotomografia
  // Cardiologia
  "Ecocardiograma",     // Ecocardiograma
  "Teste Ergométrico",  // Teste Ergométrico / Teste de Esforço
  "MAPA",               // Monitorização Ambulatorial da Pressão Arterial
  "Holter",             // Holter 24h
  "Eletrocardiograma",  // ECG
  "Cateterismo",        // Cateterismo Cardíaco
  // Oftalmologia
  "Campimetria",   // Campo Visual Computadorizado
  "Fundoscopia",   // Mapeamento de Retina / Fundoscopia
  "OCT",           // Tomografia de Coerência Óptica
  "Refração",      // Exame de Refração / Prescrição de Óculos
  "Topografia Corneana", // Topografia / Ceratoscopia
  "Tonometria",    // Medida da Pressão Intraocular
  "Paquimetria",   // Espessura da Córnea
  "Biometria Ocular", // Biometria
  // Pneumologia
  "Espirometria",  // Espirometria / Prova de Função Pulmonar
  // Neurologia
  "Eletroneuromiografia", // ENMG
  "Eletroencefalograma",  // EEG
  "Polissonografia",      // Polissonografia
  // Gastroenterologia
  "Endoscopia",    // Endoscopia Digestiva Alta
  "Colonoscopia",  // Colonoscopia
  // Otorrinolaringologia
  "Audiometria",   // Audiometria
  "Impedanciometria", // Impedanciometria
  "Nasofibroscopia",  // Nasofibroscopia / Videolaringoscopia
  // Outros procedimentos diagnósticos
  "Urodinâmica",   // Estudo Urodinâmico
  "Histeroscopia", // Histeroscopia
  "Colposcopia",   // Colposcopia
];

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

    const body = await req.json();
    const exam_id = body.exam_id;
    const fileUrls: string[] = body.file_urls || (body.file_url ? [body.file_url] : []);

    if (!exam_id || fileUrls.length === 0) {
      return new Response(JSON.stringify({ error: "exam_id and file_url(s) required" }), { status: 400, headers: corsHeaders });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Download and encode all files
    const fileContents = await Promise.all(
      fileUrls.map(url => downloadAndEncode(supabaseAdmin, url))
    );

    // Build user content with all files
    const userContent: any[] = [
      { type: "text", text: `Analise este exame/procedimento diagnóstico médico (${fileContents.length} arquivo(s) — analise TODOS como partes do mesmo exame). Extraia o laudo, achados, modalidade e região corporal.` },
    ];
    for (const { base64, mimeType } of fileContents) {
      userContent.push({ type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } });
    }

    const modalityList = VALID_MODALITIES.join('", "');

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
            content: `Você é um classificador rigoroso de exames e procedimentos diagnósticos médicos. Sua tarefa é analisar o documento e:

1. **CLASSIFICAR A MODALIDADE COM RIGOR ABSOLUTO** — esta é sua tarefa mais importante.
   Identifique EXATAMENTE o tipo de exame baseado no conteúdo do documento. As modalidades válidas são:
   "${modalityList}"

   Regras de classificação obrigatórias:
   - Teste de esforço / Teste ergométrico / ECG de esforço → "Teste Ergométrico"
   - Ecocardiograma / Eco Doppler cardíaco → "Ecocardiograma"
   - MAPA / Monitorização Ambulatorial da Pressão Arterial → "MAPA"
   - Holter / ECG de 24h → "Holter"
   - ECG / Eletrocardiograma de repouso → "Eletrocardiograma"
   - Campo visual / Campimetria / Perimetria → "Campimetria"
   - Mapeamento de retina / Fundoscopia / Exame de fundo de olho → "Fundoscopia"
   - Prescrição de óculos / Refração / Acuidade visual → "Refração"
   - OCT / Tomografia de coerência óptica → "OCT"
   - Espirometria / Prova de função pulmonar → "Espirometria"
   - ENMG / Eletroneuromiografia / Eletromiografia / Estudo de condução nervosa → "Eletroneuromiografia"
   - EEG / Eletroencefalograma → "Eletroencefalograma"
   - Polissonografia / Estudo do sono → "Polissonografia"
   - Mamografia → "Mamografia"
   - Densitometria óssea / DEXA / DXA → "Densitometria"
   - PET / PET-CT / PET-SCAN → "PET-CT"
   - Cintilografia → "Cintilografia"
   - Cateterismo / Angioplastia → "Cateterismo"
   - Endoscopia digestiva → "Endoscopia"
   - Colonoscopia → "Colonoscopia"
   - Audiometria → "Audiometria"
   - Impedanciometria → "Impedanciometria"
   - Urodinâmica → "Urodinâmica"
   - Histeroscopia → "Histeroscopia"
   - Colposcopia → "Colposcopia"
   - Nasofibroscopia / Videolaringoscopia → "Nasofibroscopia"
   - Tonometria / Pressão intraocular → "Tonometria"
   - Paquimetria → "Paquimetria"
   - Biometria ocular → "Biometria Ocular"
   - Topografia corneana / Ceratoscopia → "Topografia Corneana"
   - Angiografia / Angiotomografia / Angiorressonância → "Angiografia"
   - Raio-X / Radiografia → "RX"
   - Ultrassonografia / Ecografia → "US"
   - Ressonância magnética / RM → "RM"
   - Tomografia computadorizada / TC / CT → "TC"

   NUNCA classifique como "Outro" se o exame puder ser encaixado em qualquer uma das categorias acima.
   Use "Outro" APENAS como último recurso para exames extremamente raros ou experimentais.

2. **EXTRAIR A REGIÃO CORPORAL** — seja específico (ex: "Coração", "Olhos", "Tórax", "Coluna lombar", "Mamas")

3. **EXTRAIR O LAUDO COMPLETO** — transcreva todo o texto do relatório/laudo

4. **LISTAR OS ACHADOS** — cada achado com severidade (normal, leve, moderado, grave) e localização

Responda SEMPRE em português (pt-BR). Use a ferramenta fornecida para retornar os dados estruturados.`
          },
          { role: "user", content: userContent }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_imaging_report",
              description: "Extrai laudo e achados de exame diagnóstico médico",
              parameters: {
                type: "object",
                properties: {
                  modality: { 
                    type: "string",
                    description: `A modalidade do exame. DEVE ser uma das: ${modalityList}, Outro. Classifique com rigor — evite "Outro" ao máximo.`
                  },
                  body_region: { type: "string", description: "Região corporal examinada (ex: Coração, Olhos, Tórax, Mamas, Coluna lombar)" },
                  report_text: { type: "string", description: "Texto completo do laudo/relatório" },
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

    // Validate modality — if AI returned something not in list, try to normalize
    if (!VALID_MODALITIES.includes(extracted.modality) && extracted.modality !== "Outro") {
      const normalized = extracted.modality.toLowerCase().trim();
      const match = VALID_MODALITIES.find(m => m.toLowerCase() === normalized);
      if (match) {
        extracted.modality = match;
      }
      // else keep what AI returned — it may be a valid custom name
    }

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
