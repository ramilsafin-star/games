export const STORE_KEY = 'turbo_skate_rush_v1';

export const TRACKS = [
  {
    id: 'alpine',
    name: 'Альпийский серпантин',
    badge: 'ГОРЫ',
    subtitle: 'Сосновые склоны, горный мост и каменный тоннель',
    length: 2100,
    width: 14.5,
    slopeBase: 0.115,
    difficulty: 1.0,
    trafficCount: 16,
    destructibleClusters: 28,
    rampCount: 11,
    boostCount: 12,
    rewardBase: 180,
    parTime: 44,
    theme: {
      skyTop: '#168df2',
      skyMid: '#73d4ff',
      skyHorizon: '#d9f6ff',
      fogColor: '#bfeaff',
      sunColor: '#fff6db',
      hemiSky: '#c7f0ff',
      hemiGround: '#3d7044',
      grassA: '#3eb84d',
      grassB: '#53cf59',
      rockColor: '#6d7a89',
      snowColor: '#f5fbff',
      roadColor: '#303c4d',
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
    badge: 'ЗАКАТ',
    subtitle: 'Красные скалы, арки каньона и трамплины над обрывом',
    length: 2350,
    width: 14.2,
    slopeBase: 0.125,
    difficulty: 1.12,
    trafficCount: 20,
    destructibleClusters: 34,
    rampCount: 13,
    boostCount: 14,
    rewardBase: 240,
    parTime: 47,
    theme: {
      skyTop: '#ff512f',
      skyMid: '#ff9a44',
      skyHorizon: '#ffe49e',
      fogColor: '#ffd08a',
      sunColor: '#ffe0a3',
      hemiSky: '#ffd9a8',
      hemiGround: '#8c4328',
      grassA: '#d96b38',
      grassB: '#e88246',
      rockColor: '#b84a2c',
      snowColor: '#f4a261',
      roadColor: '#383642',
      curbA: '#ffb703',
      curbB: '#fff6e0',
      stripeColor: '#ffe066',
      guardColor: '#c97b4b',
      accent: '#f97316',
      night: false,
    },
  },
  {
    id: 'coast',
    name: 'Пальмовое побережье',
    badge: 'ОКЕАН',
    subtitle: 'Скоростное шоссе вдоль бирюзовой бухты и пляжей',
    length: 2450,
    width: 14.5,
    slopeBase: 0.12,
    difficulty: 1.2,
    trafficCount: 22,
    destructibleClusters: 32,
    rampCount: 14,
    boostCount: 15,
    rewardBase: 280,
    parTime: 48,
    theme: {
      skyTop: '#0284c7',
      skyMid: '#38bdf8',
      skyHorizon: '#ccf5ff',
      fogColor: '#b5f0ff',
      sunColor: '#fff9e6',
      hemiSky: '#ccf3ff',
      hemiGround: '#0e85b3',
      grassA: '#efc26e',
      grassB: '#f7d488',
      rockColor: '#0ea5e9',
      snowColor: '#ffffff',
      roadColor: '#33455c',
      curbA: '#06d6a0',
      curbB: '#ffffff',
      stripeColor: '#fff3b0',
      guardColor: '#fff7e6',
      accent: '#06b6d4',
      night: false,
    },
  },
  {
    id: 'neon',
    name: 'Неоновый спуск',
    badge: 'НОЧЬ',
    subtitle: 'Светящиеся арки мегаполиса, неоновые трассы и гиперскорость',
    length: 2650,
    width: 14.0,
    slopeBase: 0.132,
    difficulty: 1.32,
    trafficCount: 26,
    destructibleClusters: 38,
    rampCount: 15,
    boostCount: 18,
    rewardBase: 350,
    parTime: 50,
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
      roadColor: '#1b1d33',
      curbA: '#ff2e93',
      curbB: '#00f5ff',
      stripeColor: '#00f5ff',
      guardColor: '#38bdf8',
      accent: '#ec4899',
      night: true,
    },
  },
];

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
  { id: 'flame', name: 'Огненный', price: 0, hoodie: '#ff4757', pants: '#1e293b', helmet: '#ffcf33', visor: '#0f172a', accent: '#ffffff' },
  { id: 'ocean', name: 'Аква', price: 200, hoodie: '#0ea5e9', pants: '#0f172a', helmet: '#ffffff', visor: '#06b6d4', accent: '#38f9d7' },
  { id: 'lime', name: 'Драйв', price: 400, hoodie: '#22c55e', pants: '#1e293b', helmet: '#18181b', visor: '#a3e635', accent: '#fde047' },
  { id: 'royal', name: 'Галактика', price: 750, hoodie: '#8b5cf6', pants: '#17153b', helmet: '#ec4899', visor: '#38bdf8', accent: '#f472b6' },
  { id: 'gold', name: 'Чемпион', price: 1300, hoodie: '#f59e0b', pants: '#111827', helmet: '#fef08a', visor: '#ef4444', accent: '#ffffff' },
];

export const UPGRADES = [
  { key: 'speed', name: 'Скорость', icon: '⚡', desc: 'Макс. скорость на спуске', max: 6, baseCost: 110, stepCost: 130 },
  { key: 'nitro', name: 'Нитро', icon: '🔥', desc: 'Сила и запас турбо-ускорения', max: 6, baseCost: 110, stepCost: 130 },
  { key: 'drift', name: 'Дрифт', icon: '🌀', desc: 'Управляемость и заряд в виражах', max: 6, baseCost: 100, stepCost: 120 },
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
  { name: 'Макс Ветер', hoodie: '#3b82f6', helmet: '#f8fafc', board: '#38bdf8', cups: 140 },
  { name: 'Лиза Молния', hoodie: '#ec4899', helmet: '#fde047', board: '#f472b6', cups: 320 },
  { name: 'Тимур Карв', hoodie: '#10b981', helmet: '#1e293b', board: '#34d399', cups: 540 },
  { name: 'Рома Турбо', hoodie: '#f97316', helmet: '#ffffff', board: '#fb923c', cups: 820 },
  { name: 'Кира Неон', hoodie: '#8b5cf6', helmet: '#00f5ff', board: '#c084fc', cups: 1180 },
  { name: 'Артём Пик', hoodie: '#ef4444', helmet: '#111827', board: '#fb7185', cups: 1560 },
  { name: 'Даня Дрифт', hoodie: '#14b8a6', helmet: '#fef08a', board: '#2dd4bf', cups: 1950 },
  { name: 'Влад Шторм', hoodie: '#eab308', helmet: '#0f172a', board: '#facc15', cups: 2450 },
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
    selectedTrack: 'alpine',
    selectedBoard: 'classic',
    selectedOutfit: 'flame',
    ownedBoards: ['classic'],
    ownedOutfits: ['flame'],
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
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    return {
      ...base,
      ...raw,
      upgrades: { ...base.upgrades, ...(raw.upgrades || {}) },
      ownedBoards: Array.isArray(raw.ownedBoards) && raw.ownedBoards.length ? raw.ownedBoards : base.ownedBoards,
      ownedOutfits: Array.isArray(raw.ownedOutfits) && raw.ownedOutfits.length ? raw.ownedOutfits : base.ownedOutfits,
      bestTimes: { ...(raw.bestTimes || {}) },
      medals: { ...(raw.medals || {}) },
    };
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
    maxSpeed: 54 + (u.speed - 1) * 3.8 + board.bonus.speed * 0.9,
    tuckBonus: 12 + (u.speed - 1) * 1.1,
    nitroBoost: 24 + (u.nitro - 1) * 2.8 + board.bonus.nitro * 0.7,
    nitroDrain: Math.max(0.22, 0.36 - (u.nitro - 1) * 0.025),
    steerPower: 22 + (u.drift - 1) * 2.0 + board.bonus.drift * 0.45,
    driftCharge: 0.24 + (u.drift - 1) * 0.035 + board.bonus.drift * 0.008,
    jumpPower: 13.5 + (u.jump - 1) * 0.85 + board.bonus.jump * 0.2,
    trickReward: 0.22 + (u.jump - 1) * 0.035,
  };
}
