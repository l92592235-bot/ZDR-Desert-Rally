export type GameMode = 'title' | 'race' | 'garage';

export type CameraMode = 'chase' | 'far' | 'hood';

export type StageId = 'desert_canyon' | 'night_dunes' | 'snowy_peaks' | 'volcanic_canyon';

export interface StageDef {
  id: StageId;
  nameEn: string;
  nameAr: string;
  subtitleAr: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'EXTREME';
  unlockCost: number;
  winsRequired: number;
  milestoneCoins: number;
  gripMultiplier: number;     // lower = icier/slippier
  trackHalfWidth: number;
  barrierOffset: number;      // solid rail distance beyond halfWidth
  fogColor: string;
  fogDensity: number;
  bgColor: string;
  dustColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  headlightsOn: boolean;
  hasSnowfall: boolean;
  hasLava: boolean;
  accentClass: string;
  previewGradient: string;
  minimapBg: [string, string, string];
  minimapTrack: string;
  minimapBorder: string;
  minimapAccent: string;
}

export const STAGES: StageDef[] = [
  {
    id: 'desert_canyon',
    nameEn: 'Desert Canyon',
    nameAr: 'وادي الصحراء',
    subtitleAr: 'كثبان ذهبية ومنعطفات واسعة',
    difficulty: 'EASY',
    unlockCost: 0,
    winsRequired: 0,
    milestoneCoins: 0,
    gripMultiplier: 1.0,
    trackHalfWidth: 11.5,
    barrierOffset: 1.9,
    fogColor: '#e8c496',
    fogDensity: 0.0028,
    bgColor: '#eac99c',
    dustColor: '#e8c494',
    hemiSky: '#b9d7f0',
    hemiGround: '#c98b55',
    hemiIntensity: 0.85,
    sunColor: '#ffdfb0',
    sunIntensity: 2.25,
    rimColor: '#9fc0de',
    rimIntensity: 0.55,
    exposure: 1.08,
    headlightsOn: false,
    hasSnowfall: false,
    hasLava: false,
    accentClass: 'border-amber-400/70 text-amber-300',
    previewGradient: 'linear-gradient(135deg, #4a7ca6 0%, #d8b895 45%, #c87a46 100%)',
    minimapBg: ['#c69a6f', '#9d6a47', '#5e3924'],
    minimapTrack: '#f3dfc1',
    minimapBorder: 'rgba(72, 41, 24, 0.72)',
    minimapAccent: '#f59e0b',
  },
  {
    id: 'night_dunes',
    nameEn: 'Night Dunes',
    nameAr: 'كثبان الليل',
    subtitleAr: 'سماء مرصعة بالنجوم ومصابيح أمامية',
    difficulty: 'MEDIUM',
    unlockCost: 500,
    winsRequired: 1,
    milestoneCoins: 500,
    gripMultiplier: 0.96,
    trackHalfWidth: 11.0,
    barrierOffset: 1.8,
    fogColor: '#0e172a',
    fogDensity: 0.0044,
    bgColor: '#060a17',
    dustColor: '#8ba3c7',
    hemiSky: '#3b568f',
    hemiGround: '#1e2438',
    hemiIntensity: 0.55,
    sunColor: '#a8c7ff',
    sunIntensity: 0.85,
    rimColor: '#38bdf8',
    rimIntensity: 0.35,
    exposure: 1.15,
    headlightsOn: true,
    hasSnowfall: false,
    hasLava: false,
    accentClass: 'border-sky-400/70 text-sky-300',
    previewGradient: 'linear-gradient(135deg, #060b1d 0%, #1e3a6e 50%, #0f172a 100%)',
    minimapBg: ['#1e2f4f', '#132038', '#091020'],
    minimapTrack: '#cbd5e1',
    minimapBorder: 'rgba(56, 189, 248, 0.55)',
    minimapAccent: '#38bdf8',
  },
  {
    id: 'snowy_peaks',
    nameEn: 'Snowy Peaks',
    nameAr: 'القمم الثلجية',
    subtitleAr: 'غابات صنوبر، ثلوج متساقطة وتماسك جليدي',
    difficulty: 'HARD',
    unlockCost: 1200,
    winsRequired: 2,
    milestoneCoins: 1200,
    gripMultiplier: 0.64,
    trackHalfWidth: 10.6,
    barrierOffset: 1.75,
    fogColor: '#d7e5f2',
    fogDensity: 0.0038,
    bgColor: '#cfe2f2',
    dustColor: '#eef6ff',
    hemiSky: '#eef6ff',
    hemiGround: '#8da9c4',
    hemiIntensity: 0.98,
    sunColor: '#f5f9ff',
    sunIntensity: 1.9,
    rimColor: '#93c5fd',
    rimIntensity: 0.62,
    exposure: 1.04,
    headlightsOn: false,
    hasSnowfall: true,
    hasLava: false,
    accentClass: 'border-cyan-300/70 text-cyan-200',
    previewGradient: 'linear-gradient(135deg, #7da8cf 0%, #dbeafe 48%, #94a3b8 100%)',
    minimapBg: ['#cbd5e1', '#94a3b8', '#475569'],
    minimapTrack: '#ffffff',
    minimapBorder: 'rgba(30, 58, 95, 0.65)',
    minimapAccent: '#ef4444',
  },
  {
    id: 'volcanic_canyon',
    nameEn: 'Volcanic Canyon',
    nameAr: 'وادي البركان',
    subtitleAr: 'صخور سوداء، حمم متوهجة ومنعطفات حادة',
    difficulty: 'EXTREME',
    unlockCost: 2500,
    winsRequired: 3,
    milestoneCoins: 2500,
    gripMultiplier: 0.92,
    trackHalfWidth: 9.2,
    barrierOffset: 1.55,
    fogColor: '#2d1410',
    fogDensity: 0.0046,
    bgColor: '#1a0a08',
    dustColor: '#69524c',
    hemiSky: '#8c3b28',
    hemiGround: '#2e1612',
    hemiIntensity: 0.72,
    sunColor: '#ff9052',
    sunIntensity: 1.55,
    rimColor: '#ff4500',
    rimIntensity: 0.75,
    exposure: 1.12,
    headlightsOn: true,
    hasSnowfall: false,
    hasLava: true,
    accentClass: 'border-orange-500/80 text-orange-400',
    previewGradient: 'linear-gradient(135deg, #1a0b09 0%, #6b1d12 52%, #f97316 100%)',
    minimapBg: ['#4a1f16', '#2e120d', '#180806'],
    minimapTrack: '#b8a9a4',
    minimapBorder: 'rgba(249, 115, 22, 0.85)',
    minimapAccent: '#fb923c',
  },
];

export function getStageDef(id: StageId): StageDef {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

export interface PaintOption {
  id: string;
  label: string;
  hex: string;
  accentHex: string;
  swatchClass: string;
}

export const PAINT_OPTIONS: PaintOption[] = [
  { id: 'orange', label: 'برتقالي الرالي', hex: '#ea580c', accentHex: '#1c1917', swatchClass: 'bg-orange-600' },
  { id: 'yellow', label: 'أصفر الصحراء', hex: '#eab308', accentHex: '#1f2937', swatchClass: 'bg-yellow-500' },
  { id: 'cyan', label: 'سماوي توربو', hex: '#06b6d4', accentHex: '#0f172a', swatchClass: 'bg-cyan-500' },
  { id: 'rose', label: 'أحمر ناري', hex: '#e11d48', accentHex: '#18181b', swatchClass: 'bg-rose-600' },
];

export type UpgradeKey = 'turbo' | 'tires' | 'suspension';

export interface PlayerUpgrades {
  turbo: number;      // 1..5
  tires: number;      // 1..5
  suspension: number; // 1..5
}

export interface VehicleStats {
  speed: number;        // 0..100
  acceleration: number; // 0..100
  handling: number;     // 0..100
  durability: number;   // 0..100
}

export interface ChallengeDef {
  id: string;
  title: string;
  subtitle: string;
  target: number;
  unit: string;
  reward: number;
}

export const CHALLENGE_DEFS: ChallengeDef[] = [
  {
    id: 'dune_explorer',
    title: 'مستكشف الكثبان',
    subtitle: 'اقطع مسافة 500 متر في الوادي الرملي',
    target: 500,
    unit: 'م',
    reward: 300,
  },
  {
    id: 'drift_master',
    title: 'ملك الانجراف',
    subtitle: 'حقق مضاعف انجراف ×2.0 في انعطاف واحد',
    target: 20, // stored as x10 integer (20 => 2.0)
    unit: '×',
    reward: 350,
  },
  {
    id: 'coin_collector',
    title: 'جامع الكنوز',
    subtitle: 'اجمع 15 عملة ذهبية من مسار السباق',
    target: 15,
    unit: 'عملة',
    reward: 250,
  },
  {
    id: 'top_speed',
    title: 'سرعة الرمال',
    subtitle: 'الوصول إلى سرعة 165 كم/س',
    target: 165,
    unit: 'كم/س',
    reward: 400,
  },
  {
    id: 'desert_champion',
    title: 'بطل الصحراء',
    subtitle: 'أنهِ لفة كاملة في المركز الأول',
    target: 1,
    unit: 'فوز',
    reward: 500,
  },
];

export interface ChallengeProgress {
  value: number;
  claimed: boolean;
}

export interface SavedState {
  coins: number;
  totalCoinsEarned: number;
  paintId: string;
  upgrades: PlayerUpgrades;
  selectedStageId: StageId;
  unlockedStages: StageId[];
  stageBestLaps: Record<string, number | null>;
  stageWins: Record<string, number>;
  totalDistance: number;
  bestDriftMult: number;
  trackCoinsCollected: number;
  maxSpeedReached: number;
  firstPlaceWins: number;
  challenges: Record<string, ChallengeProgress>;
  stageCycle: number;
  stageCoinsEarned: number;
  stageLapsCompleted: number;
}

export const STAGE_ROTATION_COINS = 800;
export const STAGE_ROTATION_LAPS = 3;

export const MAX_UPGRADE_LEVEL = 5;

export function getUpgradeCost(level: number): number {
  return 200 + (level - 1) * 150;
}

export function computeVehicleStats(upgrades: PlayerUpgrades): VehicleStats {
  const speed = Math.min(100, Math.round(42 + (upgrades.turbo - 1) * 11 + (upgrades.tires - 1) * 3));
  const acceleration = Math.min(100, Math.round(38 + (upgrades.turbo - 1) * 10 + (upgrades.suspension - 1) * 4));
  const handling = Math.min(100, Math.round(40 + (upgrades.tires - 1) * 11 + (upgrades.suspension - 1) * 3.5));
  const durability = Math.min(100, Math.round(45 + (upgrades.suspension - 1) * 12 + (upgrades.tires - 1) * 1.5));
  return { speed, acceleration, handling, durability };
}

export function isStageUnlocked(state: Pick<SavedState, 'unlockedStages' | 'firstPlaceWins'>, stage: StageDef): boolean {
  if (stage.unlockCost === 0 || stage.winsRequired === 0) return true;
  if (state.unlockedStages.includes(stage.id)) return true;
  return state.firstPlaceWins >= stage.winsRequired;
}

export function getStageIndex(id: StageId): number {
  const idx = STAGES.findIndex((s) => s.id === id);
  return idx >= 0 ? idx : 0;
}

export function getStageForScore(totalCoinsEarned: number): StageDef {
  let reached = STAGES[0];
  for (const stage of STAGES) {
    if (totalCoinsEarned >= stage.milestoneCoins) {
      reached = stage;
    }
  }
  return reached;
}

export interface StageMilestoneProgress {
  currentStage: StageDef;
  nextStage: StageDef;
  prevTarget: number;
  target: number;
  current: number;
  ratio: number; // 0..1
}

export function getNextStageMilestone(
  currentStageId: StageId,
  totalCoinsEarned: number
): StageMilestoneProgress | null {
  const idx = getStageIndex(currentStageId);
  if (idx >= STAGES.length - 1) return null;
  const currentStage = STAGES[idx];
  const nextStage = STAGES[idx + 1];
  const prevTarget = currentStage.milestoneCoins;
  const target = nextStage.milestoneCoins;
  const span = Math.max(1, target - prevTarget);
  const ratio = Math.max(0, Math.min(1, (totalCoinsEarned - prevTarget) / span));
  return {
    currentStage,
    nextStage,
    prevTarget,
    target,
    current: Math.max(0, Math.floor(totalCoinsEarned)),
    ratio,
  };
}

export interface StageRotationProgress {
  currentStage: StageDef;
  nextStage: StageDef;
  coinsCurrent: number;
  coinsTarget: number;
  lapsCurrent: number;
  lapsTarget: number;
  ratio: number; // 0..1
  cycle: number;
}

export function getNextRotationStage(stageId: StageId): { stage: StageDef; wrapped: boolean } {
  const idx = getStageIndex(stageId);
  const nextIdx = (idx + 1) % STAGES.length;
  return {
    stage: STAGES[nextIdx],
    wrapped: idx === STAGES.length - 1,
  };
}

export function getStageRotationProgress(
  stageId: StageId,
  stageCoinsEarned: number,
  stageLapsCompleted: number,
  stageCycle: number
): StageRotationProgress {
  const currentStage = getStageDef(stageId);
  const { stage: nextStage } = getNextRotationStage(stageId);
  const coinsCurrent = Math.max(0, Math.min(STAGE_ROTATION_COINS, Math.floor(stageCoinsEarned)));
  const lapsCurrent = Math.max(0, Math.min(STAGE_ROTATION_LAPS, Math.floor(stageLapsCompleted)));
  const coinRatio = coinsCurrent / STAGE_ROTATION_COINS;
  const lapRatio = lapsCurrent / STAGE_ROTATION_LAPS;
  return {
    currentStage,
    nextStage,
    coinsCurrent,
    coinsTarget: STAGE_ROTATION_COINS,
    lapsCurrent,
    lapsTarget: STAGE_ROTATION_LAPS,
    ratio: Math.max(0, Math.min(1, Math.max(coinRatio, lapRatio))),
    cycle: Math.max(0, Math.floor(stageCycle)),
  };
}

export function getDefaultSavedState(): SavedState {
  return {
    coins: 0,
    totalCoinsEarned: 0,
    paintId: 'orange',
    upgrades: {
      turbo: 1,
      tires: 1,
      suspension: 1,
    },
    selectedStageId: 'desert_canyon',
    unlockedStages: ['desert_canyon'],
    stageBestLaps: {},
    stageWins: {},
    totalDistance: 0,
    bestDriftMult: 1.0,
    trackCoinsCollected: 0,
    maxSpeedReached: 0,
    firstPlaceWins: 0,
    challenges: {
      dune_explorer: { value: 0, claimed: false },
      drift_master: { value: 10, claimed: false },
      coin_collector: { value: 0, claimed: false },
      top_speed: { value: 0, claimed: false },
      desert_champion: { value: 0, claimed: false },
    },
    stageCycle: 0,
    stageCoinsEarned: 0,
    stageLapsCompleted: 0,
  };
}

const STORAGE_KEY = 'zdr_desert_rally_save_v1';

const VALID_STAGE_IDS = new Set<StageId>(STAGES.map((s) => s.id));

export function loadSavedState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSavedState();
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    const defaults = getDefaultSavedState();
    const unlockedRaw = Array.isArray(parsed.unlockedStages)
      ? parsed.unlockedStages.filter((id): id is StageId => VALID_STAGE_IDS.has(id as StageId))
      : [];
    const unlockedStages = Array.from(new Set<StageId>(['desert_canyon', ...unlockedRaw]));
    const firstPlaceWins =
      typeof parsed.firstPlaceWins === 'number' && Number.isFinite(parsed.firstPlaceWins)
        ? Math.max(0, Math.floor(parsed.firstPlaceWins))
        : 0;
    const safeCoins =
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : defaults.coins;
    const candidateStage = parsed.selectedStageId;
    const baseStageId: StageId =
      candidateStage && VALID_STAGE_IDS.has(candidateStage) ? candidateStage : 'desert_canyon';
    const rawTotalEarned =
      typeof parsed.totalCoinsEarned === 'number' && Number.isFinite(parsed.totalCoinsEarned)
        ? Math.max(0, Math.floor(parsed.totalCoinsEarned))
        : Math.max(safeCoins, getStageDef(baseStageId).milestoneCoins);
    const stageCycle =
      typeof parsed.stageCycle === 'number' && Number.isFinite(parsed.stageCycle)
        ? Math.max(0, Math.floor(parsed.stageCycle))
        : 0;
    const stageByScore = getStageForScore(rawTotalEarned);
    const resolvedStageIdx =
      stageCycle > 0
        ? getStageIndex(baseStageId)
        : Math.max(getStageIndex(baseStageId), getStageIndex(stageByScore.id));
    const selectedStageId = STAGES[resolvedStageIdx].id;
    const unlockedByScore =
      stageCycle > 0
        ? STAGES.map((s) => s.id)
        : STAGES.slice(0, resolvedStageIdx + 1).map((s) => s.id);
    const mergedUnlocked = Array.from(new Set<StageId>(['desert_canyon', ...unlockedStages, ...unlockedByScore]));

    const safeBestLaps: Record<string, number | null> = {};
    if (parsed.stageBestLaps && typeof parsed.stageBestLaps === 'object') {
      for (const [k, v] of Object.entries(parsed.stageBestLaps)) {
        if (VALID_STAGE_IDS.has(k as StageId) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          safeBestLaps[k] = v;
        }
      }
    }

    const safeWins: Record<string, number> = {};
    if (parsed.stageWins && typeof parsed.stageWins === 'object') {
      for (const [k, v] of Object.entries(parsed.stageWins)) {
        if (VALID_STAGE_IDS.has(k as StageId) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          safeWins[k] = Math.floor(v);
        }
      }
    }

    const sanitizeChallenge = (id: string, fallback: ChallengeProgress): ChallengeProgress => {
      const entry = parsed.challenges?.[id];
      if (!entry || typeof entry !== 'object') return fallback;
      return {
        value: typeof entry.value === 'number' && Number.isFinite(entry.value) ? Math.max(0, entry.value) : fallback.value,
        claimed: Boolean(entry.claimed),
      };
    };

    const stageCoinsEarned =
      typeof parsed.stageCoinsEarned === 'number' && Number.isFinite(parsed.stageCoinsEarned)
        ? Math.max(0, Math.floor(parsed.stageCoinsEarned))
        : 0;
    const stageLapsCompleted =
      typeof parsed.stageLapsCompleted === 'number' && Number.isFinite(parsed.stageLapsCompleted)
        ? Math.max(0, Math.floor(parsed.stageLapsCompleted))
        : 0;

    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : defaults.coins,
      totalCoinsEarned: Math.max(rawTotalEarned, STAGES[resolvedStageIdx].milestoneCoins),
      paintId: PAINT_OPTIONS.some((p) => p.id === parsed.paintId) ? parsed.paintId! : defaults.paintId,
      upgrades: {
        turbo: clampLevel(parsed.upgrades?.turbo),
        tires: clampLevel(parsed.upgrades?.tires),
        suspension: clampLevel(parsed.upgrades?.suspension),
      },
      selectedStageId,
      unlockedStages: mergedUnlocked,
      stageBestLaps: safeBestLaps,
      stageWins: safeWins,
      totalDistance:
        typeof parsed.totalDistance === 'number' && Number.isFinite(parsed.totalDistance)
          ? Math.max(0, parsed.totalDistance)
          : 0,
      bestDriftMult:
        typeof parsed.bestDriftMult === 'number' && Number.isFinite(parsed.bestDriftMult)
          ? Math.max(1, parsed.bestDriftMult)
          : 1,
      trackCoinsCollected:
        typeof parsed.trackCoinsCollected === 'number' && Number.isFinite(parsed.trackCoinsCollected)
          ? Math.max(0, Math.floor(parsed.trackCoinsCollected))
          : 0,
      maxSpeedReached:
        typeof parsed.maxSpeedReached === 'number' && Number.isFinite(parsed.maxSpeedReached)
          ? Math.max(0, parsed.maxSpeedReached)
          : 0,
      firstPlaceWins,
      challenges: {
        dune_explorer: sanitizeChallenge('dune_explorer', defaults.challenges.dune_explorer),
        drift_master: sanitizeChallenge('drift_master', defaults.challenges.drift_master),
        coin_collector: sanitizeChallenge('coin_collector', defaults.challenges.coin_collector),
        top_speed: sanitizeChallenge('top_speed', defaults.challenges.top_speed),
        desert_champion: sanitizeChallenge('desert_champion', defaults.challenges.desert_champion),
      },
      stageCycle,
      stageCoinsEarned,
      stageLapsCompleted,
    };
  } catch {
    return getDefaultSavedState();
  }
}

export function persistSavedState(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clampLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(val)));
}

export interface HudSnapshot {
  stageId: StageId;
  stageName: string;
  speedKmh: number;
  maxSpeedKmh: number;
  rpmRatio: number; // 0..1
  gear: number;     // 1..5
  rank: number;     // 1..8
  totalRacers: number;
  lap: number;
  lapTimeSec: number;
  bestLapSec: number | null;
  totalDistanceM: number;
  isDrifting: boolean;
  driftMult: number;
  driftScoreBanked: number;
  boostCharge: number; // 0..1
  boostActive: boolean;
  offRoad: boolean;
  wrongWay: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  bannerMessage: string | null;
  bannerKey: number;
  driftBonusToast: { amount: number; key: number } | null;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  steerAxis: number | null; // -1 (right) .. +1 (left) for touch-drag steering
  gas: boolean;
  brake: boolean;
  boost: boolean;
}
