import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    if (!token) {
      return new Response(JSON.stringify({ error: "Token required" }), { status: 400, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find share link
    const { data: link, error: linkError } = await supabaseAdmin
      .from("share_links")
      .select("*")
      .eq("token", token)
      .eq("is_active", true)
      .single();

    if (linkError || !link) {
      return new Response(JSON.stringify({ error: "Link inválido ou expirado" }), { status: 404, headers: corsHeaders });
    }

    // Check expiration
    if (new Date(link.expires_at) < new Date()) {
      return new Response(JSON.stringify({ error: "Link expirado" }), { status: 410, headers: corsHeaders });
    }

    // Check max views
    if (link.max_views && link.view_count >= link.max_views) {
      return new Response(JSON.stringify({ error: "Limite de visualizações atingido" }), { status: 410, headers: corsHeaders });
    }

    // Increment view count
    await supabaseAdmin.from("share_links").update({ view_count: link.view_count + 1 }).eq("id", link.id);

    // Log access
    const userAgent = req.headers.get("user-agent") || "";
    const forwarded = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "";
    await supabaseAdmin.from("access_logs").insert({
      share_link_id: link.id,
      patient_id: link.patient_id,
      ip_address: forwarded.split(",")[0]?.trim() || "unknown",
      user_agent: userAgent.substring(0, 500),
      action: "view",
    });

    const scope: string[] = link.scope || ["all"];
    const patientId = link.patient_id;
    const userId = link.user_id;

    // Fetch patient basic info always
    const { data: patient } = await supabaseAdmin.from("patients").select("full_name, gender, birth_date, blood_type, chronic_conditions, allergies").eq("id", patientId).single();

    const result: any = { patient, scope, expires_at: link.expires_at, label: link.label };

    const includeAll = scope.includes("all");

    // Lab results
    if (includeAll || scope.includes("lab")) {
      const { data: labResults } = await supabaseAdmin
        .from("lab_results")
        .select("parameter_name, value, unit, reference_min, reference_max, status, lab_exams!inner(exam_date, patient_id, user_id, status)")
        .order("created_at", { ascending: false })
        .limit(200);
      result.lab_results = (labResults || []).filter((r: any) => r.lab_exams?.user_id === userId && r.lab_exams?.patient_id === patientId && r.lab_exams?.status === "analyzed");
    }

    // Imaging
    if (includeAll || scope.includes("imaging")) {
      const { data } = await supabaseAdmin.from("imaging_exams").select("modality, body_region, exam_date, report_text, ai_findings").eq("user_id", userId).eq("patient_id", patientId).order("exam_date", { ascending: false }).limit(20);
      result.imaging_exams = data || [];
    }

    // Prescriptions
    if (includeAll || scope.includes("prescriptions")) {
      const { data: prescItems } = await supabaseAdmin
        .from("prescription_items")
        .select("medication_name, dosage, frequency, duration, notes, prescriptions!inner(user_id, patient_id, prescription_date)")
        .limit(50);
      result.prescriptions = (prescItems || []).filter((i: any) => i.prescriptions?.user_id === userId && i.prescriptions?.patient_id === patientId);
    }

    // Appointments
    if (includeAll || scope.includes("appointments")) {
      const { data } = await supabaseAdmin.from("appointments").select("date_time, chief_complaint, status, notes, health_professionals(full_name)").eq("user_id", userId).eq("patient_id", patientId).order("date_time", { ascending: false }).limit(20);
      result.appointments = data || [];
    }

    // Health Score
    if (includeAll || scope.includes("score")) {
      const { data } = await supabaseAdmin.from("health_scores").select("overall_score, cardiovascular, metabolic, renal, hepatic, hematologic, hormonal, immunologic, nutritional, details, calculated_at").eq("patient_id", patientId).eq("user_id", userId).order("calculated_at", { ascending: false }).limit(1);
      result.health_score = data?.[0] || null;
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("shared-patient-data error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
