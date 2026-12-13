// Pure deterministic rules, track geometry, vehicle definitions, upgrades, and physics helpers
// for «Турбо Спуск» (Skate Rush). Zero DOM/Three.js dependencies so node:test runs directly.

export const SKATER_DIMS = Object.freeze({
  standingHeight: 1.72,
  crouchHeight: 1.42,
  width: 0.64,
  boardLength: 1.18,
  boardWidth: 0.30,
  hitRadius: 0.56,
});

// Realistic real-world scale in meters — every vehicle is significantly larger than the skater!
export const VEHICLE_TYPES = Object.freeze([
  {
    id: 'taxi',
    name: 'Жёлтое такси',
    length: 4.95,
    width: 2.12,
    height: 1.74,
    roofSignHeight: 0.24,
    speedFactor: 1.0,
    colors: [0xffc41a],
    weight: 26,
  },
  {
    id: 'retro',
    name: 'Бирюзовый седан',
    length: 4.88,
    width: 2.08,
    height: 1.66,
    roofSignHeight: 0,
    speedFactor: 0.96,
    colors: [0x2ec4b6, 0x45b7d1, 0x56cfe1, 0xf28482],
    weight: 24,
  },
  {
    id: 'coupe',
    name: 'Спорт-купе',
    length: 4.72,
    width: 2.10,
    height: 1.50,
    roofSignHeight: 0,
    speedFactor: 1.18,
    colors: [0xe63946, 0x2563eb, 0xf97316, 0xfafafa],
    weight: 18,
  },
  {
    id: 'van',
    name: 'Сёрф-вэн',
    length: 5.55,
    width: 2.28,
    height: 2.42,
    roofSignHeight: 0.16,
    speedFactor: 0.86,
    colors: [0x38bdf8, 0x34d399, 0xfb923c, 0xf472b6],
    weight: 14,
  },
  {
    id: 'suv',
    name: 'Внедорожник',
    length: 5.25,
    width: 2.24,
    height: 2.12,
    roofSignHeight: 0.12,
    speedFactor: 0.98,
    colors: [0x1e3a5f, 0xd97706, 0x059669, 0x64748b, 0x991b1b],
    weight: 12,
  },
  {
    id: 'bus',
    name: 'Автобус залива',
    length: 7.80,
    width: 2.52,
    height: 3.15,
    roofSignHeight: 0,
    speedFactor: 0.72,
    colors: [0xe11d48, 0x0284c7, 0xd97706],
    weight: 6,
  },
]);

export const VEHICLE_BY_ID = Object.freeze(
  Object.fromEntries(VEHICLE_TYPES.map((v) => [v.id, v]))
);

export const BOARDS = Object.freeze([
  {
    id: 'classic',
    name: 'Калифорния Классик',
    subtitle: 'Кленовая дека с обложки',
    price: 0,
    speedBonus: 0,
    turboBonus: 0,
    trickBonus: 1.0,
    deckPrimary: '#c6894b',
    deckAccent: '#e63946',
    wheelColor: '#ff7b24',
  },
  {
    id: 'carver',
    name: 'Волна Карвер',
    subtitle: 'Бирюзовый пинтейл для карвинга',
    price: 250,
    speedBonus: 4,
    turboBonus: 0.12,
    trickBonus: 1.15,
    deckPrimary: '#2ec4b6',
    deckAccent: '#ffca3a',
    wheelColor: '#00f5d4',
  },
  {
    id: 'carbon',
    name: 'Турбо Карбон',
    subtitle: 'Сверхлёгкий гоночный карбон',
    price: 650,
    speedBonus: 8,
    turboBonus: 0.25,
    trickBonus: 1.32,
    deckPrimary: '#1f2937',
    deckAccent: '#ff5500',
    wheelColor: '#ff5500',
  },
  {
    id: 'plasma',
    name: 'Неон Плазма',
    subtitle: 'Легендарная доска про-лиги',
    price: 1300,
    speedBonus: 13,
    turboBonus: 0.40,
    trickBonus: 1.55,
    deckPrimary: '#312e81',
    deckAccent: '#38bdf8',
    wheelColor: '#a855f7',
  },
]);

export const UPGRADE_DEFS = Object.freeze({
  speed: {
    id: 'speed',
    name: 'Подшипники ABEC',
    maxLevel: 5,
    baseCost: 120,
    costMult: 1.65,
    perLevelSpeed: 2.8,
  },
  turbo: {
    id: 'turbo',
    name: 'Нитро-буст',
    maxLevel: 5,
    baseCost: 130,
    costMult: 1.65,
    perLevelRecharge: 0.16,
  },
  tricks: {
    id: 'tricks',
    name: 'Трюковой стиль',
    maxLevel: 5,
    baseCost: 110,
    costMult: 1.6,
    perLevelJump: 0.55,
  },
});

export const LEAGUES = Object.freeze([
  { id: 'bronze', name: 'Бронзовая лига', minScore: 0, color: '#d97706' },
  { id: 'silver', name: 'Серебряная лига', minScore: 4000, color: '#94a3b8' },
  { id: 'gold', name: 'Золотая лига', minScore: 12000, color: '#facc15' },
  { id: 'pro', name: 'Про-Лига', minScore: 26000, color: '#38bdf8' },
  { id: 'legend', name: 'Легенда спуска', minScore: 48000, color: '#f43f5e' },
]);

export const TRICK_MOVES = Object.freeze([
  { id: 'kickflip', name: 'Кикфлип', points: 150, nitro: 14, duration: 0.52 },
  { id: 'spin360', name: 'Спин 360°', points: 220, nitro: 18, duration: 0.62 },
  { id: 'indy', name: 'Инди-Грэб', points: 260, nitro: 20, duration: 0.60 },
  { id: 'superman', name: 'Супермен', points: 360, nitro: 26, duration: 0.72 },
]);

export const RIVAL_STYLES = Object.freeze([
  { name: 'Макс', hoodie: 0x38d968, accent: 0x7c3aed, pants: 0x222831, cap: 0x1e1b4b, board: 0x38bdf8, baseSkill: 0.92 },
  { name: 'Лео', hoodie: 0x2563eb, accent: 0xfacc15, pants: 0x1f2937, cap: 0xe63946, board: 0xf97316, baseSkill: 0.98 },
  { name: 'Кай', hoodie: 0xfacc15, accent: 0x111827, pants: 0x334155, cap: 0x111827, board: 0x2ec4b6, baseSkill: 1.04 },
  { name: 'Ника', hoodie: 0xec4899, accent: 0x38bdf8, pants: 0x1e293b, cap: 0xf8fafc, board: 0xf43f5e, baseSkill: 1.09 },
]);

export const EXPLORE_HALF_WIDTH = 96; // ±96m from road centerline — genuine open-world off-road freedom!
export const ROAD_HALF_WIDTH = 9.0;   // 18m wide 4-lane boulevard
export const SIDEWALK_WIDTH = 3.2;    // Raised walkable/rideable sidewalk outside road

export const TRACKS = Object.freeze([
  {
    id: 'bay-hills',
    index: 0,
    name: 'Холмы Залива',
    subtitle: 'Солнечный спуск к океану и жёлтые такси',
    biome: 'bay',
    length: 1500,
    slope: 0.145,
    curveAmp1: 18.0,
    curveFreq1: 0.0042,
    curveAmp2: 9.5,
    curveFreq2: 0.0105,
    curvePhase: 0.35,
    trafficCount: 34,
    rampCount: 15,
    offroadRampCount: 12,
    coinClusterCount: 30,
    turboPadCount: 10,
    houseDensity: 1.0,
    palmDensity: 1.0,
    pineDensity: 0.12,
    skyTop: '#2494e8',
    skyMid: '#72c8f7',
    skyHorizon: '#d9f2ff',
    fogColor: '#bfe7fb',
    fogNear: 150,
    fogFar: 620,
    sunColor: '#fff6de',
    sunIntensity: 2.9,
    sunPos: [140, 170, -240],
    ambientColor: '#a8dcff',
    ambientIntensity: 0.95,
    groundColor: '#6ea84f',
    groundAltColor: '#8ec062',
    dirtColor: '#c9a678',
    asphaltTint: '#48505a',
    waterColor: '#1497be',
    waterShoreColor: '#36c9d6',
    mountainColor: '#5c7c9a',
    mountainSnow: '#f5faff',
    isNight: false,
    accentHex: '#ff7a18',
    parTime: 44,
    rewardCoins: 180,
  },
  {
    id: 'palm-coast',
    index: 1,
    name: 'Побережье Пальм',
    subtitle: 'Золотой пляж, прибой и открытая береговая линия',
    biome: 'beach',
    length: 1650,
    slope: 0.125,
    curveAmp1: 22.0,
    curveFreq1: 0.0038,
    curveAmp2: 11.0,
    curveFreq2: 0.0085,
    curvePhase: 1.15,
    trafficCount: 38,
    rampCount: 17,
    offroadRampCount: 15,
    coinClusterCount: 34,
    turboPadCount: 12,
    houseDensity: 0.55,
    palmDensity: 1.45,
    pineDensity: 0.0,
    skyTop: '#1687e0',
    skyMid: '#5ec5f8',
    skyHorizon: '#fff1cc',
    fogColor: '#d3eefc',
    fogNear: 160,
    fogFar: 640,
    sunColor: '#fff0c2',
    sunIntensity: 3.1,
    sunPos: [180, 140, -200],
    ambientColor: '#bfe8ff',
    ambientIntensity: 1.0,
    groundColor: '#ebd09a',
    groundAltColor: '#d8b778',
    dirtColor: '#c99b5b',
    asphaltTint: '#4f555e',
    waterColor: '#0e8fb8',
    waterShoreColor: '#43dfd8',
    mountainColor: '#6f8ea6',
    mountainSnow: '#eef6ff',
    isNight: false,
    accentHex: '#06b6d4',
    parTime: 49,
    rewardCoins: 240,
  },
  {
    id: 'sunset-canyon',
    index: 2,
    name: 'Закатный Серпантин',
    subtitle: 'Красные каньоны, грунтовки и лучи заката',
    biome: 'sunset',
    length: 1800,
    slope: 0.16,
    curveAmp1: 28.0,
    curveFreq1: 0.0046,
    curveAmp2: 13.5,
    curveFreq2: 0.0112,
    curvePhase: 2.05,
    trafficCount: 42,
    rampCount: 18,
    offroadRampCount: 16,
    coinClusterCount: 38,
    turboPadCount: 13,
    houseDensity: 0.32,
    palmDensity: 0.55,
    pineDensity: 0.45,
    skyTop: '#4a307a',
    skyMid: '#e66c55',
    skyHorizon: '#ffcb77',
    fogColor: '#f6a777',
    fogNear: 140,
    fogFar: 580,
    sunColor: '#ffbe78',
    sunIntensity: 3.0,
    sunPos: [-110, 82, -260],
    ambientColor: '#ffad85',
    ambientIntensity: 0.92,
    groundColor: '#b96945',
    groundAltColor: '#9c5234',
    dirtColor: '#d4905c',
    asphaltTint: '#3e3d46',
    waterColor: '#4c5e8a',
    waterShoreColor: '#e89674',
    mountainColor: '#8d4843',
    mountainSnow: '#ffd9b3',
    isNight: false,
    accentHex: '#f97316',
    parTime: 53,
    rewardCoins: 310,
  },
  {
    id: 'neon-downtown',
    index: 3,
    name: 'Неоновый Даунтаун',
    subtitle: 'Ночной мегаполис, огни фар и трамплины над проспектом',
    biome: 'neon',
    length: 1750,
    slope: 0.14,
    curveAmp1: 20.0,
    curveFreq1: 0.0044,
    curveAmp2: 12.0,
    curveFreq2: 0.010,
    curvePhase: 0.8,
    trafficCount: 44,
    rampCount: 18,
    offroadRampCount: 14,
    coinClusterCount: 36,
    turboPadCount: 14,
    houseDensity: 1.25,
    palmDensity: 0.65,
    pineDensity: 0.0,
    skyTop: '#0b1026',
    skyMid: '#1b2654',
    skyHorizon: '#4c2c7a',
    fogColor: '#1f234d',
    fogNear: 125,
    fogFar: 520,
    sunColor: '#8cbcff',
    sunIntensity: 1.55,
    sunPos: [90, 150, -240],
    ambientColor: '#5c6bc0',
    ambientIntensity: 0.95,
    groundColor: '#263147',
    groundAltColor: '#1e273a',
    dirtColor: '#374151',
    asphaltTint: '#252a34',
    waterColor: '#0e284d',
    waterShoreColor: '#22d3ee',
    mountainColor: '#242952',
    mountainSnow: '#6366f1',
    isNight: true,
    accentHex: '#a855f7',
    parTime: 52,
    rewardCoins: 380,
  },
  {
    id: 'alpine-pass',
    index: 4,
    name: 'Альпийский Перевал',
    subtitle: 'Крутой горный спуск, хвойные склоны и мега-прыжки',
    biome: 'alpine',
    length: 2000,
    slope: 0.185,
    curveAmp1: 31.0,
    curveFreq1: 0.0048,
    curveAmp2: 15.0,
    curveFreq2: 0.0118,
    curvePhase: 2.9,
    trafficCount: 48,
    rampCount: 22,
    offroadRampCount: 18,
    coinClusterCount: 42,
    turboPadCount: 16,
    houseDensity: 0.45,
    palmDensity: 0.0,
    pineDensity: 1.55,
    skyTop: '#1565c0',
    skyMid: '#5bb4f8',
    skyHorizon: '#e8f6ff',
    fogColor: '#cfeafa',
    fogNear: 155,
    fogFar: 640,
    sunColor: '#fff9eb',
    sunIntensity: 3.05,
    sunPos: [130, 185, -220],
    ambientColor: '#b8e0ff',
    ambientIntensity: 1.0,
    groundColor: '#4e8c4a',
    groundAltColor: '#6ea859',
    dirtColor: '#a89278',
    asphaltTint: '#434b56',
    waterColor: '#157aa8',
    waterShoreColor: '#56c4dc',
    mountainColor: '#5e7694',
    mountainSnow: '#ffffff',
    isNight: false,
    accentHex: '#38bdf8',
    parTime: 56,
    rewardCoins: 460,
  },
  {
    id: 'sakura', index: 5, biome: 'sakura',
    name: 'Аллея сакуры', subtitle: 'Сады, пагоды и плавные виражи под цветущей сакурой',
    length: 2160, slope: 0.116, curveAmp1: 27, curveFreq1: 0.0037,
    curveAmp2: 10, curveFreq2: 0.0098, curvePhase: 1.8,
    trafficCount: 29, rampCount: 11, offroadRampCount: 14, coinClusterCount: 38,
    turboPadCount: 15, rivalSpeed: 32, parTime: 65, rewardCoins: 280,
    houseDensity: 0, palmDensity: 0, pineDensity: 0,
    skyTop: '#397dd1', skyMid: '#9edcff', skyHorizon: '#ffe6d8',
    fogColor: '#fbd4d8', fogNear: 110, fogFar: 490,
    sunColor: '#fff2db', sunIntensity: 2.85, sunPos: [-88, 125, -235],
    ambientColor: '#e8eeff', ambientIntensity: 1.05,
    groundColor: '#86bc69', groundAltColor: '#a4cd75', dirtColor: '#e5b492',
    asphaltTint: '#525768', waterColor: '#5faabc', waterShoreColor: '#94eadf',
    mountainColor: '#805c85', mountainSnow: '#fff6f5',
    isNight: false, accentHex: '#fe84ac', bridges: [426, 1430],
  },
  {
    id: 'aurora', index: 6, biome: 'aurora',
    name: 'Полярное сияние', subtitle: 'Снежное ущелье и светящиеся арки под северным небом',
    length: 2840, slope: 0.175, curveAmp1: 36, curveFreq1: 0.0051,
    curveAmp2: 14, curveFreq2: 0.012, curvePhase: 3.65,
    trafficCount: 50, rampCount: 18, offroadRampCount: 20, coinClusterCount: 51,
    turboPadCount: 19, rivalSpeed: 37, parTime: 81, rewardCoins: 510,
    houseDensity: 0, palmDensity: 0, pineDensity: 0,
    skyTop: '#080f36', skyMid: '#174469', skyHorizon: '#78d4ed',
    fogColor: '#679fc9', fogNear: 108, fogFar: 480,
    sunColor: '#bfedff', sunIntensity: 1.7, sunPos: [100, 110, -265],
    ambientColor: '#96caff', ambientIntensity: 1.24,
    groundColor: '#d9f3ff', groundAltColor: '#9dc5df', dirtColor: '#92b8d7',
    asphaltTint: '#223f59', waterColor: '#225a87', waterShoreColor: '#7ce6e5',
    mountainColor: '#16385b', mountainSnow: '#cef6ff',
    isNight: true, accentHex: '#56ffd6', bridges: [1320],
  },
  {
    id: 'cape', index: 7, biome: 'cape',
    name: 'Мыс семи ветров', subtitle: 'Длинный спуск мимо семи маяков и трёх подвесных мостов',
    length: 3050, slope: 0.137, curveAmp1: 44, curveFreq1: 0.0048,
    curveAmp2: 16, curveFreq2: 0.0114, curvePhase: 0.68,
    trafficCount: 58, rampCount: 17, offroadRampCount: 24, coinClusterCount: 57,
    turboPadCount: 22, rivalSpeed: 39, parTime: 86, rewardCoins: 600,
    houseDensity: 0, palmDensity: 0.29, pineDensity: 0,
    skyTop: '#4851a8', skyMid: '#ffac81', skyHorizon: '#ffe8a4',
    fogColor: '#ffdaaf', fogNear: 140, fogFar: 520,
    sunColor: '#ffdbac', sunIntensity: 3.15, sunPos: [52, 50, -269],
    ambientColor: '#ffdecd', ambientIntensity: 1.05,
    groundColor: '#afaa69', groundAltColor: '#87aa5c', dirtColor: '#e5bb83',
    asphaltTint: '#534757', waterColor: '#16839e', waterShoreColor: '#81e5d6',
    mountainColor: '#926076', mountainSnow: '#ffe1a4',
    isNight: false, accentHex: '#ff934a', bridges: [332, 1250, 2360],
  },
]);

export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTrack(index) {
  const safe = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
  return TRACKS[safe];
}

// Smooth S-curving road centerline X(z) where z increases as you ride downhill (z=0 at start)
// NOTE: World coordinates use +Z going forward downhill in rules, mapped cleanly to Three.js -Z or +Z.
// Here we use s (distance downhill, >= 0) as the longitudinal axis; in 3D, worldZ = -s so camera looks down -Z.
export function roadCenterX(s, trackIdx = 0) {
  const t = getTrack(trackIdx);
  // Gentle straight-ish opening for first 35m so start and title screen frame cleanly like the cover
  const blend = Math.min(1, Math.max(0, (s - 10) / 65));
  const c1 = Math.sin(s * t.curveFreq1 + t.curvePhase) - Math.sin(t.curvePhase);
  const c2 = Math.sin(s * t.curveFreq2 + t.curvePhase * 1.7) - Math.sin(t.curvePhase * 1.7);
  return (c1 * t.curveAmp1 + c2 * t.curveAmp2) * (0.25 + 0.75 * blend);
}

export function roadTangentX(s, trackIdx = 0) {
  const eps = 0.5;
  return (roadCenterX(s + eps, trackIdx) - roadCenterX(s - eps, trackIdx)) / (2 * eps);
}

// Road elevation Y(s) descends smoothly downhill with subtle undulating rollers like San Francisco hills
export function roadElevationY(s, trackIdx = 0) {
  const t = getTrack(trackIdx);
  const baseDrop = -s * t.slope;
  const roller = Math.sin(s * 0.015 + t.curvePhase) * 2.2 + Math.cos(s * 0.0065) * 3.4;
  return baseDrop + roller;
}

// Off-road shortcut centerline offset (returns null if no active shortcut at s, or lateral offset in meters)
export function getShortcutOffsetAt(s, trackIdx = 0) {
  const period = 240;
  const local = ((s % period) + period) % period;
  if (local < 55 || local > 195) return null;
  const idx = Math.floor(s / period);
  const side = (idx + trackIdx) % 2 === 0 ? 1 : -1;
  // Smooth arch branching out to ±29m and rejoining the road
  const u = (local - 55) / 140; // 0..1
  const arch = Math.sin(u * Math.PI);
  return side * (ROAD_HALF_WIDTH + SIDEWALK_WIDTH + 18 * arch);
}

// Continuous ground height at ANY world (x, s) — extends seamlessly ±120m off the road!
export function groundHeightAt(x, s, trackIdx = 0) {
  const t = getTrack(trackIdx);
  const cx = roadCenterX(s, trackIdx);
  const roadY = roadElevationY(s, trackIdx);
  const dx = x - cx;
  const absDx = Math.abs(dx);

  if (absDx <= ROAD_HALF_WIDTH) {
    // Slight crown in center of asphalt road
    return roadY + (1 - (absDx / ROAD_HALF_WIDTH) ** 2) * 0.08;
  }

  // Smooth ramp up onto sidewalk curb (0.18m high, easy to carve across or jump)
  if (absDx <= ROAD_HALF_WIDTH + 0.45) {
    const f = (absDx - ROAD_HALF_WIDTH) / 0.45;
    return roadY + f * 0.18;
  }

  if (absDx <= ROAD_HALF_WIDTH + SIDEWALK_WIDTH) {
    return roadY + 0.18;
  }

  // Beyond sidewalk: open explorable coastal hillsides, beach flats, and shortcut trails!
  const off = absDx - (ROAD_HALF_WIDTH + SIDEWALK_WIDTH);
  const side = dx >= 0 ? 1 : -1;

  // Gentle rolling hillside contour so you can ride freely everywhere without hitting cliffs
  let hillY = 0.18;
  if ((t.biome === 'beach' || t.biome === 'cape') && side > 0) {
    // Right side slopes gently down to flat golden sandy beach & shoreline!
    hillY = 0.18 - Math.min(3.2, off * 0.075) + Math.sin(s * 0.04 + off * 0.08) * 0.25;
  } else if (t.biome === 'neon') {
    // Urban plazas & terraced parks
    hillY = 0.18 + Math.min(2.6, off * 0.04) + Math.sin(s * 0.03 + off * 0.06) * 0.22;
  } else if (['sunset', 'alpine', 'aurora', 'sakura'].includes(t.biome)) {
    // Sweeping canyon/alpine slopes with natural rideable berms
    const bank = Math.min(11.0, Math.pow(off, 1.12) * 0.12);
    const undulation = Math.sin(s * 0.028 + side * 1.1) * 0.9 + Math.cos(off * 0.09 + s * 0.019) * 0.55;
    hillY = 0.18 + bank + undulation * Math.min(1, off / 12);
  } else {
    // San Francisco Bay Hills: left rises gently into pastel hillside terraces,
    // right rolls into scenic coastal overlooks sloping toward the turquoise bay!
    if (side < 0) {
      hillY = 0.18 + Math.min(9.0, off * 0.115) + Math.sin(s * 0.032 + off * 0.07) * 0.45;
    } else {
      hillY = 0.18 + Math.sin(off * 0.06) * 0.85 - Math.min(3.4, Math.max(0, off - 18) * 0.065) + Math.cos(s * 0.025) * 0.35;
    }
  }

  // Flatten slightly along dirt shortcut trails so off-road trails feel fast and carved-in
  const scOffset = getShortcutOffsetAt(s, trackIdx);
  if (scOffset !== null) {
    const distToShortcut = Math.abs(dx - scOffset);
    if (distToShortcut < 5.5) {
      const blend = 1 - distToShortcut / 5.5;
      const shortcutY = 0.25 + Math.sin(s * 0.02) * 0.2;
      hillY = hillY * (1 - blend * 0.72) + shortcutY * (blend * 0.72);
    }
  }

  return roadY + hillY;
}

export function surfaceTypeAt(x, s, trackIdx = 0) {
  const cx = roadCenterX(s, trackIdx);
  const dx = x - cx;
  const absDx = Math.abs(dx);
  if (absDx <= ROAD_HALF_WIDTH) return 'asphalt';
  if (absDx <= ROAD_HALF_WIDTH + SIDEWALK_WIDTH) return 'sidewalk';
  const sc = getShortcutOffsetAt(s, trackIdx);
  if (sc !== null && Math.abs(dx - sc) <= 4.2) return 'shortcut';
  return 'offroad';
}

// Guardrail gap check — returns true if there is a physical low rail segment at (s, side)
// Leaves generous open gaps so players can steer smoothly off-road without even jumping!
export function hasGuardrailAt(s, side, trackIdx = 0) {
  if (s < 44) return false; // Wide open start & scenic turnout so players can carve right off-road!
  const sc = getShortcutOffsetAt(s, trackIdx);
  if (sc !== null && Math.sign(sc) === side) return false; // Open entrance to off-road shortcut
  const block = Math.floor((s + (side > 0 ? 17 : 0) + trackIdx * 11) / 24);
  // Roughly 50% guardrail, 50% open driveway/scenic turnouts
  return (block % 4) < 2;
}

// 4-lane centers relative to road center X:
// Left two lanes (-6.2, -2.1) can be oncoming or slow traffic; right two lanes (+2.1, +6.2) same-direction
export const LANE_OFFSETS = Object.freeze([-6.2, -2.2, 2.2, 6.2]);

export function pickVehicleType(rng, trackIdx = 0) {
  const totalWeight = VEHICLE_TYPES.reduce((acc, v) => acc + v.weight, 0);
  let r = rng() * totalWeight;
  for (const v of VEHICLE_TYPES) {
    r -= v.weight;
    if (r <= 0) return v;
  }
  return VEHICLE_TYPES[trackIdx % VEHICLE_TYPES.length];
}

// Deterministic stage entity layout generator (traffic, ramps, off-road ramps, coins, turbo pads, houses, trees)
export function generateTrackLayout(trackIdx = 0) {
  const t = getTrack(trackIdx);
  const rng = createRng((trackIdx + 1) * 91763 + 1337);

  // 1. On-road Mega Launch Ramps (orange-yellow striped cover ramps!) with soaring golden coin arcs
  const ramps = [];
  const coins = [];

  // Place a signature cover-art hero ramp right at s = 68m so title screen & start immediately showcase it!
  const heroRampS = 68;
  const heroRampOffset = -0.2;
  ramps.push({
    id: 'ramp-hero',
    s: heroRampS,
    offset: heroRampOffset,
    width: 4.8,
    length: 11.5,
    height: 2.85,
    isOffroad: false,
  });
  for (let c = 0; c < 6; c++) {
    const frac = c / 5;
    const cs = heroRampS + 4.5 + frac * 17;
    const arcY = 2.6 + Math.sin(frac * Math.PI) * 3.8;
    coins.push({
      id: `coin-hero-${c}`,
      s: cs,
      offset: heroRampOffset + (frac - 0.5) * 0.4,
      extraY: arcY,
      value: 5,
      collected: false,
    });
  }

  for (let i = 0; i < t.rampCount; i++) {
    const frac = (i + 1) / (t.rampCount + 1);
    const s = 120 + frac * (t.length - 190) + (rng() - 0.5) * 24;
    const lanePick = LANE_OFFSETS[Math.floor(rng() * LANE_OFFSETS.length)];
    const offset = lanePick * 0.82;
    const height = 2.4 + rng() * 0.9;
    const length = 10.5 + rng() * 2.5;
    ramps.push({
      id: `ramp-${i}`,
      s,
      offset,
      width: 4.4,
      length,
      height,
      isOffroad: false,
    });

    // Golden coin arc soaring above every ramp
    const arcCount = 5 + Math.floor(rng() * 3);
    for (let c = 0; c < arcCount; c++) {
      const f = c / (arcCount - 1);
      coins.push({
        id: `coin-r-${i}-${c}`,
        s: s + length * 0.4 + f * 18,
        offset,
        extraY: height + 0.5 + Math.sin(f * Math.PI) * 3.6,
        value: 5,
        collected: false,
      });
    }
  }

  // 2. Off-Road Secret Mega Ramps & Bonus Coin Stashes (rewarding riding outside the track!)
  for (let i = 0; i < t.offroadRampCount; i++) {
    const frac = (i + 0.5) / t.offroadRampCount;
    const s = 95 + frac * (t.length - 160);
    const side = i % 2 === 0 ? 1 : -1;
    const sc = getShortcutOffsetAt(s, trackIdx);
    const offset = sc !== null ? sc : side * (22 + rng() * 42);
    const height = 2.9 + rng() * 1.1;
    ramps.push({
      id: `offramp-${i}`,
      s,
      offset,
      width: 5.2,
      length: 12.0,
      height,
      isOffroad: true,
    });
    // High-value off-road golden coin arc (+10 coins each!)
    for (let c = 0; c < 6; c++) {
      const f = c / 5;
      coins.push({
        id: `coin-off-${i}-${c}`,
        s: s + 5 + f * 19,
        offset,
        extraY: height + 0.6 + Math.sin(f * Math.PI) * 4.2,
        value: 10,
        collected: false,
      });
    }
  }

  // 3. Road & Off-Road Coin Lines
  for (let i = 0; i < t.coinClusterCount; i++) {
    const sStart = 45 + (i / t.coinClusterCount) * (t.length - 110);
    const isOffroadCluster = i % 3 === 2;
    const offset = isOffroadCluster
      ? (i % 2 === 0 ? 1 : -1) * (18 + rng() * 44)
      : LANE_OFFSETS[Math.floor(rng() * LANE_OFFSETS.length)];
    const count = 5;
    for (let c = 0; c < count; c++) {
      coins.push({
        id: `coin-line-${i}-${c}`,
        s: sStart + c * 4.6,
        offset: offset + Math.sin(c * 0.6) * 0.9,
        extraY: 1.05,
        value: isOffroadCluster ? 10 : 5,
        collected: false,
      });
    }
  }

  // 4. Turbo Boost Pads (both on-road and on off-road shortcuts)
  const turboPads = [];
  for (let i = 0; i < t.turboPadCount; i++) {
    const s = 110 + ((i + 0.4) / t.turboPadCount) * (t.length - 180);
    const isOff = i % 3 === 1;
    const sc = getShortcutOffsetAt(s, trackIdx);
    const offset = isOff
      ? (sc !== null ? sc : (i % 2 === 0 ? 1 : -1) * (19 + rng() * 18))
      : LANE_OFFSETS[Math.floor(rng() * LANE_OFFSETS.length)];
    turboPads.push({
      id: `turbo-${i}`,
      s,
      offset,
      width: 3.4,
      length: 7.5,
      isOffroad: isOff,
    });
  }

  // 5. Realistic Diverse Traffic Vehicles (Guaranteed cover-art hero Yellow Taxi + Teal Retro Sedan in opening view!)
  const vehicles = [];
  // Signature cover-art vehicles visible near start:
  vehicles.push({
    id: 'veh-hero-taxi',
    typeId: 'taxi',
    color: VEHICLE_BY_ID.taxi.colors[0],
    laneIdx: 3, // right outer lane (+6.2)
    offset: 5.8,
    s: 36,
    direction: 1, // moving downhill same direction so player overtakes it dramatically
    speed: 14.5,
    nearMissed: false,
  });
  vehicles.push({
    id: 'veh-hero-retro',
    typeId: 'retro',
    color: VEHICLE_BY_ID.retro.colors[0], // iconic teal/mint sedan
    laneIdx: 0, // left lane (-6.2)
    offset: -5.6,
    s: 54,
    direction: 1,
    speed: 13.5,
    nearMissed: false,
  });
  vehicles.push({
    id: 'veh-hero-van',
    typeId: 'van',
    color: VEHICLE_BY_ID.van.colors[0],
    laneIdx: 2,
    offset: 2.3,
    s: 84,
    direction: 1,
    speed: 12.5,
    nearMissed: false,
  });
  vehicles.push({
    id: 'veh-hero-coupe',
    typeId: 'coupe',
    color: VEHICLE_BY_ID.coupe.colors[0],
    laneIdx: 3,
    offset: 6.0,
    s: 106,
    direction: 1,
    speed: 15.0,
    nearMissed: false,
  });

  for (let i = 0; i < t.trafficCount; i++) {
    const vType = pickVehicleType(rng, trackIdx);
    const laneIdx = Math.floor(rng() * 4);
    const s = 115 + (i / t.trafficCount) * (t.length - 150) + (rng() - 0.5) * 18;
    // Right lanes move downhill (+1), far left lane occasionally oncoming (-1) for thrilling dodging!
    const direction = laneIdx === 0 && rng() < 0.35 ? -1 : 1;
    const baseSpeed = direction > 0 ? 11 + rng() * 10 : 9 + rng() * 6;
    const color = vType.colors[Math.floor(rng() * vType.colors.length)];
    vehicles.push({
      id: `veh-${i}`,
      typeId: vType.id,
      color,
      laneIdx,
      offset: LANE_OFFSETS[laneIdx],
      s,
      direction,
      speed: baseSpeed * vType.speedFactor,
      nearMissed: false,
    });
  }

  // 6. Rival Longboarders (3–4 colorful skaters racing alongside the player!)
  const rivals = RIVAL_STYLES.map((style, idx) => ({
    id: `rival-${idx}`,
    ...style,
    s: 12 + idx * 9,
    offset: idx % 2 === 0 ? -2.4 + idx * 0.4 : 2.1 - idx * 0.25,
    speed: 25 + idx * 1.6,
    y: 0,
    vy: 0,
    laneTarget: LANE_OFFSETS[(idx + 1) % 4],
    aiTimer: 0.6 + idx * 0.5,
  }));

  return {
    track: t,
    ramps,
    coins,
    turboPads,
    vehicles,
    rivals,
  };
}

// Compute effective board + upgrade stats
export function getBoardStats(profile) {
  const board = BOARDS.find((b) => b.id === profile.equippedBoard) || BOARDS[0];
  const speedLv = Math.max(1, Math.min(UPGRADE_DEFS.speed.maxLevel, profile.upgrades.speed || 1));
  const turboLv = Math.max(1, Math.min(UPGRADE_DEFS.turbo.maxLevel, profile.upgrades.turbo || 1));
  const tricksLv = Math.max(1, Math.min(UPGRADE_DEFS.tricks.maxLevel, profile.upgrades.tricks || 1));

  return {
    board,
    maxSpeed: 39 + board.speedBonus + (speedLv - 1) * UPGRADE_DEFS.speed.perLevelSpeed, // m/s (~140-200 km/h arcade feel)
    turboSpeedBonus: 16 + board.turboBonus * 14,
    nitroRechargeRate: 1 + board.turboBonus + (turboLv - 1) * UPGRADE_DEFS.turbo.perLevelRecharge,
    jumpImpulse: 10.8 + (tricksLv - 1) * UPGRADE_DEFS.tricks.perLevelJump,
    trickMultiplier: board.trickBonus * (1 + (tricksLv - 1) * 0.14),
  };
}

export function getUpgradeCost(upgradeId, currentLevel) {
  const def = UPGRADE_DEFS[upgradeId];
  if (!def || currentLevel >= def.maxLevel) return null;
  return Math.round(def.baseCost * Math.pow(def.costMult, currentLevel - 1));
}

export function getLeagueForScore(totalScore) {
  let current = LEAGUES[0];
  for (const league of LEAGUES) {
    if (totalScore >= league.minScore) current = league;
  }
  return current;
}

export function computeTrickReward(trickId, comboCount, trickMultiplier = 1) {
  const move = TRICK_MOVES.find((m) => m.id === trickId) || TRICK_MOVES[0];
  const comboFactor = 1 + Math.min(4, Math.max(0, comboCount - 1)) * 0.35;
  return {
    name: move.name,
    points: Math.round(move.points * comboFactor * trickMultiplier),
    coins: Math.max(5, Math.round((move.points / 35) * comboFactor)),
    nitro: move.nitro,
  };
}

// AABB collision + near-miss check between skater (at world s, lateral offset, elevation above ground) and vehicle
export function checkVehicleInteraction(skater, vehicle) {
  const spec = VEHICLE_BY_ID[vehicle.typeId] || VEHICLE_TYPES[0];
  const ds = Math.abs(skater.s - vehicle.s);
  const dx = Math.abs(skater.offset - vehicle.offset);
  const halfLen = spec.length * 0.5 + SKATER_DIMS.boardLength * 0.42;
  const halfWid = spec.width * 0.5 + SKATER_DIMS.hitRadius * 0.72;
  const roofHeight = spec.height + (spec.roofSignHeight || 0);

  // If skater jumped cleanly OVER the vehicle roof, award roof-clear bonus!
  if (ds < halfLen && dx < halfWid) {
    if (skater.heightAboveGround >= roofHeight - 0.18) {
      return { hit: false, roofJump: true, nearMiss: false };
    }
    return { hit: true, roofJump: false, nearMiss: false };
  }

  // Near-miss window: close lateral pass alongside a car at speed
  if (ds < halfLen + 0.9 && dx < halfWid + 1.65 && skater.speed > 18) {
    return { hit: false, roofJump: false, nearMiss: true };
  }

  return { hit: false, roofJump: false, nearMiss: false };
}

export function computeRaceStars(place, finishTime, parTime) {
  if (place === 1 && finishTime <= parTime * 1.15) return 3;
  if (place <= 2) return 2;
  return 1;
}

export function createDefaultProfile() {
  return {
    coins: 160,
    totalScore: 0,
    equippedBoard: 'classic',
    ownedBoards: ['classic'],
    upgrades: { speed: 1, turbo: 1, tricks: 1 },
    trackStars: {},
    bestTimes: {},
    bestScores: {},
  };
}
