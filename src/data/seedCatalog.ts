import type {
  Banner,
  Category,
  ClassifiedAd,
  Company,
  JobVacancy,
  MenuItem,
  NewsArticle,
  Plan,
  PortalSettings,
  PublicService,
  RadioProgram,
  RadioSettings,
  Restaurant,
  SocialLink,
  TourismSpot,
  VideoItem,
} from '../types/portal';

const NOW = new Date().toISOString();
const SEED_BASE_MS = Date.UTC(2026, 11, 1, 12, 0, 0);
const seedNewsDate = (hoursBack: number) =>
  new Date(SEED_BASE_MS - hoursBack * 3600 * 1000).toISOString();

export const LEGACY_EMBLEM_LOGO_URL =
  'https://i.postimg.cc/1tw66PDG/Emblema-Verde-em-Espiral-3D.png';

export const PREV_3D_LOGO_URL =
  'https://i.postimg.cc/SsgmVSwz/Logo-3D-da-Folha-Serrana-TV.png';

export const OFFICIAL_LOGO_URL = '/logo-oficial-folha-serrana.png';

export function resolveBrandLogoUrl(url?: string): string {
  const clean = (url || '').trim();
  if (!clean || clean === LEGACY_EMBLEM_LOGO_URL || clean === PREV_3D_LOGO_URL) {
    return OFFICIAL_LOGO_URL;
  }
  return clean;
}

export const LEGACY_EMAIL = 'folhaserrana@hotmail.com';
export const OFFICIAL_EMAIL = 'contato@jornalfolhaserrana.com.br';

export const OFFICIAL_PIX_KEY = '43468730306';
export const OFFICIAL_PIX_HOLDER = 'Francisco Bezerra Filho';

export function resolveOfficialEmail(email?: string): string {
  const clean = (email || '').trim();
  if (!clean || clean.toLowerCase() === LEGACY_EMAIL) {
    return OFFICIAL_EMAIL;
  }
  return clean;
}

export function resolvePixKey(key?: string): string {
  const clean = (key || '').trim();
  return clean || OFFICIAL_PIX_KEY;
}

export function resolvePixHolder(holder?: string): string {
  const clean = (holder || '').trim();
  return clean || OFFICIAL_PIX_HOLDER;
}

export const DEFAULT_SETTINGS: PortalSettings = {
  id: 'default',
  siteName: 'Folha Serrana TV',
  slogan: 'UM CANAL A SERVIÇO DO POVO!',
  logoUrl: OFFICIAL_LOGO_URL,
  primaryColor: '#006a4f',
  darkColor: '#07110b',
  accentColor: '#ff5200',
  whatsapp: '(88) 9 8822-2140',
  email: OFFICIAL_EMAIL,
  pixKey: OFFICIAL_PIX_KEY,
  pixHolder: OFFICIAL_PIX_HOLDER,
  address: 'Iracema — Ceará · Vale do Jaguaribe',
  domain: 'https://jornalfolhaserrana.com.br',
  youtubeChannel: 'https://www.youtube.com/@FolhaSerranaTV',
  gaMeasurementId: '',
  searchConsoleCode: '',
  blobQuotaMb: 1024,
  updatedAt: NOW,
};

export const DEFAULT_RADIO_SETTINGS: RadioSettings = {
  id: 'default',
  stationName: 'Rádio Web Folha Serrana',
  streamUrl: 'https://stream.zeno.fm/6ghvx2nys4zuv',
  tagline: 'A voz de Iracema e do Vale do Jaguaribe — Ao Vivo 24h',
  logoUrl: OFFICIAL_LOGO_URL,
  isLive: true,
  currentProgram: 'Jornalismo & Informação Regional',
  currentHost: 'Repórter Francisco Filho',
  updatedAt: NOW,
};

export const DEFAULT_RADIO_PROGRAMS: RadioProgram[] = [
  {
    id: 'prog-1',
    title: 'Acorda Iracema',
    host: 'Repórter Francisco Filho',
    days: 'Segunda a Sexta',
    startTime: '06:00',
    endTime: '08:00',
    description: 'Primeiras notícias do município, previsão do tempo na serra, serviços e participação dos ouvintes.',
    active: true,
    createdAt: NOW,
  },
  {
    id: 'prog-2',
    title: 'Folha Serrana no Ar',
    host: 'Equipe Folha Serrana TV',
    days: 'Segunda a Sexta',
    startTime: '12:00',
    endTime: '13:30',
    description: 'Entrevistas ao vivo, reportagens do Vale do Jaguaribe, utilidade pública e destaques do Ceará.',
    active: true,
    createdAt: NOW,
  },
  {
    id: 'prog-3',
    title: 'Sertão, Cultura & Forró',
    host: 'Programação Musical',
    days: 'Todos os dias',
    startTime: '18:00',
    endTime: '22:00',
    description: 'Seleção musical nordestina valorizando os artistas de Iracema e da região jaguaribana.',
    active: true,
    createdAt: NOW,
  },
];

export const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'social-instagram',
    platform: 'instagram',
    label: 'Instagram Oficial',
    url: 'https://www.instagram.com/folhaserranatv/',
    handle: '@folhaserranatv',
    active: true,
    updatedAt: NOW,
  },
  {
    id: 'social-facebook',
    platform: 'facebook',
    label: 'Facebook Oficial',
    url: 'https://www.facebook.com/folhaserranatv',
    handle: '/folhaserranatv',
    active: true,
    updatedAt: NOW,
  },
  {
    id: 'social-youtube',
    platform: 'youtube',
    label: 'YouTube Folha Serrana TV',
    url: 'https://www.youtube.com/@FolhaSerranaTV',
    handle: '@FolhaSerranaTV',
    active: true,
    updatedAt: NOW,
  },
  {
    id: 'social-whatsapp',
    platform: 'whatsapp',
    label: 'WhatsApp da Redação',
    url: 'https://wa.me/5588988222140',
    handle: '(88) 9 8822-2140',
    active: true,
    updatedAt: NOW,
  },
  {
    id: 'social-site',
    platform: 'site',
    label: 'Portal Oficial',
    url: 'https://jornalfolhaserrana.com.br',
    handle: 'jornalfolhaserrana.com.br',
    active: true,
    updatedAt: NOW,
  },
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-iracema', name: 'Iracema', slug: 'iracema', type: 'news', active: true, order: 1, createdAt: NOW },
  { id: 'cat-ceara', name: 'Ceará', slug: 'ceara', type: 'news', active: true, order: 2, createdAt: NOW },
  { id: 'cat-brasil', name: 'Brasil', slug: 'brasil', type: 'news', active: true, order: 3, createdAt: NOW },
  { id: 'cat-politica', name: 'Política', slug: 'politica', type: 'news', active: true, order: 4, createdAt: NOW },
  { id: 'cat-policia', name: 'Polícia', slug: 'policia', type: 'news', active: true, order: 5, createdAt: NOW },
  { id: 'cat-agricultura', name: 'Agricultura', slug: 'agricultura', type: 'news', active: true, order: 6, createdAt: NOW },
  { id: 'cat-saude', name: 'Saúde', slug: 'saude', type: 'news', active: true, order: 7, createdAt: NOW },
  { id: 'cat-educacao', name: 'Educação', slug: 'educacao', type: 'news', active: true, order: 8, createdAt: NOW },
  { id: 'cat-esportes', name: 'Esportes', slug: 'esportes', type: 'news', active: true, order: 9, createdAt: NOW },
  { id: 'cat-cultura', name: 'Cultura', slug: 'cultura', type: 'news', active: true, order: 10, createdAt: NOW },
];

export const DEFAULT_NEWS: NewsArticle[] = [
  {
    id: 'news-1',
    title: 'Serra dos Bastiões e estradas vicinais recebem atenção para impulsionar turismo e escoamento em Iracema',
    slug: 'serra-dos-bastioes-estradas-impulsionam-turismo-iracema',
    summary:
      'Região serrana de Iracema concentra potencial ecológico, produção agrícola familiar e novos roteiros de visitação no Vale do Jaguaribe.',
    content: `A Serra dos Bastiões segue como um dos principais patrimônios naturais e econômicos de Iracema, no interior do Ceará. Moradores das comunidades rurais e empreendedores locais destacam a importância da manutenção dos acessos para facilitar o transporte da produção agrícola e receber visitantes interessados em trilhas, mirantes e gastronomia sertaneja.

Com clima ameno nas áreas mais altas e forte identidade comunitária, a serra reúne propriedades familiares, reservatórios hídricos e pontos de contemplação que movimentam o comércio da sede municipal nos fins de semana.

A redação da Folha Serrana TV acompanha continuamente as demandas da população, os investimentos em infraestrutura rural e o calendário cultural das localidades serranas.`,
    category: 'Iracema',
    author: 'Repórter Francisco Filho — Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
    coverCaption: 'Vista panorâmica da cidade e da Serra dos Bastiões em Iracema, Ceará.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: true,
    breaking: true,
    seoTitle: 'Serra dos Bastiões e desenvolvimento rural em Iracema-CE',
    seoDescription: 'Acompanhe as notícias de Iracema, Serra dos Bastiões e Vale do Jaguaribe na Folha Serrana TV.',
    views: 1420,
    publishedAt: seedNewsDate(0),
    createdAt: seedNewsDate(0),
    updatedAt: seedNewsDate(0),
  },
  {
    id: 'news-2',
    title: 'Agricultura familiar do Vale do Jaguaribe reforça irrigação e diversificação de culturas no campo',
    slug: 'agricultura-familiar-vale-do-jaguaribe-irrigacao',
    summary:
      'Produtores rurais apostam em manejo sustentável de água e assistência técnica para fortalecer a renda das famílias produtoras.',
    content: `Produtores de Iracema e municípios vizinhos do Vale do Jaguaribe têm ampliado o uso de técnicas de irrigação localizada e diversificação de lavouras para garantir estabilidade ao longo do ano.

Hortaliças, fruticultura, milho e feijão abastecem feiras livres locais e programas de aquisição de alimentos, fortalecendo a segurança alimentar e a economia solidária no campo cearense.`,
    category: 'Agricultura',
    author: 'Repórter Francisco Filho — Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/news_agro_jaguaribe_1797002067139.jpg',
    coverCaption: 'Agricultura irrigada fortalece famílias produtoras no Vale do Jaguaribe.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: true,
    seoTitle: 'Agricultura familiar e irrigação no Vale do Jaguaribe',
    seoDescription: 'Produtores rurais de Iracema e região investem em tecnologia hídrica e diversificação agrícola.',
    views: 980,
    publishedAt: seedNewsDate(1),
    createdAt: seedNewsDate(1),
    updatedAt: seedNewsDate(1),
  },
  {
    id: 'news-3',
    title: 'Serviços públicos municipais ampliam atendimento ao cidadão em Saúde, Educação e Assistência Social',
    slug: 'servicos-publicos-ampliam-atendimento-saude-educacao-ceara',
    summary:
      'Confira os canais de atendimento, unidades básicas de saúde, escolas e telefones úteis disponíveis para a população de Iracema.',
    content: `O acesso rápido às informações sobre serviços públicos essenciais é prioridade para o dia a dia das famílias de Iracema. Na seção de Utilidade Pública da Folha Serrana TV, o morador encontra horários, endereços e contatos de unidades de saúde, escolas, farmácias e órgãos de atendimento.

Acompanhe também pelos nossos canais no rádio e na Web TV os comunicados oficiais de campanhas de vacinação, calendários escolares e atendimentos itinerantes.`,
    category: 'Saúde',
    author: 'Repórter Francisco Filho — Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/news_civic_center_1797002066479.jpg',
    coverCaption: 'Centro de serviços e atendimento cívico no Ceará.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: true,
    seoTitle: 'Atendimento em Saúde e utilidade pública em Iracema',
    seoDescription: 'Guia de serviços públicos, emergências e atendimento em Saúde em Iracema-CE.',
    views: 845,
    publishedAt: seedNewsDate(2),
    createdAt: seedNewsDate(2),
    updatedAt: seedNewsDate(2),
  },
  {
    id: 'news-4',
    title: 'Rádio Web e Web TV Folha Serrana conectam Iracema e o Ceará com jornalismo comunitário em tempo real',
    slug: 'radio-web-e-web-tv-folha-serrana-conectam-iracema',
    summary:
      'Transmissão digital 24 horas pelo portal e integração com o YouTube levam informação, música e voz da comunidade para todo o mundo.',
    content: `Com programação diária na Rádio Web Folha Serrana e reportagens em vídeo no canal @FolhaSerranaTV, o portal consolida um ecossistema de comunicação regional comprometido com a verdade e com o serviço ao povo.

Os ouvintes podem acompanhar a transmissão contínua enquanto navegam pelas notícias, guia comercial, vagas de emprego e agenda cultural sem interrupções.`,
    category: 'Cultura',
    author: 'Repórter Francisco Filho — Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/studio_webtv_radio_1797002068116.jpg',
    coverCaption: 'Estúdio integrado de Web TV e Rádio Web.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: true,
    seoTitle: 'Rádio Web e Web TV Folha Serrana ao vivo 24h',
    seoDescription: 'Ouça a Rádio Web Folha Serrana e assista às reportagens do canal @FolhaSerranaTV.',
    views: 1120,
    publishedAt: seedNewsDate(3),
    createdAt: seedNewsDate(3),
    updatedAt: seedNewsDate(3),
  },
  {
    id: 'news-5',
    title: 'Reservatórios do Ceará mantêm monitoramento contínuo para segurança hídrica no Vale do Jaguaribe',
    slug: 'reservatorios-ceara-monitoramento-seguranca-hidrica-jaguaribe',
    summary:
      'Acompanhamento hidrológico orienta prefeituras, irrigantes e abastecimento urbano nas bacias do Médio e Alto Jaguaribe.',
    content: `O monitoramento diário do volume dos açudes e reservatórios estratégicos do Ceará segue no centro das atenções de gestores públicos e produtores do Vale do Jaguaribe.

Com foco no uso racional da água para consumo humano, dessedentação animal e agricultura irrigada, comitês de bacia reforçam a importância do acompanhamento transparente das cotas ao longo de todo o calendário climático.`,
    category: 'Ceará',
    author: 'Redação Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/turismo_acude_serra_1797002066531.jpg',
    coverCaption: 'Reservatório hídrico cercado por serras no interior do Ceará.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: false,
    seoTitle: 'Segurança hídrica e monitoramento no Ceará e Vale do Jaguaribe',
    seoDescription: 'Panorama do acompanhamento hídrico nos açudes da bacia jaguaribana.',
    views: 760,
    publishedAt: seedNewsDate(4),
    createdAt: seedNewsDate(4),
    updatedAt: seedNewsDate(4),
  },
  {
    id: 'news-6',
    title: 'Sessões legislativas debatem prioridades em infraestrutura urbana, feiras livres e transporte escolar',
    slug: 'sessoes-legislativas-debatem-infraestrutura-transporte-escolar',
    summary:
      'Pautas comunitárias encaminhadas por moradores de distritos rurais e bairros da sede concentram discussões de interesse público.',
    content: `Representantes comunitários e lideranças locais têm acompanhado as pautas voltadas à melhoria das vias urbanas, iluminação pública, apoio às feiras livres e manutenção das rotas de transporte escolar na zona rural.

A transparência nos encaminhamentos e a participação popular nas audiências públicas reforçam o compromisso com o controle social e a prestação de contas à população.`,
    category: 'Política',
    author: 'Redação Política — Folha Serrana TV',
    authorId: 'system',
    coverImageUrl: '/src/assets/images/news_civic_center_1797002066479.jpg',
    coverCaption: 'Prédio institucional e debate sobre políticas públicas regionais.',
    coverCredit: 'Folha Serrana TV',
    status: 'published',
    featured: false,
    seoTitle: 'Debate sobre infraestrutura e transporte escolar na região',
    seoDescription: 'Acompanhe os destaques políticos e demandas comunitárias de Iracema e região.',
    views: 690,
    publishedAt: seedNewsDate(5),
    createdAt: seedNewsDate(5),
    updatedAt: seedNewsDate(5),
  },
  {
    id: 'news-7',
    title: 'Escolas públicas do interior cearense ampliam projetos de leitura, robótica e preparação para o Enem',
    slug: 'escolas-publicas-ceara-projetos-leitura-robotica-enem',
    summary:
      'Iniciativas pedagógicas integradas aproximam estudantes da rede municipal e estadual de novas tecnologias e incentivo à leitura.',
    content: `Educadores do interior do Ceará destacam os resultados de oficinas de leitura, reforço em matemática e iniciação científica que preparam jovens da região para exames nacionais e formação técnica.

O envolvimento de famílias, professores e gestão escolar consolida avanços importantes na aprendizagem e na permanência dos estudantes em sala de aula.`,
    category: 'Educação',
    author: 'Redação Folha Serrana TV',
    authorId: 'system',
    status: 'published',
    featured: false,
    views: 540,
    publishedAt: seedNewsDate(6),
    createdAt: seedNewsDate(6),
    updatedAt: seedNewsDate(6),
  },
  {
    id: 'news-8',
    title: 'Campeonatos amadores movimentam estádios e arenas comunitárias entre distritos do Vale do Jaguaribe',
    slug: 'campeonatos-amadores-movimentam-estadios-vale-do-jaguaribe',
    summary:
      'Torneios de futebol de campo e futsal reúnem torcedores, atletas locais e fortalecem o esporte comunitário nos fins de semana.',
    content: `O esporte amador segue sendo um dos maiores pontos de encontro das famílias em Iracema e cidades vizinhas. Equipes da sede e das comunidades rurais disputam competições regionais que revelam jovens talentos e movimentam o comércio ao redor dos campos.

A Folha Serrana TV acompanha os placares, entrevistas com atletas e destaques das rodadas esportivas na programação da Rádio Web.`,
    category: 'Esportes',
    author: 'Esportes Folha Serrana TV',
    authorId: 'system',
    status: 'published',
    featured: false,
    views: 615,
    publishedAt: seedNewsDate(7),
    createdAt: seedNewsDate(7),
    updatedAt: seedNewsDate(7),
  },
  {
    id: 'news-9',
    title: 'Operações preventivas reforçam patrulhamento nas rodovias estaduais e orientam condutores no interior',
    slug: 'operacoes-preventivas-reforcam-patrulhamento-rodovias-interior',
    summary:
      'Ações educativas e fiscalização de trânsito buscam reduzir sinistros em trechos de acesso aos municípios jaguaribanos.',
    content: `Equipes de segurança viária e policiamento preventivo intensificam orientações aos motoristas e motociclistas que trafegam pelas rodovias de ligação entre Iracema, Pereiro, Ererê, Potiretama e Jaguaribe.

O uso obrigatório de capacete, respeito aos limites de velocidade e revisão periódica de freios e faróis estão entre as recomendações principais para viagens seguras.`,
    category: 'Polícia',
    author: 'Plantão Regional — Folha Serrana TV',
    authorId: 'system',
    status: 'published',
    featured: false,
    views: 710,
    publishedAt: seedNewsDate(8),
    createdAt: seedNewsDate(8),
    updatedAt: seedNewsDate(8),
  },
  {
    id: 'news-10',
    title: 'Programas nacionais de crédito rural e microempreendedorismo ampliam atendimento a pequenos negócios',
    slug: 'programas-nacionais-credito-rural-microempreendedorismo',
    summary:
      'Linhas voltadas a agricultores familiares e MEIs facilitam regularização fiscal, capital de giro e acesso a equipamentos.',
    content: `Empreendedores individuais e produtores rurais de todo o país contam com canais atualizados de orientação para formalização, emissão de notas e acesso a linhas de financiamento com taxas diferenciadas.

No comércio local de cidades do interior, a formalização amplia a capacidade de venda para órgãos públicos e melhora a competitividade de prestadores de serviço.`,
    category: 'Brasil',
    author: 'Economia & Brasil — Folha Serrana TV',
    authorId: 'system',
    status: 'published',
    featured: false,
    views: 530,
    publishedAt: seedNewsDate(9),
    createdAt: seedNewsDate(9),
    updatedAt: seedNewsDate(9),
  },
];

export const DEFAULT_TOURISM: TourismSpot[] = [
  {
    id: 'tour-1',
    name: 'Serra dos Bastiões',
    category: 'Serra',
    location: 'Zona Rural de Iracema — CE',
    description:
      'Formação serrana emblemática de Iracema, com trilhas ecológicas, mirantes naturais, clima ameno nas altitudes e comunidades tradicionais acolhedoras.',
    imageUrl: '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
    highlights: 'Mirantes naturais, caminhadas matinais, agricultura familiar e clima serrano.',
    status: 'active',
    createdAt: NOW,
  },
  {
    id: 'tour-2',
    name: 'Açude & Orla dos Bastiões',
    category: 'Açude',
    location: 'Iracema — Vale do Jaguaribe',
    description:
      'Espelho d’água cercado pelas elevações da serra, procurado para contemplação do pôr do sol, lazer familiar e culinária típica nas proximidades.',
    imageUrl: '/src/assets/images/turismo_acude_serra_1797002066531.jpg',
    highlights: 'Pôr do sol, fotografia de paisagem e áreas de convivência.',
    status: 'active',
    createdAt: NOW,
  },
];

export const DEFAULT_RESTAURANTS: Restaurant[] = [
  {
    id: 'rest-1',
    name: 'Sabor da Serra — Cozinha Regional',
    type: 'Restaurante',
    cuisine: 'Culinária Nordestina e Sertaneja',
    address: 'Centro, Iracema — CE',
    whatsapp: '5588988222140',
    hours: 'Terça a Domingo · 11h00 às 22h00',
    imageUrl: '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
    description: 'Pratos típicos preparados na hora com carne de sol, queijo coalho assado, baião de dois e macaxeira.',
    status: 'active',
    createdAt: NOW,
  },
];

export const DEFAULT_MENUS: MenuItem[] = [
  {
    id: 'menu-1',
    restaurantId: 'rest-1',
    restaurantName: 'Sabor da Serra — Cozinha Regional',
    name: 'Carne de Sol Completa na Brasa',
    category: 'Pratos Principais',
    description: 'Carne de sol macia acebolada, baião de dois, macaxeira cozida, queijo coalho e vinagrete (serve 2 pessoas).',
    price: 78.0,
    isCombo: true,
    imageUrl: '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
    available: true,
    createdAt: NOW,
  },
  {
    id: 'menu-2',
    restaurantId: 'rest-1',
    restaurantName: 'Sabor da Serra — Cozinha Regional',
    name: 'Espeto de Queijo Coalho com Mel de Engenho',
    category: 'Entradas',
    description: 'Queijo coalho artesanal grelhado na chapa com fio de mel de engenho.',
    price: 22.0,
    isCombo: false,
    available: true,
    createdAt: NOW,
  },
];

export const DEFAULT_PLANS: Plan[] = [
  {
    id: 'plan-essencial',
    name: 'Plano Essencial',
    slug: 'plano-essencial',
    price: 50,
    billingCycle: 'monthly',
    description: 'Presença oficial para divulgar sua empresa no Guia Comercial de Iracema.',
    features: [
      '1 anúncio no guia comercial',
      'Destaque por 30 dias',
      'Link para WhatsApp',
      '1 post nas redes sociais',
    ],
    active: true,
    highlighted: false,
    order: 1,
  },
  {
    id: 'plan-profissional',
    name: 'Plano Profissional',
    slug: 'plano-profissional',
    price: 100,
    billingCycle: 'monthly',
    description: 'Mais escolhido: destaque no guia comercial, banner rotativo e atendimento prioritário.',
    features: [
      'Anúncio em destaque no guia',
      'Banner rotativo no portal',
      '3 posts nas redes sociais',
      'Relatório mensal de alcance',
      'Atendimento prioritário Clara',
    ],
    active: true,
    highlighted: true,
    order: 2,
  },
  {
    id: 'plan-premium',
    name: 'Plano Premium',
    slug: 'plano-premium',
    price: 150,
    billingCycle: 'monthly',
    description: 'Visibilidade máxima com manchete em destaque no slide e vídeo institucional no portal.',
    features: [
      'Tudo do Plano Profissional',
      'Manchete em destaque no slide',
      'Vídeo institucional no portal',
      'Posts ilimitados nas redes',
      'Gerente de conta dedicado',
    ],
    active: true,
    highlighted: false,
    order: 3,
  },
];

export function resolvePortalPlans(plans?: Plan[] | null, allowEmpty = false): Plan[] {
  if (!Array.isArray(plans)) return DEFAULT_PLANS;
  if (plans.length === 0) return allowEmpty ? [] : DEFAULT_PLANS;
  const legacySignature = plans.every(
    (p) =>
      (p.id === 'plan-basico' && p.price === 99) ||
      (p.id === 'plan-destaque' && p.price === 199) ||
      (p.id === 'plan-premium' && p.price === 349) ||
      (p.id === 'plan-patrocinador' && p.price === 590) ||
      (p.id === 'plan-empresarial' && p.price === 890)
  );
  if (legacySignature) {
    return DEFAULT_PLANS;
  }
  return plans;
}

export const DEFAULT_PUBLIC_SERVICES: PublicService[] = [
  {
    id: 'srv-samu-192',
    name: 'SAMU 192',
    category: 'Hospital',
    phone: '192',
    address: 'Iracema — CE',
    hours: '24 horas · Ligação direta',
    notes: 'Atendimento médico de urgência e remoção.',
    mapUrl: 'https://www.google.com/maps/search/SAMU+Iracema+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-pm-190',
    name: 'Polícia Militar 190',
    category: 'Segurança',
    phone: '190',
    address: 'Iracema — CE',
    hours: '24 horas · Ligação direta',
    notes: 'Emergência, segurança e patrulhamento ostensivo.',
    mapUrl: 'https://www.google.com/maps/search/Pol%C3%ADcia+Militar+Iracema+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-bombeiros-193',
    name: 'Bombeiros 193',
    category: 'Segurança',
    phone: '193',
    address: 'Vale do Jaguaribe — CE',
    hours: '24 horas · Ligação direta',
    notes: 'Incêndios, resgates e acidentes de trânsito.',
    mapUrl: 'https://www.google.com/maps/search/Corpo+de+Bombeiros+Vale+do+Jaguaribe+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-hospitais-ceara',
    name: 'Hospitais do Ceará',
    category: 'Hospital',
    address: 'Hospital Regional Vale do Jaguaribe',
    hours: '24 horas',
    notes: 'Encontre o hospital mais próximo de você pelo mapa.',
    mapUrl: 'https://www.google.com/maps/search/Hospital+Regional+Vale+do+Jaguaribe+Limoeiro+do+Norte+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-pc-197',
    name: 'Polícia Civil 197',
    category: 'Segurança',
    phone: '197',
    address: 'Delegacia de Iracema — CE',
    hours: 'Plantão 24 horas',
    notes: 'Delegacia, boletins e ocorrências.',
    mapUrl: 'https://www.google.com/maps/search/Delegacia+de+Pol%C3%ADcia+Civil+Iracema+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-ubs-vacinacao',
    name: 'UBS e vacinação',
    category: 'Hospital',
    address: 'Unidades Básicas de Saúde — Iracema, CE',
    hours: 'Segunda a Sexta · 07h30 às 17h00',
    notes: 'Unidades Básicas de Saúde perto de você.',
    mapUrl: 'https://www.google.com/maps/search/UBS+Iracema+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-farmacias-24h',
    name: 'Farmácias 24h',
    category: 'Farmácia',
    address: 'Centro e bairros — Iracema, CE',
    hours: 'Plantão farmacêutico e atendimento diário',
    notes: 'Localize farmácias e drogarias na cidade.',
    mapUrl: 'https://www.google.com/maps/search/Farm%C3%A1cias+Iracema+CE',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-central-156',
    name: 'Central 156',
    category: 'Órgão Público',
    phone: '156',
    address: 'Governo do Estado do Ceará',
    hours: '24 horas · Atendimento ao cidadão',
    notes: 'Central de atendimento do Governo do Ceará.',
    isEmergency: true,
    active: true,
    createdAt: NOW,
  },
  {
    id: 'srv-redacao-fstv',
    name: 'Redação & Plantão Folha Serrana TV',
    category: 'Telefone Útil',
    phone: '(88) 9 8822-2140',
    address: 'Iracema — CE',
    hours: 'Segunda a Sábado · 07h00 às 19h00',
    notes: 'Envie denúncias, fotos, pautas comunitárias e comunicados pelo WhatsApp.',
    mapUrl: 'https://www.google.com/maps/search/Iracema+CE',
    isEmergency: false,
    active: true,
    createdAt: NOW,
  },
];

export const BUSINESS_CATEGORIES = [
  'Restaurantes e Lanchonetes',
  'Pousadas e Hospedagens',
  'Mercados e Supermercados',
  'Farmácias',
  'Clínicas e Consultórios',
  'Oficinas Mecânicas',
  'Autopeças',
  'Postos de Combustíveis',
  'Roupas e Calçados',
  'Material de Construção',
  'Informática e Tecnologia',
  'Internet e Provedores',
  'Salões de Beleza',
  'Padarias e Doces',
  'Transportes',
  'Serviços Gerais',
] as const;

const CATEGORY_ALIASES: Record<string, string[]> = {
  'restaurantes e lanchonetes': ['restaurantes', 'lanchonetes', 'bares'],
  'pousadas e hospedagens': ['pousadas', 'turismo'],
  'mercados e supermercados': ['mercados', 'supermercados'],
  'farmácias': ['farmacias'],
  'clínicas e consultórios': ['clínicas', 'clinicas'],
  'oficinas mecânicas': ['oficinas'],
  'autopeças': ['autopecas'],
  'postos de combustíveis': ['postos'],
  'roupas e calçados': ['lojas'],
  'material de construção': ['construção', 'construcao'],
  'informática e tecnologia': ['informática', 'informatica', 'tecnologia'],
  'internet e provedores': ['internet'],
  'salões de beleza': ['beleza'],
  'padarias e doces': ['padarias'],
  'transportes': ['transporte'],
  'serviços gerais': ['serviços', 'servicos'],
};

export function companyMatchesCategory(companyCat: string | undefined, selectedCat: string): boolean {
  if (!selectedCat || selectedCat === 'Todos' || selectedCat === 'Todas') return true;
  const c = (companyCat || '').trim().toLowerCase();
  const f = selectedCat.trim().toLowerCase();
  if (!c) return false;
  if (c === f) return true;
  const fAliases = CATEGORY_ALIASES[f] || [];
  if (fAliases.includes(c)) return true;
  const cAliases = CATEGORY_ALIASES[c] || [];
  if (cAliases.includes(f)) return true;
  return c.includes(f) || f.includes(c);
}

export const DEFAULT_COMPANIES: Company[] = [
  {
    id: 'comp-serra-verde',
    name: 'Supermercado Serra Verde',
    slug: 'supermercado-serra-verde',
    category: 'Mercados e Supermercados',
    description:
      'Hortifrúti fresco direto dos produtores da Serra dos Bastiões, açougue selecionado, padaria artesanal e entrega rápida em Iracema.',
    address: 'Av. Coronel José Nogueira, 450',
    neighborhood: 'Centro',
    city: 'Iracema — CE',
    zipCode: '62980-000',
    reference: 'Próximo ao Mercado Público Municipal',
    latitude: -5.8118,
    longitude: -38.3072,
    googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=-5.8118,-38.3072',
    phone: '(88) 9 8822-2140',
    whatsapp: '5588988222140',
    instagram: '@folhaserranatv',
    hours: 'Seg a Sáb · 07h00 às 20h00 | Dom · 07h00 às 13h00',
    logoUrl: '/logos/serra-verde.svg',
    coverUrl: '/src/assets/images/news_agro_jaguaribe_1797002067139.jpg',
    galleryUrls: [
      '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
      '/src/assets/images/turismo_acude_serra_1797002066531.jpg',
      '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
    ],
    menuTitle: 'Ofertas da Semana & Padaria',
    menuItems: [
      {
        id: 'sv-item-1',
        name: 'Cesta Hortifrúti da Serra (5kg)',
        category: 'Hortifrúti',
        description: 'Tomate, cebola, cheiro-verde, banana prata e macaxeira colhidos no dia.',
        price: 34.9,
        imageUrl: '/src/assets/images/news_agro_jaguaribe_1797002067139.jpg',
        available: true,
      },
      {
        id: 'sv-item-2',
        name: 'Carne de Sol Artesanal (kg)',
        category: 'Açougue',
        description: 'Corte selecionado maturado na serra, embalado a vácuo.',
        price: 42.5,
        imageUrl: '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
        available: true,
      },
      {
        id: 'sv-item-3',
        name: 'Kit Café Sertanejo (Pão + Queijo Coalho)',
        category: 'Padaria',
        description: '6 pães franceses quentinhos, 300g de queijo coalho regional e bolo de milho.',
        price: 22.0,
        available: true,
      },
    ],
    services: 'Compras pelo WhatsApp, entrega em domicílio na sede e distritos, aceitamos Pix e cartões.',
    promotions: 'Quarta e Sábado do Hortifrúti com ofertas especiais da agricultura familiar.',
    planId: 'plan-patrocinador',
    status: 'active',
    featured: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'comp-farmacia-sao-francisco',
    name: 'Farmácia São Francisco',
    slug: 'farmacia-sao-francisco-iracema',
    category: 'Farmácias',
    description:
      'Medicamentos éticos, genéricos, perfumaria completa, aferição de pressão arterial e atendimento farmacêutico de confiança.',
    address: 'Praça da Matriz, 120',
    neighborhood: 'Centro',
    city: 'Iracema — CE',
    zipCode: '62980-000',
    reference: 'Em frente à Igreja Matriz de Nossa Senhora da Conceição',
    latitude: -5.8125,
    longitude: -38.3065,
    googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=-5.8125,-38.3065',
    phone: '(88) 9 8822-2140',
    whatsapp: '5588988222140',
    hours: 'Todos os dias · 07h30 às 21h30',
    logoUrl: '/logos/farmacia-sao-francisco.svg',
    coverUrl: '/src/assets/images/news_civic_center_1797002066479.jpg',
    galleryUrls: [
      '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
      '/src/assets/images/studio_webtv_radio_1797002068116.jpg',
    ],
    menuTitle: 'Catálogo de Saúde & Serviços',
    menuItems: [
      {
        id: 'fsf-item-1',
        name: 'Aferição de Pressão & Glicemia Capilar',
        category: 'Serviços Farmacêuticos',
        description: 'Atendimento imediato com acompanhamento de farmacêutico responsável.',
        price: 15.0,
        available: true,
      },
      {
        id: 'fsf-item-2',
        name: 'Kit Cuidados Infantis & Higiene',
        category: 'Infantil',
        description: 'Fralda descartável pacote econômico + lenço umedecido + pomada protetora.',
        price: 59.9,
        available: true,
      },
      {
        id: 'fsf-item-3',
        name: 'Protetor Solar FPS 60 Toque Seco',
        category: 'Dermocosméticos',
        description: 'Proteção UVA/UVB resistente ao sol intenso do sertão cearense.',
        price: 49.9,
        available: true,
      },
    ],
    services: 'Delivery grátis na cidade, orientação farmacêutica, testes rápidos e linha infantil.',
    promotions: 'Descontos de até 40% em genéricos contínuos todas as semanas.',
    planId: 'plan-premium',
    status: 'active',
    featured: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'comp-sabor-sertao',
    name: 'Restaurante Sabor do Sertão',
    slug: 'restaurante-sabor-do-sertao',
    category: 'Restaurantes e Lanchonetes',
    description:
      'Culinária regional cearense preparada na brasa: carne de sol, baião de dois, panelada, galinha caipira e pratos executivos.',
    address: 'Rua Padre Cícero, 88',
    neighborhood: 'Centro',
    city: 'Iracema — CE',
    zipCode: '62980-000',
    reference: 'A 100m da subida da serra',
    latitude: -5.8105,
    longitude: -38.3088,
    googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=-5.8105,-38.3088',
    phone: '(88) 9 8822-2140',
    whatsapp: '5588988222140',
    instagram: '@sabordosertaoiracema',
    hours: 'Ter a Dom · 10h30 às 22h00',
    logoUrl: '/logos/sabor-sertao.svg',
    coverUrl: '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
    galleryUrls: [
      '/src/assets/images/turismo_acude_serra_1797002066531.jpg',
      '/src/assets/images/news_agro_jaguaribe_1797002067139.jpg',
      '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
    ],
    menuTitle: 'Cardápio Regional na Brasa',
    menuItems: [
      {
        id: 'ss-item-1',
        name: 'Carne de Sol na Brasa Completa (2 pessoas)',
        category: 'Pratos na Brasa',
        description: 'Acompanha baião de dois cremoso, macaxeira cozida na manteiga da terra, paçoca e vinagrete.',
        price: 78.0,
        imageUrl: '/src/assets/images/gastronomia_sertao_1797002066097.jpg',
        available: true,
      },
      {
        id: 'ss-item-2',
        name: 'Galinha Caipira ao Molho Pardo',
        category: 'Pratos Tradicionais',
        description: 'Receita serrana com pirão escaldado, arroz branco e cheiro-verde fresco.',
        price: 64.0,
        available: true,
      },
      {
        id: 'ss-item-3',
        name: 'Marmitex Executiva Serrana',
        category: 'Almoço Executivo',
        description: 'Carne de sol, frango assado ou bisteca com baião, feijão verde e salada.',
        price: 22.0,
        available: true,
      },
      {
        id: 'ss-item-4',
        name: 'Jarra de Suco Regional (Cajá / Goiaba / Acerola 1L)',
        category: 'Bebidas',
        description: 'Polpa natural gelada feita na hora.',
        price: 16.0,
        available: true,
      },
    ],
    services: 'Almoço executivo, marmitex, jantar regional na brasa e reservas para famílias.',
    promotions: 'Combo Carne de Sol Completa para 2 pessoas com suco regional aos fins de semana.',
    planId: 'plan-profissional',
    status: 'active',
    featured: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'comp-serrana-fibra',
    name: 'Serrana Fibra & Tecnologia',
    slug: 'serrana-fibra-tecnologia',
    category: 'Internet e Provedores',
    description:
      'Internet 100% fibra óptica de alta velocidade na cidade e zona rural de Iracema, assistência técnica e instalação de câmeras.',
    address: 'Rua 7 de Setembro, 215',
    neighborhood: 'Centro',
    city: 'Iracema — CE',
    zipCode: '62980-000',
    reference: 'Ao lado da agência dos Correios',
    latitude: -5.8132,
    longitude: -38.3079,
    googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=-5.8132,-38.3079',
    phone: '(88) 9 8822-2140',
    whatsapp: '5588988222140',
    hours: 'Seg a Sáb · 08h00 às 18h00',
    logoUrl: '/logos/serrana-fibra.svg',
    coverUrl: '/src/assets/images/studio_webtv_radio_1797002068116.jpg',
    galleryUrls: [
      '/src/assets/images/news_civic_center_1797002066479.jpg',
      '/src/assets/images/hero_iracema_serra_1797002065554.jpg',
    ],
    menuTitle: 'Planos de Fibra & Serviços',
    menuItems: [
      {
        id: 'sf-item-1',
        name: 'Plano Fibra Casa 300 Mega',
        category: 'Planos Residenciais',
        description: 'Wi-Fi Dual-Band incluso, instalação rápida na sede e comunidades.',
        price: 79.9,
        imageUrl: '/src/assets/images/studio_webtv_radio_1797002068116.jpg',
        available: true,
      },
      {
        id: 'sf-item-2',
        name: 'Plano Fibra Turbo 600 Mega + Wi-Fi 6',
        category: 'Ultra Velocidade',
        description: 'Ideal para streaming 4K, jogos online e múltiplas telas simultâneas.',
        price: 99.9,
        available: true,
      },
      {
        id: 'sf-item-3',
        name: 'Kit Instalação 4 Câmeras Full HD + Acesso Celular',
        category: 'Segurança Eletrônica',
        description: 'Monitoramento completo residencial ou comercial com instalação incluída.',
        price: 890.0,
        available: true,
      },
    ],
    services: 'Planos residenciais e empresariais, suporte técnico local no mesmo dia e Wi-Fi 6.',
    promotions: 'Instalação gratuita e roteador dual-band em comodato nos planos anuais.',
    planId: 'plan-empresarial',
    status: 'active',
    featured: true,
    createdAt: NOW,
    updatedAt: NOW,
  },
];
export const DEFAULT_VIDEOS: VideoItem[] = [
  {
    id: 'vid-default-1',
    title: 'Torre cai em Minas Gerais #shorts',
    description: 'Registro em vídeo no canal oficial @FolhaSerranaTV.',
    youtubeId: 'TwnvebnR8FA',
    youtubeUrl: 'https://www.youtube.com/watch?v=TwnvebnR8FA',
    thumbnailUrl: 'https://i.ytimg.com/vi/TwnvebnR8FA/hqdefault.jpg',
    category: 'recentes',
    featured: true,
    isLive: false,
    views: 1250,
    status: 'published',
    createdAt: '2026-12-10T14:37:55+00:00',
  },
  {
    id: 'vid-default-2',
    title: 'Quando | Francisco Filho #shorts',
    description: 'Conteúdo publicado por Francisco Filho na Folha Serrana TV.',
    youtubeId: 'tKHYKOIbzi8',
    youtubeUrl: 'https://www.youtube.com/watch?v=tKHYKOIbzi8',
    thumbnailUrl: 'https://i.ytimg.com/vi/tKHYKOIbzi8/hqdefault.jpg',
    category: 'recentes',
    featured: false,
    isLive: false,
    views: 840,
    status: 'published',
    createdAt: '2026-12-10T08:56:54+00:00',
  },
  {
    id: 'vid-default-3',
    title: 'Fala de Mim | Francisco Filho #shorts',
    description: 'Transmissão e destaques do canal @FolhaSerranaTV.',
    youtubeId: 'OyEooGpn7H4',
    youtubeUrl: 'https://www.youtube.com/watch?v=OyEooGpn7H4',
    thumbnailUrl: 'https://i.ytimg.com/vi/OyEooGpn7H4/hqdefault.jpg',
    category: 'recentes',
    featured: false,
    isLive: false,
    views: 910,
    status: 'published',
    createdAt: '2026-12-09T20:59:18+00:00',
  },
  {
    id: 'vid-default-4',
    title: 'Maluco eu Sou | Francisco Filho #shorts',
    description: 'Destaques e programação da Folha Serrana TV.',
    youtubeId: 'DMsnExnJpSI',
    youtubeUrl: 'https://www.youtube.com/watch?v=DMsnExnJpSI',
    thumbnailUrl: 'https://i.ytimg.com/vi/DMsnExnJpSI/hqdefault.jpg',
    category: 'recentes',
    featured: false,
    isLive: false,
    views: 720,
    status: 'published',
    createdAt: '2026-12-09T20:56:41+00:00',
  },
  {
    id: 'vid-default-5',
    title: 'Disponível | Francisco Filho #shorts',
    description: 'Canal oficial Folha Serrana TV — Um canal a serviço do povo!',
    youtubeId: '-MmJNPAYvB8',
    youtubeUrl: 'https://www.youtube.com/watch?v=-MmJNPAYvB8',
    thumbnailUrl: 'https://i.ytimg.com/vi/-MmJNPAYvB8/hqdefault.jpg',
    category: 'recentes',
    featured: false,
    isLive: false,
    views: 680,
    status: 'published',
    createdAt: '2026-12-09T20:54:19+00:00',
  },
];
export const DEFAULT_JOBS: JobVacancy[] = [
  {
    id: 'job-auxiliar-escritorio',
    title: 'Auxiliar de escritório — Comércio local',
    company: 'Comércio Local de Iracema',
    city: 'Iracema — CE',
    type: 'CLT',
    salary: 'A combinar',
    description: 'Atendimento ao público, emissão de notas fiscais, organização de documentos e suporte administrativo diário.',
    requirements: 'Ensino médio completo, informática básica e boa comunicação.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    views: 0,
    applicationsCount: 0,
    createdAt: NOW,
  },
  {
    id: 'job-motorista-caminhao',
    title: 'Motorista de caminhão — Transportadora',
    company: 'Transportadora Regional',
    city: 'Vale do Jaguaribe — CE',
    type: 'CLT',
    salary: 'Compatível com a categoria',
    description: 'Rotas de entrega e coleta de cargas entre municípios do Vale do Jaguaribe e Fortaleza.',
    requirements: 'CNH categorias C, D ou E ativa e experiência em rodovias.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    views: 0,
    applicationsCount: 0,
    createdAt: NOW,
  },
  {
    id: 'job-professora-fundamental',
    title: 'Professora de Ensino Fundamental',
    company: 'Rede Municipal · 20h',
    city: 'Iracema — CE',
    type: 'CLT',
    salary: 'Piso da categoria (20h)',
    description: 'Atuação nos anos iniciais do Ensino Fundamental em escola da rede municipal com planejamento pedagógico.',
    requirements: 'Licenciatura em Pedagogia ou área afim.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    views: 0,
    applicationsCount: 0,
    createdAt: NOW,
  },
  {
    id: 'job-tecnico-informatica',
    title: 'Técnico em informática — Provedor local',
    company: 'Provedor Local de Internet',
    city: 'Iracema — CE',
    type: 'PJ',
    salary: 'A combinar',
    description: 'Instalação e configuração de roteadores Wi-Fi, suporte técnico ao assinante e manutenção de redes fibra óptica.',
    requirements: 'Conhecimento em redes, fibra óptica e atendimento em campo.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    views: 0,
    applicationsCount: 0,
    createdAt: NOW,
  },
];

export const DEFAULT_CLASSIFIEDS: ClassifiedAd[] = [
  {
    id: 'class-cg-160',
    title: 'Vendo motocicleta Honda CG 160 — 2021',
    category: 'Veículos',
    price: 'R$ 8.500',
    city: 'Iracema — CE',
    description: 'Moto revisada, documentação em dia, pneus novos e ótimo estado de conservação.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    createdAt: NOW,
  },
  {
    id: 'class-casa-centro',
    title: 'Alugo casa de 2 quartos no Centro',
    category: 'Imóveis',
    price: 'R$ 900/mês',
    city: 'Iracema — CE',
    description: 'Casa ampla no Centro com 2 quartos, sala, cozinha americana, área de serviço e garagem.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    createdAt: NOW,
  },
  {
    id: 'class-trator-mf',
    title: 'Vendo trator Massey Ferguson usado',
    category: 'Agronegócio',
    price: 'Sob consulta',
    city: 'Iracema — CE',
    description: 'Trator revisado pronto para o trabalho no campo e preparo de solo na região serrana.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    createdAt: NOW,
  },
  {
    id: 'class-moveis-escritorio',
    title: 'Vendo móveis de escritório',
    category: 'Casa e escritório',
    price: 'R$ 1.200',
    city: 'Iracema — CE',
    description: 'Conjunto com mesa de atendimento, armário de arquivo e cadeiras giratórias em ótimo estado.',
    contact: '(88) 9 8822-2140',
    status: 'active',
    createdAt: NOW,
  },
];

export const DEFAULT_BANNERS: Banner[] = [];
