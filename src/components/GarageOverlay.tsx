import React from 'react';
import { ChevronLeft, Cog, Disc, Gauge, Map, Shield, SlidersHorizontal, Timer, Wind } from 'lucide-react';
import {
  computeVehicleStats,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_OPTIONS,
  type PlayerUpgrades,
  type UpgradeKey,
} from '../game/types';
import { ZdrEmblem } from './ZdrEmblem';
import { useI18n } from '../i18n';

interface GarageOverlayProps {
  coins: number;
  paintId: string;
  upgrades: PlayerUpgrades;
  currentStageName: string;
  onOpenStages: () => void;
  onUpgrade: (key: UpgradeKey) => void;
  onSelectPaint: (paintId: string) => void;
  onEquipAndDrive: () => void;
  onBack: () => void;
}

const UPGRADE_CARDS: Array<{
  key: UpgradeKey;
  title: string;
  shortTitle: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { key: 'turbo', title: 'TURBO ENGINE', shortTitle: 'TURBO', Icon: Cog },
  { key: 'tires', title: 'SAND TIRES', shortTitle: 'TIRES', Icon: Disc },
  { key: 'suspension', title: 'SUSPENSION', shortTitle: 'SUSP.', Icon: SlidersHorizontal },
];

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  coins,
  paintId,
  upgrades,
  currentStageName,
  onOpenStages,
  onUpgrade,
  onSelectPaint,
  onEquipAndDrive,
  onBack,
}) => {
  const { t } = useI18n();
  const stats = computeVehicleStats(upgrades);

  const statRows = [
    { label: t.garage.stats.speed, short: t.garage.stats.speedShort, value: stats.speed, Icon: Gauge },
    { label: t.garage.stats.acceleration, short: t.garage.stats.accelerationShort, value: stats.acceleration, Icon: Timer },
    { label: t.garage.stats.handling, short: t.garage.stats.handlingShort, value: stats.handling, Icon: Wind },
    { label: t.garage.stats.durability, short: t.garage.stats.durabilityShort, value: stats.durability, Icon: Shield },
  ];

  return (
    <div
      dir="ltr"
      className="absolute inset-0 w-full h-full max-w-full max-h-full z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] overflow-hidden"
    >
      {/* Top Section: Header Bar + Responsive Stats */}
      <div className="flex flex-col gap-2.5 sm:gap-4 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.garage.backAria}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full hud-panel-subtle flex items-center justify-center text-stone-100 hover:border-amber-400/60 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <ZdrEmblem size="sm" subtitle={t.garage.subtitle} />

          <div className="pointer-events-auto hud-panel-subtle px-3 py-1.5 rounded-xl flex items-center gap-1.5 shrink-0">
            <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
              {coins.toLocaleString('en-US')}
            </span>
            <span
              className="w-4 h-4 rounded-full bg-amber-400 border border-amber-200 inline-flex items-center justify-center text-[10px] font-black text-amber-950"
              aria-hidden="true"
            >
              $
            </span>
          </div>
        </div>

        {/* Mobile Compact Horizontal 4-Stat Strip (leaves center 3D buggy 100% open) */}
        <div className="md:hidden hud-panel rounded-xl px-2.5 py-2 grid grid-cols-4 gap-2 pointer-events-none">
          {statRows.map(({ short, value }) => (
            <div key={short} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[9px] font-display font-bold leading-none">
                <span className="text-stone-300">{short}</span>
                <span className="font-mono-num text-amber-300">{value}%</span>
              </div>
              <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-[width] duration-200"
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Left Stats Rail */}
        <div className="hidden md:block self-start w-52 hud-panel p-3.5 rounded-2xl space-y-2.5 text-[11px] font-bold pointer-events-none">
          {statRows.map(({ label, value, Icon }) => (
            <div key={label}>
              <div className="flex items-center justify-between text-stone-200 mb-1">
                <span className="flex items-center gap-1.5 font-display tracking-wider">
                  <Icon className="w-3.5 h-3.5 text-amber-400" />
                  {label}
                </span>
                <span className="font-mono-num text-amber-300">{value}%</span>
              </div>
              <div className="h-2 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-[width] duration-200"
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Section: Drag Hint + Compact Fully-Visible Upgrades Dock */}
      <div className="flex flex-col items-center gap-1.5 sm:gap-2 w-full shrink-0">
        <div
          dir={t.dir}
          className="text-[10px] sm:text-[11px] font-semibold text-amber-100/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        >
          {t.garage.dragHint}
        </div>

        <div className="pointer-events-auto hud-panel rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 max-w-xl w-full space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5 sm:pb-2">
            <span className="text-[11px] sm:text-xs font-display font-bold tracking-wider text-stone-100 whitespace-nowrap">
              {t.garage.upgradesTitle}
            </span>
            <button
              type="button"
              onClick={onOpenStages}
              className="flex items-center gap-1.5 text-[9.5px] sm:text-[10.5px] font-display font-bold tracking-wider bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Map className="w-3 h-3 text-amber-300" />
              <span className="sm:hidden">{t.garage.selectStage}</span>
              <span className="hidden sm:inline">{`${t.garage.stagesPrefix} · ${currentStageName.toUpperCase()}`}</span>
            </button>
          </div>

          {/* 3 Compact Performance Upgrade Cards (no clipping or button overflow) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
            {UPGRADE_CARDS.map(({ key, Icon }) => {
              const lvl = upgrades[key];
              const isMax = lvl >= MAX_UPGRADE_LEVEL;
              const cost = getUpgradeCost(lvl);
              const canAfford = coins >= cost && !isMax;
              const uCopy = t.garage.upgrades[key];

              return (
                <div
                  key={key}
                  className="bg-stone-900/90 border border-white/10 rounded-xl sm:rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between gap-1.5 sm:gap-2 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-display font-bold tracking-wide text-stone-200 whitespace-nowrap">
                      <span className="sm:hidden">{uCopy.short}</span>
                      <span className="hidden sm:inline">{uCopy.title}</span>
                    </div>
                    <div className="my-1 sm:my-2 flex items-center justify-center">
                      <Icon className="w-5 h-5 sm:w-7 sm:h-7 text-amber-400" />
                    </div>
                    <div className="flex justify-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span
                          key={n}
                          className={`h-1.5 w-2.5 sm:w-3.5 rounded-sm ${
                            n <= lvl ? 'bg-amber-400' : 'bg-stone-700'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-[9px] sm:text-[10px] font-mono-num text-stone-400 mt-0.5 sm:mt-1">
                      {t.garage.lvlPrefix} {lvl}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onUpgrade(key)}
                    className={`w-full py-1.5 px-1 rounded-lg text-[10px] sm:text-[11px] font-display font-bold leading-none transition-transform active:scale-95 whitespace-nowrap overflow-hidden ${
                      isMax
                        ? 'bg-stone-800 text-emerald-400 border border-emerald-500/30 cursor-default'
                        : canAfford
                        ? 'metal-btn-gold text-amber-950 cursor-pointer'
                        : 'bg-stone-800 text-stone-400 border border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? (
                      t.garage.maxed
                    ) : (
                      <>
                        <span className="sm:hidden inline-flex items-center gap-1">
                          <span>{cost}</span>
                          <span className="text-[9px] opacity-85">{t.garage.upgShort}</span>
                        </span>
                        <span className="hidden sm:inline">{`${cost} ${t.garage.upgrade}`}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Paint Swatches + EQUIP & DRIVE CTA — always on ONE clean row */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span className="hidden sm:inline text-[11px] font-display font-bold tracking-wider text-stone-300">
                {t.garage.bodyPaint}
              </span>
              {PAINT_OPTIONS.map((p) => {
                const active = paintId === p.id;
                const pLabel = t.garage.paints[p.id] ?? p.label;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPaint(p.id)}
                    title={pLabel}
                    aria-label={pLabel}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full transition-transform cursor-pointer shrink-0 ${p.swatchClass} ${
                      active
                        ? 'ring-2 ring-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                        : 'ring-1 ring-white/25 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={onEquipAndDrive}
              className="metal-btn-green px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl font-display font-bold text-[11px] sm:text-xs tracking-wider text-white cursor-pointer active:scale-95 transition-transform whitespace-nowrap shrink-0"
            >
              {t.garage.equipDrive}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
