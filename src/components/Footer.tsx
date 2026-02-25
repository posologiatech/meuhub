import { useServices } from "@/hooks/useServices";

export function Footer() {
  const { data: services } = useServices();
  const topServices = services?.slice(0, 4);

  return (
    <footer className="border-t border-border/30 bg-card/30 py-16">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
                SA
              </div>
              <span className="text-sm font-semibold text-foreground">Posologia</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Capacitando a comunidade médica com integração de IA de ponta e recursos educacionais.
            </p>
          </div>

          {/* Products */}
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Produtos</h4>
            <ul className="space-y-2.5">
              {topServices?.map((svc) => (
                <li key={svc.id}>
                  <a
                    href={svc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {svc.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Empresa</h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#sobre" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Sobre Nós
                </a>
              </li>
              <li>
                <a href="#servicos" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Serviços
                </a>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Contato</h4>
            <ul className="space-y-2.5">
              <li>
                <span className="text-sm text-muted-foreground">
                  contato@posologia.com.br
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-border/30 pt-6">
          <p className="text-xs text-muted-foreground text-center">
            © {new Date().getFullYear()} Posologia. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
