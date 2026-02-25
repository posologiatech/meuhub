import { motion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/hooks/useServices";
import heroBg from "@/assets/hero-bg.jpg";

export function HeroSection() {
  const { data: settings } = useSiteSettings();
  const hero = settings?.hero;

  return (
    <section className="relative min-h-[90vh] flex items-center overflow-hidden bg-background">
      {/* Background image with overlay */}
      <div className="absolute inset-0">
        <img
          src={heroBg}
          alt=""
          className="h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/50" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/60" />
      </div>

      {/* Glow effects */}
      <div className="absolute right-1/4 top-1/3 h-72 w-72 rounded-full bg-primary/10 blur-[120px]" />
      <div className="absolute left-1/4 bottom-1/4 h-56 w-56 rounded-full bg-accent/8 blur-[100px]" />

      <div className="container relative mx-auto px-4 py-20 lg:px-8">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-primary"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            O futuro da IA médica
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mb-6 text-4xl font-bold leading-[1.1] text-foreground sm:text-5xl lg:text-6xl"
          >
            {hero?.title || (
              <>
                Unificando{" "}
                <span className="text-primary">IA Médica</span> &{" "}
                Educação
              </>
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-4 text-lg text-muted-foreground max-w-xl"
          >
            {hero?.subtitle || "Experimente a nova geração de inteligência em saúde."}
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="mb-10 text-sm text-muted-foreground/70 max-w-lg"
          >
            {hero?.description || "ScholarAI, Agentes Posológicos e Prova Fácil integrados em um ecossistema poderoso para profissionais modernos."}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="flex flex-wrap items-center gap-4"
          >
            <Button
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/25 px-6"
              onClick={() => document.getElementById("servicos")?.scrollIntoView({ behavior: "smooth" })}
            >
              Explorar Serviços
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40"
              onClick={() => document.getElementById("sobre")?.scrollIntoView({ behavior: "smooth" })}
            >
              <Play className="mr-2 h-4 w-4" />
              Saiba Mais
            </Button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
