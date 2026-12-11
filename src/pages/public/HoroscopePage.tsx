import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, Compass, Heart, Sparkles, Star, Sun, Trophy, X } from 'lucide-react';
import { ZODIAC_SIGNS, type ZodiacSign } from '../../data/horoscopeData';

export const HoroscopePage: React.FC<{ onNavigate: (path: string) => void }> = () => {
  const [selectedSign, setSelectedSign] = useState<ZodiacSign | null>(null);

  const todayFormatted = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 space-y-8">
      {/* Editorial Header */}
      <div className="border-b border-stone-200 pb-6 space-y-2">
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

      {/* Zodiac Sign Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {ZODIAC_SIGNS.map((sign) => (
          <motion.button
            key={sign.id}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => setSelectedSign(sign)}
            className="bg-white border border-stone-200 hover:border-[#006a4f] rounded-2xl p-5 text-center flex flex-col items-center justify-center gap-2 shadow-xs group transition-all"
          >
            <span className="text-3xl sm:text-4xl group-hover:scale-110 transition-transform">
              {sign.symbol}
            </span>
            <div>
              <h2 className="font-editorial text-base font-bold text-[#111111] group-hover:text-[#006a4f] transition-colors">
                {sign.name}
              </h2>
              <p className="text-[11px] font-medium text-zinc-800">{sign.dates}</p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#006a4f] bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
              {sign.element}
            </span>
          </motion.button>
        ))}
      </div>

      {/* Daily Featured Horoscope Modal */}
      {selectedSign && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedSign(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div className="flex items-center gap-4">
                <span className="text-5xl bg-emerald-50 text-[#006a4f] w-16 h-16 rounded-2xl flex items-center justify-center border border-emerald-200">
                  {selectedSign.symbol}
                </span>
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#ff5200]">
                    <span>Elemento: {selectedSign.element}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSign.dates}</span>
                  </div>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111111]">
                    {selectedSign.name}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSign(null)}
                aria-label="Fechar horóscopo"
                className="p-2 rounded-xl text-zinc-700 hover:bg-stone-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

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

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-stone-200 text-xs font-semibold text-zinc-700">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-stone-100 rounded-lg">
                  Cor da Sorte: <strong className="text-[#111111]">{selectedSign.color}</strong>
                </span>
                <span className="px-3 py-1 bg-stone-100 rounded-lg">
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
      )}
    </div>
  );
};
