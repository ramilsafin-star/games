import { expandedCourses } from './courses.js?v=unified-1';

export const STORE_KEY = 'turbo_skate_rush_v2';

const ORIGINAL_TRACKS = [
  {
    id: 'cityhill',
    name: 'Солнечный спуск',
    shortName: 'У моря',
    icon: '🌴',
    badge: 'ГОРОД · БУХТА',
    subtitle: 'Город у моря',
    length: 2350,
    width: 26.0,
    slopeBase: 0.145,
    difficulty: 1.0,
    trafficCount: 24,
    destructibleClusters: 36,
    rampCount: 14,
    boostCount: 14,
    rewardBase: 200,
    parTime: 44,
    theme: {
      skyTop: '#0e8df2',
      skyMid: '#68d2ff',
      skyHorizon: '#d9f5ff',
      fogColor: '#bfeaff',
      sunColor: '#fff6db',
      hemiSky: '#c7f0ff',
      hemiGround: '#547359',
      grassA: '#49be55',
      grassB: '#66d96a',
      rockColor: '#94a3b8',
      snowColor: '#ffffff',
      roadColor: '#3a4659',
      sidewalkColor: '#dfd7c8',
      curbA: '#ff4757',
      curbB: '#ffffff',
      stripeColor: '#ffd43b',
      guardColor: '#e2e8f0',
      accent: '#ff5e3a',
      night: false,
    },
  },
  {
    id: 'alpine',
    name: 'Альпийский серпантин',
    shortName: 'Горы',
    icon: '🏔️',
    badge: 'ГОРЫ',
    subtitle: 'Снежные горы',
    length: 2450,
    width: 25.0,
    slopeBase: 0.14,
    difficulty: 1.1,
    trafficCount: 24,
    destructibleClusters: 36,
    rampCount: 14,
    boostCount: 15,
    rewardBase: 240,
    parTime: 46,
    theme: {
      skyTop: '#168df2',
      skyMid: '#73d4ff',
      skyHorizon: '#dff7ff',
      fogColor: '#c3ecff',
      sunColor: '#fff6db',
      hemiSky: '#c7f0ff',
      hemiGround: '#3d7044',
      grassA: '#3fb84f',
      grassB: '#59d660',
      rockColor: '#6d7c8f',
      snowColor: '#f8fcff',
      roadColor: '#364354',
      sidewalkColor: '#d5dde6',
      curbA: '#ff4757',
      curbB: '#ffffff',
      stripeColor: '#ffd43b',
      guardColor: '#e2e8f0',
      accent: '#22c55e',
      night: false,
    },
  },
  {
    id: 'canyon',
    name: 'Золотой каньон',
    shortName: 'Каньон',
    icon: '🏜️',
    badge: 'ЗАКАТ',
    subtitle: 'Рыжие скалы',
    length: 2550,
    width: 25.0,
    slopeBase: 0.148,
    difficulty: 1.2,
    trafficCount: 28,
    destructibleClusters: 40,
    rampCount: 16,
    boostCount: 16,
    rewardBase: 290,
    parTime: 47,
    theme: {
      skyTop: '#f54b2c',
      skyMid: '#ff9642',
      skyHorizon: '#ffe49e',
      fogColor: '#ffd08a',
      sunColor: '#ffe0a3',
      hemiSky: '#ffd9a8',
      hemiGround: '#8c4328',
      grassA: '#d96b38',
      grassB: '#e88246',
      rockColor: '#b84a2c',
      snowColor: '#f4a261',
      roadColor: '#3d3a47',
      sidewalkColor: '#e6c89c',
      curbA: '#ffb703',
      curbB: '#fff6e0',
      stripeColor: '#ffe066',
      guardColor: '#c97b4b',
      accent: '#f97316',
      night: false,
    },
  },
  {
    id: 'neon',
    name: 'Неоновый мегаполис',
    shortName: 'Неон',
    icon: '🌃',
    badge: 'НОЧЬ',
    subtitle: 'Ночной город',
    length: 2700,
    width: 25.0,
    slopeBase: 0.155,
    difficulty: 1.32,
    trafficCount: 30,
    destructibleClusters: 42,
    rampCount: 16,
    boostCount: 18,
    rewardBase: 360,
    parTime: 49,
    theme: {
      skyTop: '#0b0924',
      skyMid: '#1f1654',
      skyHorizon: '#63267a',
      fogColor: '#281854',
      sunColor: '#a5b4fc',
      hemiSky: '#7c5cff',
      hemiGround: '#191338',
      grassA: '#1d1642',
      grassB: '#281f59',
      rockColor: '#2c2263',
      snowColor: '#38bdf8',
      roadColor: '#1f223b',
      sidewalkColor: '#2c2954',
      curbA: '#ff2e93',
      curbB: '#00f5ff',
      stripeColor: '#00f5ff',
      guardColor: '#38bdf8',
      accent: '#ec4899',
      night: true,
    },
  },
];

export const TRACKS = Object.freeze([...ORIGINAL_TRACKS, ...expandedCourses(ORIGINAL_TRACKS)].map(t => ({
  ...t, length: Math.round(t.length * 1.65 / 10) * 10, width: t.width + 2,
  parTime: Math.ceil(t.parTime * 1.65), rampCount: Math.ceil(t.rampCount * 1.35),
  boostCount: Math.ceil(t.boostCount * 1.35),
})));

export const BOARDS = [
  {
    id: 'classic',
    name: 'Пламя Улиц',
    price: 0,
    primary: '#ff5722',
    secondary: '#ffd43b',
    wheelColor: '#ff9800',
    trailColor: '#ffae33',
    pattern: 'flame',
    bonus: { speed: 0, nitro: 0, drift: 0, jump: 0 },
    desc: 'Сбалансированный лонгборд для старта',
  },
  {
    id: 'ocean',
    name: 'Волна Тихого',
    price: 250,
    primary: '#06b6d4',
    secondary: '#38f9d7',
    wheelColor: '#22d3ee',
    trailColor: '#22d3ee',
    pattern: 'stripes',
    bonus: { speed: 2, nitro: 1, drift: 2, jump: 1 },
    desc: '+Дрифт и плавность на виражах',
  },
  {
    id: 'venom',
    name: 'Кислотный Вихрь',
    price: 550,
    primary: '#84cc16',
    secondary: '#1e293b',
    wheelColor: '#a3e635',
    trailColor: '#a3e635',
    pattern: 'bolt',
    bonus: { speed: 4, nitro: 3, drift: 2, jump: 3 },
    desc: 'Мощный прыжок и резкий разгон',
  },
  {
    id: 'carbon',
    name: 'Карбон Про',
    price: 950,
    primary: '#1f2937',
    secondary: '#f43f5e',
    wheelColor: '#fb7185',
    trailColor: '#ff3b5c',
    pattern: 'carbon',
    bonus: { speed: 7, nitro: 5, drift: 5, jump: 3 },
    desc: 'Гоночная аэродинамика и жёсткий контроль',
  },
  {
    id: 'cyber',
    name: 'Неон Кибер X',
    price: 1500,
    primary: '#7c3aed',
    secondary: '#00f5ff',
    wheelColor: '#00f5ff',
    trailColor: '#e879f9',
    pattern: 'cyber',
    bonus: { speed: 10, nitro: 8, drift: 7, jump: 6 },
    desc: 'Светящиеся колёса и турбо-импульс',
  },
  {
    id: 'gold',
    name: 'Золотой Метеор',
    price: 2400,
    primary: '#f59e0b',
    secondary: '#fff7c2',
    wheelColor: '#fde047',
    trailColor: '#ffe047',
    pattern: 'gold',
    bonus: { speed: 14, nitro: 11, drift: 10, jump: 9 },
    desc: 'Легендарный лонгборд чемпионов лиги',
  },
];

export const OUTFITS = [
  {
    id: 'street',
    name: 'Стрит-Райдер',
    modelKey: 'skater_casual_boy',
    price: 0,
    hoodie: '#ef4444',
    pants: '#253958',
    helmet: '#ffd43b',
    visor: '#0f172a',
    accent: '#ffffff',
    shoeColor: '#dc2626',
    hair: '#2b1c14',
    skin: '#f6be98',
    headgear: 'cap',
    number: '07',
    shortSleeves: false,
    shorts: false,
    gloves: false,
  },
  {
    id: 'aqua',
    name: 'Калифорния',
    modelKey: 'skater_beach_boy',
    price: 200,
    hoodie: '#06b6d4',
    pants: '#c8a97e',
    helmet: '#ffffff',
    visor: '#0284c7',
    accent: '#fef08a',
    shoeColor: '#0ea5e9',
    hair: '#d99a4e',
    skin: '#f0b185',
    headgear: 'hair',
    number: '21',
    shortSleeves: true,
    shorts: true,
    gloves: false,
  },
  {
    id: 'drive',
    name: 'Скейт-Девушка',
    modelKey: 'skater_casual_girl',
    price: 400,
    hoodie: '#22c55e',
    pants: '#1e293b',
    helmet: '#ff7b29',
    visor: '#111827',
    accent: '#fde047',
    shoeColor: '#16a34a',
    hair: '#241812',
    skin: '#e8a882',
    headgear: 'beanie',
    number: '99',
    shortSleeves: false,
    shorts: false,
    gloves: false,
  },
  {
    id: 'royal',
    name: 'Стрит-Панк',
    modelKey: 'skater_punk_boy',
    price: 750,
    hoodie: '#8b5cf6',
    pants: '#17153b',
    helmet: '#ec4899',
    visor: '#00f5ff',
    accent: '#f472b6',
    shoeColor: '#7c3aed',
    hair: '#111827',
    skin: '#f6be98',
    headgear: 'openHelmet',
    number: '88',
    shortSleeves: false,
    shorts: false,
    gloves: true,
  },
  {
    id: 'gold',
    name: 'Чемпион Лиги',
    modelKey: 'skater_punk_boy',
    price: 1300,
    hoodie: '#f59e0b',
    pants: '#111827',
    helmet: '#fef08a',
    visor: '#ef4444',
    accent: '#ffffff',
    shoeColor: '#f59e0b',
    hair: '#1c1917',
    skin: '#f6be98',
    headgear: 'aeroHelmet',
    number: '01',
    shortSleeves: false,
    shorts: false,
    gloves: true,
  },
];

export const UPGRADES = [
  { key: 'speed', name: 'Скорость', icon: '⚡', desc: 'Макс. скорость на спуске', max: 6, baseCost: 110, stepCost: 130 },
  { key: 'nitro', name: 'Нитро', icon: '🔥', desc: 'Сила и запас турбо-ускорения', max: 6, baseCost: 110, stepCost: 130 },
  { key: 'drift', name: 'Дрифт', icon: '💨', desc: 'Управляемость и заряд в виражах', max: 6, baseCost: 100, stepCost: 120 },
  { key: 'jump', name: 'Прыжок', icon: '🚀', desc: 'Высота трамплинов и бонус трюков', max: 6, baseCost: 100, stepCost: 120 },
];

export const LEAGUES = [
  { id: 'bronze', name: 'Бронзовая лига', short: 'Бронза', icon: '🥉', minCups: 0, color: '#cd7f32' },
  { id: 'silver', name: 'Серебряная лига', short: 'Серебро', icon: '🥈', minCups: 250, color: '#94a3b8' },
  { id: 'gold', name: 'Золотая лига', short: 'Золото', icon: '🥇', minCups: 650, color: '#f59e0b' },
  { id: 'master', name: 'Мастер-лига', short: 'Мастер', icon: '💎', minCups: 1300, color: '#38bdf8' },
  { id: 'legend', name: 'Лига Легенд', short: 'Легенда', icon: '👑', minCups: 2200, color: '#e879f9' },
];

export const RIVAL_ROSTER = [
  { name: 'Макс Ветер', hoodie: '#3b82f6', helmet: '#f8fafc', board: '#38bdf8', headgear: 'cap', hair: '#3b2416', cups: 140 },
  { name: 'Лиза Молния', hoodie: '#ec4899', helmet: '#fde047', board: '#f472b6', headgear: 'beanie', hair: '#d99a4e', cups: 320 },
  { name: 'Тимур Карв', hoodie: '#10b981', helmet: '#1e293b', board: '#34d399', headgear: 'openHelmet', hair: '#1e1b18', cups: 540 },
  { name: 'Рома Турбо', hoodie: '#f97316', helmet: '#ffffff', board: '#fb923c', headgear: 'cap', hair: '#4a2c1a', cups: 820 },
  { name: 'Кира Неон', hoodie: '#8b5cf6', helmet: '#00f5ff', board: '#c084fc', headgear: 'aeroHelmet', hair: '#111827', cups: 1180 },
  { name: 'Артём Пик', hoodie: '#ef4444', helmet: '#111827', board: '#fb7185', headgear: 'openHelmet', hair: '#2c1e15', cups: 1560 },
  { name: 'Даня Дрифт', hoodie: '#14b8a6', helmet: '#fef08a', board: '#2dd4bf', headgear: 'beanie', hair: '#543826', cups: 1950 },
  { name: 'Влад Шторм', hoodie: '#eab308', helmet: '#0f172a', board: '#facc15', headgear: 'aeroHelmet', hair: '#111827', cups: 2450 },
];

export function upgradeCost(spec, level) {
  return spec.baseCost + (level - 1) * spec.stepCost;
}

export function getLeague(cups) {
  let active = LEAGUES[0];
  for (const l of LEAGUES) {
    if (cups >= l.minCups) active = l;
  }
  return active;
}

export function getNextLeague(cups) {
  return LEAGUES.find((l) => l.minCups > cups) || null;
}

export function defaultProfile() {
  return {
    coins: 150,
    cups: 0,
    races: 0,
    wins: 0,
    selectedTrack: 'cityhill',
    selectedBoard: 'classic',
    selectedOutfit: 'street',
    ownedBoards: ['classic'],
    ownedOutfits: ['street'],
    upgrades: { speed: 1, nitro: 1, drift: 1, jump: 1 },
    bestTimes: {},
    medals: {},
    muted: false,
    playerName: 'Ты',
  };
}

export function loadProfile() {
  const base = defaultProfile();
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') || {};
    const merged = {
      ...base,
      ...raw,
      upgrades: { ...base.upgrades, ...(raw.upgrades || {}) },
      ownedBoards: Array.isArray(raw.ownedBoards) && raw.ownedBoards.length ? raw.ownedBoards : base.ownedBoards,
      ownedOutfits: Array.isArray(raw.ownedOutfits) && raw.ownedOutfits.length ? raw.ownedOutfits : base.ownedOutfits,
      bestTimes: { ...(raw.bestTimes || {}) },
      medals: { ...(raw.medals || {}) },
      courseEdition: 2,
    };
    if (!TRACKS.some(t => t.id === merged.selectedTrack)) merged.selectedTrack = base.selectedTrack;
    if (!merged.unifiedMigration) {
      let legacy;
      try { legacy = JSON.parse(localStorage.getItem('skate_rush_profile_v2') || 'null'); } catch {}
      if (legacy && typeof legacy === 'object') {
        if (typeof legacy.coins === 'number' && Number.isFinite(legacy.coins) && legacy.coins >= 0) {
          merged.coins = Math.max(merged.coins, Math.floor(legacy.coins));
        }
        const known = new Set(BOARDS.map(b => b.id));
        const boards = Array.isArray(legacy.ownedBoards) ? legacy.ownedBoards.filter(id => known.has(id)) : [];
        merged.ownedBoards = [...new Set([...merged.ownedBoards, ...boards])];
        for (const [current, former] of [['speed', 'speed'], ['nitro', 'turbo'], ['jump', 'tricks']]) {
          const value = legacy.upgrades?.[former];
          if (typeof value === 'number' && Number.isFinite(value)) {
            merged.upgrades[current] = Math.max(merged.upgrades[current], Math.min(6, Math.floor(value)));
          }
        }
        // Old scores stay in their original key; the new racing physics use new records.
      }
      merged.unifiedMigration = true;
      saveProfile(merged);
    }
    if (raw.courseEdition !== 2) {
      // Keep old records separate: the longer courses must have their own timing board.
      merged.shortCourseBestTimes = merged.bestTimes;
      merged.bestTimes = {};
      saveProfile(merged);
    }
    return merged;
  } catch {
    return base;
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(profile));
  } catch {}
}

export function computePlayerStats(profile) {
  const board = BOARDS.find((b) => b.id === profile.selectedBoard) || BOARDS[0];
  const u = profile.upgrades;
  return {
    maxSpeed: 58 + (u.speed - 1) * 4.0 + board.bonus.speed * 0.95,
    tuckBonus: 14 + (u.speed - 1) * 1.2,
    nitroBoost: 26 + (u.nitro - 1) * 3.0 + board.bonus.nitro * 0.75,
    nitroDrain: Math.max(0.2, 0.34 - (u.nitro - 1) * 0.024),
    steerPower: 30 + (u.drift - 1) * 2.4 + board.bonus.drift * 0.55,
    driftCharge: 0.26 + (u.drift - 1) * 0.036 + board.bonus.drift * 0.008,
    jumpPower: 14.8 + (u.jump - 1) * 0.9 + board.bonus.jump * 0.22,
    trickReward: 0.24 + (u.jump - 1) * 0.036,
  };
}
