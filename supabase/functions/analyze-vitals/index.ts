import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// --- Multi-provider AI support (same pattern as ai-assistant) ---
interface ProviderConfig {
  id: string;
  url: string;
  model: string;
  isOpenAICompat: boolean;
  costPer1kInput: number;
  costPer1kOutput: number;
}

// Priority order: Google first, then others, Lovable AI Gateway as last resort
const PROVIDERS: ProviderConfig[] = [
  { id: "google", url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent", model: "gemini-2.0-flash", isOpenAICompat: false, costPer1kInput: 0.0001, costPer1kOutput: 0.0004 },
  { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", model: "llama-3.3-70b-versatile", isOpenAICompat: true, costPer1kInput: 0.00059, costPer1kOutput: 0.00079 },
  { id: "openai", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", isOpenAICompat: true, costPer1kInput: 0.00015, costPer1kOutput: 0.0006 },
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
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 4096, system: systemMsg, messages: userMsgs }),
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
    body: JSON.stringify({ system_instruction: { parts: [{ text: systemMsg }] }, contents }),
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
  if (!provider) return (tokensInput * 0.0001 + tokensOutput * 0.0004) / 1000;
  return (tokensInput * provider.costPer1kInput + tokensOutput * provider.costPer1kOutput) / 1000;
}

async function callAIWithFallback(
  messages: any[],
  apiKeys: Record<string, { key: string; enabled: boolean }>,
  supabaseAdmin: any,
  userId: string,
): Promise<AIResult & { provider: string }> {
  // Try external providers in priority order (Google first)
  for (const provider of PROVIDERS) {
    const config = apiKeys[provider.id];
    if (!config?.key || !config.enabled) continue;
    try {
      console.log(`[analyze-vitals] Trying provider: ${provider.id}`);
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
        user_id: userId, provider: provider.id, model: provider.model,
        prompt_type: "vitals_analysis", tokens_input: result.tokensInput,
        tokens_output: result.tokensOutput, estimated_cost_usd: cost,
      });
      return { ...result, provider: provider.id };
    } catch (e) {
      console.error(`[analyze-vitals] Provider ${provider.id} failed:`, e);
    }
  }

  // Fallback to Lovable AI Gateway
  console.log("[analyze-vitals] Falling back to Lovable AI Gateway");
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("Nenhum provedor de IA disponível. Configure uma API key ou ative o Lovable AI.");

  const result = await callLovableFallback(LOVABLE_API_KEY, messages);
  const cost = estimateCost(null, result.tokensInput, result.tokensOutput);
  await supabaseAdmin.from("ai_usage_log").insert({
    user_id: userId, provider: "lovable", model: "google/gemini-3-flash-preview",
    prompt_type: "vitals_analysis", tokens_input: result.tokensInput,
    tokens_output: result.tokensOutput, estimated_cost_usd: cost,
  });
  return { ...result, provider: "lovable" };
}

// --- Main handler ---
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
    const userId = claimsData.claims.sub;

    const { patient_id } = await req.json();
    if (!patient_id) {
      return new Response(JSON.stringify({ error: "patient_id required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch configured API keys from site_settings
    let apiKeys: Record<string, { key: string; enabled: boolean }> = {};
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
      console.error("[analyze-vitals] Failed to fetch API keys:", e);
    }

    // Fetch vitals data for the last 90 days
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { data: vitals } = await supabaseAdmin
      .from("wearable_vitals")
      .select("metric_type, value, value_secondary, unit, recorded_at, source")
      .eq("user_id", userId)
      .eq("patient_id", patient_id)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true });

    if (!vitals || vitals.length === 0) {
      return new Response(JSON.stringify({ insights: null, message: "Sem dados suficientes para análise." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch patient info
    const { data: patient } = await supabaseAdmin
      .from("patients")
      .select("full_name, birth_date, gender, chronic_conditions, allergies")
      .eq("id", patient_id)
      .single();

    // Group vitals by metric type
    const grouped: Record<string, { values: number[]; dates: string[]; latest: number; unit: string; secondaryValues: (number | null)[] }> = {};
    for (const v of vitals) {
      if (!grouped[v.metric_type]) {
        grouped[v.metric_type] = { values: [], dates: [], latest: v.value, unit: v.unit, secondaryValues: [] };
      }
      grouped[v.metric_type].values.push(v.value);
      grouped[v.metric_type].dates.push(v.recorded_at);
      grouped[v.metric_type].latest = v.value;
      grouped[v.metric_type].secondaryValues.push(v.value_secondary);
    }

    const metricLabels: Record<string, string> = {
      heart_rate: "Frequência Cardíaca", steps: "Passos", sleep_hours: "Horas de Sono",
      sleep_quality: "Qualidade do Sono", sleep_deep: "Sono Profundo", sleep_efficiency: "Eficiência do Sono",
      sleep_bpm: "FC durante Sono", waking_bpm: "FC ao Despertar", sleep_awake: "Tempo Acordado (sono)",
      sleep_spo2: "SpO2 durante Sono", hrv: "Variabilidade da Frequência Cardíaca (HRV)",
      resp_rate: "Frequência Respiratória", weight: "Peso", blood_pressure: "Pressão Arterial",
      spo2: "Saturação de Oxigênio (SpO2)", temperature: "Temperatura Corporal", blood_glucose: "Glicemia",
    };

    const metricSummaries = Object.entries(grouped).map(([type, data]) => {
      const avg = data.values.reduce((a, b) => a + b, 0) / data.values.length;
      const min = Math.min(...data.values);
      const max = Math.max(...data.values);
      const recent7 = data.values.slice(-7);
      const avg7 = recent7.length > 0 ? recent7.reduce((a, b) => a + b, 0) / recent7.length : avg;
      const label = metricLabels[type] || type;
      let summary = `${label} (${data.unit}): ${data.values.length} registros, Média geral: ${avg.toFixed(2)}, Média 7 dias: ${avg7.toFixed(2)}, Mín: ${min.toFixed(2)}, Máx: ${max.toFixed(2)}, Último: ${data.latest}`;
      if (type === "blood_pressure") {
        const secVals = data.secondaryValues.filter((v): v is number => v != null);
        if (secVals.length > 0) {
          const secAvg = secVals.reduce((a, b) => a + b, 0) / secVals.length;
          summary += ` | Diastólica - Média: ${secAvg.toFixed(0)}, Última: ${secVals[secVals.length - 1]}`;
        }
      }
      return summary;
    }).join("\n");

    const sleepMetrics = ["sleep_hours", "sleep_quality", "sleep_deep", "sleep_efficiency", "sleep_bpm", "sleep_awake", "sleep_spo2", "waking_bpm"];
    const heartMetrics = ["heart_rate", "hrv", "resp_rate"];
    const activityMetrics = ["steps"];
    const bodyMetrics = ["weight", "blood_pressure", "spo2", "temperature", "blood_glucose"];
    const metricKeys = Object.keys(grouped);
    const availableCategories: string[] = [];
    if (metricKeys.some(k => sleepMetrics.includes(k))) availableCategories.push("sono");
    if (metricKeys.some(k => heartMetrics.includes(k))) availableCategories.push("cardiovascular");
    if (metricKeys.some(k => activityMetrics.includes(k))) availableCategories.push("atividade física");
    if (metricKeys.some(k => bodyMetrics.includes(k))) availableCategories.push("sinais vitais gerais");

    const patientContext = patient
      ? `Paciente: ${patient.full_name}, Nascimento: ${patient.birth_date || "N/I"}, Sexo: ${patient.gender || "N/I"}, Condições: ${patient.chronic_conditions || "Nenhuma"}, Alergias: ${patient.allergies || "Nenhuma"}`
      : "Paciente não identificado";

    const systemPrompt = `Você é um especialista em medicina e saúde digital. Analise TODOS os dados de saúde do paciente (não apenas sono) e gere um relatório conciso e acionável.

Os dados disponíveis incluem as seguintes categorias: ${availableCategories.join(", ")}.

IMPORTANTE: 
- Você NÃO é um médico. Suas análises são informativas e não substituem consulta médica.
- Analise TODAS as métricas disponíveis, não apenas sono.
- Identifique correlações entre diferentes métricas.
- Para dados do Apple Health, gere insights específicos sobre atividade física, saúde cardiovascular e tendências gerais.

Responda EXATAMENTE no seguinte formato JSON (sem markdown, sem code blocks):
{
  "health_score": <número 0-100>,
  "summary": "<resumo de 2-3 frases>",
  "indicators": [
    { "label": "<nome>", "value": "<valor>", "status": "<good|warning|critical>", "interpretation": "<1 frase>" }
  ],
  "insights": [
    { "title": "<título>", "description": "<2-3 frases>", "category": "<sleep|heart|activity|general>" }
  ],
  "recommendations": ["<recomendação 1>", "<recomendação 2>", "<recomendação 3>"]
}

Gere entre 4-8 indicadores e 4-6 insights. Use linguagem acessível e empática.`;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: `${patientContext}\n\nCATEGORIAS DISPONÍVEIS: ${availableCategories.join(", ")}\n\nDADOS DOS ÚLTIMOS 90 DIAS:\n${metricSummaries}\n\nTotal de registros: ${vitals.length}` },
    ];

    // Call AI with multi-provider fallback
    let aiResult: AIResult & { provider: string };
    try {
      aiResult = await callAIWithFallback(messages, apiKeys, supabaseAdmin, userId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      if (msg === "RATE_LIMIT") {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em instantes." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (msg === "NO_CREDITS") {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Configure uma API key de IA no painel administrativo ou adicione créditos ao Lovable." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw e;
    }

    const content = aiResult.content;
    let insights;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      insights = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      if (insights && !insights.health_score && insights.sleep_score) {
        insights.health_score = insights.sleep_score;
      }
    } catch {
      console.error("[analyze-vitals] Failed to parse AI response:", content);
      insights = null;
    }

    return new Response(JSON.stringify({ insights, provider: aiResult.provider }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-vitals error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
