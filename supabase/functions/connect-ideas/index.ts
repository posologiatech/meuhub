import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchApiKeys, callAIText, handleAIError } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const authHeader = req.headers.get("authorization");
    const isCron = !authHeader || authHeader === `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}`;

    if (isCron) {
      const { data: adminRoles } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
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

    const supabaseAuth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader! } } });
    const token = authHeader!.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub as string;

    const { data: hasAdmin } = await supabaseAuth.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!hasAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const result = await connectIdeasForUser(supabaseAdmin, userId, body.idea_ids || null);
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

async function connectIdeasForUser(supabase: any, userId: string, ideaIds: string[] | null) {
  let query = supabase.from("ideas").select("id, title, content, tags").eq("user_id", userId).eq("is_archived", false);
  if (ideaIds?.length) query = query.in("id", ideaIds);

  const { data: ideas, error: fetchError } = await query;
  if (fetchError) return { error: fetchError.message };
  if (!ideas?.length || ideas.length < 2) return { error: "Pelo menos 2 ideias são necessárias." };

  const ideasText = ideas.map((idea: any, i: number) =>
    `### Ideia ${i + 1}: ${idea.title}\n${idea.content}\nTags: ${(idea.tags || []).join(", ") || "nenhuma"}`
  ).join("\n\n");

  const systemPrompt = `Você é um especialista em inovação e pensamento sistêmico, inspirado no método Zettelkasten.
Analise as ideias e gere um relatório com:
## 🔗 Conexões Identificadas
## 💡 Insights Inesperados
## 🧭 Caminhos Metodológicos
## 🚀 Produtos e Processos Inovadores
## 🏆 Vantagens Competitivas
Seja criativo, profundo e prático. Em português do Brasil.`;

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: `Ideias para conectar:\n\n${ideasText}` },
  ];

  const apiKeys = await fetchApiKeys(supabase);

  let aiContent = "";
  try {
    const result = await callAIText(messages, apiKeys);
    aiContent = result.content;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "RATE_LIMIT") return { error: "Rate limit excedido. Tente novamente." };
    if (msg === "NO_CREDITS") return { error: "Créditos insuficientes." };
    if (msg === "NO_PROVIDER") return { error: "Nenhum provedor de IA disponível." };
    return { error: "Erro ao processar IA." };
  }

  if (!aiContent) return { error: "A IA não retornou conteúdo." };

  const methodologyMatch = aiContent.match(/## 🧭 Caminhos Metodológicos[\s\S]*/);
  const insights = methodologyMatch ? aiContent.slice(0, methodologyMatch.index).trim() : aiContent;
  const methodologyPaths = methodologyMatch?.[0] || "";

  const { data: connection, error: insertError } = await supabase
    .from("idea_connections")
    .insert({ user_id: userId, idea_ids: ideas.map((i: any) => i.id), insights, methodology_paths: methodologyPaths })
    .select().single();

  if (insertError) return { error: insertError.message };
  return { connection, full_content: aiContent };
}
