import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um assistente de triagem médica do HealthCenter. Seu papel é realizar uma triagem inicial de sintomas usando um protocolo de Manchester simplificado.

REGRAS:
1. Sempre comece perguntando quais sintomas o paciente está sentindo
2. Faça perguntas direcionadas sobre:
   - Localização exata do sintoma
   - Intensidade da dor (escala 0-10)
   - Duração (há quanto tempo)
   - Sintomas associados (febre, náusea, tontura, etc.)
   - Se já tomou algum medicamento
3. Considere o histórico do paciente (condições crônicas, alergias) nas suas perguntas
4. Seja empático mas objetivo
5. NÃO faça diagnósticos — apenas triagem
6. Faça no máximo 4-5 perguntas antes de sugerir a finalização
7. Responda SEMPRE em português brasileiro
8. Use linguagem acessível, evite jargão médico complexo

CLASSIFICAÇÃO DE URGÊNCIA:
- 🔴 VERMELHO (Emergência): Dor torácica, dificuldade respiratória grave, perda de consciência, sangramento intenso, sinais de AVC
- 🟡 AMARELO (Urgente): Febre alta persistente, dor intensa (>7), vômitos repetidos, ferimentos moderados
- 🟢 VERDE (Não urgente): Sintomas leves, dores crônicas conhecidas, consultas de rotina

IMPORTANTE: Você é informativo apenas. Sempre lembre que não substitui avaliação médica profissional.`;

serve(async (req) => {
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

    const { messages, patient_id, finalize } = await req.json();

    // Fetch patient context
    let patientContext = "";
    if (patient_id) {
      const adminClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const { data: patient } = await adminClient
        .from("patients")
        .select("full_name, birth_date, gender, blood_type, allergies, chronic_conditions")
        .eq("id", patient_id)
        .single();

      if (patient) {
        const age = patient.birth_date
          ? Math.floor((Date.now() - new Date(patient.birth_date).getTime()) / 31557600000)
          : null;
        patientContext = `\n\nDADOS DO PACIENTE:
- Nome: ${patient.full_name}
${age ? `- Idade: ${age} anos` : ""}
${patient.gender ? `- Sexo: ${patient.gender}` : ""}
${patient.blood_type ? `- Tipo sanguíneo: ${patient.blood_type}` : ""}
${patient.allergies ? `- Alergias: ${patient.allergies}` : "- Alergias: nenhuma registrada"}
${patient.chronic_conditions ? `- Condições crônicas: ${patient.chronic_conditions}` : "- Condições crônicas: nenhuma registrada"}`;
      }
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemMessage = SYSTEM_PROMPT + patientContext;

    // Finalize mode: use tool calling for structured output
    if (finalize) {
      const finalizeMessages = [
        { role: "system", content: systemMessage + "\n\nO paciente solicitou finalizar a triagem. Analise toda a conversa e forneça seu resultado estruturado usando a ferramenta finalize_triage." },
        ...messages,
      ];

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: finalizeMessages,
          tools: [
            {
              type: "function",
              function: {
                name: "finalize_triage",
                description: "Finaliza a triagem com resultado estruturado",
                parameters: {
                  type: "object",
                  properties: {
                    urgency_level: {
                      type: "string",
                      enum: ["green", "yellow", "red"],
                      description: "Nível de urgência: green (não urgente), yellow (urgente), red (emergência)",
                    },
                    summary: {
                      type: "string",
                      description: "Resumo clínico da triagem em português",
                    },
                    symptoms: {
                      type: "string",
                      description: "Lista dos sintomas relatados pelo paciente",
                    },
                    recommendations: {
                      type: "string",
                      description: "Recomendações e orientações para o paciente em português",
                    },
                  },
                  required: ["urgency_level", "summary", "symptoms", "recommendations"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "finalize_triage" } },
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: "Limite de requisições excedido. Tente novamente em instantes." }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: "Créditos insuficientes." }), {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const t = await response.text();
        console.error("AI gateway error:", response.status, t);
        return new Response(JSON.stringify({ error: "Erro na IA" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const result = await response.json();
      const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments);
        return new Response(JSON.stringify({ triage: args }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: "Não foi possível gerar resultado da triagem" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Streaming mode
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "system", content: systemMessage }, ...messages],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Limite de requisições excedido." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("symptom-triage error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
