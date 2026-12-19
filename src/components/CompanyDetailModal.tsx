import React, { useMemo, useState } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Play,
  Sparkles,
  Star,
  Video,
  X,
} from 'lucide-react';
import { CompanyLocationMap } from './CompanyLocationMap';
import {
  formatCurrencyBRL,
  getCompanyPhotos,
  getCompanyVideos,
  NicheIcon,
} from './CompanyCard';
import {
  parseSponsorVideoUrl,
  resolveSponsorTemplate,
  type ParsedVideoEntry,
} from '../data/sponsorTemplates';
import type { Company } from '../types/portal';

interface CompanyDetailModalProps {
  company: Company;
  initialPhotoIndex?: number;
  onClose: () => void;
  onTrackAction?: (company: Company) => void;
  onOpenFullGuide?: () => void;
}

type MediaSlide =
  | { type: 'photo'; url: string }
  | { type: 'video'; video: ParsedVideoEntry };

export const CompanyDetailModal: React.FC<CompanyDetailModalProps> = ({
  company,
  initialPhotoIndex = 0,
  onClose,
  onTrackAction,
  onOpenFullGuide,
}) => {
  const template = useMemo(() => resolveSponsorTemplate(company), [company]);
  const photos = useMemo(() => getCompanyPhotos(company), [company]);
  const videos = useMemo(
    () =>
      getCompanyVideos(company)
        .map((url) => parseSponsorVideoUrl(url))
        .filter((v): v is ParsedVideoEntry => Boolean(v)),
    [company]
  );

  const mediaSlides = useMemo<MediaSlide[]>(() => {
    const list: MediaSlide[] = [];
    photos.forEach((url) => list.push({ type: 'photo', url }));
    videos.forEach((video) => list.push({ type: 'video', video }));
    return list;
  }, [photos, videos]);

  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(() =>
    initialPhotoIndex >= 0 && initialPhotoIndex < mediaSlides.length ? initialPhotoIndex : 0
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

  const highlights = useMemo(
    () => (company.highlights || []).map((h) => h.trim()).filter(Boolean),
    [company.highlights]
  );

  const safeSlideIndex =
    mediaSlides.length === 0
      ? 0
      : ((activeSlideIdx % mediaSlides.length) + mediaSlides.length) % mediaSlides.length;
  const activeSlide = mediaSlides[safeSlideIndex];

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

  const isServiceTable =
    template.id === 'informatica' ||
    template.id === 'oficina' ||
    template.id === 'clinica' ||
    template.id === 'beleza' ||
    template.id === 'geral';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full max-h-[93vh] overflow-y-auto shadow-2xl"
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

        {/* Editorial Top Strip */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-stone-200 px-5 sm:px-7 py-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white border border-stone-200 p-1.5 flex items-center justify-center shrink-0">
              {company.logoUrl ? (
                <img
                  src={company.logoUrl}
                  alt={`Logo ${company.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="font-editorial text-xl font-bold text-[#006a4f]">
                  {company.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
                <span className="inline-flex items-center gap-1">
                  <NicheIcon niche={template.id} className="w-3.5 h-3.5 text-[#ff5200]" />
                  {company.category}
                </span>
                {company.neighborhood && (
                  <span className="text-zinc-600 font-semibold">· {company.neighborhood}</span>
                )}
                {company.isSponsor && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#07110b] text-emerald-200 text-[10px]">
                    <Award className="w-3 h-3 text-[#ff5200]" />
                    Patrocinador Oficial
                  </span>
                )}
                {company.featured && !company.isSponsor && (
                  <span className="inline-flex items-center gap-1 text-[#c83e00]">
                    · <Star className="w-3 h-3 fill-[#ff5200] text-[#ff5200]" /> Destaque
                  </span>
                )}
              </div>
              <h2 className="font-editorial text-xl sm:text-3xl font-bold text-[#111111] leading-tight mt-0.5 truncate">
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

        <div className="p-5 sm:p-7 space-y-6">
          {/* Interactive Multimedia Gallery (Photos + Videos) */}
          {mediaSlides.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-zinc-700">
                <div className="flex items-center gap-3">
                  {photos.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-[#006a4f]" />
                      {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
                    </span>
                  )}
                  {videos.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#c83e00]">
                      <Video className="w-3.5 h-3.5" />
                      {videos.length} {videos.length === 1 ? 'vídeo' : 'vídeos'}
                    </span>
                  )}
                </div>
                <span className="font-mono-tabular text-[11px]">
                  Mídia {safeSlideIndex + 1} de {mediaSlides.length}
                </span>
              </div>

              <div className="relative aspect-video sm:h-[380px] sm:aspect-auto w-full rounded-xl overflow-hidden bg-[#07110b] border border-stone-200">
                {activeSlide?.type === 'photo' ? (
                  <img
                    src={activeSlide.url}
                    alt={`${company.name} — foto ${safeSlideIndex + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : activeSlide?.type === 'video' ? (
                  activeSlide.video.kind === 'direct' ? (
                    <video
                      key={activeSlide.video.url}
                      src={activeSlide.video.url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : activeSlide.video.embedUrl ? (
                    <iframe
                      key={activeSlide.video.embedUrl}
                      src={activeSlide.video.embedUrl}
                      title={`${company.name} — vídeo`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white px-6 text-center gap-3">
                      <Play className="w-10 h-10 text-[#ff5200]" />
                      <p className="text-sm font-semibold">
                        Assista ao vídeo oficial de {company.name}
                      </p>
                      <a
                        href={activeSlide.video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold rounded-lg"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Abrir vídeo externo
                      </a>
                    </div>
                  )
                ) : null}

                {mediaSlides.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx((prev) => prev - 1)}
                      aria-label="Mídia anterior"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors z-10"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx((prev) => prev + 1)}
                      aria-label="Próxima mídia"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition-colors z-10"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {mediaSlides.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {mediaSlides.map((slide, idx) => (
                    <button
                      key={`slide-${idx}`}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      aria-label={
                        slide.type === 'video'
                          ? `Assistir vídeo ${idx + 1}`
                          : `Selecionar foto ${idx + 1}`
                      }
                      className={`relative w-24 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all bg-[#07110b] ${
                        idx === safeSlideIndex
                          ? 'border-[#006a4f] ring-2 ring-[#006a4f]/25'
                          : 'border-stone-200 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {slide.type === 'photo' ? (
                        <img
                          src={slide.url}
                          alt={`${company.name} miniatura ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          {slide.video.thumbnailUrl ? (
                            <img
                              src={slide.video.thumbnailUrl}
                              alt="Miniatura do vídeo"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover opacity-80"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#07110b] to-[#006a4f]" />
                          )}
                          <span className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white text-[9px] font-bold uppercase gap-0.5">
                            <Play className="w-4 h-4 fill-[#ff5200] text-[#ff5200]" />
                            Vídeo
                          </span>
                        </>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Description + Highlights + Active Promotion */}
          <div className="space-y-4">
            {company.description && (
              <p className="text-sm sm:text-[15px] text-[#1A1A1A] leading-relaxed">
                {company.description}
              </p>
            )}

            {highlights.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {highlights.map((tag, i) => (
                  <span
                    key={`modal-hl-${i}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 text-[#006a4f] text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {company.promotions && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-1">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c83e00]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Condição / Promoção Ativa
                </h3>
                <p className="text-sm text-[#111111] font-medium">{company.promotions}</p>
              </div>
            )}
          </div>

          {/* Dynamic Niche Showcase: Menu (Restaurante) OR Service Table (PC/Oficina/Clínica) OR Catalog */}
          {(menuItems.length > 0 || company.menuUrl) && (
            <section className="border border-stone-200 rounded-xl p-4 sm:p-6 bg-[#F9F9F8] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                    {template.sectionSubtitle}
                  </p>
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#111111] flex items-center gap-2 mt-0.5">
                    <NicheIcon niche={template.id} className="w-5 h-5 text-[#ff5200]" />
                    {company.menuTitle?.trim() || template.sectionTitle}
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
                    Abrir {template.shortLabel} / PDF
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
                      className={`px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors ${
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

              {filteredMenuItems.length > 0 &&
                (isServiceTable ? (
                  /* Structured Table Layout for Technical Services, Repairs, Clinics, Salons */
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden divide-y divide-stone-200">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-3 px-4 py-2.5 bg-stone-100 text-[10px] font-bold uppercase tracking-wider text-zinc-700">
                      <span className="col-span-6">{template.itemNoun}</span>
                      <span className="col-span-2">{template.unitFieldLabel}</span>
                      <span className="col-span-2 text-right">Valor</span>
                      <span className="col-span-2 text-right">Ação</span>
                    </div>

                    {filteredMenuItems.map((item) => {
                      const isAvailable = item.available !== false;
                      const itemMsg = `Olá ${company.name}! Vi "${item.name}" (${
                        item.price > 0 ? formatCurrencyBRL(item.price) : 'sob consulta'
                      }) no seu perfil na Folha Serrana TV e gostaria de ${template.whatsappVerb}.`;

                      return (
                        <div
                          key={item.id || item.name}
                          className={`p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center ${
                            !isAvailable ? 'opacity-60' : 'hover:bg-stone-50/70'
                          }`}
                        >
                          <div className="sm:col-span-6 flex items-start gap-3 min-w-0">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-lg object-cover border border-stone-200 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.category && (
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                                    {item.category}
                                  </span>
                                )}
                                {item.badge && (
                                  <span className="px-1.5 py-0.5 bg-orange-100 text-[#c83e00] text-[9px] font-bold uppercase rounded">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-editorial text-sm sm:text-base font-bold text-[#111111] leading-snug">
                                {item.name}
                              </h4>
                              {item.description && (
                                <p className="text-xs text-zinc-700 leading-relaxed mt-0.5">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="sm:col-span-2 text-xs text-zinc-700 font-medium">
                            {item.durationOrUnit || '—'}
                          </div>

                          <div className="sm:col-span-2 sm:text-right font-mono-tabular text-sm font-bold text-[#006a4f]">
                            {item.price > 0 ? formatCurrencyBRL(item.price) : 'Sob consulta'}
                          </div>

                          <div className="sm:col-span-2 sm:text-right">
                            {!isAvailable ? (
                              <span className="text-[10px] font-semibold text-zinc-500">
                                Indisponível
                              </span>
                            ) : cleanWhatsapp ? (
                              <a
                                href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                                  itemMsg
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onTrackAction?.(company)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-[11px] font-semibold rounded-md transition-colors"
                              >
                                <MessageCircle className="w-3 h-3" />
                                {template.itemCtaLabel}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Card Grid Layout for Restaurant Menus, Inns, and Retail Catalogs */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {filteredMenuItems.map((item) => {
                      const isAvailable = item.available !== false;
                      const itemOrderMsg = `Olá ${company.name}! Vi "${item.name}" (${
                        item.price > 0 ? formatCurrencyBRL(item.price) : 'sob consulta'
                      }) no seu perfil na Folha Serrana TV e gostaria de ${template.whatsappVerb}.`;
                      return (
                        <div
                          key={item.id || item.name}
                          className={`bg-white border border-stone-200 rounded-xl p-3.5 flex gap-3 justify-between ${
                            !isAvailable ? 'opacity-65' : ''
                          }`}
                        >
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-24 h-24 rounded-lg object-cover bg-stone-100 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.category && (
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#006a4f]">
                                    {item.category}
                                  </span>
                                )}
                                {item.badge && (
                                  <span className="px-1.5 py-0.5 bg-orange-100 text-[#c83e00] text-[9px] font-bold uppercase rounded">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-editorial text-sm sm:text-base font-bold text-[#111111] leading-snug">
                                {item.name}
                              </h4>
                              {item.description && (
                                <p className="text-xs text-zinc-700 leading-relaxed mt-0.5 line-clamp-2">
                                  {item.description}
                                </p>
                              )}
                              {item.durationOrUnit && (
                                <p className="text-[11px] font-semibold text-zinc-600 mt-1">
                                  {item.durationOrUnit}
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
                                  {template.itemCtaLabel}
                                </a>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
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
                  {company.reference ? ` (${company.reference})` : ''}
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
                  `Olá ${company.name}, vi seu perfil completo no Guia Comercial da Folha Serrana TV!`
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
    </div>
  );
};
