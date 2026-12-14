/**
 * Shared AI Provider Module
 * Priority: Anthropic (primary) → Google (secondary) → Groq → OpenAI → OpenRouter
 */

export interface ProviderConfig {
  id: string;
  model: string;
  costPer1kInput: number;
  costPer1kOutput: number;
}

export const PROVIDERS_ORDER = ["anthropic", "google", "groq", "openai", "openrouter"] as const;

export const PROVIDER_CONFIGS: Record<string, ProviderConfig> = {
  google: { id: "google", model: "gemini-2.0-flash", costPer1kInput: 0.0001, costPer1kOutput: 0.0004 },
  groq: { id: "groq", model: "llama-3.3-70b-versatile", costPer1kInput: 0.00059, costPer1kOutput: 0.00079 },
  openai: { id: "openai", model: "gpt-4o-mini", costPer1kInput: 0.00015, costPer1kOutput: 0.0006 },
  anthropic: { id: "anthropic", model: "claude-sonnet-5-5", costPer1kInput: 0.003, costPer1kOutput: 0.015 },
  openrouter: { id: "openrouter", model: "auto", costPer1kInput: 0.001, costPer1kOutput: 0.002 },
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

async function streamGoogleNative(apiKey: string, messages: any[]): Promise<Response> {
  const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
  const userMsgs = messages.filter((m: any) => m.role !== "system");
  const contents = userMsgs.map((m: any) => ({
    role: m.role === "user" ? "user" : "model",
    parts: convertContentToGoogleParts(m.content),
  }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=${apiKey}`;
  const body: any = { contents };
  if (systemMsg) body.system_instruction = { parts: [{ text: systemMsg }] };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google stream error ${res.status}`);

  const reader = res.body?.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      if (!reader) {
        controller.close();
        return;
      }
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;
              try {
                const parsed = JSON.parse(jsonStr);
                const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                if (text) {
                  const openaiSSE = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
                  controller.enqueue(encoder.encode(openaiSSE));
                }
              } catch (_) {}
            }
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (err) {
        controller.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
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
function convertContentToAnthropic(content: any): any {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return JSON.stringify(content);
  return content.map((c: any) => {
    if (c.type === "text") return { type: "text", text: c.text };
    if (c.type === "image_url" && c.image_url?.url) {
      const url: string = c.image_url.url;
      if (url.startsWith("data:")) {
        const [header, b64] = url.split(",");
        const mediaType = header.match(/data:(.*?);/)?.[1] || "image/jpeg";
        return { type: "image", source: { type: "base64", media_type: mediaType, data: b64 } };
      }
      return { type: "image", source: { type: "url", url } };
    }
    return { type: "text", text: JSON.stringify(c) };
  });
}

function buildAnthropicMessages(messages: any[]) {
  const system = messages
    .filter((m: any) => m.role === "system")
    .map((m: any) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)))
    .join("\n\n");
  const msgs = messages
    .filter((m: any) => m.role !== "system")
    .map((m: any) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: convertContentToAnthropic(m.content),
    }));
  return { system, msgs };
}

const ANTHROPIC_HEADERS = (apiKey: string) => ({
  "x-api-key": apiKey,
  "anthropic-version": "2023-06-01",
  "Content-Type": "application/json",
});

async function callAnthropicNative(apiKey: string, model: string, messages: any[]): Promise<AIResult> {
  const { system, msgs } = buildAnthropicMessages(messages);
  const body: any = { model, max_tokens: 8192, messages: msgs };
  if (system) body.system = system;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: ANTHROPIC_HEADERS(apiKey),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Anthropic error ${res.status}`);
  const data = await res.json();
  return {
    content: (data.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join(""),
    tokensInput: data.usage?.input_tokens || 0,
    tokensOutput: data.usage?.output_tokens || 0,
  };
}

async function callAnthropicNativeWithTools(
  apiKey: string,
  model: string,
  messages: any[],
  tools: any[],
  toolChoice: any
): Promise<AIToolResult> {
  const { system, msgs } = buildAnthropicMessages(messages);
  const body: any = {
    model,
    max_tokens: 8192,
    messages: msgs,
    tools: tools.map((t: any) => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters || { type: "object", properties: {} },
    })),
  };
  if (system) body.system = system;
  const fnName = toolChoice?.function?.name;
  body.tool_choice = fnName ? { type: "tool", name: fnName } : { type: "any" };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: ANTHROPIC_HEADERS(apiKey),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Anthropic tools error ${res.status}`);
  const data = await res.json();
  const toolUse = (data.content || []).find((b: any) => b.type === "tool_use");
  if (!toolUse) throw new Error("Anthropic: no tool_use in response");
  return {
    toolArgs: toolUse.input,
    tokensInput: data.usage?.input_tokens || 0,
    tokensOutput: data.usage?.output_tokens || 0,
  };
}

async function streamAnthropicNative(apiKey: string, model: string, messages: any[]): Promise<Response> {
  const { system, msgs } = buildAnthropicMessages(messages);
  const reqBody: any = { model, max_tokens: 8192, messages: msgs, stream: true };
  if (system) reqBody.system = system;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: ANTHROPIC_HEADERS(apiKey),
    body: JSON.stringify(reqBody),
  });
  if (!res.ok) throw new Error(`Anthropic stream error ${res.status}`);

  const reader = res.body?.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      if (!reader) {
        controller.close();
        return;
      }
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const jsonStr = line.slice(6).trim();
              if (!jsonStr || jsonStr === "[DONE]") continue;
              try {
                const parsed = JSON.parse(jsonStr);
                if (parsed.type === "content_block_delta" && parsed.delta?.text) {
                  const openaiSSE = `data: ${JSON.stringify({ choices: [{ delta: { content: parsed.delta.text } }] })}\n\n`;
                  controller.enqueue(encoder.encode(openaiSSE));
                }
              } catch (_) {}
            }
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (err) {
        controller.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}

// ─── Cost estimation ─────────────────────────────────────────────────
export function estimateCost(providerId: string, tokensInput: number, tokensOutput: number): number {
  const cfg = PROVIDER_CONFIGS[providerId] || PROVIDER_CONFIGS.google;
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
  apiKeys: ApiKeys
): Promise<AIResult & { provider: string }> {
  // 1. Anthropic (primary)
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

  // 2. Google (secondary)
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

  // 3. Groq, OpenAI, OpenRouter (OpenAI-compat)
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

  throw new Error("NO_PROVIDER");
}

// ═══════════════════════════════════════════════════════════════════════
// PUBLIC API: Tool Calling with provider fallback
// ═══════════════════════════════════════════════════════════════════════
export async function callAITools(
  messages: any[],
  tools: any[],
  toolChoice: any,
  apiKeys: ApiKeys
): Promise<AIToolResult & { provider: string }> {
  // 1. Anthropic (primary, native tool use)
  const anthCfg = apiKeys.anthropic;
  if (anthCfg?.key && anthCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: anthropic (tools)");
      const r = await callAnthropicNativeWithTools(anthCfg.key, PROVIDER_CONFIGS.anthropic.model, messages, tools, toolChoice);
      return { ...r, provider: "anthropic" };
    } catch (e) {
      console.error("[ai-providers] anthropic (tools) failed:", e);
    }
  }

  // 2. Google (secondary, native function calling)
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

  // 3. OpenAI-compat providers (support tool calling)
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

  throw new Error("NO_PROVIDER");
}

// ═══════════════════════════════════════════════════════════════════════
// PUBLIC API: Streaming with provider fallback (returns Response)
// ═══════════════════════════════════════════════════════════════════════
export async function streamAI(
  messages: any[],
  apiKeys: ApiKeys
): Promise<{ response: Response; provider: string }> {
  // 1. Anthropic (primary)
  const anthCfg = apiKeys.anthropic;
  if (anthCfg?.key && anthCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: anthropic (stream)");
      const res = await streamAnthropicNative(anthCfg.key, PROVIDER_CONFIGS.anthropic.model, messages);
      return { response: res, provider: "anthropic" };
    } catch (e) {
      console.error("[ai-providers] anthropic (stream) failed:", e);
    }
  }

  // 2. Google Native SSE stream (secondary)
  const googleCfg = apiKeys.google;
  if (googleCfg?.key && googleCfg.enabled) {
    try {
      console.log("[ai-providers] Trying: google (stream)");
      const res = await streamGoogleNative(googleCfg.key, messages);
      return { response: res, provider: "google" };
    } catch (e) {
      console.error("[ai-providers] google (stream) failed:", e);
    }
  }

  // 3. OpenAI-compat providers (Groq, OpenAI, OpenRouter)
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

  throw new Error("NO_PROVIDER");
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
      JSON.stringify({ error: "Créditos do provedor de IA esgotados. Verifique sua chave de API no painel de administração." }),
      { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  if (msg === "NO_PROVIDER") {
    return new Response(
      JSON.stringify({ error: "Nenhum provedor de IA disponível. Por favor, adicione e ative uma chave de API válida (Anthropic, Google AI, Groq, OpenAI ou OpenRouter) no painel de administração." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  return null;
}
