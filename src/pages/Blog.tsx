import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ArrowRight, Eye } from "lucide-react";

interface BlogPostListItem {
  id: string;
  title: string;
  summary: string | null;
  cover_image_url: string | null;
  published_at: string | null;
  created_at: string;
  blog_topics: { name: string } | null;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function timeSince(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return "agora há pouco";
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 dia atrás";
  if (days < 30) return `${days} dias atrás`;
  return formatDate(dateStr);
}

export default function Blog() {
  const listViewTracked = useRef(false);

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ["blog_posts_public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, title, summary, cover_image_url, published_at, created_at, blog_topics(name)")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as BlogPostListItem[];
    },
  });

  // Track listing page view (post_id = null not possible, skip)

  // Fetch view counts for all posts
  const postIds = posts.map(p => p.id);
  const { data: viewCounts = {} } = useQuery({
    queryKey: ["blog_view_counts", postIds],
    queryFn: async () => {
      if (postIds.length === 0) return {};
      const { data, error } = await supabase
        .from("blog_views")
        .select("post_id")
        .in("post_id", postIds);
      if (error) return {};
      const counts: Record<string, number> = {};
      (data as any[]).forEach(v => {
        counts[v.post_id] = (counts[v.post_id] || 0) + 1;
      });
      return counts;
    },
    enabled: postIds.length > 0,
  });

  const featured = posts[0];
  const latestPosts = posts.slice(1);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 lg:px-8 max-w-6xl">
        {/* Section Header */}
        <div className="border-b-2 border-foreground pt-8 pb-3 mb-8">
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground uppercase">
            Blog
          </h1>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="border-b border-border pb-6 animate-pulse">
                <div className="h-4 bg-muted rounded w-20 mb-3" />
                <div className="h-7 bg-muted rounded w-3/4 mb-2" />
                <div className="h-4 bg-muted rounded w-full mb-1" />
                <div className="h-4 bg-muted rounded w-2/3" />
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-muted-foreground text-lg">Nenhum post publicado ainda.</p>
          </div>
        ) : (
          <>
            {/* Featured / Hero Post */}
            {featured && (
              <Link to={`/blog/${featured.id}`} className="block group mb-10">
                <article className="grid md:grid-cols-2 gap-6 items-start">
                  {/* Image placeholder or cover */}
                  <div className="aspect-[16/10] rounded-lg bg-muted overflow-hidden">
                    {featured.cover_image_url ? (
                      <img
                        src={featured.cover_image_url}
                        alt={featured.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                        <span className="text-primary/30 text-6xl font-bold">✦</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col justify-center py-2">
                    {featured.blog_topics?.name && (
                      <span className="text-xs font-bold uppercase tracking-widest text-primary mb-3">
                        {featured.blog_topics.name}
                      </span>
                    )}
                    <h2 className="text-2xl md:text-3xl font-extrabold text-foreground leading-tight group-hover:text-primary transition-colors mb-3">
                      {featured.title}
                    </h2>
                    {featured.summary && (
                      <p className="text-muted-foreground leading-relaxed line-clamp-3 mb-4">
                        {featured.summary}
                      </p>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {timeSince(featured.published_at || featured.created_at)}
                    </span>
                    {viewCounts[featured.id] != null && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                        <Eye className="h-3 w-3" />
                        {viewCounts[featured.id]} views
                      </span>
                    )}
                  </div>
                </article>
              </Link>
            )}

            {/* Divider */}
            <div className="border-b-2 border-foreground pb-2 mb-6">
              <h2 className="text-lg font-bold uppercase tracking-wide text-foreground">
                Últimas Notícias
              </h2>
            </div>

            {/* Posts List — TechCrunch editorial style */}
            <div className="divide-y divide-border">
              {latestPosts.map(post => (
                <Link key={post.id} to={`/blog/${post.id}`} className="block group">
                  <article className="py-6 grid md:grid-cols-[1fr_200px] gap-4 items-start">
                    <div>
                      {post.blog_topics?.name && (
                        <span className="text-[11px] font-bold uppercase tracking-widest text-primary mb-2 block">
                          {post.blog_topics.name}
                        </span>
                      )}
                      <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors leading-snug mb-2">
                        {post.title}
                      </h3>
                      {post.summary && (
                        <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed mb-2">
                          {post.summary}
                        </p>
                      )}
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">
                          {timeSince(post.published_at || post.created_at)}
                        </span>
                        {viewCounts[post.id] != null && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Eye className="h-3 w-3" />
                            {viewCounts[post.id]}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-xs font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                          Ler mais <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                    {/* Thumbnail */}
                    <div className="hidden md:block aspect-[4/3] rounded-md bg-muted overflow-hidden">
                      {post.cover_image_url ? (
                        <img
                          src={post.cover_image_url}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/10 to-muted flex items-center justify-center">
                          <span className="text-primary/20 text-2xl font-bold">✦</span>
                        </div>
                      )}
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
