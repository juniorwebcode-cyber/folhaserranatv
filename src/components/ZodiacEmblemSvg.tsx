import React from 'react';

interface ZodiacEmblemSvgProps {
  signId: string;
  className?: string;
}

export const ZodiacEmblemSvg: React.FC<ZodiacEmblemSvgProps> = ({
  signId,
  className = 'w-10 h-10',
}) => {
  const renderGlyph = () => {
    switch (signId) {
      case 'aries':
        return (
          <>
            <path d="M12 20v-7c0-4.2-2.2-6.5-5-6.5-2.2 0-3.5 1.5-3.5 3.4 0 1.4.8 2.4 2 2.8" />
            <path d="M12 13c0-4.2 2.2-6.5 5-6.5 2.2 0 3.5 1.5 3.5 3.4 0 1.4-.8 2.4-2 2.8" />
          </>
        );
      case 'touro':
        return (
          <>
            <circle cx="12" cy="14.5" r="4.8" />
            <path d="M6.5 5.2c1 2.8 2.9 4.5 5.5 4.5s4.5-1.7 5.5-4.5" />
          </>
        );
      case 'gemeos':
        return (
          <>
            <path d="M6 5.5c3.8 1.4 8.2 1.4 12 0" />
            <path d="M6 18.5c3.8-1.4 8.2-1.4 12 0" />
            <path d="M9.5 6.3v11.4" />
            <path d="M14.5 6.3v11.4" />
          </>
        );
      case 'cancer':
        return (
          <>
            <circle cx="7.5" cy="9.5" r="2.6" />
            <path d="M9.5 7.7c3.6-1.5 7.7-.6 9.8 2.3" />
            <circle cx="16.5" cy="14.5" r="2.6" />
            <path d="M14.5 16.3c-3.6 1.5-7.7.6-9.8-2.3" />
          </>
        );
      case 'leao':
        return (
          <>
            <circle cx="7.8" cy="14.5" r="2.7" />
            <path d="M9.8 12.6c0-4.5 2.4-7.1 5.2-7.1 2.3 0 3.8 1.6 3.8 4 0 3.3-2.5 5.5-2.5 8 0 1.2.8 2 1.9 2 1 0 1.7-.6 2.1-1.6" />
          </>
        );
      case 'virgem':
        return (
          <>
            <path d="M5.5 6.5v10.2" />
            <path d="M5.5 10.5c0-2.5 1.4-4 3-4s2.5 1.4 2.5 3.6v6.6" />
            <path d="M11 10.5c0-2.5 1.4-4 3-4s2.5 1.4 2.5 3.6v6.8c0 2 .9 3.1 2.4 3.1" />
            <path d="M16.5 11.2c1.8-.8 3.5.3 3.5 2.4 0 2.5-2.4 4.8-5.8 6.4" />
          </>
        );
      case 'libra':
        return (
          <>
            <path d="M4.5 17.5h15" />
            <path d="M4.5 14h4a3.8 3.8 0 1 1 7 0h4" />
          </>
        );
      case 'escorpiao':
        return (
          <>
            <path d="M5 6.5v10" />
            <path d="M5 10.2c0-2.4 1.3-3.7 2.8-3.7s2.6 1.3 2.6 3.5v6.5" />
            <path d="M10.4 10.2c0-2.4 1.3-3.7 2.8-3.7s2.6 1.3 2.6 3.5v6.2c0 1.8 1.2 2.8 2.8 2.3l1.6-.6" />
            <path d="M18.4 15.6l2 2.2-2.2 1.8" />
          </>
        );
      case 'sagitario':
        return (
          <>
            <path d="M6 18L18 6" />
            <path d="M12.5 6H18v5.5" />
            <path d="M7.5 11.5l5 5" />
          </>
        );
      case 'capricornio':
        return (
          <>
            <path d="M5.5 6.8l3.8 9.2L13 6.8v9.8" />
            <circle cx="16" cy="14.5" r="2.8" />
            <path d="M13 15.6c0 2.4-1.5 3.8-3.5 4.2" />
          </>
        );
      case 'aquario':
        return (
          <>
            <path d="M4.5 10l2.5-2.5L9.5 10 12 7.5 14.5 10 17 7.5 19.5 10" />
            <path d="M4.5 15.5l2.5-2.5 2.5 2.5 2.5-2.5 2.5 2.5 2.5-2.5 2.5 2.5" />
          </>
        );
      case 'peixes':
      default:
        return (
          <>
            <path d="M6.8 5.5c2.6 3.6 2.6 9.4 0 13" />
            <path d="M17.2 5.5c-2.6 3.6-2.6 9.4 0 13" />
            <path d="M5 12h14" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {renderGlyph()}
    </svg>
  );
};
