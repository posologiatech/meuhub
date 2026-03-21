import type { Locale } from "@/contexts/PreferencesContext";

const translations = {
  // Header
  "nav.services": { pt: "Serviços", en: "Services", es: "Servicios" },
  "nav.about": { pt: "Sobre", en: "About", es: "Acerca" },
  "nav.panel": { pt: "Painel", en: "Dashboard", es: "Panel" },
  "nav.enter": { pt: "Entrar", en: "Sign In", es: "Entrar" },
  "nav.logout": { pt: "Sair", en: "Logout", es: "Salir" },
  "nav.docs": { pt: "Documentação", en: "Documentation", es: "Documentación" },
  "nav.pricing": { pt: "Planos", en: "Pricing", es: "Planes" },

  // Hero
  "hero.badge": { pt: "Plataforma de Saúde Inteligente", en: "Intelligent Health Platform", es: "Plataforma de Salud Inteligente" },
  "hero.title.prefix": { pt: "Gestão Inteligente de", en: "Intelligent Management of", es: "Gestión Inteligente de" },
  "hero.title.highlight": { pt: "Saúde", en: "Health", es: "Salud" },
  "hero.title.suffix": { pt: "com IA Clínica", en: "with Clinical AI", es: "con IA Clínica" },
  "hero.subtitle": {
    pt: "Transforme dados clínicos em inteligência acionável. Health Score, alertas preventivos e relatórios com IA.",
    en: "Transform clinical data into actionable intelligence. Health Score, preventive alerts and AI-powered reports.",
    es: "Transforme datos clínicos en inteligencia accionable. Health Score, alertas preventivos e informes con IA.",
  },
  "hero.description": {
    pt: "Upload de exames, análise automática com IA, monitoramento contínuo e compartilhamento seguro com profissionais de saúde.",
    en: "Exam upload, automatic AI analysis, continuous monitoring and secure sharing with healthcare professionals.",
    es: "Carga de exámenes, análisis automático con IA, monitoreo continuo y compartimiento seguro con profesionales de salud.",
  },
  "hero.cta.explore": { pt: "Começar Agora", en: "Get Started", es: "Comenzar Ahora" },
  "hero.cta.learn": { pt: "Ver Documentação", en: "View Docs", es: "Ver Documentación" },
  "hero.stat.score": { pt: "Health Score com IA", en: "AI Health Score", es: "Health Score con IA" },
  "hero.stat.lgpd": { pt: "Conformidade LGPD", en: "LGPD Compliant", es: "Conformidad LGPD" },

  // Services section
  "services.title": { pt: "Nosso Ecossistema", en: "Our Ecosystem", es: "Nuestro Ecosistema" },
  "services.subtitle": {
    pt: "Ferramentas de precisão projetadas para automatizar fluxos clínicos complexos e aprimorar o ensino médico.",
    en: "Precision tools designed to automate complex clinical workflows and enhance medical education.",
    es: "Herramientas de precisión diseñadas para automatizar flujos clínicos complejos y mejorar la educación médica.",
  },
  "services.explore": { pt: "Explorar todos os serviços", en: "Explore all services", es: "Explorar todos los servicios" },
  "services.access": { pt: "Acessar plataforma", en: "Access platform", es: "Acceder a la plataforma" },

  // About section
  "about.title": { pt: "Precisão High-Tech", en: "High-Tech Precision", es: "Precisión High-Tech" },
  "about.content": {
    pt: "Nossas redes neurais são treinadas em bilhões de pontos de dados clínicos, proporcionando precisão incomparável em dosagem, recomendações e pesquisa médica.",
    en: "Our neural networks are trained on billions of clinical data points, providing unparalleled accuracy in dosage, recommendations and medical research.",
    es: "Nuestras redes neuronales están entrenadas en miles de millones de datos clínicos, proporcionando precisión incomparable en dosificación, recomendaciones e investigación médica.",
  },
  "about.scholarai.desc": {
    pt: "Motor de pesquisa alimentado por modelos transformer avançados.",
    en: "Research engine powered by advanced transformer models.",
    es: "Motor de investigación impulsado por modelos transformer avanzados.",
  },
  "about.agents.desc": {
    pt: "Agentes clínicos em tempo real monitorando interações medicamentosas.",
    en: "Real-time clinical agents monitoring drug interactions.",
    es: "Agentes clínicos en tiempo real monitoreando interacciones medicamentosas.",
  },
  "about.reliability": {
    pt: "Confiabilidade de nível clínico em desempenho de IA",
    en: "Clinical-grade reliability in AI performance",
    es: "Fiabilidad de nivel clínico en rendimiento de IA",
  },

  // Footer
  "footer.products": { pt: "Produtos", en: "Products", es: "Productos" },
  "footer.company": { pt: "Empresa", en: "Company", es: "Empresa" },
  "footer.about": { pt: "Sobre Nós", en: "About Us", es: "Acerca de" },
  "footer.contact": { pt: "Contato", en: "Contact", es: "Contacto" },
  "footer.description": {
    pt: "Capacitando a comunidade médica com integração de IA de ponta e recursos educacionais.",
    en: "Empowering the medical community with cutting-edge AI integration and educational resources.",
    es: "Empoderando la comunidad médica con integración de IA de vanguardia y recursos educativos.",
  },
  "footer.rights": { pt: "Todos os direitos reservados.", en: "All rights reserved.", es: "Todos los derechos reservados." },

  // Login
  "login.title": { pt: "Bem-vindo de Volta", en: "Welcome Back", es: "Bienvenido" },
  "login.subtitle": { pt: "Faça login no seu painel de administração", en: "Sign in to your admin dashboard", es: "Inicie sesión en su panel de administración" },
  "login.email": { pt: "Endereço de Email", en: "Email Address", es: "Correo Electrónico" },
  "login.password": { pt: "Senha", en: "Password", es: "Contraseña" },
  "login.forgot": { pt: "Esqueceu a senha?", en: "Forgot password?", es: "¿Olvidó su contraseña?" },
  "login.submit": { pt: "Entrar no Painel", en: "Sign In", es: "Iniciar Sesión" },
  "login.loading": { pt: "Entrando...", en: "Signing in...", es: "Entrando..." },
  "login.google": { pt: "Entrar com Google", en: "Sign in with Google", es: "Entrar con Google" },
  "login.new": { pt: "Novo na Posologia?", en: "New to Posologia?", es: "¿Nuevo en Posologia?" },
  "login.discover": { pt: "Conheça nossos serviços", en: "Discover our services", es: "Descubra nuestros servicios" },
  "login.footer": { pt: "Posologia Agregador Médico", en: "Posologia Medical Aggregator", es: "Posologia Agregador Médico" },
  "login.error": { pt: "Email ou senha incorretos.", en: "Incorrect email or password.", es: "Correo o contraseña incorrectos." },
  "login.success": { pt: "Login realizado. Entrando no painel...", en: "Login successful. Entering dashboard...", es: "Inicio de sesión exitoso. Entrando al panel..." },
  "login.google_error": { pt: "Erro ao entrar com Google.", en: "Error signing in with Google.", es: "Error al entrar con Google." },
  "login.unexpected": { pt: "Erro inesperado. Tente novamente.", en: "Unexpected error. Try again.", es: "Error inesperado. Intente de nuevo." },

  // Admin
  "admin.managed": { pt: "Serviços Gerenciados", en: "Managed Services", es: "Servicios Gestionados" },
  "admin.analytics": { pt: "Estatísticas", en: "Analytics", es: "Estadísticas" },
  "admin.ai_design": { pt: "Design de IA", en: "AI Design", es: "Diseño de IA" },
  "admin.settings": { pt: "Configurações", en: "Settings", es: "Configuraciones" },
  "admin.add_new": { pt: "Novo Serviço", en: "New Service", es: "Nuevo Servicio" },
  "admin.inventory": { pt: "Inventário Ativo", en: "Active Inventory", es: "Inventario Activo" },
  "admin.system_ok": { pt: "SISTEMA OK", en: "SYSTEM OK", es: "SISTEMA OK" },
  "admin.no_category": { pt: "Sem categoria", en: "No category", es: "Sin categoría" },
  "admin.register_module": { pt: "Clique para cadastrar um novo módulo", en: "Click to register a new module", es: "Haga clic para registrar un nuevo módulo" },
  "admin.ai_personalization": { pt: "Personalização de IA do Site", en: "AI Site Personalization", es: "Personalización de IA del Sitio" },
  "admin.ai_personalization_desc": { pt: "Customize cores, textos e visual do site com assistente de IA", en: "Customize colors, texts and site visuals with AI assistant", es: "Personalice colores, textos y visuales del sitio con asistente de IA" },
  "admin.view_site": { pt: "Ver Site", en: "View Site", es: "Ver Sitio" },
  "admin.change_password": { pt: "Alterar Senha", en: "Change Password", es: "Cambiar Contraseña" },
  "admin.loading": { pt: "Carregando...", en: "Loading...", es: "Cargando..." },
  "admin.save_error": { pt: "Erro ao salvar", en: "Error saving", es: "Error al guardar" },
  "admin.save_success": { pt: "Serviço atualizado!", en: "Service updated!", es: "¡Servicio actualizado!" },
  "admin.create_success": { pt: "Serviço cadastrado!", en: "Service created!", es: "¡Servicio creado!" },
  "admin.create_error": { pt: "Erro ao cadastrar", en: "Error creating", es: "Error al crear" },
  "admin.delete_error": { pt: "Erro ao excluir", en: "Error deleting", es: "Error al eliminar" },
  "admin.delete_success": { pt: "Serviço excluído!", en: "Service deleted!", es: "¡Servicio eliminado!" },

  // Preferences controls
  "prefs.theme": { pt: "Tema", en: "Theme", es: "Tema" },
  "prefs.language": { pt: "Idioma", en: "Language", es: "Idioma" },
  "prefs.layout": { pt: "Layout", en: "Layout", es: "Diseño" },
  "prefs.light": { pt: "Claro", en: "Light", es: "Claro" },
  "prefs.dark": { pt: "Escuro", en: "Dark", es: "Oscuro" },
  "prefs.original": { pt: "Original", en: "Original", es: "Original" },
  "prefs.cybernetic": { pt: "Cybernetic", en: "Cybernetic", es: "Cybernetic" },
  "prefs.clinical": { pt: "Clinical", en: "Clinical", es: "Clinical" },

  // Cybernetic Hero
  "cybernetic.hero.badge": { pt: "IA DE SAÚDE VERSÃO 4.0", en: "HEALTH AI VERSION 4.0", es: "IA DE SALUD VERSIÓN 4.0" },
  "cybernetic.hero.title": { pt: "Soluções Dinâmicas de IA para", en: "Dynamic AI Solutions for", es: "Soluciones Dinámicas de IA para" },
  "cybernetic.hero.highlight": { pt: "Saúde", en: "Health", es: "Salud" },
  "cybernetic.hero.subtitle": {
    pt: "Revolucionando a pesquisa clínica e a educação médica por meio de ecossistemas digitais interativos avançados.",
    en: "Revolutionizing clinical research and medical education through advanced interactive digital ecosystems.",
    es: "Revolucionando la investigación clínica y la educación médica a través de ecosistemas digitales interactivos avanzados.",
  },
  "cybernetic.services.title": { pt: "Categorias de Serviços", en: "Service Categories", es: "Categorías de Servicios" },
  "cybernetic.services.subtitle": {
    pt: "Descubra nossos módulos especializados de saúde alimentados por IA",
    en: "Discover our specialized AI-driven health modules",
    es: "Descubra nuestros módulos especializados de salud impulsados por IA",
  },
  "cybernetic.cta.explore": { pt: "Explorar Serviços", en: "Explore Services", es: "Explorar Servicios" },
  "cybernetic.cta.demo": { pt: "Assistir Demo", en: "Watch Demo", es: "Ver Demo" },
  "cybernetic.learn_more": { pt: "Saiba Mais", en: "Learn More", es: "Más Info" },
  "cybernetic.whats_new": { pt: "Novidades", en: "What's New", es: "Novedades" },
  "cybernetic.cta.admin": { pt: "Acessar Portal Admin", en: "Enter Admin Portal", es: "Acceder al Portal Admin" },
  "cybernetic.cta.admin_desc": {
    pt: "Acesse o portal administrativo para monitorar desempenho de agentes, atualizar módulos educacionais e revisar dados de pesquisa.",
    en: "Access the administrative portal to monitor agent performance, update educational modules and review research data.",
    es: "Acceda al portal administrativo para monitorear el rendimiento de agentes, actualizar módulos educativos y revisar datos de investigación.",
  },
  "cybernetic.ready": {
    pt: "Pronto para gerenciar seu ecossistema de IA?",
    en: "Ready to manage your AI ecosystem?",
    es: "¿Listo para gestionar su ecosistema de IA?",
  },

  // Clinical Hero
  "clinical.hero.badge": { pt: "v4.0 AGORA DISPONÍVEL", en: "v4.0 NOW AVAILABLE", es: "v4.0 AHORA DISPONIBLE" },
  "clinical.hero.title": { pt: "Medicina de Precisão para o", en: "Precision Medicine for the", es: "Medicina de Precisión para el" },
  "clinical.hero.highlight": { pt: "Profissional Moderno", en: "Modern Practitioner", es: "Profesional Moderno" },
  "clinical.hero.subtitle": {
    pt: "Uma abordagem limpa e orientada por dados para suporte à decisão clínica com o ecossistema avançado da Posologia.",
    en: "A clean, data-driven approach to clinical decision support with Posologia's advanced ecosystem.",
    es: "Un enfoque limpio y basado en datos para el soporte de decisiones clínicas con el ecosistema avanzado de Posologia.",
  },
  "clinical.cta.access": { pt: "Solicitar Acesso", en: "Request Early Access", es: "Solicitar Acceso" },
  "clinical.cta.docs": { pt: "Ver Documentação", en: "View Documentation", es: "Ver Documentación" },
  "clinical.ecosystem": { pt: "ECOSSISTEMA PRINCIPAL", en: "CORE ECOSYSTEM", es: "ECOSISTEMA PRINCIPAL" },
  "clinical.tools.title": { pt: "Ferramentas Clínicas Avançadas", en: "Advanced Clinical Tools", es: "Herramientas Clínicas Avanzadas" },
  "clinical.tools.subtitle": {
    pt: "Projetado para clareza e eficiência em ambientes médicos profissionais, nossa plataforma se integra perfeitamente ao seu fluxo de trabalho.",
    en: "Designed for clarity and efficiency in professional medical environments, our platform integrates seamlessly into your workflow.",
    es: "Diseñado para claridad y eficiencia en entornos médicos profesionales, nuestra plataforma se integra perfectamente a su flujo de trabajo.",
  },
  "clinical.onboarding": { pt: "Onboarding Simplificado", en: "Streamlined Onboarding", es: "Incorporación Simplificada" },
  "clinical.onboarding.desc": {
    pt: "Valorizamos seu tempo. Nosso processo de integração profissional é projetado para colocar sua prática em funcionamento com a Posologia em menos de 15 minutos.",
    en: "We value your time. Our professional onboarding process is designed to get your practice running with Posologia in under 15 minutes.",
    es: "Valoramos su tiempo. Nuestro proceso de incorporación profesional está diseñado para poner su práctica en funcionamiento con Posologia en menos de 15 minutos.",
  },
  "clinical.step1": { pt: "Verificação de Identidade", en: "Identity Verification", es: "Verificación de Identidad" },
  "clinical.step1.desc": {
    pt: "Integração segura por verificação automatizada de licença médica.",
    en: "Secure onboarding through automated medical licensing check.",
    es: "Incorporación segura mediante verificación automatizada de licencia médica.",
  },
  "clinical.step2": { pt: "Integração de Sistemas", en: "System Integration", es: "Integración de Sistemas" },
  "clinical.step2.desc": {
    pt: "Conecte seu EHR ou sistema laboratorial existente via nossa API criptografada.",
    en: "Connect your existing EHR or lab system via our encrypted API.",
    es: "Conecte su sistema EHR o laboratorio existente a través de nuestra API cifrada.",
  },
  "clinical.step3": { pt: "Personalização", en: "Personalization", es: "Personalización" },
  "clinical.step3.desc": {
    pt: "Configure alertas clínicos e filtros de literatura para sua especialidade.",
    en: "Configure clinical alerts and literature filters for your specialty.",
    es: "Configure alertas clínicos y filtros de literatura para su especialidad.",
  },
  "clinical.footer.tagline": {
    pt: "A plataforma definitiva de inteligência clínica para profissionais médicos modernos que exigem precisão e clareza.",
    en: "The definitive clinical intelligence platform for modern medical professionals who demand precision and clarity.",
    es: "La plataforma definitiva de inteligencia clínica para profesionales médicos modernos que exigen precisión y claridad.",
  },
} as const;

type TranslationKey = keyof typeof translations;

export function t(key: TranslationKey, locale: Locale): string {
  return translations[key]?.[locale] ?? translations[key]?.["pt"] ?? key;
}

export type { TranslationKey };
export default translations;
