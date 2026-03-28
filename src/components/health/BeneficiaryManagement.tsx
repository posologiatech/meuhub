import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { Users, Plus, Search } from "lucide-react";
import { format } from "date-fns";

export default function BeneficiaryManagement() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", cpf: "", birth_date: "", plan_name: "", card_number: "" });

  useEffect(() => {
    if (isOrgUser && userOrg) fetchBeneficiaries();
  }, [isOrgUser, userOrg]);

  const fetchBeneficiaries = async () => {
    setLoading(true);
    const { data } = await supabase.from("beneficiaries").select("*").eq("org_id", userOrg!.id).order("full_name");
    setBeneficiaries(data || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!form.full_name) { toast({ title: "Informe o nome", variant: "destructive" }); return; }
    const { error } = await supabase.from("beneficiaries").insert({ ...form, org_id: userOrg!.id });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Beneficiário cadastrado!" });
    setDialogOpen(false);
    setForm({ full_name: "", cpf: "", birth_date: "", plan_name: "", card_number: "" });
    fetchBeneficiaries();
  };

  const filtered = beneficiaries.filter(b =>
    b.full_name.toLowerCase().includes(search.toLowerCase()) ||
    b.cpf?.includes(search) ||
    b.card_number?.includes(search)
  );

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  const stats = {
    total: beneficiaries.length,
    active: beneficiaries.filter(b => b.status === "active").length,
    inactive: beneficiaries.filter(b => b.status !== "active").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Gestão de Beneficiários
          </h1>
          <p className="text-sm text-muted-foreground">Carteira de vidas da operadora</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Beneficiário</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Cadastrar Beneficiário</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nome completo</Label><Input value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} /></div>
              <div><Label>CPF</Label><Input value={form.cpf} onChange={e => setForm(p => ({ ...p, cpf: e.target.value }))} placeholder="000.000.000-00" /></div>
              <div><Label>Data de nascimento</Label><Input type="date" value={form.birth_date} onChange={e => setForm(p => ({ ...p, birth_date: e.target.value }))} /></div>
              <div><Label>Plano</Label><Input value={form.plan_name} onChange={e => setForm(p => ({ ...p, plan_name: e.target.value }))} placeholder="Ex: Ouro, Prata" /></div>
              <div><Label>Nº Carteira</Label><Input value={form.card_number} onChange={e => setForm(p => ({ ...p, card_number: e.target.value }))} /></div>
              <Button onClick={handleCreate} className="w-full">Cadastrar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-emerald-600">{stats.active}</p><p className="text-xs text-muted-foreground">Ativos</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-muted-foreground">{stats.inactive}</p><p className="text-xs text-muted-foreground">Inativos</p></CardContent></Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar por nome, CPF ou carteira..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>CPF</TableHead>
              <TableHead>Plano</TableHead>
              <TableHead>Carteira</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(b => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.full_name}</TableCell>
                <TableCell className="text-xs">{b.cpf || "—"}</TableCell>
                <TableCell className="text-xs">{b.plan_name || "—"}</TableCell>
                <TableCell className="text-xs">{b.card_number || "—"}</TableCell>
                <TableCell>
                  <Badge variant={b.status === "active" ? "default" : "outline"} className="text-[10px]">
                    {b.status === "active" ? "Ativo" : "Inativo"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhum beneficiário encontrado.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
