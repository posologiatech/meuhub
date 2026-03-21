import { motion } from "framer-motion";
import { Upload, Cpu, BarChart3, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";

const steps = [
  { icon: Upload, key: "how.step1" as const, number: "01" },
  { icon: Cpu, key: "how.step2" as const, number: "02" },
  { icon: BarChart3, key: "how.step3" as const, number: "03" },
];

export function HowItWorksSection() {
  const { t } = useTranslation();

  return (
    <section className="py-24">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            {t("how.title")}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t("how.subtitle")}
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3 mb-16">
          {steps.map((step, i) => (
            <motion.div
              key={step.key}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15, duration: 0.5 }}
              className="text-center"
            >
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <step.icon className="h-8 w-8" />
              </div>
              <div className="text-xs font-bold text-primary mb-2">{step.number}</div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t(`${step.key}.title` as any)}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t(`${step.key}.desc` as any)}
              </p>
            </motion.div>
          ))}
        </div>

        <div className="text-center">
          <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90" asChild>
            <Link to="/login">
              {t("how.cta")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
