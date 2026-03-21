import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import {
  Share2, Copy, Link, Loader2, Clock, Eye, Trash2, FileText, ExternalLink
} from "lucide-react";
import { format, addDays, addHours } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface ShareLink {
  id: string;
  token: string;
  scope: string[];
  expires_at: string;
  is_active: boolean;
  view_count: number;
  max_views: number | null;
  label: string;
  created_at: string;
}

const scopeOptions = [
  { value: "all", label: "Todos os dados" },
  { value: "lab", label: "Exames laboratoriais" },
  { value: "imaging", label: "Exames de imagem" },
  { value: "prescriptions", label: "Prescrições" },
  { value: "appointments", label: "Consultas" },
  { value: "score", label: "Health Score" },
];

const expirationOptions = [
  { value: "1h", label: "1 hora" },
  { value: "24h", label: "24 horas" },
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
];

export default function ShareDialog() {
  const { user } = useAuth();
  const { selectedPatientId, selectedPatient } = usePatient();
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportContent, setReportContent] = useState<any>(null);
  
  // New link form
  const [selectedScopes, setSelectedScopes] = useState<string[]>(["all"]);
  const [expiration, setExpiration] = useState("24h");
  const [maxViews, setMaxViews] = useState<string>("");
  const [label, setLabel] = useState("");

  const fetchLinks = async () => {
    if (!user || !selectedPatientId) return;
    setLoading(true);
    const { data } = await supabase
      .from("share_links" as any)
      .select("*")
      .eq("patient_id", selectedPatientId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setLinks((data as any[]) || []);
    setLoading(false);
  };

  const handleOpen = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) fetchLinks();
  };

  const createLink = async () => {
    if (!user || !selectedPatientId) return;
    setCreating(true);
    
    let expiresAt: Date;
    switch (expiration) {
      case "1h": expiresAt = addHours(new Date(), 1); break;
      case "24h": expiresAt = addHours(new Date(), 24); break;
      case "7d": expiresAt = addDays(new Date(), 7); break;
      case "30d": expiresAt = addDays(new Date(), 30); break;
      default: expiresAt = addHours(new Date(), 24);
    }

    const { error } = await supabase.from("share_links" as any).insert({
      user_id: user.id,
      patient_id: selectedPatientId,
      scope: selectedScopes,
      expires_at: expiresAt.toISOString(),
      max_views: maxViews ? parseInt(maxViews) : null,
      label: label || `Compartilhamento ${format(new Date(), "dd/MM/yy HH:mm")}`,
    } as any);

    if (error) {
      toast({ title: "Erro ao criar link", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Link criado com sucesso!" });
      setLabel("");
      setMaxViews("");
      setSelectedScopes(["all"]);
      fetchLinks();
    }
    setCreating(false);
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/shared/${token}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Link copiado!" });
  };

  const deactivateLink = async (id: string) => {
    await supabase.from("share_links" as any).update({ is_active: false } as any).eq("id", id);
    fetchLinks();
    toast({ title: "Link desativado" });
  };

  const generateReport = async () => {
    if (!selectedPatientId) return;
    setGeneratingReport(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-health-report", {
        body: { patient_id: selectedPatientId },
      });
      if (error) throw error;
      setReportContent(data);
      toast({ title: "Relatório gerado com sucesso!" });
    } catch (e: any) {
      toast({ title: "Erro ao gerar relatório", description: e?.message, variant: "destructive" });
    }
    setGeneratingReport(false);
  };

  const toggleScope = (scope: string) => {
    if (scope === "all") {
      setSelectedScopes(["all"]);
      return;
    }
    setSelectedScopes(prev => {
      const filtered = prev.filter(s => s !== "all");
      if (filtered.includes(scope)) {
        const result = filtered.filter(s => s !== scope);
        return result.length === 0 ? ["all"] : result;
      }
      return [...filtered, scope];
    });
  };

  const isExpired = (expiresAt: string) => new Date(expiresAt) < new Date();

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Share2 className="h-4 w-4 mr-2" />
          Compartilhar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-primary" />
            Compartilhar Dados — {selectedPatient?.full_name}
          </DialogTitle>
          <DialogDescription>
            Gere relatórios com IA ou crie links temporários para compartilhar dados com médicos.
          </DialogDescription>
        </DialogHeader>

        {/* Report generation */}
        <div className="space-y-4">
          <div className="border rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Relatório Inteligente com IA
            </h3>
            <p className="text-xs text-muted-foreground">
              Gere um resumo consolidado do paciente para compartilhar com seu médico antes da consulta.
            </p>
            <Button onClick={generateReport} disabled={generatingReport} size="sm">
              {generatingReport ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
              {reportContent ? "Regenerar Relatório" : "Gerar Relatório"}
            </Button>

            {reportContent && (
              <div className="mt-3 space-y-3 border-t pt-3">
                <h4 className="font-semibold text-sm">{reportContent.title}</h4>
                {reportContent.executive_summary && (
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                    <p className="text-xs font-medium text-primary mb-1">Resumo Executivo</p>
                    <p className="text-xs text-foreground whitespace-pre-wrap">{reportContent.executive_summary}</p>
                  </div>
                )}
                {reportContent.attention_points && (
                  <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-3">
                    <p className="text-xs font-medium text-destructive mb-1">⚠️ Pontos de Atenção</p>
                    <p className="text-xs text-foreground whitespace-pre-wrap">{reportContent.attention_points}</p>
                  </div>
                )}
                {[
                  { key: "patient_summary", title: "Identificação" },
                  { key: "health_score_section", title: "Health Score" },
                  { key: "lab_section", title: "Exames Laboratoriais" },
                  { key: "imaging_section", title: "Exames de Imagem" },
                  { key: "medications_section", title: "Medicamentos" },
                  { key: "appointments_section", title: "Consultas" },
                ].map(({ key, title }) => reportContent[key] && (
                  <div key={key}>
                    <p className="text-xs font-semibold text-foreground mb-1">{title}</p>
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap">{reportContent[key]}</p>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const text = [
                      reportContent.title,
                      "",
                      "RESUMO EXECUTIVO",
                      reportContent.executive_summary,
                      "",
                      "PONTOS DE ATENÇÃO",
                      reportContent.attention_points,
                      "",
                      reportContent.patient_summary,
                      reportContent.health_score_section,
                      reportContent.lab_section,
                      reportContent.imaging_section,
                      reportContent.medications_section,
                      reportContent.appointments_section,
                    ].filter(Boolean).join("\n\n");
                    navigator.clipboard.writeText(text);
                    toast({ title: "Relatório copiado!" });
                  }}
                >
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                  Copiar Relatório
                </Button>
              </div>
            )}
          </div>

          {/* Create share link */}
          <div className="border rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Link className="h-4 w-4 text-primary" />
              Criar Link Temporário
            </h3>

            <div className="grid gap-3">
              <div>
                <Label className="text-xs">Descrição (opcional)</Label>
                <Input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Ex: Para Dr. Silva - consulta de retorno"
                  className="text-sm"
                />
              </div>

              <div>
                <Label className="text-xs mb-2 block">Escopo dos dados</Label>
                <div className="flex flex-wrap gap-2">
                  {scopeOptions.map(opt => (
                    <label key={opt.value} className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <Checkbox
                        checked={selectedScopes.includes(opt.value)}
                        onCheckedChange={() => toggleScope(opt.value)}
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Validade</Label>
                  <Select value={expiration} onValueChange={setExpiration}>
                    <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {expirationOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Máx. visualizações (opcional)</Label>
                  <Input
                    type="number"
                    value={maxViews}
                    onChange={(e) => setMaxViews(e.target.value)}
                    placeholder="Ilimitado"
                    className="text-sm"
                    min="1"
                  />
                </div>
              </div>

              <Button onClick={createLink} disabled={creating} size="sm">
                {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link className="h-4 w-4 mr-2" />}
                Criar Link
              </Button>
            </div>
          </div>

          {/* Existing links */}
          {links.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Links Ativos</h3>
              {links.map(link => {
                const expired = isExpired(link.expires_at);
                const inactive = !link.is_active || expired;
                return (
                  <Card key={link.id} className={cn("border", inactive && "opacity-50")}>
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-foreground truncate">
                          {link.label || "Link compartilhado"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {inactive ? (
                            <Badge variant="outline" className="text-[9px] text-destructive">
                              {expired ? "Expirado" : "Desativado"}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[9px] text-primary">Ativo</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Expira: {format(new Date(link.expires_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {link.view_count} {link.max_views ? `/ ${link.max_views}` : ""} views
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(link.scope || []).map(s => (
                          <Badge key={s} variant="secondary" className="text-[9px]">
                            {scopeOptions.find(o => o.value === s)?.label || s}
                          </Badge>
                        ))}
                      </div>
                      {!inactive && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => copyLink(link.token)}>
                            <Copy className="h-3 w-3 mr-1" />Copiar
                          </Button>
                          <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => window.open(`/shared/${link.token}`, "_blank")}>
                            <ExternalLink className="h-3 w-3 mr-1" />Abrir
                          </Button>
                          <Button size="sm" variant="ghost" className="text-xs h-7 text-destructive" onClick={() => deactivateLink(link.id)}>
                            <Trash2 className="h-3 w-3 mr-1" />Desativar
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
