import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import {
  Shield, FileText, Download, Trash2, Eye, CheckCircle2, XCircle, Loader2,
  Clock, AlertTriangle, ScrollText, ArrowLeft
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

const consentLabels: Record<string, string> = {
  data_processing: "Processamento de Dados",
  data_sharing: "Compartilhamento de Dados",
  ai_analysis: "Análise por IA",
  marketing: "Comunicações de Marketing",
  research: "Pesquisa Científica",
};

export default function LgpdDashboard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [exports, setExports] = useState<ExportRequest[]>([]);
  const [patients, setPatients] = useState<{ id: string; full_name: string }[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login", { replace: true });
  }, [authLoading, user]);

  useEffect(() => {
    if (user) fetchAll();
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    const [pRes, cRes, aRes, eRes] = await Promise.all([
      supabase.from("patients").select("id, full_name").order("full_name"),
      supabase.from("consent_records" as any).select("*").order("granted_at", { ascending: false }),
      supabase.from("access_logs").select("*").order("accessed_at", { ascending: false }).limit(200),
      supabase.from("data_export_requests" as any).select("*").order("created_at", { ascending: false }),
    ]);
    setPatients(pRes.data || []);
    setConsents((cRes.data as any[]) || []);
    setAccessLogs(aRes.data || []);
    setExports((eRes.data as any[]) || []);
    setLoading(false);
  };

  const grantConsent = async (consentType: string, patientId: string) => {
    if (!user) return;
    const { error } = await supabase.from("consent_records" as any).insert({
      user_id: user.id,
      patient_id: patientId,
      consent_type: consentType,
      description: consentLabels[consentType] || consentType,
      is_active: true,
    } as any);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Consentimento registrado" });
      fetchAll();
    }
  };

  const revokeConsent = async (id: string) => {
    await supabase.from("consent_records" as any).update({
      is_active: false,
      revoked_at: new Date().toISOString(),
    } as any).eq("id", id);
    toast({ title: "Consentimento revogado" });
    fetchAll();
  };

  const requestExport = async (patientId: string, type: "export" | "delete") => {
    if (!user) return;
    const { error } = await supabase.from("data_export_requests" as any).insert({
      user_id: user.id,
      patient_id: patientId,
      request_type: type,
      status: "pending",
    } as any);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: type === "export" ? "Exportação solicitada" : "Exclusão solicitada", description: "Você será notificado quando estiver pronta." });
      fetchAll();
    }
  };

  const filteredConsents = selectedPatient === "all" ? consents : consents.filter(c => c.patient_id === selectedPatient);
  const filteredLogs = selectedPatient === "all" ? accessLogs : accessLogs.filter(a => a.patient_id === selectedPatient);
  const filteredExports = selectedPatient === "all" ? exports : exports.filter(e => e.patient_id === selectedPatient);
  const patientName = (id: string) => patients.find(p => p.id === id)?.full_name || "—";

  if (authLoading || loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/health")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Shield className="h-7 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">LGPD & Privacidade</h1>
              <p className="text-sm text-muted-foreground">Consentimentos, auditoria e portabilidade de dados</p>
            </div>
          </div>
          <Select value={selectedPatient} onValueChange={setSelectedPatient}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filtrar paciente" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os pacientes</SelectItem>
              {patients.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-4 text-center">
            <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto mb-1" />
            <p className="text-2xl font-bold">{consents.filter(c => c.is_active).length}</p>
            <p className="text-xs text-muted-foreground">Consentimentos Ativos</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <XCircle className="h-5 w-5 text-destructive mx-auto mb-1" />
            <p className="text-2xl font-bold">{consents.filter(c => !c.is_active).length}</p>
            <p className="text-xs text-muted-foreground">Revogados</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <Eye className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{accessLogs.length}</p>
            <p className="text-xs text-muted-foreground">Acessos Registrados</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <Download className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{exports.length}</p>
            <p className="text-xs text-muted-foreground">Solicitações</p>
          </CardContent></Card>
        </div>

        <Tabs defaultValue="consents">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="consents"><ScrollText className="h-3.5 w-3.5 mr-1.5" />Consentimentos</TabsTrigger>
            <TabsTrigger value="audit"><Eye className="h-3.5 w-3.5 mr-1.5" />Auditoria</TabsTrigger>
            <TabsTrigger value="portability"><Download className="h-3.5 w-3.5 mr-1.5" />Portabilidade</TabsTrigger>
          </TabsList>

          {/* Consents Tab */}
          <TabsContent value="consents" className="space-y-4">
            {/* Grant new consent */}
            {selectedPatient !== "all" && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Registrar Consentimento</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(consentLabels).map(([key, label]) => {
                      const exists = filteredConsents.some(c => c.consent_type === key && c.is_active);
                      return (
                        <Button key={key} size="sm" variant={exists ? "secondary" : "outline"} disabled={exists}
                          onClick={() => grantConsent(key, selectedPatient)}>
                          {exists ? <CheckCircle2 className="h-3.5 w-3.5 mr-1.5 text-green-500" /> : <Plus className="h-3.5 w-3.5 mr-1.5" />}
                          {label}
                        </Button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {filteredConsents.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">
                <ScrollText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum consentimento registrado</p>
              </CardContent></Card>
            ) : (
              <div className="space-y-2">
                {filteredConsents.map(c => (
                  <Card key={c.id}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {c.is_active ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <XCircle className="h-4 w-4 text-destructive" />}
                        <div>
                          <p className="text-sm font-medium text-foreground">{consentLabels[c.consent_type] || c.consent_type}</p>
                          <p className="text-xs text-muted-foreground">
                            {patientName(c.patient_id)} • {format(new Date(c.granted_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                            {c.revoked_at && ` • Revogado em ${format(new Date(c.revoked_at), "dd/MM/yyyy", { locale: ptBR })}`}
                          </p>
                        </div>
                      </div>
                      {c.is_active && (
                        <Button size="sm" variant="destructive" onClick={() => revokeConsent(c.id)}>
                          Revogar
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Audit Tab */}
          <TabsContent value="audit">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Eye className="h-4 w-4 text-primary" />
                  Log de Acessos ({filteredLogs.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {filteredLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nenhum acesso registrado</p>
                ) : (
                  <div className="space-y-1 max-h-[500px] overflow-y-auto">
                    {filteredLogs.map(log => (
                      <div key={log.id} className="flex items-center justify-between py-2 px-3 rounded bg-muted/50 text-sm">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-foreground font-medium">{log.action}</span>
                          <span className="text-muted-foreground">— {patientName(log.patient_id)}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(log.accessed_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                          {log.ip_address && <span className="ml-2 font-mono">{log.ip_address}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Portability Tab */}
          <TabsContent value="portability" className="space-y-4">
            {selectedPatient !== "all" && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Solicitar Portabilidade</CardTitle>
                </CardHeader>
                <CardContent className="flex gap-3">
                  <Button variant="outline" onClick={() => requestExport(selectedPatient, "export")}>
                    <Download className="h-4 w-4 mr-2" />Exportar Dados (JSON)
                  </Button>
                  <Button variant="destructive" onClick={() => requestExport(selectedPatient, "delete")}>
                    <Trash2 className="h-4 w-4 mr-2" />Solicitar Exclusão
                  </Button>
                </CardContent>
              </Card>
            )}

            {filteredExports.length === 0 ? (
              <Card><CardContent className="py-8 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Nenhuma solicitação registrada</p>
              </CardContent></Card>
            ) : (
              <div className="space-y-2">
                {filteredExports.map(e => (
                  <Card key={e.id}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {e.request_type === "export" ? <Download className="h-4 w-4 text-primary" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {e.request_type === "export" ? "Exportação de dados" : "Exclusão de dados"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {patientName(e.patient_id)} • {format(new Date(e.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                      </div>
                      <Badge variant={e.status === "completed" ? "default" : e.status === "pending" ? "secondary" : "destructive"}>
                        {e.status === "completed" ? "Concluído" : e.status === "pending" ? "Pendente" : "Processando"}
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Plus(props: any) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5 12h14" /><path d="M12 5v14" />
    </svg>
  );
}
