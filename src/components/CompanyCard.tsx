import React from 'react';
import {
  Camera,
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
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

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export const CompanyCard: React.FC<CompanyCardProps> = ({
  company,
  onSelect,
  onTrackAction,
}) => {
  const photos = getCompanyPhotos(company);
  const heroPhoto = photos[0];
  const extraThumbPhotos = photos.slice(1, 5);
  const hiddenExtraPhotos = Math.max(0, photos.length - 5);

  const availableMenuItems = (company.menuItems || []).filter(
    (item) => item && item.name && item.available !== false
  );
  const previewMenuItems = availableMenuItems.slice(0, 3);
  const hasMenuOrCatalog = availableMenuItems.length > 0 || Boolean(company.menuUrl?.trim());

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

  return (
    <article
      onClick={() => onSelect(company, 0)}
      className="cursor-pointer bg-white border border-stone-200 hover:border-[#006a4f] transition-colors flex flex-col justify-between group"
    >
      <div>
        {/* 1. Hero Photographic Cover + Multi-Photo Mosaic Strip */}
        <div className="relative h-48 bg-[#07110b] overflow-hidden border-b border-stone-200">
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
              <div className="text-center">
                <span className="font-editorial text-4xl font-bold text-white/25 tracking-wider">
                  {company.name.slice(0, 2).toUpperCase()}
                </span>
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-200/80 mt-1">
                  {company.category}
                </p>
              </div>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none" />

          {company.featured && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 bg-[#ff5200] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
              <Star className="w-3 h-3 fill-white" />
              Destaque
            </span>
          )}

          {/* Crisp bottom-right media & menu counts */}
          <div className="absolute bottom-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-white">
            <span className="truncate text-white/90">
              {[company.neighborhood, company.city || 'Iracema — CE'].filter(Boolean).join(' · ')}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {photos.length > 0 && (
                <span className="inline-flex items-center gap-1 bg-black/65 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold">
                  <Camera className="w-3 h-3 text-emerald-300" />
                  {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
                </span>
              )}
              {availableMenuItems.length > 0 && (
                <span className="inline-flex items-center gap-1 bg-[#006a4f]/90 px-2 py-0.5 text-[10px] font-bold">
                  <UtensilsCrossed className="w-3 h-3 text-amber-200" />
                  {availableMenuItems.length} itens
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
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#006a4f] truncate">
                {[company.category, company.neighborhood].filter(Boolean).join(' · ')}
              </div>
              <h3 className="font-editorial text-lg font-bold text-[#111111] group-hover:text-[#006a4f] leading-snug line-clamp-2 transition-colors mt-0.5">
                {company.name}
              </h3>
            </div>
          </div>

          {company.description && (
            <p className="text-[13px] text-[#1A1A1A] leading-relaxed line-clamp-3">
              {company.description}
            </p>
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

          {/* 3. Digital Menu / Catalog Preview directly inside the card */}
          {hasMenuOrCatalog ? (
            <div className="bg-stone-50 border border-stone-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  {company.menuTitle?.trim() || 'Cardápio & Catálogo'}
                </span>
                {availableMenuItems.length > 0 && (
                  <span className="text-[10px] font-mono-tabular font-bold text-zinc-700">
                    {availableMenuItems.length} {availableMenuItems.length === 1 ? 'item' : 'itens'}
                  </span>
                )}
              </div>

              {previewMenuItems.length > 0 ? (
                <div className="space-y-1.5">
                  {previewMenuItems.map((item) => (
                    <div
                      key={item.id || item.name}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-[#1A1A1A] truncate">{item.name}</span>
                      <span className="font-mono-tabular font-bold text-[#006a4f] shrink-0">
                        {item.price > 0 ? formatCurrencyBRL(item.price) : 'Consulte'}
                      </span>
                    </div>
                  ))}
                  {availableMenuItems.length > previewMenuItems.length && (
                    <p className="text-[11px] font-semibold text-[#c83e00] pt-0.5">
                      + {availableMenuItems.length - previewMenuItems.length} opções no cardápio completo
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs font-medium text-zinc-700 flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-[#006a4f] shrink-0" />
                  Catálogo / Cardápio digital disponível para consulta
                </p>
              )}
            </div>
          ) : company.services ? (
            <div className="bg-stone-50 border border-stone-200 p-3 space-y-1">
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
        <span className="text-xs font-bold text-[#006a4f] group-hover:underline">
          {hasMenuOrCatalog
            ? 'Ver fotos e cardápio →'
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
