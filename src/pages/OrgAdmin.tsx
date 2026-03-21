import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import {
  Building2, Users, Plus, Loader2, Settings, UserPlus, Trash2, Crown, Shield, UserCheck, User
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  is_active: boolean;
  max_patients: number;
  max_members: number;
  plan: string;
  created_at: string;
}

interface OrgMember {
  id: string;
  org_id: string;
  user_id: string;
  role: string;
  created_at: string;
}

const roleIcons: Record<string, typeof Crown> = {
  owner: Crown,
  admin: Shield,
  professional: UserCheck,
  member: User,
};

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  professional: "Profissional",
  member: "Membro",
};

const planLabels: Record<string, string> = {
  clinic: "Clínica",
  enterprise: "Enterprise",
  white_label: "White-Label",
};

export default function OrgAdmin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);

  // Create form
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [creating, setCreating] = useState(false);

  // Invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/login");
      return;
    }
    fetchOrgs();
  }, [user]);

  const fetchOrgs = async () => {
    setLoading(true);
    const { data } = await supabase.from("organizations" as any).select("*").order("created_at", { ascending: false });
    const orgList = (data as any[] as Organization[]) || [];
    setOrgs(orgList);
    if (orgList.length > 0 && !selectedOrg) {
      setSelectedOrg(orgList[0]);
      fetchMembers(orgList[0].id);
    }
    setLoading(false);
  };

  const fetchMembers = async (orgId: string) => {
    const { data } = await supabase.from("org_members" as any).select("*").eq("org_id", orgId).order("created_at");
    setMembers((data as any[] as OrgMember[]) || []);
  };

  const selectOrg = (org: Organization) => {
    setSelectedOrg(org);
    fetchMembers(org.id);
  };

  const createOrg = async () => {
    if (!user || !newName.trim()) return;
    setCreating(true);
    
    const slug = newSlug.trim() || newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    
    const { data: orgData, error: orgError } = await supabase.from("organizations" as any).insert({
      name: newName.trim(),
      slug,
    } as any).select().single();

    if (orgError) {
      toast({ title: "Erro ao criar organização", description: orgError.message, variant: "destructive" });
      setCreating(false);
      return;
    }

    // Add creator as owner
    const { error: memberError } = await supabase.from("org_members" as any).insert({
      org_id: (orgData as any).id,
      user_id: user.id,
      role: "owner",
    } as any);

    if (memberError) {
      toast({ title: "Erro ao adicionar proprietário", description: memberError.message, variant: "destructive" });
    } else {
      toast({ title: "Organização criada com sucesso!" });
      setShowCreate(false);
      setNewName("");
      setNewSlug("");
      fetchOrgs();
    }
    setCreating(false);
  };

  const inviteMember = async () => {
    if (!selectedOrg || !inviteEmail.trim()) return;
    setInviting(true);

    // For now, we just show a toast with instructions since we'd need the user's UUID
    // In a full implementation, this would send an invite email
    toast({
      title: "Convite enviado",
      description: `Um convite será enviado para ${inviteEmail} como ${roleLabels[inviteRole]}. (Funcionalidade de e-mail em desenvolvimento)`,
    });
    
    setInviting(false);
    setShowInvite(false);
    setInviteEmail("");
  };

  const removeMember = async (memberId: string) => {
    await supabase.from("org_members" as any).delete().eq("id", memberId);
    if (selectedOrg) fetchMembers(selectedOrg.id);
    toast({ title: "Membro removido" });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="h-7 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">Organizações</h1>
              <p className="text-sm text-muted-foreground">Gerencie sua clínica, times e membros</p>
            </div>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Nova Organização</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Organização</DialogTitle>
                <DialogDescription>Crie uma nova organização para gerenciar pacientes e equipe.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Nome da Organização</Label>
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ex: Clínica São Paulo" />
                </div>
                <div>
                  <Label>Slug (URL amigável)</Label>
                  <Input value={newSlug} onChange={e => setNewSlug(e.target.value)} placeholder="clinica-sao-paulo" />
                  <p className="text-xs text-muted-foreground mt-1">Deixe em branco para gerar automaticamente</p>
                </div>
                <Button onClick={createOrg} disabled={creating || !newName.trim()} className="w-full">
                  {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Building2 className="h-4 w-4 mr-2" />}
                  Criar Organização
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {orgs.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Building2 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <h2 className="text-lg font-semibold mb-2">Nenhuma organização</h2>
              <p className="text-sm text-muted-foreground mb-4">Crie sua primeira organização para começar a gerenciar equipes e pacientes.</p>
              <Button onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4 mr-2" />Criar Organização
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Org list */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Suas Organizações</h2>
              {orgs.map(org => (
                <Card
                  key={org.id}
                  className={`cursor-pointer transition-all ${selectedOrg?.id === org.id ? "ring-2 ring-primary" : "hover:shadow-sm"}`}
                  onClick={() => selectOrg(org)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: org.primary_color }}>
                          {org.name[0]}
                        </div>
                        <div>
                          <p className="font-medium text-sm text-foreground">{org.name}</p>
                          <p className="text-xs text-muted-foreground">{planLabels[org.plan] || org.plan}</p>
                        </div>
                      </div>
                      <Badge variant={org.is_active ? "default" : "secondary"} className="text-[9px]">
                        {org.is_active ? "Ativa" : "Inativa"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Org details */}
            {selectedOrg && (
              <div className="lg:col-span-2 space-y-4">
                {/* Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <Users className="h-5 w-5 text-primary mx-auto mb-1" />
                      <p className="text-2xl font-bold">{members.length}</p>
                      <p className="text-xs text-muted-foreground">Membros</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{selectedOrg.max_members}</p>
                      <p className="text-xs text-muted-foreground">Máx. Membros</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{selectedOrg.max_patients}</p>
                      <p className="text-xs text-muted-foreground">Máx. Pacientes</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Members */}
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Users className="h-4 w-4 text-primary" />
                        Membros da Equipe
                      </CardTitle>
                      <Dialog open={showInvite} onOpenChange={setShowInvite}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline">
                            <UserPlus className="h-3.5 w-3.5 mr-1.5" />Convidar
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Convidar Membro</DialogTitle>
                            <DialogDescription>Convide um novo membro para a organização {selectedOrg.name}.</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label>E-mail</Label>
                              <Input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="email@exemplo.com" />
                            </div>
                            <div>
                              <Label>Papel</Label>
                              <Select value={inviteRole} onValueChange={setInviteRole}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="admin">Administrador</SelectItem>
                                  <SelectItem value="professional">Profissional</SelectItem>
                                  <SelectItem value="member">Membro</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button onClick={inviteMember} disabled={inviting || !inviteEmail.trim()} className="w-full">
                              {inviting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
                              Enviar Convite
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {members.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">Nenhum membro ainda</p>
                    ) : (
                      <div className="space-y-2">
                        {members.map(member => {
                          const RoleIcon = roleIcons[member.role] || User;
                          return (
                            <div key={member.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                              <div className="flex items-center gap-3">
                                <RoleIcon className="h-4 w-4 text-primary" />
                                <div>
                                  <p className="text-sm font-medium text-foreground">{member.user_id.substring(0, 8)}...</p>
                                  <p className="text-xs text-muted-foreground">
                                    {roleLabels[member.role]} • Desde {format(new Date(member.created_at), "dd/MM/yy", { locale: ptBR })}
                                  </p>
                                </div>
                              </div>
                              {member.role !== "owner" && (
                                <Button size="sm" variant="ghost" className="text-destructive h-7" onClick={() => removeMember(member.id)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Org settings */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      Configurações
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-muted-foreground text-xs">Slug:</span><p className="font-mono text-foreground">{selectedOrg.slug}</p></div>
                      <div><span className="text-muted-foreground text-xs">Plano:</span><p className="font-medium">{planLabels[selectedOrg.plan] || selectedOrg.plan}</p></div>
                      <div><span className="text-muted-foreground text-xs">Criada em:</span><p>{format(new Date(selectedOrg.created_at), "dd/MM/yyyy", { locale: ptBR })}</p></div>
                      <div>
                        <span className="text-muted-foreground text-xs">Cor primária:</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <div className="h-5 w-5 rounded" style={{ backgroundColor: selectedOrg.primary_color }} />
                          <span className="font-mono text-xs">{selectedOrg.primary_color}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
