import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function hashKey(key: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(key);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function authenticateApiKey(apiKey: string) {
  const supabase = createClient(supabaseUrl, serviceKey);
  const keyHash = await hashKey(apiKey);
  
  const { data, error } = await supabase
    .from("api_keys")
    .select("id, user_id, scopes, is_active, expires_at")
    .eq("key_hash", keyHash)
    .eq("is_active", true)
    .single();

  if (error || !data) return null;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null;

  // Update last_used_at
  await supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  
  return data;
}

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const authHeader = req.headers.get("authorization") || "";
  const apiKey = authHeader.replace("Bearer ", "");
  
  if (!apiKey || !apiKey.startsWith("hc_")) {
    return jsonResponse({ error: "API key inválida. Use: Authorization: Bearer hc_sua_chave" }, 401);
  }

  const keyData = await authenticateApiKey(apiKey);
  if (!keyData) return jsonResponse({ error: "Chave API inválida ou expirada" }, 401);

  const supabase = createClient(supabaseUrl, serviceKey);
  const url = new URL(req.url);
  const pathParts = url.pathname.replace(/^\/api\/?/, "").replace(/^functions\/v1\/api\/?/, "").split("/").filter(Boolean);
  const method = req.method;
  const userId = keyData.user_id;

  try {
    // GET /patients
    if (pathParts[0] === "patients" && !pathParts[1] && method === "GET") {
      const { data, error } = await supabase.from("patients").select("*").eq("user_id", userId).order("full_name");
      if (error) throw error;
      return jsonResponse({ data, count: data?.length || 0 });
    }

    // GET /patients/:id
    if (pathParts[0] === "patients" && pathParts[1] && !pathParts[2] && method === "GET") {
      const { data, error } = await supabase.from("patients").select("*").eq("id", pathParts[1]).eq("user_id", userId).single();
      if (error) throw error;
      return jsonResponse({ data });
    }

    // GET /patients/:id/exams
    if (pathParts[0] === "patients" && pathParts[1] && pathParts[2] === "exams" && method === "GET") {
      const [labRes, imgRes] = await Promise.all([
        supabase.from("lab_exams").select("*, lab_results(*)").eq("patient_id", pathParts[1]).eq("user_id", userId).order("exam_date", { ascending: false }),
        supabase.from("imaging_exams").select("*").eq("patient_id", pathParts[1]).eq("user_id", userId).order("exam_date", { ascending: false }),
      ]);
      return jsonResponse({ lab_exams: labRes.data || [], imaging_exams: imgRes.data || [] });
    }

    // GET /patients/:id/prescriptions
    if (pathParts[0] === "patients" && pathParts[1] && pathParts[2] === "prescriptions" && method === "GET") {
      const { data } = await supabase.from("prescriptions").select("*, prescription_items(*)").eq("patient_id", pathParts[1]).eq("user_id", userId).order("prescription_date", { ascending: false });
      return jsonResponse({ data: data || [] });
    }

    // GET /patients/:id/health-score
    if (pathParts[0] === "patients" && pathParts[1] && pathParts[2] === "health-score" && method === "GET") {
      const { data } = await supabase.from("health_scores").select("*").eq("patient_id", pathParts[1]).eq("user_id", userId).order("calculated_at", { ascending: false }).limit(1).single();
      return jsonResponse({ data });
    }

    // POST /patients
    if (pathParts[0] === "patients" && !pathParts[1] && method === "POST") {
      if (!keyData.scopes.includes("write")) return jsonResponse({ error: "Escopo 'write' necessário" }, 403);
      const body = await req.json();
      const { data, error } = await supabase.from("patients").insert({ ...body, user_id: userId }).select().single();
      if (error) throw error;
      return jsonResponse({ data }, 201);
    }

    // GET /alerts
    if (pathParts[0] === "alerts" && method === "GET") {
      const { data } = await supabase.from("health_alerts").select("*").eq("user_id", userId).eq("is_dismissed", false).order("created_at", { ascending: false });
      return jsonResponse({ data: data || [] });
    }

    return jsonResponse({ error: "Endpoint não encontrado", available: [
      "GET /patients", "GET /patients/:id", "GET /patients/:id/exams",
      "GET /patients/:id/prescriptions", "GET /patients/:id/health-score",
      "POST /patients", "GET /alerts"
    ] }, 404);

  } catch (err: any) {
    return jsonResponse({ error: err.message || "Erro interno" }, 500);
  }
});
