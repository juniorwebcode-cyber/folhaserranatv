import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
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
  X,
} from 'lucide-react';
import { CompanyLocationMap } from './CompanyLocationMap';
import { formatCurrencyBRL, getCompanyPhotos } from './CompanyCard';
import type { Company } from '../types/portal';

interface CompanyDetailModalProps {
  company: Company;
  initialPhotoIndex?: number;
  onClose: () => void;
  onTrackAction?: (company: Company) => void;
  onOpenFullGuide?: () => void;
}

export const CompanyDetailModal: React.FC<CompanyDetailModalProps> = ({
  company,
  initialPhotoIndex = 0,
  onClose,
  onTrackAction,
  onOpenFullGuide,
}) => {
  const photos = useMemo(() => getCompanyPhotos(company), [company]);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(() =>
    initialPhotoIndex >= 0 && initialPhotoIndex < photos.length ? initialPhotoIndex : 0
  );
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('Todos');

  const menuItems = useMemo(() => company.menuItems || [], [company.menuItems]);
  const menuCategories = useMemo(() => {
    const cats = Array.from(
      new Set(menuItems.map((item) => (item.category || '').trim()).filter(Boolean))
    );
    return ['Todos', ...cats];
  }, [menuItems]);

  const filteredMenuItems = useMemo(() => {
    if (menuCategoryFilter === 'Todos') return menuItems;
    return menuItems.filter((item) => (item.category || '').trim() === menuCategoryFilter);
  }, [menuItems, menuCategoryFilter]);

  const safePhotoIndex =
    photos.length === 0 ? 0 : ((activePhotoIdx % photos.length) + photos.length) % photos.length;
  const activePhoto = photos[safePhotoIndex];

  const cleanWhatsapp = (company.whatsapp || '').replace(/\D/g, '');
  const instagramHandle = company.instagram?.trim() || '';
  const instagramUrl = instagramHandle
    ? instagramHandle.startsWith('http')
      ? instagramHandle
      : `https://instagram.com/${instagramHandle.replace(/^@/, '')}`
    : '';

  const routeHref =
    company.googleMapsUrl ||
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      company.latitude && company.longitude
        ? `${company.latitude},${company.longitude}`
        : `${company.name} ${company.address || ''} ${company.city || 'Iracema CE'}`
    )}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-7 space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'LocalBusiness',
              name: company.name,
              description: company.description,
              telephone: company.phone || company.whatsapp,
              address: [company.address, company.neighborhood, company.city]
                .filter(Boolean)
                .join(', '),
            }),
          }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-stone-200 p-2 flex items-center justify-center shrink-0">
              {company.logoUrl ? (
                <img
                  src={company.logoUrl}
                  alt={`Logo ${company.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="font-editorial text-2xl font-bold text-[#006a4f]">
                  {company.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006a4f]">
                <span>{company.category}</span>
                {company.neighborhood && (
                  <span className="text-zinc-600 font-semibold">· {company.neighborhood}</span>
                )}
                {company.featured && (
                  <span className="inline-flex items-center gap-1 text-[#c83e00]">
                    · <Star className="w-3 h-3 fill-[#ff5200] text-[#ff5200]" /> Destaque
                  </span>
                )}
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111111] leading-tight mt-0.5">
                {company.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes da empresa"
            className="p-2 rounded-lg text-zinc-700 hover:bg-stone-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Multi-Photo Gallery Viewer */}
        {photos.length > 0 && (
          <div className="space-y-2.5">
            <div className="relative h-60 sm:h-80 rounded-xl overflow-hidden bg-stone-900 border border-stone-200">
              <img
                src={activePhoto}
                alt={`${company.name} — foto ${safePhotoIndex + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIdx((prev) => prev - 1)}
                    aria-label="Foto anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIdx((prev) => prev + 1)}
                    aria-label="Próxima foto"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-black/70 text-white px-2.5 py-1 rounded-md text-xs font-semibold">
                <Camera className="w-3.5 h-3.5 text-emerald-300" />
                {safePhotoIndex + 1} / {photos.length}
              </div>
            </div>

            {photos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {photos.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    aria-label={`Selecionar foto ${idx + 1}`}
                    className={`relative w-20 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                      idx === safePhotoIndex
                        ? 'border-[#006a4f] ring-2 ring-[#006a4f]/25'
                        : 'border-stone-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${company.name} miniatura ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Description & Active Promotion */}
        {company.description && (
          <p className="text-sm sm:text-[15px] text-[#1A1A1A] leading-relaxed">
            {company.description}
          </p>
        )}

        {company.promotions && (
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-1">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c83e00]">
              <Sparkles className="w-3.5 h-3.5" />
              Promoções Ativas
            </h3>
            <p className="text-sm text-[#111111] font-medium">{company.promotions}</p>
          </div>
        )}

        {/* Full Digital Menu / Product & Service Catalog */}
        {(menuItems.length > 0 || company.menuUrl) && (
          <section className="border border-stone-200 rounded-xl p-4 sm:p-5 bg-stone-50/70 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                  Catálogo & Preços Atualizados
                </p>
                <h3 className="font-editorial text-xl font-bold text-[#111111] flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-[#ff5200]" />
                  {company.menuTitle?.trim() || 'Cardápio & Catálogo Digital'}
                </h3>
              </div>

              {company.menuUrl && (
                <a
                  href={company.menuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-stone-300 hover:border-[#006a4f] text-[#006a4f] text-xs font-bold rounded-lg transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir Cardápio Completo / PDF
                </a>
              )}
            </div>

            {menuCategories.length > 2 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {menuCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMenuCategoryFilter(cat)}
                    className={`px-3 py-1 text-xs font-semibold border rounded-md transition-colors ${
                      menuCategoryFilter === cat
                        ? 'bg-[#006a4f] border-[#006a4f] text-white'
                        : 'bg-white border-stone-300 text-[#1A1A1A] hover:border-[#006a4f]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {filteredMenuItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredMenuItems.map((item) => {
                  const isAvailable = item.available !== false;
                  const itemOrderMsg = `Olá ${company.name}! Vi "${item.name}" (${
                    item.price > 0 ? formatCurrencyBRL(item.price) : 'sob consulta'
                  }) no seu perfil na Folha Serrana TV e gostaria de pedir/saber mais.`;
                  return (
                    <div
                      key={item.id || item.name}
                      className={`bg-white border border-stone-200 rounded-xl p-3 flex gap-3 justify-between ${
                        !isAvailable ? 'opacity-65' : ''
                      }`}
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-lg object-cover bg-stone-100 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          {item.category && (
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                              {item.category}
                            </span>
                          )}
                          <h4 className="font-editorial text-sm sm:text-base font-bold text-[#111111] leading-snug">
                            {item.name}
                          </h4>
                          {item.description && (
                            <p className="text-xs text-zinc-700 leading-relaxed mt-0.5 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-100">
                          <span className="font-mono-tabular text-sm font-bold text-[#006a4f]">
                            {item.price > 0 ? formatCurrencyBRL(item.price) : 'Sob consulta'}
                          </span>
                          {!isAvailable ? (
                            <span className="text-[10px] font-semibold text-zinc-500">
                              Indisponível
                            </span>
                          ) : cleanWhatsapp ? (
                            <a
                              href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                                itemOrderMsg
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onTrackAction?.(company)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-semibold rounded-md transition-colors"
                            >
                              <MessageCircle className="w-3 h-3" />
                              Pedir
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Services, Hours, Contact & Social Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#1A1A1A] bg-stone-50 border border-stone-200 p-4 rounded-xl">
          {company.hours && (
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-[#006a4f] shrink-0 mt-0.5" />
              <span>{company.hours}</span>
            </div>
          )}
          {(company.phone || company.whatsapp) && (
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-[#006a4f] shrink-0 mt-0.5" />
              <span>{company.phone || company.whatsapp}</span>
            </div>
          )}
          {company.address && (
            <div className="flex items-start gap-2 sm:col-span-2">
              <MapPin className="w-4 h-4 text-[#ff5200] shrink-0 mt-0.5" />
              <span>
                {[company.address, company.neighborhood, company.city, company.zipCode]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>

        {company.services && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#006a4f] mb-1">
              Serviços e Diferenciais
            </h3>
            <p className="text-sm text-[#1A1A1A]">{company.services}</p>
          </div>
        )}

        {/* Google Maps & Turn-by-Turn Route Interactive View */}
        <CompanyLocationMap company={company} />

        {/* Footer CTAs */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-200">
          {cleanWhatsapp && (
            <a
              href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                `Olá ${company.name}, vi seu perfil no Guia Comercial da Folha Serrana TV!`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onTrackAction?.(company)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Chamar no WhatsApp
            </a>
          )}

          <a
            href={routeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
          >
            <Navigation className="w-4 h-4" />
            Traçar Rota no Google Maps ↗
          </a>

          {instagramUrl && (
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-stone-300 hover:border-[#c83e00] text-[#111111] text-xs font-semibold rounded-lg transition-colors"
            >
              <Instagram className="w-4 h-4 text-[#c83e00]" />
              Instagram
            </a>
          )}

          {onOpenFullGuide && (
            <button
              type="button"
              onClick={onOpenFullGuide}
              className="px-4 py-2.5 text-xs font-bold text-[#006a4f] hover:underline ml-auto"
            >
              Abrir Guia Comercial →
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
