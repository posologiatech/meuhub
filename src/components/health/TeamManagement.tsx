import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import {
  Plus, Loader2, Stethoscope, Phone, Mail, Copy, Trash2,
  Clock, CheckCircle, XCircle, Send,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface OrgInvite {
  id: string;
  email: string;
  full_name: string;
  user_type: string;
  specialty: string | null;
  crm_number: string | null;
  phone: string | null;
  token: string;
  accepted_at: string | null;
  accepted_user_id: string | null;
  expires_at: string;
  is_active: boolean;
  created_at: string;
}

interface OrgMember {
  id: string;
  user_id: string;
  role: string;
  created_at: string;
  profile?: { display_name: string | null; user_type: string | null };
}

const emptyForm = {
  full_name: "",
  email: "",
  specialty: "",
  crm_number: "",
  phone: "",
};

export default function TeamManagement() {
  const { user } = useAuth();
  const { userOrg } = usePatient();
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [sending, setSending] = useState(false);

  const orgId = userOrg?.org_id;

  const fetchData = async () => {
    if (!orgId) return;
    setLoading(true);

    const [invitesRes, membersRes] = await Promise.all([
      supabase
        .from("org_invites")
        .select("*")
        .eq("org_id", orgId)
        .eq("user_type", "professional")
        .order("created_at", { ascending: false }),
      supabase
        .from("org_members")
        .select("*")
        .eq("org_id", orgId)
        .neq("role", "owner"),
    ]);

    if (invitesRes.data) setInvites(invitesRes.data as OrgInvite[]);
    if (membersRes.data) setMembers(membersRes.data as OrgMember[]);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [orgId]);

  const handleSendInvite = async () => {
    if (!user || !orgId || !form.full_name.trim() || !form.email.trim()) return;

    setSending(true);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const { error } = await supabase.from("org_invites").insert({
      org_id: orgId,
      email: form.email.trim().toLowerCase(),
      full_name: form.full_name.trim(),
      user_type: "professional",
      specialty: form.specialty.trim() || null,
      crm_number: form.crm_number.trim() || null,
      phone: form.phone.trim() || null,
      invited_by: user.id,
      expires_at: expiresAt.toISOString(),
    } as any);

    setSending(false);

    if (error) {
      if (error.code === "23505") {
        toast({ title: "Este email já possui um convite pendente.", variant: "destructive" });
      } else {
        toast({ title: "Erro ao enviar convite", description: error.message, variant: "destructive" });
      }
    } else {
      toast({ title: `Convite enviado para ${form.email.trim()}` });
      setForm(emptyForm);
      setDialogOpen(false);
      fetchData();
    }
  };

  const handleRevoke = async (id: string) => {
    const { error } = await supabase
      .from("org_invites")
      .update({ is_active: false } as any)
      .eq("id", id);
    if (!error) {
      toast({ title: "Convite revogado" });
      fetchData();
    }
  };

  const handleCopyLink = (token: string) => {
    const url = `${window.location.origin}/login?invite=${token}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Link de convite copiado!" });
  };

  const handleRemoveMember = async (memberId: string) => {
    const { error } = await supabase.from("org_members").delete().eq("id", memberId);
    if (!error) {
      toast({ title: "Membro removido da equipe" });
      fetchData();
    }
  };

  const getStatusBadge = (invite: OrgInvite) => {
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

  const set = (field: keyof typeof emptyForm, value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Active members (accepted invites that became org_members)
  const acceptedInvites = invites.filter(i => i.accepted_at);
  const pendingInvites = invites.filter(i => !i.accepted_at && i.is_active && new Date(i.expires_at) >= new Date());

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Médicos / Equipe</h1>
          <p className="text-muted-foreground text-sm">Gerencie os profissionais da sua clínica</p>
        </div>
        <Button onClick={() => { setForm(emptyForm); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Convidar Médico
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-foreground">{acceptedInvites.length}</p>
            <p className="text-xs text-muted-foreground">Médicos ativos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-primary">{pendingInvites.length}</p>
            <p className="text-xs text-muted-foreground">Convites pendentes</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-2xl font-bold text-foreground">{invites.length}</p>
            <p className="text-xs text-muted-foreground">Total de convites</p>
          </CardContent>
        </Card>
      </div>

      {/* Accepted doctors */}
      {acceptedInvites.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3 text-foreground">Médicos Ativos</h2>
          <div className="space-y-2">
            {acceptedInvites.map(invite => (
              <Card key={invite.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground">{invite.full_name}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
                      {invite.specialty && <span>{invite.specialty}</span>}
                      {invite.crm_number && <span>CRM: {invite.crm_number}</span>}
                      {invite.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {invite.phone}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {invite.email}
                      </span>
                    </div>
                  </div>
                  {getStatusBadge(invite)}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3 text-foreground">Convites Pendentes</h2>
          <div className="space-y-2">
            {pendingInvites.map(invite => (
              <Card key={invite.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-foreground">{invite.full_name}</span>
                      {getStatusBadge(invite)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {invite.email} · {invite.specialty || "Sem especialidade"} ·
                      Expira em {format(new Date(invite.expires_at), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 ml-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCopyLink(invite.token)} title="Copiar link de convite">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRevoke(invite.id)} title="Revogar convite">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {invites.length === 0 && members.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Stethoscope className="h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">Nenhum médico na equipe</p>
            <p className="text-sm">Clique em "Convidar Médico" para adicionar profissionais à sua clínica</p>
          </CardContent>
        </Card>
      )}

      {/* Invite Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Convidar Médico
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div>
              <Label>Nome Completo *</Label>
              <Input value={form.full_name} onChange={e => set("full_name", e.target.value)} placeholder="Dr. João Silva" />
            </div>
            <div>
              <Label>Email *</Label>
              <Input type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="medico@email.com" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Especialidade</Label>
                <Input value={form.specialty} onChange={e => set("specialty", e.target.value)} placeholder="Cardiologia" />
              </div>
              <div>
                <Label>CRM</Label>
                <Input value={form.crm_number} onChange={e => set("crm_number", e.target.value)} placeholder="12345-UF" />
              </div>
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="(84) 99999-0000" />
            </div>
            <p className="text-xs text-muted-foreground">
              O médico receberá um link de convite por email. Ao acessar o link, ele cadastrará uma senha e terá acesso ao sistema.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSendInvite} disabled={!form.full_name.trim() || !form.email.trim() || sending}>
              {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              Enviar Convite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
