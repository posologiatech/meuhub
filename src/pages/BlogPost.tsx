import { useQuery } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArrowLeft, Calendar, Eye } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface BlogPostFull {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  cover_image_url: string | null;
  pubmed_articles: any[];
  published_at: string | null;
  created_at: string;
  blog_topics: { name: string } | null;
}

export default function BlogPost() {
  const { id } = useParams<{ id: string }>();
  const viewTracked = useRef(false);

  const { data: post, isLoading, error } = useQuery({
    queryKey: ["blog_post", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("*, blog_topics(name)")
        .eq("id", id!)
        .eq("status", "published")
        .single();
      if (error) throw error;
      return data as BlogPostFull;
    },
    enabled: !!id,
  });

  // Track view
  useEffect(() => {
    if (!id || viewTracked.current) return;
    viewTracked.current = true;

    const sessionId = (() => {
      let sid = sessionStorage.getItem("blog_sid");
      if (!sid) {
        sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem("blog_sid", sid);
      }
      return sid;
    })();

    const ua = navigator.userAgent;
    const isMobile = /Mobile|Android|iPhone/i.test(ua);
    const isTablet = /Tablet|iPad/i.test(ua);
    const deviceType = isMobile ? "mobile" : isTablet ? "tablet" : "desktop";

    supabase.from("blog_views").insert({
      post_id: id,
      session_id: sessionId,
      referrer: document.referrer || null,
      user_agent: ua.slice(0, 500),
      device_type: deviceType,
    } as any).then(() => {});
  }, [id]);

  // View count for this post
  const { data: viewCount } = useQuery({
    queryKey: ["blog_view_count", id],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("blog_views")
        .select("*", { count: "exact", head: true })
        .eq("post_id", id!);
      if (error) return null;
      return count;
    },
    enabled: !!id,
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 lg:px-8 max-w-3xl py-8">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Blog
        </Link>

        {isLoading ? (
          <div className="animate-pulse space-y-5">
            <div className="h-4 bg-muted rounded w-24" />
            <div className="h-10 bg-muted rounded w-full" />
            <div className="h-10 bg-muted rounded w-3/4" />
            <div className="h-4 bg-muted rounded w-1/3 mt-4" />
            <div className="h-64 bg-muted rounded mt-6" />
          </div>
        ) : error || !post ? (
          <div className="py-20 text-center">
            <p className="text-muted-foreground text-lg">Post não encontrado.</p>
          </div>
        ) : (
          <article>
            {/* Category tag */}
            {post.blog_topics?.name && (
              <span className="text-xs font-bold uppercase tracking-widest text-primary mb-4 block">
                {post.blog_topics.name}
              </span>
            )}

            {/* Title — large, editorial */}
            <h1 className="text-3xl md:text-4xl lg:text-[2.75rem] font-extrabold text-foreground leading-[1.15] mb-4">
              {post.title}
            </h1>

            {/* Date */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-8 pb-6 border-b border-border">
              <Calendar className="h-4 w-4" />
              {new Date(post.published_at || post.created_at).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
              {viewCount != null && (
                <span className="flex items-center gap-1 ml-4">
                  <Eye className="h-4 w-4" />
                  {viewCount} {viewCount === 1 ? "visualização" : "visualizações"}
                </span>
              )}
            </div>

            {/* Cover image */}
            {post.cover_image_url && (
              <div className="mb-10 rounded-lg overflow-hidden">
                <img
                  src={post.cover_image_url}
                  alt={post.title}
                  className="w-full h-auto"
                />
              </div>
            )}

            {/* Summary / Lead */}
            {post.summary && (
              <p className="text-lg md:text-xl text-foreground/80 leading-relaxed font-medium mb-10 border-l-4 border-primary pl-5">
                {post.summary}
              </p>
            )}

            {/* Article content */}
            <div
              className="
                prose prose-lg dark:prose-invert max-w-none
                prose-headings:font-extrabold prose-headings:tracking-tight
                prose-h2:text-2xl prose-h2:mt-12 prose-h2:mb-5 prose-h2:border-b prose-h2:border-border/40 prose-h2:pb-3
                prose-h3:text-xl prose-h3:mt-10 prose-h3:mb-4
                prose-p:text-foreground/85 prose-p:leading-[1.85] prose-p:mb-6 prose-p:text-[1.0625rem]
                prose-a:text-primary prose-a:font-medium prose-a:no-underline hover:prose-a:underline
                prose-strong:text-foreground prose-strong:font-bold
                prose-ul:my-6 prose-ul:pl-5
                prose-ol:my-6 prose-ol:pl-5
                prose-li:leading-[1.75] prose-li:mb-2
                prose-blockquote:border-l-4 prose-blockquote:border-primary/50 prose-blockquote:bg-muted/50 prose-blockquote:rounded-r-lg prose-blockquote:py-3 prose-blockquote:px-5 prose-blockquote:italic prose-blockquote:my-8 prose-blockquote:text-foreground/80
                prose-code:text-primary prose-code:bg-muted prose-code:rounded prose-code:px-1.5 prose-code:py-0.5 prose-code:text-sm
                prose-hr:border-border/50 prose-hr:my-12
                prose-img:rounded-lg
              "
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
            </div>

            {/* PubMed References */}
            {post.pubmed_articles && post.pubmed_articles.length > 0 && (
              <div className="mt-14 pt-8 border-t-2 border-foreground">
                <h3 className="text-sm font-bold uppercase tracking-widest text-foreground mb-6">
                  Referências PubMed
                </h3>
                <ol className="space-y-3 text-sm text-muted-foreground list-decimal list-inside">
                  {post.pubmed_articles.map((article: any, i: number) => (
                    <li key={i} className="leading-relaxed">
                      <span className="text-foreground/80 font-medium">{article.authors}</span>.{" "}
                      {article.title}.{" "}
                      <span className="italic">{article.journal}</span>.{" "}
                      {article.doi && (
                        <a
                          href={`https://doi.org/${article.doi}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          DOI
                        </a>
                      )}
                      {article.doi && " · "}
                      <a
                        href={`https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        PubMed
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
}
