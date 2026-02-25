import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useCategories, useServices } from "@/hooks/useServices";
import { ServiceCard } from "@/components/ServiceCard";
import { Skeleton } from "@/components/ui/skeleton";

export function ServicesSection() {
  const { data: categories, isLoading: catLoading } = useCategories();
  const { data: services, isLoading: svcLoading } = useServices();

  const loading = catLoading || svcLoading;

  return (
    <section id="servicos" className="relative py-24 lg:py-32">
      {/* Subtle background glow */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 -translate-x-1/2 h-px w-2/3 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
      </div>

      <div className="container relative mx-auto px-4 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-16"
        >
          <h2 className="mb-4 text-3xl font-bold text-foreground md:text-4xl lg:text-5xl">
            Nosso Ecossistema
          </h2>
          <p className="max-w-xl text-muted-foreground">
            Ferramentas de precisão projetadas para automatizar fluxos clínicos complexos e aprimorar o ensino médico.
          </p>
          <a
            href="#servicos"
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Explorar todos os serviços
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </motion.div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-20">
            {categories?.map((cat) => {
              const catServices = services?.filter((s) => s.category_id === cat.id) || [];
              if (catServices.length === 0) return null;
              return (
                <div key={cat.id}>
                  <motion.h3
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    className="mb-8 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary"
                  >
                    <span className="h-px w-10 bg-primary/50" />
                    {cat.name}
                  </motion.h3>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {catServices.map((svc, i) => (
                      <ServiceCard key={svc.id} service={svc} index={i} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
