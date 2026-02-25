import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { getIcon } from "@/lib/icons";
import type { Service } from "@/hooks/useServices";
import { trackClick } from "@/hooks/useServiceMetrics";

interface ServiceCardProps {
  service: Service;
  index: number;
}

export function ServiceCard({ service, index }: ServiceCardProps) {
  const Icon = getIcon(service.icon || "Globe");

  const handleClick = () => {
    trackClick(service.id);
  };

  return (
    <motion.a
      href={service.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.08, duration: 0.4 }}
      className="group relative flex flex-col rounded-xl border border-border bg-card p-6 transition-all duration-300 hover:border-accent/40 hover:shadow-lg"
      style={{
        boxShadow: "var(--card-shadow)",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = "var(--card-shadow-hover)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = "var(--card-shadow)";
      }}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-accent/15 group-hover:text-accent">
        <Icon className="h-6 w-6" />
      </div>

      <h3 className="mb-2 text-lg font-semibold text-card-foreground group-hover:text-accent transition-colors">
        {service.name}
      </h3>

      <p className="mb-4 flex-1 text-sm text-muted-foreground leading-relaxed">
        {service.description}
      </p>

      <div className="flex items-center text-sm font-medium text-accent opacity-0 transition-opacity group-hover:opacity-100">
        Acessar
        <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
      </div>
    </motion.a>
  );
}
