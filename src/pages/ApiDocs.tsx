import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import {
  Key, Webhook, Plus, Loader2, Copy, Trash2, ArrowLeft, Code2, ExternalLink,
  CheckCircle2, XCircle, RefreshCw
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";

interface ApiKey {
  id: string;
  key_prefix: string;
  label: string;
  scopes: string[];
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}

interface WebhookItem {
  id: string;
  url: string;
  events: string[];
  secret: string;
  is_active: boolean;
  last_triggered_at: string | null;
  failure_count: number;
  created_at: string;
}

const availableEvents = [
  "patient.created", "patient.updated", "exam.created", "exam.analyzed",
  "prescription.created", "alert.created", "health_score.calculated",
];

const eventLabels: Record<string, string> = {
  "patient.created": "Paciente criado",
  "patient.updated": "Paciente atualizado",
  "exam.created": "Exame criado",
  "exam.analyzed": "Exame analisado",
  "prescription.created": "Prescrição criada",
  "alert.created": "Alerta criado",
  "health_score.calculated": "Health Score calculado",
};

export default function ApiDocs() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewKey, setShowNewKey] = useState(false);
  const [showNewWebhook, setShowNewWebhook] = useState(false);
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [generatedKey, setGeneratedKey] = useState("");
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [newWebhookEvents, setNewWebhookEvents] = useState<string[]>(["patient.created"]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login", { replace: true });
  }, [authLoading, user]);

  useEffect(() => {
    if (user) fetchAll();
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    const [kRes, wRes] = await Promise.all([
      supabase.from("api_keys" as any).select("id, key_prefix, label, scopes, is_active, last_used_at, created_at").order("created_at", { ascending: false }),
      supabase.from("webhooks" as any).select("*").order("created_at", { ascending: false }),
    ]);
    setApiKeys((kRes.data as any[]) || []);
    setWebhooks((wRes.data as any[]) || []);
    setLoading(false);
  };

  const createApiKey = async () => {
    if (!user || !newKeyLabel.trim()) return;
    setCreating(true);
    const rawKey = `hc_${crypto.randomUUID().replace(/-/g, "")}`;
    const prefix = rawKey.substring(0, 10);
    // Simple hash for storage (in production use proper hashing)
    const encoder = new TextEncoder();
    const data = encoder.encode(rawKey);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

    const { error } = await supabase.from("api_keys" as any).insert({
      user_id: user.id,
      key_hash: hashHex,
      key_prefix: prefix,
      label: newKeyLabel.trim(),
      scopes: ["read", "write"],
    } as any);

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      setGeneratedKey(rawKey);
      toast({ title: "Chave API criada!" });
      fetchAll();
    }
    setCreating(false);
  };

  const deleteApiKey = async (id: string) => {
    await supabase.from("api_keys" as any).delete().eq("id", id);
    toast({ title: "Chave removida" });
    fetchAll();
  };

  const createWebhook = async () => {
    if (!user || !newWebhookUrl.trim()) return;
    setCreating(true);
    const { error } = await supabase.from("webhooks" as any).insert({
      user_id: user.id,
      url: newWebhookUrl.trim(),
      events: newWebhookEvents,
    } as any);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Webhook criado!" });
      setShowNewWebhook(false);
      setNewWebhookUrl("");
      fetchAll();
    }
    setCreating(false);
  };

  const toggleWebhook = async (id: string, active: boolean) => {
    await supabase.from("webhooks" as any).update({ is_active: active } as any).eq("id", id);
    fetchAll();
  };

  const deleteWebhook = async (id: string) => {
    await supabase.from("webhooks" as any).delete().eq("id", id);
    toast({ title: "Webhook removido" });
    fetchAll();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID || "slmnpcabhjsqithkmkxn";

  if (authLoading || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/health")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Code2 className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">API & Webhooks</h1>
            <p className="text-sm text-muted-foreground">Integre com sistemas externos via REST API</p>
          </div>
        </div>

        <Tabs defaultValue="keys">
          <TabsList>
            <TabsTrigger value="keys"><Key className="h-3.5 w-3.5 mr-1.5" />Chaves API</TabsTrigger>
            <TabsTrigger value="webhooks"><Webhook className="h-3.5 w-3.5 mr-1.5" />Webhooks</TabsTrigger>
            <TabsTrigger value="docs"><Code2 className="h-3.5 w-3.5 mr-1.5" />Documentação</TabsTrigger>
          </TabsList>

          {/* API Keys */}
          <TabsContent value="keys" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showNewKey} onOpenChange={(v) => { setShowNewKey(v); if (!v) setGeneratedKey(""); }}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />Nova Chave</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Criar Chave API</DialogTitle>
                    <DialogDescription>A chave será exibida apenas uma vez.</DialogDescription>
                  </DialogHeader>
                  {generatedKey ? (
                    <div className="space-y-3">
                      <Label>Sua chave API (copie agora!):</Label>
                      <div className="flex gap-2">
                        <Input readOnly value={generatedKey} className="font-mono text-xs" />
                        <Button size="icon" variant="outline" onClick={() => copyToClipboard(generatedKey)}>
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      <p className="text-xs text-destructive">⚠️ Esta chave não será exibida novamente.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <Label>Nome da chave</Label>
                        <Input value={newKeyLabel} onChange={e => setNewKeyLabel(e.target.value)} placeholder="Ex: Integração PEP" />
                      </div>
                      <Button onClick={createApiKey} disabled={creating || !newKeyLabel.trim()} className="w-full">
                        {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Key className="h-4 w-4 mr-2" />}
                        Gerar Chave
                      </Button>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>

            {apiKeys.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">
                <Key className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Nenhuma chave API criada</p>
              </CardContent></Card>
            ) : (
              <div className="space-y-2">
                {apiKeys.map(k => (
                  <Card key={k.id}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Key className="h-4 w-4 text-primary" />
                        <div>
                          <p className="text-sm font-medium text-foreground">{k.label}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {k.key_prefix}••••••••
                            {k.last_used_at && ` • Último uso: ${format(new Date(k.last_used_at), "dd/MM/yy", { locale: ptBR })}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={k.is_active ? "default" : "secondary"}>{k.is_active ? "Ativa" : "Inativa"}</Badge>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteApiKey(k.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Webhooks */}
          <TabsContent value="webhooks" className="space-y-4">
            <div className="flex justify-end">
              <Dialog open={showNewWebhook} onOpenChange={setShowNewWebhook}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />Novo Webhook</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Criar Webhook</DialogTitle>
                    <DialogDescription>Receba notificações em tempo real sobre eventos.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label>URL de destino</Label>
                      <Input value={newWebhookUrl} onChange={e => setNewWebhookUrl(e.target.value)} placeholder="https://seu-sistema.com/webhook" />
                    </div>
                    <div>
                      <Label>Eventos</Label>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {availableEvents.map(ev => (
                          <Badge key={ev} variant={newWebhookEvents.includes(ev) ? "default" : "outline"} className="cursor-pointer"
                            onClick={() => setNewWebhookEvents(prev => prev.includes(ev) ? prev.filter(e => e !== ev) : [...prev, ev])}>
                            {eventLabels[ev]}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Button onClick={createWebhook} disabled={creating || !newWebhookUrl.trim()} className="w-full">
                      {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Webhook className="h-4 w-4 mr-2" />}
                      Criar Webhook
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {webhooks.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">
                <Webhook className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum webhook configurado</p>
              </CardContent></Card>
            ) : (
              <div className="space-y-2">
                {webhooks.map(w => (
                  <Card key={w.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <Webhook className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-sm font-mono text-foreground">{w.url}</p>
                            <p className="text-xs text-muted-foreground">
                              {w.failure_count > 0 && <span className="text-destructive mr-2">⚠ {w.failure_count} falhas</span>}
                              Criado em {format(new Date(w.created_at), "dd/MM/yy", { locale: ptBR })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch checked={w.is_active} onCheckedChange={v => toggleWebhook(w.id, v)} />
                          <Button size="sm" variant="ghost" onClick={() => copyToClipboard(w.secret)} title="Copiar secret">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteWebhook(w.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {w.events.map(ev => (
                          <Badge key={ev} variant="secondary" className="text-[10px]">{eventLabels[ev] || ev}</Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Docs */}
          <TabsContent value="docs">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2"><Code2 className="h-4 w-4 text-primary" />Referência da API</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-semibold text-sm mb-2">Base URL</h3>
                  <div className="flex items-center gap-2">
                    <code className="bg-muted px-3 py-1.5 rounded text-xs font-mono text-foreground">
                      https://{projectId}.supabase.co/functions/v1/api
                    </code>
                    <Button size="icon" variant="ghost" onClick={() => copyToClipboard(`https://${projectId}.supabase.co/functions/v1/api`)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-sm mb-2">Autenticação</h3>
                  <code className="bg-muted px-3 py-1.5 rounded text-xs font-mono block text-foreground">
                    Authorization: Bearer hc_sua_chave_api
                  </code>
                </div>

                <div>
                  <h3 className="font-semibold text-sm mb-2">Endpoints</h3>
                  <div className="space-y-2 text-sm">
                    {[
                      { method: "GET", path: "/patients", desc: "Listar pacientes" },
                      { method: "GET", path: "/patients/:id", desc: "Detalhes do paciente" },
                      { method: "GET", path: "/patients/:id/exams", desc: "Exames do paciente" },
                      { method: "GET", path: "/patients/:id/prescriptions", desc: "Prescrições" },
                      { method: "GET", path: "/patients/:id/health-score", desc: "Health Score atual" },
                      { method: "POST", path: "/patients", desc: "Criar paciente" },
                      { method: "POST", path: "/patients/:id/exams", desc: "Adicionar exame" },
                    ].map((ep, i) => (
                      <div key={i} className="flex items-center gap-3 py-1.5 px-3 rounded bg-muted/50">
                        <Badge variant={ep.method === "GET" ? "secondary" : "default"} className="text-[10px] w-12 justify-center">
                          {ep.method}
                        </Badge>
                        <code className="font-mono text-xs text-foreground">{ep.path}</code>
                        <span className="text-muted-foreground text-xs ml-auto">{ep.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-sm mb-2">Exemplo cURL</h3>
                  <pre className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto text-foreground">
{`curl -X GET \\
  https://${projectId}.supabase.co/functions/v1/api/patients \\
  -H "Authorization: Bearer hc_sua_chave_api" \\
  -H "Content-Type: application/json"`}
                  </pre>
                </div>

                <div>
                  <h3 className="font-semibold text-sm mb-2">Webhook Payload</h3>
                  <pre className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto text-foreground">
{`{
  "event": "exam.analyzed",
  "timestamp": "2026-03-21T10:00:00Z",
  "data": {
    "patient_id": "uuid",
    "exam_id": "uuid",
    "type": "lab",
    "results_count": 15
  }
}`}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
