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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action, provider_token, appointment, google_event_id } = body;

    if (!provider_token) {
      return new Response(
        JSON.stringify({ error: "no_provider_token", message: "Token do Google não disponível. Faça login novamente com Google." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

    if (action === "delete" && google_event_id) {
      const res = await fetch(`${CALENDAR_API}/${google_event_id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${provider_token}` },
      });
      // 204 or 410 are both fine
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build Google Calendar event
    const startDateTime = appointment.date_time;
    const endDate = new Date(new Date(startDateTime).getTime() + 60 * 60 * 1000);
    const endDateTime = endDate.toISOString();

    const professionalName = appointment.professional_name || "";
    const clinicName = appointment.clinic_name || "";
    const summary = professionalName
      ? `Consulta — ${professionalName}`
      : clinicName
      ? `Consulta — ${clinicName}`
      : "Consulta Médica";

    const descriptionParts: string[] = [];
    if (appointment.chief_complaint) descriptionParts.push(`Queixa: ${appointment.chief_complaint}`);
    if (professionalName) descriptionParts.push(`Profissional: ${professionalName}`);
    if (appointment.specialty) descriptionParts.push(`Especialidade: ${appointment.specialty}`);
    if (clinicName) descriptionParts.push(`Clínica: ${clinicName}`);
    if (appointment.clinic_phone) descriptionParts.push(`Telefone: ${appointment.clinic_phone}`);
    if (appointment.notes) descriptionParts.push(`Observações: ${appointment.notes}`);

    const event = {
      summary,
      description: descriptionParts.join("\n"),
      location: appointment.clinic_address || undefined,
      start: { dateTime: startDateTime, timeZone: "America/Sao_Paulo" },
      end: { dateTime: endDateTime, timeZone: "America/Sao_Paulo" },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }, { method: "popup", minutes: 30 }] },
    };

    let url = CALENDAR_API;
    let method = "POST";

    if (action === "update" && google_event_id) {
      url = `${CALENDAR_API}/${google_event_id}`;
      method = "PUT";
    }

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${provider_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("Google Calendar API error:", res.status, errorText);
      return new Response(
        JSON.stringify({ error: "google_api_error", message: `Erro ao sincronizar com Google Calendar (${res.status})`, details: errorText }),
        { status: res.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();
    return new Response(
      JSON.stringify({ success: true, event_id: data.id, html_link: data.htmlLink }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("sync-google-calendar error:", err);
    return new Response(
      JSON.stringify({ error: "internal_error", message: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
