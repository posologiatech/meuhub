import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { Globe, Plus, Search, MapPin } from "lucide-react";

export default function ProviderNetwork() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [providers, setProviders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ provider_name: "", provider_type: "clinic", specialty: "", city: "", state: "", phone: "" });

  useEffect(() => {
    if (isOrgUser && userOrg) fetchProviders();
  }, [isOrgUser, userOrg]);

  const fetchProviders = async () => {
    setLoading(true);
    const { data } = await supabase.from("provider_network").select("*").eq("org_id", userOrg!.id).order("provider_name");
    setProviders(data || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!form.provider_name) { toast({ title: "Informe o nome", variant: "destructive" }); return; }
    const { error } = await supabase.from("provider_network").insert({ ...form, org_id: userOrg!.id });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Prestador cadastrado!" });
    setDialogOpen(false);
    setForm({ provider_name: "", provider_type: "clinic", specialty: "", city: "", state: "", phone: "" });
    fetchProviders();
  };

  const filtered = providers.filter(p => {
    const matchSearch = p.provider_name.toLowerCase().includes(search.toLowerCase()) || p.specialty?.toLowerCase().includes(search.toLowerCase()) || p.city?.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === "all" || p.provider_type === typeFilter;
    return matchSearch && matchType;
  });

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  const typeLabel: Record<string, string> = { clinic: "Clínica", hospital: "Hospital", lab: "Laboratório", professional: "Profissional" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Globe className="h-6 w-6 text-primary" /> Rede Credenciada
          </h1>
          <p className="text-sm text-muted-foreground">Gestão de prestadores e contratos</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Prestador</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Cadastrar Prestador</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nome</Label><Input value={form.provider_name} onChange={e => setForm(p => ({ ...p, provider_name: e.target.value }))} /></div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.provider_type} onValueChange={v => setForm(p => ({ ...p, provider_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clinic">Clínica</SelectItem>
                    <SelectItem value="hospital">Hospital</SelectItem>
                    <SelectItem value="lab">Laboratório</SelectItem>
                    <SelectItem value="professional">Profissional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Especialidade</Label><Input value={form.specialty} onChange={e => setForm(p => ({ ...p, specialty: e.target.value }))} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Cidade</Label><Input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} /></div>
                <div><Label>Estado</Label><Input value={form.state} onChange={e => setForm(p => ({ ...p, state: e.target.value }))} maxLength={2} placeholder="SP" /></div>
              </div>
              <div><Label>Telefone</Label><Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} /></div>
              <Button onClick={handleCreate} className="w-full">Cadastrar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome, especialidade ou cidade..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="clinic">Clínica</SelectItem>
            <SelectItem value="hospital">Hospital</SelectItem>
            <SelectItem value="lab">Laboratório</SelectItem>
            <SelectItem value="professional">Profissional</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Prestador</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Especialidade</TableHead>
              <TableHead>Localização</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-medium text-xs">{p.provider_name}</TableCell>
                <TableCell><Badge variant="outline" className="text-[10px]">{typeLabel[p.provider_type] || p.provider_type}</Badge></TableCell>
                <TableCell className="text-xs">{p.specialty || "—"}</TableCell>
                <TableCell className="text-xs">{[p.city, p.state].filter(Boolean).join(", ") || "—"}</TableCell>
                <TableCell className="text-xs">{p.phone || "—"}</TableCell>
                <TableCell>
                  <Badge variant={p.is_active ? "default" : "outline"} className="text-[10px]">
                    {p.is_active ? "Ativo" : "Inativo"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum prestador encontrado.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
