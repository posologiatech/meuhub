export interface FeatureDoc {
  id: string;
  category: string;
  title: string;
  icon: string;
  summary: string;
  howToUse: string[];
  tips?: string[];
}

export interface ChangelogItem {
  id: string;
  version: string;
  datetime: string;
  title: string;
  author: string;
  description: string;
  changes: string[];
  type: "feature" | "fix" | "security" | "refactor";
}

export const SYSTEM_FEATURES: FeatureDoc[] = [
  {
    id: "health-dashboard",
    category: "Saúde Pessoal",
    title: "Dashboard de Saúde & Métricas",
    icon: "Activity",
    summary: "Visualização centralizada de sinais vitais, score de saúde pessoal e histórico de exames.",
    howToUse: [
      "Acesse 'Saúde' no menu principal para visualizar o resumo geral.",
      "Consulte seu Health Score calculado automaticamente por IA com base em exames e anamnese.",
      "Acompanhe batimentos, pressão arterial, glicemia e outros sinais vitais."
    ],
    tips: [
      "Mantenha seus exames atualizados para um cálculo de Score de Saúde mais preciso."
    ]
  },
  {
    id: "lab-exams",
    category: "Exames",
    title: "Exames Laboratoriais",
    icon: "TestTube",
    summary: "Cadastro, extração automática via OCR/IA e acompanhamento de curvas de exames de sangue e urina.",
    howToUse: [
      "Vá para a seção de Exames no menu.",
      "Clique em 'Novo Exame' para anexar o laudo (PDF ou Imagem) ou digitar os parâmetros manualmente.",
      "A IA extrai automaticamente parâmetros como Hemoglobina, Colesterol, Glicose e compara com valores de referência."
    ],
    tips: [
      "Você pode filtrar os resultados por parâmetro para ver a evolução ao longo dos meses."
    ]
  },
  {
    id: "imaging-exams",
    category: "Exames",
    title: "Exames de Imagem",
    icon: "FileScan",
    summary: "Armazenamento de laudos de Raios-X, Ressonâncias, Tomografias e Ultrassons com análise de severidade por IA.",
    howToUse: [
      "Acesse a aba 'Exames de Imagem'.",
      "Envie o laudo do exame e preencha a modalidade (ex: Tomografia, Ultrassom).",
      "O sistema categorizará os achados principais por nível de severidade (normal, leve, moderado, grave)."
    ]
  },
  {
    id: "symptom-triage",
    category: "Inteligência Artificial",
    title: "Triagem de Sintomas com IA",
    icon: "Stethoscope",
    summary: "Assistente interativo guiado para avaliação preliminar de sintomas e nível de urgência médica.",
    howToUse: [
      "Acesse 'Triagem' no menu de navegação.",
      "Descreva o que está sentindo (ex: 'Dor de cabeça e febre há 2 dias').",
      "Responda às perguntas adicionais feitas pela IA para determinar a classificação de risco (Emergência, Urgência, Atendimento Eletivo ou Autocuidado)."
    ],
    tips: [
      "A triagem serve como orientação preventiva e não substitui a consulta médica presencial."
    ]
  },
  {
    id: "oracle",
    category: "Inteligência Artificial",
    title: "Oráculo da Saúde (Bot Flutuante)",
    icon: "Sparkles",
    summary: "Assistente virtual flutuante presente em todas as páginas, treinado com seu histórico médico e com o manual completo do sistema.",
    howToUse: [
      "Clique no ícone de brilho/balão de chat no canto inferior direito da tela.",
      "Pergunte sobre seus exames (ex: 'Como está meu colesterol?').",
      "Pergunte sobre como usar o sistema (ex: 'Como adiciono um medicamento?').",
      "Pergunte sobre novidades do sistema (ex: 'Quais foram as últimas atualizações?')."
    ],
    tips: [
      "O Oráculo se atualiza automaticamente sempre que novas funcionalidades são lançadas no MeuHub."
    ]
  },
  {
    id: "prescriptions",
    category: "Medicamentos",
    title: "Prescrições & Posologia",
    icon: "Pill",
    summary: "Gerenciamento de receitas médicas, horários de medicamentos e alertas de posologia.",
    howToUse: [
      "Acesse 'Prescrições' no menu.",
      "Cadastre um medicamento com a dosagem, frequência e duração.",
      "Acompanhe o cronograma de horários para não esquecer de tomar sua medicação."
    ]
  },
  {
    id: "appointments",
    category: "Consultas",
    title: "Consultas & Profissionais de Saúde",
    icon: "Calendar",
    summary: "Agendamento de consultas médicas e cadastro do histórico de seus médicos de confiança.",
    howToUse: [
      "Acesse 'Consultas' para registrar consultas passadas ou futuras.",
      "Vincule o médico responsável (CRM, especialidade e dados de contato)."
    ]
  },
  {
    id: "ai-keys",
    category: "Administração",
    title: "Gerenciamento de Chaves de API de IA",
    icon: "Key",
    summary: "Configuração das chaves de IA externas (Google Gemini, Groq, OpenAI, Anthropic, OpenRouter) no painel de administração.",
    howToUse: [
      "Acesse 'Configurações' / 'Painel Admin' > 'Chaves de API'.",
      "Insira sua chave obtida no provedor desejado (ex: Google AI Studio ou Groq Console).",
      "O sistema usará suas chaves cadastradas para todas as inteligências artificiais do sistema."
    ]
  },
  {
    id: "lgpd-privacy",
    category: "Segurança",
    title: "Privacidade & Conformidade LGPD",
    icon: "ShieldCheck",
    summary: "Painel de transparência de dados, registros de auditoria e controle de consentimento dos seus dados de saúde.",
    howToUse: [
      "Acesse 'Privacidade LGPD' para exportar seus dados de saúde em JSON/PDF ou solicitar exclusão.",
      "Consulte os logs de acesso para saber exatamente quando seus dados foram consultados."
    ]
  }
];

export const INITIAL_CHANGELOG: ChangelogItem[] = [
  {
    id: "change-2026-07-28-02",
    version: "v2.4.0",
    datetime: "28/07/2026 10:15:00",
    title: "Documentação Integrada, Oráculo Onisciente & Agente de Changelog",
    author: "Equipe MeuHub",
    type: "feature",
    description: "Lançamento da nova central de documentação com busca inteligente, treinamento completo do Oráculo com o conhecimento da plataforma e módulo de registro de atualizações em tempo real com carimbo de data e hora.",
    changes: [
      "Criação da Central de Documentação com busca de funcionalidades e tutoriais.",
      "Treinamento do Oráculo da Saúde (bot flutuante) para responder dúvidas de uso do sistema.",
      "Criação do Agente de Atualização e Gerenciador de Changelog com registro automático de data e hora.",
      "Atualização dos guias de segurança e chaves de IA no painel Admin."
    ]
  },
  {
    id: "change-2026-07-28-01",
    version: "v2.3.0",
    datetime: "28/07/2026 09:40:00",
    title: "Hospedagem Cloudflare Pages & Roteador de IA Multiprovedor",
    author: "Equipe MeuHub",
    type: "feature",
    description: "Migração completa da infraestrutura de hospedagem para Cloudflare Pages com suporte SPA e roteamento direto para chaves externas de IA (Google AI e Groq).",
    changes: [
      "Deploy e hospedagem no Cloudflare Pages com suporte a rotas SPA (_redirects).",
      "Integração do roteador de IA diretamente para Google AI Studio e Groq Console.",
      "Desativação e desvinculação completa do Lovable AI Gateway."
    ]
  }
];

export function getSystemPromptKnowledge(): string {
  const featuresText = SYSTEM_FEATURES.map(f =>
    `• Módulo: ${f.title} (${f.category})\n  Resumo: ${f.summary}\n  Como usar:\n${f.howToUse.map(h => `    - ${h}`).join("\n")}`
  ).join("\n\n");

  const changelogText = INITIAL_CHANGELOG.map(c =>
    `• Versão ${c.version} [${c.datetime}] - ${c.title}\n  Descrição: ${c.description}\n  Alterações:\n${c.changes.map(ch => `    - ${ch}`).join("\n")}`
  ).join("\n\n");

  return `=== MANUAL COMPLETO DE FUNCIONALIDADES E USO DO MEUHUB ===\n${featuresText}\n\n=== HISTÓRICO RECENTE DE ATUALIZAÇÕES (CHANGELOG) ===\n${changelogText}`;
}
