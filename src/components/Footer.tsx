import { Link } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-border/30 bg-card/30 py-16">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
                HC
              </div>
              <span className="text-sm font-semibold text-foreground">HealthCenter</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("footer.description")}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.platform")}</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/docs" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  {t("nav.docs")}
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  {t("nav.pricing")}
                </Link>
              </li>
              <li>
                <Link to="/api-docs" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  API
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.resources")}</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/lgpd" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  LGPD / Compliance
                </Link>
              </li>
              <li>
                <Link to="/professional" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  {t("footer.professional_portal")}
                </Link>
              </li>
              <li>
                <Link to="/blog" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Blog
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">{t("footer.contact")}</h4>
            <ul className="space-y-2.5">
              <li><span className="text-sm text-muted-foreground">contato@healthcenter.com.br</span></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border/30 pt-6">
          <p className="text-xs text-muted-foreground text-center">
            © {new Date().getFullYear()} HealthCenter. {t("footer.rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
