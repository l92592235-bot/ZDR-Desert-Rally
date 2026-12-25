/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChallengesOverlay } from './components/ChallengesOverlay';
import { GarageOverlay } from './components/GarageOverlay';
import { HudOverlay } from './components/HudOverlay';
import { LandingOverlay } from './components/LandingOverlay';
import { StageCelebrationOverlay } from './components/StageCelebrationOverlay';
import { ZdrGameEngine } from './game/engine';
import { getActiveTranslations, useI18n } from './i18n';
import {
  CHALLENGE_DEFS,
  type GameMode,
  getNextRotationStage,
  getUpgradeCost,
  type HudSnapshot,
  loadSavedState,
  MAX_UPGRADE_LEVEL,
  PAINT_OPTIONS,
  persistSavedState,
  type SavedState,
  STAGE_ROTATION_COINS,
  STAGE_ROTATION_LAPS,
  type StageId,
  type TouchInputState,
  type UpgradeKey,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  stageId: 'desert_canyon',
  stageName: 'Desert Canyon',
  speedKmh: 0,
  maxSpeedKmh: 171,
  rpmRatio: 0.08,
  gear: 1,
  rank: 8,
  totalRacers: 8,
  lap: 1,
  lapTimeSec: 0,
  bestLapSec: null,
  totalDistanceM: 0,
  isDrifting: false,
  driftMult: 1.0,
  driftScoreBanked: 0,
  boostCharge: 1.0,
  boostActive: false,
  offRoad: false,
  wrongWay: false,
  cameraMode: 'chase',
  muted: false,
  bannerMessage: null,
  bannerKey: 0,
  driftBonusToast: null,
};

export default function App() {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ZdrGameEngine | null>(null);

  const [saved, setSaved] = useState<SavedState>(() => loadSavedState());
  const savedRef = useRef<SavedState>(saved);
  savedRef.current = saved;

  const [mode, setMode] = useState<GameMode>('title');
  const [showChallenges, setShowChallenges] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    stageId: saved.selectedStageId,
  }));
  const [contextLost, setContextLost] = useState(false);
  const [stageFadeKey, setStageFadeKey] = useState(0);
  const [celebration, setCelebration] = useState<{
    stageId: StageId;
    milestoneCoins: number;
    key: number;
    reason: 'coins' | 'laps';
    lapsCompleted: number;
    cycle: number;
  } | null>(null);
  const celebrationKeyRef = useRef(0);
  const pendingTransitionStageRef = useRef<{ stageId: StageId; cycle: number } | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  const [steerMode, setSteerMode] = useState<'drag' | 'btns'>(() => {
    try {
      const savedMode = localStorage.getItem('zdr_steer_mode_v1');
      if (savedMode === 'drag' || savedMode === 'btns') return savedMode;
    } catch {
      // Ignore storage errors
    }
    return 'drag';
  });

  const [autoGas, setAutoGas] = useState<boolean>(() => {
    try {
      const savedGas = localStorage.getItem('zdr_auto_gas_v1');
      if (savedGas === 'on') return true;
      if (savedGas === 'off') return false;
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== 'undefined') {
      return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    }
    return false;
  });
  const autoGasRef = useRef(autoGas);
  autoGasRef.current = autoGas;

  const commitSave = useCallback((updater: (prev: SavedState) => SavedState) => {
    const next = updater(savedRef.current);
    savedRef.current = next;
    persistSavedState(next);
    setSaved(next);
  }, []);

  const triggerStageAdvance = useCallback(
    (targetStageId: StageId, milestoneCoins: number, cycle: number, reason: 'coins' | 'laps', lapsCompleted: number) => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
      pendingTransitionStageRef.current = { stageId: targetStageId, cycle };
      celebrationKeyRef.current += 1;
      const nextKey = celebrationKeyRef.current;

      setCelebration({
        stageId: targetStageId,
        milestoneCoins,
        key: nextKey,
        reason,
        lapsCompleted,
        cycle,
      });
      engineRef.current?.playStageUnlockSound();

      // Smoothly transition into the new environment during the celebration finale
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        const pending = pendingTransitionStageRef.current;
        pendingTransitionStageRef.current = null;
        if (!pending) return;
        setStageFadeKey((k) => k + 1);
        engineRef.current?.setStage(
          pending.stageId,
          savedRef.current.stageBestLaps[pending.stageId] ?? null,
          pending.cycle
        );
      }, 1800);

      // Clear celebration overlay after full 2.5s
      celebrationTimerRef.current = window.setTimeout(() => {
        celebrationTimerRef.current = null;
        setCelebration((cur) => (cur?.key === nextKey ? null : cur));
      }, 2500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let lastPersistAt = performance.now();

    let engine: ZdrGameEngine;
    try {
      engine = new ZdrGameEngine(mount, savedRef.current, {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onCoinsEarned: (amount, source) => {
          const advanceHolder: {
            value: { id: StageId; milestoneCoins: number; cycle: number; reason: 'coins'; lapsCompleted: number } | null;
          } = { value: null };
          const alreadyTransitioning = pendingTransitionStageRef.current !== null;
          commitSave((prev) => {
            const earned = Math.max(0, amount);
            const nextTotalEarned = prev.totalCoinsEarned + earned;
            const nextCoinsCollected = source === 'coin' ? prev.trackCoinsCollected + 1 : prev.trackCoinsCollected;
            const nextChallenges = { ...prev.challenges };
            if (source === 'coin') {
              const prevVal = prev.challenges.coin_collector?.value ?? 0;
              const nextVal = Math.min(15, nextCoinsCollected);
              nextChallenges.coin_collector = {
                value: nextVal,
                claimed: prev.challenges.coin_collector?.claimed ?? false,
              };
              if (prevVal < 15 && nextVal >= 15) {
                engineRef.current?.showToastBanner(getActiveTranslations().banners.coinChallengeDone);
              }
            }
            let nextSelectedStageId = prev.selectedStageId;
            let nextUnlockedStages = prev.unlockedStages;
            let nextStageCycle = prev.stageCycle;
            let nextStageCoins = alreadyTransitioning ? prev.stageCoinsEarned : prev.stageCoinsEarned + earned;
            let nextStageLaps = prev.stageLapsCompleted;

            if (!alreadyTransitioning && nextStageCoins >= STAGE_ROTATION_COINS) {
              const { stage: nextStage, wrapped } = getNextRotationStage(prev.selectedStageId);
              nextSelectedStageId = nextStage.id;
              nextUnlockedStages = Array.from(new Set([...prev.unlockedStages, nextStage.id]));
              if (wrapped) nextStageCycle += 1;
              nextStageCoins = 0;
              nextStageLaps = 0;
              advanceHolder.value = {
                id: nextStage.id,
                milestoneCoins: STAGE_ROTATION_COINS,
                cycle: nextStageCycle,
                reason: 'coins',
                lapsCompleted: prev.stageLapsCompleted,
              };
            }
            return {
              ...prev,
              coins: prev.coins + amount,
              totalCoinsEarned: nextTotalEarned,
              selectedStageId: nextSelectedStageId,
              unlockedStages: nextUnlockedStages,
              trackCoinsCollected: nextCoinsCollected,
              challenges: nextChallenges,
              stageCycle: nextStageCycle,
              stageCoinsEarned: nextStageCoins,
              stageLapsCompleted: nextStageLaps,
            };
          });
          if (advanceHolder.value) {
            triggerStageAdvance(
              advanceHolder.value.id,
              advanceHolder.value.milestoneCoins,
              advanceHolder.value.cycle,
              advanceHolder.value.reason,
              advanceHolder.value.lapsCompleted
            );
          }
        },
        onProgressTick: (deltaDistM, currentDriftMult, speedKmh, lapWin, completedLapSec) => {
          const cur = savedRef.current;
          const nextDist = cur.totalDistance + deltaDistM;
          const nextDrift = Math.max(cur.bestDriftMult, currentDriftMult);
          const nextMaxSpd = Math.max(cur.maxSpeedReached, speedKmh);
          const prevWins = cur.firstPlaceWins;
          const nextWins = prevWins + (lapWin ? 1 : 0);

          const stageId = cur.selectedStageId;
          let nextStageBestLaps = cur.stageBestLaps;
          if (completedLapSec !== null) {
            const existing = cur.stageBestLaps[stageId] ?? null;
            if (existing === null || completedLapSec < existing) {
              nextStageBestLaps = { ...cur.stageBestLaps, [stageId]: completedLapSec };
            }
          }

          let nextStageWins = cur.stageWins;
          if (lapWin) {
            nextStageWins = { ...cur.stageWins, [stageId]: (cur.stageWins[stageId] ?? 0) + 1 };
          }

          let nextSelectedStageId = cur.selectedStageId;
          let nextUnlockedStages = cur.unlockedStages;
          let nextStageCycle = cur.stageCycle;
          let nextStageCoins = cur.stageCoinsEarned;
          let nextStageLaps = cur.stageLapsCompleted;
          let advanceTarget: { id: StageId; cycle: number } | null = null;

          if (completedLapSec !== null && pendingTransitionStageRef.current === null) {
            nextStageLaps += 1;
            if (nextStageLaps >= STAGE_ROTATION_LAPS) {
              const { stage: nextStage, wrapped } = getNextRotationStage(cur.selectedStageId);
              nextSelectedStageId = nextStage.id;
              nextUnlockedStages = Array.from(new Set([...cur.unlockedStages, nextStage.id]));
              if (wrapped) nextStageCycle += 1;
              nextStageCoins = 0;
              nextStageLaps = 0;
              advanceTarget = { id: nextStage.id, cycle: nextStageCycle };
            }
          }

          const prevCh = cur.challenges;
          const duneVal = Math.min(500, nextDist);
          const driftVal = Math.min(20, Math.round(nextDrift * 10));
          const speedVal = Math.min(165, nextMaxSpd);
          const winVal = Math.min(1, nextWins);

          const activeT = getActiveTranslations();
          if ((prevCh.dune_explorer?.value ?? 0) < 500 && duneVal >= 500) {
            engineRef.current?.showToastBanner(activeT.banners.duneChallengeDone);
          } else if ((prevCh.drift_master?.value ?? 10) < 20 && driftVal >= 20) {
            engineRef.current?.showToastBanner(activeT.banners.driftChallengeDone);
          } else if ((prevCh.top_speed?.value ?? 0) < 165 && speedVal >= 165) {
            engineRef.current?.showToastBanner(activeT.banners.speedChallengeDone);
          } else if ((prevCh.desert_champion?.value ?? 0) < 1 && winVal >= 1) {
            engineRef.current?.showToastBanner(activeT.banners.champChallengeDone);
          }

          const updated: SavedState = {
            ...cur,
            selectedStageId: nextSelectedStageId,
            unlockedStages: nextUnlockedStages,
            totalDistance: nextDist,
            bestDriftMult: nextDrift,
            maxSpeedReached: nextMaxSpd,
            firstPlaceWins: nextWins,
            stageBestLaps: nextStageBestLaps,
            stageWins: nextStageWins,
            stageCycle: nextStageCycle,
            stageCoinsEarned: nextStageCoins,
            stageLapsCompleted: nextStageLaps,
            challenges: {
              ...prevCh,
              dune_explorer: { value: duneVal, claimed: prevCh.dune_explorer?.claimed ?? false },
              drift_master: { value: driftVal, claimed: prevCh.drift_master?.claimed ?? false },
              top_speed: { value: speedVal, claimed: prevCh.top_speed?.claimed ?? false },
              desert_champion: { value: winVal, claimed: prevCh.desert_champion?.claimed ?? false },
            },
          };
          savedRef.current = updated;

          const now = performance.now();
          const hitMilestone =
            lapWin ||
            completedLapSec !== null ||
            advanceTarget !== null ||
            (duneVal >= 500 && (prevCh.dune_explorer?.value ?? 0) < 500) ||
            (driftVal >= 20 && (prevCh.drift_master?.value ?? 10) < 20) ||
            (speedVal >= 165 && (prevCh.top_speed?.value ?? 0) < 165);

          if (hitMilestone || now - lastPersistAt > 1200) {
            lastPersistAt = now;
            persistSavedState(updated);
            setSaved(updated);
          }

          if (advanceTarget) {
            triggerStageAdvance(
              advanceTarget.id,
              STAGE_ROTATION_COINS,
              advanceTarget.cycle,
              'laps',
              STAGE_ROTATION_LAPS
            );
          }
        },
        onContextLost: (lost) => setContextLost(lost),
      });
    } catch {
      setContextLost(true);
      return;
    }

    engineRef.current = engine;
    engine.setAutoGas(autoGasRef.current);
    engine.setMode('title');
    if (minimapRef.current) {
      engine.setMinimapCanvas(minimapRef.current);
    }

    const flushSave = () => {
      persistSavedState(savedRef.current);
    };
    const onVisibility = () => {
      if (document.hidden) flushSave();
    };
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', onVisibility);
      flushSave();
      engine.dispose();
      engineRef.current = null;
    };
  }, [commitSave, triggerStageAdvance]);

  useEffect(() => {
    engineRef.current?.setAutoGas(autoGas);
    try {
      localStorage.setItem('zdr_auto_gas_v1', autoGas ? 'on' : 'off');
    } catch {
      // Ignore storage errors
    }
  }, [autoGas]);

  useEffect(() => {
    try {
      localStorage.setItem('zdr_steer_mode_v1', steerMode);
    } catch {
      // Ignore storage errors
    }
  }, [steerMode]);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(mode === 'race' ? minimapRef.current : null);
  }, [mode]);

  useEffect(() => {
    engineRef.current?.setInputBlocked(showChallenges);
  }, [showChallenges]);

  const openGarage = useCallback(() => {
    setShowChallenges(false);
    setMode('garage');
    engineRef.current?.setMode('garage');
  }, []);

  const startRace = useCallback(() => {
    setShowChallenges(false);
    setStageFadeKey((k) => k + 1);
    setMode('race');
    engineRef.current?.setMode('race');
  }, []);

  const backFromGarage = useCallback(() => {
    setMode('race');
    engineRef.current?.setMode('race');
  }, []);

  const handleUpgrade = useCallback(
    (key: UpgradeKey) => {
      const current = savedRef.current;
      const lvl = current.upgrades[key];
      if (lvl >= MAX_UPGRADE_LEVEL) return;
      const cost = getUpgradeCost(lvl);
      if (current.coins < cost) return;

      const nextUpgrades = { ...current.upgrades, [key]: lvl + 1 };
      const paintHex = PAINT_OPTIONS.find((p) => p.id === current.paintId)?.hex ?? '#ea580c';

      commitSave((prev) => ({
        ...prev,
        coins: prev.coins - cost,
        upgrades: nextUpgrades,
      }));
      engineRef.current?.applyCustomization(paintHex, nextUpgrades);
      engineRef.current?.playUpgradeSound();
    },
    [commitSave]
  );

  const handleSelectPaint = useCallback(
    (paintId: string) => {
      const found = PAINT_OPTIONS.find((p) => p.id === paintId);
      if (!found) return;
      commitSave((prev) => ({ ...prev, paintId }));
      engineRef.current?.applyCustomization(found.hex, savedRef.current.upgrades);
      engineRef.current?.playUpgradeSound();
    },
    [commitSave]
  );

  const handleClaimChallenge = useCallback(
    (id: string) => {
      const def = CHALLENGE_DEFS.find((d) => d.id === id);
      if (!def) return;
      const prog = savedRef.current.challenges[id];
      if (!prog || prog.claimed || prog.value < def.target) return;

      const advanceHolder: {
        value: { id: StageId; milestoneCoins: number; cycle: number; lapsCompleted: number } | null;
      } = { value: null };
      const alreadyTransitioning = pendingTransitionStageRef.current !== null;
      commitSave((prev) => {
        const nextTotalEarned = prev.totalCoinsEarned + def.reward;
        let nextSelectedStageId = prev.selectedStageId;
        let nextUnlockedStages = prev.unlockedStages;
        let nextStageCycle = prev.stageCycle;
        let nextStageCoins = alreadyTransitioning ? prev.stageCoinsEarned : prev.stageCoinsEarned + def.reward;
        let nextStageLaps = prev.stageLapsCompleted;
        if (!alreadyTransitioning && nextStageCoins >= STAGE_ROTATION_COINS) {
          const { stage: nextStage, wrapped } = getNextRotationStage(prev.selectedStageId);
          nextSelectedStageId = nextStage.id;
          nextUnlockedStages = Array.from(new Set([...prev.unlockedStages, nextStage.id]));
          if (wrapped) nextStageCycle += 1;
          nextStageCoins = 0;
          nextStageLaps = 0;
          advanceHolder.value = {
            id: nextStage.id,
            milestoneCoins: STAGE_ROTATION_COINS,
            cycle: nextStageCycle,
            lapsCompleted: prev.stageLapsCompleted,
          };
        }
        return {
          ...prev,
          coins: prev.coins + def.reward,
          totalCoinsEarned: nextTotalEarned,
          selectedStageId: nextSelectedStageId,
          unlockedStages: nextUnlockedStages,
          stageCycle: nextStageCycle,
          stageCoinsEarned: nextStageCoins,
          stageLapsCompleted: nextStageLaps,
          challenges: {
            ...prev.challenges,
            [id]: { ...prev.challenges[id], claimed: true },
          },
        };
      });
      if (advanceHolder.value) {
        setShowChallenges(false);
        triggerStageAdvance(
          advanceHolder.value.id,
          advanceHolder.value.milestoneCoins,
          advanceHolder.value.cycle,
          'coins',
          advanceHolder.value.lapsCompleted
        );
      } else {
        engineRef.current?.playUpgradeSound();
      }
    },
    [commitSave, triggerStageAdvance]
  );

  const handleTouchChange = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const toggleSteerMode = useCallback(() => {
    engineRef.current?.setTouchInput({ left: false, right: false, steerAxis: null });
    setSteerMode((prev) => (prev === 'drag' ? 'btns' : 'drag'));
  }, []);

  const toggleAutoGas = useCallback(() => {
    setAutoGas((prev) => !prev);
  }, []);

  const claimableCount = useMemo(() => {
    return CHALLENGE_DEFS.filter((def) => {
      const p = saved.challenges[def.id];
      return p && !p.claimed && p.value >= def.target;
    }).length;
  }, [saved.challenges]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'title' && !showChallenges && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startRace();
      } else if (e.code === 'KeyG' && mode !== 'title') {
        if (mode === 'garage') startRace();
        else openGarage();
      } else if (e.code === 'Escape') {
        if (showChallenges) setShowChallenges(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, openGarage, showChallenges, startRace]);

  return (
    <div className="fixed inset-0 w-full h-[100dvh] max-w-[100vw] max-h-[100dvh] box-border overflow-hidden bg-[#16110c]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full max-w-full max-h-full overflow-hidden z-0"
        aria-label={t.contextLost.canvasAria}
      />

      {stageFadeKey > 0 && (
        <div
          key={stageFadeKey}
          onAnimationEnd={() => setStageFadeKey(0)}
          className="stage-fade-overlay pointer-events-none fixed inset-0 z-50 bg-[#0d0907]"
          aria-hidden="true"
        />
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 bg-[#16110c]/95 flex flex-col items-center justify-center p-6 text-center gap-4">
          <h2 className="text-xl font-black text-amber-400">{t.contextLost.title}</h2>
          <p className="text-sm text-stone-300 max-w-sm">
            {t.contextLost.desc}
          </p>
        </div>
      )}

      {mode === 'title' && (
        <LandingOverlay
          currentStageId={saved.selectedStageId}
          onStartRace={startRace}
          onOpenGarage={openGarage}
        />
      )}

      {mode === 'race' && (
        <HudOverlay
          hud={hud}
          stageId={saved.selectedStageId}
          coins={saved.coins}
          stageCoinsEarned={saved.stageCoinsEarned}
          stageLapsCompleted={saved.stageLapsCompleted}
          stageCycle={saved.stageCycle}
          claimableCount={claimableCount}
          steerMode={steerMode}
          autoGas={autoGas}
          minimapRef={minimapRef}
          onOpenGarage={openGarage}
          onOpenChallenges={() => {
            engineRef.current?.clearInputs();
            setShowChallenges(true);
          }}
          onToggleSteerMode={toggleSteerMode}
          onToggleAutoGas={toggleAutoGas}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onResetTrack={() => engineRef.current?.resetPlayerOnTrack()}
          onTouchChange={handleTouchChange}
        />
      )}

      {mode === 'garage' && (
        <GarageOverlay
          coins={saved.coins}
          paintId={saved.paintId}
          upgrades={saved.upgrades}
          currentStageId={saved.selectedStageId}
          onUpgrade={handleUpgrade}
          onSelectPaint={handleSelectPaint}
          onEquipAndDrive={startRace}
          onBack={backFromGarage}
        />
      )}

      {celebration && (
        <StageCelebrationOverlay
          stageId={celebration.stageId}
          milestoneCoins={celebration.milestoneCoins}
          celebrationKey={celebration.key}
          reason={celebration.reason}
          lapsCompleted={celebration.lapsCompleted}
          cycle={celebration.cycle}
        />
      )}

      {showChallenges && (
        <ChallengesOverlay
          challenges={saved.challenges}
          onClaim={handleClaimChallenge}
          onClose={() => setShowChallenges(false)}
        />
      )}
    </div>
  );
}
