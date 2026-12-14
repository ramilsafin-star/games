// Pure deterministic game rules, track geometry math, and 5-stage alpine definitions for «Снежный ком».
import { layCourseSections } from "./course-setpieces.js?v=course-variety-1";

export const TRACK_HALF_WIDTH = 11.2;
export const PLAYER_START_MASS = 12;
export const MIN_MASS = 5;
export const MAX_MASS = 999;

export const STAGES = [
  {
    id: 0,
    name: 'Солнечный склон',
    subtitle: 'Альпийский спуск · Король Снеговик',
    length: 1680,
    baseSpeed: 30,
    maxSpeed: 46,
    avalancheBaseSpeed: 26.8,
    curveAmp1: 5.5,
    curveAmp2: 2.8,
    bossType: 'snowman-king',
    bossHp: 170,
    bossName: 'КОРОЛЬ СНЕГОВИК',
    targetStars: [190, 310, 460],
    seed: 101,
    theme: {
      skyTop: '#1674eb',
      skyMid: '#48aaff',
      skyHorizon: '#bee8ff',
      fogColor: 0x9cd8ff,
      bgColor: 0x52b0ff,
      sunColor: 0xfff4d8,
      hemiSky: 0x90d2ff,
      hemiGround: 0x4573b4,
      rimColor: 0x74d8ff,
      foliageRgb: [0.08, 0.28, 0.21],
      sunPosOffset: [115, 78, -190],
    },
  },
  {
    id: 1,
    name: 'Ледяной каньон',
    subtitle: 'Кристальные виражи · Ледяной Голем',
    length: 1960,
    baseSpeed: 32,
    maxSpeed: 49,
    avalancheBaseSpeed: 29.0,
    curveAmp1: 7.4,
    curveAmp2: 3.4,
    bossType: 'ice-golem',
    bossHp: 260,
    bossName: 'ЛЕДЯНОЙ ГОЛЕМ',
    targetStars: [280, 430, 620],
    seed: 202,
    theme: {
      skyTop: '#0b5c8c',
      skyMid: '#2498c8',
      skyHorizon: '#aef3ff',
      fogColor: 0x8be4f5,
      bgColor: 0x35a7d6,
      sunColor: 0xe6fbff,
      hemiSky: 0x84e8ff,
      hemiGround: 0x2f608f,
      rimColor: 0x48f5ff,
      foliageRgb: [0.06, 0.26, 0.28],
      sunPosOffset: [95, 86, -190],
    },
  },
  {
    id: 2,
    name: 'Закатный перевал',
    subtitle: 'Золотой хребет · Снежный Йети',
    length: 2280,
    baseSpeed: 34,
    maxSpeed: 52,
    avalancheBaseSpeed: 31.2,
    curveAmp1: 8.6,
    curveAmp2: 4.0,
    bossType: 'yeti-titan',
    bossHp: 350,
    bossName: 'СНЕЖНЫЙ ЙЕТИ',
    targetStars: [380, 560, 760],
    seed: 303,
    theme: {
      skyTop: '#4c3282',
      skyMid: '#c45b78',
      skyHorizon: '#ffd29e',
      fogColor: 0xf4bfa0,
      bgColor: 0xd47682,
      sunColor: 0xffd28a,
      hemiSky: 0xffc09c,
      hemiGround: 0x544a85,
      rimColor: 0xffaa64,
      foliageRgb: [0.11, 0.23, 0.24],
      sunPosOffset: [108, 62, -190],
    },
  },
  {
    id: 3,
    name: 'Северное сияние',
    subtitle: 'Полярная трасса · Хрустальный Дракон',
    length: 2600,
    baseSpeed: 36,
    maxSpeed: 55,
    avalancheBaseSpeed: 33.4,
    curveAmp1: 9.4,
    curveAmp2: 4.4,
    bossType: 'frost-dragon',
    bossHp: 450,
    bossName: 'ХРУСТАЛЬНЫЙ ДРАКОН',
    targetStars: [480, 680, 860],
    seed: 404,
    theme: {
      skyTop: '#0d1b4c',
      skyMid: '#185c78',
      skyHorizon: '#7ef2d4',
      fogColor: 0x62c4c8,
      bgColor: 0x1a4f70,
      sunColor: 0xc2ffef,
      hemiSky: 0x70f5d8,
      hemiGround: 0x263f78,
      rimColor: 0x42ffb8,
      foliageRgb: [0.05, 0.25, 0.24],
      sunPosOffset: [90, 82, -190],
    },
  },
  {
    id: 4,
    name: 'Цитадель Мороза',
    subtitle: 'Королевский пик · Император Мороза',
    length: 3000,
    baseSpeed: 38,
    maxSpeed: 58,
    avalancheBaseSpeed: 35.6,
    curveAmp1: 10.2,
    curveAmp2: 4.8,
    bossType: 'frost-emperor',
    bossHp: 580,
    bossName: 'ИМПЕРАТОР МОРОЗА',
    targetStars: [620, 800, 950],
    seed: 505,
    theme: {
      skyTop: '#16286e',
      skyMid: '#3768cc',
      skyHorizon: '#c0d6ff',
      fogColor: 0x8fb2f0,
      bgColor: 0x3b68c4,
      sunColor: 0xfff0c8,
      hemiSky: 0x9ec0ff,
      hemiGround: 0x364482,
      rimColor: 0x98b4ff,
      foliageRgb: [0.09, 0.22, 0.3],
      sunPosOffset: [110, 74, -190],
    },
  },
];

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic PRNG (mulberry32) so each stage is repeatable and fair.
 */
export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Horizontal center of the ski track at world coordinate z (player moves toward -z).
 * Straight near start (z >= -28) and straightens into the boss arena at the end.
 */
export function trackCenterX(z, stageIndex = 0) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  const dist = Math.max(0, -z);
  const startFade = smoothstep(18, 75, dist);
  const endFade = 1 - smoothstep(stage.length - 125, stage.length - 50, dist);
  const envelope = startFade * endFade;
  return (
    envelope *
    (Math.sin(dist * 0.0095) * stage.curveAmp1 +
      Math.sin(dist * 0.0044 + stageIndex * 1.4) * stage.curveAmp2)
  );
}

/**
 * Approximate track tangent dX/dZ for aligning gates, fortresses, and camera banking.
 */
export function trackSlopeX(z, stageIndex = 0) {
  const eps = 0.5;
  return (trackCenterX(z - eps, stageIndex) - trackCenterX(z + eps, stageIndex)) / (2 * eps);
}

/**
 * Base alpine slope elevation along the centerline at coordinate z.
 * Descends cleanly as z becomes more negative, with gentle ski-run rollers.
 */
export function slopeY(z, stageIndex = 0) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  const dist = Math.max(0, -z);
  const baseDrop = -dist * 0.11;
  const rollerEnv =
    smoothstep(24, 80, dist) * (1 - smoothstep(stage.length - 105, stage.length - 40, dist));
  const roller = Math.sin(dist * 0.028) * 0.52 * rollerEnv;
  // Level out smoothly inside the boss citadel plateau
  const arenaFlat = smoothstep(stage.length - 50, stage.length + 12, dist);
  const endDrop = -(stage.length - 24) * 0.11;
  return baseDrop * (1 - arenaFlat) + endDrop * arenaFlat + roller;
}

// A second line opens on alternating sides. The same envelope drives the
// terrain, foliage, pickups and steering bounds, including the gradual rejoin.
const SIDE_RUN_STRIDE = 230;
const SIDE_RUN_START = 208;
const SIDE_RUN_LENGTH = 134;

export function sideRunAt(z, stageIndex) {
  const dist = -z;
  const i = Math.floor((dist - SIDE_RUN_START) / SIDE_RUN_STRIDE);
  const start = SIDE_RUN_START + i * SIDE_RUN_STRIDE;
  const end = start + SIDE_RUN_LENGTH;
  if (i < 0 || dist > end || end > STAGES[stageIndex].length - 145) return null;
  const amount = smoothstep(start, start + 35, dist) * (1 - smoothstep(end - 38, end, dist));
  return { index: i, side: (i + stageIndex) % 2 ? 1 : -1, start, end, extra: 8 * amount };
}

export function snowTrackWidth(z, stageIndex, side) {
  const route = sideRunAt(z, stageIndex);
  return TRACK_HALF_WIDTH + (route?.side === side ? route.extra : 0);
}

export function laneBounds(z, stageIndex, radius) {
  const gap = Math.min(2, radius * 0.6);
  return [-snowTrackWidth(z, stageIndex, -1) + gap, snowTrackWidth(z, stageIndex, 1) - gap];
}

/**
 * Ground elevation at any (x, z) including gentle ski half-pipe inside track
 * and rising sculpted alpine valley slopes outside the banks.
 */
export function groundHeightAt(x, z, stageIndex = 0) {
  const cx = trackCenterX(z, stageIndex);
  const dx = Math.abs(x - cx);
  const baseY = slopeY(z, stageIndex);

  const edge = snowTrackWidth(z, stageIndex, Math.sign(x - cx));
  if (dx <= edge) {
    const norm = dx / edge;
    return baseY + norm * norm * 0.42;
  }

  const excess = dx - edge;
  const bankRise = 0.42 + Math.pow(excess, 1.32) * 0.46;
  const ridge =
    Math.sin(z * 0.045 + x * 0.09) * 0.55 +
    Math.cos(z * 0.019 - x * 0.05) * 0.85;
  const ridgeBlend = smoothstep(0, 7, excess);
  return baseY + bankRise + ridge * ridgeBlend;
}

/**
 * Convert snowball mass score to physical world radius in meters.
 * Deliberately capped at 2.55m so the hero feels huge without ever blocking the track view!
 */
export function massToRadius(mass) {
  const m = Math.max(MIN_MASS, mass);
  return clamp(0.56 + Math.pow(m, 0.275) * 0.29, 0.72, 2.55);
}

/**
 * Apply a multiplier/additive/hazard gate operation to snowball mass.
 * If player has an active Ice Shield and hits a negative gate, shield absorbs the penalty!
 */
export function applyGateEffect(currentMass, gate, hasShield = false) {
  const isPositive = gate.op === 'mul' || gate.op === 'add';
  if (!isPositive && hasShield) {
    return {
      mass: currentMass,
      delta: 0,
      isPositive: false,
      shieldBlocked: true,
      dashGain: 15,
      speedBoost: 2.0,
      scoreGain: 80,
    };
  }

  let next = currentMass;
  if (gate.op === 'mul') {
    next = Math.round(currentMass * gate.value);
  } else if (gate.op === 'add') {
    next = Math.round(currentMass + gate.value);
  } else if (gate.op === 'sub') {
    next = Math.round(currentMass - gate.value);
  } else if (gate.op === 'div') {
    next = Math.round(currentMass / Math.max(1, gate.value));
  }
  const clamped = clamp(next, MIN_MASS, MAX_MASS);
  const delta = clamped - currentMass;
  return {
    mass: clamped,
    delta,
    isPositive,
    shieldBlocked: false,
    dashGain: isPositive ? (gate.op === 'mul' ? 36 : 24) : 0,
    speedBoost: isPositive ? (gate.op === 'mul' ? 6.5 : 4.2) : -5.5,
    scoreGain: isPositive ? Math.max(25, Math.abs(delta) * 5) : 0,
  };
}

/**
 * Resolve collision between snowball and a boulder, log, rolling boulder, or ice fortress.
 */
export function resolveObstacleImpact(currentMass, obstacle, isDashing, hasShield = false) {
  const effectiveMass = isDashing ? currentMass * 1.48 : currentMass;
  if (effectiveMass >= obstacle.strength) {
    const massCost = obstacle.kind === 'fortress' ? Math.round(obstacle.strength * 0.1) : 0;
    const bonusMass = obstacle.kind === 'fortress' ? 8 : 4;
    const nextMass = clamp(currentMass - massCost + bonusMass, MIN_MASS, MAX_MASS);
    return {
      smashed: true,
      shieldBlocked: false,
      mass: nextMass,
      speedPenalty: obstacle.kind === 'fortress' ? 2.2 : 0.6,
      scoreGain: obstacle.kind === 'fortress' ? 200 + obstacle.strength * 2 : 75,
      hitstop: obstacle.kind === 'fortress' ? 0.06 : 0.03,
      trauma: obstacle.kind === 'fortress' ? 0.62 : 0.32,
    };
  }
  if (hasShield) {
    return {
      smashed: true,
      shieldBlocked: true,
      mass: currentMass,
      speedPenalty: 1.0,
      scoreGain: 120,
      hitstop: 0.045,
      trauma: 0.35,
    };
  }
  const loss = Math.max(5, Math.round(currentMass * 0.22));
  return {
    smashed: false,
    shieldBlocked: false,
    mass: clamp(currentMass - loss, MIN_MASS, MAX_MASS),
    speedPenalty: 11.0,
    scoreGain: 0,
    hitstop: 0.05,
    trauma: 0.55,
  };
}

/**
 * Compute score multiplier from current streak combo.
 */
export function comboMultiplier(comboCount) {
  if (comboCount >= 10) return 4;
  if (comboCount >= 6) return 3;
  if (comboCount >= 3) return 2;
  return 1;
}

/**
 * Resolve final Super Boss clash!
 */
export function resolveBossClash(currentMass, bossHp, isDashing) {
  const strikePower = Math.round(currentMass * (isDashing ? 1.28 : 1.0));
  const remainingHp = Math.max(0, bossHp - strikePower);
  const victory = remainingHp <= 0;
  return {
    victory,
    strikePower,
    remainingHp,
    overkill: Math.max(0, strikePower - bossHp),
  };
}

/**
 * Compute 1-3 star rating on victory based on final mass and stage thresholds.
 */
export function computeStars(finalMass, stageIndex) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  if (finalMass >= stage.targetStars[2]) return 3;
  if (finalMass >= stage.targetStars[1]) return 2;
  return 1;
}

/**
 * Update avalanche chase distance (avalanche starts behind at +Z and chases toward -Z).
 */
export function stepAvalanche(avalancheZ, playerZ, playerRadius, stageIndex, dt, progress01) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  const inBossArena = progress01 >= 0.94;
  if (inBossArena) {
    return {
      avalancheZ,
      gap: Math.max(0, avalancheZ - playerZ),
      danger: 0,
      caught: false,
    };
  }
  const rampSpeed = stage.avalancheBaseSpeed + progress01 * 5.8;
  let nextAvZ = avalancheZ - rampSpeed * dt;
  const maxTrail = 64;
  if (nextAvZ - playerZ > maxTrail) {
    nextAvZ = playerZ + maxTrail;
  }
  const gap = nextAvZ - playerZ;
  const danger = clamp(1 - (gap - 6) / 36, 0, 1);
  const caught = gap <= Math.max(1.2, playerRadius * 0.45);
  return {
    avalancheZ: nextAvZ,
    gap: Math.max(0, gap),
    danger,
    caught,
  };
}

/**
 * Procedurally generate a long, varied, exciting alpine course with gates (including moving gates),
 * ice fortresses, rolling boulders, jump ramps, turbo boost pads, golden stars, and power-up orbs.
 */
export function generateStageLayout(stageIndex = 0) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  const rng = createRng(stage.seed);
  const gates = [];
  const obstacles = [];
  const clumps = [];
  const ramps = [];
  const boosts = [];
  const stars = [];
  const powerups = [];

  // Opening iconic hero cyan arches (matching snezhok-v2.jpg vista!)
  gates.push(
    {
      id: 'hero-gate-0',
      z: -52,
      laneX: 0,
      baseLaneX: 0,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
      width: 11.4,
      op: 'mul',
      value: 2,
      label: '×2',
      style: 'hero-arch',
      triggered: false,
    },
    {
      id: 'hero-gate-1',
      z: -102,
      laneX: -4.2,
      baseLaneX: -4.2,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
      width: 7.4,
      op: 'add',
      value: 16,
      label: '+16',
      style: 'pair-left',
      triggered: false,
    },
    {
      id: 'hero-gate-1b',
      z: -102,
      laneX: 4.2,
      baseLaneX: 4.2,
      moveAmp: 0,
      moveSpeed: 0,
      movePhase: 0,
      width: 7.4,
      op: 'mul',
      value: 2,
      label: '×2',
      style: 'pair-right',
      triggered: false,
    }
  );

  // Opening turbo boost pad + sparkling snow clump + golden star lead-in
  boosts.push({
    id: 'boost-intro',
    z: -32,
    laneX: 0,
    width: 4.2,
    length: 9.0,
    triggered: false,
  });

  for (let i = 0; i < 6; i++) {
    const z = -18 - i * 5.2;
    clumps.push({
      id: `intro-clump-${i}`,
      z,
      laneX: Math.sin(i * 0.7) * 1.5,
      value: 4,
      collected: false,
    });
  }
  stars.push({
    id: 'intro-star-0',
    z: -74,
    laneX: 3.4,
    heightOffset: 1.5,
    collected: false,
  });

  // Main long slope segments from z = -152 down to boss arena approach
  const endCourseZ = -(stage.length - 92);
  let cursorZ = -152;
  let segIdx = 0;

  while (cursorZ > endCourseZ) {
    segIdx++;
    const progress = clamp(-cursorZ / stage.length, 0, 1);

    // Every 4th segment: Destructible Ice Fortress wall + approach ramp/stars!
    if (segIdx % 4 === 3) {
      const strength = Math.round(38 + progress * (115 + stageIndex * 58));
      obstacles.push({
        id: `fort-${segIdx}`,
        kind: 'fortress',
        z: cursorZ,
        laneX: 0,
        width: 12.8,
        strength,
        hit: false,
      });

      // Jump ramp with an aerial golden star arc!
      if (segIdx % 2 === 1) {
        const rx = (rng() - 0.5) * 5.6;
        ramps.push({
          id: `ramp-${segIdx}`,
          z: cursorZ + 24,
          laneX: rx,
          width: 4.8,
          triggered: false,
        });
        stars.push(
          {
            id: `air-star-${segIdx}-0`,
            z: cursorZ + 14,
            laneX: rx,
            heightOffset: 4.4,
            collected: false,
          },
          {
            id: `air-star-${segIdx}-1`,
            z: cursorZ + 8,
            laneX: rx,
            heightOffset: 4.8,
            collected: false,
          }
        );
      } else {
        boosts.push({
          id: `boost-fort-${segIdx}`,
          z: cursorZ + 22,
          laneX: (rng() - 0.5) * 6.0,
          width: 4.2,
          length: 9.0,
          triggered: false,
        });
      }

      cursorZ -= 52;
      continue;
    }

    // Hero arch (stationary or moving!) OR Choice pair gates
    const isHeroArch = segIdx % 4 === 0;
    if (isHeroArch) {
      const mulVal = progress > 0.5 ? 3 : 2;
      const shouldMove = stageIndex >= 1 && progress > 0.25 && rng() > 0.4;
      gates.push({
        id: `gate-hero-${segIdx}`,
        z: cursorZ,
        laneX: 0,
        baseLaneX: 0,
        moveAmp: shouldMove ? 3.2 + stageIndex * 0.45 : 0,
        moveSpeed: shouldMove ? 1.55 + stageIndex * 0.2 : 0,
        movePhase: rng() * Math.PI * 2,
        width: shouldMove ? 8.2 : 11.4,
        op: 'mul',
        value: mulVal,
        label: `×${mulVal}`,
        style: 'hero-arch',
        triggered: false,
      });
    } else {
      const leftGood = rng() > 0.45;
      const goodIsMul = rng() > 0.44;
      const goodOp = goodIsMul ? 'mul' : 'add';
      const goodVal = goodIsMul
        ? progress > 0.58 && rng() > 0.45
          ? 3
          : 2
        : Math.round(20 + progress * (36 + stageIndex * 10));
      const altIsHazard = progress > 0.18 && rng() > 0.35;
      const altOp = altIsHazard ? (rng() > 0.65 ? 'div' : 'sub') : 'add';
      const altVal = altIsHazard
        ? altOp === 'div'
          ? 2
          : Math.round(16 + progress * (26 + stageIndex * 6))
        : Math.round(12 + progress * 18);

      const leftSpec = leftGood
        ? { op: goodOp, value: goodVal }
        : { op: altOp, value: altVal };
      const rightSpec = leftGood
        ? { op: altOp, value: altVal }
        : { op: goodOp, value: goodVal };

      const fmt = (s) =>
        s.op === 'mul'
          ? `×${s.value}`
          : s.op === 'add'
            ? `+${s.value}`
            : s.op === 'div'
              ? `÷${s.value}`
              : `−${s.value}`;

      gates.push(
        {
          id: `gate-L-${segIdx}`,
          z: cursorZ,
          laneX: -4.3,
          baseLaneX: -4.3,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
          width: 7.4,
          op: leftSpec.op,
          value: leftSpec.value,
          label: fmt(leftSpec),
          style: 'pair-left',
          triggered: false,
        },
        {
          id: `gate-R-${segIdx}`,
          z: cursorZ,
          laneX: 4.3,
          baseLaneX: 4.3,
          moveAmp: 0,
          moveSpeed: 0,
          movePhase: 0,
          width: 7.4,
          op: rightSpec.op,
          value: rightSpec.value,
          label: fmt(rightSpec),
          style: 'pair-right',
          triggered: false,
        }
      );
    }

    // Power-up orbs (Magnet or Ice Shield) every ~5 segments
    if (segIdx % 5 === 2) {
      powerups.push({
        id: `pwr-${segIdx}`,
        kind: segIdx % 10 === 2 ? 'shield' : 'magnet',
        z: cursorZ + 20,
        laneX: (rng() - 0.5) * 9.5,
        collected: false,
      });
    }

    // Turbo boost strip on alternating open stretches
    if (segIdx % 3 === 1) {
      boosts.push({
        id: `boost-${segIdx}`,
        z: cursorZ + 26,
        laneX: (rng() - 0.5) * 8.6,
        width: 4.0,
        length: 8.6,
        triggered: false,
      });
    }

    // Obstacles: boulders, fallen logs, AND cross-slope rolling boulders on Stages 2–5!
    const boulderCount = 1 + (progress > 0.3 ? 1 : 0) + (stageIndex >= 2 && progress > 0.55 ? 1 : 0);
    for (let b = 0; b < boulderCount; b++) {
      const bz = cursorZ + 14 + b * 10.2;
      const laneX = (rng() - 0.5) * 12.6;
      const isRoller = stageIndex >= 1 && b === 0 && segIdx % 3 === 0;
      obstacles.push({
        id: `obs-${segIdx}-${b}`,
        kind: isRoller ? 'roller' : b % 2 === 0 ? 'boulder' : 'log',
        z: bz,
        laneX,
        baseLaneX: laneX,
        rollAmp: isRoller ? 5.6 : 0,
        rollSpeed: isRoller ? 1.8 + stageIndex * 0.28 : 0,
        rollPhase: rng() * Math.PI * 2,
        radius: isRoller ? 1.65 : 1.45 + rng() * 0.42,
        strength: Math.round(30 + progress * (60 + stageIndex * 18)),
        hit: false,
      });
    }

    // Sparkling snow pickup line + risk-reward golden star
    const arcX = (rng() - 0.5) * 8.6;
    for (let c = 0; c < 4; c++) {
      clumps.push({
        id: `clump-${segIdx}-${c}`,
        z: cursorZ + 8 + c * 5.6,
        laneX: clamp(arcX + Math.sin(c * 0.9) * 1.4, -7.4, 7.4),
        value: 5 + stageIndex * 2,
        collected: false,
      });
    }
    if (segIdx % 2 === 0) {
      stars.push({
        id: `star-${segIdx}`,
        z: cursorZ + 18,
        laneX: clamp(-arcX * 0.85, -7.2, 7.2),
        heightOffset: 1.45,
        collected: false,
      });
    }

    cursorZ -= 50 + Math.round(rng() * 8);
  }

  // Voluntary powder line: skip central obstacles/gates in exchange for pickups
  // and a boost. No traps on the outer lane; it merges before the boss arena.
  for (let d = SIDE_RUN_START + 39; d < stage.length; d += SIDE_RUN_STRIDE) {
    const route = sideRunAt(-d, stageIndex);
    if (!route) break;
    const laneX = route.side * (TRACK_HALF_WIDTH + 4.1);
    for (let k = 0; k < 6; k++) clumps.push({
      id: `powder-${route.index}-${k}`, laneX, z: -(d + k * 9),
      value: 5 + stageIndex * 2, collected: false,
    });
    stars.push({
      id: `powder-star-${route.index}`, laneX, z: -(d + 28),
      heightOffset: 1.1, collected: false,
    });
    boosts.push({
      id: `powder-boost-${route.index}`, laneX, z: -(d + 47),
      width: 4.2, length: 10, triggered: false,
    });
  }

  // Final Pre-Boss Hero ×2 Arch + Turbo + Ski-Jump Ramp straight into the Super Boss!
  gates.push({
    id: 'gate-finale',
    z: -(stage.length - 72),
    laneX: 0,
    baseLaneX: 0,
    moveAmp: 0,
    moveSpeed: 0,
    movePhase: 0,
    width: 12.6,
    op: 'mul',
    value: 2,
    label: '×2',
    style: 'hero-arch',
    triggered: false,
  });

  boosts.push({
    id: 'boost-finale',
    z: -(stage.length - 54),
    laneX: 0,
    width: 5.4,
    length: 10.5,
    triggered: false,
  });

  ramps.push({
    id: 'ramp-finale',
    z: -(stage.length - 38),
    laneX: 0,
    width: 7.8,
    isFinale: true,
    triggered: false,
  });

  obstacles.push({
    id: 'fort-royal-guard',
    kind: 'fortress',
    z: -(stage.length - 18),
    laneX: 0,
    width: 14.2,
    strength: Math.round(stage.bossHp * 0.52),
    isRoyalGuard: true,
    hit: false,
  });

  const sections = layCourseSections(stage, { gates, obstacles, clumps, ramps, boosts, stars, powerups });
  return {
    stage,
    sections,
    gates,
    obstacles,
    clumps,
    ramps,
    boosts,
    stars,
    powerups,
    bossZ: -stage.length,
  };
}

export function loadProgress(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const emptyStars = STAGES.map(() => 0);
  const fallback = { unlockedStage: STAGES.length - 1, bestScore: 0, stars: emptyStars };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem('snezhok_progress_v3');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      unlockedStage: STAGES.length - 1,
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      stars: Array.isArray(parsed.stars)
        ? STAGES.map((_, i) => clamp(Number(parsed.stars[i]) || 0, 0, 3))
        : emptyStars,
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return;
  try {
    storage.setItem('snezhok_progress_v3', JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}
