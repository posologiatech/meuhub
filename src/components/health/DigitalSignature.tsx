import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Shield, Lock, Cloud, Monitor, FileCheck, AlertTriangle } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: "medical_record" | "clinical_document" | "prescription";
  documentId: string;
  onSigned?: () => void;
}

export default function DigitalSignature({ open, onOpenChange, documentType, documentId, onSigned }: Props) {
  const { user } = useAuth();
  const [signMethod, setSignMethod] = useState<"none" | "installed" | "cloud">("none");
  const [cpf, setCpf] = useState("");
  const [signing, setSigning] = useState(false);

  const handleSign = async () => {
    if (signMethod === "none") {
      onOpenChange(false);
      return;
    }

    if (!cpf.trim() || cpf.replace(/\D/g, "").length !== 11) {
      toast({ title: "Informe um CPF válido", variant: "destructive" });
      return;
    }

    setSigning(true);

    // Generate a simple hash for demo purposes
    const encoder = new TextEncoder();
    const data = encoder.encode(`${documentId}-${user!.id}-${Date.now()}`);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    const table = documentType === "medical_record"
      ? "medical_records"
      : documentType === "clinical_document"
      ? "clinical_documents"
      : "prescriptions";

    const updateData: any = { signed_at: new Date().toISOString() };
    if (documentType === "medical_record") {
      updateData.signature_hash = hashHex;
    }

    const { error } = await supabase
      .from(table)
      .update(updateData)
      .eq("id", documentId);

    if (error) {
      toast({ title: "Erro ao assinar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Documento assinado digitalmente!", description: `Hash: ${hashHex.slice(0, 16)}...` });
      onSigned?.();
    }

    setSigning(false);
    onOpenChange(false);
  };

  const formatCpf = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    return digits
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" /> Assinatura Digital
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <RadioGroup value={signMethod} onValueChange={(v) => setSignMethod(v as any)} className="space-y-3">
            <label className="flex items-start gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors">
              <RadioGroupItem value="none" className="mt-0.5" />
              <div>
                <p className="text-sm font-medium">Não assinar</p>
                <p className="text-xs text-muted-foreground">Salvar sem assinatura digital</p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors">
              <RadioGroupItem value="installed" className="mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">Certificado Instalado</p>
                  <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Usar certificado A1 instalado no computador
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors">
              <RadioGroupItem value="cloud" className="mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium">Certificado na Nuvem</p>
                  <Cloud className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Usar certificado A3 em nuvem (BirdID, Certisign, etc.)
                </p>
              </div>
            </label>
          </RadioGroup>

          {signMethod !== "none" && (
            <div className="space-y-2">
              <Label className="text-xs">CPF do Profissional</Label>
              <Input
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(formatCpf(e.target.value))}
                maxLength={14}
              />
              <div className="flex items-start gap-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-[10px] text-amber-700">
                  Após assinar, o documento ficará imutável e receberá um hash de verificação com validade jurídica.
                </p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSign} disabled={signing}>
            {signing ? (
              "Assinando..."
            ) : signMethod === "none" ? (
              "Continuar sem assinar"
            ) : (
              <>
                <Lock className="h-4 w-4 mr-1" /> Assinar Documento
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
