import { useQuery } from "@tanstack/react-query";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArrowLeft, Calendar, BookOpen } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface BlogPostFull {
  id: string;
  title: string;
  content: string;
  summary: string | null;
  pubmed_articles: any[];
  published_at: string | null;
  created_at: string;
  blog_topics: { name: string } | null;
}

export default function BlogPost() {
  const { id } = useParams<{ id: string }>();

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

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-12 lg:px-8 max-w-3xl">
        <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors mb-8">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Blog
        </Link>

        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-3/4" />
            <div className="h-4 bg-muted rounded w-1/4" />
            <div className="h-4 bg-muted rounded w-full mt-8" />
            <div className="h-4 bg-muted rounded w-full" />
            <div className="h-4 bg-muted rounded w-2/3" />
          </div>
        ) : error || !post ? (
          <div className="rounded-2xl border-2 border-dashed border-border/50 p-12 text-center">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">Post não encontrado.</p>
          </div>
        ) : (
          <article>
            {post.blog_topics?.name && (
              <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-4">
                {post.blog_topics.name}
              </span>
            )}
            <h1 className="text-3xl font-bold text-foreground mb-3">{post.title}</h1>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-8">
              <Calendar className="h-4 w-4" />
              {new Date(post.published_at || post.created_at).toLocaleDateString("pt-BR", {
                day: "2-digit", month: "long", year: "numeric",
              })}
            </div>

            {post.summary && (
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4 mb-8">
                <p className="text-sm text-foreground italic">{post.summary}</p>
              </div>
            )}

            <div className="prose prose-sm max-w-none text-foreground
              prose-headings:text-foreground prose-headings:font-semibold
              prose-p:text-foreground/90 prose-p:leading-relaxed
              prose-a:text-primary prose-a:no-underline hover:prose-a:underline
              prose-strong:text-foreground
              prose-ul:text-foreground/90 prose-ol:text-foreground/90
              prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground
              prose-code:text-primary prose-code:bg-primary/10 prose-code:rounded prose-code:px-1
            ">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
            </div>

            {/* PubMed References */}
            {post.pubmed_articles && post.pubmed_articles.length > 0 && (
              <div className="mt-10 pt-8 border-t border-border/50">
                <h3 className="text-sm font-semibold text-foreground mb-4">Referências PubMed</h3>
                <ol className="space-y-2 text-xs text-muted-foreground list-decimal list-inside">
                  {post.pubmed_articles.map((article: any, i: number) => (
                    <li key={i}>
                      <span className="text-foreground/80">{article.authors}</span>.{" "}
                      {article.title}.{" "}
                      <span className="italic">{article.journal}</span>.{" "}
                      {article.doi && (
                        <a
                          href={`https://doi.org/${article.doi}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          DOI: {article.doi}
                        </a>
                      )}
                      {" "}
                      <a
                        href={`https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        PMID: {article.pmid}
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
