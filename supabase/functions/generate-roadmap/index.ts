import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_FEATURES = `
O sistema é uma plataforma de saúde digital (HealthCenter) com as seguintes funcionalidades existentes:
- Dashboard de saúde com score de saúde personalizado
- Gestão de pacientes com perfil completo
- Exames laboratoriais com análise por IA
- Exames de imagem com laudos e achados por IA
- Prescrições digitais com análise de interações
- Agendamento de consultas integrado ao Google Calendar
- Compartilhamento seguro de dados via links temporários
- Portal do profissional de saúde
- Gestão hospitalar (leitos, internações, unidades)
- Autorizações TISS para operadoras
- Gestão de beneficiários e rede credenciada
- Analytics populacionais
- Blog automático com artigos baseados em PubMed
- Dashboard administrativo com métricas, bookmarks, servidores
- Pipeline de atualizações (changelog e roadmap)
- API REST com webhooks e chaves de API
- Alertas de saúde inteligentes
- Conformidade LGPD com consentimentos e exportação de dados
- Sistema multi-organização com roles (owner, admin, professional, member)
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth
    const anonClient = createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!
    );
    const {
      data: { user },
    } = await anonClient.auth.getUser(
      authHeader?.replace("Bearer ", "") || ""
    );
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { existingUpdates } = await req.json();
    const existingTitles = (existingUpdates || [])
      .map((u: any) => u.title)
      .join(", ");

    const prompt = `${SYSTEM_FEATURES}

Atualizações já existentes no sistema: ${existingTitles || "Nenhuma"}

Com base no contexto acima, sugira exatamente 7 novas funcionalidades ou melhorias altamente relevantes para o roadmap do sistema.
Para cada item, forneça:
- title: título curto e objetivo (máx 60 caracteres)
- description: descrição em uma frase (máx 150 caracteres)  
- priority: "high", "medium" ou "low" (distribua: 2-3 high, 2-3 medium, 1-2 low)

NÃO repita funcionalidades que já existem. Foque em melhorias inovadoras, integrações úteis e features que agreguem valor real aos usuários.

Responda APENAS com um JSON array válido, sem markdown:
[{"title":"...","description":"...","priority":"..."}]`;

    // Use Lovable API or fallback to a simple generation
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    let suggestions: Array<{
      title: string;
      description: string;
      priority: string;
    }> = [];

    // Try OpenAI-compatible endpoint
    try {
      const response = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${lovableApiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content:
                  "Você é um product manager experiente em healthtech. Responda apenas com JSON.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.8,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || "[]";
        suggestions = JSON.parse(
          content.replace(/```json?\n?/g, "").replace(/```/g, "")
        );
      }
    } catch {
      // Fallback: generate static relevant suggestions
    }

    // Fallback if AI didn't work
    if (!suggestions || suggestions.length === 0) {
      suggestions = [
        {
          title: "App Mobile (PWA)",
          description:
            "Versão mobile progressiva para acesso offline e notificações push.",
          priority: "high",
        },
        {
          title: "Análise de Tendências de Saúde",
          description:
            "Gráficos de evolução temporal dos parâmetros laboratoriais do paciente.",
          priority: "high",
        },
        {
          title: "Telemedicina Integrada",
          description:
            "Videochamadas entre profissional e paciente diretamente na plataforma.",
          priority: "high",
        },
        {
          title: "Notificações Push Inteligentes",
          description:
            "Alertas personalizados por email e push sobre consultas e resultados.",
          priority: "medium",
        },
        {
          title: "Integração com Wearables",
          description:
            "Conexão com Apple Health, Google Fit e dispositivos de monitoramento.",
          priority: "medium",
        },
        {
          title: "Relatório PDF Personalizado",
          description:
            "Geração de relatórios completos em PDF com marca da organização.",
          priority: "medium",
        },
        {
          title: "Chatbot de Triagem",
          description:
            "Assistente de IA para triagem inicial de sintomas antes da consulta.",
          priority: "low",
        },
      ];

      // Filter out existing
      suggestions = suggestions.filter(
        (s) =>
          !existingTitles.toLowerCase().includes(s.title.toLowerCase())
      );
    }

    // Insert suggestions
    const now = new Date().toISOString();
    const inserts = suggestions.slice(0, 8).map((s, i) => ({
      title: s.title,
      description: s.description,
      status: "planned",
      priority: s.priority || "medium",
      user_id: user.id,
      display_order: i,
      auto_generated: true,
      last_batch_at: now,
    }));

    const { error } = await supabase.from("system_updates").insert(inserts);
    if (error) throw error;

    return new Response(
      JSON.stringify({ count: inserts.length, suggestions: inserts }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
