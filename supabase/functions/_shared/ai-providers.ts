/**
 * Shared AI Provider Module
 * Priority: Google → Groq → OpenAI → Anthropic → OpenRouter → Lovable AI Gateway (fallback)
 */

export interface ProviderConfig {
  id: string;
  model: string;
  costPer1kInput: number;
  costPer1kOutput: number;
}

export const PROVIDERS_ORDER = ["google", "groq", "openai", "anthropic", "openrouter"] as const;

export const PROVIDER_CONFIGS: Record<string, ProviderConfig> = {
  google: { id: "google", model: "gemini-2.0-flash", costPer1kInput: 0.0001, costPer1kOutput: 0.0004 },
  groq: { id: "groq", model: "llama-3.3-70b-versatile", costPer1kInput: 0.00059, costPer1kOutput: 0.00079 },
  openai: { id: "openai", model: "gpt-4o-mini", costPer1kInput: 0.00015, costPer1kOutput: 0.0006 },
  anthropic: { id: "anthropic", model: "claude-3-5-haiku-20241022", costPer1kInput: 0.0008, costPer1kOutput: 0.004 },
  openrouter: { id: "openrouter", model: "auto", costPer1kInput: 0.001, costPer1kOutput: 0.002 },
  lovable: { id: "lovable", model: "google/gemini-3-flash-preview", costPer1kInput: 0.0001, costPer1kOutput: 0.0004 },
};

const OPENAI_COMPAT_URLS: Record<string, string> = {
  groq: "https://api.groq.com/openai/v1/chat/completions",
  openai: "https://api.openai.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
};

export interface AIResult {
  content: string;
  tokensInput: number;
  tokensOutput: number;
}

export interface AIToolResult {
  toolArgs: any;
  tokensInput: number;
  tokensOutput: number;
}

export type ApiKeys = Record<string, { key: string; enabled: boolean }>;

// ─── Fetch API keys from site_settings ───────────────────────────────
export async function fetchApiKeys(supabaseAdmin: any): Promise<ApiKeys> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "ai_api_keys")
      .maybeSingle();
    if (data?.value && typeof data.value === "object") return data.value as any;
  } catch (e) {
    console.error("[ai-providers] Failed to fetch API keys:", e);
  }
  return {};
}

// ─── Google Native API ───────────────────────────────────────────────
function convertContentToGoogleParts(content: any): any[] {
  if (typeof content === "string") return [{ text: content }];
  if (!Array.isArray(content)) return [{ text: JSON.stringify(content) }];
  return content.map((c: any) => {
    if (c.type === "text") return { text: c.text };
    if (c.type === "image_url" && c.image_url?.url?.startsWith("data:")) {
      const [header, b64] = c.image_url.url.split(",");
      const mimeType = header.match(/data:(.*?);/)?.[1] || "image/jpeg";
      return { inline_data: { mime_type: mimeType, data: b64 } };
    }
    return { text: JSON.stringify(c) };
  });
}

function cleanSchemaForGoogle(schema: any): any {
  if (!schema || typeof schema !== "object") return schema;
  const cleaned: any = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === "additionalProperties") continue;
    if (k === "nullable") continue;
    if (k === "properties" && v && typeof v === "object") {
      const newProps: any = {};
      for (const [pk, pv] of Object.entries(v as Record<string, any>)) {
        newProps[pk] = cleanSchemaForGoogle(pv);
      }
      cleaned.properties = newProps;
    } else if (k === "items") {
      cleaned.items = cleanSchemaForGoogle(v);
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

async function callGoogleNative(apiKey: string, messages: any[]): Promise<AIResult> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages.filter((m: any) => m.role !== "system");
  const contents = userMsgs.map((m: any) => ({
    role: m.role === "user" ? "user" : "model",
    parts: convertContentToGoogleParts(m.content),
  }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const body: any = { contents };
  if (systemMsg) body.system_instruction = { parts: [{ text: systemMsg }] };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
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

async function callGoogleNativeWithTools(
  apiKey: string,
  messages: any[],
  tools: any[],
  toolChoice: any
): Promise<AIToolResult> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages.filter((m: any) => m.role !== "system");
  const contents = userMsgs.map((m: any) => ({
    role: m.role === "user" ? "user" : "model",
    parts: convertContentToGoogleParts(m.content),
  }));

  const functionDeclarations = tools.map((t: any) => ({
    name: t.function.name,
    description: t.function.description,
    parameters: cleanSchemaForGoogle(t.function.parameters),
  }));

  const functionName = toolChoice?.function?.name;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
  const body: any = {
    contents,
    tools: [{ function_declarations: functionDeclarations }],
  };
  if (systemMsg) body.system_instruction = { parts: [{ text: systemMsg }] };
  if (functionName) {
    body.tool_config = {
      function_calling_config: { mode: "ANY", allowed_function_names: [functionName] },
    };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google tools error ${res.status}`);
  const data = await res.json();
  const usage = data.usageMetadata || {};
  const parts = data.candidates?.[0]?.content?.parts || [];
  const fnCall = parts.find((p: any) => p.functionCall);
  if (!fnCall) throw new Error("Google: no function call in response");
  return {
    toolArgs: fnCall.functionCall.args,
    tokensInput: usage.promptTokenCount || 0,
    tokensOutput: usage.candidatesTokenCount || 0,
  };
}

// ─── OpenAI-Compatible API ───────────────────────────────────────────
async function callOpenAICompat(
  providerUrl: string,
  apiKey: string,
  model: string,
  messages: any[],
  opts?: { tools?: any[]; toolChoice?: any; stream?: boolean }
): Promise<Response> {
  const body: any = { model, messages, stream: opts?.stream || false };
  if (opts?.tools) body.tools = opts.tools;
  if (opts?.toolChoice) body.tool_choice = opts.toolChoice;
  const res = await fetch(providerUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OpenAI-compat error ${res.status}`);
  return res;
}

// ─── Anthropic API ───────────────────────────────────────────────────
async function callAnthropicNative(apiKey: string, model: string, messages: any[]): Promise<AIResult> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages
    .filter((m: any) => m.role !== "system")
    .map((m: any) => ({ role: m.role, content: m.content }));
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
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

// ─── Lovable AI Gateway ──────────────────────────────────────────────
export async function callLovableGateway(
  messages: any[],
  opts?: { model?: string; tools?: any[]; toolChoice?: any; stream?: boolean }
): Promise<Response> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("NO_PROVIDER");
  const body: any = {
    model: opts?.model || "google/gemini-3-flash-preview",
    messages,
    stream: opts?.stream || false,
  };
  if (opts?.tools) body.tools = opts.tools;
  if (opts?.toolChoice) body.tool_choice = opts.toolChoice;
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 429) throw new Error("RATE_LIMIT");
    if (res.status === 402) throw new Error("NO_CREDITS");
    throw new Error(`Lovable gateway error ${res.status}`);
  }
  return res;
}

// ─── Cost estimation ─────────────────────────────────────────────────
export function estimateCost(providerId: string, tokensInput: number, tokensOutput: number): number {
  const cfg = PROVIDER_CONFIGS[providerId] || PROVIDER_CONFIGS.lovable;
  return (tokensInput * cfg.costPer1kInput + tokensOutput * cfg.costPer1kOutput) / 1000;
}

export async function logAIUsage(
  supabaseAdmin: any,
  userId: string,
  providerId: string,
  promptType: string,
  tokensInput: number,
  tokensOutput: number,
  model?: string
) {
  const cost = estimateCost(providerId, tokensInput, tokensOutput);
  try {
    const { error } = await supabaseAdmin
      .from("ai_usage_log")
      .insert({
        user_id: userId,
        provider: providerId,
        model: model || PROVIDER_CONFIGS[providerId]?.model || "unknown",
        prompt_type: promptType,
        tokens_input: tokensInput,
        tokens_output: tokensOutput,
        estimated_cost_usd: cost,
      });
    if (error) console.error("[ai-providers] Failed to log usage:", error);
  } catch (e) {
    console.error("[ai-providers] Failed to log usage:", e);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// PUBLIC API: Text Completion with provider fallback
// ═══════════════════════════════════════════════════════════════════════
export async function callAIText(
  messages: any[],
  apiKeys: ApiKeys,
  opts?: { lovableModel?: string }
): Promise<AIResult & { provider: string }> {
  // 1. Google first
  const googleCfg = apiKeys.google;
  if (googleCfg?.key && googleCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: google");
      const r = await callGoogleNative(googleCfg.key, messages);
      return { ...r, provider: "google" };
    } catch (e) {
      console.error("[ai-providers] google failed:", e);
    }
  }

  // 2. Groq, OpenAI, OpenRouter (OpenAI-compat)
  for (const pid of ["groq", "openai", "openrouter"] as const) {
    const cfg = apiKeys[pid];
    if (!cfg?.key || !cfg.enabled) continue;
    try {
      console.log(`[ai-providers] Trying: ${pid}`);
      const res = await callOpenAICompat(OPENAI_COMPAT_URLS[pid], cfg.key, PROVIDER_CONFIGS[pid].model, messages);
      const data = await res.json();
      return {
        content: data.choices?.[0]?.message?.content || "",
        tokensInput: data.usage?.prompt_tokens || 0,
        tokensOutput: data.usage?.completion_tokens || 0,
        provider: pid,
      };
    } catch (e) {
      console.error(`[ai-providers] ${pid} failed:`, e);
    }
  }

  // 3. Anthropic
  const anthCfg = apiKeys.anthropic;
  if (anthCfg?.key && anthCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: anthropic");
      const r = await callAnthropicNative(anthCfg.key, PROVIDER_CONFIGS.anthropic.model, messages);
      return { ...r, provider: "anthropic" };
    } catch (e) {
      console.error("[ai-providers] anthropic failed:", e);
    }
  }

  // 4. Lovable AI Gateway (fallback)
  console.log("[ai-providers] Falling back to Lovable AI Gateway");
  const res = await callLovableGateway(messages, { model: opts?.lovableModel });
  const data = await res.json();
  return {
    content: data.choices?.[0]?.message?.content || "",
    tokensInput: data.usage?.prompt_tokens || 0,
    tokensOutput: data.usage?.completion_tokens || 0,
    provider: "lovable",
  };
}

// ═══════════════════════════════════════════════════════════════════════
// PUBLIC API: Tool Calling with provider fallback
// ═══════════════════════════════════════════════════════════════════════
export async function callAITools(
  messages: any[],
  tools: any[],
  toolChoice: any,
  apiKeys: ApiKeys,
  opts?: { lovableModel?: string }
): Promise<AIToolResult & { provider: string }> {
  // 1. Google first (native function calling)
  const googleCfg = apiKeys.google;
  if (googleCfg?.key && googleCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: google (tools)");
      const r = await callGoogleNativeWithTools(googleCfg.key, messages, tools, toolChoice);
      return { ...r, provider: "google" };
    } catch (e) {
      console.error("[ai-providers] google (tools) failed:", e);
    }
  }

  // 2. OpenAI-compat providers (support tool calling)
  for (const pid of ["groq", "openai", "openrouter"] as const) {
    const cfg = apiKeys[pid];
    if (!cfg?.key || !cfg.enabled) continue;
    try {
      console.log(`[ai-providers] Trying: ${pid} (tools)`);
      const res = await callOpenAICompat(
        OPENAI_COMPAT_URLS[pid],
        cfg.key,
        PROVIDER_CONFIGS[pid].model,
        messages,
        { tools, toolChoice }
      );
      const data = await res.json();
      const tc = data.choices?.[0]?.message?.tool_calls?.[0];
      if (!tc?.function?.arguments) throw new Error("No tool call in response");
      return {
        toolArgs: JSON.parse(tc.function.arguments),
        tokensInput: data.usage?.prompt_tokens || 0,
        tokensOutput: data.usage?.completion_tokens || 0,
        provider: pid,
      };
    } catch (e) {
      console.error(`[ai-providers] ${pid} (tools) failed:`, e);
    }
  }

  // 3. Lovable AI Gateway (fallback)
  console.log("[ai-providers] Falling back to Lovable AI Gateway (tools)");
  const res = await callLovableGateway(messages, {
    tools,
    toolChoice,
    model: opts?.lovableModel,
  });
  const data = await res.json();
  const tc = data.choices?.[0]?.message?.tool_calls?.[0];
  if (!tc?.function?.arguments) throw new Error("AI: no tool call from any provider");
  return {
    toolArgs: JSON.parse(tc.function.arguments),
    tokensInput: data.usage?.prompt_tokens || 0,
    tokensOutput: data.usage?.completion_tokens || 0,
    provider: "lovable",
  };
}

// ═══════════════════════════════════════════════════════════════════════
// PUBLIC API: Streaming with provider fallback (returns Response)
// ═══════════════════════════════════════════════════════════════════════
export async function streamAI(
  messages: any[],
  apiKeys: ApiKeys,
  opts?: { lovableModel?: string }
): Promise<{ response: Response; provider: string }> {
  // Streaming uses OpenAI SSE format — Google native API uses different format, so skip it
  // Try OpenAI-compat providers
  for (const pid of ["groq", "openai", "openrouter"] as const) {
    const cfg = apiKeys[pid];
    if (!cfg?.key || !cfg.enabled) continue;
    try {
      console.log(`[ai-providers] Trying: ${pid} (stream)`);
      const res = await callOpenAICompat(
        OPENAI_COMPAT_URLS[pid],
        cfg.key,
        PROVIDER_CONFIGS[pid].model,
        messages,
        { stream: true }
      );
      return { response: res, provider: pid };
    } catch (e) {
      console.error(`[ai-providers] ${pid} (stream) failed:`, e);
    }
  }

  // Lovable AI Gateway (fallback)
  console.log("[ai-providers] Falling back to Lovable AI Gateway (stream)");
  const res = await callLovableGateway(messages, { stream: true, model: opts?.lovableModel });
  return { response: res, provider: "lovable" };
}

// ═══════════════════════════════════════════════════════════════════════
// Helper: handle common error responses
// ═══════════════════════════════════════════════════════════════════════
export function handleAIError(e: unknown, corsHeaders: Record<string, string>): Response | null {
  const msg = e instanceof Error ? e.message : "";
  if (msg === "RATE_LIMIT") {
    return new Response(
      JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em instantes." }),
      { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  if (msg === "NO_CREDITS") {
    return new Response(
      JSON.stringify({ error: "Créditos insuficientes. Configure uma API key no painel ou adicione créditos ao Lovable." }),
      { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  if (msg === "NO_PROVIDER") {
    return new Response(
      JSON.stringify({ error: "Nenhum provedor de IA disponível. Configure uma API key no painel administrativo." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  return null;
}
