import { useServices } from "@/hooks/useServices";
import { useTranslation } from "@/hooks/useTranslation";

export function Footer() {
  const { data: services } = useServices();
  const { t } = useTranslation();
  const topServices = services?.slice(0, 4);

  return (
    <footer className="border-t border-border/30 bg-card/30 py-16">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
                SA
              </div>
              <span className="text-sm font-semibold text-foreground">Posologia</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("footer.description")}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.products")}</h4>
            <ul className="space-y-2.5">
              {topServices?.map((svc) => (
                <li key={svc.id}>
                  <a href={svc.url} target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                    {svc.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.company")}</h4>
            <ul className="space-y-2.5">
              <li><a href="#sobre" className="text-sm text-muted-foreground hover:text-primary transition-colors">{t("footer.about")}</a></li>
              <li><a href="#servicos" className="text-sm text-muted-foreground hover:text-primary transition-colors">{t("nav.services")}</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.contact")}</h4>
            <ul className="space-y-2.5">
              <li><span className="text-sm text-muted-foreground">contato@posologia.com.br</span></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border/30 pt-6">
          <p className="text-xs text-muted-foreground text-center">
            © {new Date().getFullYear()} Posologia. {t("footer.rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
