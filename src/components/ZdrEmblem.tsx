import React from 'react';

interface ZdrEmblemProps {
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ZdrEmblem: React.FC<ZdrEmblemProps> = ({ subtitle, size = 'md' }) => {
  const titleSize =
    size === 'lg'
      ? 'text-5xl sm:text-7xl'
      : size === 'sm'
      ? 'text-2xl sm:text-3xl'
      : 'text-3xl sm:text-4xl';

  return (
    <div className="flex flex-col items-center select-none pointer-events-none leading-none">
      <div className="relative flex items-center justify-center">
        {/* Stylized Desert Wing Crest SVG behind ZDR */}
        <svg
          viewBox="0 0 260 56"
          className={
            size === 'lg'
              ? 'w-56 sm:w-80 h-auto -mb-9 sm:-mb-10 opacity-95'
              : size === 'sm'
              ? 'w-24 sm:w-36 h-auto -mb-5 sm:-mb-6 opacity-90'
              : 'w-40 sm:w-52 h-auto -mb-6 sm:-mb-7 opacity-90'
          }
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="zdrWingGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#7c2d12" />
            </linearGradient>
          </defs>
          <path
            d="M12 12 L94 24 L130 6 L166 24 L248 12 L222 30 L170 36 L130 48 L90 36 L38 30 Z"
            fill="url(#zdrWingGrad)"
            fillOpacity="0.28"
            stroke="#fbbf24"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
        </svg>
      </div>
      <span
        dir="ltr"
        className={`relative font-display font-bold italic tracking-[0.14em] zdr-emblem-text ${titleSize}`}
      >
        ZDR
      </span>
      {subtitle && (
        <span
          className={`relative mt-0.5 font-display font-bold tracking-[0.22em] text-stone-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
            size === 'lg' ? 'text-xs sm:text-sm' : 'text-[10px] sm:text-xs'
          }`}
        >
          {subtitle}
        </span>
      )}
    </div>
  );
};
