import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { prompt, currentText, type } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    let systemPrompt = "";
    if (type === "rewrite") {
      systemPrompt = `Você é um assistente de redação profissional para um site educacional do Prof. Sérgio Araújo. 
Reescreva o texto fornecido de forma mais profissional e impactante, mantendo o mesmo sentido. 
Responda APENAS com o texto reescrito, sem explicações ou formatação extra.
O texto deve ser em português do Brasil.`;
    } else if (type === "generate") {
      systemPrompt = `Você é um assistente de redação profissional para um site educacional do Prof. Sérgio Araújo. 
Gere um texto baseado na instrução do usuário. O texto deve ser profissional, conciso e impactante.
Responda APENAS com o texto gerado, sem explicações ou formatação extra.
O texto deve ser em português do Brasil.`;
    } else if (type === "suggest_description") {
      systemPrompt = `Você é um assistente que cria descrições curtas para serviços educacionais. 
Gere uma descrição de no máximo 2 frases para o serviço descrito.
Responda APENAS com a descrição, sem aspas ou formatação extra.
O texto deve ser em português do Brasil.`;
    } else if (type === "suggest_palette") {
      systemPrompt = `Você é um designer especialista em paletas de cores para sites profissionais.
O usuário vai descrever o estilo desejado. Responda APENAS com um JSON válido no formato:
{"primary":"HSL_VALUE","accent":"HSL_VALUE","background":"HSL_VALUE","foreground":"HSL_VALUE"}
Onde HSL_VALUE é no formato "H S% L%" (ex: "220 70% 35%"). Sem explicações, apenas o JSON.`;
    }

    const messages = [
      { role: "system", content: systemPrompt },
    ];

    if (currentText) {
      messages.push({ role: "user", content: `Texto atual: "${currentText}"\n\nInstrução: ${prompt || "Reescreva de forma mais profissional."}` });
    } else {
      messages.push({ role: "user", content: prompt });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em instantes." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Adicione créditos ao workspace." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "Erro no gateway de IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    return new Response(JSON.stringify({ result: content }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
