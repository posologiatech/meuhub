import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { Shield, Plus, DollarSign, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function AuditPanel() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ billed_amount: "", approved_amount: "", glosa_amount: "", auditor_notes: "" });

  useEffect(() => {
    if (isOrgUser && userOrg) fetchRecords();
  }, [isOrgUser, userOrg]);

  const fetchRecords = async () => {
    setLoading(true);
    const { data } = await supabase.from("audit_records").select("*, tiss_authorizations(procedure_name, beneficiaries(full_name))").eq("org_id", userOrg!.id).order("created_at", { ascending: false });
    setRecords(data || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    const { error } = await supabase.from("audit_records").insert({
      org_id: userOrg!.id,
      billed_amount: parseFloat(form.billed_amount) || 0,
      approved_amount: parseFloat(form.approved_amount) || 0,
      glosa_amount: parseFloat(form.glosa_amount) || 0,
      auditor_notes: form.auditor_notes,
    });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Registro de auditoria criado!" });
    setDialogOpen(false);
    setForm({ billed_amount: "", approved_amount: "", glosa_amount: "", auditor_notes: "" });
    fetchRecords();
  };

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  const totalBilled = records.reduce((s, r) => s + (parseFloat(r.billed_amount) || 0), 0);
  const totalApproved = records.reduce((s, r) => s + (parseFloat(r.approved_amount) || 0), 0);
  const totalGlosa = records.reduce((s, r) => s + (parseFloat(r.glosa_amount) || 0), 0);
  const glosaRate = totalBilled > 0 ? ((totalGlosa / totalBilled) * 100).toFixed(1) : "0";

  const chartData = [
    { name: "Cobrado", value: totalBilled },
    { name: "Aprovado", value: totalApproved },
    { name: "Glosa", value: totalGlosa },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" /> Auditoria de Contas
          </h1>
          <p className="text-sm text-muted-foreground">Revisão de cobranças, glosas e recursos</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Registro</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Registrar Auditoria</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Valor Cobrado (R$)</Label><Input type="number" value={form.billed_amount} onChange={e => setForm(p => ({ ...p, billed_amount: e.target.value }))} /></div>
              <div><Label>Valor Aprovado (R$)</Label><Input type="number" value={form.approved_amount} onChange={e => setForm(p => ({ ...p, approved_amount: e.target.value }))} /></div>
              <div><Label>Glosa (R$)</Label><Input type="number" value={form.glosa_amount} onChange={e => setForm(p => ({ ...p, glosa_amount: e.target.value }))} /></div>
              <div><Label>Notas do Auditor</Label><Textarea value={form.auditor_notes} onChange={e => setForm(p => ({ ...p, auditor_notes: e.target.value }))} /></div>
              <Button onClick={handleCreate} className="w-full">Registrar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="py-4 text-center"><DollarSign className="h-5 w-5 mx-auto mb-1 text-primary" /><p className="text-xl font-bold">R$ {totalBilled.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">Total Cobrado</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><DollarSign className="h-5 w-5 mx-auto mb-1 text-emerald-500" /><p className="text-xl font-bold text-emerald-600">R$ {totalApproved.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">Aprovado</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><AlertTriangle className="h-5 w-5 mx-auto mb-1 text-red-500" /><p className="text-xl font-bold text-red-600">R$ {totalGlosa.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">Glosa</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><Shield className="h-5 w-5 mx-auto mb-1 text-amber-500" /><p className="text-xl font-bold text-amber-600">{glosaRate}%</p><p className="text-xs text-muted-foreground">Taxa de Glosa</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm">Resumo Financeiro</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => `R$ ${v.toLocaleString("pt-BR")}`} />
              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Cobrado</TableHead>
              <TableHead>Aprovado</TableHead>
              <TableHead>Glosa</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Notas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map(r => (
              <TableRow key={r.id}>
                <TableCell className="text-xs">{new Date(r.created_at).toLocaleDateString("pt-BR")}</TableCell>
                <TableCell className="text-xs">R$ {parseFloat(r.billed_amount || 0).toLocaleString("pt-BR")}</TableCell>
                <TableCell className="text-xs text-emerald-600">R$ {parseFloat(r.approved_amount || 0).toLocaleString("pt-BR")}</TableCell>
                <TableCell className="text-xs text-red-600">R$ {parseFloat(r.glosa_amount || 0).toLocaleString("pt-BR")}</TableCell>
                <TableCell><Badge variant="outline" className="text-[10px]">{r.status === "pending" ? "Pendente" : "Revisado"}</Badge></TableCell>
                <TableCell className="text-xs max-w-[200px] truncate">{r.auditor_notes || "—"}</TableCell>
              </TableRow>
            ))}
            {records.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum registro de auditoria.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
