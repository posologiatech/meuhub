import { motion } from "framer-motion";
import { GraduationCap, Brain, Beaker } from "lucide-react";
import { useSiteSettings } from "@/hooks/useServices";

export function AboutSection() {
  const { data: settings } = useSiteSettings();
  const about = settings?.about;

  return (
    <section id="sobre" className="border-t border-border bg-card py-20 lg:py-28">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-2 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="mb-6 text-3xl font-bold text-card-foreground md:text-4xl">
              {about?.title || "Sobre"}
            </h2>
            <p className="mb-6 text-muted-foreground leading-relaxed">
              {about?.content ||
                "Professor dedicado à inovação no ensino em saúde, utilizando tecnologia e inteligência artificial para transformar a experiência de aprendizagem."}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="grid gap-4 sm:grid-cols-1"
          >
            {[
              { icon: GraduationCap, title: "Ensino", desc: "Metodologias ativas e inovação pedagógica" },
              { icon: Brain, title: "Inteligência Artificial", desc: "IA aplicada à educação e saúde" },
              { icon: Beaker, title: "Pesquisa", desc: "Ferramentas para pesquisa científica" },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-4 rounded-lg border border-border bg-background p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-foreground">{item.title}</h4>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
