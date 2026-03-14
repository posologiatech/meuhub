import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PubMedArticle {
  pmid: string;
  title: string;
  abstract: string;
  authors: string;
  journal: string;
  pubDate: string;
  doi: string;
}

async function searchPubMed(query: string): Promise<string[]> {
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&reldate=1&datetype=edat&retmax=15&retmode=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`PubMed esearch error: ${res.status}`);
  const data = await res.json();
  return data.esearchresult?.idlist || [];
}

async function fetchPubMedArticles(ids: string[]): Promise<PubMedArticle[]> {
  if (ids.length === 0) return [];
  const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${ids.join(",")}&retmode=xml`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`PubMed efetch error: ${res.status}`);
  const xml = await res.text();

  const articles: PubMedArticle[] = [];
  const articleBlocks = xml.split("<PubmedArticle>");

  for (let i = 1; i < articleBlocks.length; i++) {
    const block = articleBlocks[i];
    const pmid = block.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1] || "";
    const title = block.match(/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/)?.[1]?.replace(/<[^>]+>/g, "") || "";
    const abstractParts = block.match(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g) || [];
    const abstract = abstractParts.map(p => p.replace(/<[^>]*>/g, "").trim()).join(" ") || "No abstract available.";
    
    const authorBlocks = block.match(/<Author[^>]*>[\s\S]*?<\/Author>/g) || [];
    const authors = authorBlocks.slice(0, 5).map(a => {
      const last = a.match(/<LastName>(.*?)<\/LastName>/)?.[1] || "";
      const first = a.match(/<ForeName>(.*?)<\/ForeName>/)?.[1] || "";
      return `${last} ${first}`.trim();
    }).join(", ");

    const journal = block.match(/<Title>([\s\S]*?)<\/Title>/)?.[1] || "";
    const year = block.match(/<PubDate>[\s\S]*?<Year>(\d+)<\/Year>/)?.[1] || "";
    const month = block.match(/<PubDate>[\s\S]*?<Month>(.*?)<\/Month>/)?.[1] || "";
    const doi = block.match(/<ArticleId IdType="doi">(.*?)<\/ArticleId>/)?.[1] || "";

    articles.push({ pmid, title, abstract, authors, journal, pubDate: `${month} ${year}`.trim(), doi });
  }
  return articles;
}

async function callAI(apiKey: string, messages: any[]): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages, stream: false }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`AI error ${res.status}: ${text}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

async function generatePostForTopic(
  supabaseAdmin: any,
  lovableKey: string,
  topic: { id: string; name: string; pubmed_query: string; language: string }
) {
  console.log(`Generating post for topic: ${topic.name} (${topic.id})`);

  // 1. Search PubMed
  const ids = await searchPubMed(topic.pubmed_query);
  console.log(`Found ${ids.length} PubMed articles`);

  if (ids.length === 0) {
    console.log(`No articles found for topic ${topic.name}, skipping`);
    return { skipped: true, reason: "no_articles" };
  }

  // 2. Fetch article details
  const articles = await fetchPubMedArticles(ids);
  console.log(`Fetched ${articles.length} article details`);

  // 3. Build prompt
  const articlesText = articles.map((a, i) =>
    `[${i + 1}] "${a.title}" - ${a.authors} (${a.journal}, ${a.pubDate})\nDOI: ${a.doi || "N/A"}\nResumo: ${a.abstract}`
  ).join("\n\n");

  const lang = topic.language === "pt-BR" ? "português do Brasil" : topic.language;

  const systemPrompt = `Você é um redator científico especializado em divulgação acadêmica. Escreva artigos informativos, acessíveis e bem estruturados em ${lang}. Use linguagem profissional mas acessível a estudantes e profissionais de saúde.`;

  const userPrompt = `Com base nos artigos científicos publicados nas últimas 24 horas sobre "${topic.name}", escreva um post de blog com aproximadamente 2000 palavras em ${lang}.

ESTRUTURA OBRIGATÓRIA:
1. Título atrativo e informativo
2. Resumo de 2-3 frases (será usado como excerpt)
3. Introdução contextualizando o tema
4. Desenvolvimento organizado em seções com subtítulos (##)
5. Análise crítica e implicações práticas
6. Conclusão
7. Referências citadas no formato: Autor et al. (Ano). Título. Journal. DOI: xxx

FORMATO DE RESPOSTA:
Primeira linha: apenas o título (sem #)
Segunda linha: vazia
Terceira linha: RESUMO: seguido do resumo de 2-3 frases
Quarta linha: vazia
Resto: conteúdo em markdown

ARTIGOS PARA BASEAR O POST:

${articlesText}

IMPORTANTE: Cite as fontes ao longo do texto usando [1], [2], etc. Mantenha fidelidade científica.`;

  const content = await callAI(lovableKey, [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  // 4. Parse title and summary from content
  const lines = content.split("\n");
  const title = lines[0]?.replace(/^#*\s*/, "").trim() || `${topic.name} - Novidades do dia`;
  
  let summary = "";
  let bodyContent = content;
  const summaryIdx = lines.findIndex(l => l.startsWith("RESUMO:"));
  if (summaryIdx !== -1) {
    summary = lines[summaryIdx].replace("RESUMO:", "").trim();
    // Remove title and summary lines from body
    bodyContent = lines.slice(summaryIdx + 2).join("\n").trim();
  } else {
    summary = lines.slice(1, 4).filter(l => l.trim()).join(" ").substring(0, 300);
    bodyContent = lines.slice(1).join("\n").trim();
  }

  // 5. Insert post
  const { error } = await supabaseAdmin.from("blog_posts").insert({
    topic_id: topic.id,
    title,
    content: bodyContent,
    summary,
    pubmed_articles: articles.map(a => ({ pmid: a.pmid, title: a.title, doi: a.doi, authors: a.authors, journal: a.journal })),
    status: "published",
    published_at: new Date().toISOString(),
  });

  if (error) throw new Error(`Insert error: ${error.message}`);
  console.log(`Post published: "${title}"`);
  return { title, articlesUsed: articles.length };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const body = await req.json().catch(() => ({}));
    const { topic_id, mode } = body;

    // Manual trigger for a specific topic (requires auth)
    if (topic_id) {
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
      const { data: isAdmin } = await supabaseAuth.rpc("has_role", { _user_id: claimsData.claims.sub, _role: "admin" });
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: "Admin required" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: topic, error: topicErr } = await supabaseAdmin.from("blog_topics").select("*").eq("id", topic_id).single();
      if (topicErr || !topic) {
        return new Response(JSON.stringify({ error: "Topic not found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const result = await generatePostForTopic(supabaseAdmin, LOVABLE_API_KEY, topic);
      return new Response(JSON.stringify({ success: true, ...result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Cron mode: generate posts for topics due this hour
    if (mode === "cron") {
      const now = new Date();
      const currentHour = now.getUTCHours().toString().padStart(2, "0");
      const today = now.toISOString().split("T")[0];

      const { data: topics } = await supabaseAdmin
        .from("blog_topics")
        .select("*")
        .eq("is_active", true);

      if (!topics || topics.length === 0) {
        return new Response(JSON.stringify({ message: "No active topics" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const results: any[] = [];
      for (const topic of topics) {
        // Check if schedule_time hour matches current hour
        const topicHour = topic.schedule_time?.substring(0, 2);
        if (topicHour !== currentHour) continue;

        // Check if already generated today
        const { data: existing } = await supabaseAdmin
          .from("blog_posts")
          .select("id")
          .eq("topic_id", topic.id)
          .gte("created_at", `${today}T00:00:00Z`)
          .limit(1);

        if (existing && existing.length > 0) {
          results.push({ topic: topic.name, skipped: true, reason: "already_generated_today" });
          continue;
        }

        try {
          const result = await generatePostForTopic(supabaseAdmin, LOVABLE_API_KEY, topic);
          results.push({ topic: topic.name, ...result });
        } catch (e) {
          console.error(`Failed for topic ${topic.name}:`, e);
          results.push({ topic: topic.name, error: e instanceof Error ? e.message : "Unknown error" });
        }
      }

      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Provide topic_id or mode=cron" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-blog-post error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
