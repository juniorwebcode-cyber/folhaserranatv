import React, { useState } from 'react';
import {
  Building2,
  Clock,
  Compass,
  MapPin,
  Phone,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { BUSINESS_CATEGORIES } from '../../data/seedCatalog';
import type { Company } from '../../types/portal';

export const CommercialGuidePage: React.FC<{ onNavigate: (path: string) => void }> = ({
  onNavigate,
}) => {
  const { state } = usePortal();
  const [selectedCat, setSelectedCat] = useState<string>('Todas');
  const [search, setSearch] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const activeCompanies = state.companies.filter((c) => c.status === 'active');
  const filtered = activeCompanies.filter((c) => {
    const matchCat = selectedCat === 'Todas' || c.category === selectedCat;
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
          <p className="text-xs font-semibold uppercase tracking-widest text-[#146C3E] mb-1">
            Comércio & Serviços de Iracema e Região
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111814]">
            Guia Comercial
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar empresa ou serviço..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-4 py-2 bg-[#EA580C] text-white text-xs font-semibold rounded-lg hover:bg-orange-600 transition-colors whitespace-nowrap"
          >
            Cadastrar Empresa
          </button>
        </div>
      </div>

      {/* 20 Business Categories Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('Todas')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            selectedCat === 'Todas'
              ? 'bg-[#0C3B24] text-white'
              : 'bg-white border border-stone-200 text-stone-700 hover:border-[#146C3E]'
          }`}
        >
          Todas
        </button>
        {BUSINESS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCat(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              selectedCat === cat
                ? 'bg-[#0C3B24] text-white'
                : 'bg-white border border-stone-200 text-stone-700 hover:border-[#146C3E]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
          <Building2 className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm text-stone-600">
            Nenhuma empresa encontrada nesta categoria no momento.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/anuncie')}
            className="px-4 py-2 bg-[#0C3B24] text-white text-xs font-semibold rounded-lg hover:bg-[#146C3E]"
          >
            Anunciar minha empresa no Guia Comercial
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((company) => (
            <div
              key={company.id}
              onClick={() => setSelectedCompany(company)}
              className="cursor-pointer bg-white border border-stone-200 rounded-xl overflow-hidden hover:border-[#146C3E] transition-colors flex flex-col"
            >
              {company.coverUrl && (
                <img
                  src={company.coverUrl}
                  alt={company.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover bg-stone-100"
                />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  {company.logoUrl && (
                    <img
                      src={company.logoUrl}
                      alt={company.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-stone-200 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#146C3E]">
                      {company.category}
                    </span>
                    <h2 className="font-editorial text-lg font-bold text-[#111814] truncate">
                      {company.name}
                    </h2>
                    {company.address && (
                      <p className="text-xs text-stone-500 mt-0.5 truncate">{company.address}</p>
                    )}
                  </div>
                </div>
                <p className="text-sm text-stone-600 line-clamp-2">{company.description}</p>
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
                  <span className="text-stone-500">{company.hours || 'Horário comercial'}</span>
                  <span className="font-semibold text-[#0C3B24]">Ver página</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Company Detail Modal with LocalBusiness Schema */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  '@context': 'https://schema.org',
                  '@type': 'LocalBusiness',
                  name: selectedCompany.name,
                  description: selectedCompany.description,
                  telephone: selectedCompany.phone || selectedCompany.whatsapp,
                  address: selectedCompany.address,
                }),
              }}
            />

            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div className="flex items-center gap-3">
                {selectedCompany.logoUrl && (
                  <img
                    src={selectedCompany.logoUrl}
                    alt={selectedCompany.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-stone-200"
                  />
                )}
                <div>
                  <span className="text-xs font-semibold text-[#146C3E]">
                    {selectedCompany.category}
                  </span>
                  <h2 className="font-editorial text-2xl font-bold text-[#111814]">
                    {selectedCompany.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                className="p-2 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedCompany.coverUrl && (
              <img
                src={selectedCompany.coverUrl}
                alt={selectedCompany.name}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover rounded-xl"
              />
            )}

            <p className="text-sm text-stone-700 leading-relaxed">
              {selectedCompany.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-stone-700 bg-stone-50 p-4 rounded-xl">
              {selectedCompany.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#146C3E] shrink-0" />
                  <span>{selectedCompany.address}</span>
                </div>
              )}
              {selectedCompany.hours && (
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#146C3E] shrink-0" />
                  <span>{selectedCompany.hours}</span>
                </div>
              )}
              {(selectedCompany.phone || selectedCompany.whatsapp) && (
                <div className="flex items-start gap-2">
                  <Phone className="w-4 h-4 text-[#146C3E] shrink-0" />
                  <span>{selectedCompany.phone || selectedCompany.whatsapp}</span>
                </div>
              )}
            </div>

            {selectedCompany.services && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                  Serviços
                </h3>
                <p className="text-sm text-stone-700">{selectedCompany.services}</p>
              </div>
            )}

            {selectedCompany.promotions && (
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] mb-1">
                  Promoções Ativas
                </h3>
                <p className="text-sm text-stone-800">{selectedCompany.promotions}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {selectedCompany.whatsapp && (
                <a
                  href={`https://wa.me/${selectedCompany.whatsapp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#146C3E] text-white text-xs font-semibold rounded-lg hover:bg-[#0C3B24]"
                >
                  Chamar no WhatsApp
                </a>
              )}
              {selectedCompany.address && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${selectedCompany.name} ${selectedCompany.address} Iracema CE`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 border border-stone-200 text-stone-700 text-xs font-semibold rounded-lg hover:bg-stone-50"
                >
                  Ver no Mapa
                </a>
              )}
            </div>
          </div>
        </div>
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
          <p className="text-xs font-semibold uppercase tracking-widest text-[#146C3E] mb-1">
            Roteiros & Natureza do Ceará
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111814]">
            Turismo em Iracema & Serra dos Bastiões
          </h1>
          <p className="text-sm text-stone-600 mt-2 max-w-2xl">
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
                    ? 'bg-[#0C3B24] text-white'
                    : 'bg-white border border-stone-200 text-stone-700'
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
                <div className="flex items-center gap-2 text-xs text-stone-500">
                  <Compass className="w-3.5 h-3.5 text-[#146C3E]" />
                  <span className="font-semibold text-[#146C3E]">{spot.category}</span>
                  {spot.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{spot.location}</span>
                    </>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold text-[#111814]">{spot.name}</h2>
                <p className="text-sm text-stone-600 leading-relaxed">{spot.description}</p>
                {spot.highlights && (
                  <p className="text-xs text-stone-500 pt-2 border-t border-stone-100">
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
        <p className="text-xs font-semibold uppercase tracking-widest text-[#EA580C] mb-1">
          {mode === 'pousadas' ? 'Hospedagem & Descanso' : 'Gastronomia & Cardápios Digitais'}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-bold text-[#111814]">
          {mode === 'pousadas' ? 'Pousadas em Iracema' : 'Restaurantes & Cardápios Digitais'}
        </h1>
      </div>

      {establishments.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-600">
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
                        <span className="text-xs font-semibold text-[#EA580C]">{est.type}</span>
                        <h2 className="font-editorial text-2xl font-bold text-[#111814]">
                          {est.name}
                        </h2>
                        <p className="text-xs text-stone-500 mt-1">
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
                          className="px-4 py-2 bg-[#146C3E] text-white text-xs font-semibold rounded-lg hover:bg-[#0C3B24] whitespace-nowrap"
                        >
                          Pedir via WhatsApp
                        </a>
                      )}
                    </div>
                    <p className="text-sm text-stone-600">{est.description}</p>

                    {dishes.length > 0 && (
                      <div className="pt-4 border-t border-stone-200 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                          <Utensils className="w-3.5 h-3.5 text-[#EA580C]" />
                          <span>Cardápio Digital</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {dishes.map((dish) => (
                            <div
                              key={dish.id}
                              className="p-3 rounded-xl border border-stone-200 bg-stone-50/70 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#111814] truncate">
                                  {dish.name}
                                  {dish.isCombo ? ' · Combo' : ''}
                                </p>
                                {dish.description && (
                                  <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">
                                    {dish.description}
                                  </p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-bold text-[#0C3B24] tabular-nums">
                                  R$ {dish.price.toFixed(2).replace('.', ',')}
                                </p>
                                {est.whatsapp && (
                                  <a
                                    href={`https://wa.me/${est.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                                      `Olá, gostaria de pedir: ${dish.name} (R$ ${dish.price.toFixed(2)})`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-semibold text-[#EA580C] hover:underline"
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
