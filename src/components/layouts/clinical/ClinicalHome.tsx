import { motion } from "framer-motion";
import { ArrowRight, Play, Shield, CheckCircle, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import { useCategories, useServices, useSiteSettings } from "@/hooks/useServices";
import { getIcon } from "@/lib/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import heroBg from "@/assets/hero-bg.jpg";

export function ClinicalHome() {
  const { t } = useTranslation();
  const { data: settings } = useSiteSettings();
  const { data: categories, isLoading: catLoading } = useCategories();
  const { data: services, isLoading: svcLoading } = useServices();

  const hero = settings?.hero;
  const loading = catLoading || svcLoading;

  const steps = [
    { num: 1, title: t("clinical.step1"), desc: t("clinical.step1.desc") },
    { num: 2, title: t("clinical.step2"), desc: t("clinical.step2.desc") },
    { num: 3, title: t("clinical.step3"), desc: t("clinical.step3.desc") },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        {/* Hero - Clean & Minimal */}
        <section className="relative py-24 lg:py-32 overflow-hidden">
          <div className="absolute inset-0 opacity-5">
            <img src={heroBg} alt="" className="h-full w-full object-cover" />
          </div>
          <div className="container relative mx-auto px-4 lg:px-8 text-center max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.15em] text-primary"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              {t("clinical.hero.badge")}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mb-4 text-4xl font-bold leading-[1.1] text-foreground sm:text-5xl"
            >
              {hero?.title || (
                <>
                  {t("clinical.hero.title")}{" "}
                  <span className="text-primary">{t("clinical.hero.highlight")}</span>
                </>
              )}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="mb-8 text-sm text-muted-foreground leading-relaxed mx-auto max-w-lg"
            >
              {hero?.subtitle || t("clinical.hero.subtitle")}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              <Button
                size="lg"
                variant="outline"
                className="border-foreground text-foreground hover:bg-foreground hover:text-background"
                onClick={() => document.getElementById("servicos")?.scrollIntoView({ behavior: "smooth" })}
              >
                {t("clinical.cta.access")}
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => document.getElementById("sobre")?.scrollIntoView({ behavior: "smooth" })}
              >
                {t("clinical.cta.docs")}
              </Button>
            </motion.div>
          </div>
        </section>

        {/* Services */}
        <section id="servicos" className="py-20 lg:py-28">
          <div className="container mx-auto px-4 lg:px-8 max-w-2xl">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mb-3 text-[10px] uppercase tracking-[0.2em] text-primary font-semibold"
            >
              {t("clinical.ecosystem")}
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-3 text-2xl font-bold text-foreground md:text-3xl"
            >
              {t("clinical.tools.title")}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mb-10 text-sm text-muted-foreground leading-relaxed"
            >
              {t("clinical.tools.subtitle")}
            </motion.p>

            {loading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="space-y-10">
                {categories?.map((cat) => {
                  const catServices = services?.filter((s) => s.category_id === cat.id) || [];
                  if (catServices.length === 0) return null;
                  return (
                    <div key={cat.id}>
                      <h3 className="mb-4 text-lg font-bold text-foreground flex items-center gap-2">
                        <span className="text-primary">●</span>
                        {cat.name}
                      </h3>
                      <div className="space-y-3">
                        {catServices.map((svc) => {
                          const Icon = getIcon(svc.icon || "Globe");
                          return (
                            <motion.a
                              key={svc.id}
                              href={svc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              initial={{ opacity: 0, x: -10 }}
                              whileInView={{ opacity: 1, x: 0 }}
                              viewport={{ once: true }}
                              className="group flex items-center gap-4 rounded-xl border border-border/50 bg-card/50 p-4 transition-all hover:border-primary/30 hover:bg-card"
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Icon className="h-5 w-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-foreground text-sm">{svc.name}</h4>
                                <p className="text-xs text-muted-foreground truncate">{svc.description}</p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                            </motion.a>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Onboarding Steps */}
        <section id="sobre" className="py-20 lg:py-28">
          <div className="container mx-auto px-4 lg:px-8 max-w-2xl">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-3 text-2xl font-bold text-foreground"
            >
              {t("clinical.onboarding")}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mb-10 text-sm text-muted-foreground leading-relaxed"
            >
              {t("clinical.onboarding.desc")}
            </motion.p>

            <div className="space-y-6">
              {steps.map((step, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="flex gap-4"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    {step.num}
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground text-sm mb-1">{step.title}</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer CTA */}
        <section className="py-16">
          <div className="container mx-auto px-4 lg:px-8 max-w-lg text-center">
            <div className="rounded-2xl border border-border/50 bg-card/50 p-8">
              <div className="flex h-10 w-10 mx-auto mb-4 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Shield className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">Posologia</h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-6">
                {t("clinical.footer.tagline")}
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
