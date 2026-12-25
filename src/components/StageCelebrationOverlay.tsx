import React, { useMemo } from 'react';
import { Flame, Moon, Snowflake, Sparkles, Sun } from 'lucide-react';
import type { StageId } from '../game/types';
import { useI18n } from '../i18n';

interface StageCelebrationOverlayProps {
  stageId: StageId;
  milestoneCoins: number;
  celebrationKey: number;
  reason?: 'coins' | 'laps';
  lapsCompleted?: number;
  cycle?: number;
}

const CONFETTI_COLORS = [
  '#fbbf24',
  '#f97316',
  '#38bdf8',
  '#22c55e',
  '#f43f5e',
  '#a78bfa',
  '#fef08a',
  '#2dd4bf',
];

const STAGE_ICON: Record<StageId, React.FC<{ className?: string }>> = {
  desert_canyon: Sun,
  night_dunes: Moon,
  snowy_peaks: Snowflake,
  volcanic_canyon: Flame,
};

const STAGE_ACCENT: Record<StageId, string> = {
  desert_canyon: 'border-amber-300/80 shadow-[0_0_40px_rgba(251,191,36,0.45)]',
  night_dunes: 'border-sky-300/85 shadow-[0_0_42px_rgba(56,189,248,0.5)]',
  snowy_peaks: 'border-cyan-200/90 shadow-[0_0_42px_rgba(165,243,252,0.52)]',
  volcanic_canyon: 'border-orange-400/90 shadow-[0_0_44px_rgba(249,115,22,0.55)]',
};

const STAGE_ICON_BG: Record<StageId, string> = {
  desert_canyon: 'from-amber-400 to-orange-600 text-amber-950',
  night_dunes: 'from-sky-300 to-indigo-600 text-white',
  snowy_peaks: 'from-cyan-100 to-sky-500 text-sky-950',
  volcanic_canyon: 'from-amber-300 to-red-600 text-white',
};

interface ConfettiPiece {
  leftPct: number;
  delayMs: number;
  durationMs: number;
  width: number;
  height: number;
  color: string;
  driftX: number;
  rotDeg: number;
  round: boolean;
}

export const StageCelebrationOverlay: React.FC<StageCelebrationOverlayProps> = ({
  stageId,
  milestoneCoins,
  celebrationKey,
  reason = 'coins',
  lapsCompleted = 3,
  cycle = 0,
}) => {
  const { t } = useI18n();
  const Icon = STAGE_ICON[stageId];
  const stageName = t.stages.names[stageId].primary;

  // Deterministic lightweight confetti burst (GPU transform-only, zero canvas/rAF cost)
  const pieces = useMemo<ConfettiPiece[]>(() => {
    const out: ConfettiPiece[] = [];
    for (let i = 0; i < 40; i++) {
      const seed = (i * 9301 + 49297 + celebrationKey * 233) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 773) % 233280) / 233280;
      out.push({
        leftPct: 4 + ((i + 0.5) / 40) * 92 + (r1 - 0.5) * 4,
        delayMs: Math.round(r2 * 480),
        durationMs: Math.round(1650 + r3 * 750),
        width: 7 + Math.round(r1 * 6),
        height: r2 > 0.5 ? 12 + Math.round(r3 * 6) : 7 + Math.round(r3 * 4),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        driftX: Math.round((r3 - 0.5) * 140),
        rotDeg: Math.round(280 + r1 * 520) * (i % 2 === 0 ? 1 : -1),
        round: i % 5 === 0,
      });
    }
    return out;
  }, [celebrationKey]);

  return (
    <div
      key={celebrationKey}
      dir={t.dir}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden flex items-center justify-center px-4"
    >
      {/* Subtle festive radial flash */}
      <div
        className="celebration-flash absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(251,191,36,0.28) 0%, rgba(249,115,22,0.1) 42%, rgba(0,0,0,0) 75%)',
        }}
        aria-hidden="true"
      />

      {/* Colorful Confetti Rain */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        {pieces.map((p, idx) => (
          <span
            key={idx}
            className="celebration-confetti absolute -top-6 block"
            style={{
              left: `${p.leftPct}%`,
              width: `${p.width}px`,
              height: `${p.height}px`,
              borderRadius: p.round ? '9999px' : '2px',
              backgroundColor: p.color,
              animationDelay: `${p.delayMs}ms`,
              animationDuration: `${p.durationMs}ms`,
              ['--confetti-drift' as string]: `${p.driftX}px`,
              ['--confetti-rot' as string]: `${p.rotDeg}deg`,
            }}
          />
        ))}
      </div>

      {/* Bold Milestone Banner */}
      <div
        className={`celebration-banner relative flex flex-col items-center text-center gap-2 sm:gap-2.5 px-6 sm:px-9 py-5 sm:py-6 rounded-3xl bg-[rgba(14,10,8,0.92)] border-2 max-w-md w-full ${STAGE_ACCENT[stageId]}`}
      >
        <div
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-lg ${STAGE_ICON_BG[stageId]}`}
        >
          <Icon className="w-7 h-7 sm:w-8 sm:h-8" />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-display font-bold tracking-[0.22em] text-amber-300 uppercase">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{cycle > 0 && stageId === 'desert_canyon' ? t.celebration.cycleBadge(cycle + 1) : t.celebration.badge}</span>
          <Sparkles className="w-3.5 h-3.5" />
        </div>

        <h2 className="font-display font-black text-xl sm:text-2xl leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          {t.celebration.unlockedTitle(stageName)}
        </h2>

        <div className="flex items-center gap-2 text-xs font-mono-num font-bold text-amber-200">
          <span>
            {reason === 'laps'
              ? t.celebration.lapsDone(lapsCompleted)
              : t.celebration.milestoneReached(milestoneCoins)}
          </span>
          <span className="text-amber-400/50" aria-hidden="true">·</span>
          <span className="font-display font-semibold text-stone-200">{t.celebration.entering}</span>
        </div>
      </div>
    </div>
  );
};
