import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Play, Clock, FileText, Loader2, RefreshCw, BarChart3, Eye, Monitor, Smartphone, Tablet, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format, subDays, startOfDay } from "date-fns";

interface BlogTopic {
  id: string;
  name: string;
  pubmed_query: string;
  schedule_time: string;
  is_active: boolean;
  language: string;
}

interface BlogPost {
  id: string;
  topic_id: string;
  title: string;
  summary: string | null;
  status: string;
  published_at: string | null;
  created_at: string;
  last_checked_at: string | null;
  blog_topics?: { name: string } | null;
}

function useTopics() {
  return useQuery({
    queryKey: ["blog_topics"],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_topics").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as BlogTopic[];
    },
  });
}

function usePosts() {
  return useQuery({
    queryKey: ["blog_posts_admin"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, topic_id, title, summary, status, published_at, created_at, last_checked_at, blog_topics(name)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as BlogPost[];
    },
  });
}

export function BlogSection() {
  const { data: topics = [], isLoading: topicsLoading } = useTopics();
  const { data: posts = [], isLoading: postsLoading } = usePosts();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<BlogTopic | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);
  const [tab, setTab] = useState<"topics" | "posts">("topics");
  const [analyticsTab, setAnalyticsTab] = useState<"topics" | "posts" | "analytics">("topics");

  const [name, setName] = useState("");
  const [pubmedQuery, setPubmedQuery] = useState("");
  const [scheduleTime, setScheduleTime] = useState("08:00");
  const [isActive, setIsActive] = useState(true);

  const openNew = () => { setEditingTopic(null); setName(""); setPubmedQuery(""); setScheduleTime("08:00"); setIsActive(true); setFormOpen(true); };
  const openEdit = (t: BlogTopic) => { setEditingTopic(t); setName(t.name); setPubmedQuery(t.pubmed_query); setScheduleTime(t.schedule_time?.substring(0, 5) || "08:00"); setIsActive(t.is_active); setFormOpen(true); };

  // Check if a topic already has a post
  const topicHasPost = (topicId: string) => posts.some(p => p.topic_id === topicId);
  const getTopicPost = (topicId: string) => posts.find(p => p.topic_id === topicId);

  const handleSave = async () => {
    if (!name.trim() || !pubmedQuery.trim()) { toast.error("Preencha nome e query PubMed"); return; }
    const payload = { name: name.trim(), pubmed_query: pubmedQuery.trim(), schedule_time: scheduleTime, is_active: isActive };
    if (editingTopic) {
      const { error } = await supabase.from("blog_topics").update(payload).eq("id", editingTopic.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Tópico atualizado");
    } else {
      const { error } = await supabase.from("blog_topics").insert(payload);
      if (error) { toast.error(error.message); return; }
      toast.success("Tópico criado");
    }
    queryClient.invalidateQueries({ queryKey: ["blog_topics"] });
    setFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este tópico e todos os posts associados?")) return;
    const { error } = await supabase.from("blog_topics").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Tópico excluído");
    queryClient.invalidateQueries({ queryKey: ["blog_topics"] });
    queryClient.invalidateQueries({ queryKey: ["blog_posts_admin"] });
  };

  const handleGenerate = async (topicId: string) => {
    setGenerating(topicId);
    const hasPost = topicHasPost(topicId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { toast.error("Faça login novamente"); return; }
      
      const { data, error } = await supabase.functions.invoke("generate-blog-post", {
        body: { topic_id: topicId },
      });
      if (error) throw error;

      if (data?.action === "created") {
        toast.success(`Post criado: "${data?.title}"`);
      } else if (data?.action === "updated") {
        toast.success(`Post atualizado com ${data?.newArticles} novos artigos!`);
      } else if (data?.action === "checked") {
        toast.info("Nenhum artigo novo encontrado no PubMed nas últimas 24h.");
      } else if (data?.skipped && data?.reason === "no_articles") {
        toast.info("Nenhum artigo encontrado no PubMed para este tópico.");
      } else {
        toast.success("Operação concluída");
      }
      queryClient.invalidateQueries({ queryKey: ["blog_posts_admin"] });
    } catch (e: any) {
      toast.error("Erro: " + (e.message || "Erro desconhecido"));
    } finally {
      setGenerating(null);
    }
  };

  const handleToggleStatus = async (postId: string, currentStatus: string) => {
    const newStatus = currentStatus === "published" ? "draft" : "published";
    const { error } = await supabase.from("blog_posts").update({ status: newStatus, published_at: newStatus === "published" ? new Date().toISOString() : null }).eq("id", postId);
    if (error) { toast.error(error.message); return; }
    toast.success(newStatus === "published" ? "Post publicado" : "Post despublicado");
    queryClient.invalidateQueries({ queryKey: ["blog_posts_admin"] });
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Excluir este post?")) return;
    const { error } = await supabase.from("blog_posts").delete().eq("id", postId);
    if (error) { toast.error(error.message); return; }
    toast.success("Post excluído");
    queryClient.invalidateQueries({ queryKey: ["blog_posts_admin"] });
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex gap-2">
        <button onClick={() => { setTab("topics"); setAnalyticsTab("topics"); }} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === "topics" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
          Tópicos
        </button>
        <button onClick={() => { setTab("posts"); setAnalyticsTab("posts"); }} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === "posts" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
          Posts ({posts.length})
        </button>
        <button onClick={() => setTab("analytics" as any)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === ("analytics" as any) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
          <BarChart3 className="h-3.5 w-3.5 inline mr-1.5" />
          Analytics
        </button>
      </div>

      {tab === ("analytics" as any) && <BlogAnalytics posts={posts} />}

      {tab === "topics" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Tópicos do Blog</h2>
            <Button size="sm" onClick={openNew}><Plus className="mr-1.5 h-4 w-4" />Novo Tópico</Button>
          </div>

          {topicsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : topics.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-border/50 p-8 text-center">
              <Clock className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">Nenhum tópico configurado. Crie um tópico para começar a gerar posts automaticamente.</p>
            </div>
          ) : (
            topics.map(topic => {
              const hasPost = topicHasPost(topic.id);
              const post = getTopicPost(topic.id);
              return (
                <div key={topic.id} className="rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 transition-all hover:border-primary/30">
                  <div className="flex items-center gap-4">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${topic.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground truncate">{topic.name}</h3>
                        {!topic.is_active && <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">Inativo</span>}
                        {hasPost && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">Post ativo</span>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">Query: {topic.pubmed_query}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>Horário: {topic.schedule_time?.substring(0, 5)} UTC</span>
                        {post?.last_checked_at && (
                          <span className="flex items-center gap-1">
                            <RefreshCw className="h-3 w-3" />
                            Última verificação: {new Date(post.last_checked_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleGenerate(topic.id)}
                        disabled={!!generating}
                        className="flex h-9 items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                        title={hasPost ? "Verificar atualizações no PubMed" : "Gerar post inicial"}
                      >
                        {generating === topic.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : hasPost ? (
                          <RefreshCw className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        <span className="hidden sm:inline">{hasPost ? "Atualizar" : "Gerar"}</span>
                      </button>
                      <button onClick={() => openEdit(topic)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(topic.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "posts" && (
        <div className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Posts Gerados</h2>
          {postsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum post gerado ainda.</p>
          ) : (
            posts.map(post => (
              <div key={post.id} className="rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${post.status === "published" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                        {post.status === "published" ? "Publicado" : "Rascunho"}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {(post as any).blog_topics?.name}
                      </span>
                    </div>
                    <h3 className="font-medium text-foreground text-sm">{post.title}</h3>
                    {post.summary && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{post.summary}</p>}
                    <div className="flex items-center gap-3 mt-1">
                      <p className="text-[10px] text-muted-foreground">
                        Criado: {new Date(post.created_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      {post.last_checked_at && (
                        <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <RefreshCw className="h-2.5 w-2.5" />
                          Verificado: {new Date(post.last_checked_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => handleToggleStatus(post.id, post.status)} className="flex h-8 px-2 items-center justify-center rounded-lg text-xs text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
                      {post.status === "published" ? "Despublicar" : "Publicar"}
                    </button>
                    <button onClick={() => handleDeletePost(post.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Topic Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">{editingTopic ? "Editar Tópico" : "Novo Tópico"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-foreground">Nome do Tópico</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Farmacologia Clínica" className="bg-background border-border" />
            </div>
            <div>
              <Label className="text-foreground">Query PubMed</Label>
              <Input value={pubmedQuery} onChange={e => setPubmedQuery(e.target.value)} placeholder='Ex: "clinical pharmacology"[MeSH] OR pharmacotherapy' className="bg-background border-border" />
              <p className="text-xs text-muted-foreground mt-1">Use termos MeSH ou palavras-chave em inglês para melhores resultados.</p>
            </div>
            <div>
              <Label className="text-foreground">Horário de Verificação (UTC)</Label>
              <Input type="time" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} className="bg-background border-border" />
              <p className="text-xs text-muted-foreground mt-1">O sistema verificará o PubMed diariamente neste horário (UTC) e atualizará o post se houver novidades.</p>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={isActive} onCheckedChange={setIsActive} />
              <Label className="text-foreground">Tópico ativo</Label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave}>Salvar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BlogAnalytics({ posts }: { posts: BlogPost[] }) {
  const { data: views = [], isLoading } = useQuery({
    queryKey: ["blog_views_analytics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_views")
        .select("post_id, viewed_at, device_type, referrer, session_id")
        .order("viewed_at", { ascending: false })
        .limit(5000);
      if (error) throw error;
      return data as { post_id: string; viewed_at: string; device_type: string | null; referrer: string | null; session_id: string | null }[];
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando analytics...</p>;

  const totalViews = views.length;
  const uniqueSessions = new Set(views.map(v => v.session_id).filter(Boolean)).size;

  // Views per post
  const viewsByPost = new Map<string, number>();
  views.forEach(v => viewsByPost.set(v.post_id, (viewsByPost.get(v.post_id) || 0) + 1));

  const postRanking = [...viewsByPost.entries()]
    .map(([postId, count]) => {
      const post = posts.find(p => p.id === postId);
      return { postId, count, title: post?.title || "Post removido", topic: (post as any)?.blog_topics?.name || "—" };
    })
    .sort((a, b) => b.count - a.count);

  // Views by topic
  const viewsByTopic = new Map<string, number>();
  views.forEach(v => {
    const post = posts.find(p => p.id === v.post_id);
    const topic = (post as any)?.blog_topics?.name || "Sem tópico";
    viewsByTopic.set(topic, (viewsByTopic.get(topic) || 0) + 1);
  });
  const topicRanking = [...viewsByTopic.entries()].sort((a, b) => b[1] - a[1]);

  // Device breakdown
  const devices = { desktop: 0, mobile: 0, tablet: 0 };
  views.forEach(v => {
    const d = v.device_type as keyof typeof devices;
    if (d in devices) devices[d]++;
  });

  // Views per day (last 30 days)
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const day = startOfDay(subDays(new Date(), 29 - i));
    return { date: format(day, "dd/MM"), count: 0, dayTs: day.getTime() };
  });
  views.forEach(v => {
    const dayTs = startOfDay(new Date(v.viewed_at)).getTime();
    const entry = last30.find(d => d.dayTs === dayTs);
    if (entry) entry.count++;
  });

  // Top referrers
  const refMap = new Map<string, number>();
  views.forEach(v => {
    if (!v.referrer) return;
    try {
      const host = new URL(v.referrer).hostname;
      refMap.set(host, (refMap.get(host) || 0) + 1);
    } catch { refMap.set(v.referrer.slice(0, 50), (refMap.get(v.referrer.slice(0, 50)) || 0) + 1); }
  });
  const topReferrers = [...refMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  const DeviceIcon = ({ type }: { type: string }) => {
    if (type === "mobile") return <Smartphone className="h-4 w-4" />;
    if (type === "tablet") return <Tablet className="h-4 w-4" />;
    return <Monitor className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="p-4 text-center">
          <Eye className="h-5 w-5 text-primary mx-auto mb-1" />
          <p className="text-2xl font-bold text-foreground">{totalViews}</p>
          <p className="text-[10px] text-muted-foreground">Total de Views</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <TrendingUp className="h-5 w-5 text-primary mx-auto mb-1" />
          <p className="text-2xl font-bold text-foreground">{uniqueSessions}</p>
          <p className="text-[10px] text-muted-foreground">Sessões Únicas</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <FileText className="h-5 w-5 text-primary mx-auto mb-1" />
          <p className="text-2xl font-bold text-foreground">{postRanking.length}</p>
          <p className="text-[10px] text-muted-foreground">Posts Visitados</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <BarChart3 className="h-5 w-5 text-primary mx-auto mb-1" />
          <p className="text-2xl font-bold text-foreground">{totalViews > 0 ? (totalViews / Math.max(postRanking.length, 1)).toFixed(1) : "0"}</p>
          <p className="text-[10px] text-muted-foreground">Média/Post</p>
        </CardContent></Card>
      </div>

      {/* Daily chart (text-based bar) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Views nos últimos 30 dias</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {last30.every(d => d.count === 0) ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma view registrada nos últimos 30 dias.</p>
          ) : (
            <div className="space-y-1">
              {last30.filter(d => d.count > 0).map(d => {
                const maxCount = Math.max(...last30.map(x => x.count));
                const pct = maxCount > 0 ? (d.count / maxCount) * 100 : 0;
                return (
                  <div key={d.date} className="flex items-center gap-2 text-xs">
                    <span className="w-12 text-muted-foreground shrink-0">{d.date}</span>
                    <div className="flex-1 h-4 bg-muted rounded-sm overflow-hidden">
                      <div className="h-full bg-primary/70 rounded-sm transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right font-mono text-muted-foreground">{d.count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ranking by post */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Ranking por Post</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {postRanking.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma view ainda.</p>
            ) : postRanking.map((p, i) => (
              <div key={p.postId} className="flex items-start gap-2 text-sm">
                <span className="text-xs font-bold text-muted-foreground w-5 shrink-0 mt-0.5">{i + 1}.</span>
                <div className="flex-1 min-w-0">
                  <p className="text-foreground font-medium truncate">{p.title}</p>
                  <p className="text-[10px] text-muted-foreground">{p.topic}</p>
                </div>
                <span className="text-xs font-mono text-primary font-bold shrink-0">{p.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Ranking by topic */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Views por Tópico</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {topicRanking.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma view ainda.</p>
            ) : topicRanking.map(([topic, count]) => (
              <div key={topic} className="flex items-center justify-between text-sm">
                <span className="text-foreground font-medium">{topic}</span>
                <span className="text-xs font-mono text-primary font-bold">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Device breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Dispositivos</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {Object.entries(devices).map(([type, count]) => (
              <div key={type} className="flex items-center gap-3 text-sm">
                <DeviceIcon type={type} />
                <span className="text-foreground capitalize flex-1">{type}</span>
                <span className="text-xs font-mono text-muted-foreground">{count}</span>
                <span className="text-xs text-muted-foreground w-10 text-right">
                  {totalViews > 0 ? ((count / totalViews) * 100).toFixed(0) : 0}%
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Top referrers */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Origem do Tráfego</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {topReferrers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados de referrer ainda.</p>
            ) : topReferrers.map(([host, count]) => (
              <div key={host} className="flex items-center justify-between text-sm">
                <span className="text-foreground truncate">{host}</span>
                <span className="text-xs font-mono text-primary font-bold">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
