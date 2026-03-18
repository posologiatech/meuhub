import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Save, Loader2 } from "lucide-react";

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
};

export default function PatientForm() {
  const { user } = useAuth();
  const [data, setData] = useState<PatientData>(emptyPatient);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: rows } = await supabase
        .from("patients")
        .select("*")
        .eq("user_id", user.id)
        .limit(1);

      if (rows && rows.length > 0) {
        const p = rows[0];
        setData({
          id: p.id,
          full_name: p.full_name,
          birth_date: p.birth_date ?? "",
          gender: p.gender ?? "",
          blood_type: p.blood_type ?? "",
          allergies: p.allergies ?? "",
          chronic_conditions: p.chronic_conditions ?? "",
          emergency_contact: p.emergency_contact ?? "",
          notes: p.notes ?? "",
        });
      }
      setLoading(false);
    })();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    if (!data.full_name.trim()) {
      toast({ title: "Nome completo é obrigatório", variant: "destructive" });
      return;
    }
    setSaving(true);

    const payload = {
      user_id: user.id,
      full_name: data.full_name,
      birth_date: data.birth_date || null,
      gender: data.gender || null,
      blood_type: data.blood_type || null,
      allergies: data.allergies,
      chronic_conditions: data.chronic_conditions,
      emergency_contact: data.emergency_contact,
      notes: data.notes,
    };

    let error;
    if (data.id) {
      ({ error } = await supabase.from("patients").update(payload).eq("id", data.id));
    } else {
      const res = await supabase.from("patients").insert(payload).select().single();
      error = res.error;
      if (res.data) setData((d) => ({ ...d, id: res.data.id }));
    }

    setSaving(false);
    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Dados salvos com sucesso!" });
    }
  };

  const set = (field: keyof PatientData, value: string) =>
    setData((d) => ({ ...d, [field]: value }));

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
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Salvar
        </Button>
      </div>

      <div className="grid gap-6">
        {/* Identificação */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identificação</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label htmlFor="full_name">Nome Completo *</Label>
              <Input id="full_name" value={data.full_name} onChange={(e) => set("full_name", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="birth_date">Data de Nascimento</Label>
              <Input id="birth_date" type="date" value={data.birth_date} onChange={(e) => set("birth_date", e.target.value)} />
            </div>
            <div>
              <Label>Sexo</Label>
              <Select value={data.gender} onValueChange={(v) => set("gender", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="masculino">Masculino</SelectItem>
                  <SelectItem value="feminino">Feminino</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tipo Sanguíneo</Label>
              <Select value={data.blood_type} onValueChange={(v) => set("blood_type", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="emergency_contact">Contato de Emergência</Label>
              <Input id="emergency_contact" value={data.emergency_contact} onChange={(e) => set("emergency_contact", e.target.value)} placeholder="Nome e telefone" />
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
              <Textarea id="allergies" value={data.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="Liste alergias conhecidas..." rows={2} />
            </div>
            <div>
              <Label htmlFor="chronic_conditions">Condições Crônicas</Label>
              <Textarea id="chronic_conditions" value={data.chronic_conditions} onChange={(e) => set("chronic_conditions", e.target.value)} placeholder="Hipertensão, Diabetes, etc." rows={2} />
            </div>
            <div>
              <Label htmlFor="notes">Observações</Label>
              <Textarea id="notes" value={data.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Informações adicionais..." rows={3} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
