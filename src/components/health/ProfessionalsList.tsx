import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import GroupedAccordion from "./GroupedAccordion";
import ExamFilters, { FilterConfig } from "./ExamFilters";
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
  const { limits, plan } = useSubscription();
  const [list, setList] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Professional>(empty);
  const [saving, setSaving] = useState(false);

  // Filters
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ specialty: "all", clinic: "all" });
  const [filterSearch, setFilterSearch] = useState("");

  const fetchData = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("health_professionals")
      .select("*")
      .eq("user_id", user.id)
      .order("full_name");
    setList((data as Professional[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [user]);

  const openNew = () => { setEditing(empty); setDialogOpen(true); };
  const openEdit = (p: Professional) => { setEditing(p); setDialogOpen(true); };

  const handleSave = async () => {
    if (!user) return;
    const trimmedName = editing.full_name.trim();
    if (!trimmedName) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }

    // Plan limit check for new professionals
    if (!editing.id && list.length >= limits.maxProfessionals) {
      toast({
        title: "Limite do plano atingido",
        description: limits.maxProfessionals === 0
          ? "O plano Pessoal não permite cadastro de profissionais. Faça upgrade para o plano Clínica."
          : `Seu plano permite até ${limits.maxProfessionals} profissional(is). Faça upgrade para adicionar mais.`,
        variant: "destructive",
      });
      return;
    }

    // Check for duplicate name
    const duplicate = list.find(
      (p) => p.id !== editing.id && p.full_name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      toast({ title: "Profissional já cadastrado", description: `"${trimmedName}" já existe na lista.`, variant: "destructive" });
      return;
    }

    setSaving(true);
    const payload = {
      user_id: user.id,
      full_name: trimmedName,
      specialty: editing.specialty.trim(),
      crm_number: editing.crm_number.trim(),
      phone: editing.phone.trim(),
      email: editing.email.trim(),
      clinic_name: editing.clinic_name.trim(),
      clinic_address: editing.clinic_address.trim(),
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
      fetchData();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("health_professionals").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao excluir", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Profissional removido" });
      fetchData();
    }
  };

  const set = (field: keyof Professional, value: string) =>
    setEditing((e) => ({ ...e, [field]: value }));

  // Filter options (sorted alphabetically)
  const availableSpecialties = [...new Set(list.map(p => p.specialty).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const availableClinics = [...new Set(list.map(p => p.clinic_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const profFilterConfigs: FilterConfig[] = [
    { key: "specialty", label: "Especialidade", allLabel: "Todas especialidades", options: availableSpecialties.map(s => ({ value: s, label: s })) },
    { key: "clinic", label: "Clínica/Hospital", allLabel: "Todas clínicas", options: availableClinics.map(c => ({ value: c, label: c })) },
  ];

  const filteredList = list.filter(p => {
    if (filterValues.specialty !== "all" && p.specialty !== filterValues.specialty) return false;
    if (filterValues.clinic !== "all" && p.clinic_name !== filterValues.clinic) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      return p.full_name.toLowerCase().includes(s) || p.specialty?.toLowerCase().includes(s) || p.clinic_name?.toLowerCase().includes(s) || p.crm_number?.toLowerCase().includes(s);
    }
    return true;
  });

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

      {/* Filters */}
      {list.length > 0 && (
        <ExamFilters
          filters={profFilterConfigs}
          values={filterValues}
          onValueChange={(k, v) => setFilterValues(prev => ({ ...prev, [k]: v }))}
          searchValue={filterSearch}
          onSearchChange={setFilterSearch}
          totalCount={list.length}
          filteredCount={filteredList.length}
          itemLabel="profissional"
        />
      )}

      {list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Stethoscope className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Nenhum profissional cadastrado</p>
            <p className="text-sm">Clique em "Novo Profissional" para começar</p>
          </CardContent>
        </Card>
      ) : filteredList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Stethoscope className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Nenhum profissional encontrado com os filtros atuais</p>
            <Button variant="link" size="sm" onClick={() => { setFilterValues({ specialty: "all", clinic: "all" }); setFilterSearch(""); }} className="mt-2">Limpar filtros</Button>
          </CardContent>
        </Card>
      ) : (
        <GroupedAccordion
          items={filteredList}
          groupBy={(p) => p.specialty || "Sem especialidade"}
          groupLabel={(key, items) => `${key} (${items.length})`}
          renderItem={(p) => (
            <div className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-foreground truncate">{p.full_name}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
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
            </div>
          )}
        />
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
