/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChallengesOverlay } from './components/ChallengesOverlay';
import { GarageOverlay } from './components/GarageOverlay';
import { HudOverlay } from './components/HudOverlay';
import { LandingOverlay } from './components/LandingOverlay';
import { StageSelectOverlay } from './components/StageSelectOverlay';
import { ZdrGameEngine } from './game/engine';
import { getActiveTranslations, useI18n } from './i18n';
import {
  CHALLENGE_DEFS,
  type GameMode,
  getStageDef,
  getUpgradeCost,
  type HudSnapshot,
  isStageUnlocked,
  loadSavedState,
  MAX_UPGRADE_LEVEL,
  PAINT_OPTIONS,
  persistSavedState,
  type SavedState,
  type StageId,
  STAGES,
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
  const [showStages, setShowStages] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);
  const [stageFadeKey, setStageFadeKey] = useState(0);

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

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let lastPersistAt = performance.now();

    let engine: ZdrGameEngine;
    try {
      engine = new ZdrGameEngine(mount, savedRef.current, {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onCoinsEarned: (amount, source) => {
          commitSave((prev) => {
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
            return {
              ...prev,
              coins: prev.coins + amount,
              trackCoinsCollected: nextCoinsCollected,
              challenges: nextChallenges,
            };
          });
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
          let nextUnlockedStages = cur.unlockedStages;
          if (lapWin) {
            nextStageWins = { ...cur.stageWins, [stageId]: (cur.stageWins[stageId] ?? 0) + 1 };
            // Notify if winning newly unlocks any stage
            const newlyUnlocked = STAGES.filter(
              (st) =>
                st.winsRequired > 0 &&
                prevWins < st.winsRequired &&
                nextWins >= st.winsRequired &&
                !cur.unlockedStages.includes(st.id)
            );
            if (newlyUnlocked.length > 0) {
              nextUnlockedStages = Array.from(new Set([...cur.unlockedStages, ...newlyUnlocked.map((s) => s.id)]));
              const activeT = getActiveTranslations();
              engineRef.current?.showToastBanner(activeT.banners.stageUnlocked(activeT.stages.names[newlyUnlocked[0].id].primary), 3.5);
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
            totalDistance: nextDist,
            bestDriftMult: nextDrift,
            maxSpeedReached: nextMaxSpd,
            firstPlaceWins: nextWins,
            stageBestLaps: nextStageBestLaps,
            stageWins: nextStageWins,
            unlockedStages: nextUnlockedStages,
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
            (duneVal >= 500 && (prevCh.dune_explorer?.value ?? 0) < 500) ||
            (driftVal >= 20 && (prevCh.drift_master?.value ?? 10) < 20) ||
            (speedVal >= 165 && (prevCh.top_speed?.value ?? 0) < 165);

          if (hitMilestone || now - lastPersistAt > 1200) {
            lastPersistAt = now;
            persistSavedState(updated);
            setSaved(updated);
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
  }, [commitSave]);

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
    engineRef.current?.setInputBlocked(showStages || showChallenges);
  }, [showStages, showChallenges]);

  const openGarage = useCallback(() => {
    setShowChallenges(false);
    setShowStages(false);
    setMode('garage');
    engineRef.current?.setMode('garage');
  }, []);

  const startRace = useCallback(() => {
    setShowChallenges(false);
    setShowStages(false);
    setStageFadeKey((k) => k + 1);
    setMode('race');
    engineRef.current?.setMode('race');
  }, []);

  const backFromGarage = useCallback(() => {
    setShowStages(false);
    setMode('race');
    engineRef.current?.setMode('race');
  }, []);

  const handleSelectStage = useCallback(
    (stageId: StageId) => {
      const stage = getStageDef(stageId);
      const cur = savedRef.current;
      if (!isStageUnlocked(cur, stage)) return;
      if (stageId !== cur.selectedStageId) {
        setStageFadeKey((k) => k + 1);
        commitSave((prev) => ({ ...prev, selectedStageId: stageId }));
        engineRef.current?.setStage(stageId, cur.stageBestLaps[stageId] ?? null);
        engineRef.current?.playUpgradeSound();
      }
      setShowStages(false);
      if (mode === 'title') {
        setStageFadeKey((k) => k + 1);
        setMode('race');
        engineRef.current?.setMode('race');
      }
    },
    [commitSave, mode]
  );

  const handleUnlockStage = useCallback(
    (stageId: StageId) => {
      const stage = getStageDef(stageId);
      const cur = savedRef.current;
      if (isStageUnlocked(cur, stage)) return;
      if (cur.coins < stage.unlockCost) return;
      setStageFadeKey((k) => k + 1);
      commitSave((prev) => ({
        ...prev,
        coins: prev.coins - stage.unlockCost,
        selectedStageId: stageId,
        unlockedStages: Array.from(new Set([...prev.unlockedStages, stageId])),
      }));
      engineRef.current?.setStage(stageId, cur.stageBestLaps[stageId] ?? null);
      engineRef.current?.playUpgradeSound();
      setShowStages(false);
      if (mode === 'title') {
        setMode('race');
        engineRef.current?.setMode('race');
      }
    },
    [commitSave, mode]
  );

  const handleUnlockAllStages = useCallback(() => {
    const allIds = STAGES.map((s) => s.id);
    commitSave((prev) => ({
      ...prev,
      unlockedStages: Array.from(new Set([...prev.unlockedStages, ...allIds])),
    }));
    engineRef.current?.playUpgradeSound();
  }, [commitSave]);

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

      commitSave((prev) => ({
        ...prev,
        coins: prev.coins + def.reward,
        challenges: {
          ...prev.challenges,
          [id]: { ...prev.challenges[id], claimed: true },
        },
      }));
      engineRef.current?.playUpgradeSound();
    },
    [commitSave]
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

  const currentStage = useMemo(() => getStageDef(saved.selectedStageId), [saved.selectedStageId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'title' && !showStages && !showChallenges && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startRace();
      } else if (e.code === 'KeyG' && mode !== 'title') {
        if (mode === 'garage') startRace();
        else openGarage();
      } else if (e.code === 'Escape') {
        if (showStages) setShowStages(false);
        else if (showChallenges) setShowChallenges(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, openGarage, showChallenges, showStages, startRace]);

  return (
    <div className="fixed inset-0 w-[100vw] h-[100dvh] max-w-[100vw] max-h-[100dvh] overflow-hidden bg-[#16110c]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full z-0"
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
          onOpenStages={() => setShowStages(true)}
        />
      )}

      {mode === 'race' && (
        <HudOverlay
          hud={hud}
          coins={saved.coins}
          claimableCount={claimableCount}
          steerMode={steerMode}
          autoGas={autoGas}
          minimapRef={minimapRef}
          onOpenGarage={openGarage}
          onOpenStages={() => {
            engineRef.current?.clearInputs();
            setShowStages(true);
          }}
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
          currentStageName={currentStage.nameEn}
          onOpenStages={() => setShowStages(true)}
          onUpgrade={handleUpgrade}
          onSelectPaint={handleSelectPaint}
          onEquipAndDrive={startRace}
          onBack={backFromGarage}
        />
      )}

      {showStages && (
        <StageSelectOverlay
          coins={saved.coins}
          wins={saved.firstPlaceWins}
          selectedStageId={saved.selectedStageId}
          unlockedStages={saved.unlockedStages}
          stageBestLaps={saved.stageBestLaps}
          onSelectStage={handleSelectStage}
          onUnlockStage={handleUnlockStage}
          onUnlockAllStages={handleUnlockAllStages}
          onClose={() => setShowStages(false)}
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
