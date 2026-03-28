import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { usePatient } from "@/contexts/PatientContext";
import { toast } from "@/hooks/use-toast";
import { Bed, Plus, Building } from "lucide-react";

export default function BedManagement() {
  const isOrgUser = false;
  const userOrg: any = null;
  const [units, setUnits] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newBed, setNewBed] = useState({ bed_number: "", ward: "", bed_type: "standard" });

  useEffect(() => {
    if (isOrgUser && userOrg) fetchUnits();
  }, [isOrgUser, userOrg]);

  useEffect(() => {
    if (selectedUnit) fetchBeds();
  }, [selectedUnit]);

  const fetchUnits = async () => {
    const { data } = await supabase.from("hospital_units").select("*").eq("org_id", userOrg!.id).eq("is_active", true);
    setUnits(data || []);
    if (data && data.length > 0 && !selectedUnit) setSelectedUnit(data[0].id);
    setLoading(false);
  };

  const fetchBeds = async () => {
    const { data } = await supabase.from("beds").select("*, patients(full_name)").eq("unit_id", selectedUnit).order("ward").order("bed_number");
    setBeds(data || []);
  };

  const handleAddBed = async () => {
    if (!newBed.bed_number) { toast({ title: "Informe o número do leito", variant: "destructive" }); return; }
    const { error } = await supabase.from("beds").insert({ ...newBed, unit_id: selectedUnit });
    if (error) { toast({ title: "Erro", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Leito adicionado!" });
    setDialogOpen(false);
    setNewBed({ bed_number: "", ward: "", bed_type: "standard" });
    fetchBeds();
  };

  const updateBedStatus = async (bedId: string, status: string) => {
    await supabase.from("beds").update({ status, patient_id: status === "available" ? null : undefined }).eq("id", bedId);
    fetchBeds();
  };

  const statusColor: Record<string, string> = {
    available: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
    occupied: "bg-red-500/10 text-red-600 border-red-200",
    maintenance: "bg-amber-500/10 text-amber-600 border-amber-200",
    reserved: "bg-blue-500/10 text-blue-600 border-blue-200",
  };

  const statusLabel: Record<string, string> = {
    available: "Disponível",
    occupied: "Ocupado",
    maintenance: "Manutenção",
    reserved: "Reservado",
  };

  if (!isOrgUser) {
    return (
      <Card><CardContent className="py-12 text-center text-muted-foreground">
        Este recurso está disponível apenas para organizações com plano Enterprise.
      </CardContent></Card>
    );
  }

  const stats = {
    total: beds.length,
    available: beds.filter(b => b.status === "available").length,
    occupied: beds.filter(b => b.status === "occupied").length,
    maintenance: beds.filter(b => b.status === "maintenance").length,
  };

  const occupancyRate = stats.total > 0 ? Math.round((stats.occupied / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bed className="h-6 w-6 text-primary" /> Gestão de Leitos
          </h1>
          <p className="text-sm text-muted-foreground">Controle de ocupação e internações</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedUnit} onValueChange={setSelectedUnit}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Unidade" /></SelectTrigger>
            <SelectContent>
              {units.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Leito</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Adicionar Leito</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Número</Label><Input value={newBed.bed_number} onChange={e => setNewBed(p => ({ ...p, bed_number: e.target.value }))} /></div>
                <div><Label>Ala/Setor</Label><Input value={newBed.ward} onChange={e => setNewBed(p => ({ ...p, ward: e.target.value }))} /></div>
                <div>
                  <Label>Tipo</Label>
                  <Select value={newBed.bed_type} onValueChange={v => setNewBed(p => ({ ...p, bed_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">Padrão</SelectItem>
                      <SelectItem value="icu">UTI</SelectItem>
                      <SelectItem value="semi_icu">Semi-UTI</SelectItem>
                      <SelectItem value="isolation">Isolamento</SelectItem>
                      <SelectItem value="pediatric">Pediátrico</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleAddBed} className="w-full">Adicionar</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-emerald-600">{stats.available}</p><p className="text-xs text-muted-foreground">Disponíveis</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-red-600">{stats.occupied}</p><p className="text-xs text-muted-foreground">Ocupados</p></CardContent></Card>
        <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-primary">{occupancyRate}%</p><p className="text-xs text-muted-foreground">Ocupação</p></CardContent></Card>
      </div>

      {/* Beds grid */}
      {beds.length === 0 && !loading ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          {units.length === 0 ? "Crie uma unidade hospitalar primeiro em Multi-unidade." : "Nenhum leito cadastrado nesta unidade."}
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {beds.map(bed => (
            <Card key={bed.id} className={`border ${statusColor[bed.status] || ""} cursor-pointer hover:shadow-md transition-shadow`}>
              <CardContent className="p-3 text-center">
                <Bed className="h-5 w-5 mx-auto mb-1 opacity-60" />
                <p className="font-bold text-sm">{bed.bed_number}</p>
                <p className="text-[10px] text-muted-foreground">{bed.ward || "—"}</p>
                <Badge variant="outline" className={`mt-1 text-[10px] ${statusColor[bed.status]}`}>
                  {statusLabel[bed.status] || bed.status}
                </Badge>
                {bed.patients?.full_name && <p className="text-[10px] mt-1 font-medium truncate">{bed.patients.full_name}</p>}
                <div className="flex gap-1 mt-2 justify-center flex-wrap">
                  {bed.status === "available" && <button className="text-[9px] underline text-primary" onClick={() => updateBedStatus(bed.id, "occupied")}>Internar</button>}
                  {bed.status === "occupied" && <button className="text-[9px] underline text-primary" onClick={() => updateBedStatus(bed.id, "available")}>Alta</button>}
                  {bed.status !== "maintenance" && <button className="text-[9px] underline text-amber-600" onClick={() => updateBedStatus(bed.id, "maintenance")}>Manutenção</button>}
                  {bed.status === "maintenance" && <button className="text-[9px] underline text-emerald-600" onClick={() => updateBedStatus(bed.id, "available")}>Liberar</button>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
