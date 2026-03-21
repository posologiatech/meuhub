import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import ExamFilters, { FilterConfig } from "./ExamFilters";
import { toast } from "@/hooks/use-toast";
import { Save, Loader2, Plus, Camera, UserPlus, Users, Trash2 } from "lucide-react";

interface PatientData {
  id?: string;
  full_name: string;
  birth_date: string;
  gender: string;
  blood_type: string;
  allergies: string;
  chronic_conditions: string;
  emergency_contact: string;
  notes: string;
  avatar_url: string;
}

const emptyPatient: PatientData = {
  full_name: "",
  birth_date: "",
  gender: "",
  blood_type: "",
  allergies: "",
  chronic_conditions: "",
  emergency_contact: "",
  notes: "",
  avatar_url: "",
};

export default function PatientForm() {
  const { user } = useAuth();
  const { refreshPatients } = usePatient();
  const { limits, plan } = useSubscription();
  const [patients, setPatients] = useState<PatientData[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [newPatientDialogOpen, setNewPatientDialogOpen] = useState(false);
  const [newPatientName, setNewPatientName] = useState("");

  // Filters
  const [filterValues, setFilterValues] = useState<Record<string, string>>({ gender: "all", blood_type: "all" });
  const [filterSearch, setFilterSearch] = useState("");

  const data = patients[selectedIndex] || emptyPatient;

  const fetchPatients = useCallback(async () => {
    if (!user) return;
    const { data: rows } = await supabase
      .from("patients")
      .select("*")
      .eq("user_id", user.id)
      .order("full_name");

    if (rows && rows.length > 0) {
      setPatients(rows.map((p: any) => ({
        id: p.id,
        full_name: p.full_name,
        birth_date: p.birth_date ?? "",
        gender: p.gender ?? "",
        blood_type: p.blood_type ?? "",
        allergies: p.allergies ?? "",
        chronic_conditions: p.chronic_conditions ?? "",
        emergency_contact: p.emergency_contact ?? "",
        notes: p.notes ?? "",
        avatar_url: p.avatar_url ?? "",
      })));
    } else {
      setPatients([]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  const setField = (field: keyof PatientData, value: string) => {
    setPatients(prev => prev.map((p, i) => i === selectedIndex ? { ...p, [field]: value } : p));
  };

  const handleSave = async () => {
    if (!user) return;
    const trimmedName = data.full_name.trim();
    if (!trimmedName) {
      toast({ title: "Nome completo é obrigatório", variant: "destructive" });
      return;
    }

    // Check for duplicate name
    const duplicate = patients.find(
      (p, i) => i !== selectedIndex && p.full_name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      toast({ title: "Paciente já cadastrado", description: `"${trimmedName}" já existe na lista.`, variant: "destructive" });
      return;
    }

    setSaving(true);

    const payload = {
      user_id: user.id,
      full_name: trimmedName,
      birth_date: data.birth_date || null,
      gender: data.gender || null,
      blood_type: data.blood_type || null,
      allergies: data.allergies,
      chronic_conditions: data.chronic_conditions,
      emergency_contact: data.emergency_contact,
      notes: data.notes,
      avatar_url: data.avatar_url || null,
    };

    let error;
    if (data.id) {
      ({ error } = await supabase.from("patients").update(payload).eq("id", data.id));
    } else {
      const res = await supabase.from("patients").insert(payload).select().single();
      error = res.error;
      if (res.data) {
        setPatients(prev => prev.map((p, i) => i === selectedIndex ? { ...p, id: res.data.id } : p));
      }
    }

    setSaving(false);
    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Dados salvos com sucesso!" });
      refreshPatients();
    }
  };

  const handleAddPatient = async () => {
    if (!user || !newPatientName.trim()) return;
    const trimmedName = newPatientName.trim();

    // Plan limit check
    if (patients.length >= limits.maxPatients) {
      toast({
        title: "Limite do plano atingido",
        description: `Seu plano ${plan === "free" ? "Pessoal" : plan === "clinic" ? "Clínica" : "Enterprise"} permite até ${limits.maxPatients} paciente(s). Faça upgrade para adicionar mais.`,
        variant: "destructive",
      });
      return;
    }

    // Check for duplicate name
    const duplicate = patients.find(
      (p) => p.full_name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      toast({ title: "Paciente já cadastrado", description: `"${trimmedName}" já existe na lista.`, variant: "destructive" });
      return;
    }

    setSaving(true);
    const { data: newPat, error } = await supabase.from("patients").insert({
      user_id: user.id,
      full_name: trimmedName,
    }).select().single();

    setSaving(false);
    if (error) {
      toast({ title: "Erro ao criar paciente", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "Paciente criado!" });
    setNewPatientDialogOpen(false);
    setNewPatientName("");
    await fetchPatients();
    await refreshPatients();
    setPatients(prev => {
      const idx = prev.findIndex(p => p.id === newPat.id);
      if (idx >= 0) setSelectedIndex(idx);
      return prev;
    });
  };

  const handleDeletePatient = async () => {
    if (!data.id) return;
    if (!confirm(`Remover o paciente "${data.full_name}"? Todos os dados associados serão perdidos.`)) return;

    const { error } = await supabase.from("patients").delete().eq("id", data.id);
    if (error) {
      toast({ title: "Erro ao remover", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Paciente removido" });
    setSelectedIndex(0);
    fetchPatients();
    refreshPatients();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !data.id) return;

    setUploadingPhoto(true);
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `${user.id}/avatars/${data.id}.${ext}`;

    const { error: uploadErr } = await supabase.storage.from("health-files").upload(filePath, file, { upsert: true });
    if (uploadErr) {
      toast({ title: "Erro no upload", description: uploadErr.message, variant: "destructive" });
      setUploadingPhoto(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("health-files").getPublicUrl(filePath);
    const { data: signedData } = await supabase.storage.from("health-files").createSignedUrl(filePath, 60 * 60 * 24 * 365);
    const avatarUrl = signedData?.signedUrl || urlData?.publicUrl || "";

    await supabase.from("patients").update({ avatar_url: avatarUrl }).eq("id", data.id);
    setField("avatar_url", avatarUrl);
    setUploadingPhoto(false);
    toast({ title: "Foto atualizada!" });
    refreshPatients();
  };

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();

  // Filter options
  const availableGenders = [...new Set(patients.map(p => p.gender).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const availableBloodTypes = [...new Set(patients.map(p => p.blood_type).filter(Boolean))].sort();
  const genderLabels: Record<string, string> = { masculino: "Masculino", feminino: "Feminino", outro: "Outro" };

  const patientFilterConfigs: FilterConfig[] = [
    { key: "gender", label: "Sexo", allLabel: "Todos os sexos", options: availableGenders.map(g => ({ value: g, label: genderLabels[g] || g })) },
    { key: "blood_type", label: "Tipo Sanguíneo", allLabel: "Todos os tipos", options: availableBloodTypes.map(b => ({ value: b, label: b })) },
  ];

  const filteredPatients = patients.filter(p => {
    if (filterValues.gender !== "all" && p.gender !== filterValues.gender) return false;
    if (filterValues.blood_type !== "all" && p.blood_type !== filterValues.blood_type) return false;
    if (filterSearch.trim()) {
      const s = filterSearch.toLowerCase();
      return p.full_name.toLowerCase().includes(s) || p.allergies?.toLowerCase().includes(s) || p.chronic_conditions?.toLowerCase().includes(s);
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Dados do Paciente</h1>
          <p className="text-muted-foreground text-sm">Identificação e histórico médico</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setNewPatientDialogOpen(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Novo Paciente
          </Button>
          <Button onClick={handleSave} disabled={saving || patients.length === 0}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar
          </Button>
        </div>
      </div>

      {/* Filters */}
      {patients.length > 2 && (
        <ExamFilters
          filters={patientFilterConfigs}
          values={filterValues}
          onValueChange={(k, v) => setFilterValues(prev => ({ ...prev, [k]: v }))}
          searchValue={filterSearch}
          onSearchChange={setFilterSearch}
          totalCount={patients.length}
          filteredCount={filteredPatients.length}
          itemLabel="paciente"
        />
      )}

      {/* Patient selector */}
      {patients.length > 1 && (
        <Card className="mb-6">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground mr-2">Pacientes:</span>
              {(filterSearch.trim() || Object.values(filterValues).some(v => v !== "all") ? filteredPatients : patients).map((p) => {
                const idx = patients.findIndex(pt => pt.id === p.id);
                return (
                  <Button
                    key={p.id || idx}
                    variant={idx === selectedIndex ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedIndex(idx)}
                    className="gap-2"
                  >
                    <Avatar className="h-5 w-5">
                      {p.avatar_url && <AvatarImage src={p.avatar_url} />}
                      <AvatarFallback className="text-[10px]">{getInitials(p.full_name || "?")}</AvatarFallback>
                    </Avatar>
                    {p.full_name || "Sem nome"}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {patients.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <UserPlus className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium mb-2">Nenhum paciente cadastrado</p>
            <Button onClick={() => setNewPatientDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Cadastrar Paciente
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {/* Identificação */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Identificação</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col md:flex-row gap-6">
                {/* Photo */}
                <div className="flex flex-col items-center gap-3">
                  <Avatar className="h-28 w-28 border-2 border-border">
                    {data.avatar_url && <AvatarImage src={data.avatar_url} />}
                    <AvatarFallback className="text-2xl bg-muted">{getInitials(data.full_name || "?")}</AvatarFallback>
                  </Avatar>
                  <label className="cursor-pointer">
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={!data.id || uploadingPhoto} />
                    <Button variant="outline" size="sm" asChild disabled={!data.id || uploadingPhoto}>
                      <span>
                        {uploadingPhoto ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Camera className="h-3 w-3 mr-1" />}
                        {data.id ? "Alterar Foto" : "Salve primeiro"}
                      </span>
                    </Button>
                  </label>
                </div>

                {/* Fields */}
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Label htmlFor="full_name">Nome Completo *</Label>
                    <Input id="full_name" value={data.full_name} onChange={(e) => setField("full_name", e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="birth_date">Data de Nascimento</Label>
                    <Input id="birth_date" type="date" value={data.birth_date} onChange={(e) => setField("birth_date", e.target.value)} />
                  </div>
                  <div>
                    <Label>Sexo</Label>
                    <Select value={data.gender} onValueChange={(v) => setField("gender", v)}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="feminino">Feminino</SelectItem>
                        <SelectItem value="masculino">Masculino</SelectItem>
                        <SelectItem value="outro">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Tipo Sanguíneo</Label>
                    <Select value={data.blood_type} onValueChange={(v) => setField("blood_type", v)}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {["A+", "A-", "AB+", "AB-", "B+", "B-", "O+", "O-"].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="emergency_contact">Contato de Emergência</Label>
                    <Input id="emergency_contact" value={data.emergency_contact} onChange={(e) => setField("emergency_contact", e.target.value)} placeholder="Nome e telefone" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Histórico */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Histórico Médico</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div>
                <Label htmlFor="allergies">Alergias</Label>
                <Textarea id="allergies" value={data.allergies} onChange={(e) => setField("allergies", e.target.value)} placeholder="Liste alergias conhecidas..." rows={2} />
              </div>
              <div>
                <Label htmlFor="chronic_conditions">Condições Crônicas</Label>
                <Textarea id="chronic_conditions" value={data.chronic_conditions} onChange={(e) => setField("chronic_conditions", e.target.value)} placeholder="Hipertensão, Diabetes, etc." rows={2} />
              </div>
              <div>
                <Label htmlFor="notes">Observações</Label>
                <Textarea id="notes" value={data.notes} onChange={(e) => setField("notes", e.target.value)} placeholder="Informações adicionais..." rows={3} />
              </div>
            </CardContent>
          </Card>

          {/* Delete */}
          {data.id && patients.length > 1 && (
            <div className="flex justify-end">
              <Button variant="destructive" size="sm" onClick={handleDeletePatient}>
                <Trash2 className="h-4 w-4 mr-2" />
                Remover Paciente
              </Button>
            </div>
          )}
        </div>
      )}

      {/* New patient dialog */}
      <Dialog open={newPatientDialogOpen} onOpenChange={setNewPatientDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Paciente</DialogTitle></DialogHeader>
          <div className="py-4">
            <Label htmlFor="new_patient_name">Nome Completo *</Label>
            <Input
              id="new_patient_name"
              value={newPatientName}
              onChange={(e) => setNewPatientName(e.target.value)}
              placeholder="Nome do paciente"
              onKeyDown={(e) => e.key === "Enter" && handleAddPatient()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewPatientDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleAddPatient} disabled={!newPatientName.trim() || saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
