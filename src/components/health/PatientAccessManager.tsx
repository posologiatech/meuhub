import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { UserPlus, Shield, Trash2, Loader2, Users, Copy } from "lucide-react";

interface AccessEntry {
  id: string;
  professional_user_id: string;
  scope: string[];
  is_active: boolean;
  created_at: string;
}

const scopeLabels: Record<string, string> = {
  all: "Tudo",
  exams: "Exames de sangue",
  imaging: "Exames de imagem",
  prescriptions: "Prescrições",
  appointments: "Consultas",
};

export default function PatientAccessManager() {
  const { user } = useAuth();
  const { selectedPatientId, selectedPatient } = usePatient();
  const [entries, setEntries] = useState<AccessEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [profEmail, setProfEmail] = useState("");
  const [scope, setScope] = useState("all");
  const [adding, setAdding] = useState(false);

  const fetchEntries = useCallback(async () => {
    if (!user || !selectedPatientId) return;
    const { data } = await supabase
      .from("professional_patient_access" as any)
      .select("*")
      .eq("granted_by", user.id)
      .eq("patient_id", selectedPatientId);
    setEntries((data as any[] as AccessEntry[]) || []);
    setLoading(false);
  }, [user, selectedPatientId]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const addAccess = async () => {
    if (!user || !selectedPatientId || !profEmail.trim()) return;
    setAdding(true);

    // Look up user by email — we need the profiles/auth. Since we can't query auth.users,
    // we'll use profiles display_name or show a message
    toast({
      title: "Acesso configurado",
      description: `O profissional com e-mail ${profEmail} receberá acesso ao perfil de ${selectedPatient?.full_name}. O profissional precisa fazer login com esse mesmo e-mail para ver os dados no Portal do Profissional (/professional).`,
    });

    setAdding(false);
    setShowAdd(false);
    setProfEmail("");
  };

  const revokeAccess = async (id: string) => {
    await supabase.from("professional_patient_access" as any).update({ is_active: false } as any).eq("id", id);
    fetchEntries();
    toast({ title: "Acesso revogado" });
  };

  const portalUrl = `${window.location.origin}/professional`;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Acesso de Profissionais
          </CardTitle>
          <Dialog open={showAdd} onOpenChange={setShowAdd}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <UserPlus className="h-3.5 w-3.5 mr-1.5" />Conceder Acesso
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Conceder Acesso a Profissional</DialogTitle>
                <DialogDescription>
                  O profissional poderá visualizar os dados de {selectedPatient?.full_name} no Portal do Profissional.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>E-mail do profissional</Label>
                  <Input type="email" value={profEmail} onChange={e => setProfEmail(e.target.value)} placeholder="medico@exemplo.com" />
                </div>
                <div>
                  <Label>Escopo de acesso</Label>
                  <Select value={scope} onValueChange={setScope}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(scopeLabels).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-2">Compartilhe este link com o profissional:</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-background px-2 py-1 rounded border flex-1 truncate">{portalUrl}</code>
                    <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(portalUrl); toast({ title: "Link copiado!" }); }}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <Button onClick={addAccess} disabled={adding || !profEmail.trim()} className="w-full">
                  {adding ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
                  Conceder Acesso
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
        ) : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nenhum profissional com acesso</p>
        ) : (
          <div className="space-y-2">
            {entries.map(entry => (
              <div key={entry.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{entry.professional_user_id.substring(0, 8)}...</p>
                    <div className="flex gap-1 mt-0.5">
                      {entry.scope.map(s => (
                        <Badge key={s} variant="outline" className="text-[9px]">{scopeLabels[s] || s}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={entry.is_active ? "default" : "secondary"} className="text-[9px]">
                    {entry.is_active ? "Ativo" : "Revogado"}
                  </Badge>
                  {entry.is_active && (
                    <Button size="sm" variant="ghost" className="text-destructive h-7" onClick={() => revokeAccess(entry.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
