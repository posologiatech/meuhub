import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-service-key",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const serviceKey = req.headers.get("x-service-key");
    const expectedKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!serviceKey || serviceKey !== expectedKey) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const {
      service_id,
      metric_date,
      total_users,
      active_users,
      subscribers,
      ai_requests,
      ai_tokens_used,
      ai_cost_usd,
      revenue_usd,
      mrr_usd,
    } = body;

    if (!service_id) {
      return new Response(JSON.stringify({ error: "service_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data, error } = await supabase
      .from("service_metrics")
      .upsert(
        {
          service_id,
          metric_date: metric_date || new Date().toISOString().split("T")[0],
          total_users: total_users ?? 0,
          active_users: active_users ?? 0,
          subscribers: subscribers ?? 0,
          ai_requests: ai_requests ?? 0,
          ai_tokens_used: ai_tokens_used ?? 0,
          ai_cost_usd: ai_cost_usd ?? 0,
          revenue_usd: revenue_usd ?? 0,
          mrr_usd: mrr_usd ?? 0,
        },
        { onConflict: "service_id,metric_date" }
      )
      .select()
      .single();

    if (error) {
      console.error("Upsert error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
