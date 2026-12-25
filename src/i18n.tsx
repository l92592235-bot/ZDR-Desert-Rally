import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { StageId, UpgradeKey } from './game/types';

export type Lang = 'ar' | 'en' | 'fr' | 'es';

export const LANG_OPTIONS: Array<{ code: Lang; label: string; name: string }> = [
  { code: 'ar', label: 'AR', name: 'العربية' },
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'es', label: 'ES', name: 'Español' },
];

export interface TranslationPack {
  dir: 'rtl' | 'ltr';
  htmlTitle: string;
  landing: {
    ariaLabel: string;
    currentStage: string;
    emblemAlt: string;
    srHeading: string;
    tagline: string;
    startRace: string;
    garage: string;
    stages: string;
    metaTracks: string;
    metaRacers: string;
    metaControls: string;
    langGroupAria: string;
    installApp: string;
    installIOS: string;
    installIOSGuide: string;
  };
  stages: {
    dialogAria: string;
    title: string;
    subtitle: (wins: number) => string;
    closeAria: string;
    active: string;
    select: string;
    unlock: (cost: number) => string;
    orWins: (count: number) => string;
    unlockAllTest: string;
    difficulty: Record<'EASY' | 'MEDIUM' | 'HARD' | 'EXTREME', string>;
    names: Record<StageId, { primary: string; secondary: string; subtitle: string }>;
  };
  garage: {
    backAria: string;
    subtitle: string;
    dragHint: string;
    upgradesTitle: string;
    selectStage: string;
    stagesPrefix: string;
    stats: {
      speed: string;
      speedShort: string;
      acceleration: string;
      accelerationShort: string;
      handling: string;
      handlingShort: string;
      durability: string;
      durabilityShort: string;
    };
    upgrades: Record<UpgradeKey, { title: string; short: string }>;
    lvlPrefix: string;
    maxed: string;
    upgShort: string;
    upgrade: string;
    bodyPaint: string;
    equipDrive: string;
    paints: Record<string, string>;
  };
  challenges: {
    title: string;
    closeAria: string;
    reward: (amount: number) => string;
    claimed: string;
    claim: string;
    items: Record<string, { title: string; subtitle: string }>;
  };
  hud: {
    garage: string;
    challengesAria: string;
    camChase: string;
    camFar: string;
    camHood: string;
    camTitle: (label: string) => string;
    camAria: string;
    resetTitle: string;
    resetAria: string;
    muteTitle: string;
    muteAria: string;
    unmuteTitle: string;
    unmuteAria: string;
    steerLabel: string;
    dragMode: string;
    btnsMode: string;
    autoGasLabel: string;
    on: string;
    off: string;
    dragHint: string;
    dragSteerAria: string;
    steerControlsAria: string;
    steerLeftAria: string;
    steerRightAria: string;
    brake: string;
    brakeAria: string;
    nitro: string;
    nitroAria: string;
    gas: string;
    gasAria: string;
    auto: string;
    best: string;
    wrongWay: string;
    driftBonus: (amount: number) => string;
    nextStage: (target: number) => string;
    nextRotationGoal: (coins: number, coinsTarget: number, laps: number, lapsTarget: number) => string;
    maxStage: string;
    keyLegend: [string, string, string, string, string];
  };
  celebration: {
    badge: string;
    cycleBadge: (cycleNum: number) => string;
    unlockedTitle: (stageName: string) => string;
    milestoneReached: (coins: number) => string;
    lapsDone: (laps: number) => string;
    entering: string;
  };
  banners: {
    go: (stageName: string) => string;
    lapFirst: (lap: number, bonus: number) => string;
    lapBonus: (lap: number, bonus: number) => string;
    stageUnlocked: (stageName: string) => string;
    resetToTrack: string;
    coinChallengeDone: string;
    duneChallengeDone: string;
    driftChallengeDone: string;
    speedChallengeDone: string;
    champChallengeDone: string;
  };
  contextLost: {
    title: string;
    desc: string;
    canvasAria: string;
  };
}

const AR: TranslationPack = {
  dir: 'rtl',
  htmlTitle: 'ZDR - رالي الصحراء المفتوح',
  landing: {
    ariaLabel: 'الصفحة الرئيسية للعبة ZDR رالي الصحراء',
    currentStage: 'الحلبة الحالية',
    emblemAlt: 'شعار ZDR Desert Rally بمركبة رالي صحراوية وسط الكثبان',
    srHeading: 'ZDR Desert Rally — رالي الصحراء المفتوح',
    tagline: 'سباق رالي ثلاثي الأبعاد عبر الكثبان الذهبية، الليل، الثلوج، والوديان البركانية',
    startRace: 'ابدأ السباق',
    garage: 'المرآب',
    stages: 'الحلبات',
    metaTracks: '4 حلبات',
    metaRacers: '8 متسابقين',
    metaControls: 'تحكم باللمس ولوحة المفاتيح',
    langGroupAria: 'اختيار اللغة',
    installApp: 'تثبيت اللعبة على الجوال',
    installIOS: 'إضافة للشاشة الرئيسية',
    installIOSGuide: '1. اضغط على زر المشاركة (Share) في سفاري.\n2. اختر «إضافة إلى الشاشة الرئيسية».',
  },
  stages: {
    dialogAria: 'اختيار الحلبة',
    title: 'اختيار الحلبة',
    subtitle: (wins) => `افتح الحلبات الجديدة بالعملات أو بانتصارات السباق (${wins} فوز)`,
    closeAria: 'إغلاق',
    active: 'نشطة',
    select: 'اختيار',
    unlock: (cost) => `فتح $${cost}`,
    orWins: (count) => `أو ${count} ${count > 1 ? 'انتصارات' : 'فوز'}`,
    unlockAllTest: 'Unlock All (Test)',
    difficulty: {
      EASY: 'سهل',
      MEDIUM: 'متوسط',
      HARD: 'صعب',
      EXTREME: 'شديد',
    },
    names: {
      desert_canyon: { primary: 'وادي الصحراء', secondary: 'Desert Canyon', subtitle: 'كثبان ذهبية ومنعطفات واسعة' },
      night_dunes: { primary: 'كثبان الليل', secondary: 'Night Dunes', subtitle: 'سباق ليلي تحت القمر مع الكشافات الأمامية' },
      snowy_peaks: { primary: 'قمم الثلوج', secondary: 'Snowy Peaks', subtitle: 'تساقط ثلوج وتماسك أقل لانجرافات مذهلة' },
      volcanic_canyon: { primary: 'الوادي البركاني', secondary: 'Volcanic Canyon', subtitle: 'حمم بركانية متوهجة وأصعب منعطفات الرالي' },
    },
  },
  garage: {
    backAria: 'العودة للسباق',
    subtitle: 'المرآب',
    dragHint: 'اسحب لتدوير المركبة داخل الورشة',
    upgradesTitle: 'ترقيات المركبة',
    selectStage: 'الحلبات',
    stagesPrefix: 'الحلبات',
    stats: {
      speed: 'السرعة',
      speedShort: 'SPD',
      acceleration: 'التسارع',
      accelerationShort: 'ACC',
      handling: 'التحكم',
      handlingShort: 'HND',
      durability: 'المتانة',
      durabilityShort: 'DUR',
    },
    upgrades: {
      turbo: { title: 'محرك توربو', short: 'توربو' },
      tires: { title: 'إطارات الرمال', short: 'إطارات' },
      suspension: { title: 'نظام التعليق', short: 'تعليق' },
    },
    lvlPrefix: 'مستوى',
    maxed: 'الأقصى',
    upgShort: 'ترقية',
    upgrade: 'ترقية',
    bodyPaint: 'اللون',
    equipDrive: 'تجهيز وانطلاق',
    paints: {
      orange: 'برتقالي الرالي',
      yellow: 'أصفر الصحراء',
      cyan: 'سماوي توربو',
      rose: 'أحمر ناري',
    },
  },
  challenges: {
    title: 'لوحة التحديات',
    closeAria: 'إغلاق',
    reward: (amount) => `المكافأة: +${amount} عملة ذهبية`,
    claimed: 'تم الاستلام',
    claim: 'استلام المكافأة',
    items: {
      dune_explorer: { title: 'مستكشف الكثبان', subtitle: 'اقطع مسافة 500 متر في الوادي الرملي' },
      drift_master: { title: 'ملك الانجراف', subtitle: 'حقق مضاعف انجراف ×2.0 في انعطاف واحد' },
      coin_collector: { title: 'جامع الكنوز', subtitle: 'اجمع 15 عملة ذهبية من مسار السباق' },
      top_speed: { title: 'سرعة الرمال', subtitle: 'الوصول إلى سرعة 165 كم/س' },
      desert_champion: { title: 'بطل الصحراء', subtitle: 'أنهِ لفة كاملة في المركز الأول' },
    },
  },
  hud: {
    garage: 'المرآب',
    challengesAria: 'التحديات',
    camChase: 'قريب',
    camFar: 'بعيد',
    camHood: 'كابينة',
    camTitle: (label) => `زاوية الكاميرا: ${label} (C)`,
    camAria: 'تبديل زاوية الكاميرا',
    resetTitle: 'إعادة المركبة للمسار (R)',
    resetAria: 'إعادة المركبة للمسار',
    muteTitle: 'كتم الصوت (M)',
    muteAria: 'كتم الصوت',
    unmuteTitle: 'تشغيل الصوت (M)',
    unmuteAria: 'تشغيل الصوت',
    steerLabel: 'STEER',
    dragMode: 'DRAG',
    btnsMode: 'BTNS',
    autoGasLabel: 'AUTO GAS',
    on: 'ON',
    off: 'OFF',
    dragHint: 'DRAG STEER',
    dragSteerAria: 'اسحب يميناً أو يساراً للتوجيه',
    steerControlsAria: 'أزرار التوجيه',
    steerLeftAria: 'انعطاف لليسار',
    steerRightAria: 'انعطاف لليمين',
    brake: 'BRAKE',
    brakeAria: 'فرامل',
    nitro: 'NITRO',
    nitroAria: 'تعزيز النيترو',
    gas: 'GAS',
    gasAria: 'دواسة الوقود',
    auto: 'AUTO',
    best: 'أفضل',
    wrongWay: 'الاتجاه المعاكس — عُد إلى المسار',
    driftBonus: (amount) => `انجراف +${amount} عملة`,
    nextStage: (target) => `المرحلة التالية: ${target.toLocaleString('en-US')}`,
    nextRotationGoal: (coins, coinsTarget, laps, lapsTarget) => `L${laps}/${lapsTarget} · ${coins}/${coinsTarget}`,
    maxStage: 'أعلى مرحلة',
    keyLegend: ['WASD / ARROWS', 'SHIFT NITRO', 'R RESET', 'C CAM', 'G GARAGE'],
  },
  celebration: {
    badge: 'مرحلة جديدة',
    cycleBadge: (cycleNum) => `الدورة ${cycleNum}`,
    unlockedTitle: (stageName) => `مرحلة جديدة: ${stageName}!`,
    milestoneReached: (coins) => `${coins.toLocaleString('en-US')} عملة`,
    lapsDone: (laps) => `${laps} لفات`,
    entering: 'جارٍ الانتقال إلى المسار الجديد...',
  },
  banners: {
    go: (stageName) => `${stageName} — انطلق!`,
    lapFirst: (lap, bonus) => `اللفة ${lap}! المركز الأول +${bonus} عملة`,
    lapBonus: (lap, bonus) => `اللفة ${lap}! مكافأة +${bonus} عملة`,
    stageUnlocked: (stageName) => `تم فتح حلبة جديدة: ${stageName}!`,
    resetToTrack: 'تمت إعادة المركبة للمسار',
    coinChallengeDone: 'اكتمل تحدي جامع الكنوز! افتح التحديات للاستلام',
    duneChallengeDone: 'اكتمل تحدي مستكشف الكثبان! +300 عملة بانتظارك',
    driftChallengeDone: 'اكتمل تحدي ملك الانجراف! +350 عملة بانتظارك',
    speedChallengeDone: 'اكتمل تحدي سرعة الرمال! +400 عملة بانتظارك',
    champChallengeDone: 'اكتمل تحدي بطل الصحراء! +500 عملة بانتظارك',
  },
  contextLost: {
    title: 'انقطع عرض الرسوميات مؤقتاً',
    desc: 'يرجى الانتظار لحظات لإعادة تهيئة المشهد ثلاثي الأبعاد أو إعادة تحميل الصفحة.',
    canvasAria: 'ساحة سباق رالي الصحراء ثلاثية الأبعاد',
  },
};

const EN: TranslationPack = {
  dir: 'ltr',
  htmlTitle: 'ZDR - Desert Rally',
  landing: {
    ariaLabel: 'ZDR Desert Rally Home Page',
    currentStage: 'Current Track',
    emblemAlt: 'ZDR Desert Rally emblem featuring a desert rally buggy across dunes',
    srHeading: 'ZDR Desert Rally',
    tagline: '3D off-road rally racing across golden dunes, night canyons, snowy peaks, and volcanic lava',
    startRace: 'Start Race',
    garage: 'Garage',
    stages: 'Tracks',
    metaTracks: '4 Tracks',
    metaRacers: '8 Racers',
    metaControls: 'Touch & Keyboard Controls',
    langGroupAria: 'Language selector',
    installApp: 'Install App',
    installIOS: 'Add to Home Screen',
    installIOSGuide: '1. Tap the Share button in Safari.\n2. Scroll down and tap Add to Home Screen.',
  },
  stages: {
    dialogAria: 'Select Stage',
    title: 'SELECT STAGE',
    subtitle: (wins) => `Unlock new tracks with coins or race wins (${wins} win${wins === 1 ? '' : 's'})`,
    closeAria: 'Close',
    active: 'ACTIVE',
    select: 'SELECT',
    unlock: (cost) => `UNLOCK $${cost}`,
    orWins: (count) => `OR ${count} WIN${count > 1 ? 'S' : ''}`,
    unlockAllTest: 'Unlock All (Test)',
    difficulty: {
      EASY: 'EASY',
      MEDIUM: 'MEDIUM',
      HARD: 'HARD',
      EXTREME: 'EXTREME',
    },
    names: {
      desert_canyon: { primary: 'Desert Canyon', secondary: 'Golden Dunes', subtitle: 'Wide golden dunes and sweeping canyon corners' },
      night_dunes: { primary: 'Night Dunes', secondary: 'Moonlit Stage', subtitle: 'Moonlit night racing with headlights on' },
      snowy_peaks: { primary: 'Snowy Peaks', secondary: 'Alpine Drift', subtitle: 'Falling snow and slick grip for epic drifts' },
      volcanic_canyon: { primary: 'Volcanic Canyon', secondary: 'Lava Ridge', subtitle: 'Glowing lava rivers and extreme rally turns' },
    },
  },
  garage: {
    backAria: 'Back to race',
    subtitle: 'GARAGE',
    dragHint: 'Drag to rotate the vehicle',
    upgradesTitle: 'VEHICLE UPGRADES',
    selectStage: 'SELECT STAGE',
    stagesPrefix: 'STAGES',
    stats: {
      speed: 'SPEED',
      speedShort: 'SPD',
      acceleration: 'ACCELERATION',
      accelerationShort: 'ACC',
      handling: 'HANDLING',
      handlingShort: 'HND',
      durability: 'DURABILITY',
      durabilityShort: 'DUR',
    },
    upgrades: {
      turbo: { title: 'TURBO ENGINE', short: 'TURBO' },
      tires: { title: 'SAND TIRES', short: 'TIRES' },
      suspension: { title: 'SUSPENSION', short: 'SUSP.' },
    },
    lvlPrefix: 'Lv.',
    maxed: 'MAXED',
    upgShort: 'UPG',
    upgrade: 'UPGRADE',
    bodyPaint: 'BODY PAINT',
    equipDrive: 'EQUIP & DRIVE',
    paints: {
      orange: 'Rally Orange',
      yellow: 'Desert Yellow',
      cyan: 'Turbo Cyan',
      rose: 'Flame Red',
    },
  },
  challenges: {
    title: 'CHALLENGES',
    closeAria: 'Close',
    reward: (amount) => `Reward: +${amount} gold coins`,
    claimed: 'Claimed',
    claim: 'Claim Reward',
    items: {
      dune_explorer: { title: 'Dune Explorer', subtitle: 'Drive 500 meters through the desert canyon' },
      drift_master: { title: 'Drift Master', subtitle: 'Reach a ×2.0 drift multiplier in a single turn' },
      coin_collector: { title: 'Coin Collector', subtitle: 'Collect 15 gold coins on the track' },
      top_speed: { title: 'Sand Speed', subtitle: 'Reach 165 KM/H top speed' },
      desert_champion: { title: 'Desert Champion', subtitle: 'Finish a full lap in 1st place' },
    },
  },
  hud: {
    garage: 'GARAGE',
    challengesAria: 'Challenges',
    camChase: 'Close',
    camFar: 'Far',
    camHood: 'Hood',
    camTitle: (label) => `Camera: ${label} (C)`,
    camAria: 'Switch camera view',
    resetTitle: 'Reset vehicle to track (R)',
    resetAria: 'Reset vehicle to track',
    muteTitle: 'Mute audio (M)',
    muteAria: 'Mute audio',
    unmuteTitle: 'Unmute audio (M)',
    unmuteAria: 'Unmute audio',
    steerLabel: 'STEER',
    dragMode: 'DRAG',
    btnsMode: 'BTNS',
    autoGasLabel: 'AUTO GAS',
    on: 'ON',
    off: 'OFF',
    dragHint: 'DRAG STEER',
    dragSteerAria: 'Drag left or right to steer',
    steerControlsAria: 'Steering Controls',
    steerLeftAria: 'Steer Left',
    steerRightAria: 'Steer Right',
    brake: 'BRAKE',
    brakeAria: 'Brake',
    nitro: 'NITRO',
    nitroAria: 'Nitro Boost',
    gas: 'GAS',
    gasAria: 'Accelerate',
    auto: 'AUTO',
    best: 'BEST',
    wrongWay: 'WRONG WAY — TURN BACK',
    driftBonus: (amount) => `DRIFT +${amount} coins`,
    nextStage: (target) => `NEXT STAGE: ${target.toLocaleString('en-US')}`,
    nextRotationGoal: (coins, coinsTarget, laps, lapsTarget) => `L${laps}/${lapsTarget} · ${coins}/${coinsTarget}`,
    maxStage: 'FINAL STAGE',
    keyLegend: ['WASD / ARROWS', 'SHIFT NITRO', 'R RESET', 'C CAM', 'G GARAGE'],
  },
  celebration: {
    badge: 'NEXT STAGE',
    cycleBadge: (cycleNum) => `CYCLE ${cycleNum}`,
    unlockedTitle: (stageName) => `NEW STAGE: ${stageName.toUpperCase()}!`,
    milestoneReached: (coins) => `${coins.toLocaleString('en-US')} COINS`,
    lapsDone: (laps) => `${laps} LAPS`,
    entering: 'Entering next track...',
  },
  banners: {
    go: (stageName) => `${stageName} — GO!`,
    lapFirst: (lap, bonus) => `LAP ${lap}! 1ST PLACE +${bonus} coins`,
    lapBonus: (lap, bonus) => `LAP ${lap}! Bonus +${bonus} coins`,
    stageUnlocked: (stageName) => `New track unlocked: ${stageName}!`,
    resetToTrack: 'Vehicle reset to track',
    coinChallengeDone: 'Coin Collector completed! Open Challenges to claim',
    duneChallengeDone: 'Dune Explorer completed! +300 coins ready',
    driftChallengeDone: 'Drift Master completed! +350 coins ready',
    speedChallengeDone: 'Sand Speed completed! +400 coins ready',
    champChallengeDone: 'Desert Champion completed! +500 coins ready',
  },
  contextLost: {
    title: 'Graphics temporarily interrupted',
    desc: 'Please wait a moment while the 3D scene resets, or reload the page.',
    canvasAria: '3D desert rally racing arena',
  },
};

const FR: TranslationPack = {
  dir: 'ltr',
  htmlTitle: 'ZDR - Rallye du Désert',
  landing: {
    ariaLabel: 'Accueil ZDR Desert Rally',
    currentStage: 'Circuit actuel',
    emblemAlt: 'Emblème ZDR Desert Rally avec buggy de rallye dans les dunes',
    srHeading: 'ZDR Desert Rally',
    tagline: 'Course de rallye 3D à travers dunes dorées, nuit, sommets enneigés et canyon volcanique',
    startRace: 'Commencer',
    garage: 'Garage',
    stages: 'Circuits',
    metaTracks: '4 Circuits',
    metaRacers: '8 Pilotes',
    metaControls: 'Tactile & Clavier',
    langGroupAria: 'Choix de la langue',
    installApp: 'Installer le jeu',
    installIOS: 'Ajouter à l’écran d’accueil',
    installIOSGuide: '1. Touchez le bouton Partager dans Safari.\n2. Choisissez « Sur l’écran d’accueil ».',
  },
  stages: {
    dialogAria: 'Choisir un circuit',
    title: 'CHOISIR UN CIRCUIT',
    subtitle: (wins) => `Débloquez des circuits avec des pièces ou des victoires (${wins} victoire${wins > 1 ? 's' : ''})`,
    closeAria: 'Fermer',
    active: 'ACTIF',
    select: 'CHOISIR',
    unlock: (cost) => `OUVRIR $${cost}`,
    orWins: (count) => `OU ${count} VICTOIRE${count > 1 ? 'S' : ''}`,
    unlockAllTest: 'Unlock All (Test)',
    difficulty: {
      EASY: 'FACILE',
      MEDIUM: 'MOYEN',
      HARD: 'DIFFICILE',
      EXTREME: 'EXTRÊME',
    },
    names: {
      desert_canyon: { primary: 'Canyon du Désert', secondary: 'Desert Canyon', subtitle: 'Dunes dorées et larges virages sablonneux' },
      night_dunes: { primary: 'Dunes Nocturnes', secondary: 'Night Dunes', subtitle: 'Course de nuit au clair de lune avec phares' },
      snowy_peaks: { primary: 'Sommets Enneigés', secondary: 'Snowy Peaks', subtitle: 'Neige et adhérence réduite pour de longs drifts' },
      volcanic_canyon: { primary: 'Canyon Volcanique', secondary: 'Volcanic Canyon', subtitle: 'Rivières de lave et virages extrêmes' },
    },
  },
  garage: {
    backAria: 'Retour à la course',
    subtitle: 'GARAGE',
    dragHint: 'Glissez pour faire pivoter le véhicule',
    upgradesTitle: 'AMÉLIORATIONS',
    selectStage: 'CIRCUITS',
    stagesPrefix: 'CIRCUITS',
    stats: {
      speed: 'VITESSE',
      speedShort: 'VIT',
      acceleration: 'ACCÉLÉRATION',
      accelerationShort: 'ACC',
      handling: 'TENUE',
      handlingShort: 'TEN',
      durability: 'SOLIDITÉ',
      durabilityShort: 'SOL',
    },
    upgrades: {
      turbo: { title: 'MOTEUR TURBO', short: 'TURBO' },
      tires: { title: 'PNEUS SABLE', short: 'PNEUS' },
      suspension: { title: 'SUSPENSION', short: 'SUSP.' },
    },
    lvlPrefix: 'Niv.',
    maxed: 'MAX',
    upgShort: 'AMÉL',
    upgrade: 'AMÉLIORER',
    bodyPaint: 'COULEUR',
    equipDrive: 'JOUER',
    paints: {
      orange: 'Orange Rallye',
      yellow: 'Jaune Désert',
      cyan: 'Cyan Turbo',
      rose: 'Rouge Flamme',
    },
  },
  challenges: {
    title: 'DÉFIS',
    closeAria: 'Fermer',
    reward: (amount) => `Récompense : +${amount} pièces d'or`,
    claimed: 'Récupéré',
    claim: 'Récupérer',
    items: {
      dune_explorer: { title: 'Explorateur des dunes', subtitle: 'Parcourez 500 mètres dans le canyon' },
      drift_master: { title: 'Maître du drift', subtitle: 'Atteignez un multiplicateur ×2.0 en un virage' },
      coin_collector: { title: 'Collectionneur', subtitle: 'Ramassez 15 pièces d\'or sur la piste' },
      top_speed: { title: 'Vitesse des sables', subtitle: 'Atteignez 165 km/h' },
      desert_champion: { title: 'Champion du désert', subtitle: 'Terminez un tour complet en 1ère place' },
    },
  },
  hud: {
    garage: 'GARAGE',
    challengesAria: 'Défis',
    camChase: 'Proche',
    camFar: 'Loin',
    camHood: 'Capot',
    camTitle: (label) => `Caméra : ${label} (C)`,
    camAria: 'Changer de caméra',
    resetTitle: 'Replacer sur la piste (R)',
    resetAria: 'Replacer sur la piste',
    muteTitle: 'Couper le son (M)',
    muteAria: 'Couper le son',
    unmuteTitle: 'Activer le son (M)',
    unmuteAria: 'Activer le son',
    steerLabel: 'STEER',
    dragMode: 'DRAG',
    btnsMode: 'BTNS',
    autoGasLabel: 'AUTO GAS',
    on: 'ON',
    off: 'OFF',
    dragHint: 'GLISSER',
    dragSteerAria: 'Glissez à gauche ou à droite pour tourner',
    steerControlsAria: 'Commandes de direction',
    steerLeftAria: 'Gauche',
    steerRightAria: 'Droite',
    brake: 'FREIN',
    brakeAria: 'Frein',
    nitro: 'NITRO',
    nitroAria: 'Turbo Nitro',
    gas: 'GAZ',
    gasAria: 'Accélérer',
    auto: 'AUTO',
    best: 'MEILLEUR',
    wrongWay: 'MAUVAIS SENS — DEMI-TOUR',
    driftBonus: (amount) => `DRIFT +${amount} pièces`,
    nextStage: (target) => `PROCHAIN : ${target.toLocaleString('en-US')}`,
    nextRotationGoal: (coins, coinsTarget, laps, lapsTarget) => `T${laps}/${lapsTarget} · ${coins}/${coinsTarget}`,
    maxStage: 'ÉTAPE FINALE',
    keyLegend: ['WASD / FLÈCHES', 'SHIFT NITRO', 'R RESET', 'C CAM', 'G GARAGE'],
  },
  celebration: {
    badge: 'CIRCUIT SUIVANT',
    cycleBadge: (cycleNum) => `CYCLE ${cycleNum}`,
    unlockedTitle: (stageName) => `NOUVEAU CIRCUIT : ${stageName.toUpperCase()} !`,
    milestoneReached: (coins) => `${coins.toLocaleString('en-US')} PIÈCES`,
    lapsDone: (laps) => `${laps} TOURS`,
    entering: 'Transition vers le circuit...',
  },
  banners: {
    go: (stageName) => `${stageName} — PARTIR !`,
    lapFirst: (lap, bonus) => `TOUR ${lap} ! 1ER +${bonus} pièces`,
    lapBonus: (lap, bonus) => `TOUR ${lap} ! Bonus +${bonus} pièces`,
    stageUnlocked: (stageName) => `Nouveau circuit débloqué : ${stageName} !`,
    resetToTrack: 'Véhicule replacé sur la piste',
    coinChallengeDone: 'Défi Collectionneur terminé ! Ouvrez Défis',
    duneChallengeDone: 'Défi Explorateur terminé ! +300 pièces prêtes',
    driftChallengeDone: 'Défi Drift terminé ! +350 pièces prêtes',
    speedChallengeDone: 'Défi Vitesse terminé ! +400 pièces prêtes',
    champChallengeDone: 'Défi Champion terminé ! +500 pièces prêtes',
  },
  contextLost: {
    title: 'Affichage 3D interrompu',
    desc: 'Veuillez patienter pendant la réinitialisation ou rechargez la page.',
    canvasAria: 'Course de rallye 3D dans le désert',
  },
};

const ES: TranslationPack = {
  dir: 'ltr',
  htmlTitle: 'ZDR - Rally del Desierto',
  landing: {
    ariaLabel: 'Inicio de ZDR Desert Rally',
    currentStage: 'Pista actual',
    emblemAlt: 'Emblema ZDR Desert Rally con buggy de rally en las dunas',
    srHeading: 'ZDR Desert Rally',
    tagline: 'Rally 3D por dunas doradas, noche, picos nevados y cañón volcánico',
    startRace: 'Iniciar Carrera',
    garage: 'Garaje',
    stages: 'Pistas',
    metaTracks: '4 Pistas',
    metaRacers: '8 Pilotos',
    metaControls: 'Táctil y Teclado',
    langGroupAria: 'Selector de idioma',
    installApp: 'Instalar juego',
    installIOS: 'Añadir a inicio',
    installIOSGuide: '1. Toca el botón Compartir en Safari.\n2. Elige «Añadir a la pantalla de inicio».',
  },
  stages: {
    dialogAria: 'Elegir pista',
    title: 'ELEGIR PISTA',
    subtitle: (wins) => `Desbloquea pistas con monedas o victorias (${wins} victoria${wins === 1 ? '' : 's'})`,
    closeAria: 'Cerrar',
    active: 'ACTIVA',
    select: 'ELEGIR',
    unlock: (cost) => `ABRIR $${cost}`,
    orWins: (count) => `O ${count} VICTORIA${count > 1 ? 'S' : ''}`,
    unlockAllTest: 'Unlock All (Test)',
    difficulty: {
      EASY: 'FÁCIL',
      MEDIUM: 'MEDIA',
      HARD: 'DIFÍCIL',
      EXTREME: 'EXTREMA',
    },
    names: {
      desert_canyon: { primary: 'Cañón del Desierto', secondary: 'Desert Canyon', subtitle: 'Dunas doradas y amplias curvas' },
      night_dunes: { primary: 'Dunas Nocturnas', secondary: 'Night Dunes', subtitle: 'Carrera nocturna bajo la luna con faros' },
      snowy_peaks: { primary: 'Picos Nevados', secondary: 'Snowy Peaks', subtitle: 'Nieve y menor agarre para derrapes épicos' },
      volcanic_canyon: { primary: 'Cañón Volcánico', secondary: 'Volcanic Canyon', subtitle: 'Ríos de lava y las curvas más extremas' },
    },
  },
  garage: {
    backAria: 'Volver a la carrera',
    subtitle: 'GARAJE',
    dragHint: 'Arrastra para girar el vehículo',
    upgradesTitle: 'MEJORAS',
    selectStage: 'PISTAS',
    stagesPrefix: 'PISTAS',
    stats: {
      speed: 'VELOCIDAD',
      speedShort: 'VEL',
      acceleration: 'ACELERACIÓN',
      accelerationShort: 'ACE',
      handling: 'CONTROL',
      handlingShort: 'CTL',
      durability: 'RESISTENCIA',
      durabilityShort: 'RES',
    },
    upgrades: {
      turbo: { title: 'MOTOR TURBO', short: 'TURBO' },
      tires: { title: 'NEUMÁTICOS', short: 'RUEDAS' },
      suspension: { title: 'SUSPENSIÓN', short: 'SUSP.' },
    },
    lvlPrefix: 'Niv.',
    maxed: 'MÁX',
    upgShort: 'MEJ',
    upgrade: 'MEJORAR',
    bodyPaint: 'PINTURA',
    equipDrive: 'CORRER',
    paints: {
      orange: 'Naranja Rally',
      yellow: 'Amarillo Desierto',
      cyan: 'Cian Turbo',
      rose: 'Rojo Fuego',
    },
  },
  challenges: {
    title: 'DESAFÍOS',
    closeAria: 'Cerrar',
    reward: (amount) => `Recompensa: +${amount} monedas de oro`,
    claimed: 'Reclamado',
    claim: 'Reclamar',
    items: {
      dune_explorer: { title: 'Explorador de dunas', subtitle: 'Recorre 500 metros por el cañón' },
      drift_master: { title: 'Maestro del derrape', subtitle: 'Logra un multiplicador ×2.0 en una curva' },
      coin_collector: { title: 'Coleccionista', subtitle: 'Recoge 15 monedas de oro en la pista' },
      top_speed: { title: 'Velocidad arena', subtitle: 'Alcanza los 165 km/h' },
      desert_champion: { title: 'Campeón del desierto', subtitle: 'Termina una vuelta completa en 1.º lugar' },
    },
  },
  hud: {
    garage: 'GARAJE',
    challengesAria: 'Desafíos',
    camChase: 'Cerca',
    camFar: 'Lejos',
    camHood: 'Capó',
    camTitle: (label) => `Cámara: ${label} (C)`,
    camAria: 'Cambiar cámara',
    resetTitle: 'Volver a la pista (R)',
    resetAria: 'Volver a la pista',
    muteTitle: 'Silenciar (M)',
    muteAria: 'Silenciar',
    unmuteTitle: 'Activar sonido (M)',
    unmuteAria: 'Activar sonido',
    steerLabel: 'STEER',
    dragMode: 'DRAG',
    btnsMode: 'BTNS',
    autoGasLabel: 'AUTO GAS',
    on: 'ON',
    off: 'OFF',
    dragHint: 'DESLIZAR',
    dragSteerAria: 'Desliza izquierda o derecha para girar',
    steerControlsAria: 'Controles de dirección',
    steerLeftAria: 'Izquierda',
    steerRightAria: 'Derecha',
    brake: 'FRENO',
    brakeAria: 'Freno',
    nitro: 'NITRO',
    nitroAria: 'Nitro Boost',
    gas: 'GAS',
    gasAria: 'Acelerar',
    auto: 'AUTO',
    best: 'MEJOR',
    wrongWay: 'DIRECCIÓN CONTRARIA',
    driftBonus: (amount) => `DRIFT +${amount} monedas`,
    nextStage: (target) => `SIGUIENTE: ${target.toLocaleString('en-US')}`,
    nextRotationGoal: (coins, coinsTarget, laps, lapsTarget) => `V${laps}/${lapsTarget} · ${coins}/${coinsTarget}`,
    maxStage: 'ETAPA FINAL',
    keyLegend: ['WASD / FLECHAS', 'SHIFT NITRO', 'R RESET', 'C CAM', 'G GARAGE'],
  },
  celebration: {
    badge: 'SIGUIENTE PISTA',
    cycleBadge: (cycleNum) => `CICLO ${cycleNum}`,
    unlockedTitle: (stageName) => `NUEVA PISTA: ${stageName.toUpperCase()}!`,
    milestoneReached: (coins) => `${coins.toLocaleString('en-US')} MONEDAS`,
    lapsDone: (laps) => `${laps} VUELTAS`,
    entering: 'Entrando a la pista...',
  },
  banners: {
    go: (stageName) => `${stageName} — ¡YA!`,
    lapFirst: (lap, bonus) => `¡VUELTA ${lap}! 1.º +${bonus} monedas`,
    lapBonus: (lap, bonus) => `¡VUELTA ${lap}! Bono +${bonus} monedas`,
    stageUnlocked: (stageName) => `¡Nueva pista desbloqueada: ${stageName}!`,
    resetToTrack: 'Vehículo devuelto a la pista',
    coinChallengeDone: '¡Coleccionista completado! Abre Desafíos',
    duneChallengeDone: '¡Explorador completado! +300 monedas listas',
    driftChallengeDone: '¡Derrape completado! +350 monedas listas',
    speedChallengeDone: '¡Velocidad completada! +400 monedas listas',
    champChallengeDone: '¡Campeón completado! +500 monedas listas',
  },
  contextLost: {
    title: 'Gráficos interrumpidos temporalmente',
    desc: 'Espera un momento mientras se reinicia la escena 3D o recarga la página.',
    canvasAria: 'Arena de carreras 3D en el desierto',
  },
};

export const TRANSLATIONS: Record<Lang, TranslationPack> = {
  ar: AR,
  en: EN,
  fr: FR,
  es: ES,
};

const STORAGE_KEY = 'zdr_lang_v1';

export function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en' || saved === 'fr' || saved === 'es') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  if (typeof navigator !== 'undefined') {
    const nav = (navigator.language || '').toLowerCase();
    if (nav.startsWith('ar')) return 'ar';
    if (nav.startsWith('fr')) return 'fr';
    if (nav.startsWith('es')) return 'es';
    if (nav.startsWith('en')) return 'en';
  }
  return 'ar';
}

let activeLang: Lang = detectInitialLang();

export function getActiveLang(): Lang {
  return activeLang;
}

export function getActiveTranslations(): TranslationPack {
  return TRANSLATIONS[activeLang];
}

interface I18nContextValue {
  lang: Lang;
  t: TranslationPack;
  setLang: (next: Lang) => void;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'ar',
  t: AR,
  setLang: () => {},
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => activeLang);

  const setLang = useCallback((next: Lang) => {
    activeLang = next;
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const pack = TRANSLATIONS[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = pack.dir;
    document.title = pack.htmlTitle;
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({ lang, t: TRANSLATIONS[lang], setLang }),
    [lang, setLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
