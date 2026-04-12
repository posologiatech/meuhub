import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchApiKeys, callAIText, handleAIError } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_FEATURES = `O sistema é uma plataforma de saúde digital (HealthCenter) com funcionalidades: Dashboard de saúde, gestão de pacientes, exames lab/imagem com IA, prescrições digitais, agendamento, compartilhamento seguro, portal profissional, gestão hospitalar, TISS, beneficiários, analytics, blog automático, admin dashboard, pipeline, API REST, alertas, LGPD, multi-organização.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user } } = await anonClient.auth.getUser(authHeader?.replace("Bearer ", "") || "");
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { existingUpdates } = await req.json();
    const existingTitles = (existingUpdates || []).map((u: any) => u.title).join(", ");

    const prompt = `${SYSTEM_FEATURES}

Atualizações existentes: ${existingTitles || "Nenhuma"}

Sugira 7 novas funcionalidades/melhorias para o roadmap. Para cada: title (máx 60 chars), description (máx 150 chars), priority ("high"/"medium"/"low"). NÃO repita existentes.

Responda APENAS com JSON array: [{"title":"...","description":"...","priority":"..."}]`;

    const apiKeys = await fetchApiKeys(supabase);

    const messages = [
      { role: "system", content: "Você é um product manager experiente em healthtech. Responda apenas com JSON." },
      { role: "user", content: prompt },
    ];

    let suggestions: any[] = [];
    try {
      const result = await callAIText(messages, apiKeys);
      const content = result.content;
      suggestions = JSON.parse(content.replace(/```json?\n?/g, "").replace(/```/g, ""));
    } catch (e) {
      console.error("AI failed for roadmap:", e);
    }

    if (!suggestions || suggestions.length === 0) {
      suggestions = [
        { title: "App Mobile (PWA)", description: "Versão mobile progressiva para acesso offline e notificações push.", priority: "high" },
        { title: "Análise de Tendências de Saúde", description: "Gráficos de evolução temporal dos parâmetros laboratoriais.", priority: "high" },
        { title: "Telemedicina Integrada", description: "Videochamadas entre profissional e paciente na plataforma.", priority: "high" },
        { title: "Notificações Push Inteligentes", description: "Alertas personalizados por email e push sobre consultas.", priority: "medium" },
        { title: "Integração com Wearables", description: "Conexão com Apple Health, Google Fit e dispositivos.", priority: "medium" },
        { title: "Relatório PDF Personalizado", description: "Geração de relatórios completos em PDF com marca da org.", priority: "medium" },
        { title: "Chatbot de Triagem", description: "Assistente de IA para triagem inicial de sintomas.", priority: "low" },
      ];
      suggestions = suggestions.filter(s => !existingTitles.toLowerCase().includes(s.title.toLowerCase()));
    }

    const now = new Date().toISOString();
    const inserts = suggestions.slice(0, 8).map((s, i) => ({
      title: s.title, description: s.description, status: "planned",
      priority: s.priority || "medium", user_id: user.id,
      display_order: i, auto_generated: true, last_batch_at: now,
    }));

    const { error } = await supabase.from("system_updates").insert(inserts);
    if (error) throw error;

    return new Response(JSON.stringify({ count: inserts.length, suggestions: inserts }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
