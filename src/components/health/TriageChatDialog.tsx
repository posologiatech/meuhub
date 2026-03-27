import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import {
  Send,
  Loader2,
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";

type Message = { role: "user" | "assistant"; content: string };

interface TriageResult {
  urgency_level: "green" | "yellow" | "red";
  summary: string;
  symptoms: string;
  recommendations: string;
}

const urgencyConfig = {
  green: {
    label: "Não Urgente",
    icon: CheckCircle2,
    class: "border-primary/30 bg-primary/5 text-primary",
    badge: "bg-green-500 text-white",
  },
  yellow: {
    label: "Urgente",
    icon: AlertTriangle,
    class: "border-yellow-500/30 bg-yellow-500/5 text-yellow-600 dark:text-yellow-400",
    badge: "bg-yellow-500 text-white",
  },
  red: {
    label: "Emergência",
    icon: XCircle,
    class: "border-destructive/30 bg-destructive/5 text-destructive",
    badge: "bg-destructive text-destructive-foreground",
  },
};

interface TriageChatDialogProps {
  trigger?: React.ReactNode;
  appointmentId?: string;
  onComplete?: () => void;
}

export default function TriageChatDialog({
  trigger,
  appointmentId,
  onComplete,
}: TriageChatDialogProps) {
  const { user } = useAuth();
  const { selectedPatientId } = usePatient();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(appointmentId || "");
  const [appointments, setAppointments] = useState<{ id: string; date_time: string; chief_complaint: string }[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      // Fetch appointments for linking
      if (user && selectedPatientId) {
        supabase
          .from("appointments")
          .select("id, date_time, chief_complaint")
          .eq("user_id", user.id)
          .eq("patient_id", selectedPatientId)
          .eq("status", "scheduled")
          .order("date_time", { ascending: true })
          .then(({ data }) => setAppointments(data || []));
      }
    }
  }, [open, user, selectedPatientId]);

  const streamChat = useCallback(
    async (allMessages: Message[]) => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/symptom-triage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            messages: allMessages,
            patient_id: selectedPatientId,
          }),
        }
      );

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: "Erro desconhecido" }));
        throw new Error(err.error || `Erro ${resp.status}`);
      }

      if (!resp.body) throw new Error("No response body");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let assistantSoFar = "";
      let streamDone = false;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") {
            streamDone = true;
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              assistantSoFar += content;
              const current = assistantSoFar;
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant") {
                  return prev.map((m, i) =>
                    i === prev.length - 1 ? { ...m, content: current } : m
                  );
                }
                return [...prev, { role: "assistant", content: current }];
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }
    },
    [selectedPatientId]
  );

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading || result) return;

    const userMsg: Message = { role: "user", content: text };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setIsLoading(true);

    try {
      await streamChat(updated);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `❌ ${e.message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFinalize = async () => {
    if (messages.length < 2) {
      toast({
        title: "Converse um pouco mais",
        description: "Descreva seus sintomas antes de finalizar a triagem.",
        variant: "destructive",
      });
      return;
    }

    setFinalizing(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Não autenticado");

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/symptom-triage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            messages,
            patient_id: selectedPatientId,
            finalize: true,
          }),
        }
      );

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: "Erro" }));
        throw new Error(err.error || `Erro ${resp.status}`);
      }

      const data = await resp.json();
      if (data.triage) {
        setResult(data.triage);
      } else {
        throw new Error("Resultado inválido");
      }
    } catch (e: any) {
      toast({
        title: "Erro na finalização",
        description: e.message,
        variant: "destructive",
      });
    } finally {
      setFinalizing(false);
    }
  };

  const handleSave = async () => {
    if (!result || !user || !selectedPatientId) return;
    setSaving(true);

    const { error } = await supabase.from("triage_results" as any).insert({
      user_id: user.id,
      patient_id: selectedPatientId,
      appointment_id: selectedAppointment || null,
      symptoms: result.symptoms,
      conversation: messages,
      urgency_level: result.urgency_level,
      ai_summary: result.summary,
      recommendations: result.recommendations,
    } as any);

    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Triagem salva com sucesso!" });
      onComplete?.();
      handleReset();
      setOpen(false);
    }
    setSaving(false);
  };

  const handleReset = () => {
    setMessages([]);
    setResult(null);
    setInput("");
    setSelectedAppointment(appointmentId || "");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const config = result ? urgencyConfig[result.urgency_level] : null;
  const UrgencyIcon = config?.icon;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" className="gap-2">
            <Stethoscope className="h-4 w-4" />
            Triagem de Sintomas
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Stethoscope className="h-5 w-5 text-primary" />
            Triagem de Sintomas
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Descreva seus sintomas para uma avaliação inicial de urgência
          </p>
        </DialogHeader>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[280px] max-h-[400px]">
          {messages.length === 0 && !result && (
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground py-8">
              <Stethoscope className="h-10 w-10 mb-3 text-primary/30" />
              <p className="text-sm font-medium">Olá! Vou te ajudar com a triagem.</p>
              <p className="text-xs mt-1 max-w-[280px]">
                Descreva os sintomas que você está sentindo e eu farei algumas perguntas para avaliar
                a urgência.
              </p>
              <div className="mt-4 space-y-1.5 w-full max-w-[280px]">
                {[
                  "Estou com dor de cabeça forte",
                  "Tenho sentido falta de ar",
                  "Estou com febre há 2 dias",
                ].map((q) => (
                  <button
                    key={q}
                    className="w-full text-left text-xs px-3 py-2 rounded-lg bg-muted hover:bg-accent transition-colors text-foreground"
                    onClick={() => setInput(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-sm",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-md"
                    : "bg-muted text-foreground rounded-bl-md"
                )}
              >
                {msg.role === "assistant" ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none [&>p]:m-0 [&>ul]:mt-1">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
              </div>
            </div>
          ))}

          {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-2xl rounded-bl-md px-3 py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            </div>
          )}

          {/* Result card */}
          {result && config && UrgencyIcon && (
            <Card className={cn("border-2", config.class)}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <UrgencyIcon className="h-5 w-5" />
                  <span className="font-semibold text-base">Resultado da Triagem</span>
                  <Badge className={cn("ml-auto", config.badge)}>{config.label}</Badge>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                    Resumo
                  </p>
                  <p className="text-sm">{result.summary}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                    Recomendações
                  </p>
                  <p className="text-sm">{result.recommendations}</p>
                </div>

                {/* Link to appointment */}
                <div className="pt-2 border-t border-border/50">
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">
                    Vincular a consulta (opcional)
                  </p>
                  <Select value={selectedAppointment} onValueChange={setSelectedAppointment}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Selecione uma consulta" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhuma</SelectItem>
                      {appointments.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {new Date(a.date_time).toLocaleDateString("pt-BR")} —{" "}
                          {a.chief_complaint || "Consulta"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full gap-2"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ClipboardCheck className="h-4 w-4" />
                  )}
                  Salvar Triagem
                </Button>
              </CardContent>
            </Card>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        {!result && (
          <div className="p-3 border-t border-border space-y-2">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Descreva seus sintomas..."
                rows={1}
                className="flex-1 resize-none rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary max-h-[80px]"
                disabled={isLoading}
              />
              <Button
                size="icon"
                className="h-9 w-9 rounded-xl shrink-0"
                onClick={handleSend}
                disabled={isLoading || !input.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            {messages.length >= 2 && (
              <Button
                variant="secondary"
                size="sm"
                className="w-full gap-2"
                onClick={handleFinalize}
                disabled={finalizing || isLoading}
              >
                {finalizing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ClipboardCheck className="h-4 w-4" />
                )}
                Finalizar Triagem
              </Button>
            )}
            <p className="text-[9px] text-muted-foreground text-center">
              Informativo apenas — não substitui consulta médica profissional
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
