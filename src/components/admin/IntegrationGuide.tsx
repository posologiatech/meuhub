import { useState } from "react";
import { Copy, CheckCircle, AlertCircle, Link2, Wifi, WifiOff, Code2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Service } from "@/hooks/useServices";

interface IntegrationGuideProps {
  services: Service[];
}

const EDGE_FUNCTION_TEMPLATE = `import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Autenticação via chave compartilhada
    const url = new URL(req.url);
    const keyFromParam = url.searchParams.get("key");
    const keyFromHeader = req.headers.get("x-hub-metrics-key");
    const providedKey = keyFromParam || keyFromHeader;

    const expectedKey = Deno.env.get("HUB_METRICS_KEY");
    if (!expectedKey || providedKey !== expectedKey) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Contar usuários totais
    const { count: totalUsers } = await supabase.auth.admin.listUsers({
      perPage: 1, page: 1,
    });

    // Contar usuários ativos (últimos 7 dias)
    let activeUsers = 0;
    const sevenDaysAgo = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();
    const { data: allUsers } = await supabase.auth.admin.listUsers({
      perPage: 1000, page: 1,
    });
    if (allUsers?.users) {
      activeUsers = allUsers.users.filter(
        (u) => u.last_sign_in_at && u.last_sign_in_at > sevenDaysAgo
      ).length;
    }

    const metrics = {
      total_users: totalUsers ?? (allUsers?.users?.length ?? 0),
      active_users: activeUsers,
      subscribers: 0,
      ai_requests: 0,
      ai_tokens_used: 0,
      ai_cost_usd: 0,
      revenue_usd: 0,
      mrr_usd: 0,
      collected_at: new Date().toISOString(),
    };

    return new Response(JSON.stringify(metrics), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("hub-metrics error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});`;

const CONFIG_TOML_SNIPPET = `[functions.hub-metrics]
verify_jwt = false`;

export function IntegrationGuide({ services }: IntegrationGuideProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const CopyBtn = ({ text, id }: { text: string; id: string }) => (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => copyToClipboard(text, id)}
      className="absolute top-2 right-2 h-8 gap-1.5 text-xs"
    >
      {copiedId === id ? (
        <><CheckCircle className="h-3.5 w-3.5 text-accent" /> Copiado</>
      ) : (
        <><Copy className="h-3.5 w-3.5" /> Copiar</>
      )}
    </Button>
  );

  const servicesWithEndpoint = services.filter((s) => s.metrics_endpoint);
  const servicesWithoutEndpoint = services.filter((s) => !s.metrics_endpoint);

  return (
    <div className="space-y-8">
      {/* Status dos Serviços */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Link2 className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Status de Integração</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((svc) => {
            const hasEndpoint = !!svc.metrics_endpoint;
            return (
              <div
                key={svc.id}
                className={`rounded-xl border p-4 transition-colors ${
                  hasEndpoint
                    ? "border-accent/30 bg-accent/5"
                    : "border-border/50 bg-card/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  {hasEndpoint ? (
                    <Wifi className="h-4 w-4 text-accent shrink-0" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{svc.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {hasEndpoint ? svc.metrics_endpoint : "Sem endpoint configurado"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      hasEndpoint
                        ? "bg-accent/20 text-accent"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {hasEndpoint ? "Conectado" : "Pendente"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Wifi className="h-3 w-3 text-accent" /> {servicesWithEndpoint.length} conectados
          </span>
          <span className="flex items-center gap-1">
            <WifiOff className="h-3 w-3" /> {servicesWithoutEndpoint.length} pendentes
          </span>
        </div>
      </div>

      {/* Instruções */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Como Integrar um Projeto</h2>
        </div>

        <div className="space-y-6">
          {/* Passo 1 */}
          <div className="rounded-xl border border-border/50 bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
              <h3 className="font-semibold text-foreground">Criar a Edge Function</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              No projeto externo, crie o arquivo <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">supabase/functions/hub-metrics/index.ts</code> com o código abaixo:
            </p>
            <div className="relative">
              <pre className="rounded-lg bg-muted/80 p-4 overflow-x-auto text-xs font-mono text-foreground max-h-64 overflow-y-auto">
                {EDGE_FUNCTION_TEMPLATE}
              </pre>
              <CopyBtn text={EDGE_FUNCTION_TEMPLATE} id="template" />
            </div>
          </div>

          {/* Passo 2 */}
          <div className="rounded-xl border border-border/50 bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
              <h3 className="font-semibold text-foreground">Configurar o config.toml</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              Adicione ao arquivo <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">supabase/config.toml</code> do projeto:
            </p>
            <div className="relative">
              <pre className="rounded-lg bg-muted/80 p-4 text-xs font-mono text-foreground">
                {CONFIG_TOML_SNIPPET}
              </pre>
              <CopyBtn text={CONFIG_TOML_SNIPPET} id="toml" />
            </div>
          </div>

          {/* Passo 3 */}
          <div className="rounded-xl border border-border/50 bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">3</span>
              <h3 className="font-semibold text-foreground">Adicionar a Secret</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              No dashboard do Supabase do projeto externo, vá em{" "}
              <strong>Settings → Edge Functions → Secrets</strong> e adicione:
            </p>
            <div className="mt-3 rounded-lg bg-muted/80 p-4">
              <div className="flex items-center gap-2">
                <code className="text-xs font-mono text-foreground">HUB_METRICS_KEY</code>
                <span className="text-xs text-muted-foreground">= mesma chave configurada no Hub</span>
              </div>
            </div>
          </div>

          {/* Passo 4 */}
          <div className="rounded-xl border border-border/50 bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">4</span>
              <h3 className="font-semibold text-foreground">Configurar o Endpoint no Hub</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              De volta ao Hub, edite o serviço e cole o <strong>Metrics Endpoint</strong>:
            </p>
            <div className="mt-3 rounded-lg bg-muted/80 p-4">
              <code className="text-xs font-mono text-foreground break-all">
                https://&lt;project-ref&gt;.supabase.co/functions/v1/hub-metrics
              </code>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Substitua <code className="rounded bg-muted px-1 py-0.5 text-xs font-mono">&lt;project-ref&gt;</code> pelo ID do projeto Supabase externo.
            </p>
          </div>

          {/* Passo 5 */}
          <div className="rounded-xl border border-border/50 bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">5</span>
              <h3 className="font-semibold text-foreground">Testar a Coleta</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Na aba <strong>Stats</strong> do Hub, clique em <strong>"Atualizar Métricas"</strong>. O serviço deve aparecer como "success" no feedback.
            </p>
          </div>
        </div>
      </div>

      {/* Formato esperado */}
      <div className="rounded-xl border border-border/50 bg-card/50 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Code2 className="h-5 w-5 text-primary" />
          <h3 className="font-semibold text-foreground">Formato de Resposta Esperado</h3>
        </div>
        <div className="relative">
          <pre className="rounded-lg bg-muted/80 p-4 text-xs font-mono text-foreground">
{`{
  "total_users": 42,
  "active_users": 15,
  "subscribers": 3,
  "ai_requests": 120,
  "ai_tokens_used": 45000,
  "ai_cost_usd": 1.23,
  "revenue_usd": 0,
  "mrr_usd": 0
}`}
          </pre>
          <CopyBtn
            text={`{\n  "total_users": 42,\n  "active_users": 15,\n  "subscribers": 3,\n  "ai_requests": 120,\n  "ai_tokens_used": 45000,\n  "ai_cost_usd": 1.23,\n  "revenue_usd": 0,\n  "mrr_usd": 0\n}`}
            id="format"
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Todos os campos são opcionais. O Hub usará 0 para campos ausentes.
        </p>
      </div>

      {/* Aviso */}
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex gap-3">
        <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-foreground">Importante</p>
          <p className="text-xs text-muted-foreground mt-1">
            A <code className="rounded bg-muted px-1 py-0.5 font-mono">HUB_METRICS_KEY</code> deve ser <strong>idêntica</strong> em todos os projetos.
            Sem ela, o Hub não conseguirá autenticar as requisições de coleta.
          </p>
        </div>
      </div>
    </div>
  );
}
