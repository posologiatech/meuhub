import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Plus, Trash2, GripVertical, Settings2, Type, Hash, ToggleLeft, List, Calendar, Eye } from "lucide-react";

export interface TemplateField {
  id: string;
  label: string;
  type: "text" | "textarea" | "number" | "boolean" | "select" | "date" | "bmi_calc" | "prescription_glasses";
  required?: boolean;
  options?: string[]; // for select type
  section?: string;
}

export interface RecordTemplate {
  id: string;
  name: string;
  specialty: string;
  fields: TemplateField[];
}

const FIELD_TYPES = [
  { value: "text", label: "Texto Curto", icon: Type },
  { value: "textarea", label: "Texto Longo", icon: Type },
  { value: "number", label: "Numérico", icon: Hash },
  { value: "boolean", label: "Verdadeiro/Falso", icon: ToggleLeft },
  { value: "select", label: "Lista", icon: List },
  { value: "date", label: "Data", icon: Calendar },
  { value: "bmi_calc", label: "Cálculo IMC", icon: Hash },
  { value: "prescription_glasses", label: "Prescrição de Óculos", icon: Eye },
] as const;

interface Props {
  onSelectTemplate?: (template: RecordTemplate) => void;
}

export default function RecordFieldsEditor({ onSelectTemplate }: Props) {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<RecordTemplate[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RecordTemplate | null>(null);
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [fields, setFields] = useState<TemplateField[]>([]);

  useEffect(() => {
    if (user) fetchTemplates();
  }, [user]);

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from("medical_record_templates")
      .select("*")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false });
    setTemplates(
      (data || []).map((t: any) => ({
        id: t.id,
        name: t.name,
        specialty: t.specialty || "",
        fields: (t.fields as TemplateField[]) || [],
      }))
    );
  };

  const addField = (type: string) => {
    setFields([
      ...fields,
      {
        id: crypto.randomUUID(),
        label: "",
        type: type as TemplateField["type"],
        required: false,
        options: type === "select" ? [""] : undefined,
      },
    ]);
  };

  const updateField = (idx: number, patch: Partial<TemplateField>) => {
    const updated = [...fields];
    updated[idx] = { ...updated[idx], ...patch };
    setFields(updated);
  };

  const removeField = (idx: number) => setFields(fields.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Informe o nome do modelo", variant: "destructive" });
      return;
    }
    const validFields = fields.filter((f) => f.label.trim());
    if (validFields.length === 0) {
      toast({ title: "Adicione pelo menos um campo", variant: "destructive" });
      return;
    }

    if (editingTemplate) {
      const { error } = await supabase
        .from("medical_record_templates")
        .update({ name, specialty, fields: validFields as any })
        .eq("id", editingTemplate.id);
      if (error) {
        toast({ title: "Erro ao atualizar", description: error.message, variant: "destructive" });
        return;
      }
    } else {
      const { error } = await supabase.from("medical_record_templates").insert({
        user_id: user!.id,
        name,
        specialty,
        fields: validFields as any,
      });
      if (error) {
        toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
        return;
      }
    }

    toast({ title: "Modelo salvo!" });
    setDialogOpen(false);
    resetForm();
    fetchTemplates();
  };

  const resetForm = () => {
    setName("");
    setSpecialty("");
    setFields([]);
    setEditingTemplate(null);
  };

  const openEdit = (t: RecordTemplate) => {
    setEditingTemplate(t);
    setName(t.name);
    setSpecialty(t.specialty);
    setFields(t.fields);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("medical_record_templates").delete().eq("id", id);
    toast({ title: "Modelo removido" });
    fetchTemplates();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" /> Modelos de Prontuário
          </h2>
          <p className="text-xs text-muted-foreground">Personalize campos por especialidade</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Modelo</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingTemplate ? "Editar Modelo" : "Novo Modelo de Prontuário"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Nome do Modelo</Label>
                  <Input placeholder="Ex: Consulta Cardiológica" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Especialidade</Label>
                  <Input placeholder="Ex: Cardiologia" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
                </div>
              </div>

              <div>
                <Label className="text-xs mb-2 block">Adicionar Campo</Label>
                <div className="grid grid-cols-4 gap-2">
                  {FIELD_TYPES.map((ft) => (
                    <Button
                      key={ft.value}
                      variant="outline"
                      size="sm"
                      className="text-xs justify-start gap-1.5 h-8"
                      onClick={() => addField(ft.value)}
                    >
                      <ft.icon className="h-3.5 w-3.5" />
                      {ft.label}
                    </Button>
                  ))}
                </div>
              </div>

              {fields.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-xs">Campos do Modelo</Label>
                  {fields.map((field, idx) => (
                    <div key={field.id} className="flex items-start gap-2 p-2 rounded-lg border bg-muted/20">
                      <GripVertical className="h-4 w-4 mt-2 text-muted-foreground cursor-grab" />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <Input
                            placeholder="Nome do campo"
                            className="text-sm h-8"
                            value={field.label}
                            onChange={(e) => updateField(idx, { label: e.target.value })}
                          />
                          <Badge variant="secondary" className="text-[10px] shrink-0">
                            {FIELD_TYPES.find((t) => t.value === field.type)?.label}
                          </Badge>
                        </div>
                        {field.type === "select" && (
                          <div className="pl-2 space-y-1">
                            {(field.options || []).map((opt, oi) => (
                              <div key={oi} className="flex items-center gap-1">
                                <Input
                                  className="h-7 text-xs"
                                  placeholder={`Opção ${oi + 1}`}
                                  value={opt}
                                  onChange={(e) => {
                                    const opts = [...(field.options || [])];
                                    opts[oi] = e.target.value;
                                    updateField(idx, { options: opts });
                                  }}
                                />
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-6 w-6"
                                  onClick={() => {
                                    const opts = (field.options || []).filter((_, i) => i !== oi);
                                    updateField(idx, { options: opts });
                                  }}
                                >
                                  <Trash2 className="h-3 w-3 text-destructive" />
                                </Button>
                              </div>
                            ))}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs"
                              onClick={() => updateField(idx, { options: [...(field.options || []), ""] })}
                            >
                              + Opção
                            </Button>
                          </div>
                        )}
                      </div>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeField(idx)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <Button onClick={handleSave} className="w-full">
                {editingTemplate ? "Atualizar Modelo" : "Salvar Modelo"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhum modelo criado. Crie modelos personalizados para agilizar o preenchimento do prontuário.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {templates.map((t) => (
            <Card key={t.id} className="cursor-pointer hover:border-primary/50 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{t.name}</CardTitle>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openEdit(t)}>
                      <Settings2 className="h-3 w-3" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleDelete(t.id)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </div>
                {t.specialty && <Badge variant="outline" className="text-[10px] w-fit">{t.specialty}</Badge>}
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{t.fields.length} campos</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {t.fields.slice(0, 5).map((f) => (
                    <Badge key={f.id} variant="secondary" className="text-[10px]">{f.label || "Sem nome"}</Badge>
                  ))}
                  {t.fields.length > 5 && (
                    <Badge variant="secondary" className="text-[10px]">+{t.fields.length - 5}</Badge>
                  )}
                </div>
                {onSelectTemplate && (
                  <Button size="sm" variant="outline" className="w-full mt-3 text-xs" onClick={() => onSelectTemplate(t)}>
                    Usar Modelo
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
