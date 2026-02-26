import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Mail, Lock, Cross, ExternalLink, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "@/hooks/useTranslation";
import { toast } from "sonner";
import loginHeader from "@/assets/login-header.jpg";

export function CyberneticLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, signInWithGoogle, user, isAdmin, adminChecked } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    if (user && adminChecked && isAdmin) navigate("/admin");
  }, [user, isAdmin, adminChecked, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) toast.error(t("login.error"));
      else toast.success(t("login.success"));
    } catch {
      toast.error(t("login.unexpected"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    const { error } = await signInWithGoogle();
    if (error) toast.error(t("login.google_error"));
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold text-foreground">Posologia AI</span>
        <div className="w-5" />
      </div>

      {/* Header Image */}
      <div className="relative mx-4 h-48 overflow-hidden rounded-2xl border border-border/30">
        <img src={loginHeader} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
        <div className="absolute bottom-3 left-3">
          <Cross className="h-6 w-6 text-primary" />
        </div>
      </div>

      {/* Form */}
      <div className="flex flex-1 flex-col items-center px-6 pb-8 pt-6">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold text-foreground mb-1">{t("login.title")}</h1>
          <p className="text-sm text-muted-foreground mb-8">{t("login.subtitle")}</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">{t("login.email")}</Label>
              <div className="relative">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="h-12 rounded-xl border-border/50 bg-card/50 pr-10 text-sm"
                />
                <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-foreground">{t("login.password")}</Label>
                <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => toast.info("Em desenvolvimento.")}>
                  {t("login.forgot")}
                </button>
              </div>
              <div className="relative">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="h-12 rounded-xl border-border/50 bg-card/50 pr-10 text-sm"
                />
                <Lock className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold shadow-lg shadow-primary/25"
            >
              {loading ? t("login.loading") : t("login.submit")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 text-center">
            <p className="text-xs text-muted-foreground mb-2">{t("login.new")}</p>
            <button
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              onClick={() => navigate("/")}
            >
              {t("login.discover")}
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1 text-[10px] text-muted-foreground/50">
            <span className="h-1.5 w-1.5 rounded-full bg-primary/50" />
            HIPAA COMPLIANT ENVIRONMENT
          </div>
        </div>
      </div>

      <div className="border-t border-border/20 py-3 text-center">
        <p className="text-[10px] text-muted-foreground/50">
          © {new Date().getFullYear()} Posologia AI Systems
        </p>
      </div>
    </div>
  );
}
