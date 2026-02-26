import { motion } from "framer-motion";
import { ArrowRight, Play, Activity, Zap, ChevronRight, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import { useCategories, useServices, useSiteSettings } from "@/hooks/useServices";
import { ServiceCard } from "@/components/ServiceCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useState } from "react";
import heroBg from "@/assets/hero-bg.jpg";

export function CyberneticHome() {
  const { t } = useTranslation();
  const { data: settings } = useSiteSettings();
  const { data: categories, isLoading: catLoading } = useCategories();
  const { data: services, isLoading: svcLoading } = useServices();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const hero = settings?.hero;
  const loading = catLoading || svcLoading;

  const filteredServices = activeCategory
    ? services?.filter((s) => s.category_id === activeCategory)
    : services;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        {/* Hero */}
        <section className="relative min-h-[85vh] flex items-center overflow-hidden">
          <div className="absolute inset-0">
            <img src={heroBg} alt="" className="h-full w-full object-cover opacity-30" />
            <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-background" />
          </div>

          {/* Animated grid lines */}
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: "linear-gradient(hsl(var(--primary) / 0.3) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary) / 0.3) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }} />

          <div className="container relative mx-auto px-4 py-20 lg:px-8">
            <div className="max-w-xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.15em] text-primary"
              >
                <Zap className="h-3 w-3" />
                {t("cybernetic.hero.badge")}
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="mb-4 text-4xl font-bold leading-[1.1] text-foreground sm:text-5xl"
              >
                {hero?.title || (
                  <>
                    {t("cybernetic.hero.title")}{" "}
                    <span className="text-primary">{t("cybernetic.hero.highlight")}</span>
                  </>
                )}
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mb-8 text-sm text-muted-foreground max-w-md leading-relaxed"
              >
                {hero?.subtitle || t("cybernetic.hero.subtitle")}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex flex-wrap items-center gap-3"
              >
                <Button
                  size="lg"
                  className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/25"
                  onClick={() => document.getElementById("servicos")?.scrollIntoView({ behavior: "smooth" })}
                >
                  {t("cybernetic.cta.explore")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-border/50"
                  onClick={() => document.getElementById("sobre")?.scrollIntoView({ behavior: "smooth" })}
                >
                  <Play className="mr-2 h-4 w-4" />
                  {t("cybernetic.cta.demo")}
                </Button>
              </motion.div>

              {/* Real-time Analysis badge */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="mt-10 inline-flex items-center gap-3 rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm px-4 py-3"
              >
                <Activity className="h-5 w-5 text-primary animate-pulse" />
                <div>
                  <p className="text-xs font-semibold text-foreground">Real-time Analysis</p>
                  <p className="text-[10px] text-muted-foreground">Processing clinical datasets with 99.8% accuracy</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Services with Category Tabs */}
        <section id="servicos" className="py-20 lg:py-28">
          <div className="container mx-auto px-4 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-10"
            >
              <h2 className="mb-2 text-2xl font-bold text-foreground md:text-3xl">
                {t("cybernetic.services.title")}
              </h2>
              <p className="text-sm text-muted-foreground max-w-lg">
                {t("cybernetic.services.subtitle")}
              </p>
            </motion.div>

            {/* Category tabs */}
            {categories && categories.length > 0 && (
              <div className="mb-8 flex flex-wrap gap-2">
                <button
                  onClick={() => setActiveCategory(null)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                    !activeCategory
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40"
                  }`}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                      activeCategory === cat.id
                        ? "bg-primary text-primary-foreground"
                        : "border border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/40"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-56 rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredServices?.map((svc, i) => (
                  <ServiceCard key={svc.id} service={svc} index={i} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20">
          <div className="container mx-auto px-4 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mx-auto max-w-lg rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/10 to-card/50 p-8 text-center backdrop-blur-sm"
            >
              <h2 className="mb-3 text-2xl font-bold text-foreground">
                {t("cybernetic.ready")}
              </h2>
              <p className="mb-6 text-sm text-muted-foreground">
                {t("cybernetic.cta.admin_desc")}
              </p>
              <Button
                size="lg"
                className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/25"
                onClick={() => window.location.href = "/login"}
              >
                {t("cybernetic.cta.admin")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </motion.div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
