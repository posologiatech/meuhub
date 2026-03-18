import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import GroupedAccordion from "./GroupedAccordion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Loader2, Stethoscope, Phone, Mail, MapPin } from "lucide-react";

interface Professional {
  id: string;
  full_name: string;
  specialty: string;
  crm_number: string;
  phone: string;
  email: string;
  clinic_name: string;
  clinic_address: string;
}

const empty: Professional = {
  id: "",
  full_name: "",
  specialty: "",
  crm_number: "",
  phone: "",
  email: "",
  clinic_name: "",
  clinic_address: "",
};

export default function ProfessionalsList() {
  const { user } = useAuth();
  const [list, setList] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Professional>(empty);
  const [saving, setSaving] = useState(false);

  const fetch = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("health_professionals")
      .select("*")
      .eq("user_id", user.id)
      .order("full_name");
    setList((data as Professional[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetch(); }, [user]);

  const openNew = () => { setEditing(empty); setDialogOpen(true); };
  const openEdit = (p: Professional) => { setEditing(p); setDialogOpen(true); };

  const handleSave = async () => {
    if (!user) return;
    if (!editing.full_name.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      user_id: user.id,
      full_name: editing.full_name,
      specialty: editing.specialty,
      crm_number: editing.crm_number,
      phone: editing.phone,
      email: editing.email,
      clinic_name: editing.clinic_name,
      clinic_address: editing.clinic_address,
    };

    let error;
    if (editing.id) {
      ({ error } = await supabase.from("health_professionals").update(payload).eq("id", editing.id));
    } else {
      ({ error } = await supabase.from("health_professionals").insert(payload));
    }

    setSaving(false);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: editing.id ? "Atualizado!" : "Profissional cadastrado!" });
      setDialogOpen(false);
      fetch();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("health_professionals").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Profissional removido" });
      fetch();
    }
  };

  const set = (field: keyof Professional, value: string) =>
    setEditing((e) => ({ ...e, [field]: value }));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Profissionais de Saúde</h1>
          <p className="text-muted-foreground text-sm">Médicos e especialistas que acompanham sua saúde</p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Profissional
        </Button>
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Stethoscope className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Nenhum profissional cadastrado</p>
            <p className="text-sm">Clique em "Novo Profissional" para começar</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {list.map((p) => (
            <Card key={p.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground truncate">{p.full_name}</h3>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
                    {p.specialty && (
                      <span className="flex items-center gap-1">
                        <Stethoscope className="h-3 w-3" /> {p.specialty}
                      </span>
                    )}
                    {p.crm_number && <span>CRM: {p.crm_number}</span>}
                    {p.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {p.phone}
                      </span>
                    )}
                    {p.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {p.email}
                      </span>
                    )}
                    {p.clinic_name && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {p.clinic_name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 ml-3 shrink-0">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing.id ? "Editar Profissional" : "Novo Profissional"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Nome Completo *</Label>
              <Input value={editing.full_name} onChange={(e) => set("full_name", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Especialidade</Label>
                <Input value={editing.specialty} onChange={(e) => set("specialty", e.target.value)} placeholder="Cardiologia" />
              </div>
              <div>
                <Label>CRM</Label>
                <Input value={editing.crm_number} onChange={(e) => set("crm_number", e.target.value)} placeholder="12345-UF" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Telefone</Label>
                <Input value={editing.phone} onChange={(e) => set("phone", e.target.value)} />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={editing.email} onChange={(e) => set("email", e.target.value)} type="email" />
              </div>
            </div>
            <div>
              <Label>Clínica / Hospital</Label>
              <Input value={editing.clinic_name} onChange={(e) => set("clinic_name", e.target.value)} />
            </div>
            <div>
              <Label>Endereço</Label>
              <Input value={editing.clinic_address} onChange={(e) => set("clinic_address", e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
