import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT and admin role
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const hubMetricsKey = Deno.env.get("HUB_METRICS_KEY") || "";

    // Verify the user
    const supabaseAuth = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check admin role
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch active services with metrics_endpoint
    const { data: services, error: svcError } = await supabase
      .from("services")
      .select("id, name, url, metrics_endpoint")
      .eq("is_active", true);

    if (svcError) throw svcError;

    const results: { service: string; status: "success" | "skipped" | "error"; message?: string }[] = [];
    const today = new Date().toISOString().split("T")[0];

    for (const svc of services || []) {
      const endpoint = svc.metrics_endpoint;
      if (!endpoint) {
        results.push({ service: svc.name, status: "skipped", message: "Sem metrics_endpoint configurado" });
        continue;
      }

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        // Send the shared key as header and query param for compatibility
        const separator = endpoint.includes("?") ? "&" : "?";
        const urlWithKey = hubMetricsKey ? `${endpoint}${separator}key=${hubMetricsKey}` : endpoint;

        const resp = await fetch(urlWithKey, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            "x-hub-metrics-key": hubMetricsKey,
          },
        });
        clearTimeout(timeout);

        if (!resp.ok) {
          const body = await resp.text().catch(() => "");
          results.push({ service: svc.name, status: "error", message: `HTTP ${resp.status}: ${body.slice(0, 200)}` });
          continue;
        }

        const data = await resp.json();

        const metricsRow = {
          service_id: svc.id,
          metric_date: data.metric_date || today,
          total_users: Number(data.total_users) || 0,
          active_users: Number(data.active_users) || 0,
          subscribers: Number(data.subscribers) || 0,
          ai_requests: Number(data.ai_requests) || 0,
          ai_tokens_used: Number(data.ai_tokens_used) || 0,
          ai_cost_usd: Number(data.ai_cost_usd) || 0,
          revenue_usd: Number(data.revenue_usd) || 0,
          mrr_usd: Number(data.mrr_usd) || 0,
        };

        const { error: upsertError } = await supabase
          .from("service_metrics")
          .upsert(metricsRow, { onConflict: "service_id,metric_date" });

        if (upsertError) {
          results.push({ service: svc.name, status: "error", message: upsertError.message });
        } else {
          results.push({ service: svc.name, status: "success" });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        results.push({ service: svc.name, status: "error", message: msg });
      }
    }

    const succeeded = results.filter((r) => r.status === "success").length;
    const failed = results.filter((r) => r.status === "error").length;
    const skipped = results.filter((r) => r.status === "skipped").length;

    console.log(`collect-metrics: ${succeeded} ok, ${failed} failed, ${skipped} skipped`);
    results.filter(r => r.status === "error").forEach(r => console.error(`  ❌ ${r.service}: ${r.message}`));

    return new Response(
      JSON.stringify({ summary: { succeeded, failed, skipped, total: results.length }, details: results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("collect-metrics error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
