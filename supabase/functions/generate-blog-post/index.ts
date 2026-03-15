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

async function searchPubMed(query: string, reldate?: number): Promise<string[]> {
  let url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=50&retmode=json`;
  if (reldate) {
    url += `&reldate=${reldate}&datetype=edat`;
  }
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

function formatDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

async function generateCoverImage(
  apiKey: string,
  supabaseAdmin: any,
  title: string,
  topicName: string
): Promise<string | null> {
  try {
    console.log(`[COVER] Generating cover image for: ${title}`);
    const prompt = `Create a modern, professional blog cover image for a scientific/medical article about "${topicName}". The image should be abstract, using dark teal and cyan tones with subtle geometric or organic shapes. No text, no letters, no words. Clean, editorial, minimalist style suitable for a tech/science blog. Dark background.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });

    if (!res.ok) {
      console.error(`[COVER] AI image error: ${res.status}`);
      return null;
    }

    const data = await res.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!imageUrl) {
      console.error("[COVER] No image in response");
      return null;
    }

    // Extract base64 data and upload to Supabase Storage
    const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, "");
    const bytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    const fileName = `cover-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("blog-covers")
      .upload(fileName, bytes, { contentType: "image/png", upsert: true });

    if (uploadError) {
      console.error(`[COVER] Upload error: ${uploadError.message}`);
      return null;
    }

    const { data: urlData } = supabaseAdmin.storage.from("blog-covers").getPublicUrl(fileName);
    console.log(`[COVER] Image uploaded: ${urlData.publicUrl}`);
    return urlData.publicUrl;
  } catch (e) {
    console.error("[COVER] Failed to generate cover:", e);
    return null;
  }
}

// ===== FIRST RUN: Create the initial post =====
async function createInitialPost(
  supabaseAdmin: any,
  lovableKey: string,
  topic: { id: string; name: string; pubmed_query: string; language: string }
) {
  console.log(`[INITIAL] Creating first post for topic: ${topic.name}`);

  const ids = await searchPubMed(topic.pubmed_query); // No reldate = all available
  console.log(`Found ${ids.length} PubMed articles (all time)`);

  if (ids.length === 0) {
    console.log(`No articles found for topic ${topic.name}, skipping`);
    return { skipped: true, reason: "no_articles" };
  }

  const articles = await fetchPubMedArticles(ids);
  const lang = topic.language === "pt-BR" ? "português do Brasil" : topic.language;

  const articlesText = articles.map((a, i) =>
    `[${i + 1}] "${a.title}" - ${a.authors} (${a.journal}, ${a.pubDate})\nDOI: ${a.doi || "N/A"}\nResumo: ${a.abstract}`
  ).join("\n\n");

  const systemPrompt = `Você é um redator científico especializado em divulgação acadêmica. Escreva artigos informativos, acessíveis e bem estruturados em ${lang}. Use linguagem profissional mas acessível a estudantes e profissionais de saúde.`;

  const userPrompt = `Com base nos artigos científicos disponíveis sobre "${topic.name}", escreva um post de blog com aproximadamente 2000 palavras em ${lang}.

ESTRUTURA OBRIGATÓRIA:
1. Título atrativo e informativo
2. Resumo de 2-3 frases (será usado como excerpt)
3. Introdução contextualizando o tema (1-2 parágrafos curtos)
4. Desenvolvimento organizado em seções com subtítulos usando ## (h2) e ### (h3) quando necessário
5. Análise crítica e implicações práticas
6. Conclusão

FORMATO DE RESPOSTA:
Primeira linha: apenas o título (sem #)
Segunda linha: vazia
Terceira linha: RESUMO: seguido do resumo de 2-3 frases
Quarta linha: vazia
Resto: conteúdo em markdown

REGRAS DE FORMATAÇÃO IMPORTANTES:
- Use ## para títulos de seção e ### para subtítulos. Sempre deixe uma linha em branco antes e depois de cada título.
- Separe cada parágrafo com uma linha em branco. NUNCA junte dois parágrafos sem uma linha em branco entre eles.
- Mantenha parágrafos curtos (3-5 frases cada) para facilitar a leitura.
- Use **negrito** para termos-chave importantes.
- Use listas (- ou 1.) quando apropriado para organizar informações.
- NÃO use citações inline no texto como [1], [2], [Autor et al., Ano] etc. O texto deve fluir naturalmente sem marcadores de referência.
- NÃO inclua uma seção de referências no final do texto. As referências com links para o PubMed serão adicionadas automaticamente pelo sistema.
- Mantenha fidelidade científica, mas escreva de forma fluida e acessível.

ARTIGOS PARA BASEAR O POST:

${articlesText}`;

  const content = await callAI(lovableKey, [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const lines = content.split("\n");
  const title = lines[0]?.replace(/^#*\s*/, "").trim() || `${topic.name} - Revisão Científica`;
  
  let summary = "";
  let bodyContent = content;
  const summaryIdx = lines.findIndex(l => l.startsWith("RESUMO:"));
  if (summaryIdx !== -1) {
    summary = lines[summaryIdx].replace("RESUMO:", "").trim();
    bodyContent = lines.slice(summaryIdx + 2).join("\n").trim();
  } else {
    summary = lines.slice(1, 4).filter(l => l.trim()).join(" ").substring(0, 300);
    bodyContent = lines.slice(1).join("\n").trim();
  }

  // Generate cover image
  const coverUrl = await generateCoverImage(lovableKey, supabaseAdmin, title, topic.name);

  const { error } = await supabaseAdmin.from("blog_posts").insert({
    topic_id: topic.id,
    title,
    content: bodyContent,
    summary,
    cover_image_url: coverUrl,
    pubmed_articles: articles.map(a => ({ pmid: a.pmid, title: a.title, doi: a.doi, authors: a.authors, journal: a.journal })),
    status: "published",
    published_at: new Date().toISOString(),
    last_checked_at: new Date().toISOString(),
  });

  if (error) throw new Error(`Insert error: ${error.message}`);
  console.log(`[INITIAL] Post published: "${title}" with ${articles.length} articles, cover: ${coverUrl ? 'yes' : 'no'}`);
  return { title, articlesUsed: articles.length, action: "created" };
}

// ===== INCREMENTAL UPDATE: Append new findings =====
async function updateExistingPost(
  supabaseAdmin: any,
  lovableKey: string,
  topic: { id: string; name: string; pubmed_query: string; language: string },
  existingPost: { id: string; content: string; pubmed_articles: any[] }
) {
  console.log(`[UPDATE] Checking for updates on topic: ${topic.name}`);

  const ids = await searchPubMed(topic.pubmed_query, 1); // Last 24h
  console.log(`Found ${ids.length} PubMed articles (last 24h)`);

  const existingPmids = new Set(
    (existingPost.pubmed_articles || []).map((a: any) => a.pmid)
  );
  const newIds = ids.filter(id => !existingPmids.has(id));

  if (newIds.length === 0) {
    console.log(`No new articles for topic ${topic.name}`);
    await supabaseAdmin.from("blog_posts")
      .update({ last_checked_at: new Date().toISOString() })
      .eq("id", existingPost.id);
    return { skipped: true, reason: "no_new_articles", action: "checked" };
  }

  const articles = await fetchPubMedArticles(newIds);
  const lang = topic.language === "pt-BR" ? "português do Brasil" : topic.language;

  const articlesText = articles.map((a, i) =>
    `[${i + 1}] "${a.title}" - ${a.authors} (${a.journal}, ${a.pubDate})\nDOI: ${a.doi || "N/A"}\nResumo: ${a.abstract}`
  ).join("\n\n");

  const systemPrompt = `Você é um redator científico especializado em divulgação acadêmica. Escreva atualizações concisas e informativas em ${lang}.`;

  const userPrompt = `Com base nos NOVOS artigos científicos publicados nas últimas 24 horas sobre "${topic.name}", escreva uma seção de atualização para um post de blog existente.

A atualização deve:
- Resumir os novos achados de forma clara e concisa (300-800 palavras)
- Explicar a relevância dos novos achados
- Separar cada parágrafo com uma linha em branco
- Usar ### para subtítulos se houver mais de um achado distinto
- Manter parágrafos curtos (3-5 frases)
- Usar **negrito** para termos-chave
- NÃO usar citações inline como [1], [2] ou [Autor et al., Ano] — o texto deve fluir naturalmente
- NÃO incluir título, cabeçalho ou seção de referências — apenas o conteúdo da atualização
- As referências com links serão adicionadas automaticamente pelo sistema

NOVOS ARTIGOS:

${articlesText}

Escreva apenas o conteúdo da atualização, sem cabeçalhos e sem referências.`;

  const updateContent = await callAI(lovableKey, [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const dateStr = formatDate(new Date());
  const updateBlock = `\n\n---\n\n## 📌 Atualização — ${dateStr}\n\n*Novos achados identificados no PubMed nas últimas 24 horas:*\n\n${updateContent.trim()}\n\n---`;

  const newContent = existingPost.content + updateBlock;
  const newPubmedArticles = [
    ...(existingPost.pubmed_articles || []),
    ...articles.map(a => ({ pmid: a.pmid, title: a.title, doi: a.doi, authors: a.authors, journal: a.journal })),
  ];

  const { error } = await supabaseAdmin.from("blog_posts")
    .update({
      content: newContent,
      pubmed_articles: newPubmedArticles,
      last_checked_at: new Date().toISOString(),
    })
    .eq("id", existingPost.id);

  if (error) throw new Error(`Update error: ${error.message}`);
  console.log(`[UPDATE] Post updated with ${articles.length} new articles`);
  return { newArticles: articles.length, action: "updated" };
}

// ===== Main logic: create or update =====
async function processTopicPost(
  supabaseAdmin: any,
  lovableKey: string,
  topic: { id: string; name: string; pubmed_query: string; language: string }
) {
  // Check if a post already exists for this topic
  const { data: existingPosts } = await supabaseAdmin
    .from("blog_posts")
    .select("id, content, pubmed_articles")
    .eq("topic_id", topic.id)
    .order("created_at", { ascending: false })
    .limit(1);

  if (existingPosts && existingPosts.length > 0) {
    return await updateExistingPost(supabaseAdmin, lovableKey, topic, existingPosts[0]);
  } else {
    return await createInitialPost(supabaseAdmin, lovableKey, topic);
  }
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

    // Manual trigger for a specific topic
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
      const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
      if (userError || !user) {
        return new Response(JSON.stringify({ error: "Invalid token" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: isAdmin } = await supabaseAuth.rpc("has_role", { _user_id: user.id, _role: "admin" });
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

      const result = await processTopicPost(supabaseAdmin, LOVABLE_API_KEY, topic);
      return new Response(JSON.stringify({ success: true, ...result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Cron mode: process all active topics scheduled for this hour
    if (mode === "cron") {
      const now = new Date();
      const currentHour = now.getUTCHours().toString().padStart(2, "0");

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
        const topicHour = topic.schedule_time?.substring(0, 2);
        if (topicHour !== currentHour) continue;

        try {
          const result = await processTopicPost(supabaseAdmin, LOVABLE_API_KEY, topic);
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

    // Generate covers for existing posts that don't have one
    if (mode === "generate_covers") {
      const { data: postsWithoutCovers } = await supabaseAdmin
        .from("blog_posts")
        .select("id, title, topic_id, blog_topics(name)")
        .is("cover_image_url", null)
        .eq("status", "published");

      if (!postsWithoutCovers || postsWithoutCovers.length === 0) {
        return new Response(JSON.stringify({ message: "All posts already have covers" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const results: any[] = [];
      for (const post of postsWithoutCovers) {
        try {
          const topicName = post.blog_topics?.name || "Ciência";
          const coverUrl = await generateCoverImage(LOVABLE_API_KEY, supabaseAdmin, post.title, topicName);
          if (coverUrl) {
            await supabaseAdmin.from("blog_posts").update({ cover_image_url: coverUrl }).eq("id", post.id);
            results.push({ id: post.id, title: post.title, cover: coverUrl });
          } else {
            results.push({ id: post.id, title: post.title, error: "Failed to generate" });
          }
        } catch (e) {
          results.push({ id: post.id, title: post.title, error: e instanceof Error ? e.message : "Unknown" });
        }
      }

      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Provide topic_id, mode=cron, or mode=generate_covers" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-blog-post error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
