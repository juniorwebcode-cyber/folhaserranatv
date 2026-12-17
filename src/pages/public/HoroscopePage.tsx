import React, { useState } from 'react';
import { Compass, Heart, Sparkles, Star, Trophy, X } from 'lucide-react';
import { ZODIAC_SIGNS, type ZodiacSign } from '../../data/horoscopeData';
import { ZodiacSignCard } from '../../components/ZodiacSignCard';
import { ZodiacEmblemSvg } from '../../components/ZodiacEmblemSvg';

export const HoroscopePage: React.FC<{ onNavigate: (path: string) => void }> = () => {
  const [selectedSign, setSelectedSign] = useState<ZodiacSign | null>(null);
  const [elementFilter, setElementFilter] = useState<'Todos' | 'Fogo' | 'Terra' | 'Ar' | 'Água'>('Todos');

  const todayFormatted = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const filteredSigns =
    elementFilter === 'Todos'
      ? ZODIAC_SIGNS
      : ZODIAC_SIGNS.filter((sign) => sign.element === elementFilter);

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      {/* Editorial Header */}
      <div className="border-b border-stone-200 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#006a4f]">
            <Sparkles className="w-4 h-4 text-[#ff5200]" />
            <span>Astrologia & Previsões Diárias · Folha Serrana TV</span>
          </div>
          <h1 className="font-editorial text-3xl md:text-4xl font-extrabold text-[#111111]">
            Horóscopo do Dia
          </h1>
          <p className="text-sm font-medium text-[#1A1A1A] max-w-2xl capitalize">
            Confira as previsões astrológicas para amor, trabalho, saúde e bem-estar em Iracema e região. {todayFormatted}.
          </p>
        </div>

        {/* Element Filter Segmented Control */}
        <div
          role="group"
          aria-label="Filtrar signos por elemento"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg border border-stone-200 self-start lg:self-auto"
        >
          {(['Todos', 'Fogo', 'Terra', 'Ar', 'Água'] as const).map((el) => (
            <button
              key={el}
              type="button"
              onClick={() => setElementFilter(el)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                elementFilter === el
                  ? 'bg-[#006a4f] text-white shadow-xs'
                  : 'text-zinc-700 hover:text-[#111111] hover:bg-white/70'
              }`}
            >
              {el}
            </button>
          ))}
        </div>
      </div>

      {/* Zodiac Sign Cinematic Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {filteredSigns.map((sign) => (
          <ZodiacSignCard
            key={sign.id}
            sign={sign}
            variant="editorial"
            onSelect={setSelectedSign}
          />
        ))}
      </div>

      {/* Daily Featured Horoscope Modal */}
      {selectedSign && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedSign(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative border border-stone-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cinematic Modal Banner */}
            <div className="relative h-48 sm:h-56 overflow-hidden bg-[#091210]">
              <img
                src={selectedSign.backdropUrl}
                alt={`Cenário astrológico de ${selectedSign.name}`}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${selectedSign.focalPosition}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/30"
              />
              <button
                type="button"
                onClick={() => setSelectedSign(null)}
                aria-label="Fechar horóscopo"
                className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 flex items-end gap-4">
                <div className="w-16 h-16 rounded-full border border-[#f3d382]/60 bg-black/45 backdrop-blur-[2px] flex items-center justify-center shrink-0">
                  <ZodiacEmblemSvg signId={selectedSign.id} className="w-9 h-9 text-[#f6dfa2]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-amber-200/90">
                    <span>Elemento: {selectedSign.element}</span>
                    <span aria-hidden="true">·</span>
                    <span>Regente: {selectedSign.ruler}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSign.dates}</span>
                  </div>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-white leading-tight mt-0.5">
                    {selectedSign.name}
                  </h2>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 text-sm text-[#1A1A1A] leading-relaxed font-medium">
                <p className="flex items-start gap-2">
                  <Star className="w-4 h-4 text-[#006a4f] shrink-0 mt-0.5 fill-[#006a4f]" />
                  <span>{selectedSign.summary}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ff5200]">
                    <Heart className="w-4 h-4" />
                    <span>Amor & Afeto</span>
                  </div>
                  <p className="text-sm text-[#1A1A1A] leading-relaxed">{selectedSign.love}</p>
                </div>

                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006a4f]">
                    <Trophy className="w-4 h-4" />
                    <span>Trabalho & Carreira</span>
                  </div>
                  <p className="text-sm text-[#1A1A1A] leading-relaxed">{selectedSign.career}</p>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
                  <Compass className="w-4 h-4" />
                  <span>Saúde & Bem-Estar</span>
                </div>
                <p className="text-sm text-[#1A1A1A] leading-relaxed">{selectedSign.health}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-stone-200 text-xs font-semibold text-zinc-700">
                <div className="flex flex-wrap items-center gap-4">
                  <span>
                    Cor da Sorte: <strong className="text-[#111111]">{selectedSign.color}</strong>
                  </span>
                  <span aria-hidden="true" className="text-stone-300">
                    ·
                  </span>
                  <span>
                    Número da Sorte:{' '}
                    <strong className="text-[#006a4f] tabular-nums">{selectedSign.luckyNumber}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSign(null)}
                  className="px-5 py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white rounded-xl transition-colors"
                >
                  Fechar Previsão
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
