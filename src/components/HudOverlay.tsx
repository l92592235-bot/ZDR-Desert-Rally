import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, RotateCcw, Trophy, Volume2, VolumeX, Wrench, Zap } from 'lucide-react';
import { getNextStageMilestone, getStageDef, getStageForScore, getStageIndex, type HudSnapshot, type StageId, STAGES, type TouchInputState } from '../game/types';
import { ZdrEmblem } from './ZdrEmblem';
import { useI18n } from '../i18n';

interface HudOverlayProps {
  hud: HudSnapshot;
  stageId: StageId;
  coins: number;
  totalCoinsEarned: number;
  claimableCount: number;
  steerMode: 'drag' | 'btns';
  autoGas: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onOpenGarage: () => void;
  onOpenChallenges: () => void;
  onToggleSteerMode: () => void;
  onToggleAutoGas: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onResetTrack: () => void;
  onTouchChange: (partial: Partial<TouchInputState>) => void;
}

type DigitalTouchKey = 'left' | 'right' | 'gas' | 'brake' | 'boost';
const DRAG_MAX_PX = 42;
const DRAG_DEADZONE_PX = 3;

function formatLapTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const s = Math.floor(rem);
  const tenths = Math.floor((rem - s) * 10);
  return `${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  stageId,
  coins,
  totalCoinsEarned,
  claimableCount,
  steerMode,
  autoGas,
  minimapRef,
  onOpenGarage,
  onOpenChallenges,
  onToggleSteerMode,
  onToggleAutoGas,
  onCycleCamera,
  onToggleMute,
  onResetTrack,
  onTouchChange,
}) => {
  const { t } = useI18n();
  const effectiveScore = Math.max(totalCoinsEarned, getStageDef(stageId).milestoneCoins);
  const effectiveStageIdx = Math.max(
    getStageIndex(stageId),
    getStageIndex(getStageForScore(effectiveScore).id)
  );
  const effectiveStageId = STAGES[effectiveStageIdx].id;
  const nextMilestone = getNextStageMilestone(effectiveStageId, effectiveScore);
  // Multi-touch registry for pedals, nitro & button steering
  const activePointersRef = useRef<Map<number, DigitalTouchKey>>(new Map());
  const steerPadRef = useRef<HTMLDivElement | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [dragVisual, setDragVisual] = useState<{ originX: number; originY: number; dx: number } | null>(null);
  const [pressed, setPressed] = useState<Record<DigitalTouchKey, boolean>>({
    left: false,
    right: false,
    gas: false,
    brake: false,
    boost: false,
  });

  const syncPressedState = useCallback(() => {
    const next: Record<DigitalTouchKey, boolean> = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      boost: false,
    };
    activePointersRef.current.forEach((key) => {
      next[key] = true;
    });
    setPressed(next);
    onTouchChange(next);
  }, [onTouchChange]);

  const endDragSteer = useCallback(() => {
    dragPointerIdRef.current = null;
    dragOriginRef.current = null;
    setDragVisual(null);
    onTouchChange({ steerAxis: null });
  }, [onTouchChange]);

  useEffect(() => {
    if (steerMode !== 'drag' && dragPointerIdRef.current !== null) {
      endDragSteer();
    }
  }, [steerMode, endDragSteer]);

  useEffect(() => {
    const clearAll = () => {
      if (activePointersRef.current.size > 0) {
        activePointersRef.current.clear();
        syncPressedState();
      }
      if (dragPointerIdRef.current !== null) {
        endDragSteer();
      }
    };
    const releasePointer = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncPressedState();
      }
      if (dragPointerIdRef.current === e.pointerId) {
        endDragSteer();
      }
    };
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', clearAll);
      activePointersRef.current.clear();
    };
  }, [syncPressedState, endDragSteer]);

  // Smooth Touch-Drag Steering handlers for the left half of the screen
  const dragZoneHandlers = {
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (dragPointerIdRef.current !== null) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback relies on window pointerup/cancel listeners
      }
      dragPointerIdRef.current = e.pointerId;
      dragOriginRef.current = { x: e.clientX, y: e.clientY };
      setDragVisual({ originX: e.clientX, originY: e.clientY, dx: 0 });
      onTouchChange({ steerAxis: 0 });
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragPointerIdRef.current !== e.pointerId || !dragOriginRef.current) return;
      let rawDx = e.clientX - dragOriginRef.current.x;

      // Smart sliding anchor: if thumb goes beyond max range, drag the origin along
      // so reversing direction even a few pixels immediately counter-steers!
      if (rawDx > DRAG_MAX_PX) {
        dragOriginRef.current.x = e.clientX - DRAG_MAX_PX;
        rawDx = DRAG_MAX_PX;
      } else if (rawDx < -DRAG_MAX_PX) {
        dragOriginRef.current.x = e.clientX + DRAG_MAX_PX;
        rawDx = -DRAG_MAX_PX;
      }

      // Engine steering sign: +1 = left (negative dx), -1 = right (positive dx)
      const absDx = Math.abs(rawDx);
      let axis = 0;
      if (absDx > DRAG_DEADZONE_PX) {
        const linear = (absDx - DRAG_DEADZONE_PX) / (DRAG_MAX_PX - DRAG_DEADZONE_PX);
        // Responsive curve: nimble small corrections + effortless full lock
        axis = -Math.sign(rawDx) * Math.pow(Math.min(1, linear), 0.78);
      }

      setDragVisual({
        originX: dragOriginRef.current.x,
        originY: dragOriginRef.current.y,
        dx: rawDx,
      });
      onTouchChange({ steerAxis: axis });
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragPointerIdRef.current === e.pointerId) {
        endDragSteer();
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragPointerIdRef.current === e.pointerId) {
        endDragSteer();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragPointerIdRef.current === e.pointerId) {
        endDragSteer();
      }
    },
  };

  // Smooth thumb-sliding steering pad: slide freely between Left (<) and Right (>) without lifting
  const resolveSteerDir = (clientX: number): 'left' | 'right' => {
    const rect = steerPadRef.current?.getBoundingClientRect();
    if (!rect) return 'left';
    return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
  };

  const steerPadHandlers = {
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback relies on window pointerup/leave listeners
      }
      activePointersRef.current.set(e.pointerId, resolveSteerDir(e.clientX));
      syncPressedState();
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      const nextDir = resolveSteerDir(e.clientX);
      if (activePointersRef.current.get(e.pointerId) !== nextDir) {
        activePointersRef.current.set(e.pointerId, nextDir);
        syncPressedState();
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      // Only release if the browser rejected pointer capture
      if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncPressedState();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
  };

  const makePressHandlers = (key: DigitalTouchKey) => ({
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback relies on window pointerup/leave listeners
      }
      activePointersRef.current.set(e.pointerId, key);
      syncPressedState();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncPressedState();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      activePointersRef.current.delete(e.pointerId);
      syncPressedState();
    },
  });

  // Tachometer SVG math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const arcSpan = circumference * 0.75;
  const speedRatio = Math.min(1, hud.speedKmh / Math.max(120, hud.maxSpeedKmh * 1.15));
  const strokeDashoffset = arcSpan * (1 - Math.max(0.03, hud.rpmRatio * 0.85 + speedRatio * 0.15));
  const rpmColor = hud.boostActive
    ? '#38bdf8'
    : hud.rpmRatio > 0.86
    ? '#ef4444'
    : hud.rpmRatio > 0.62
    ? '#f97316'
    : '#f59e0b';

  // Nitro circular charge ring math
  const nitroR = 29;
  const nitroCirc = 2 * Math.PI * nitroR;
  const nitroFill = Math.max(0, Math.min(1, hud.boostCharge));
  const nitroDashOffset = nitroCirc * (1 - nitroFill);
  const nitroColor = hud.boostActive ? '#7dd3fc' : nitroFill > 0.18 ? '#38bdf8' : '#64748b';

  const camLabel =
    hud.cameraMode === 'chase' ? t.hud.camChase : hud.cameraMode === 'far' ? t.hud.camFar : t.hud.camHood;

  // Anime/arcade edge speed lines: fade in gently above 65% base top speed, full crispness during Nitro
  const baseSpeedRatio = hud.speedKmh / Math.max(120, hud.maxSpeedKmh);
  const speedLinesOpacity = hud.boostActive
    ? Math.min(0.88, 0.55 + Math.max(0, baseSpeedRatio - 0.35) * 0.4)
    : baseSpeedRatio > 0.65
    ? Math.min(0.58, ((baseSpeedRatio - 0.65) / 0.45) * 0.55)
    : 0;

  return (
    <div
      dir="ltr"
      className="hud-root box-border absolute inset-0 w-full h-full max-w-[100vw] max-h-[100dvh] overflow-hidden z-10 pointer-events-none flex flex-col justify-between pl-[max(8px,env(safe-area-inset-left))] pr-[max(8px,env(safe-area-inset-right))] pt-[max(10px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] sm:p-5 sm:pb-[max(20px,env(safe-area-inset-bottom))] sm:pt-[max(16px,env(safe-area-inset-top))]"
    >
      {/* Subtle Anime/Arcade White Edge Speed Lines (center stays 100% clear) */}
      {speedLinesOpacity > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-150 -z-10"
          style={{ opacity: speedLinesOpacity }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full"
          >
            <g className="speed-lines-layer-a" fill="rgba(255,255,255,0.85)">
              <polygon points="500,500 500,0 510,0" opacity="0.55" transform="rotate(8 500 500) translate(0 -340)" />
              <polygon points="500,500 500,0 508,0" opacity="0.6" transform="rotate(26 500 500) translate(0 -370)" />
              <polygon points="500,500 500,0 511,0" opacity="0.5" transform="rotate(44 500 500) translate(0 -330)" />
              <polygon points="500,500 500,0 507,0" opacity="0.65" transform="rotate(63 500 500) translate(0 -355)" />
              <polygon points="500,500 500,0 510,0" opacity="0.52" transform="rotate(84 500 500) translate(0 -365)" />
              <polygon points="500,500 500,0 508,0" opacity="0.58" transform="rotate(102 500 500) translate(0 -345)" />
              <polygon points="500,500 500,0 511,0" opacity="0.6" transform="rotate(124 500 500) translate(0 -360)" />
              <polygon points="500,500 500,0 509,0" opacity="0.48" transform="rotate(142 500 500) translate(0 -375)" />
              <polygon points="500,500 500,0 510,0" opacity="0.55" transform="rotate(162 500 500) translate(0 -350)" />
              <polygon points="500,500 500,0 508,0" opacity="0.62" transform="rotate(184 500 500) translate(0 -365)" />
              <polygon points="500,500 500,0 511,0" opacity="0.5" transform="rotate(205 500 500) translate(0 -335)" />
              <polygon points="500,500 500,0 507,0" opacity="0.6" transform="rotate(223 500 500) translate(0 -355)" />
              <polygon points="500,500 500,0 510,0" opacity="0.54" transform="rotate(244 500 500) translate(0 -368)" />
              <polygon points="500,500 500,0 508,0" opacity="0.6" transform="rotate(266 500 500) translate(0 -342)" />
              <polygon points="500,500 500,0 511,0" opacity="0.56" transform="rotate(288 500 500) translate(0 -360)" />
              <polygon points="500,500 500,0 508,0" opacity="0.52" transform="rotate(312 500 500) translate(0 -340)" />
              <polygon points="500,500 500,0 510,0" opacity="0.64" transform="rotate(334 500 500) translate(0 -362)" />
              <polygon points="500,500 500,0 509,0" opacity="0.5" transform="rotate(352 500 500) translate(0 -350)" />
            </g>
            <g className="speed-lines-layer-b" fill={hud.boostActive ? 'rgba(224,242,254,0.92)' : 'rgba(255,255,255,0.75)'}>
              <polygon points="500,500 496,0 506,0" opacity="0.45" transform="rotate(17 500 500) translate(0 -395)" />
              <polygon points="500,500 497,0 504,0" opacity="0.55" transform="rotate(53 500 500) translate(0 -385)" />
              <polygon points="500,500 496,0 506,0" opacity="0.48" transform="rotate(93 500 500) translate(0 -392)" />
              <polygon points="500,500 497,0 505,0" opacity="0.52" transform="rotate(133 500 500) translate(0 -380)" />
              <polygon points="500,500 496,0 506,0" opacity="0.46" transform="rotate(173 500 500) translate(0 -398)" />
              <polygon points="500,500 497,0 505,0" opacity="0.56" transform="rotate(214 500 500) translate(0 -388)" />
              <polygon points="500,500 496,0 506,0" opacity="0.48" transform="rotate(255 500 500) translate(0 -394)" />
              <polygon points="500,500 497,0 504,0" opacity="0.54" transform="rotate(299 500 500) translate(0 -382)" />
              <polygon points="500,500 496,0 506,0" opacity="0.5" transform="rotate(343 500 500) translate(0 -392)" />
            </g>
          </svg>
        </div>
      )}
      {/* Left-Side Invisible Touch-Drag Steering Zone (never overlaps top HUD or right pedals) */}
      {steerMode === 'drag' && (
        <div
          {...dragZoneHandlers}
          className="absolute left-0 top-24 bottom-0 w-[58%] z-0 pointer-events-auto touch-none select-none"
          aria-label="Drag left or right to steer"
        >
          {dragVisual && (
            <div
              className="pointer-events-none fixed w-28 h-28 -ml-14 -mt-14 rounded-full border-2 border-white/40 bg-black/22 shadow-[0_0_24px_rgba(255,255,255,0.14)] flex items-center justify-between px-2.5"
              style={{ left: dragVisual.originX, top: dragVisual.originY }}
              aria-hidden="true"
            >
              <ChevronLeft
                className={`w-4 h-4 transition-opacity duration-75 ${
                  dragVisual.dx < -DRAG_DEADZONE_PX ? 'text-amber-300 opacity-100' : 'text-white/45 opacity-60'
                }`}
              />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-[2px] bg-white/25 rounded-full" />
              <div
                className={`absolute left-1/2 top-1/2 -ml-[18px] -mt-[18px] w-9 h-9 rounded-full border-2 transition-colors duration-75 ${
                  Math.abs(dragVisual.dx) > DRAG_DEADZONE_PX
                    ? 'bg-amber-400/45 border-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.6)]'
                    : 'bg-white/25 border-white/75 shadow-[0_0_10px_rgba(255,255,255,0.25)]'
                }`}
                style={{ transform: `translate3d(${(dragVisual.dx / DRAG_MAX_PX) * 32}px, 0, 0)` }}
              />
              <ChevronRight
                className={`w-4 h-4 transition-opacity duration-75 ${
                  dragVisual.dx > DRAG_DEADZONE_PX ? 'text-amber-300 opacity-100' : 'text-white/45 opacity-60'
                }`}
              />
            </div>
          )}
        </div>
      )}
      {/* Top Row: Radar (Left), ZDR + GARAGE/Controls (Center), Coins & Speedometer (Right) */}
      <div className="hud-top-row relative z-10 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1 sm:gap-2 w-full max-w-full min-w-0">
        {/* Top-Left: Circular Live Radar Minimap + Stage & Lap Timer */}
        <div className="flex flex-col items-center gap-0.5 sm:gap-1 shrink-0 min-w-0">
          <div className="relative w-[clamp(48px,14vw,64px)] h-[clamp(48px,14vw,64px)] sm:w-28 sm:h-28 rounded-full border-2 sm:border-[3px] border-amber-200/75 bg-stone-900 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.5)] shrink-0">
            <canvas
              ref={minimapRef}
              width={112}
              height={112}
              className="w-full h-full block"
            />
          </div>
          <div className="flex flex-col items-center leading-tight max-w-[clamp(56px,18vw,78px)] sm:max-w-none">
            <span className="text-[clamp(8px,2.3vw,10px)] sm:text-[11px] font-display font-bold text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
              L{hud.lap} · {formatLapTime(hud.lapTimeSec)}
            </span>
            {hud.bestLapSec !== null ? (
              <span className="text-[7.5px] sm:text-[9px] font-mono-num text-amber-300/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap truncate max-w-full">
                {t.hud.best} {formatLapTime(hud.bestLapSec)}
              </span>
            ) : (
              <span className="text-[7.5px] sm:text-[8.5px] font-display font-bold tracking-wider uppercase text-stone-200/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] max-w-full truncate">
                {t.stages.names[effectiveStageId].primary}
              </span>
            )}
          </div>
        </div>

        {/* Top-Center: ZDR Emblem + GARAGE / Challenges + Utility Icons + Mode Toggles */}
        <div className="flex flex-col items-center pt-0.5 pointer-events-auto min-w-0 w-full overflow-hidden">
          <div className="max-w-full scale-[0.86] min-[420px]:scale-95 sm:scale-100 origin-top">
            <ZdrEmblem size="sm" />
          </div>
          <div className="mt-0.5 sm:mt-1.5 flex items-center justify-center gap-1 flex-wrap max-w-full">
            <button
              type="button"
              onClick={onOpenGarage}
              className="hud-panel-subtle hover:border-amber-400/70 px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[clamp(8px,2.2vw,10px)] sm:text-[11px] font-display font-bold text-amber-200 flex items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer whitespace-nowrap shrink min-w-0"
            >
              <Wrench className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span>{t.hud.garage}</span>
            </button>
            <button
              type="button"
              onClick={onOpenChallenges}
              aria-label={t.hud.challengesAria}
              className="hud-panel-subtle hover:border-amber-400/60 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-[clamp(8px,2.2vw,10px)] sm:text-[11px] font-bold text-stone-100 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-400 shrink-0" />
              {claimableCount > 0 && (
                <span className="font-mono-num text-[8.5px] sm:text-[9px] font-black text-amber-950 bg-amber-400 px-1 rounded">
                  {claimableCount}
                </span>
              )}
            </button>
          </div>
          <div className="mt-0.5 sm:mt-1 flex items-center justify-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onCycleCamera}
              title={t.hud.camTitle(camLabel)}
              aria-label={t.hud.camAria}
              className="hud-panel-subtle w-5 h-5 min-[400px]:w-6 min-[400px]:h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-stone-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Camera className="w-2.5 h-2.5 min-[400px]:w-3 min-[400px]:h-3 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetTrack}
              title={t.hud.resetTitle}
              aria-label={t.hud.resetAria}
              className="hud-panel-subtle w-5 h-5 min-[400px]:w-6 min-[400px]:h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-stone-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5 min-[400px]:w-3 min-[400px]:h-3 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={hud.muted ? t.hud.unmuteTitle : t.hud.muteTitle}
              aria-label={hud.muted ? t.hud.unmuteAria : t.hud.muteAria}
              className="hud-panel-subtle w-5 h-5 min-[400px]:w-6 min-[400px]:h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-stone-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-2.5 h-2.5 min-[400px]:w-3 min-[400px]:h-3 sm:w-3.5 sm:h-3.5" /> : <Volume2 className="w-2.5 h-2.5 min-[400px]:w-3 min-[400px]:h-3 sm:w-3.5 sm:h-3.5" />}
            </button>
          </div>
          <div className="mt-0.5 sm:mt-1 flex items-center justify-center gap-1 flex-wrap max-w-full">
            <button
              type="button"
              onClick={onToggleSteerMode}
              className={`bg-[rgba(20,20,20,0.85)] border shadow-[0_2px_10px_rgba(0,0,0,0.55)] px-1.5 sm:px-2.5 py-0.5 rounded-full text-[clamp(6.8px,1.95vw,8.5px)] sm:text-[9.5px] font-display font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap leading-tight ${
                steerMode === 'drag'
                  ? 'border-amber-300/75 text-amber-200'
                  : 'border-white/40 text-white'
              }`}
            >
              {t.hud.steerLabel}: {steerMode === 'drag' ? t.hud.dragMode : t.hud.btnsMode}
            </button>
            <button
              type="button"
              onClick={onToggleAutoGas}
              className={`bg-[rgba(20,20,20,0.85)] border shadow-[0_2px_10px_rgba(0,0,0,0.55)] px-1.5 sm:px-2.5 py-0.5 rounded-full text-[clamp(6.8px,1.95vw,8.5px)] sm:text-[9.5px] font-display font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap leading-tight ${
                autoGas
                  ? 'border-amber-400/85 text-amber-300'
                  : 'border-white/40 text-white'
              }`}
            >
              {t.hud.autoGasLabel}: {autoGas ? t.hud.on : t.hud.off}
            </button>
          </div>
        </div>

        {/* Top-Right: Coins + Next Stage Milestone Bar + Circular KM/H Tachometer & 1/8 Rank */}
        <div className="flex flex-col items-end gap-0.5 sm:gap-1.5 shrink-0 min-w-0 max-w-[clamp(76px,25vw,108px)] sm:max-w-none">
          <div className="hud-panel-subtle px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-full flex items-center gap-1 sm:gap-1.5 max-w-full">
            <span className="font-mono-num text-[clamp(10px,2.8vw,12px)] sm:text-sm font-bold text-amber-300 truncate">
              {coins.toLocaleString('en-US')}
            </span>
            <span
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-amber-400 border border-amber-200 inline-flex items-center justify-center text-[8.5px] sm:text-[10px] font-black text-amber-950 shrink-0"
              aria-hidden="true"
            >
              $
            </span>
          </div>

          <div
            dir={t.dir}
            className="bg-[rgba(20,20,20,0.85)] border border-amber-300/35 shadow-[0_2px_10px_rgba(0,0,0,0.5)] px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg flex flex-col gap-0.5 w-full max-w-[clamp(76px,25vw,108px)] sm:w-auto sm:min-w-[116px] sm:max-w-none"
          >
            {nextMilestone ? (
              <>
                <span className="text-[clamp(6.5px,1.8vw,8px)] sm:text-[8.5px] font-display font-bold tracking-wide text-amber-200 leading-none whitespace-nowrap truncate">
                  {t.hud.nextStage(nextMilestone.target)}
                </span>
                <div className="w-full h-1 sm:h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-[width] duration-200"
                    style={{ width: `${Math.round(nextMilestone.ratio * 100)}%` }}
                  />
                </div>
              </>
            ) : (
              <span className="text-[clamp(6.5px,1.8vw,8px)] sm:text-[8.5px] font-display font-bold tracking-wide text-amber-300 leading-none text-center whitespace-nowrap truncate">
                {t.hud.maxStage}
              </span>
            )}
          </div>

          <div className="relative w-[clamp(50px,14.5vw,64px)] h-[clamp(50px,14.5vw,64px)] sm:w-28 sm:h-28 rounded-full bg-[#120e0b]/92 border-2 sm:border-[2.5px] border-stone-400/50 shadow-[0_8px_24px_rgba(0,0,0,0.55)] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 110 110" className="w-full h-full -rotate-[225deg]" aria-hidden="true">
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="7"
                strokeDasharray={`${arcSpan} ${circumference}`}
                strokeLinecap="round"
              />
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke={rpmColor}
                strokeWidth="7"
                strokeDasharray={`${arcSpan} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5 sm:pt-1">
              <span className="font-display font-bold italic text-[clamp(13px,4vw,17px)] sm:text-3xl leading-none text-white font-mono-num">
                {hud.speedKmh}
              </span>
              <span className="text-[clamp(5.5px,1.65vw,7px)] sm:text-[10px] font-display font-bold tracking-wider text-amber-400 mt-0.5 leading-none">
                KM/H · G{hud.gear}
              </span>
              <div className="w-7 sm:w-12 h-1 sm:h-1.5 bg-stone-700/90 rounded-sm overflow-hidden mt-0.5 sm:mt-1">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.boostActive
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-200'
                      : 'bg-gradient-to-r from-orange-500 to-amber-300'
                  }`}
                  style={{ width: `${Math.round(hud.boostCharge * 100)}%` }}
                />
              </div>
              <span className="font-mono-num text-[8.5px] sm:text-[11px] font-bold text-stone-200 mt-0.5">
                {hud.rank}/{hud.totalRacers}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Transient Center Banners */}
      <div dir={t.dir} className="pointer-events-none absolute top-24 sm:top-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20 max-w-[92%]">
        {hud.wrongWay && (
          <div className="hud-panel px-4 py-1.5 rounded-lg border-red-500/80 text-red-400 font-bold text-xs sm:text-base whitespace-nowrap">
            {t.hud.wrongWay}
          </div>
        )}
        {hud.bannerMessage && (
          <div
            key={hud.bannerKey}
            className="hud-panel px-4 py-1.5 sm:py-2 rounded-lg text-amber-300 font-bold text-xs sm:text-base whitespace-nowrap"
          >
            {hud.bannerMessage}
          </div>
        )}
      </div>

      {/* Drift Multiplier Readout & Banked Bonus Toast */}
      {hud.isDrifting && hud.driftMult >= 1.05 && (
        <div className="absolute bottom-36 sm:bottom-28 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center">
          <div className="px-4 sm:px-5 py-1 rounded-full bg-black/82 border border-amber-400/70 shadow-lg">
            <span className="font-display font-bold italic text-sm sm:text-lg tracking-wider text-amber-300">
              DRIFT ×{hud.driftMult.toFixed(1)}
            </span>
          </div>
        </div>
      )}

      {hud.driftBonusToast && (
        <div
          key={hud.driftBonusToast.key}
          dir={t.dir}
          className="drift-toast-anim absolute bottom-44 sm:bottom-40 left-1/2 pointer-events-none font-display font-bold text-base sm:text-lg text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] whitespace-nowrap"
        >
          {t.hud.driftBonus(hud.driftBonusToast.amount)}
        </div>
      )}

      {/* Bottom Controls Row: Touch-Drag Hint or Classic Steering Buttons | Desktop Pill Hints | Side-by-side BRAKE + GAS with circular NITRO above GAS */}
      <div className="hud-bottom-row relative z-10 flex items-end justify-between gap-2 w-full min-w-0 shrink-0">
        {/* Left Side: Classic Slide Steering Buttons OR subtle Touch-Drag cue */}
        <div className="hud-bottom-left flex items-end shrink-0">
        {steerMode === 'btns' ? (
          <div
            ref={steerPadRef}
            {...steerPadHandlers}
            className="flex items-center gap-[12px] p-1 -m-1 pointer-events-auto touch-none shrink-0 select-none cursor-pointer"
            role="group"
            aria-label={t.hud.steerControlsAria}
          >
            <div
              aria-label={t.hud.steerLeftAria}
              className={`touch-steer-btn w-[60px] h-[60px] min-[380px]:w-[68px] min-[380px]:h-[68px] sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-white pointer-events-none ${
                pressed.left ? 'pressed' : ''
              }`}
            >
              <ChevronLeft className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10" />
            </div>
            <div
              aria-label={t.hud.steerRightAria}
              className={`touch-steer-btn w-[60px] h-[60px] min-[380px]:w-[68px] min-[380px]:h-[68px] sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-white pointer-events-none ${
                pressed.right ? 'pressed' : ''
              }`}
            >
              <ChevronRight className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10" />
            </div>
          </div>
        ) : (
          <div
            className={`pointer-events-none shrink-0 mb-2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[rgba(20,20,20,0.85)] border border-amber-300/45 shadow-[0_3px_12px_rgba(0,0,0,0.5)] text-[9.5px] sm:text-[10.5px] font-display font-bold tracking-wider text-white transition-opacity duration-150 ${
              dragVisual ? 'opacity-25' : 'opacity-100'
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5 text-amber-300" />
            <span>{t.hud.dragHint}</span>
            <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
          </div>
        )}
        </div>

        {/* Desktop-only Keyboard Legend inside a dark semi-transparent pill bar */}
        <div className="desktop-key-hints items-center gap-2.5 px-4 py-1.5 mb-1 rounded-full bg-black/78 border border-white/15 shadow-[0_6px_20px_rgba(0,0,0,0.5)] text-[10.5px] font-display font-semibold tracking-wider text-stone-100 whitespace-nowrap">
          <span>{t.hud.keyLegend[0]}</span>
          <span className="text-amber-400/70" aria-hidden="true">•</span>
          <span>{t.hud.keyLegend[1]}</span>
          <span className="text-amber-400/70" aria-hidden="true">•</span>
          <span>{t.hud.keyLegend[2]}</span>
          <span className="text-amber-400/70" aria-hidden="true">•</span>
          <span>{t.hud.keyLegend[3]}</span>
          <span className="text-amber-400/70" aria-hidden="true">•</span>
          <span>{t.hud.keyLegend[4]}</span>
        </div>

        {/* Right Side: BRAKE side-by-side left of tall/wide GAS, glowing circular NITRO directly above GAS */}
        <div className="hud-bottom-right flex items-end gap-2 min-[380px]:gap-2.5 sm:gap-3 pointer-events-auto touch-none shrink-0">
          {/* BRAKE sits beside GAS to prevent accidental braking */}
          <button
            type="button"
            aria-label={t.hud.brakeAria}
            {...makePressHandlers('brake')}
            className={`touch-pedal-brake w-[56px] h-[62px] min-[380px]:w-[64px] min-[380px]:h-[68px] sm:w-[74px] sm:h-[78px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[9.5px] min-[380px]:text-[10.5px] sm:text-xs font-display font-bold tracking-wider text-red-100 cursor-pointer select-none touch-none ${
              pressed.brake ? 'pressed' : ''
            }`}
          >
            <span className="w-6 min-[380px]:w-7 sm:w-8 h-1 bg-red-300/60 rounded-full pointer-events-none" />
            <span className="pointer-events-none">{t.hud.brake}</span>
          </button>

          {/* Right Column: Circular NITRO with charge ring directly above tall/wide GAS */}
          <div className="flex flex-col items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              aria-label={t.hud.nitroAria}
              {...makePressHandlers('boost')}
              className={`touch-nitro-btn relative w-[60px] h-[60px] sm:w-[70px] sm:h-[70px] rounded-full flex flex-col items-center justify-center cursor-pointer select-none touch-none ${
                hud.boostActive || pressed.boost ? 'pressed' : nitroFill > 0.18 ? 'ready' : ''
              }`}
            >
              <svg
                viewBox="0 0 68 68"
                className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="34"
                  cy="34"
                  r={nitroR}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="34"
                  cy="34"
                  r={nitroR}
                  fill="none"
                  stroke={nitroColor}
                  strokeWidth="4.5"
                  strokeDasharray={nitroCirc}
                  strokeDashoffset={nitroDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <Zap
                className={`w-4 h-4 sm:w-5 sm:h-5 pointer-events-none ${
                  hud.boostActive || pressed.boost ? 'text-white' : nitroFill > 0.18 ? 'text-sky-300' : 'text-stone-500'
                }`}
              />
              <span
                className={`text-[7.5px] sm:text-[8.5px] font-display font-bold tracking-wider leading-none mt-0.5 pointer-events-none ${
                  hud.boostActive || pressed.boost ? 'text-white' : 'text-sky-100'
                }`}
              >
                {t.hud.nitro}
              </span>
            </button>

            <button
              type="button"
              aria-label={t.hud.gasAria}
              {...makePressHandlers('gas')}
              className={`touch-pedal-gas w-[68px] h-[100px] min-[380px]:w-[74px] min-[380px]:h-[108px] sm:w-24 sm:h-32 rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer select-none touch-none ${
                pressed.gas ? 'pressed' : autoGas && !pressed.brake ? 'opacity-70 border-emerald-400/55' : ''
              }`}
            >
              <span className="w-10 sm:w-12 h-1 bg-amber-200/45 rounded-full pointer-events-none" />
              <span className="text-xs sm:text-sm font-display font-bold tracking-widest text-amber-50 drop-shadow pointer-events-none">
                {t.hud.gas}
              </span>
              {autoGas && (
                <span className="text-[8px] font-display font-bold tracking-wider text-emerald-300 -mt-1.5 pointer-events-none">
                  {t.hud.auto}
                </span>
              )}
              <span className="w-10 sm:w-12 h-1 bg-amber-200/45 rounded-full pointer-events-none" />
              <span className="w-10 sm:w-12 h-1 bg-amber-200/45 rounded-full pointer-events-none" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
