import { motion } from "framer-motion";
import { Activity, Brain, FileText, Shield, Users, Bell } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";

const features = [
  { icon: Activity, key: "features.score" as const },
  { icon: Brain, key: "features.ai" as const },
  { icon: FileText, key: "features.reports" as const },
  { icon: Bell, key: "features.alerts" as const },
  { icon: Users, key: "features.multi" as const },
  { icon: Shield, key: "features.lgpd" as const },
];

export function FeaturesSection() {
  const { t } = useTranslation();

  return (
    <section className="py-24 bg-muted/30">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            {t("features.title")}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t("features.subtitle")}
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat, i) => (
            <motion.div
              key={feat.key}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
              className="group rounded-xl border border-border/40 bg-card/60 p-6 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <feat.icon className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t(`${feat.key}.title` as any)}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t(`${feat.key}.desc` as any)}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
