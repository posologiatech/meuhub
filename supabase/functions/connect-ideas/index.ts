import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let userId: string;
    let ideaIds: string[] | null = null;

    // Check if called by cron (no auth header) or by user
    const authHeader = req.headers.get("authorization");
    const isCron = !authHeader || authHeader === `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}`;

    if (isCron) {
      // Cron: connect all non-archived ideas for all admin users
      const { data: adminRoles } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      if (!adminRoles?.length) {
        return new Response(JSON.stringify({ message: "No admin users found" }), {
          status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const results = [];
      for (const role of adminRoles) {
        const result = await connectIdeasForUser(supabaseAdmin, role.user_id, null);
        results.push({ user_id: role.user_id, ...result });
      }

      return new Response(JSON.stringify({ results }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Manual call: require auth
    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader! } } }
    );

    const token = authHeader!.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    userId = claimsData.claims.sub as string;

    const { data: hasAdmin } = await supabaseAuth.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!hasAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    ideaIds = body.idea_ids || null;

    const result = await connectIdeasForUser(supabaseAdmin, userId, ideaIds);

    return new Response(JSON.stringify(result), {
      status: result.error ? 400 : 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("connect-ideas error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function connectIdeasForUser(
  supabase: any,
  userId: string,
  ideaIds: string[] | null
) {
  // Fetch ideas
  let query = supabase
    .from("ideas")
    .select("id, title, content, tags")
    .eq("user_id", userId)
    .eq("is_archived", false);

  if (ideaIds?.length) {
    query = query.in("id", ideaIds);
  }

  const { data: ideas, error: fetchError } = await query;
  if (fetchError) return { error: fetchError.message };
  if (!ideas?.length || ideas.length < 2) {
    return { error: "Pelo menos 2 ideias são necessárias para criar conexões." };
  }

  // Build prompt
  const ideasText = ideas.map((idea: any, i: number) =>
    `### Ideia ${i + 1}: ${idea.title}\n${idea.content}\nTags: ${(idea.tags || []).join(", ") || "nenhuma"}`
  ).join("\n\n");

  const systemPrompt = `Você é um especialista em inovação, metodologia científica e pensamento sistêmico, inspirado no método Zettelkasten de conexão de ideias.

Analise as ideias fornecidas e gere um relatório detalhado em português do Brasil com as seguintes seções:

## 🔗 Conexões Identificadas
Identifique padrões, temas comuns e relações não óbvias entre as ideias.

## 💡 Insights Inesperados
Apresente descobertas surpreendentes que emergem da combinação dessas ideias.

## 🧭 Caminhos Metodológicos
Sugira abordagens metodológicas novas que poderiam ser exploradas combinando essas ideias.

## 🚀 Produtos e Processos Inovadores
Proponha produtos, serviços ou processos inovadores que poderiam surgir dessas conexões.

## 🏆 Vantagens Competitivas
Identifique oportunidades de vantagem competitiva que essas ideias conectadas podem proporcionar.

Seja criativo, profundo e prático. Cada seção deve ter pelo menos 2-3 parágrafos substanciais.`;

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: `Aqui estão as ideias para conectar:\n\n${ideasText}` },
  ];

  // Call AI (prioritize configured keys, fallback to Lovable)
  let aiContent = "";

  // Try fetching admin-configured keys
  let apiKeys: Record<string, { key: string; enabled: boolean }> = {};
  try {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "ai_api_keys")
      .maybeSingle();
    if (data?.value && typeof data.value === "object") {
      apiKeys = data.value as any;
    }
  } catch (e) {
    console.error("Failed to fetch API keys:", e);
  }

  // Try external providers first (same priority as ai-assistant)
  const openAICompatProviders = [
    { id: "groq", url: "https://api.groq.com/openai/v1/chat/completions", model: "llama-3.3-70b-versatile" },
    { id: "openai", url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
    { id: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", model: "auto" },
  ];

  for (const provider of openAICompatProviders) {
    const config = apiKeys[provider.id];
    if (!config?.key || !config.enabled) continue;
    try {
      console.log(`Trying provider: ${provider.id}`);
      const res = await fetch(provider.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: provider.model, messages, stream: false, max_tokens: 4096 }),
      });
      if (!res.ok) throw new Error(`${provider.id} error ${res.status}`);
      const data = await res.json();
      aiContent = data.choices?.[0]?.message?.content || "";
      if (aiContent) break;
    } catch (e) {
      console.error(`Provider ${provider.id} failed:`, e);
    }
  }

  // Try Google Gemini
  if (!aiContent) {
    const googleConfig = apiKeys["google"];
    if (googleConfig?.key && googleConfig.enabled) {
      try {
        console.log("Trying provider: google");
        const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
        const userMsgs = messages.filter((m: any) => m.role !== "system");
        const contents = userMsgs.map((m: any) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] }));
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${googleConfig.key}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ system_instruction: { parts: [{ text: systemMsg }] }, contents }),
        });
        if (!res.ok) throw new Error(`Google error ${res.status}`);
        const data = await res.json();
        aiContent = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      } catch (e) {
        console.error("Provider google failed:", e);
      }
    }
  }

  // Try Anthropic
  if (!aiContent) {
    const anthropicConfig = apiKeys["anthropic"];
    if (anthropicConfig?.key && anthropicConfig.enabled) {
      try {
        console.log("Trying provider: anthropic");
        const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
        const userMsgs = messages.filter((m: any) => m.role !== "system").map((m: any) => ({ role: m.role, content: m.content }));
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "x-api-key": anthropicConfig.key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
          body: JSON.stringify({ model: "claude-3-5-haiku-20241022", max_tokens: 4096, system: systemMsg, messages: userMsgs }),
        });
        if (!res.ok) throw new Error(`Anthropic error ${res.status}`);
        const data = await res.json();
        aiContent = data.content?.[0]?.text || "";
      } catch (e) {
        console.error("Provider anthropic failed:", e);
      }
    }
  }

  // Fallback to Lovable AI
  if (!aiContent) {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) return { error: "Nenhum provedor de IA disponível." };

    console.log("Using Lovable AI Gateway");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages, stream: false }),
    });

    if (!res.ok) {
      if (res.status === 429) return { error: "Rate limit excedido. Tente novamente em instantes." };
      if (res.status === 402) return { error: "Créditos insuficientes. Adicione créditos ao workspace." };
      return { error: `AI gateway error ${res.status}` };
    }

    const data = await res.json();
    aiContent = data.choices?.[0]?.message?.content || "";
  }

  if (!aiContent) return { error: "A IA não retornou conteúdo." };

  // Split insights and methodology
  const methodologyMatch = aiContent.match(/## 🧭 Caminhos Metodológicos[\s\S]*/);
  const insights = methodologyMatch
    ? aiContent.slice(0, methodologyMatch.index).trim()
    : aiContent;
  const methodologyPaths = methodologyMatch?.[0] || "";

  // Save connection
  const { data: connection, error: insertError } = await supabase
    .from("idea_connections")
    .insert({
      user_id: userId,
      idea_ids: ideas.map((i: any) => i.id),
      insights,
      methodology_paths: methodologyPaths,
    })
    .select()
    .single();

  if (insertError) return { error: insertError.message };

  return { connection, full_content: aiContent };
}
