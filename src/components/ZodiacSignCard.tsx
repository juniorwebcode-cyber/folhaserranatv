import React from 'react';
import { motion } from 'motion/react';
import type { ZodiacSign } from '../data/horoscopeData';
import { ZodiacEmblemSvg } from './ZodiacEmblemSvg';

interface ZodiacSignCardProps {
  sign: ZodiacSign;
  onSelect: (sign: ZodiacSign) => void;
  variant?: 'compact' | 'editorial';
}

export const ZodiacSignCard: React.FC<ZodiacSignCardProps> = ({
  sign,
  onSelect,
  variant = 'compact',
}) => {
  const isEditorial = variant === 'editorial';

  return (
    <motion.button
      type="button"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onSelect(sign)}
      aria-label={`Ler previsão de ${sign.name} (${sign.dates})`}
      className={`group relative overflow-hidden text-left flex flex-col justify-between bg-[#091210] border border-stone-200/80 hover:border-[#d4af37]/70 shadow-sm hover:shadow-xl transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006a4f] ${
        isEditorial ? 'rounded-2xl aspect-[3/4] min-h-[245px]' : 'rounded-xl aspect-[3/4] min-h-[215px]'
      }`}
    >
      {/* Full-bleed photographic celestial backdrop */}
      <img
        src={sign.backdropUrl}
        alt={`Cenário astrológico do signo de ${sign.name}`}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover ${sign.focalPosition} transition-transform duration-700 ease-out group-hover:scale-105`}
      />

      {/* Measured contrast scrim for legible typography over any starry region */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/35 group-hover:via-black/35 transition-colors duration-300"
      />

      {/* Subtle top astrolabe hairline frame */}
      <div
        aria-hidden="true"
        className="absolute inset-2.5 rounded-[inherit] border border-white/15 group-hover:border-[#f3d382]/40 transition-colors duration-300 pointer-events-none"
      />

      {/* Top metadata row (unboxed editorial typography — zero pill capsules) */}
      <div className="relative z-10 px-4 pt-4 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-100/90">
        <span>{sign.element}</span>
        <span aria-hidden="true" className="text-amber-200/50">
          ·
        </span>
        <span className="text-stone-200/85 truncate">{sign.ruler}</span>
      </div>

      {/* Center bespoke astronomical medallion */}
      <div className="relative z-10 flex items-center justify-center my-auto py-2">
        <div className="relative flex items-center justify-center w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full border border-[#f3d382]/45 bg-black/35 backdrop-blur-[2px] shadow-[0_0_24px_rgba(243,211,130,0.18)] group-hover:border-[#f3d382]/85 group-hover:bg-black/50 group-hover:scale-105 transition-all duration-300">
          <div
            aria-hidden="true"
            className="absolute inset-1 rounded-full border border-dashed border-amber-200/25"
          />
          <ZodiacEmblemSvg
            signId={sign.id}
            className="w-8 h-8 sm:w-9 sm:h-9 text-[#f6dfa2] drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]"
          />
        </div>
      </div>

      {/* Bottom editorial headline & dates */}
      <div className="relative z-10 px-4 pb-4 space-y-1">
        <h3
          className={`font-editorial font-bold text-white leading-tight tracking-tight group-hover:text-[#f6dfa2] transition-colors ${
            isEditorial ? 'text-xl' : 'text-lg'
          }`}
        >
          {sign.name}
        </h3>
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-stone-200/85">
          <span>{sign.dates}</span>
          <span className="text-[#f6dfa2] opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
            →
          </span>
        </div>
      </div>
    </motion.button>
  );
};
