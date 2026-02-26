import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { getIcon } from "@/lib/icons";
import type { Service } from "@/hooks/useServices";
import { trackClick } from "@/hooks/useServiceMetrics";
import { useTranslation } from "@/hooks/useTranslation";

interface ServiceCardProps {
  service: Service;
  index: number;
}

export function ServiceCard({ service, index }: ServiceCardProps) {
  const Icon = getIcon(service.icon || "Globe");
  const { t } = useTranslation();

  const handleClick = () => {
    trackClick(service.id);
  };

  return (
    <motion.a
      href={service.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      className="group relative flex flex-col rounded-2xl border border-border bg-card/50 backdrop-blur-sm p-6 transition-all duration-500 hover:border-primary/40 hover:bg-card"
      style={{ boxShadow: "var(--card-shadow)" }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = "var(--card-shadow-hover)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = "var(--card-shadow)";
      }}
    >
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary/20 group-hover:shadow-lg group-hover:shadow-primary/10">
          <Icon className="h-7 w-7" />
        </div>
        <h3 className="mb-2 text-lg font-semibold text-card-foreground group-hover:text-primary transition-colors duration-300">
          {service.name}
        </h3>
        <p className="mb-5 flex-1 text-sm text-muted-foreground leading-relaxed">
          {service.description}
        </p>
        <div className="flex items-center gap-1.5 text-sm font-medium text-primary opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
          {t("services.access")}
          <ExternalLink className="h-3.5 w-3.5" />
        </div>
      </div>
    </motion.a>
  );
}
