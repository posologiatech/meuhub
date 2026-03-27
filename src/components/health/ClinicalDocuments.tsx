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
import { FileText, Plus, Printer } from "lucide-react";

interface ClinicalDoc {
  id: string;
  doc_type: string;
  content: any;
  signed_at: string | null;
  created_at: string;
}

const DOC_TYPES: Record<string, string> = {
  atestado: "Atestado",
  laudo: "Laudo",
  solicitacao_exame: "Solicitação de Exame",
  receita: "Receita",
  relatorio: "Relatório",
  encaminhamento: "Encaminhamento",
};

export default function ClinicalDocuments() {
  const { user } = useAuth();
  const { selectedPatientId, selectedPatient } = usePatient();
  const [docs, setDocs] = useState<ClinicalDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newDoc, setNewDoc] = useState({ doc_type: "atestado", title: "", body: "", days: "" });

  useEffect(() => {
    if (user && selectedPatientId) fetchDocs();
  }, [user, selectedPatientId]);

  const fetchDocs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("clinical_documents")
      .select("*")
      .eq("user_id", user!.id)
      .eq("patient_id", selectedPatientId)
      .order("created_at", { ascending: false });
    setDocs((data as any[]) || []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!selectedPatientId) return;
    const { error } = await supabase.from("clinical_documents").insert({
      patient_id: selectedPatientId,
      user_id: user!.id,
      doc_type: newDoc.doc_type,
      content: { title: newDoc.title, body: newDoc.body, days: newDoc.days },
    });
    if (error) {
      toast({ title: "Erro ao criar documento", variant: "destructive" });
    } else {
      toast({ title: "Documento criado!" });
      setDialogOpen(false);
      setNewDoc({ doc_type: "atestado", title: "", body: "", days: "" });
      fetchDocs();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" /> Documentos Clínicos
          </h1>
          <p className="text-sm text-muted-foreground">{selectedPatient?.full_name || "Selecione um paciente"}</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Documento</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Emitir Documento</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tipo de Documento</Label>
                <Select value={newDoc.doc_type} onValueChange={v => setNewDoc(p => ({ ...p, doc_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(DOC_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {newDoc.doc_type === "atestado" && (
                <div>
                  <Label>Dias de afastamento</Label>
                  <Input type="number" placeholder="3" value={newDoc.days} onChange={e => setNewDoc(p => ({ ...p, days: e.target.value }))} />
                </div>
              )}
              <div>
                <Label>Título</Label>
                <Input placeholder="Título do documento" value={newDoc.title} onChange={e => setNewDoc(p => ({ ...p, title: e.target.value }))} />
              </div>
              <div>
                <Label>Conteúdo</Label>
                <Textarea rows={6} placeholder="Conteúdo do documento..." value={newDoc.body} onChange={e => setNewDoc(p => ({ ...p, body: e.target.value }))} />
              </div>
              <Button onClick={handleCreate} className="w-full">Criar Documento</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" /></div>
      ) : docs.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Nenhum documento emitido.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {docs.map(doc => (
            <Card key={doc.id}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{(doc.content as any)?.title || DOC_TYPES[doc.doc_type]}</p>
                    <p className="text-xs text-muted-foreground">
                      {DOC_TYPES[doc.doc_type]} — {format(new Date(doc.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {doc.signed_at && <Badge variant="outline" className="text-[10px] text-emerald-600">Assinado</Badge>}
                  <Button variant="ghost" size="icon"><Printer className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
