import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { Building, Plus, MapPin, Phone, Bed } from "lucide-react";

export default function MultiUnit() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newUnit, setNewUnit] = useState({ name: "", address: "", phone: "", unit_type: "hospital", total_beds: 0 });

  useEffect(() => {
    if (isOrgUser && userOrg) fetchUnits();
  }, [isOrgUser, userOrg]);

  const fetchUnits = async () => {
    setLoading(true);
    const { data } = await supabase.from("hospital_units").select("*").eq("org_id", userOrg!.id).order("name");
    setUnits(data || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newUnit.name) { toast({ title: "Informe o nome da unidade", variant: "destructive" }); return; }
    const { error } = await supabase.from("hospital_units").insert({ ...newUnit, org_id: userOrg!.id });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Unidade criada!" });
    setDialogOpen(false);
    setNewUnit({ name: "", address: "", phone: "", unit_type: "hospital", total_beds: 0 });
    fetchUnits();
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    await supabase.from("hospital_units").update({ is_active: !isActive }).eq("id", id);
    fetchUnits();
  };

  if (!isOrgUser) {
    return <Card><CardContent className="py-12 text-center text-muted-foreground">Disponível apenas para organizações Enterprise.</CardContent></Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Building className="h-6 w-6 text-primary" /> Multi-unidade
          </h1>
          <p className="text-sm text-muted-foreground">Gerencie múltiplas unidades/filiais</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Unidade</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Criar Unidade</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nome</Label><Input value={newUnit.name} onChange={e => setNewUnit(p => ({ ...p, name: e.target.value }))} placeholder="Hospital Central" /></div>
              <div><Label>Endereço</Label><Input value={newUnit.address} onChange={e => setNewUnit(p => ({ ...p, address: e.target.value }))} /></div>
              <div><Label>Telefone</Label><Input value={newUnit.phone} onChange={e => setNewUnit(p => ({ ...p, phone: e.target.value }))} /></div>
              <div>
                <Label>Tipo</Label>
                <Select value={newUnit.unit_type} onValueChange={v => setNewUnit(p => ({ ...p, unit_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hospital">Hospital</SelectItem>
                    <SelectItem value="clinic">Clínica</SelectItem>
                    <SelectItem value="lab">Laboratório</SelectItem>
                    <SelectItem value="upa">UPA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Leitos planejados</Label><Input type="number" value={newUnit.total_beds} onChange={e => setNewUnit(p => ({ ...p, total_beds: parseInt(e.target.value) || 0 }))} /></div>
              <Button onClick={handleCreate} className="w-full">Criar Unidade</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {units.length === 0 && !loading ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhuma unidade cadastrada. Crie a primeira unidade.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {units.map(unit => (
            <Card key={unit.id} className={!unit.is_active ? "opacity-50" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building className="h-5 w-5 text-primary" />
                    <CardTitle className="text-base">{unit.name}</CardTitle>
                  </div>
                  <Switch checked={unit.is_active} onCheckedChange={() => toggleActive(unit.id, unit.is_active)} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant="outline" className="text-xs">{unit.unit_type}</Badge>
                {unit.address && <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{unit.address}</p>}
                {unit.phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{unit.phone}</p>}
                <p className="text-xs text-muted-foreground flex items-center gap-1"><Bed className="h-3 w-3" />{unit.total_beds} leitos planejados</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
