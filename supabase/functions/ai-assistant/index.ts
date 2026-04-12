import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchApiKeys, callAIText, logAIUsage, handleAIError } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub;

    const { prompt, currentText, type } = await req.json();

    const healthTypes = ["translate", "translate_query", "search_icd", "search_drug", "search_procedure"];
    const requiresAdmin = !healthTypes.includes(type);

    if (requiresAdmin) {
      const { data: hasAdminRole } = await supabaseAuth.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (!hasAdminRole) {
        return new Response(JSON.stringify({ error: "Admin access required" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    let systemPrompt = "";
    if (type === "rewrite") {
      systemPrompt = `Você é um assistente de redação profissional para um site educacional do Prof. Sérgio Araújo. Reescreva o texto fornecido de forma mais profissional e impactante, mantendo o mesmo sentido. Responda APENAS com o texto reescrito, sem explicações ou formatação extra. O texto deve ser em português do Brasil.`;
    } else if (type === "generate") {
      systemPrompt = `Você é um assistente de redação profissional para um site educacional do Prof. Sérgio Araújo. Gere um texto baseado na instrução do usuário. O texto deve ser profissional, conciso e impactante. Responda APENAS com o texto gerado, sem explicações ou formatação extra. O texto deve ser em português do Brasil.`;
    } else if (type === "suggest_description") {
      systemPrompt = `Você é um assistente que cria descrições curtas para serviços educacionais. Gere uma descrição de no máximo 2 frases para o serviço descrito. Responda APENAS com a descrição, sem aspas ou formatação extra. O texto deve ser em português do Brasil.`;
    } else if (type === "suggest_palette") {
      systemPrompt = `Você é um designer especialista em paletas de cores para sites profissionais. O usuário vai descrever o estilo desejado. Responda APENAS com um JSON válido no formato: {\\"primary\\":\\"HSL_VALUE\\",\\"accent\\":\\"HSL_VALUE\\",\\"background\\":\\"HSL_VALUE\\",\\"foreground\\":\\"HSL_VALUE\\"} Onde HSL_VALUE é no formato \\"H S% L%\\" (ex: \\"220 70% 35%\\"). Sem explicações, apenas o JSON.`;
    } else if (type === "translate") {
      systemPrompt = `Você é um tradutor médico-farmacêutico profissional. Traduza o texto a seguir do inglês para o português do Brasil. Mantenha a terminologia técnica médica precisa. Responda APENAS com a tradução, sem explicações ou formatação extra. Se o texto já estiver em português, retorne-o como está.`;
    } else if (type === "translate_query") {
      systemPrompt = `Você é um tradutor médico-farmacêutico. Traduza o termo ou frase médica a seguir para o inglês. Se já estiver em inglês, retorne como está. Responda APENAS com a tradução, sem explicações. Exemplos: "ezetimiba" -> "ezetimibe", "semaglutida e sarcopenia" -> "semaglutide and sarcopenia"`;
    } else if (type === "search_icd") {
      systemPrompt = `Você é um especialista em codificação médica CID-10 e CID-11 (ICD-10/ICD-11). O usuário vai descrever uma doença, sintoma ou condição. Encontre os códigos CID correspondentes. Responda APENAS com um JSON válido no formato: [{"code":"CÓDIGO_CID","description":"Nome da doença em português","chapter":"Capítulo","details":"Breve descrição clínica"}] Retorne de 1 a 10 resultados mais relevantes. Use códigos CID-10 reais e válidos.`;
    } else if (type === "search_drug") {
      systemPrompt = `Você é um farmacêutico clínico especialista em medicamentos brasileiros e internacionais. O usuário vai buscar informações sobre um medicamento ou classe terapêutica. Responda APENAS com um JSON válido no formato: [{"name":"Nome do medicamento","generic_name":"Princípio ativo","class":"Classe terapêutica","indications":"Indicações principais","contraindications":"Contraindicações","dosage":"Posologia padrão","side_effects":"Efeitos colaterais comuns","reg":"Tipo de receita (MIP/C1/B1/A)"}] Retorne de 1 a 5 resultados mais relevantes.`;
    } else if (type === "search_procedure") {
      systemPrompt = `Você é um especialista em faturamento TISS/ANS e tabela de procedimentos médicos brasileiros. O usuário vai buscar um procedimento médico. Encontre os códigos TUSS/TISS correspondentes. Responda APENAS com um JSON válido no formato: [{"code":"CÓDIGO_TUSS","description":"Nome do procedimento","type":"Tipo","porte":"Porte do procedimento","detail":"Descrição detalhada do procedimento"}] Retorne de 1 a 10 resultados mais relevantes.`;
    }

    const messages = [{ role: "system", content: systemPrompt }];
    if (currentText) {
      messages.push({ role: "user", content: `Texto atual: "${currentText}"\n\nInstrução: ${prompt || "Reescreva de forma mais profissional."}` });
    } else {
      messages.push({ role: "user", content: prompt });
    }

    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    try {
      const result = await callAIText(messages, apiKeys);
      await logAIUsage(supabaseAdmin, userId as string, result.provider, type, result.tokensInput, result.tokensOutput);
      return new Response(JSON.stringify({ result: result.content, provider: result.provider }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (e) {
      const errResp = handleAIError(e, corsHeaders);
      if (errResp) return errResp;
      throw e;
    }
  } catch (e) {
    console.error("ai-assistant error:", e);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
