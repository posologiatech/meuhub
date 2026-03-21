import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Heart, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";

export function HeroSection() {
  const { t } = useTranslation();

  return (
    <section className="relative min-h-[90vh] flex items-center overflow-hidden bg-background">
      <div className="absolute right-1/4 top-1/3 h-72 w-72 rounded-full bg-primary/10 blur-[120px]" />
      <div className="absolute left-1/4 bottom-1/4 h-56 w-56 rounded-full bg-accent/8 blur-[100px]" />
      <div className="absolute right-1/3 bottom-1/3 h-40 w-40 rounded-full bg-destructive/5 blur-[80px]" />

      <div className="container relative mx-auto px-4 py-20 lg:px-8">
        <div className="max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-primary"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            {t("hero.badge")}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mb-6 text-4xl font-bold leading-[1.1] text-foreground sm:text-5xl lg:text-6xl"
          >
            {t("hero.title.prefix")}{" "}
            <span className="text-primary">{t("hero.title.highlight")}</span>{" "}
            {t("hero.title.suffix")}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-4 text-lg text-muted-foreground max-w-xl"
          >
            {t("hero.subtitle")}
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="mb-10 text-sm text-muted-foreground/70 max-w-lg"
          >
            {t("hero.description")}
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
              asChild
            >
              <Link to="/login">
                {t("hero.cta.explore")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40"
              asChild
            >
              <Link to="/docs">
                <BookOpen className="mr-2 h-4 w-4" />
                {t("hero.cta.learn")}
              </Link>
            </Button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="mt-12 flex flex-wrap gap-6 text-sm text-muted-foreground"
          >
            <div className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-primary" />
              <span>{t("hero.stat.score")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <span>{t("hero.stat.lgpd")}</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
