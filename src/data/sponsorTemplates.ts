import type { Company, CompanyMenuItem } from '../types/portal';

export type SponsorNicheId =
  | 'restaurante'
  | 'informatica'
  | 'oficina'
  | 'clinica'
  | 'pousada'
  | 'beleza'
  | 'varejo'
  | 'geral';

export interface SponsorNicheTemplate {
  id: SponsorNicheId;
  label: string;
  shortLabel: string;
  sectionTitle: string;
  sectionSubtitle: string;
  itemNoun: string;
  itemNamePlaceholder: string;
  itemDescPlaceholder: string;
  unitFieldLabel: string;
  unitPlaceholder: string;
  badgePlaceholder: string;
  itemCtaLabel: string;
  whatsappVerb: string;
  viewCardCta: string;
  suggestedCategories: string[];
  defaultHighlights: string[];
  sampleMenuTitle: string;
  sampleItems: Array<Omit<CompanyMenuItem, 'id'>>;
}

export const SPONSOR_NICHE_TEMPLATES: Record<SponsorNicheId, SponsorNicheTemplate> = {
  restaurante: {
    id: 'restaurante',
    label: 'Restaurante / Gastronomia (Cardápio)',
    shortLabel: 'Cardápio',
    sectionTitle: 'Cardápio Digital',
    sectionSubtitle: 'Pratos, bebidas e combos preparados na hora',
    itemNoun: 'Prato / Bebida',
    itemNamePlaceholder: 'Ex: Carne de Sol na Brasa Completa',
    itemDescPlaceholder: 'Ex: Acompanha baião de dois, macaxeira, paçoca e vinagrete',
    unitFieldLabel: 'Porção / Tamanho',
    unitPlaceholder: 'Ex: Serve 2 pessoas · 500g',
    badgePlaceholder: 'Ex: Mais pedido, Novo, Combo',
    itemCtaLabel: 'Pedir',
    whatsappVerb: 'pedir',
    viewCardCta: 'Ver cardápio, fotos e vídeo →',
    suggestedCategories: ['Pratos na Brasa', 'Almoço Executivo', 'Lanches & Combos', 'Bebidas', 'Sobremesas'],
    defaultHighlights: ['Feito na hora', 'Delivery na cidade', 'Aceita Pix e cartão'],
    sampleMenuTitle: 'Cardápio Completo',
    sampleItems: [
      {
        name: 'Carne de Sol na Brasa Completa',
        category: 'Pratos na Brasa',
        description: 'Baião de dois cremoso, macaxeira na manteiga da terra, paçoca e vinagrete.',
        price: 78.0,
        durationOrUnit: 'Serve 2 pessoas',
        badge: 'Mais pedido',
        available: true,
      },
      {
        name: 'Marmitex Executiva Serrana',
        category: 'Almoço Executivo',
        description: 'Carne de sol, frango assado ou bisteca com arroz, feijão verde e salada.',
        price: 22.0,
        durationOrUnit: 'Individual',
        badge: 'Almoço',
        available: true,
      },
      {
        name: 'Galinha Caipira ao Molho Pardo',
        category: 'Pratos na Brasa',
        description: 'Receita tradicional com pirão escaldado, arroz branco e cheiro-verde.',
        price: 64.0,
        durationOrUnit: 'Serve 2 pessoas',
        available: true,
      },
      {
        name: 'Jarra de Suco Natural (Cajá / Goiaba)',
        category: 'Bebidas',
        description: 'Polpa regional preparada na hora, bem gelada.',
        price: 16.0,
        durationOrUnit: '1 Litro',
        available: true,
      },
    ],
  },

  informatica: {
    id: 'informatica',
    label: 'Informática / Manutenção de PC (Tabela de Serviços)',
    shortLabel: 'Serviços Técnicos',
    sectionTitle: 'Tabela de Serviços Técnicos',
    sectionSubtitle: 'Manutenção, upgrades, redes e suporte especializado',
    itemNoun: 'Serviço / Plano',
    itemNamePlaceholder: 'Ex: Formatação Completa com Backup',
    itemDescPlaceholder: 'Ex: Sistema operacional, drivers, programas essenciais e antivírus',
    unitFieldLabel: 'Prazo / Garantia',
    unitPlaceholder: 'Ex: Prazo 4h · Garantia 90 dias',
    badgePlaceholder: 'Ex: Garantia 90d, Rápido, Destaque',
    itemCtaLabel: 'Solicitar',
    whatsappVerb: 'solicitar o serviço',
    viewCardCta: 'Ver tabela de serviços e vídeo →',
    suggestedCategories: [
      'Manutenção de PC & Notebook',
      'Formatação & Upgrade',
      'Redes & Wi-Fi',
      'Peças & Acessórios',
      'Planos de Internet',
    ],
    defaultHighlights: ['Orçamento grátis', 'Garantia nos serviços', 'Atendimento local'],
    sampleMenuTitle: 'Tabela de Serviços & Manutenção',
    sampleItems: [
      {
        name: 'Formatação Completa + Backup de Arquivos',
        category: 'Formatação & Upgrade',
        description: 'Instalação limpa do sistema, drivers atualizados, otimização e backup seguro.',
        price: 80.0,
        durationOrUnit: 'Prazo: 4h · Garantia 30 dias',
        badge: 'Mais procurado',
        available: true,
      },
      {
        name: 'Limpeza Interna + Troca de Pasta Térmica',
        category: 'Manutenção de PC & Notebook',
        description: 'Remoção de poeira, lubrificação de coolers e pasta térmica de alta condutividade.',
        price: 75.0,
        durationOrUnit: 'Prazo: 3h · Garantia 60 dias',
        badge: 'Previne superaquecimento',
        available: true,
      },
      {
        name: 'Instalação de SSD + Clonagem de Sistema',
        category: 'Formatação & Upgrade',
        description: 'Deixe seu notebook ou computador até 5x mais rápido (valor refere-se à mão de obra).',
        price: 110.0,
        durationOrUnit: 'Prazo: 1 dia útil',
        badge: 'Upgrade',
        available: true,
      },
      {
        name: 'Reparo de Tela, Teclado ou Carcaça de Notebook',
        category: 'Manutenção de PC & Notebook',
        description: 'Avaliação técnica completa para notebooks de todas as marcas.',
        price: 0,
        durationOrUnit: 'Orçamento grátis · Garantia 90d',
        badge: 'Sob consulta',
        available: true,
      },
      {
        name: 'Configuração de Roteador, Rede & Câmeras CFTV',
        category: 'Redes & Wi-Fi',
        description: 'Instalação residencial ou comercial com acesso pelo celular.',
        price: 0,
        durationOrUnit: 'Visita técnica em Iracema',
        available: true,
      },
    ],
  },

  oficina: {
    id: 'oficina',
    label: 'Oficina Mecânica / Autopeças (Tabela Automotiva)',
    shortLabel: 'Oficina & Peças',
    sectionTitle: 'Tabela de Serviços & Peças',
    sectionSubtitle: 'Revisão, manutenção preventiva e autopeças',
    itemNoun: 'Serviço / Peça',
    itemNamePlaceholder: 'Ex: Troca de Óleo + Filtro',
    itemDescPlaceholder: 'Ex: Óleo sintético/semissintético e revisão básica de fluidos',
    unitFieldLabel: 'Prazo / Garantia',
    unitPlaceholder: 'Ex: 1h30 · Garantia 3 meses',
    badgePlaceholder: 'Ex: Revisão, Promoção, Garantia',
    itemCtaLabel: 'Agendar',
    whatsappVerb: 'agendar',
    viewCardCta: 'Ver serviços, peças e fotos →',
    suggestedCategories: ['Revisão Geral', 'Troca de Óleo & Filtros', 'Freios & Suspensão', 'Elétrica & Ar', 'Peças'],
    defaultHighlights: ['Mecânica de confiança', 'Garantia nos serviços', 'Aceita cartão e Pix'],
    sampleMenuTitle: 'Serviços & Revisões Automotivas',
    sampleItems: [
      {
        name: 'Troca de Óleo + Filtro (Mão de obra)',
        category: 'Troca de Óleo & Filtros',
        description: 'Conferência gratuita de água, fluido de freio e calibragem.',
        price: 45.0,
        durationOrUnit: 'Prazo: 45 min',
        badge: 'Rápido',
        available: true,
      },
      {
        name: 'Revisão Completa de Freios',
        category: 'Freios & Suspensão',
        description: 'Inspeção de pastilhas, discos, lonas e sangria do sistema hidráulico.',
        price: 120.0,
        durationOrUnit: 'Prazo: 2h · Garantia 90d',
        badge: 'Segurança',
        available: true,
      },
      {
        name: 'Diagnóstico Eletrônico por Scanner',
        category: 'Elétrica & Ar',
        description: 'Leitura de falhas de injeção eletrônica e sensores automotivos.',
        price: 80.0,
        durationOrUnit: 'Prazo: 1h',
        available: true,
      },
    ],
  },

  clinica: {
    id: 'clinica',
    label: 'Clínica / Consultório / Farmácia (Especialidades)',
    shortLabel: 'Especialidades',
    sectionTitle: 'Especialidades & Atendimentos',
    sectionSubtitle: 'Consultas, exames e cuidados para sua saúde',
    itemNoun: 'Consulta / Serviço',
    itemNamePlaceholder: 'Ex: Consulta Clínica Geral',
    itemDescPlaceholder: 'Ex: Atendimento humanizado com avaliação completa',
    unitFieldLabel: 'Duração / Modalidade',
    unitPlaceholder: 'Ex: 30 min · Particular e Convênio',
    badgePlaceholder: 'Ex: Disponível hoje, Especialista',
    itemCtaLabel: 'Agendar',
    whatsappVerb: 'agendar',
    viewCardCta: 'Ver especialidades e contatos →',
    suggestedCategories: ['Consultas', 'Exames & Testes', 'Serviços Farmacêuticos', 'Dermocosméticos', 'Infantil'],
    defaultHighlights: ['Profissionais qualificados', 'Atendimento humanizado', 'Horário agendado'],
    sampleMenuTitle: 'Especialidades, Exames & Valores',
    sampleItems: [
      {
        name: 'Consulta Clínica Geral',
        category: 'Consultas',
        description: 'Avaliação médica completa, orientação preventiva e prescrição.',
        price: 0,
        durationOrUnit: '30 min · Com hora marcada',
        badge: 'Agendamento',
        available: true,
      },
      {
        name: 'Aferição de Pressão & Glicemia Capilar',
        category: 'Serviços Farmacêuticos',
        description: 'Resultado imediato com orientação profissional.',
        price: 15.0,
        durationOrUnit: 'Atendimento imediato',
        available: true,
      },
      {
        name: 'Avaliação Odontológica Completa',
        category: 'Consultas',
        description: 'Diagnóstico preventivo e plano de tratamento personalizado.',
        price: 0,
        durationOrUnit: 'Com hora marcada',
        available: true,
      },
    ],
  },

  pousada: {
    id: 'pousada',
    label: 'Pousada / Hospedagem / Turismo (Acomodações)',
    shortLabel: 'Acomodações',
    sectionTitle: 'Acomodações & Tarifas',
    sectionSubtitle: 'Conforto, hospitalidade e reservas diretas',
    itemNoun: 'Suíte / Pacote',
    itemNamePlaceholder: 'Ex: Suíte Casal Climatizada',
    itemDescPlaceholder: 'Ex: Ar-condicionado, TV, Wi-Fi, banheiro privativo e café regional',
    unitFieldLabel: 'Regime / Capacidade',
    unitPlaceholder: 'Ex: Diária c/ café · 2 pessoas',
    badgePlaceholder: 'Ex: Café incluso, Destaque',
    itemCtaLabel: 'Reservar',
    whatsappVerb: 'reservar',
    viewCardCta: 'Ver suítes, tarifas e fotos →',
    suggestedCategories: ['Suítes Casal', 'Suítes Família', 'Day Use', 'Pacotes Fim de Semana', 'Traslados'],
    defaultHighlights: ['Café da manhã incluso', 'Wi-Fi gratuito', 'Estacionamento'],
    sampleMenuTitle: 'Tarifário & Acomodações',
    sampleItems: [
      {
        name: 'Suíte Casal Climatizada',
        category: 'Suítes Casal',
        description: 'Cama box casal, ar-condicionado, TV, frigobar e banheiro privativo.',
        price: 160.0,
        durationOrUnit: 'Diária c/ café · 2 pessoas',
        badge: 'Café incluso',
        available: true,
      },
      {
        name: 'Quarto Família Serra',
        category: 'Suítes Família',
        description: 'Ambiente amplo com cama de casal e duas de solteiro.',
        price: 240.0,
        durationOrUnit: 'Diária c/ café · Até 4 pessoas',
        available: true,
      },
    ],
  },

  beleza: {
    id: 'beleza',
    label: 'Salão de Beleza / Barbearia / Estética (Procedimentos)',
    shortLabel: 'Procedimentos',
    sectionTitle: 'Tabela de Procedimentos',
    sectionSubtitle: 'Atendimento personalizado e hora marcada',
    itemNoun: 'Procedimento',
    itemNamePlaceholder: 'Ex: Corte + Escova Modelada',
    itemDescPlaceholder: 'Ex: Lavagem especial, corte e finalização profissional',
    unitFieldLabel: 'Duração',
    unitPlaceholder: 'Ex: 45 min · Hora marcada',
    badgePlaceholder: 'Ex: Tendência, Combo',
    itemCtaLabel: 'Agendar',
    whatsappVerb: 'agendar',
    viewCardCta: 'Ver procedimentos e fotos →',
    suggestedCategories: ['Cabelos', 'Manicure & Pedicure', 'Barbearia', 'Sobrancelhas', 'Pacotes'],
    defaultHighlights: ['Hora marcada', 'Produtos profissionais', 'Ambiente climatizado'],
    sampleMenuTitle: 'Procedimentos & Valores',
    sampleItems: [
      {
        name: 'Corte Feminino + Escova',
        category: 'Cabelos',
        description: 'Higienização, corte personalizado e escova modelada.',
        price: 65.0,
        durationOrUnit: '60 min',
        badge: 'Mais pedido',
        available: true,
      },
      {
        name: 'Manicure & Pedicure Completa',
        category: 'Manicure & Pedicure',
        description: 'Cutilagem, esmaltação e hidratação com material esterilizado.',
        price: 45.0,
        durationOrUnit: '50 min',
        available: true,
      },
      {
        name: 'Corte Masculino + Barba',
        category: 'Barbearia',
        description: 'Acabamento na navalha e toalha quente.',
        price: 40.0,
        durationOrUnit: '40 min',
        badge: 'Combo',
        available: true,
      },
    ],
  },

  varejo: {
    id: 'varejo',
    label: 'Loja / Mercado / Construção (Catálogo de Produtos)',
    shortLabel: 'Catálogo',
    sectionTitle: 'Catálogo de Produtos & Ofertas',
    sectionSubtitle: 'Confira destaques, preços e disponibilidade',
    itemNoun: 'Produto / Kit',
    itemNamePlaceholder: 'Ex: Cesta Hortifrúti da Serra',
    itemDescPlaceholder: 'Ex: Produtos selecionados com pronta entrega',
    unitFieldLabel: 'Unidade / Tamanho',
    unitPlaceholder: 'Ex: Unidade · Pronta entrega',
    badgePlaceholder: 'Ex: Oferta, Novo, Estoque limitado',
    itemCtaLabel: 'Comprar',
    whatsappVerb: 'comprar',
    viewCardCta: 'Ver catálogo, ofertas e fotos →',
    suggestedCategories: ['Ofertas da Semana', 'Mais Vendidos', 'Kits & Combos', 'Novidades'],
    defaultHighlights: ['Entrega rápida', 'Aceita Pix e cartão', 'Pronta entrega'],
    sampleMenuTitle: 'Catálogo & Ofertas da Semana',
    sampleItems: [
      {
        name: 'Oferta Destaque da Semana',
        category: 'Ofertas da Semana',
        description: 'Condição especial para clientes da Folha Serrana TV.',
        price: 49.9,
        durationOrUnit: 'Unidade · Estoque limitado',
        badge: 'Oferta',
        available: true,
      },
      {
        name: 'Kit Família Econômico',
        category: 'Kits & Combos',
        description: 'Combinação de itens essenciais com desconto especial.',
        price: 89.9,
        durationOrUnit: 'Kit completo',
        badge: 'Economia',
        available: true,
      },
    ],
  },

  geral: {
    id: 'geral',
    label: 'Serviços Gerais / Outro Nicho (Orçamentos & Serviços)',
    shortLabel: 'Serviços',
    sectionTitle: 'Tabela de Serviços & Soluções',
    sectionSubtitle: 'Atendimento especializado em Iracema e região',
    itemNoun: 'Serviço / Solução',
    itemNamePlaceholder: 'Ex: Avaliação Técnica e Orçamento',
    itemDescPlaceholder: 'Ex: Atendimento presencial ou remoto conforme necessidade',
    unitFieldLabel: 'Prazo / Condição',
    unitPlaceholder: 'Ex: Atendimento no mesmo dia',
    badgePlaceholder: 'Ex: Destaque, Garantia',
    itemCtaLabel: 'Orçar',
    whatsappVerb: 'solicitar orçamento de',
    viewCardCta: 'Ver serviços, fotos e detalhes →',
    suggestedCategories: ['Serviços Principais', 'Pacotes', 'Manutenção', 'Sob Consulta'],
    defaultHighlights: ['Atendimento rápido', 'Orçamento pelo WhatsApp', 'Iracema e região'],
    sampleMenuTitle: 'Serviços & Valores',
    sampleItems: [
      {
        name: 'Visita Técnica & Orçamento',
        category: 'Serviços Principais',
        description: 'Avaliação detalhada para serviços residenciais ou comerciais.',
        price: 0,
        durationOrUnit: 'Agendamento flexível',
        badge: 'Sob consulta',
        available: true,
      },
      {
        name: 'Pacote de Atendimento Mensal',
        category: 'Pacotes',
        description: 'Suporte recorrente com prioridade e condições diferenciadas.',
        price: 0,
        durationOrUnit: 'Plano mensal',
        available: true,
      },
    ],
  },
};

export const SPONSOR_NICHE_LIST: SponsorNicheTemplate[] = Object.values(SPONSOR_NICHE_TEMPLATES);

export function inferNicheFromCategory(category?: string): SponsorNicheId {
  const c = (category || '').toLowerCase();
  if (
    c.includes('restaurante') ||
    c.includes('lanchonete') ||
    c.includes('padaria') ||
    c.includes('doce') ||
    c.includes('bar') ||
    c.includes('café') ||
    c.includes('pizz') ||
    c.includes('hamburg') ||
    c.includes('gastron') ||
    c.includes('aliment')
  ) {
    return 'restaurante';
  }
  if (
    c.includes('informát') ||
    c.includes('informat') ||
    c.includes('computad') ||
    c.includes('tecnologia') ||
    c.includes('internet') ||
    c.includes('provedor') ||
    c.includes('celular') ||
    c.includes('assistên') ||
    c.includes('assisten') ||
    c.includes('fibra')
  ) {
    return 'informatica';
  }
  if (
    c.includes('oficina') ||
    c.includes('mecân') ||
    c.includes('mecan') ||
    c.includes('autopeç') ||
    c.includes('autopec') ||
    c.includes('posto') ||
    c.includes('combust') ||
    c.includes('moto') ||
    c.includes('carro')
  ) {
    return 'oficina';
  }
  if (
    c.includes('clínic') ||
    c.includes('clinic') ||
    c.includes('consult') ||
    c.includes('farmác') ||
    c.includes('farmac') ||
    c.includes('saúde') ||
    c.includes('saude') ||
    c.includes('odonto') ||
    c.includes('laborat')
  ) {
    return 'clinica';
  }
  if (
    c.includes('pousada') ||
    c.includes('hosped') ||
    c.includes('hotel') ||
    c.includes('turismo') ||
    c.includes('transporte')
  ) {
    return 'pousada';
  }
  if (
    c.includes('beleza') ||
    c.includes('salão') ||
    c.includes('salao') ||
    c.includes('barbear') ||
    c.includes('estét') ||
    c.includes('estet')
  ) {
    return 'beleza';
  }
  if (
    c.includes('mercado') ||
    c.includes('supermercado') ||
    c.includes('roupa') ||
    c.includes('calçado') ||
    c.includes('calcado') ||
    c.includes('loja') ||
    c.includes('construç') ||
    c.includes('construc')
  ) {
    return 'varejo';
  }
  return 'geral';
}

export function resolveSponsorTemplate(company: Pick<Company, 'category' | 'nicheTemplate'>): SponsorNicheTemplate {
  const key = (company.nicheTemplate || '').trim().toLowerCase() as SponsorNicheId;
  if (key && key in SPONSOR_NICHE_TEMPLATES) {
    return SPONSOR_NICHE_TEMPLATES[key];
  }
  return SPONSOR_NICHE_TEMPLATES[inferNicheFromCategory(company.category)];
}

export interface ParsedVideoEntry {
  url: string;
  kind: 'youtube' | 'vimeo' | 'direct' | 'external';
  embedUrl?: string;
  thumbnailUrl?: string;
  label: string;
}

export function parseSponsorVideoUrl(rawUrl: string): ParsedVideoEntry | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      url,
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      label: 'Vídeo YouTube',
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return {
      url,
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      label: 'Vídeo Vimeo',
    };
  }

  // Direct HTML5 playable video (Vercel Blob / MP4 / WebM / MOV / OGG / data:video)
  if (
    /^data:video\//i.test(url) ||
    /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(url) ||
    url.includes('.public.blob.vercel-storage.com')
  ) {
    return {
      url,
      kind: 'direct',
      label: 'Vídeo',
    };
  }

  return {
    url,
    kind: 'external',
    label: 'Vídeo externo',
  };
}
