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

    // Try to get additional metrics from a local metrics_summary table (optional)
    let subscribers = 0;
    let aiRequests = 0;
    let aiTokensUsed = 0;
    let aiCostUsd = 0;
    let revenueUsd = 0;
    let mrrUsd = 0;

    // Attempt to read from a local 'hub_metrics_summary' table if it exists
    const { data: summary } = await supabase
      .from("hub_metrics_summary")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (summary) {
      subscribers = summary.subscribers ?? 0;
      aiRequests = summary.ai_requests ?? 0;
      aiTokensUsed = summary.ai_tokens_used ?? 0;
      aiCostUsd = summary.ai_cost_usd ?? 0;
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
