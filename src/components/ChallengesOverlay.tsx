import React from 'react';
import { CheckCircle2, Trophy, X } from 'lucide-react';
import { CHALLENGE_DEFS, type ChallengeProgress } from '../game/types';
import { useI18n } from '../i18n';

interface ChallengesOverlayProps {
  challenges: Record<string, ChallengeProgress>;
  onClaim: (id: string) => void;
  onClose: () => void;
}

export const ChallengesOverlay: React.FC<ChallengesOverlayProps> = ({
  challenges,
  onClaim,
  onClose,
}) => {
  const { t } = useI18n();

  return (
    <div
      dir={t.dir}
      className="fixed inset-0 z-30 bg-black/72 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="hud-panel rounded-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-black text-white">{t.challenges.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.challenges.closeAria}
            className="w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[70vh] overflow-y-auto">
          {CHALLENGE_DEFS.map((def) => {
            const prog = challenges[def.id] ?? { value: 0, claimed: false };
            const isDrift = def.id === 'drift_master';
            const displayVal = isDrift ? (prog.value / 10).toFixed(1) : Math.floor(Math.min(def.target, prog.value));
            const displayTarget = isDrift ? (def.target / 10).toFixed(1) : def.target;
            const pct = Math.min(100, Math.round((prog.value / def.target) * 100));
            const completed = prog.value >= def.target;
            const copy = t.challenges.items[def.id] ?? { title: def.title, subtitle: def.subtitle };

            return (
              <div
                key={def.id}
                className="bg-stone-900/85 border border-white/10 rounded-xl p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-white">{copy.title}</div>
                    <div className="text-xs text-stone-400 mt-0.5">{copy.subtitle}</div>
                  </div>
                  <div className="font-mono-num text-xs font-bold text-amber-400 whitespace-nowrap">
                    {isDrift ? `×${displayVal} / ×${displayTarget}` : `${displayVal} / ${displayTarget}`}
                  </div>
                </div>

                <div className="w-full h-2 bg-stone-800 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-200 ${
                      completed ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-xs text-stone-300 font-semibold">
                    {t.challenges.reward(def.reward)}
                  </span>

                  {prog.claimed ? (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.challenges.claimed}</span>
                    </span>
                  ) : completed ? (
                    <button
                      type="button"
                      onClick={() => onClaim(def.id)}
                      className="metal-btn-gold px-3.5 py-1 rounded-lg text-xs font-black text-amber-950 cursor-pointer active:scale-95 transition-transform"
                    >
                      {t.challenges.claim}
                    </button>
                  ) : (
                    <span className="font-mono-num text-[11px] font-bold text-stone-400">
                      {pct}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
