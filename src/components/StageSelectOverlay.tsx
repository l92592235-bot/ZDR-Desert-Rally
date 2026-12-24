import React from 'react';
import { Check, Flame, Lock, Moon, Snowflake, Sun, Trophy, X } from 'lucide-react';
import { isStageUnlocked, STAGES, type StageId } from '../game/types';
import { useI18n } from '../i18n';

interface StageSelectOverlayProps {
  coins: number;
  wins: number;
  selectedStageId: StageId;
  unlockedStages: StageId[];
  stageBestLaps: Record<string, number | null>;
  onSelectStage: (id: StageId) => void;
  onUnlockStage: (id: StageId) => void;
  onUnlockAllStages: () => void;
  onClose: () => void;
}

function formatLapTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const s = Math.floor(rem);
  const tenths = Math.floor((rem - s) * 10);
  return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

const STAGE_ICONS: Record<StageId, React.FC<{ className?: string }>> = {
  desert_canyon: Sun,
  night_dunes: Moon,
  snowy_peaks: Snowflake,
  volcanic_canyon: Flame,
};

export const StageSelectOverlay: React.FC<StageSelectOverlayProps> = ({
  coins,
  wins,
  selectedStageId,
  unlockedStages,
  stageBestLaps,
  onSelectStage,
  onUnlockStage,
  onUnlockAllStages,
  onClose,
}) => {
  const { t } = useI18n();
  const hasLockedStage = STAGES.some(
    (s) => !isStageUnlocked({ unlockedStages, firstPlaceWins: wins }, s)
  );

  return (
    <div
      dir="ltr"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t.stages.dialogAria}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-panel rounded-2xl sm:rounded-3xl w-full max-w-2xl p-3.5 sm:p-5 space-y-3 sm:space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-display font-bold tracking-wider text-amber-300">
              {t.stages.title}
            </h2>
            <p dir={t.dir} className="text-[11px] text-stone-300">
              {t.stages.subtitle(wins)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hud-panel-subtle px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-mono-num font-bold text-amber-300">
              <span>{coins.toLocaleString('en-US')}</span>
              <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-amber-950 inline-flex items-center justify-center text-[9px] font-black">
                $
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.stages.closeAria}
              className="w-8 h-8 rounded-full hud-panel-subtle flex items-center justify-center text-stone-200 hover:text-amber-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {STAGES.map((stage) => {
            const unlocked = isStageUnlocked({ unlockedStages, firstPlaceWins: wins }, stage);
            const active = selectedStageId === stage.id;
            const canBuy = coins >= stage.unlockCost;
            const bestLap = stageBestLaps[stage.id] ?? null;
            const Icon = STAGE_ICONS[stage.id];

            return (
              <div
                key={stage.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between bg-stone-950/90 transition-colors ${
                  active
                    ? 'border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.28)]'
                    : unlocked
                    ? 'border-white/15 hover:border-amber-400/50'
                    : 'border-white/10'
                }`}
              >
                {/* Theme preview header */}
                <div
                  className="relative h-20 sm:h-24 p-2.5 flex flex-col justify-between"
                  style={{ background: stage.previewGradient }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[9px] font-display font-bold tracking-widest px-2 py-0.5 rounded bg-black/65 border ${stage.accentClass}`}
                    >
                      {t.stages.difficulty[stage.difficulty]}
                    </span>
                    <div className="w-7 h-7 rounded-full bg-black/55 border border-white/25 flex items-center justify-center text-white">
                      {unlocked ? <Icon className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5 text-amber-300" />}
                    </div>
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-sm sm:text-base font-display font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] leading-tight">
                        {stage.nameEn}
                      </div>
                      <div dir={t.dir} className="text-[11px] font-bold text-amber-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        {t.stages.names[stage.id].primary}
                      </div>
                    </div>
                    {bestLap !== null && (
                      <span className="text-[9px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-black/65 text-amber-300 border border-amber-400/30">
                        {formatLapTime(bestLap)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Info & Action Row */}
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <p dir={t.dir} className="text-[10.5px] text-stone-300 leading-snug flex-1">
                    {t.stages.names[stage.id].subtitle}
                  </p>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectStage(stage.id)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                        active
                          ? 'metal-btn-green text-white'
                          : 'bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-400/40'
                      }`}
                    >
                      {active ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>{t.stages.active}</span>
                        </>
                      ) : (
                        t.stages.select
                      )}
                    </button>
                  ) : (
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onUnlockStage(stage.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-display font-bold whitespace-nowrap transition-transform active:scale-95 ${
                          canBuy
                            ? 'metal-btn-gold text-amber-950 cursor-pointer'
                            : 'bg-stone-800 text-stone-400 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {t.stages.unlock(stage.unlockCost)}
                      </button>
                      <span className="text-[8.5px] font-display text-stone-400 flex items-center gap-0.5">
                        <Trophy className="w-2.5 h-2.5 text-amber-400" />
                        {t.stages.orWins(stage.winsRequired)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {hasLockedStage && (
          <div className="flex justify-end border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={onUnlockAllStages}
              className="px-2.5 py-1 rounded-md text-[10px] font-display font-bold tracking-wide bg-stone-800/90 hover:bg-stone-700 text-amber-300 border border-amber-400/35 cursor-pointer active:scale-95 transition-transform"
            >
              {t.stages.unlockAllTest}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
