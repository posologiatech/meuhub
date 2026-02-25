import { motion } from "framer-motion";
import { useCategories, useServices } from "@/hooks/useServices";
import { ServiceCard } from "@/components/ServiceCard";
import { Skeleton } from "@/components/ui/skeleton";

export function ServicesSection() {
  const { data: categories, isLoading: catLoading } = useCategories();
  const { data: services, isLoading: svcLoading } = useServices();

  const loading = catLoading || svcLoading;

  return (
    <section id="servicos" className="py-20 lg:py-28">
      <div className="container mx-auto px-4 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-14 text-center"
        >
          <h2 className="mb-3 text-3xl font-bold text-foreground md:text-4xl">
            Nossos Serviços
          </h2>
          <p className="mx-auto max-w-xl text-muted-foreground">
            Plataformas desenvolvidas para transformar o ensino e a prática em saúde
          </p>
        </motion.div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-52 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-16">
            {categories?.map((cat) => {
              const catServices = services?.filter((s) => s.category_id === cat.id) || [];
              if (catServices.length === 0) return null;
              return (
                <div key={cat.id}>
                  <motion.h3
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    className="mb-6 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-accent"
                  >
                    <span className="h-px w-8 bg-accent" />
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
