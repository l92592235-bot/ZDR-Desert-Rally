import React, { useState } from 'react';
import { Map as MapIcon, Play, Wrench } from 'lucide-react';
import { LANG_OPTIONS, useI18n } from '../i18n';
import type { StageId } from '../game/types';

interface LandingOverlayProps {
  currentStageId: StageId;
  onStartRace: () => void;
  onOpenGarage: () => void;
  onOpenStages: () => void;
}

const HERO_ART_SRC = '/assets/aistudio/image_2fdba539_06e988b7.jpg';

export const LandingOverlay: React.FC<LandingOverlayProps> = ({
  currentStageId,
  onStartRace,
  onOpenGarage,
  onOpenStages,
}) => {
  const { lang, t, setLang } = useI18n();
  const [imgFailed, setImgFailed] = useState(false);
  const currentStageName = t.stages.names[currentStageId].primary;

  return (
    <section
      dir={t.dir}
      aria-label={t.landing.ariaLabel}
      className="fixed inset-0 z-30 w-[100vw] h-[100dvh] overflow-hidden bg-[#120804] flex flex-col items-center justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
    >
      {/* Atmospheric Full-Bleed Sunset Canyon Backdrop (blends emblem seamlessly on any aspect ratio) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 40%, #6b3112 0%, #331607 42%, #160a04 78%, #0c0502 100%)',
          }}
        />
        {!imgFailed && (
          <img
            src={HERO_ART_SRC}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-28 scale-110 blur-2xl saturate-125"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,7,3,0.72) 0%, rgba(16,7,3,0.22) 38%, rgba(16,7,3,0.34) 68%, rgba(10,4,2,0.9) 100%)',
          }}
        />
      </div>

      {/* Top Row: Quiet Stage Line + Compact Language Switcher */}
      <div className="relative z-10 w-full max-w-2xl flex items-center justify-between gap-2 shrink-0 pt-1">
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-amber-200/85 whitespace-nowrap truncate">
          <span>{t.landing.currentStage}</span>
          <span className="mx-2 text-amber-400/55" aria-hidden="true">·</span>
          <span className="text-amber-100">{currentStageName}</span>
        </p>

        <div
          dir="ltr"
          role="group"
          aria-label={t.landing.langGroupAria}
          className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[rgba(20,14,10,0.85)] border border-amber-300/30 shrink-0"
        >
          {LANG_OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                title={opt.name}
                aria-pressed={active}
                className={`px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-display font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-400 text-[#1a0b03]'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center Focal Anchor: User's ZDR Desert Rally Artwork + Headline & Actions */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-3 sm:gap-5 w-full max-w-xl my-auto min-h-0 landing-fade-in">
        {/* Seamless Feathered Emblem Artwork */}
        <div className="relative flex items-center justify-center shrink-0">
          {!imgFailed ? (
            <img
              src={HERO_ART_SRC}
              alt={t.landing.emblemAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="landing-emblem-mask block w-[min(82vw,44dvh,420px)] h-[min(82vw,44dvh,420px)] object-contain select-none pointer-events-none"
              draggable={false}
            />
          ) : (
            <div className="w-[min(78vw,34dvh,320px)] h-[min(42vw,20dvh,180px)] flex flex-col items-center justify-center rounded-2xl border border-amber-400/35 bg-[#1e0f07]/85 px-6 text-center">
              <h1 className="font-display italic font-black text-5xl sm:text-6xl tracking-tight zdr-emblem-text">
                ZDR
              </h1>
              <span className="font-display font-bold text-sm tracking-[0.28em] text-amber-100 mt-1">
                DESERT RALLY
              </span>
            </div>
          )}
        </div>

        {/* Accessible Primary Heading (visually concise tagline below artwork) */}
        <div className="flex flex-col items-center gap-1.5 px-2 text-center">
          <h1 className="sr-only">{t.landing.srHeading}</h1>
          <p className="text-sm sm:text-base font-semibold text-amber-50/92 max-w-md leading-relaxed text-balance drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            {t.landing.tagline}
          </p>
        </div>

        {/* Primary Action + Secondary Row */}
        <div className="flex flex-col items-center gap-2.5 sm:gap-3 w-full max-w-xs sm:max-w-sm mt-1">
          <button
            type="button"
            onClick={onStartRace}
            className="metal-btn-gold w-full min-h-[52px] px-8 py-3 rounded-xl flex items-center justify-center gap-2.5 text-[#1a0b03] font-black text-base sm:text-lg tracking-wide transition-transform duration-150 active:scale-[0.97] hover:scale-[1.015] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120804] cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current shrink-0" />
            <span>{t.landing.startRace}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 w-full">
            <button
              type="button"
              onClick={onOpenGarage}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[rgba(20,14,10,0.84)] hover:bg-[rgba(38,24,14,0.92)] border border-amber-300/35 hover:border-amber-300/70 text-amber-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{t.landing.garage}</span>
            </button>
            <button
              type="button"
              onClick={onOpenStages}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[rgba(20,14,10,0.84)] hover:bg-[rgba(38,24,14,0.92)] border border-amber-300/35 hover:border-amber-300/70 text-amber-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{t.landing.stages}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Quiet Metadata (zero pill boxes, typographic separators) */}
      <footer className="relative z-10 flex items-center justify-center shrink-0 pt-2">
        <p className="text-[11px] sm:text-xs font-medium text-amber-100/70 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center font-mono-num">
          <span>{t.landing.metaTracks}</span>
          <span className="text-amber-400/45" aria-hidden="true">·</span>
          <span>{t.landing.metaRacers}</span>
          <span className="text-amber-400/45" aria-hidden="true">·</span>
          <span>{t.landing.metaControls}</span>
        </p>
      </footer>
    </section>
  );
};
