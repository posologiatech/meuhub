import { useState } from "react";
import { Palette, Sparkles, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ThemeEditorSectionProps {
  settings: Record<string, Record<string, string>> | undefined;
}

const DEFAULT_THEME = {
  primary: "220 70% 35%",
  accent: "195 80% 42%",
  background: "220 20% 97%",
  foreground: "220 30% 12%",
  card: "0 0% 100%",
  muted: "220 15% 94%",
  border: "220 15% 88%",
};

const PRESET_PALETTES = [
  { name: "Azul Corporativo (Padrão)", primary: "220 70% 35%", accent: "195 80% 42%" },
  { name: "Verde Acadêmico", primary: "150 60% 30%", accent: "170 70% 40%" },
  { name: "Roxo Moderno", primary: "270 60% 45%", accent: "290 70% 55%" },
  { name: "Laranja Energético", primary: "25 85% 45%", accent: "35 90% 50%" },
  { name: "Teal Profissional", primary: "180 50% 30%", accent: "190 65% 45%" },
];

export function ThemeEditorSection({ settings }: ThemeEditorSectionProps) {
  const queryClient = useQueryClient();
  const savedTheme = settings?.theme || {};

  const [theme, setTheme] = useState({
    primary: savedTheme.primary || DEFAULT_THEME.primary,
    accent: savedTheme.accent || DEFAULT_THEME.accent,
    background: savedTheme.background || DEFAULT_THEME.background,
    foreground: savedTheme.foreground || DEFAULT_THEME.foreground,
  });

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateField = (field: string, value: string) => {
    setTheme((prev) => ({ ...prev, [field]: value }));
  };

  const applyPreset = (preset: typeof PRESET_PALETTES[0]) => {
    setTheme((prev) => ({
      ...prev,
      primary: preset.primary,
      accent: preset.accent,
    }));
    toast.success(`Paleta "${preset.name}" aplicada!`);
  };

  const handleAISuggest = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Descreva o estilo desejado");
      return;
    }
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-assistant", {
        body: { type: "suggest_palette", prompt: aiPrompt },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const parsed = JSON.parse(data.result);
      if (parsed.primary) updateField("primary", parsed.primary);
      if (parsed.accent) updateField("accent", parsed.accent);
      if (parsed.background) updateField("background", parsed.background);
      if (parsed.foreground) updateField("foreground", parsed.foreground);
      toast.success("Paleta sugerida pela IA!");
      setAiPrompt("");
    } catch (err: any) {
      toast.error("Erro ao gerar paleta: " + (err.message || "Erro desconhecido"));
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await supabase.from("site_settings").upsert(
        { key: "theme", value: theme as any },
        { onConflict: "key" }
      );
      queryClient.invalidateQueries({ queryKey: ["site_settings"] });

      // Apply theme dynamically
      applyThemeToDOM(theme);
      toast.success("Tema salvo e aplicado!");
    } catch (err: any) {
      toast.error("Erro ao salvar: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setTheme({
      primary: DEFAULT_THEME.primary,
      accent: DEFAULT_THEME.accent,
      background: DEFAULT_THEME.background,
      foreground: DEFAULT_THEME.foreground,
    });
    toast.info("Tema restaurado ao padrão");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Palette className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">Personalização Visual</h2>
      </div>

      {/* AI Palette suggestion */}
      <div className="rounded-xl border border-accent/30 bg-accent/5 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <span className="text-sm font-medium text-accent">Sugestão de Paleta com IA</span>
        </div>
        <div className="flex gap-2">
          <Input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Ex: Quero um visual moderno e minimalista com tons de azul escuro..."
            className="flex-1"
          />
          <Button onClick={handleAISuggest} disabled={aiLoading}>
            {aiLoading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
            Sugerir
          </Button>
        </div>
      </div>

      {/* Preset Palettes */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Paletas Predefinidas</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRESET_PALETTES.map((p) => (
            <button
              key={p.name}
              onClick={() => applyPreset(p)}
              className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/50 transition-colors text-left"
            >
              <div className="flex gap-1">
                <div className="h-8 w-8 rounded-full" style={{ background: `hsl(${p.primary})` }} />
                <div className="h-8 w-8 rounded-full" style={{ background: `hsl(${p.accent})` }} />
              </div>
              <span className="text-sm font-medium text-foreground">{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Manual color editing */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Cores Personalizadas (HSL)</h3>

        <div className="grid gap-4 sm:grid-cols-2">
          <ColorField label="Primária" value={theme.primary} onChange={(v) => updateField("primary", v)} />
          <ColorField label="Destaque (Accent)" value={theme.accent} onChange={(v) => updateField("accent", v)} />
          <ColorField label="Fundo" value={theme.background} onChange={(v) => updateField("background", v)} />
          <ColorField label="Texto" value={theme.foreground} onChange={(v) => updateField("foreground", v)} />
        </div>
      </div>

      {/* Preview */}
      <div className="rounded-xl border border-border bg-card p-6">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Preview</h3>
        <div
          className="rounded-lg p-6 space-y-3"
          style={{ background: `hsl(${theme.background})`, color: `hsl(${theme.foreground})` }}
        >
          <div className="flex gap-3">
            <div className="rounded-lg px-4 py-2 text-white font-medium" style={{ background: `hsl(${theme.primary})` }}>
              Botão Primário
            </div>
            <div className="rounded-lg px-4 py-2 text-white font-medium" style={{ background: `hsl(${theme.accent})` }}>
              Botão Accent
            </div>
          </div>
          <p style={{ color: `hsl(${theme.foreground})` }}>
            Texto de exemplo com as cores selecionadas.
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" onClick={handleReset} className="flex-1">
          <RotateCcw className="mr-2 h-4 w-4" />
          Restaurar Padrão
        </Button>
        <Button onClick={handleSave} disabled={saving} className="flex-1">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Salvar Tema
        </Button>
      </div>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <div className="h-5 w-5 rounded-full border border-border" style={{ background: `hsl(${value})` }} />
        <label className="text-sm font-medium text-foreground">{label}</label>
      </div>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="220 70% 35%" />
    </div>
  );
}

export function applyThemeToDOM(theme: Record<string, string>) {
  const root = document.documentElement;
  if (theme.primary) root.style.setProperty("--primary", theme.primary);
  if (theme.accent) root.style.setProperty("--accent", theme.accent);
  if (theme.background) root.style.setProperty("--background", theme.background);
  if (theme.foreground) root.style.setProperty("--foreground", theme.foreground);
}
