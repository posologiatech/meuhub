import { motion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/hooks/useServices";

export function HeroSection() {
  const { data: settings } = useSiteSettings();
  const hero = settings?.hero;

  return (
    <section className="relative overflow-hidden" style={{ background: "var(--hero-gradient)" }}>
      {/* Decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
        <div className="absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 py-24 lg:px-8 lg:py-36">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="mx-auto max-w-3xl text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="mb-6 inline-block rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white/80 backdrop-blur-sm"
          >
            Plataformas Educacionais & Tecnologia
          </motion.div>

          <h1 className="mb-6 text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
            {hero?.title || "Prof. Sérgio Araújo"}
          </h1>

          <p className="mb-4 text-xl text-white/80 md:text-2xl">
            {hero?.subtitle || "Hub de Serviços Educacionais"}
          </p>

          <p className="mb-10 text-base text-white/60 md:text-lg max-w-2xl mx-auto">
            {hero?.description || "Plataformas inovadoras para ensino, pesquisa e prática clínica — tudo em um só lugar."}
          </p>

          <Button
            size="lg"
            className="bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg"
            onClick={() => document.getElementById("servicos")?.scrollIntoView({ behavior: "smooth" })}
          >
            Explorar Serviços
            <ArrowDown className="ml-2 h-4 w-4" />
          </Button>
        </motion.div>
      </div>

      {/* Bottom wave */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 60" fill="none" className="w-full">
          <path
            d="M0 60V30C240 0 480 0 720 30C960 60 1200 60 1440 30V60H0Z"
            fill="hsl(var(--background))"
          />
        </svg>
      </div>
    </section>
  );
}
