import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ProviderConfig {
  id: string;
  url: string;
  model: string;
  isOpenAICompat: boolean;
  costPer1kInput: number;
  costPer1kOutput: number;
}

const PROVIDERS: ProviderConfig[] = [
  { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", model: "llama-3.3-70b-versatile", isOpenAICompat: true, costPer1kInput: 0.00059, costPer1kOutput: 0.00079 },
  { id: "openai", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", isOpenAICompat: true, costPer1kInput: 0.00015, costPer1kOutput: 0.0006 },
  { id: "google", url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent", model: "gemini-2.0-flash", isOpenAICompat: false, costPer1kInput: 0.0001, costPer1kOutput: 0.0004 },
  { id: "anthropic", url: "https://api.anthropic.com/v1/messages", model: "claude-3-5-haiku-20241022", isOpenAICompat: false, costPer1kInput: 0.0008, costPer1kOutput: 0.004 },
  { id: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", model: "auto", isOpenAICompat: true, costPer1kInput: 0.001, costPer1kOutput: 0.002 },
];

interface AIResult {
  content: string;
  tokensInput: number;
  tokensOutput: number;
}

async function callOpenAICompat(url: string, apiKey: string, model: string, messages: any[]): Promise<AIResult> {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false }),
  });
  if (!res.ok) throw new Error(`Provider error ${res.status}`);
  const data = await res.json();
  return {
    content: data.choices?.[0]?.message?.content || "",
    tokensInput: data.usage?.prompt_tokens || 0,
    tokensOutput: data.usage?.completion_tokens || 0,
  };
}

async function callAnthropic(apiKey: string, model: string, messages: any[]): Promise<AIResult> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages.filter((m: any) => m.role !== "system").map((m: any) => ({ role: m.role, content: m.content }));

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, max_tokens: 2048, system: systemMsg, messages: userMsgs }),
  });
  if (!res.ok) throw new Error(`Anthropic error ${res.status}`);
  const data = await res.json();
  return {
    content: data.content?.[0]?.text || "",
    tokensInput: data.usage?.input_tokens || 0,
    tokensOutput: data.usage?.output_tokens || 0,
  };
}

async function callGoogle(apiKey: string, messages: any[]): Promise<AIResult> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages.filter((m: any) => m.role !== "system");
  const contents = userMsgs.map((m: any) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemMsg }] },
      contents,
    }),
  });
  if (!res.ok) throw new Error(`Google error ${res.status}`);
  const data = await res.json();
  const usage = data.usageMetadata || {};
  return {
    content: data.candidates?.[0]?.content?.parts?.[0]?.text || "",
    tokensInput: usage.promptTokenCount || 0,
    tokensOutput: usage.candidatesTokenCount || 0,
  };
}

async function callLovableFallback(apiKey: string, messages: any[]): Promise<AIResult> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages, stream: false }),
  });

  if (!res.ok) {
    if (res.status === 429) throw new Error("RATE_LIMIT");
    if (res.status === 402) throw new Error("NO_CREDITS");
    throw new Error(`Lovable gateway error ${res.status}`);
  }
  const data = await res.json();
  return {
    content: data.choices?.[0]?.message?.content || "",
    tokensInput: data.usage?.prompt_tokens || 0,
    tokensOutput: data.usage?.completion_tokens || 0,
  };
}

function estimateCost(provider: ProviderConfig | null, tokensInput: number, tokensOutput: number): number {
  if (!provider) {
    return (tokensInput * 0.0001 + tokensOutput * 0.0004) / 1000;
  }
  return (tokensInput * provider.costPer1kInput + tokensOutput * provider.costPer1kOutput) / 1000;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub;

    const { prompt, currentText, type } = await req.json();

    // These types don't require admin — any authenticated user can use them
    const healthTypes = ["translate", "translate_query", "search_icd", "search_drug", "search_procedure"];
    const requiresAdmin = !healthTypes.includes(type);

    if (requiresAdmin) {
      const { data: hasAdminRole } = await supabaseAuth.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });

      if (!hasAdminRole) {
        return new Response(JSON.stringify({ error: "Admin access required" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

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
{\\"primary\\":\\"HSL_VALUE\\",\\"accent\\":\\"HSL_VALUE\\",\\"background\\":\\"HSL_VALUE\\",\\"foreground\\":\\"HSL_VALUE\\"}
Onde HSL_VALUE é no formato \\"H S% L%\\" (ex: \\"220 70% 35%\\"). Sem explicações, apenas o JSON.`;
    } else if (type === "translate") {
      systemPrompt = `Você é um tradutor médico-farmacêutico profissional. Traduza o texto a seguir do inglês para o português do Brasil.
Mantenha a terminologia técnica médica precisa. Responda APENAS com a tradução, sem explicações ou formatação extra.
Se o texto já estiver em português, retorne-o como está.`;
    } else if (type === "translate_query") {
      systemPrompt = `Você é um tradutor médico-farmacêutico. Traduza o termo ou frase médica a seguir para o inglês.
Se já estiver em inglês, retorne como está. Responda APENAS com a tradução, sem explicações.
Exemplos: "ezetimiba" -> "ezetimibe", "semaglutida e sarcopenia" -> "semaglutide and sarcopenia"`;
    } else if (type === "search_icd") {
      systemPrompt = `Você é um especialista em codificação médica CID-10 e CID-11 (ICD-10/ICD-11).
O usuário vai descrever uma doença, sintoma ou condição. Encontre os códigos CID correspondentes.
Responda APENAS com um JSON válido no formato:
[{"code":"CÓDIGO_CID","description":"Nome da doença em português","chapter":"Capítulo","details":"Breve descrição clínica"}]
Retorne de 1 a 10 resultados mais relevantes. Use códigos CID-10 reais e válidos.
Sempre inclua o código mais específico disponível.`;
    } else if (type === "search_drug") {
      systemPrompt = `Você é um farmacêutico clínico especialista em medicamentos brasileiros e internacionais.
O usuário vai buscar informações sobre um medicamento ou classe terapêutica.
Responda APENAS com um JSON válido no formato:
[{"name":"Nome do medicamento","generic_name":"Princípio ativo","class":"Classe terapêutica","indications":"Indicações principais","contraindications":"Contraindicações","dosage":"Posologia padrão","side_effects":"Efeitos colaterais comuns","reg":"Tipo de receita (MIP/C1/B1/A)"}]
Retorne de 1 a 5 resultados mais relevantes. Use informações farmacológicas precisas.`;
    } else if (type === "search_procedure") {
      systemPrompt = `Você é um especialista em faturamento TISS/ANS e tabela de procedimentos médicos brasileiros.
O usuário vai buscar um procedimento médico. Encontre os códigos TUSS/TISS correspondentes.
Responda APENAS com um JSON válido no formato:
[{"code":"CÓDIGO_TUSS","description":"Nome do procedimento","type":"Tipo (Consulta/Exame laboratorial/Imagem/Procedimento cirúrgico/Cardiologia)","porte":"Porte do procedimento","detail":"Descrição detalhada do procedimento"}]
Retorne de 1 a 10 resultados mais relevantes. Use códigos TUSS reais quando possível.
Se não tiver certeza do código exato, informe o mais próximo e indique na descrição.`;
    }

    const messages = [{ role: "system", content: systemPrompt }];
    if (currentText) {
      messages.push({ role: "user", content: `Texto atual: "${currentText}"\n\nInstrução: ${prompt || "Reescreva de forma mais profissional."}` });
    } else {
      messages.push({ role: "user", content: prompt });
    }

    // Fetch configured API keys from site_settings using service role
    let apiKeys: Record<string, { key: string; enabled: boolean }> = {};
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    try {
      const { data } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", "ai_api_keys")
        .maybeSingle();
      if (data?.value && typeof data.value === "object") {
        apiKeys = data.value as any;
      }
    } catch (e) {
      console.error("Failed to fetch API keys from site_settings:", e);
    }

    // Try external providers in priority order
    for (const provider of PROVIDERS) {
      const config = apiKeys[provider.id];
      if (!config?.key || !config.enabled) continue;

      try {
        console.log(`Trying provider: ${provider.id}`);
        let result: AIResult;

        if (provider.id === "anthropic") {
          result = await callAnthropic(config.key, provider.model, messages);
        } else if (provider.id === "google") {
          result = await callGoogle(config.key, messages);
        } else {
          result = await callOpenAICompat(provider.url, config.key, provider.model, messages);
        }

        const cost = estimateCost(provider, result.tokensInput, result.tokensOutput);
        await supabaseAdmin.from("ai_usage_log").insert({
          user_id: userId,
          provider: provider.id,
          model: provider.model,
          prompt_type: type,
          tokens_input: result.tokensInput,
          tokens_output: result.tokensOutput,
          estimated_cost_usd: cost,
        });

        return new Response(JSON.stringify({ result: result.content, provider: provider.id }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e) {
        console.error(`Provider ${provider.id} failed:`, e);
      }
    }

    // Fallback to Lovable AI Gateway
    console.log("Falling back to Lovable AI Gateway");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured and no external providers available");

    try {
      const result = await callLovableFallback(LOVABLE_API_KEY, messages);
      
      const cost = estimateCost(null, result.tokensInput, result.tokensOutput);
      await supabaseAdmin.from("ai_usage_log").insert({
        user_id: userId,
        provider: "lovable",
        model: "google/gemini-3-flash-preview",
        prompt_type: type,
        tokens_input: result.tokensInput,
        tokens_output: result.tokensOutput,
        estimated_cost_usd: cost,
      });

      return new Response(JSON.stringify({ result: result.content, provider: "lovable" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      if (msg === "RATE_LIMIT") {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em instantes." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (msg === "NO_CREDITS") {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Adicione créditos ao workspace." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw e;
    }
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
