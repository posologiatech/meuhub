import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, Plus, CalendarDays, Trash2 } from "lucide-react";

interface WaitingItem {
  id: string;
  patient_id: string;
  preferred_dates: string;
  notes: string;
  status: string;
  created_at: string;
  patients?: { full_name: string } | null;
}

export default function WaitingList() {
  const { user } = useAuth();
  const { patients } = usePatient();
  const [items, setItems] = useState<WaitingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newItem, setNewItem] = useState({ patient_id: "", preferred_dates: "", notes: "" });

  useEffect(() => {
    if (user) fetchItems();
  }, [user]);

  const fetchItems = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("waiting_list")
      .select("*, patients(full_name)")
      .eq("user_id", user!.id)
      .eq("status", "waiting")
      .order("created_at");
    setItems((data as any[]) || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newItem.patient_id) return;
    const { error } = await supabase.from("waiting_list").insert({
      patient_id: newItem.patient_id,
      user_id: user!.id,
      preferred_dates: newItem.preferred_dates,
      notes: newItem.notes,
    });
    if (error) {
      toast({ title: "Erro ao adicionar", variant: "destructive" });
    } else {
      toast({ title: "Paciente adicionado à lista!" });
      setDialogOpen(false);
      setNewItem({ patient_id: "", preferred_dates: "", notes: "" });
      fetchItems();
    }
  };

  const handleRemove = async (id: string) => {
    await supabase.from("waiting_list").update({ status: "cancelled" }).eq("id", id);
    fetchItems();
  };

  const statusLabel: Record<string, string> = { waiting: "Aguardando", scheduled: "Agendado", cancelled: "Cancelado" };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" /> Lista de Espera
          </h1>
          <p className="text-sm text-muted-foreground">Pacientes aguardando horário vago</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Adicionar à Lista de Espera</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Paciente</Label>
                <Select value={newItem.patient_id} onValueChange={v => setNewItem(p => ({ ...p, patient_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {patients.map(p => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Preferência de horário</Label>
                <Input placeholder="Ex: manhãs de segunda e quarta" value={newItem.preferred_dates} onChange={e => setNewItem(p => ({ ...p, preferred_dates: e.target.value }))} />
              </div>
              <div>
                <Label>Observações</Label>
                <Textarea value={newItem.notes} onChange={e => setNewItem(p => ({ ...p, notes: e.target.value }))} />
              </div>
              <Button onClick={handleCreate} className="w-full">Adicionar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" /></div>
      ) : items.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Lista de espera vazia.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {items.map(item => (
            <Card key={item.id}>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{(item as any).patients?.full_name || "Paciente"}</p>
                  <p className="text-xs text-muted-foreground">
                    Desde {format(new Date(item.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    {item.preferred_dates && ` — ${item.preferred_dates}`}
                  </p>
                  {item.notes && <p className="text-xs text-muted-foreground mt-1">{item.notes}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{statusLabel[item.status]}</Badge>
                  <Button variant="ghost" size="icon" onClick={() => handleRemove(item.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
