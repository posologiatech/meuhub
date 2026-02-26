import { motion } from "framer-motion";
import { Brain, Cpu, Activity } from "lucide-react";
import { useSiteSettings } from "@/hooks/useServices";
import { useTranslation } from "@/hooks/useTranslation";

export function AboutSection() {
  const { data: settings } = useSiteSettings();
  const { t } = useTranslation();
  const about = settings?.about;

  const features = [
    { icon: Brain, title: "ScholarAI", desc: t("about.scholarai.desc") },
    { icon: Cpu, title: "Agentes Posológicos", desc: t("about.agents.desc") },
  ];

  return (
    <section id="sobre" className="relative py-24 lg:py-32 overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute right-0 top-1/4 h-96 w-96 rounded-full bg-primary/5 blur-[150px]" />
      </div>

      <div className="container relative mx-auto px-4 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-16 text-center"
          >
            <h2 className="mb-4 text-3xl font-bold text-foreground md:text-4xl lg:text-5xl">
              {about?.title || t("about.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              {about?.content || t("about.content")}
            </p>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-2 mb-10">
            {features.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="flex items-start gap-4 rounded-2xl border border-border bg-card/50 backdrop-blur-sm p-5 transition-all hover:border-primary/30"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-1">{item.title}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="mx-auto max-w-sm rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/10 to-card/50 p-8 text-center backdrop-blur-sm"
          >
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/20 text-primary">
              <Activity className="h-8 w-8" />
            </div>
            <div className="text-3xl font-bold text-foreground mb-1">99.9%</div>
            <p className="text-sm text-muted-foreground">{t("about.reliability")}</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
