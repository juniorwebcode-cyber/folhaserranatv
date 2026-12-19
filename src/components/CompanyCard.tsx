import React from 'react';
import {
  Award,
  BedDouble,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Instagram,
  Laptop,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Play,
  Scissors,
  ShoppingBag,
  Sparkles,
  Star,
  Stethoscope,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import {
  parseSponsorVideoUrl,
  resolveSponsorTemplate,
  type SponsorNicheId,
} from '../data/sponsorTemplates';
import type { Company } from '../types/portal';

interface CompanyCardProps {
  company: Company;
  onSelect: (company: Company, initialPhotoIndex?: number) => void;
  onTrackAction?: (company: Company) => void;
}

export function getCompanyPhotos(company: Company): string[] {
  const raw = [company.coverUrl, ...(company.galleryUrls || [])]
    .map((url) => (typeof url === 'string' ? url.trim() : ''))
    .filter(Boolean);
  return Array.from(new Set(raw));
}

export function getCompanyVideos(company: Company): string[] {
  const raw = (company.videoUrls || [])
    .map((url) => (typeof url === 'string' ? url.trim() : ''))
    .filter(Boolean);
  return Array.from(new Set(raw));
}

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function NicheIcon({
  niche,
  className = 'w-3.5 h-3.5',
}: {
  niche: SponsorNicheId;
  className?: string;
}) {
  switch (niche) {
    case 'restaurante':
      return <UtensilsCrossed className={className} />;
    case 'informatica':
      return <Laptop className={className} />;
    case 'oficina':
      return <Wrench className={className} />;
    case 'clinica':
      return <Stethoscope className={className} />;
    case 'pousada':
      return <BedDouble className={className} />;
    case 'beleza':
      return <Scissors className={className} />;
    case 'varejo':
      return <ShoppingBag className={className} />;
    default:
      return <Briefcase className={className} />;
  }
}

export const CompanyCard: React.FC<CompanyCardProps> = ({
  company,
  onSelect,
  onTrackAction,
}) => {
  const template = resolveSponsorTemplate(company);
  const photos = getCompanyPhotos(company);
  const videos = getCompanyVideos(company)
    .map((url) => parseSponsorVideoUrl(url))
    .filter(Boolean);
  const heroPhoto = photos[0];
  const extraThumbPhotos = photos.slice(1, 5);
  const hiddenExtraPhotos = Math.max(0, photos.length - 5);

  const availableMenuItems = (company.menuItems || []).filter(
    (item) => item && item.name && item.available !== false
  );
  const previewMenuItems = availableMenuItems.slice(0, 3);
  const hasMenuOrCatalog = availableMenuItems.length > 0 || Boolean(company.menuUrl?.trim());
  const highlights = (company.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 4);

  const routeHref =
    company.googleMapsUrl ||
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      company.latitude && company.longitude
        ? `${company.latitude},${company.longitude}`
        : `${company.name} ${company.address || ''} ${company.city || 'Iracema CE'}`
    )}`;

  const instagramHandle = company.instagram?.trim()
    ? company.instagram.trim().startsWith('@')
      ? company.instagram.trim()
      : `@${company.instagram.trim()}`
    : '';

  const isServiceTable =
    template.id === 'informatica' ||
    template.id === 'oficina' ||
    template.id === 'clinica' ||
    template.id === 'beleza' ||
    template.id === 'geral';

  return (
    <article
      onClick={() => onSelect(company, 0)}
      className={`cursor-pointer bg-white border transition-all flex flex-col justify-between group ${
        company.isSponsor
          ? 'border-[#006a4f] ring-1 ring-[#006a4f]/20 hover:shadow-md'
          : 'border-stone-200 hover:border-[#006a4f]'
      }`}
    >
      <div>
        {/* 1. Hero Photographic Cover + Multi-Photo Mosaic Strip */}
        <div className="relative h-52 bg-[#07110b] overflow-hidden border-b border-stone-200">
          {heroPhoto ? (
            <img
              src={heroPhoto}
              alt={company.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#07110b] via-[#0f2f1e] to-[#006a4f] flex items-center justify-center px-6">
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 mx-auto rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-200">
                  <NicheIcon niche={template.id} className="w-6 h-6" />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-100">
                  {company.category}
                </p>
              </div>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

          {/* Top badges */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-1.5">
              {company.isSponsor && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#07110b]/90 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold uppercase tracking-wider shadow-sm">
                  <Award className="w-3 h-3 text-[#ff5200]" />
                  Patrocinador
                </span>
              )}
              {company.featured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ff5200] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                  <Star className="w-3 h-3 fill-white" />
                  Destaque
                </span>
              )}
            </div>

            {videos.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-black/75 border border-white/25 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                <Play className="w-2.5 h-2.5 fill-[#ff5200] text-[#ff5200]" />
                {videos.length} {videos.length === 1 ? 'vídeo' : 'vídeos'}
              </span>
            )}
          </div>

          {/* Crisp bottom media & catalog counts */}
          <div className="absolute bottom-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-white">
            <span className="truncate text-white/95">
              {[company.neighborhood, company.city || 'Iracema — CE'].filter(Boolean).join(' · ')}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {photos.length > 0 && (
                <span className="inline-flex items-center gap-1 bg-black/65 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold">
                  <Camera className="w-3 h-3 text-emerald-300" />
                  {photos.length}
                </span>
              )}
              {availableMenuItems.length > 0 && (
                <span className="inline-flex items-center gap-1 bg-[#006a4f]/95 px-2 py-0.5 text-[10px] font-bold">
                  <NicheIcon niche={template.id} className="w-3 h-3 text-amber-200" />
                  {availableMenuItems.length} {template.shortLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mini Extra Photo Strip when advertiser has multiple photos */}
        {extraThumbPhotos.length > 0 && (
          <div className="grid grid-cols-4 gap-1 p-1.5 bg-stone-100 border-b border-stone-200">
            {extraThumbPhotos.map((photoUrl, idx) => {
              const absolutePhotoIdx = idx + 1;
              const isLastWithMore = idx === extraThumbPhotos.length - 1 && hiddenExtraPhotos > 0;
              return (
                <button
                  key={`${company.id || company.slug}-thumb-${idx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(company, absolutePhotoIdx);
                  }}
                  aria-label={`Ver foto ${absolutePhotoIdx + 1} de ${company.name}`}
                  className="relative h-14 overflow-hidden bg-stone-200 focus:outline-none focus:ring-2 focus:ring-[#006a4f]"
                >
                  <img
                    src={photoUrl}
                    alt={`${company.name} — foto ${absolutePhotoIdx + 1}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                  {isLastWithMore && (
                    <span className="absolute inset-0 bg-black/60 text-white text-xs font-bold flex items-center justify-center">
                      +{hiddenExtraPhotos}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Advertiser Header, Metadata & Rich Description */}
        <div className="p-5 space-y-3.5">
          <div className="flex items-start gap-3.5">
            <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-2 flex items-center justify-center shrink-0 shadow-xs">
              {company.logoUrl ? (
                <img
                  src={company.logoUrl}
                  alt={`Logo ${company.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="font-editorial text-xl font-bold text-[#006a4f]">
                  {company.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006a4f] max-w-full">
                <NicheIcon niche={template.id} className="w-3.5 h-3.5 shrink-0 text-[#ff5200]" />
                <span className="truncate">{company.category}</span>
              </div>
              <h3 className="font-editorial text-lg font-bold text-[#111111] group-hover:text-[#006a4f] leading-snug line-clamp-2 transition-colors mt-0.5">
                {company.name}
              </h3>
            </div>
          </div>

          {company.description && (
            <p className="text-[13px] text-[#1A1A1A] leading-relaxed line-clamp-2">
              {company.description}
            </p>
          )}

          {/* Niche Trust Highlights */}
          {highlights.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
              {highlights.map((tag, i) => (
                <span
                  key={`${company.id || company.slug}-hl-${i}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#006a4f]"
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Structured Contact & Hours */}
          <div className="space-y-1.5 text-xs text-zinc-800 font-medium pt-0.5">
            {company.address && (
              <p className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#006a4f] shrink-0 mt-0.5" />
                <span className="line-clamp-1">
                  {company.address}
                  {company.reference ? ` (${company.reference})` : ''}
                </span>
              </p>
            )}
            {company.hours && (
              <p className="flex items-start gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#ff5200] shrink-0 mt-0.5" />
                <span className="line-clamp-1">{company.hours}</span>
              </p>
            )}
            {(company.phone || company.whatsapp || instagramHandle) && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-700">
                {(company.phone || company.whatsapp) && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#006a4f] shrink-0" />
                    <span>{company.phone || company.whatsapp}</span>
                  </span>
                )}
                {instagramHandle && (
                  <span className="inline-flex items-center gap-1 text-[#1A1A1A]">
                    <Instagram className="w-3.5 h-3.5 text-[#c83e00] shrink-0" />
                    <span>{instagramHandle}</span>
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Active Promotion Highlight */}
          {company.promotions && (
            <div className="bg-orange-50/90 border border-orange-200 px-3 py-2 space-y-0.5">
              <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#c83e00]">
                <Sparkles className="w-3 h-3" />
                Promoção Ativa
              </p>
              <p className="text-xs font-medium text-[#111111] line-clamp-2">
                {company.promotions}
              </p>
            </div>
          )}

          {/* 3. Niche-Aware Preview: Restaurant Menu OR Service Table OR Product Catalog */}
          {hasMenuOrCatalog ? (
            <div className="bg-[#F9F9F8] border border-stone-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006a4f] truncate">
                  <NicheIcon niche={template.id} className="w-3.5 h-3.5 shrink-0 text-[#ff5200]" />
                  <span className="truncate">{company.menuTitle?.trim() || template.sectionTitle}</span>
                </span>
                {availableMenuItems.length > 0 && (
                  <span className="text-[10px] font-mono-tabular font-bold text-zinc-700 shrink-0">
                    {availableMenuItems.length} {availableMenuItems.length === 1 ? 'item' : 'itens'}
                  </span>
                )}
              </div>

              {previewMenuItems.length > 0 ? (
                <div className={isServiceTable ? 'divide-y divide-stone-200' : 'space-y-1.5'}>
                  {previewMenuItems.map((item) => (
                    <div
                      key={item.id || item.name}
                      className={`flex items-start justify-between gap-2 text-xs ${
                        isServiceTable ? 'py-1.5 first:pt-0.5 last:pb-0.5' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111111] truncate">{item.name}</p>
                        {item.durationOrUnit && (
                          <p className="text-[10px] text-zinc-600 truncate">
                            {item.durationOrUnit}
                          </p>
                        )}
                      </div>
                      <span className="font-mono-tabular font-bold text-[#006a4f] shrink-0 text-right">
                        {item.price > 0 ? formatCurrencyBRL(item.price) : 'Consulte'}
                      </span>
                    </div>
                  ))}
                  {availableMenuItems.length > previewMenuItems.length && (
                    <p className="text-[11px] font-semibold text-[#c83e00] pt-1">
                      + {availableMenuItems.length - previewMenuItems.length}{' '}
                      {isServiceTable
                        ? 'serviços na tabela completa'
                        : 'opções no catálogo completo'}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-[#006a4f] shrink-0" />
                  {template.sectionTitle} disponível para consulta
                </p>
              )}
            </div>
          ) : company.services ? (
            <div className="bg-[#F9F9F8] border border-stone-200 p-3 space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                Serviços & Diferenciais
              </span>
              <p className="text-xs text-zinc-800 line-clamp-2">{company.services}</p>
            </div>
          ) : null}
        </div>
      </div>

      {/* 4. Robust Footer Action Bar */}
      <div className="px-5 py-3.5 border-t border-stone-200 bg-stone-50/90 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#006a4f] group-hover:underline truncate">
          {hasMenuOrCatalog || videos.length > 0
            ? template.viewCardCta
            : photos.length > 1
            ? 'Ver galeria e detalhes →'
            : 'Ver vitrine completa →'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={routeHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Traçar rota para ${company.name}`}
            title="Traçar rota no Google Maps"
            className="inline-flex items-center justify-center p-2 border border-stone-300 bg-white hover:border-[#ff5200] hover:text-[#ff5200] text-zinc-700 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
          </a>

          {company.whatsapp && (
            <a
              href={`https://wa.me/${company.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                `Olá ${company.name}, vi sua empresa em destaque no Guia Comercial da Folha Serrana TV!`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                onTrackAction?.(company);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          )}
        </div>
      </div>
    </article>
  );
};
