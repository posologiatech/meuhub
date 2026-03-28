import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { FileText, Plus, CheckCircle, XCircle, Clock } from "lucide-react";
import { format } from "date-fns";

export default function TISSAuthorization() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [authorizations, setAuthorizations] = useState<any[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ beneficiary_id: "", procedure_code: "", procedure_name: "", provider_name: "", notes: "" });

  useEffect(() => {
    if (isOrgUser && userOrg) { fetchAuth(); fetchBeneficiaries(); }
  }, [isOrgUser, userOrg]);

  const fetchAuth = async () => {
    setLoading(true);
    const { data } = await supabase.from("tiss_authorizations").select("*, beneficiaries(full_name)").eq("org_id", userOrg!.id).order("requested_at", { ascending: false });
    setAuthorizations(data || []);
    setLoading(false);
  };

  const fetchBeneficiaries = async () => {
    const { data } = await supabase.from("beneficiaries").select("id, full_name").eq("org_id", userOrg!.id).eq("status", "active");
    setBeneficiaries(data || []);
  };

  const handleCreate = async () => {
    if (!form.procedure_code || !form.procedure_name) { toast({ title: "Preencha código e nome do procedimento", variant: "destructive" }); return; }
    const { error } = await supabase.from("tiss_authorizations").insert({
      ...form,
      org_id: userOrg!.id,
      beneficiary_id: form.beneficiary_id || null,
    });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Solicitação criada!" });
    setDialogOpen(false);
    setForm({ beneficiary_id: "", procedure_code: "", procedure_name: "", provider_name: "", notes: "" });
    fetchAuth();
  };

  const updateStatus = async (id: string, status: string) => {
    const updates: any = { status };
    if (status === "authorized") updates.authorized_at = new Date().toISOString();
    if (status === "denied") updates.denied_at = new Date().toISOString();
    await supabase.from("tiss_authorizations").update(updates).eq("id", id);
    fetchAuth();
  };

  const filtered = filter === "all" ? authorizations : authorizations.filter(a => a.status === filter);
  const stats = {
    pending: authorizations.filter(a => a.status === "pending").length,
    authorized: authorizations.filter(a => a.status === "authorized").length,
    denied: authorizations.filter(a => a.status === "denied").length,
  };

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" /> Autorização TISS
          </h1>
          <p className="text-sm text-muted-foreground">Fluxo de autorização de procedimentos</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Solicitação</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Solicitar Autorização</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Beneficiário</Label>
                <Select value={form.beneficiary_id} onValueChange={v => setForm(p => ({ ...p, beneficiary_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{beneficiaries.map(b => <SelectItem key={b.id} value={b.id}>{b.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Código TUSS</Label><Input value={form.procedure_code} onChange={e => setForm(p => ({ ...p, procedure_code: e.target.value }))} placeholder="10101012" /></div>
                <div><Label>Procedimento</Label><Input value={form.procedure_name} onChange={e => setForm(p => ({ ...p, procedure_name: e.target.value }))} /></div>
              </div>
              <div><Label>Prestador</Label><Input value={form.provider_name} onChange={e => setForm(p => ({ ...p, provider_name: e.target.value }))} /></div>
              <div><Label>Observações</Label><Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} /></div>
              <Button onClick={handleCreate} className="w-full">Solicitar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="cursor-pointer" onClick={() => setFilter("pending")}><CardContent className="py-4 text-center"><Clock className="h-5 w-5 mx-auto mb-1 text-amber-500" /><p className="text-2xl font-bold text-amber-600">{stats.pending}</p><p className="text-xs text-muted-foreground">Pendentes</p></CardContent></Card>
        <Card className="cursor-pointer" onClick={() => setFilter("authorized")}><CardContent className="py-4 text-center"><CheckCircle className="h-5 w-5 mx-auto mb-1 text-emerald-500" /><p className="text-2xl font-bold text-emerald-600">{stats.authorized}</p><p className="text-xs text-muted-foreground">Autorizadas</p></CardContent></Card>
        <Card className="cursor-pointer" onClick={() => setFilter("denied")}><CardContent className="py-4 text-center"><XCircle className="h-5 w-5 mx-auto mb-1 text-red-500" /><p className="text-2xl font-bold text-red-600">{stats.denied}</p><p className="text-xs text-muted-foreground">Negadas</p></CardContent></Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Beneficiário</TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Procedimento</TableHead>
              <TableHead>Prestador</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(a => (
              <TableRow key={a.id}>
                <TableCell className="font-medium text-xs">{a.beneficiaries?.full_name || "—"}</TableCell>
                <TableCell className="text-xs font-mono">{a.procedure_code}</TableCell>
                <TableCell className="text-xs">{a.procedure_name}</TableCell>
                <TableCell className="text-xs">{a.provider_name || "—"}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={`text-[10px] ${a.status === "authorized" ? "text-emerald-600" : a.status === "denied" ? "text-red-600" : "text-amber-600"}`}>
                    {a.status === "pending" ? "Pendente" : a.status === "authorized" ? "Autorizada" : "Negada"}
                  </Badge>
                </TableCell>
                <TableCell>
                  {a.status === "pending" && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-emerald-600" onClick={() => updateStatus(a.id, "authorized")}>Autorizar</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-red-600" onClick={() => updateStatus(a.id, "denied")}>Negar</Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhuma solicitação.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
