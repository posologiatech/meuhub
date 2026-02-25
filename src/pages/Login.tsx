import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Mail, Lock, Cross, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import loginHeader from "@/assets/login-header.jpg";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, signInWithGoogle, user, isAdmin, adminChecked } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && adminChecked && isAdmin) {
      navigate("/admin");
    }
  }, [user, isAdmin, adminChecked, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error(error.message || "Email ou senha incorretos.");
      } else {
        toast.success("Login realizado. Entrando no painel...");
      }
    } catch {
      toast.error("Erro inesperado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    const { error } = await signInWithGoogle();
    if (error) toast.error("Erro ao entrar com Google.");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top bar */}
      <div className="flex items-center justify-center gap-2 border-b border-border/30 bg-card/30 px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/50 text-primary">
          <Cross className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold text-foreground tracking-tight">Posologia</span>
      </div>

      {/* ECG Header Image */}
      <div className="relative h-48 sm:h-56 w-full overflow-hidden">
        <img
          src={loginHeader}
          alt="Medical heartbeat monitor"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 to-background" />
      </div>

      {/* Login Form */}
      <div className="flex flex-1 flex-col items-center px-6 pb-8">
        <div className="w-full max-w-sm -mt-8 relative">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold text-foreground mb-2">Welcome Back</h1>
            <p className="text-sm text-muted-foreground">
              Faça login no seu painel de administração
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium text-foreground">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@institution.com"
                  required
                  className="h-12 rounded-xl border-border/50 bg-card/50 pl-11 text-sm placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-foreground">
                  Password
                </Label>
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => toast.info("Funcionalidade em desenvolvimento.")}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="h-12 rounded-xl border-border/50 bg-card/50 pl-11 text-sm placeholder:text-muted-foreground/50 focus:border-primary focus:ring-primary"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold shadow-lg shadow-primary/25"
            >
              {loading ? "Entrando..." : "Login to Dashboard"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          {/* Divider + Google */}
          <div className="mt-6">
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 rounded-xl border-border/50 text-sm"
              onClick={handleGoogle}
            >
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Entrar com Google
            </Button>
          </div>

          {/* Bottom text */}
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground">Novo na Posologia?</p>
            <button
              type="button"
              className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              onClick={() => navigate("/")}
            >
              Conheça nossos serviços
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-border/20 py-4 text-center">
        <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/50">
          Posologia Medical Aggregator © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
