import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * hub-metrics — Edge Function template para expor métricas padronizadas.
 * 
 * COMO USAR EM OUTROS PROJETOS:
 * 1. Copie este arquivo para supabase/functions/hub-metrics/index.ts no projeto externo
 * 2. Adicione a secret HUB_METRICS_KEY com a mesma chave do Hub
 * 3. Adicione em supabase/config.toml:
 *    [functions.hub-metrics]
 *    verify_jwt = false
 * 4. Deploy: supabase functions deploy hub-metrics
 * 5. No Hub, configure o metrics_endpoint do serviço:
 *    https://<project-ref>.supabase.co/functions/v1/hub-metrics
 */

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate via shared key (query param or header)
    const url = new URL(req.url);
    const keyFromParam = url.searchParams.get("key");
    const keyFromHeader = req.headers.get("x-hub-metrics-key");
    const providedKey = keyFromParam || keyFromHeader;

    const expectedKey = Deno.env.get("HUB_METRICS_KEY");
    if (!expectedKey || providedKey !== expectedKey) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use service role to access auth.users and other tables
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Count total users
    const { count: totalUsers } = await supabase.auth.admin.listUsers({ perPage: 1, page: 1 });

    // Count active users (last 7 days) — uses last_sign_in_at
    let activeUsers = 0;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: allUsers } = await supabase.auth.admin.listUsers({ perPage: 1000, page: 1 });
    if (allUsers?.users) {
      activeUsers = allUsers.users.filter(
        (u) => u.last_sign_in_at && u.last_sign_in_at > sevenDaysAgo
      ).length;
    }

    // Calculate AI metrics from ai_usage_log table (if it exists)
    let aiRequests = 0;
    let aiTokensUsed = 0;
    let aiCostUsd = 0;

    // Try ai_usage_log first (new tracking table)
    const { data: aiStats, error: aiError } = await supabase
      .rpc("get_ai_usage_stats_today")
      .maybeSingle();

    if (!aiError && aiStats) {
      aiRequests = aiStats.total_requests || 0;
      aiTokensUsed = aiStats.total_tokens || 0;
      aiCostUsd = parseFloat(aiStats.total_cost) || 0;
    } else {
      // Fallback: query ai_usage_log directly
      const today = new Date().toISOString().split("T")[0];
      const { data: aiLogs } = await supabase
        .from("ai_usage_log")
        .select("tokens_input, tokens_output, estimated_cost_usd")
        .gte("created_at", `${today}T00:00:00Z`);

      if (aiLogs && aiLogs.length > 0) {
        aiRequests = aiLogs.length;
        aiTokensUsed = aiLogs.reduce((sum, r) => sum + (r.tokens_input || 0) + (r.tokens_output || 0), 0);
        aiCostUsd = aiLogs.reduce((sum, r) => sum + parseFloat(String(r.estimated_cost_usd || 0)), 0);
      }
    }

    // Try to get financial metrics from hub_metrics_summary (optional)
    let subscribers = 0;
    let revenueUsd = 0;
    let mrrUsd = 0;

    const { data: summary } = await supabase
      .from("hub_metrics_summary")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (summary) {
      subscribers = summary.subscribers ?? 0;
      revenueUsd = summary.revenue_usd ?? 0;
      mrrUsd = summary.mrr_usd ?? 0;
    }

    const metrics = {
      total_users: totalUsers ?? (allUsers?.users?.length ?? 0),
      active_users: activeUsers,
      subscribers,
      ai_requests: aiRequests,
      ai_tokens_used: aiTokensUsed,
      ai_cost_usd: aiCostUsd,
      revenue_usd: revenueUsd,
      mrr_usd: mrrUsd,
      collected_at: new Date().toISOString(),
    };

    return new Response(JSON.stringify(metrics), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("hub-metrics error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: String(err) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
