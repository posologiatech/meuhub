import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const userId = claimsData.claims.sub;

    const { patient_id } = await req.json();
    if (!patient_id) {
      return new Response(JSON.stringify({ error: "patient_id required" }), { status: 400, headers: corsHeaders });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch vitals data for the last 90 days
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { data: vitals } = await supabaseAdmin
      .from("wearable_vitals")
      .select("metric_type, value, value_secondary, unit, recorded_at, source")
      .eq("user_id", userId)
      .eq("patient_id", patient_id)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true });

    if (!vitals || vitals.length === 0) {
      return new Response(JSON.stringify({ insights: null, message: "Sem dados suficientes para análise." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch patient info for context
    const { data: patient } = await supabaseAdmin
      .from("patients")
      .select("full_name, birth_date, gender, chronic_conditions, allergies")
      .eq("id", patient_id)
      .single();

    // Group vitals by metric type and compute aggregates
    const grouped: Record<string, { values: number[]; dates: string[]; latest: number; unit: string; secondaryValues: (number | null)[] }> = {};
    for (const v of vitals) {
      if (!grouped[v.metric_type]) {
        grouped[v.metric_type] = { values: [], dates: [], latest: v.value, unit: v.unit, secondaryValues: [] };
      }
      grouped[v.metric_type].values.push(v.value);
      grouped[v.metric_type].dates.push(v.recorded_at);
      grouped[v.metric_type].latest = v.value;
      grouped[v.metric_type].secondaryValues.push(v.value_secondary);
    }

    const metricLabels: Record<string, string> = {
      heart_rate: "Frequência Cardíaca",
      steps: "Passos",
      sleep_hours: "Horas de Sono",
      sleep_quality: "Qualidade do Sono",
      sleep_deep: "Sono Profundo",
      sleep_efficiency: "Eficiência do Sono",
      sleep_bpm: "FC durante Sono",
      waking_bpm: "FC ao Despertar",
      sleep_awake: "Tempo Acordado (sono)",
      sleep_spo2: "SpO2 durante Sono",
      hrv: "Variabilidade da Frequência Cardíaca (HRV)",
      resp_rate: "Frequência Respiratória",
      weight: "Peso",
      blood_pressure: "Pressão Arterial",
      spo2: "Saturação de Oxigênio (SpO2)",
      temperature: "Temperatura Corporal",
      blood_glucose: "Glicemia",
    };

    const metricSummaries = Object.entries(grouped).map(([type, data]) => {
      const avg = data.values.reduce((a, b) => a + b, 0) / data.values.length;
      const min = Math.min(...data.values);
      const max = Math.max(...data.values);
      const recent7 = data.values.slice(-7);
      const avg7 = recent7.length > 0 ? recent7.reduce((a, b) => a + b, 0) / recent7.length : avg;
      const label = metricLabels[type] || type;
      let summary = `${label} (${data.unit}): ${data.values.length} registros, Média geral: ${avg.toFixed(2)}, Média 7 dias: ${avg7.toFixed(2)}, Mín: ${min.toFixed(2)}, Máx: ${max.toFixed(2)}, Último: ${data.latest}`;
      
      // Add secondary values for blood pressure
      if (type === "blood_pressure") {
        const secVals = data.secondaryValues.filter((v): v is number => v != null);
        if (secVals.length > 0) {
          const secAvg = secVals.reduce((a, b) => a + b, 0) / secVals.length;
          summary += ` | Diastólica - Média: ${secAvg.toFixed(0)}, Última: ${secVals[secVals.length - 1]}`;
        }
      }
      return summary;
    }).join("\n");

    // Determine which categories of data are available
    const availableCategories: string[] = [];
    const sleepMetrics = ["sleep_hours", "sleep_quality", "sleep_deep", "sleep_efficiency", "sleep_bpm", "sleep_awake", "sleep_spo2", "waking_bpm"];
    const heartMetrics = ["heart_rate", "hrv", "resp_rate"];
    const activityMetrics = ["steps"];
    const bodyMetrics = ["weight", "blood_pressure", "spo2", "temperature", "blood_glucose"];

    const metricKeys = Object.keys(grouped);
    if (metricKeys.some(k => sleepMetrics.includes(k))) availableCategories.push("sono");
    if (metricKeys.some(k => heartMetrics.includes(k))) availableCategories.push("cardiovascular");
    if (metricKeys.some(k => activityMetrics.includes(k))) availableCategories.push("atividade física");
    if (metricKeys.some(k => bodyMetrics.includes(k))) availableCategories.push("sinais vitais gerais");

    const patientContext = patient
      ? `Paciente: ${patient.full_name}, Nascimento: ${patient.birth_date || "N/I"}, Sexo: ${patient.gender || "N/I"}, Condições: ${patient.chronic_conditions || "Nenhuma"}, Alergias: ${patient.allergies || "Nenhuma"}`
      : "Paciente não identificado";

    const systemPrompt = `Você é um especialista em medicina e saúde digital. Analise TODOS os dados de saúde do paciente (não apenas sono) e gere um relatório conciso e acionável.

Os dados disponíveis incluem as seguintes categorias: ${availableCategories.join(", ")}.

IMPORTANTE: 
- Você NÃO é um médico. Suas análises são informativas e não substituem consulta médica.
- Analise TODAS as métricas disponíveis, não apenas sono.
- Identifique correlações entre diferentes métricas (ex: relação entre passos/atividade e qualidade do sono, FC e exercício).
- Para dados do Apple Health (passos, FC, SpO2, etc), gere insights específicos sobre atividade física, saúde cardiovascular e tendências gerais.

Responda EXATAMENTE no seguinte formato JSON (sem markdown, sem code blocks):
{
  "health_score": <número 0-100 representando a saúde geral baseada em TODOS os dados disponíveis>,
  "summary": "<resumo de 2-3 frases sobre a saúde geral baseada em todos os dados>",
  "indicators": [
    {
      "label": "<nome do indicador>",
      "value": "<valor formatado>",
      "status": "<good|warning|critical>",
      "interpretation": "<o que isso significa para o paciente em 1 frase>"
    }
  ],
  "insights": [
    {
      "title": "<título curto do insight>",
      "description": "<explicação prática e acionável em 2-3 frases>",
      "category": "<sleep|heart|activity|general>"
    }
  ],
  "recommendations": ["<recomendação prática 1>", "<recomendação prática 2>", "<recomendação prática 3>"]
}

Gere entre 4-8 indicadores cobrindo todas as categorias de dados disponíveis e 4-6 insights relevantes. 
Use a categoria "activity" para insights sobre passos e exercícios.
Use a categoria "heart" para FC, HRV, pressão arterial.
Use a categoria "sleep" para dados de sono.
Use a categoria "general" para peso, temperatura, SpO2, glicemia e correlações entre métricas.
Foque em padrões, tendências e anomalias nos dados. Use linguagem acessível e empática.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `${patientContext}\n\nCATEGORIAS DISPONÍVEIS: ${availableCategories.join(", ")}\n\nDADOS DOS ÚLTIMOS 90 DIAS:\n${metricSummaries}\n\nTotal de registros: ${vitals.length}` },
        ],
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      throw new Error("AI analysis failed");
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    let insights;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      insights = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      // Normalize: support both health_score and sleep_score for backwards compat
      if (insights && !insights.health_score && insights.sleep_score) {
        insights.health_score = insights.sleep_score;
      }
    } catch {
      console.error("Failed to parse AI response:", content);
      insights = null;
    }

    return new Response(JSON.stringify({ insights }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-vitals error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
