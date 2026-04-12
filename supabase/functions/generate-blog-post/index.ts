import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchApiKeys, callAIText, callLovableGateway } from "../_shared/ai-providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PubMedArticle { pmid: string; title: string; abstract: string; authors: string; journal: string; pubDate: string; doi: string; }

async function searchPubMed(query: string, reldate?: number): Promise<string[]> {
  let url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(query)}&retmax=50&retmode=json`;
  if (reldate) url += `&reldate=${reldate}&datetype=edat`;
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

async function callAI(apiKeys: any, messages: any[]): Promise<string> {
  const result = await callAIText(messages, apiKeys);
  return result.content;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

async function generateCoverImage(supabaseAdmin: any, title: string, topicName: string): Promise<string | null> {
  try {
    console.log(`[COVER] Generating cover image for: ${title}`);
    const prompt = `Create a modern, professional blog cover image for a scientific/medical article about "${topicName}". Abstract, dark teal and cyan tones. No text, no letters. Clean, editorial, minimalist. Dark background.`;
    // Cover images always use Lovable Gateway (image generation)
    const res = await callLovableGateway(
      [{ role: "user", content: prompt }],
      { model: "google/gemini-2.5-flash-image" }
    );
    const data = await res.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!imageUrl) return null;

    const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, "");
    const bytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    const fileName = `cover-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
    const { error: uploadError } = await supabaseAdmin.storage.from("blog-covers").upload(fileName, bytes, { contentType: "image/png", upsert: true });
    if (uploadError) { console.error(`[COVER] Upload error: ${uploadError.message}`); return null; }
    const { data: urlData } = supabaseAdmin.storage.from("blog-covers").getPublicUrl(fileName);
    console.log(`[COVER] Image uploaded: ${urlData.publicUrl}`);
    return urlData.publicUrl;
  } catch (e) {
    console.error("[COVER] Failed:", e);
    return null;
  }
}

async function createInitialPost(supabaseAdmin: any, apiKeys: any, topic: any) {
  console.log(`[INITIAL] Creating first post for topic: ${topic.name}`);
  const ids = await searchPubMed(topic.pubmed_query);
  if (ids.length === 0) return { skipped: true, reason: "no_articles" };
  const articles = await fetchPubMedArticles(ids);
  const lang = topic.language === "pt-BR" ? "português do Brasil" : topic.language;
  const articlesText = articles.map((a, i) => `[${i + 1}] "${a.title}" - ${a.authors} (${a.journal}, ${a.pubDate})\nDOI: ${a.doi || "N/A"}\nResumo: ${a.abstract}`).join("\n\n");

  const content = await callAI(apiKeys, [
    { role: "system", content: `Você é um redator científico especializado em divulgação acadêmica. Escreva artigos em ${lang}.` },
    { role: "user", content: `Escreva um post de blog com ~2000 palavras sobre "${topic.name}" baseado nos artigos:\n\n${articlesText}\n\nPrimeira linha: título. Terceira linha: RESUMO: seguido do resumo. Resto: conteúdo markdown. NÃO use citações inline. NÃO inclua referências.` },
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

  const coverUrl = await generateCoverImage(supabaseAdmin, title, topic.name);
  const { error } = await supabaseAdmin.from("blog_posts").insert({
    topic_id: topic.id, title, content: bodyContent, summary, cover_image_url: coverUrl,
    pubmed_articles: articles.map(a => ({ pmid: a.pmid, title: a.title, doi: a.doi, authors: a.authors, journal: a.journal })),
    status: "published", published_at: new Date().toISOString(), last_checked_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Insert error: ${error.message}`);
  return { title, articlesUsed: articles.length, action: "created" };
}

async function updateExistingPost(supabaseAdmin: any, apiKeys: any, topic: any, existingPost: any) {
  const ids = await searchPubMed(topic.pubmed_query, 1);
  const existingPmids = new Set((existingPost.pubmed_articles || []).map((a: any) => a.pmid));
  const newIds = ids.filter(id => !existingPmids.has(id));
  if (newIds.length === 0) {
    await supabaseAdmin.from("blog_posts").update({ last_checked_at: new Date().toISOString() }).eq("id", existingPost.id);
    return { skipped: true, reason: "no_new_articles", action: "checked" };
  }
  const articles = await fetchPubMedArticles(newIds);
  const lang = topic.language === "pt-BR" ? "português do Brasil" : topic.language;
  const articlesText = articles.map((a, i) => `[${i + 1}] "${a.title}" - ${a.authors} (${a.journal}, ${a.pubDate})\nDOI: ${a.doi || "N/A"}\nResumo: ${a.abstract}`).join("\n\n");

  const updateContent = await callAI(apiKeys, [
    { role: "system", content: `Redator científico. Escreva atualizações concisas em ${lang}.` },
    { role: "user", content: `Novos artigos sobre "${topic.name}" (últimas 24h). Escreva atualização (300-800 palavras). Sem citações inline, sem referências.\n\n${articlesText}` },
  ]);

  const dateStr = formatDate(new Date());
  const updateBlock = `\n\n---\n\n## 📌 Atualização — ${dateStr}\n\n*Novos achados:*\n\n${updateContent.trim()}\n\n---`;
  const { error } = await supabaseAdmin.from("blog_posts").update({
    content: existingPost.content + updateBlock,
    pubmed_articles: [...(existingPost.pubmed_articles || []), ...articles.map(a => ({ pmid: a.pmid, title: a.title, doi: a.doi, authors: a.authors, journal: a.journal }))],
    last_checked_at: new Date().toISOString(),
  }).eq("id", existingPost.id);
  if (error) throw new Error(`Update error: ${error.message}`);
  return { newArticles: articles.length, action: "updated" };
}

async function processTopicPost(supabaseAdmin: any, apiKeys: any, topic: any) {
  const { data: existingPosts } = await supabaseAdmin.from("blog_posts").select("id, content, pubmed_articles").eq("topic_id", topic.id).order("created_at", { ascending: false }).limit(1);
  if (existingPosts && existingPosts.length > 0) return await updateExistingPost(supabaseAdmin, apiKeys, topic, existingPosts[0]);
  return await createInitialPost(supabaseAdmin, apiKeys, topic);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const apiKeys = await fetchApiKeys(supabaseAdmin);

    const body = await req.json().catch(() => ({}));
    const { topic_id, mode } = body;

    if (topic_id) {
      const authHeader = req.headers.get("authorization");
      if (!authHeader?.startsWith("Bearer ")) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const supabaseAuth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
      const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
      if (userError || !user) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const { data: isAdmin } = await supabaseAuth.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (!isAdmin) return new Response(JSON.stringify({ error: "Admin required" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const { data: topic, error: topicErr } = await supabaseAdmin.from("blog_topics").select("*").eq("id", topic_id).single();
      if (topicErr || !topic) return new Response(JSON.stringify({ error: "Topic not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const result = await processTopicPost(supabaseAdmin, apiKeys, topic);
      return new Response(JSON.stringify({ success: true, ...result }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (mode === "cron") {
      const now = new Date();
      const currentHour = now.getUTCHours().toString().padStart(2, "0");
      const { data: topics } = await supabaseAdmin.from("blog_topics").select("*").eq("is_active", true);
      if (!topics || topics.length === 0) return new Response(JSON.stringify({ message: "No active topics" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const results: any[] = [];
      for (const topic of topics) {
        const topicHour = topic.schedule_time?.substring(0, 2);
        if (topicHour !== currentHour) continue;
        try {
          const result = await processTopicPost(supabaseAdmin, apiKeys, topic);
          results.push({ topic: topic.name, ...result });
        } catch (e) {
          results.push({ topic: topic.name, error: e instanceof Error ? e.message : "Unknown error" });
        }
      }
      return new Response(JSON.stringify({ results }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (mode === "generate_covers") {
      const { data: postsWithoutCovers } = await supabaseAdmin.from("blog_posts").select("id, title, topic_id, blog_topics(name)").is("cover_image_url", null).eq("status", "published");
      if (!postsWithoutCovers?.length) return new Response(JSON.stringify({ message: "All posts have covers" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const results: any[] = [];
      for (const post of postsWithoutCovers) {
        try {
          const topicName = post.blog_topics?.name || "Ciência";
          const coverUrl = await generateCoverImage(supabaseAdmin, post.title, topicName);
          if (coverUrl) {
            await supabaseAdmin.from("blog_posts").update({ cover_image_url: coverUrl }).eq("id", post.id);
            results.push({ id: post.id, title: post.title, cover: coverUrl });
          }
        } catch (e) {
          results.push({ id: post.id, error: e instanceof Error ? e.message : "Unknown" });
        }
      }
      return new Response(JSON.stringify({ results }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Provide topic_id or mode" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-blog-post error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
