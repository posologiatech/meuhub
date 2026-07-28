import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { INITIAL_CHANGELOG, ChangelogItem } from "@/data/systemKnowledge";
import { Sparkles, Plus, Clock, History, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ChangelogSection() {
  const { toast } = useToast();
  const [changelogList, setChangelogList] = useState<ChangelogItem[]>(INITIAL_CHANGELOG);
  const [showAddForm, setShowAddForm] = useState(false);
  const [version, setVersion] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [changesText, setChangesText] = useState("");

  const handleAddRelease = () => {
    if (!version.trim() || !title.trim() || !description.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Por favor, preencha versão, título e descrição da atualização.",
        variant: "destructive"
      });
      return;
    }

    const now = new Date();
    const formattedDatetime = `${now.toLocaleDateString("pt-BR")} ${now.toLocaleTimeString("pt-BR")}`;
    const changesArray = changesText
      .split("\n")
      .map(c => c.trim())
      .filter(Boolean);

    const newItem: ChangelogItem = {
      id: `change-${Date.now()}`,
      version: version.startsWith("v") ? version : `v${version}`,
      datetime: formattedDatetime,
      title: title.trim(),
      author: "Administrador",
      description: description.trim(),
      changes: changesArray.length > 0 ? changesArray : ["Melhorias gerais no sistema."],
      type: "feature"
    };

    setChangelogList(prev => [newItem, ...prev]);
    setVersion("");
    setTitle("");
    setDescription("");
    setChangesText("");
    setShowAddForm(false);

    toast({
      title: "Atualização Registrada!",
      description: `Versão ${newItem.version} registrada com sucesso em ${newItem.datetime}. O Oráculo e a página de Documentação já receberam este conhecimento.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Agente de Atualizações & Registro de Changelog
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Registre novidades e lançamentos do sistema com carimbo de data e hora automática.
          </p>
        </div>
        <Button
          onClick={() => setShowAddForm(!showAddForm)}
          className="gap-2 text-xs"
        >
          <Plus className="h-4 w-4" />
          {showAddForm ? "Cancelar" : "Registrar Nova Atualização"}
        </Button>
      </div>

      {showAddForm && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Agente de Documentação — Registrar Novo Lançamento
            </CardTitle>
            <CardDescription className="text-xs">
              A data e hora atuais serão inseridas automaticamente no registro.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Versão</label>
                <Input
                  placeholder="ex: 2.5.0"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Título da Atualização</label>
                <Input
                  placeholder="ex: Novo Módulo de Telemedicina"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Resumo do Lançamento</label>
              <Textarea
                placeholder="Descreva sucintamente o objetivo desta atualização..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Lista de Alterações (1 por linha)</label>
              <Textarea
                placeholder="Adicionada nova funcionalidade X&#10;Corrigido problema na tela Y&#10;Otimização de desempenho"
                value={changesText}
                onChange={(e) => setChangesText(e.target.value)}
                rows={3}
                className="text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowAddForm(false)} className="text-xs">
                Cancelar
              </Button>
              <Button size="sm" onClick={handleAddRelease} className="gap-1.5 text-xs">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Publicar Atualização
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* List of Changelogs */}
      <div className="space-y-4">
        {changelogList.map((item) => (
          <Card key={item.id} className="border-border">
            <CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-mono text-xs">
                    {item.version}
                  </Badge>
                  <span className="font-semibold text-foreground text-sm">{item.title}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>{item.datetime}</span>
                  <span>• {item.author}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{item.description}</p>
              <div className="pt-2 border-t border-border/50">
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {item.changes.map((c, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
