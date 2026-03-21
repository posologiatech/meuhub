import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Send, Users, Trash2, Copy, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Invite {
  id: string;
  email: string;
  plan_level: string;
  token: string;
  accepted_at: string | null;
  expires_at: string;
  trial_days: number;
  is_active: boolean;
  created_at: string;
}

export function InvitesSection() {
  const { user } = useAuth();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState("");
  const [planLevel, setPlanLevel] = useState<string>("clinic");
  const [trialDays, setTrialDays] = useState(30);

  useEffect(() => {
    fetchInvites();
  }, []);

  const fetchInvites = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("trial_invites")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) setInvites(data as Invite[]);
    setLoading(false);
  };

  const handleSendInvite = async () => {
    if (!email.trim() || !user) return;

    setSending(true);
    try {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + trialDays);

      const { error } = await supabase.from("trial_invites").insert({
        email: email.trim().toLowerCase(),
        plan_level: planLevel,
        invited_by: user.id,
        trial_days: trialDays,
        expires_at: expiresAt.toISOString(),
      } as any);

      if (error) {
        if (error.code === "23505") {
          toast.error("Este email já possui um convite para este plano.");
        } else {
          toast.error("Erro ao enviar convite: " + error.message);
        }
      } else {
        toast.success(`Convite enviado para ${email.trim()}`);
        setEmail("");
        fetchInvites();
      }
    } catch (e: any) {
      toast.error("Erro inesperado: " + e.message);
    }
    setSending(false);
  };

  const handleRevoke = async (id: string) => {
    const { error } = await supabase
      .from("trial_invites")
      .update({ is_active: false } as any)
      .eq("id", id);
    if (!error) {
      toast.success("Convite revogado");
      fetchInvites();
    }
  };

  const handleCopyLink = (token: string) => {
    const url = `${window.location.origin}/login?invite=${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link de convite copiado!");
  };

  const getStatusBadge = (invite: Invite) => {
    if (invite.accepted_at) {
      return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"><CheckCircle className="h-3 w-3 mr-1" />Aceito</Badge>;
    }
    if (!invite.is_active) {
      return <Badge variant="destructive" className="opacity-70"><XCircle className="h-3 w-3 mr-1" />Revogado</Badge>;
    }
    if (new Date(invite.expires_at) < new Date()) {
      return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Expirado</Badge>;
    }
    return <Badge className="bg-primary/20 text-primary border-primary/30"><Clock className="h-3 w-3 mr-1" />Pendente</Badge>;
  };

  const stats = {
    total: invites.length,
    accepted: invites.filter(i => i.accepted_at).length,
    pending: invites.filter(i => !i.accepted_at && i.is_active && new Date(i.expires_at) >= new Date()).length,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-foreground">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total de convites</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-emerald-500">{stats.accepted}</p>
            <p className="text-xs text-muted-foreground">Aceitos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-primary">{stats.pending}</p>
            <p className="text-xs text-muted-foreground">Pendentes</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Send className="h-4 w-4" />
            Enviar Novo Convite
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Label className="text-xs">Email do convidado</Label>
              <Input
                type="email"
                placeholder="usuario@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Nível do plano</Label>
              <Select value={planLevel} onValueChange={setPlanLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="clinic">Clínica (R$199/mês)</SelectItem>
                  <SelectItem value="enterprise">Enterprise (R$999/mês)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Dias de teste</Label>
              <Select value={String(trialDays)} onValueChange={v => setTrialDays(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 dias</SelectItem>
                  <SelectItem value="14">14 dias</SelectItem>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="60">60 dias</SelectItem>
                  <SelectItem value="90">90 dias</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={handleSendInvite} disabled={!email.trim() || sending} className="w-full md:w-auto">
            {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            Enviar Convite
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            Convites Enviados
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : invites.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhum convite enviado ainda.</p>
          ) : (
            <div className="space-y-3">
              {invites.map(invite => (
                <div key={invite.id} className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-card/50">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium truncate">{invite.email}</span>
                      {getStatusBadge(invite)}
                      <Badge variant="outline" className="text-[10px]">
                        {invite.plan_level === "clinic" ? "Clínica" : "Enterprise"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Enviado em {format(new Date(invite.created_at), "dd/MM/yyyy", { locale: ptBR })} · 
                      {invite.trial_days} dias de teste · 
                      Expira em {format(new Date(invite.expires_at), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 ml-2">
                    {invite.is_active && !invite.accepted_at && (
                      <>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCopyLink(invite.token)} title="Copiar link">
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRevoke(invite.id)} title="Revogar">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
