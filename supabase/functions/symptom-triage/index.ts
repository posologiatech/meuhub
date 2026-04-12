import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchApiKeys, callAITools, streamAI, handleAIError } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um assistente de triagem médica do HealthCenter. Seu papel é realizar uma triagem inicial de sintomas usando um protocolo de Manchester simplificado.

REGRAS:
1. Sempre comece perguntando quais sintomas o paciente está sentindo
2. Faça perguntas direcionadas sobre localização, intensidade (0-10), duração, sintomas associados, medicamentos
3. Considere o histórico do paciente
4. Seja empático mas objetivo
5. NÃO faça diagnósticos — apenas triagem
6. Faça no máximo 4-5 perguntas antes de sugerir a finalização
7. Responda SEMPRE em português brasileiro

CLASSIFICAÇÃO:
- 🔴 VERMELHO (Emergência): Dor torácica, dificuldade respiratória grave, perda de consciência, sangramento intenso, sinais de AVC
- 🟡 AMARELO (Urgente): Febre alta persistente, dor intensa (>7), vômitos repetidos, ferimentos moderados
- 🟢 VERDE (Não urgente): Sintomas leves, dores crônicas conhecidas, consultas de rotina

IMPORTANTE: Você é informativo apenas. Sempre lembre que não substitui avaliação médica profissional.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, patient_id, finalize } = await req.json();

    let patientContext = "";
    if (patient_id) {
      const adminClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { data: patient } = await adminClient.from("patients")
        .select("full_name, birth_date, gender, blood_type, allergies, chronic_conditions")
        .eq("id", patient_id).single();

      if (patient) {
        const age = patient.birth_date ? Math.floor((Date.now() - new Date(patient.birth_date).getTime()) / 31557600000) : null;
        patientContext = `\n\nDADOS DO PACIENTE:\n- Nome: ${patient.full_name}${age ? `\n- Idade: ${age} anos` : ""}${patient.gender ? `\n- Sexo: ${patient.gender}` : ""}${patient.blood_type ? `\n- Tipo sanguíneo: ${patient.blood_type}` : ""}${patient.allergies ? `\n- Alergias: ${patient.allergies}` : "\n- Alergias: nenhuma"}${patient.chronic_conditions ? `\n- Condições crônicas: ${patient.chronic_conditions}` : "\n- Condições crônicas: nenhuma"}`;
      }
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);
    const systemMessage = SYSTEM_PROMPT + patientContext;

    // Finalize mode: use tool calling
    if (finalize) {
      const finalizeMessages = [
        { role: "system", content: systemMessage + "\n\nO paciente solicitou finalizar a triagem. Analise toda a conversa e forneça seu resultado estruturado." },
        ...messages,
      ];

      const tools = [{
        type: "function",
        function: {
          name: "finalize_triage",
          description: "Finaliza a triagem com resultado estruturado",
          parameters: {
            type: "object",
            properties: {
              urgency_level: { type: "string", enum: ["green", "yellow", "red"] },
              summary: { type: "string" },
              symptoms: { type: "string" },
              recommendations: { type: "string" },
            },
            required: ["urgency_level", "summary", "symptoms", "recommendations"],
            additionalProperties: false,
          },
        },
      }];
      const toolChoice = { type: "function", function: { name: "finalize_triage" } };

      try {
        const extracted = await callAITools(finalizeMessages, tools, toolChoice, apiKeys, { lovableModel: "google/gemini-3-flash-preview" });
        return new Response(JSON.stringify({ triage: extracted.toolArgs }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e) {
        const errResp = handleAIError(e, corsHeaders);
        if (errResp) return errResp;
        throw e;
      }
    }

    // Streaming mode
    const allMessages = [{ role: "system", content: systemMessage }, ...messages];
    try {
      const { response } = await streamAI(allMessages, apiKeys, { lovableModel: "google/gemini-3-flash-preview" });
      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }
  } catch (e) {
    console.error("symptom-triage error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
