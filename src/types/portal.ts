// Synchronized with firebase-blueprint.json & firestore.rules

export const FIELD_LIMITS = {
  titleMax: 220,
  slugPattern: /^[a-z0-9-]+$/,
  summaryMax: 600,
  contentMax: 50000,
  seoTitleMax: 160,
  seoDescriptionMax: 320,
  shortNameMax: 140,
  descriptionMax: 2500,
  urlMax: 800,
} as const;

export type UserRole =
  | 'SUPERADMINISTRADOR'
  | 'EDITOR'
  | 'JORNALISTA'
  | 'COMERCIAL'
  | 'ANUNCIANTE';

export interface UserProfile {
  id?: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  active: boolean;
  mustChangePassword?: boolean;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoleDefinition {
  id?: string;
  name: UserRole;
  label: string;
  description?: string;
  updatedAt: string;
}

export interface PermissionRule {
  id?: string;
  role: UserRole;
  module: string;
  canRead: boolean;
  canWrite: boolean;
  canPublish: boolean;
  canDelete: boolean;
  updatedAt: string;
}

export interface NewsArticle {
  id?: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  category: string;
  author: string;
  authorId: string;
  coverImageUrl?: string;
  coverCaption?: string;
  coverCredit?: string;
  youtubeUrl?: string;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  featured: boolean;
  breaking?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  views: number;
  publishedAt?: string;
  scheduledFor?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id?: string;
  name: string;
  slug: string;
  description?: string;
  type: 'news' | 'business' | 'classified' | 'tourism';
  active: boolean;
  order: number;
  createdAt: string;
}

export type MediaCategory =
  | 'noticias'
  | 'capas'
  | 'galerias'
  | 'videos'
  | 'empresas'
  | 'logotipos'
  | 'turismo'
  | 'restaurantes'
  | 'cardapios'
  | 'banners'
  | 'publicidade'
  | 'documentos'
  | 'curriculos';

export interface MediaAsset {
  id?: string;
  originalName: string;
  storedName: string;
  url: string;
  mimeType: string;
  originalSize: number;
  finalSize: number;
  category: MediaCategory;
  visibility: 'public' | 'private';
  referenceId?: string;
  uploadedBy: string;
  status: 'active' | 'trash' | 'deleted';
  createdAt: string;
}

export interface VideoItem {
  id?: string;
  title: string;
  description?: string;
  youtubeUrl?: string;
  youtubeId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  category: 'recentes' | 'reportagens' | 'entrevistas' | 'programas' | 'ao_vivo' | 'playlists';
  featured: boolean;
  isLive: boolean;
  views: number;
  status: 'published' | 'draft';
  createdAt: string;
}

export interface RadioSettings {
  id?: string;
  stationName: string;
  streamUrl: string;
  tagline?: string;
  logoUrl?: string;
  isLive: boolean;
  currentProgram?: string;
  currentHost?: string;
  updatedAt: string;
}

export interface RadioProgram {
  id?: string;
  title: string;
  host: string;
  days: string;
  startTime: string;
  endTime: string;
  description?: string;
  active: boolean;
  createdAt: string;
}

export interface SocialLink {
  id?: string;
  platform: 'instagram' | 'facebook' | 'youtube' | 'whatsapp' | 'site';
  label: string;
  url: string;
  handle?: string;
  active: boolean;
  updatedAt: string;
}

export interface CompanyMenuItem {
  id: string;
  name: string;
  category?: string;
  description?: string;
  price: number;
  durationOrUnit?: string;
  badge?: string;
  imageUrl?: string;
  available?: boolean;
}

export interface Company {
  id?: string;
  name: string;
  slug: string;
  category: string;
  nicheTemplate?: string;
  description?: string;
  address?: string;
  city?: string;
  neighborhood?: string;
  zipCode?: string;
  reference?: string;
  latitude?: number;
  longitude?: number;
  googleMapsUrl?: string;
  phone?: string;
  whatsapp?: string;
  instagram?: string;
  hours?: string;
  logoUrl?: string;
  coverUrl?: string;
  galleryUrls?: string[];
  videoUrls?: string[];
  highlights?: string[];
  menuTitle?: string;
  menuUrl?: string;
  menuItems?: CompanyMenuItem[];
  services?: string;
  promotions?: string;
  planId?: string;
  ownerId?: string;
  isSponsor?: boolean;
  status: 'active' | 'pending' | 'inactive';
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Advertisement {
  id?: string;
  title: string;
  companyId?: string;
  companyName?: string;
  placement: 'topo' | 'home_destaque' | 'lateral' | 'noticia' | 'rodape' | 'patrocinador';
  imageUrl?: string;
  targetUrl?: string;
  impressions: number;
  clicks: number;
  status: 'active' | 'pending' | 'expired' | 'paused';
  expiresAt?: string;
  createdAt: string;
}

export interface Plan {
  id?: string;
  name: string;
  slug: string;
  price: number;
  billingCycle: 'monthly' | 'quarterly' | 'annual' | 'one_time';
  description?: string;
  features?: string[];
  active: boolean;
  highlighted?: boolean;
  order: number;
}

export interface Subscription {
  id?: string;
  companyName: string;
  contactEmail?: string;
  planId: string;
  planName: string;
  amount: number;
  status: 'active' | 'pending' | 'overdue' | 'canceled';
  ownerId?: string;
  nextBillingDate?: string;
  createdAt: string;
}

export interface Payment {
  id?: string;
  companyName: string;
  planName?: string;
  amount: number;
  method: 'pix' | 'boleto' | 'cartao';
  provider?: string;
  externalId?: string;
  status: 'approved' | 'pending' | 'refused' | 'refunded';
  ownerId?: string;
  paidAt?: string;
  createdAt: string;
}

export interface JobVacancy {
  id?: string;
  title: string;
  company: string;
  city: string;
  type: 'CLT' | 'Temporário' | 'Estágio' | 'Autônomo' | 'PJ';
  salary?: string;
  description?: string;
  requirements?: string;
  contact?: string;
  deadline?: string;
  status: 'active' | 'pending' | 'closed';
  views: number;
  applicationsCount: number;
  createdAt: string;
}

export interface Resume {
  id?: string;
  fullName: string;
  email?: string;
  phone?: string;
  city: string;
  objective?: string;
  experience?: string;
  education?: string;
  skills?: string;
  template: 'classico' | 'moderno' | 'executivo';
  ownerId?: string;
  pdfUrl?: string;
  createdAt: string;
}

export interface TourismSpot {
  id?: string;
  name: string;
  category: 'Serra' | 'Açude' | 'Balneário' | 'Trilha' | 'Comunidade' | 'Evento' | 'Cultura';
  location?: string;
  description?: string;
  imageUrl?: string;
  highlights?: string;
  status: 'active' | 'draft';
  createdAt: string;
}

export interface Restaurant {
  id?: string;
  name: string;
  type: 'Restaurante' | 'Lanchonete' | 'Pousada' | 'Bar' | 'Café';
  cuisine?: string;
  address?: string;
  whatsapp?: string;
  hours?: string;
  imageUrl?: string;
  description?: string;
  status: 'active' | 'pending';
  createdAt: string;
}

export interface MenuItem {
  id?: string;
  restaurantId: string;
  restaurantName?: string;
  name: string;
  category?: string;
  description?: string;
  price: number;
  isCombo?: boolean;
  imageUrl?: string;
  available: boolean;
  createdAt: string;
}

export interface ClassifiedAd {
  id?: string;
  title: string;
  category:
    | 'Imóveis'
    | 'Veículos'
    | 'Produtos'
    | 'Serviços'
    | 'Oportunidades'
    | 'Agronegócio'
    | 'Casa e escritório';
  price?: string;
  city?: string;
  description?: string;
  contact?: string;
  imageUrl?: string;
  status: 'active' | 'pending' | 'sold' | 'expired';
  createdAt: string;
}

export interface Banner {
  id?: string;
  title: string;
  slot: 'topo' | 'meio' | 'lateral' | 'rodape' | 'mobile';
  imageUrl?: string;
  targetUrl?: string;
  advertiser?: string;
  impressions: number;
  clicks: number;
  active: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'replied';
  createdAt: string;
}

export interface CommercialLead {
  id?: string;
  companyName: string;
  contactName: string;
  phone?: string;
  email?: string;
  interestedPlan?: string;
  stage: 'prospeccao' | 'visita' | 'proposta' | 'negociacao' | 'fechado' | 'perdido';
  notes?: string;
  nextFollowUp?: string;
  estimatedValue?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommentItem {
  id?: string;
  newsId: string;
  authorName: string;
  content: string;
  messageType?: 'Comentário' | 'Elogio' | 'Denúncia' | 'Sugestão' | 'Flagrante' | 'Relato';
  mediaName?: string;
  mediaUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface PublicService {
  id?: string;
  name: string;
  category: 'Hospital' | 'Escola' | 'Farmácia' | 'Órgão Público' | 'Segurança' | 'Comunicado' | 'Telefone Útil';
  phone?: string;
  address?: string;
  hours?: string;
  notes?: string;
  mapUrl?: string;
  isEmergency?: boolean;
  active: boolean;
  createdAt: string;
}

export interface PortalSettings {
  id?: string;
  siteName: string;
  slogan: string;
  logoUrl?: string;
  primaryColor?: string;
  darkColor?: string;
  accentColor?: string;
  whatsapp?: string;
  email?: string;
  pixKey?: string;
  pixHolder?: string;
  address?: string;
  domain?: string;
  youtubeChannel?: string;
  gaMeasurementId?: string;
  searchConsoleCode?: string;
  blobQuotaMb?: number;
  updatedAt: string;
}

export interface AuditLog {
  id?: string;
  actorEmail: string;
  actorId?: string;
  action: string;
  module: string;
  details?: string;
  severity: 'info' | 'warning' | 'security';
  createdAt: string;
}

export interface AnalyticsEvent {
  id?: string;
  eventType:
    | 'pageview'
    | 'radio_play'
    | 'radio_error'
    | 'tv_view'
    | 'banner_impression'
    | 'banner_click'
    | 'article_share';
  path: string;
  targetId?: string;
  device: 'desktop' | 'mobile' | 'tablet';
  source?: string;
  sessionId: string;
  durationSeconds?: number;
  createdAt: string;
}
