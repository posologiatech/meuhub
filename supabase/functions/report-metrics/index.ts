import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-service-key",
};

function validateInt(value: unknown, name: string, min = 0, max = 1_000_000_000): number {
  if (value === undefined || value === null) return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
    throw new Error(`Invalid ${name}: must be an integer between ${min} and ${max}`);
  }
  return num;
}

function validateNumeric(value: unknown, name: string, min = 0, max = 999_999_999.99): number {
  if (value === undefined || value === null) return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new Error(`Invalid ${name}: must be a number between ${min} and ${max}`);
  }
  return Math.round(num * 100) / 100;
}

function validateDateString(value: unknown): string {
  if (!value) return new Date().toISOString().split("T")[0];
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Invalid metric_date: must be YYYY-MM-DD format");
  }
  const d = new Date(value);
  if (isNaN(d.getTime())) throw new Error("Invalid metric_date: not a valid date");
  return value;
}

function validateUUID(value: unknown, name: string): string {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error(`Invalid ${name}: must be a valid UUID`);
  }
  return value;
}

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

    // Validate all inputs
    const validatedServiceId = validateUUID(body.service_id, "service_id");
    const validatedDate = validateDateString(body.metric_date);
    const validatedData = {
      service_id: validatedServiceId,
      metric_date: validatedDate,
      total_users: validateInt(body.total_users, "total_users"),
      active_users: validateInt(body.active_users, "active_users"),
      subscribers: validateInt(body.subscribers, "subscribers"),
      ai_requests: validateInt(body.ai_requests, "ai_requests"),
      ai_tokens_used: validateInt(body.ai_tokens_used, "ai_tokens_used", 0, Number.MAX_SAFE_INTEGER),
      ai_cost_usd: validateNumeric(body.ai_cost_usd, "ai_cost_usd"),
      revenue_usd: validateNumeric(body.revenue_usd, "revenue_usd"),
      mrr_usd: validateNumeric(body.mrr_usd, "mrr_usd"),
    };

    const { data, error } = await supabase
      .from("service_metrics")
      .upsert(validatedData, { onConflict: "service_id,metric_date" })
      .select()
      .single();

    if (error) {
      console.error("Upsert error:", error);
      return new Response(JSON.stringify({ error: "Failed to save metrics" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    // Only return validation error messages; hide internal errors
    const isValidation = message.startsWith("Invalid ");
    console.error("report-metrics error:", message);
    return new Response(
      JSON.stringify({ error: isValidation ? message : "Internal server error" }),
      {
        status: isValidation ? 400 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
