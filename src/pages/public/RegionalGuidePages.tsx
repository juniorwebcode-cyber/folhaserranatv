import React, { useState } from 'react';
import {
  Building2,
  Clock,
  Compass,
  MapPin,
  Phone,
  Search,
  Utensils,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { BUSINESS_CATEGORIES, companyMatchesCategory } from '../../data/seedCatalog';
import { CompanyCard } from '../../components/CompanyCard';
import { CompanyDetailModal } from '../../components/CompanyDetailModal';
import type { Company } from '../../types/portal';

export const CommercialGuidePage: React.FC<{ onNavigate: (path: string) => void }> = ({
  onNavigate,
}) => {
  const { state, trackEvent } = usePortal();
  const [selectedCat, setSelectedCat] = useState<string>('Todas');
  const [search, setSearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<{
    company: Company;
    initialPhotoIndex: number;
  } | null>(null);

  const activeCompanies = state.companies
    .filter((c) => c.status === 'active')
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  const filtered = activeCompanies.filter((c) => {
    const matchCat = companyMatchesCategory(c.category, selectedCat);
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q) ||
      (c.services || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f] mb-1">
            Encontre os melhores negócios e serviços da cidade
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111111]">
            Guia Comercial de Iracema
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-700 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar empresa ou serviço..."
              className="w-full pl-9 pr-3 py-2 text-sm text-[#1A1A1A] bg-white border border-stone-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-4 py-2 bg-[#ff5200] text-white text-xs font-semibold rounded-lg hover:bg-orange-600 transition-colors whitespace-nowrap"
          >
            Quero aparecer no guia →
          </button>
        </div>
      </div>

      {/* 16 Business Categories Filter with Counts */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('Todas')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            selectedCat === 'Todas'
              ? 'bg-[#006a4f] text-white'
              : 'bg-white border border-stone-200 text-stone-700 hover:border-[#205d39]'
          }`}
        >
          Todos os ramos ({activeCompanies.length})
        </button>
        {BUSINESS_CATEGORIES.map((cat) => {
          const count = activeCompanies.filter((c) => companyMatchesCategory(c.category, cat)).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                selectedCat === cat
                  ? 'bg-[#006a4f] text-white'
                  : 'bg-white border border-stone-200 text-stone-700 hover:border-[#205d39]'
              }`}
            >
              {cat}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
          <Building2 className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm text-[#1A1A1A] font-medium">
            Nenhuma empresa encontrada nesta categoria no momento.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39]"
          >
            Anunciar minha empresa no Guia Comercial
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((company) => (
            <CompanyCard
              key={company.id || company.slug}
              company={company}
              onSelect={(selected, initialPhotoIndex = 0) =>
                setSelectedCompany({ company: selected, initialPhotoIndex })
              }
              onTrackAction={(selected) =>
                trackEvent('banner_click', '/guia-comercial', selected.id)
              }
            />
          ))}
        </div>
      )}

      {/* Company Detail Modal with Multi-Photo Gallery, Digital Menu & Google Maps */}
      {selectedCompany && (
        <CompanyDetailModal
          company={
            state.companies.find(
              (c) =>
                (selectedCompany.company.id && c.id === selectedCompany.company.id) ||
                c.slug === selectedCompany.company.slug
            ) || selectedCompany.company
          }
          initialPhotoIndex={selectedCompany.initialPhotoIndex}
          onClose={() => setSelectedCompany(null)}
          onTrackAction={(selected) =>
            trackEvent('banner_click', '/guia-comercial', selected.id)
          }
        />
      )}
    </div>
  );
};

export const TourismRestaurantsPage: React.FC<{ mode: 'turismo' | 'restaurantes' | 'pousadas' }> = ({
  mode,
}) => {
  const { state } = usePortal();
  const [selectedSpotCat, setSelectedSpotCat] = useState<string>('Todos');

  if (mode === 'turismo') {
    const spots = state.tourism.filter(
      (s) => s.status === 'active' && (selectedSpotCat === 'Todos' || s.category === selectedSpotCat)
    );
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
        <div className="border-b border-stone-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#006a4f] mb-1">
            Roteiros & Natureza do Ceará
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111111]">
            Turismo em Iracema & Serra dos Bastiões
          </h1>
          <p className="text-sm font-medium text-[#1A1A1A] mt-2 max-w-2xl">
            Descubra a Serra dos Bastiões, açudes, balneários, trilhas ecológicas, comunidades rurais, festas culturais e gastronomia sertaneja.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['Todos', 'Serra', 'Açude', 'Balneário', 'Trilha', 'Comunidade', 'Evento', 'Cultura'].map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedSpotCat(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  selectedSpotCat === cat
                    ? 'bg-[#006a4f] text-white'
                    : 'bg-white border border-stone-300 text-[#1A1A1A]'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {spots.map((spot) => (
            <div
              key={spot.id}
              className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col"
            >
              {spot.imageUrl && (
                <img
                  src={spot.imageUrl}
                  alt={spot.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 object-cover"
                />
              )}
              <div className="p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700">
                  <Compass className="w-3.5 h-3.5 text-[#006a4f]" />
                  <span className="font-bold text-[#006a4f]">{spot.category}</span>
                  {spot.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{spot.location}</span>
                    </>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold text-[#111111]">{spot.name}</h2>
                <p className="text-sm text-[#1A1A1A] leading-relaxed">{spot.description}</p>
                {spot.highlights && (
                  <p className="text-xs font-medium text-zinc-800 pt-2 border-t border-stone-100">
                    Destaques: {spot.highlights}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Restaurantes & Pousadas + Cardápios Digitais
  const establishments = state.restaurants.filter((r) => {
    if (r.status !== 'active') return false;
    if (mode === 'pousadas') return r.type === 'Pousada';
    return r.type !== 'Pousada';
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      <div className="border-b border-stone-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#ff5200] mb-1">
          {mode === 'pousadas' ? 'Hospedagem & Descanso' : 'Gastronomia & Cardápios Digitais'}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#222222]">
          {mode === 'pousadas' ? 'Pousadas em Iracema' : 'Restaurantes & Cardápios Digitais'}
        </h1>
      </div>

      {establishments.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm font-medium text-[#1A1A1A]">
          Nenhum estabelecimento cadastrado nesta categoria no momento.
        </div>
      ) : (
        <div className="space-y-8">
          {establishments.map((est) => {
            const dishes = state.menus.filter((m) => m.restaurantId === est.id && m.available);
            return (
              <div
                key={est.id}
                className="bg-white border border-stone-200 rounded-2xl overflow-hidden"
              >
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {est.imageUrl && (
                    <div className="md:col-span-4">
                      <img
                        src={est.imageUrl}
                        alt={est.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full min-h-[220px] object-cover"
                      />
                    </div>
                  )}
                  <div className={`${est.imageUrl ? 'md:col-span-8' : 'md:col-span-12'} p-6 space-y-4`}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="text-xs font-bold text-[#ff5200]">{est.type}</span>
                        <h2 className="font-editorial text-2xl font-bold text-[#111111]">
                          {est.name}
                        </h2>
                        <p className="text-xs font-medium text-zinc-700 mt-1">
                          {[est.cuisine, est.address, est.hours].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      {est.whatsapp && (
                        <a
                          href={`https://wa.me/${est.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Olá ${est.name}, vi o cardápio na Folha Serrana TV!`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg hover:bg-[#205d39] whitespace-nowrap"
                        >
                          Pedir via WhatsApp
                        </a>
                      )}
                    </div>
                    <p className="text-sm text-[#1A1A1A]">{est.description}</p>

                    {dishes.length > 0 && (
                      <div className="pt-4 border-t border-stone-200 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006a4f]">
                          <Utensils className="w-3.5 h-3.5 text-[#ff5200]" />
                          <span>Cardápio Digital</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {dishes.map((dish) => (
                            <div
                              key={dish.id}
                              className="p-3 rounded-xl border border-stone-200 bg-stone-50/70 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#111111] truncate">
                                  {dish.name}
                                  {dish.isCombo ? ' · Combo' : ''}
                                </p>
                                {dish.description && (
                                  <p className="text-xs text-zinc-800 line-clamp-2 mt-0.5">
                                    {dish.description}
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-bold text-[#006a4f] tabular-nums">
                                  R$ {dish.price.toFixed(2).replace('.', ',')}
                                </p>
                                {est.whatsapp && (
                                  <a
                                    href={`https://wa.me/${est.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                                      `Olá, gostaria de pedir: ${dish.name} (R$ ${dish.price.toFixed(2)})`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-semibold text-[#ff5200] hover:underline"
                                  >
                                    Pedir
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
