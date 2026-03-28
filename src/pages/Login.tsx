import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Mail, Lock, HeartPulse, Activity, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/hooks/useTranslation";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const { signIn, signInWithGoogle, user, isAdmin, adminChecked } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();

  // Handle invite token acceptance
  useEffect(() => {
    const inviteToken = searchParams.get("invite");
    if (inviteToken) {
      setIsRegister(true);
    }
    if (inviteToken && user) {
      acceptInvite(inviteToken);
    }
  }, [user, searchParams]);

  const acceptInvite = async (token: string) => {
    try {
      const { data: invite, error } = await supabase
        .from("trial_invites")
        .select("*")
        .eq("token", token)
        .eq("is_active", true)
        .is("accepted_at", null)
        .maybeSingle();

      if (error || !invite) {
        toast.error("Convite inválido ou expirado.");
        return;
      }

      if (new Date(invite.expires_at) < new Date()) {
        toast.error("Este convite expirou.");
        return;
      }

      await supabase
        .from("trial_invites")
        .update({ accepted_at: new Date().toISOString() })
        .eq("id", invite.id);

      toast.success("Convite aceito com sucesso!");
    } catch {
      toast.error("Erro ao aceitar convite.");
    }
  };

  useEffect(() => {
    if (user && adminChecked) {
      navigate(isAdmin ? "/admin" : "/health");
    }
  }, [user, isAdmin, adminChecked, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (isRegister) {
      // Check for valid invite before allowing registration
      const { data: invite } = await supabase
        .from("org_invites")
        .select("id")
        .eq("email", email)
        .eq("is_active", true)
        .is("accepted_at", null)
        .maybeSingle();

      if (!invite) {
        toast.error("Acesso apenas por convite. Solicite um convite ao administrador.");
        setLoading(false);
        return;
      }

      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Conta criada! Verifique seu e-mail para confirmar.");
      }
    } else {
      try {
        const { error } = await signIn(email, password);
        if (error) toast.error(t("login.error"));
        else toast.success(t("login.success"));
      } catch {
        toast.error(t("login.unexpected"));
      }
    }
    setLoading(false);
  };

  const handleGoogle = async () => {
    const { error } = await signInWithGoogle();
    if (error) toast.error(t("login.google_error"));
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-primary/5 flex-col items-center justify-center p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-primary/5" />
        <div className="relative z-10 text-center max-w-md">
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <HeartPulse className="h-10 w-10 text-primary" />
          </div>
          <h2 className="text-3xl font-bold text-foreground mb-4">HealthCenter</h2>
          <p className="text-muted-foreground leading-relaxed">
            Plataforma inteligente de gestão de saúde pessoal com IA.
            Gerencie exames, prescrições, consultas e acompanhe seu Health Score.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4 text-center">
            {[
              { label: "Health Score", value: "IA" },
              { label: "Exames", value: "PDF→Dados" },
              { label: "Alertas", value: "24/7" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-card/60 border border-border/30 p-4">
                <div className="text-lg font-bold text-primary">{item.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — login form */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-10">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
              <HeartPulse className="h-5 w-5 text-primary" />
            </div>
            <span className="text-xl font-bold text-foreground">HealthCenter</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground mb-1">
              {isRegister ? "Criar Conta" : t("login.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isRegister ? "Acesso por convite" : t("login.subtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium text-foreground">{t("login.email")}</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required className="h-12 rounded-xl border-border/50 bg-card/50 pl-11 text-sm placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-foreground">{t("login.password")}</Label>
                {!isRegister && (
                  <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => toast.info("Em desenvolvimento.")}>
                    {t("login.forgot")}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required className="h-12 rounded-xl border-border/50 bg-card/50 pl-11 text-sm placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary" />
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold shadow-lg shadow-primary/25">
              {loading ? (
                t("login.loading")
              ) : isRegister ? (
                <>
                  Criar Conta
                  <UserPlus className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Entrar no HealthCenter
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          {!isRegister && (
            <div className="mt-5">
              <Button type="button" variant="outline" className="w-full h-11 rounded-xl border-border/50 text-sm" onClick={handleGoogle}>
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {t("login.google")}
              </Button>
            </div>
          )}

          <div className="mt-8 text-center">
            <button
              type="button"
              className="text-sm font-medium text-primary hover:underline"
              onClick={() => setIsRegister(!isRegister)}
            >
              {isRegister ? "Já tem conta? Entrar" : "Tem um convite? Criar conta"}
            </button>
          </div>
        </div>

        <div className="mt-12 text-center">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/50">
            HealthCenter © {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  );
}
