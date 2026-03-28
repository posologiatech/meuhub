import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import {
  Shield, FileText, Download, Trash2, Eye, CheckCircle2, XCircle, Loader2,
  Clock, ScrollText, UserCheck, Bot, Share2, Plus, AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ConsentRecord {
  id: string;
  patient_id: string;
  consent_type: string;
  description: string;
  granted_at: string;
  revoked_at: string | null;
  is_active: boolean;
}

interface AccessLog {
  id: string;
  patient_id: string;
  action: string;
  accessed_at: string;
  ip_address: string | null;
  user_agent: string | null;
  share_link_id: string | null;
}

interface ExportRequest {
  id: string;
  patient_id: string;
  request_type: string;
  status: string;
  file_url: string | null;
  created_at: string;
  completed_at: string | null;
}

const consentTypes = [
  {
    key: "data_sharing",
    label: "Compartilhamento com Profissionais",
    description: "Permitir que profissionais de saúde autorizados visualizem seus dados clínicos.",
    icon: UserCheck,
  },
  {
    key: "ai_analysis",
    label: "Análise por Inteligência Artificial",
    description: "Permitir que a IA analise seus exames e gere insights sobre sua saúde.",
    icon: Bot,
  },
  {
    key: "data_processing",
    label: "Processamento de Dados",
    description: "Necessário para o funcionamento básico do sistema — armazenamento e exibição dos seus dados.",
    icon: Shield,
  },
];

export default function LgpdDashboard() {
  const { user, loading: authLoading } = useAuth();
  const { selectedPatientId, selectedPatient } = usePatient();
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [exports, setExports] = useState<ExportRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && selectedPatientId) fetchAll();
  }, [user, selectedPatientId]);

  const fetchAll = async () => {
    setLoading(true);
    const [cRes, aRes, eRes] = await Promise.all([
      supabase
        .from("consent_records" as any)
        .select("*")
        .eq("patient_id", selectedPatientId)
        .order("granted_at", { ascending: false }),
      supabase
        .from("access_logs")
        .select("*")
        .eq("patient_id", selectedPatientId)
        .order("accessed_at", { ascending: false })
        .limit(100),
      supabase
        .from("data_export_requests" as any)
        .select("*")
        .eq("patient_id", selectedPatientId)
        .order("created_at", { ascending: false }),
    ]);
    setConsents((cRes.data as any[]) || []);
    setAccessLogs(aRes.data || []);
    setExports((eRes.data as any[]) || []);
    setLoading(false);
  };

  const toggleConsent = async (consentType: string) => {
    if (!user || !selectedPatientId) return;
    const existing = consents.find(c => c.consent_type === consentType && c.is_active);

    if (existing) {
      await supabase.from("consent_records" as any).update({
        is_active: false,
        revoked_at: new Date().toISOString(),
      } as any).eq("id", existing.id);
      toast({ title: "Consentimento revogado" });
    } else {
      const ct = consentTypes.find(c => c.key === consentType);
      const { error } = await supabase.from("consent_records" as any).insert({
        user_id: user.id,
        patient_id: selectedPatientId,
        consent_type: consentType,
        description: ct?.label || consentType,
        is_active: true,
      } as any);
      if (error) {
        toast({ title: "Erro", description: error.message, variant: "destructive" });
        return;
      }
      toast({ title: "Consentimento concedido" });
    }
    fetchAll();
  };

  const requestExport = async () => {
    if (!user || !selectedPatientId) return;
    const { error } = await supabase.from("data_export_requests" as any).insert({
      user_id: user.id,
      patient_id: selectedPatientId,
      request_type: "export",
      status: "pending",
    } as any);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Exportação solicitada", description: "Seus dados serão preparados para download." });
      fetchAll();
    }
  };

  const requestDeletion = async () => {
    if (!user || !selectedPatientId) return;
    const { error } = await supabase.from("patients").delete().eq("id", selectedPatientId);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Dados excluídos", description: "Todos os dados deste perfil foram removidos permanentemente." });
      window.location.href = "/health";
    }
  };

  const activeConsents = consents.filter(c => c.is_active).length;
  const totalAccesses = accessLogs.length;

  const formatAgent = (ua: string | null) => {
    if (!ua) return "Desconhecido";
    if (ua.includes("Mobile")) return "📱 Celular";
    if (ua.includes("Tablet")) return "📱 Tablet";
    return "💻 Desktop";
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!selectedPatient) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Shield className="h-12 w-12 mb-4 opacity-30" />
        <p className="text-lg font-medium">Nenhum perfil selecionado</p>
        <p className="text-sm">Selecione um perfil de paciente para gerenciar sua privacidade.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">Privacidade & Dados</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie os dados de <span className="font-medium text-foreground">{selectedPatient.full_name}</span>
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto mb-1" />
            <p className="text-2xl font-bold">{activeConsents}</p>
            <p className="text-xs text-muted-foreground">Consentimentos Ativos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Eye className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{totalAccesses}</p>
            <p className="text-xs text-muted-foreground">Acessos Registrados</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Download className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{exports.length}</p>
            <p className="text-xs text-muted-foreground">Exportações</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="consents">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="consents">
            <ScrollText className="h-3.5 w-3.5 mr-1.5" />Consentimentos
          </TabsTrigger>
          <TabsTrigger value="audit">
            <Eye className="h-3.5 w-3.5 mr-1.5" />Quem acessou
          </TabsTrigger>
          <TabsTrigger value="portability">
            <Download className="h-3.5 w-3.5 mr-1.5" />Meus Dados
          </TabsTrigger>
        </TabsList>

        {/* Consents */}
        <TabsContent value="consents" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Controle quais permissões você concede para o uso dos seus dados de saúde.
          </p>
          {consentTypes.map(ct => {
            const active = consents.some(c => c.consent_type === ct.key && c.is_active);
            const Icon = ct.icon;
            return (
              <Card key={ct.key} className={active ? "border-primary/30 bg-primary/5" : ""}>
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary/10" : "bg-muted"}`}>
                      <Icon className={`h-4 w-4 ${active ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{ct.label}</p>
                      <p className="text-xs text-muted-foreground">{ct.description}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={active ? "destructive" : "default"}
                    className="shrink-0"
                    onClick={() => toggleConsent(ct.key)}
                  >
                    {active ? "Revogar" : "Conceder"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}

          {/* History */}
          {consents.filter(c => !c.is_active).length > 0 && (
            <div className="pt-4">
              <h3 className="text-sm font-medium text-muted-foreground mb-2">Histórico de revogações</h3>
              <div className="space-y-1">
                {consents.filter(c => !c.is_active).map(c => (
                  <div key={c.id} className="flex items-center gap-2 py-1.5 px-3 rounded bg-muted/50 text-sm">
                    <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                    <span className="text-foreground">{c.description}</span>
                    <span className="text-muted-foreground ml-auto text-xs">
                      {c.revoked_at && format(new Date(c.revoked_at), "dd/MM/yyyy", { locale: ptBR })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Audit */}
        <TabsContent value="audit">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" />
                Quem acessou seus dados
              </CardTitle>
              <CardDescription className="text-xs">
                Registro de todos os acessos aos dados deste perfil, incluindo links compartilhados e profissionais.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {accessLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum acesso externo registrado</p>
              ) : (
                <div className="space-y-1 max-h-[400px] overflow-y-auto">
                  {accessLogs.map(log => (
                    <div key={log.id} className="flex items-center justify-between py-2 px-3 rounded bg-muted/50 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        {log.share_link_id ? (
                          <Share2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-foreground font-medium truncate">
                          {log.share_link_id ? "Link compartilhado" : log.action}
                        </span>
                        <span className="text-muted-foreground text-xs">{formatAgent(log.user_agent)}</span>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0 ml-2">
                        {format(new Date(log.accessed_at), "dd/MM HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Portability */}
        <TabsContent value="portability" className="space-y-4">
          {/* Export */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Download className="h-4 w-4 text-primary" />
                Exportar meus dados
              </CardTitle>
              <CardDescription className="text-xs">
                Baixe uma cópia completa dos seus dados de saúde em formato portável (JSON).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={requestExport}>
                <Download className="h-4 w-4 mr-2" />
                Solicitar exportação
              </Button>
            </CardContent>
          </Card>

          {/* Export history */}
          {exports.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Solicitações anteriores</h3>
              {exports.map(e => (
                <Card key={e.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {e.request_type === "export" ? (
                        <Download className="h-4 w-4 text-primary" />
                      ) : (
                        <Trash2 className="h-4 w-4 text-destructive" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {e.request_type === "export" ? "Exportação de dados" : "Exclusão de dados"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(e.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                    </div>
                    <Badge variant={e.status === "completed" ? "default" : "secondary"}>
                      {e.status === "completed" ? "Concluído" : "Pendente"}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Delete - danger zone */}
          <Card className="border-destructive/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Zona de perigo
              </CardTitle>
              <CardDescription className="text-xs">
                Excluir permanentemente todos os dados deste perfil. Esta ação é irreversível — 
                consultas, exames, prescrições, sinais vitais e todo o histórico clínico serão apagados.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive">
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir todos os dados deste perfil
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir dados permanentemente?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Todos os dados de <strong>{selectedPatient.full_name}</strong> serão removidos permanentemente, 
                      incluindo consultas, exames, prescrições e histórico clínico. 
                      Esta ação <strong>não pode ser desfeita</strong>.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={requestDeletion}
                    >
                      Excluir permanentemente
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
