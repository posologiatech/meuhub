import { useState, useEffect } from "react";
import { Key, Eye, EyeOff, Pencil, Trash2, Save, X, ExternalLink, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ProviderConfig {
  id: string;
  name: string;
  prefix: string;
  docsUrl: string;
  placeholder: string;
}

const PROVIDERS: ProviderConfig[] = [
  { id: "anthropic", name: "Anthropic", prefix: "sk-ant-", docsUrl: "https://console.anthropic.com/settings/keys", placeholder: "sk-ant-..." },
  { id: "google", name: "Google AI", prefix: "AIza", docsUrl: "https://aistudio.google.com/apikey", placeholder: "AIza..." },
  { id: "groq", name: "Groq", prefix: "gsk_", docsUrl: "https://console.groq.com/keys", placeholder: "gsk_..." },
  { id: "openai", name: "OpenAI", prefix: "sk-", docsUrl: "https://platform.openai.com/api-keys", placeholder: "sk-..." },
  { id: "openrouter", name: "OpenRouter", prefix: "sk-or-", docsUrl: "https://openrouter.ai/keys", placeholder: "sk-or-..." },
];

interface KeyData {
  key: string;
  enabled: boolean;
}

type ApiKeys = Record<string, KeyData>;

function maskKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return key.slice(0, 4) + "••••••••" + key.slice(-4);
}

export function ApiKeysSection() {
  const [keys, setKeys] = useState<ApiKeys>({});
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "ai_api_keys")
      .maybeSingle();

    if (!error && data?.value && typeof data.value === "object" && !Array.isArray(data.value)) {
      setKeys(data.value as unknown as ApiKeys);
    }
    setLoading(false);
  };

  const saveKeys = async (newKeys: ApiKeys) => {
    setSaving(true);
    const { data: existing } = await supabase
      .from("site_settings")
      .select("id")
      .eq("key", "ai_api_keys")
      .maybeSingle();

    let error;
    if (existing) {
      ({ error } = await supabase
        .from("site_settings")
        .update({ value: newKeys as any })
        .eq("key", "ai_api_keys"));
    } else {
      ({ error } = await supabase
        .from("site_settings")
        .insert({ key: "ai_api_keys", value: newKeys as any }));
    }

    if (error) {
      toast.error("Erro ao salvar: " + error.message);
    } else {
      setKeys(newKeys);
      toast.success("Chave salva com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
    }
    setSaving(false);
  };

  const handleSave = (providerId: string) => {
    if (!editValue.trim()) {
      toast.error("A chave não pode estar vazia.");
      return;
    }
    const newKeys = { ...keys, [providerId]: { key: editValue.trim(), enabled: true } };
    saveKeys(newKeys);
    setEditingId(null);
    setEditValue("");
  };

  const handleDelete = (providerId: string) => {
    const newKeys = { ...keys };
    delete newKeys[providerId];
    saveKeys(newKeys);
    setVisibleIds((prev) => { const s = new Set(prev); s.delete(providerId); return s; });
  };

  const toggleVisibility = (id: string) => {
    setVisibleIds((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  };

  const startEdit = (providerId: string) => {
    setEditingId(providerId);
    setEditValue(keys[providerId]?.key || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue("");
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Carregando...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-4">
          <h2 className="text-lg font-semibold text-card-foreground">Chaves de API — Provedores de IA</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure chaves de provedores externos para habilitar as integrações de IA do sistema.
          </p>
        </div>

        <div className="divide-y divide-border">
          {PROVIDERS.map((provider) => {
            const keyData = keys[provider.id];
            const isConfigured = !!keyData?.key;
            const isEditing = editingId === provider.id;
            const isVisible = visibleIds.has(provider.id);

            return (
              <div key={provider.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                {/* Provider info */}
                <div className="flex items-center gap-3 sm:w-40 shrink-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Key className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-medium text-card-foreground">{provider.name}</p>
                    <a
                      href={provider.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      Obter chave <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Key input / display */}
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  {isEditing ? (
                    <>
                      <Input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        placeholder={provider.placeholder}
                        className="font-mono text-sm"
                        autoFocus
                      />
                      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-primary" onClick={() => handleSave(provider.id)} disabled={saving} title="Salvar">
                        <Save className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={cancelEdit} title="Cancelar">
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  ) : isConfigured ? (
                    <>
                      <code className="flex-1 truncate rounded bg-muted px-3 py-1.5 font-mono text-sm text-muted-foreground">
                        {isVisible ? keyData.key : maskKey(keyData.key)}
                      </code>
                      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => toggleVisibility(provider.id)} title={isVisible ? "Ocultar" : "Revelar"}>
                        {isVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => startEdit(provider.id)} title="Editar">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-destructive hover:text-destructive" onClick={() => handleDelete(provider.id)} title="Excluir">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => startEdit(provider.id)}>
                      Configurar chave
                    </Button>
                  )}
                </div>

                {/* Status badge */}
                <div className="flex items-center gap-1.5 sm:w-32 shrink-0 justify-end">
                  {isConfigured ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-600">
                      <CheckCircle2 className="h-3 w-3" /> Configurada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                      <XCircle className="h-3 w-3" /> Não configurada
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <h3 className="text-sm font-semibold text-card-foreground mb-1">Como funciona o fallback</h3>
        <p className="text-sm text-muted-foreground">
          O sistema tenta usar os provedores configurados na ordem: <strong>Anthropic (primária) → Google AI (secundária) → Groq → OpenAI → OpenRouter</strong>.
          Se nenhum funcionar ou nenhuma chave estiver configurada, o Lovable AI Gateway é usado automaticamente.
        </p>
      </div>
    </div>
  );
}
