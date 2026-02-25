import { useState } from "react";
import { FileText, Sparkles, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ContentEditorSectionProps {
  settings: Record<string, Record<string, string>> | undefined;
}

export function ContentEditorSection({ settings }: ContentEditorSectionProps) {
  const queryClient = useQueryClient();
  const hero = settings?.hero || {};
  const about = settings?.about || {};

  const [heroTitle, setHeroTitle] = useState(hero.title || "Prof. Sérgio Araújo");
  const [heroSubtitle, setHeroSubtitle] = useState(hero.subtitle || "Hub de Serviços Educacionais");
  const [heroDesc, setHeroDesc] = useState(hero.description || "Plataformas inovadoras para ensino, pesquisa e prática clínica — tudo em um só lugar.");
  const [aboutTitle, setAboutTitle] = useState(about.title || "Sobre");
  const [aboutContent, setAboutContent] = useState(about.content || "Professor dedicado à inovação no ensino em saúde...");

  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [saving, setSaving] = useState(false);

  const callAI = async (type: string, currentText: string, prompt?: string): Promise<string> => {
    const { data, error } = await supabase.functions.invoke("ai-assistant", {
      body: { type, currentText, prompt: prompt || "" },
    });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data.result;
  };

  const handleRewrite = async (field: string, currentText: string, setter: (v: string) => void) => {
    setAiLoading(field);
    try {
      const result = await callAI("rewrite", currentText);
      setter(result);
      toast.success("Texto reescrito com IA!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao usar IA");
    } finally {
      setAiLoading(null);
    }
  };

  const handleGenerate = async (field: string, setter: (v: string) => void) => {
    if (!aiPrompt.trim()) {
      toast.error("Digite uma instrução para a IA");
      return;
    }
    setAiLoading(field);
    try {
      const result = await callAI("generate", "", aiPrompt);
      setter(result);
      toast.success("Texto gerado com IA!");
      setAiPrompt("");
    } catch (err: any) {
      toast.error(err.message || "Erro ao usar IA");
    } finally {
      setAiLoading(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const heroValue = { title: heroTitle, subtitle: heroSubtitle, description: heroDesc };
      const aboutValue = { title: aboutTitle, content: aboutContent };

      await supabase.from("site_settings").upsert(
        { key: "hero", value: heroValue as any },
        { onConflict: "key" }
      );
      await supabase.from("site_settings").upsert(
        { key: "about", value: aboutValue as any },
        { onConflict: "key" }
      );

      queryClient.invalidateQueries({ queryKey: ["site_settings"] });
      toast.success("Conteúdo salvo!");
    } catch (err: any) {
      toast.error("Erro ao salvar: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">Editor de Conteúdo</h2>
      </div>

      {/* AI Prompt bar */}
      <div className="rounded-xl border border-accent/30 bg-accent/5 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <span className="text-sm font-medium text-accent">Assistente IA</span>
        </div>
        <div className="flex gap-2">
          <Input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Digite uma instrução para a IA gerar ou melhorar textos..."
            className="flex-1"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Use os botões <Sparkles className="inline h-3 w-3" /> em cada campo para reescrever, ou digite acima e clique "Gerar" no campo desejado.
        </p>
      </div>

      {/* Hero Section */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Seção Hero</h3>

        <FieldWithAI
          label="Título"
          value={heroTitle}
          onChange={setHeroTitle}
          onRewrite={() => handleRewrite("heroTitle", heroTitle, setHeroTitle)}
          onGenerate={() => handleGenerate("heroTitle", setHeroTitle)}
          loading={aiLoading === "heroTitle"}
          hasPrompt={!!aiPrompt.trim()}
        />

        <FieldWithAI
          label="Subtítulo"
          value={heroSubtitle}
          onChange={setHeroSubtitle}
          onRewrite={() => handleRewrite("heroSubtitle", heroSubtitle, setHeroSubtitle)}
          onGenerate={() => handleGenerate("heroSubtitle", setHeroSubtitle)}
          loading={aiLoading === "heroSubtitle"}
          hasPrompt={!!aiPrompt.trim()}
        />

        <FieldWithAI
          label="Descrição"
          value={heroDesc}
          onChange={setHeroDesc}
          onRewrite={() => handleRewrite("heroDesc", heroDesc, setHeroDesc)}
          onGenerate={() => handleGenerate("heroDesc", setHeroDesc)}
          loading={aiLoading === "heroDesc"}
          multiline
          hasPrompt={!!aiPrompt.trim()}
        />
      </div>

      {/* About Section */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Seção Sobre</h3>

        <FieldWithAI
          label="Título"
          value={aboutTitle}
          onChange={setAboutTitle}
          onRewrite={() => handleRewrite("aboutTitle", aboutTitle, setAboutTitle)}
          onGenerate={() => handleGenerate("aboutTitle", setAboutTitle)}
          loading={aiLoading === "aboutTitle"}
          hasPrompt={!!aiPrompt.trim()}
        />

        <FieldWithAI
          label="Conteúdo"
          value={aboutContent}
          onChange={setAboutContent}
          onRewrite={() => handleRewrite("aboutContent", aboutContent, setAboutContent)}
          onGenerate={() => handleGenerate("aboutContent", setAboutContent)}
          loading={aiLoading === "aboutContent"}
          multiline
          hasPrompt={!!aiPrompt.trim()}
        />
      </div>

      <Button onClick={handleSave} disabled={saving} className="w-full">
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Salvar Alterações
      </Button>
    </div>
  );
}

function FieldWithAI({
  label,
  value,
  onChange,
  onRewrite,
  onGenerate,
  loading,
  multiline,
  hasPrompt,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onRewrite: () => void;
  onGenerate: () => void;
  loading: boolean;
  multiline?: boolean;
  hasPrompt: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="text-sm font-medium text-foreground">{label}</label>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onRewrite}
            disabled={loading || !value.trim()}
            title="Reescrever com IA"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
            <span className="ml-1 text-xs">Reescrever</span>
          </Button>
          {hasPrompt && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onGenerate}
              disabled={loading}
              title="Gerar com IA"
            >
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              <span className="ml-1 text-xs">Gerar</span>
            </Button>
          )}
        </div>
      </div>
      {multiline ? (
        <Textarea value={value} onChange={(e) => onChange(e.target.value)} rows={4} />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
