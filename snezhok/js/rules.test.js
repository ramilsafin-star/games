import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGES,
  TRACK_HALF_WIDTH,
  PLAYER_START_MASS,
  MIN_MASS,
  MAX_MASS,
  trackCenterX,
  slopeY,
  groundHeightAt,
  massToRadius,
  applyGateEffect,
  resolveObstacleImpact,
  resolveBossClash,
  comboMultiplier,
  computeStars,
  stepAvalanche,
  generateStageLayout,
} from './rules.js';

test('5 alpine stages exist with longer lengths and unique super bosses', () => {
  assert.equal(STAGES.length, 5);
  const bossTypes = new Set(STAGES.map((s) => s.bossType));
  assert.equal(bossTypes.size, 5, 'every stage has a distinct super boss');
  for (let i = 0; i < STAGES.length; i++) {
    assert.ok(STAGES[i].length >= 960, `stage ${i} is sufficiently long`);
    if (i > 0) {
      assert.ok(STAGES[i].length > STAGES[i - 1].length, 'later stages grow even longer');
    }
  }
});

test('track starts straight and slopes steadily downhill', () => {
  assert.equal(trackCenterX(0, 0), 0);
  assert.equal(trackCenterX(-10, 0), 0);
  assert.ok(slopeY(-100, 0) < slopeY(0, 0));
  assert.ok(slopeY(-700, 0) < slopeY(-100, 0));
});

test('valley banks rise above the groomed ski track', () => {
  const z = -180;
  const cx = trackCenterX(z, 0);
  const centerH = groundHeightAt(cx, z, 0);
  const edgeH = groundHeightAt(cx + TRACK_HALF_WIDTH, z, 0);
  const bankH = groundHeightAt(cx + TRACK_HALF_WIDTH + 8, z, 0);
  assert.ok(edgeH > centerH, 'track edges slightly cradle the snowball');
  assert.ok(bankH > edgeH + 3, 'outside banks rise into alpine slopes');
});

test('massToRadius grows monotonically and stays compact enough to never block track view', () => {
  const rSmall = massToRadius(PLAYER_START_MASS);
  const rMid = massToRadius(80);
  const rHuge = massToRadius(999);
  assert.ok(rSmall >= 0.72 && rSmall < rMid);
  assert.ok(rMid < rHuge && rHuge <= 2.55);
});

test('applyGateEffect handles ×2, ×3, +, -, ÷ gates and shield protection', () => {
  const mul2 = applyGateEffect(20, { op: 'mul', value: 2 });
  assert.equal(mul2.mass, 40);
  assert.equal(mul2.isPositive, true);
  assert.ok(mul2.dashGain > 0 && mul2.speedBoost > 0);

  const mul3 = applyGateEffect(40, { op: 'mul', value: 3 });
  assert.equal(mul3.mass, 120);

  const sub = applyGateEffect(10, { op: 'sub', value: 25 }, false);
  assert.equal(sub.mass, MIN_MASS);
  assert.equal(sub.isPositive, false);

  const shielded = applyGateEffect(80, { op: 'div', value: 2 }, true);
  assert.equal(shielded.mass, 80);
  assert.equal(shielded.shieldBlocked, true);

  const cap = applyGateEffect(600, { op: 'mul', value: 3 });
  assert.equal(cap.mass, MAX_MASS);
});

test('resolveObstacleImpact smashes when large, dashing, or shielded, and chips when small', () => {
  const fort = { kind: 'fortress', strength: 80 };
  const smallHit = resolveObstacleImpact(40, fort, false, false);
  assert.equal(smallHit.smashed, false);
  assert.ok(smallHit.mass < 40);

  const shieldedHit = resolveObstacleImpact(40, fort, false, true);
  assert.equal(shieldedHit.smashed, true);
  assert.equal(shieldedHit.shieldBlocked, true);
  assert.equal(shieldedHit.mass, 40);

  const dashSmash = resolveObstacleImpact(60, fort, true, false);
  assert.equal(dashSmash.smashed, true);

  const bigSmash = resolveObstacleImpact(110, fort, false, false);
  assert.equal(bigSmash.smashed, true);
});

test('comboMultiplier scales cleanly with streak length', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(3), 2);
  assert.equal(comboMultiplier(6), 3);
  assert.equal(comboMultiplier(11), 4);
});

test('resolveBossClash awards victory when strike power overcomes boss HP', () => {
  const win = resolveBossClash(200, 170, false);
  assert.equal(win.victory, true);
  assert.equal(win.remainingHp, 0);

  const loss = resolveBossClash(90, 170, false);
  assert.equal(loss.victory, false);
  assert.equal(loss.remainingHp, 80);

  assert.equal(computeStars(480, 0), 3);
  assert.equal(computeStars(320, 0), 2);
  assert.equal(computeStars(190, 0), 1);
});

test('stepAvalanche catches stalled player and pauses inside boss arena', () => {
  const close = stepAvalanche(-90, -100, 1.5, 0, 0.1, 0.2);
  assert.equal(close.caught, false);
  assert.ok(close.danger > 0.8);

  const caught = stepAvalanche(-99.5, -100, 1.5, 0, 0.1, 0.2);
  assert.equal(caught.caught, true);

  const arena = stepAvalanche(-880, -920, 2.0, 0, 0.1, 0.96);
  assert.equal(arena.caught, false);
  assert.equal(arena.danger, 0);
});

test('generateStageLayout builds rich long courses with boosts, stars, powerups, fortresses, and finale', () => {
  for (let i = 0; i < STAGES.length; i++) {
    const layout = generateStageLayout(i);
    assert.ok(layout.gates.length >= 14, `stage ${i} has many gates`);
    assert.ok(layout.obstacles.some((o) => o.kind === 'fortress'));
    assert.ok(layout.boosts.length >= 4, `stage ${i} has turbo boost pads`);
    assert.ok(layout.stars.length >= 6, `stage ${i} has golden stars`);
    assert.ok(layout.powerups.length >= 2, `stage ${i} has power-up orbs`);
    assert.ok(layout.clumps.length >= 20);
    assert.ok(layout.ramps.some((r) => r.isFinale));
    assert.equal(layout.bossZ, -STAGES[i].length);
  }
});

import { sideRunAt, snowTrackWidth, laneBounds } from './rules.js';
test('all extended mountains have alternating accessible powder lines and a clear boss approach', () => {
  assert.deepEqual(STAGES.map(s => s.length), [1680, 1960, 2280, 2600, 3000]);
  for (const stage of STAGES) {
    const layout = generateStageLayout(stage.id);
    const boosts = layout.boosts.filter(b => b.id.startsWith('powder-'));
    assert.ok(boosts.length >= 5);
    const sides = boosts.map(({ z, laneX }) => {
      const route = sideRunAt(z, stage.id);
      assert.equal(route.extra, 8);
      assert.equal(Math.sign(laneX), route.side);
      const [left, right] = laneBounds(z, stage.id, 2.55);
      assert.ok(laneX >= left && laneX <= right);
      assert.ok(Number.isFinite(groundHeightAt(trackCenterX(z, stage.id) + laneX, z, stage.id)));
      assert.equal(snowTrackWidth(-route.start, stage.id, route.side), TRACK_HALF_WIDTH);
      assert.equal(snowTrackWidth(-route.end, stage.id, route.side), TRACK_HALF_WIDTH);
      return route.side;
    });
    assert.ok(sides.every((side, i) => !i || side !== sides[i - 1]));
    assert.equal(sideRunAt(layout.bossZ + 80, stage.id), null);
  }
});

import { SNOW_SECTIONS, sectionSurface } from './course-setpieces.js';

test('five slopes each contain three distinct playable, spaced set pieces', () => {
  const sectionTypes = new Set();
  for (const stage of STAGES) {
    const layout = generateStageLayout(stage.id);
    assert.deepEqual(layout.sections, SNOW_SECTIONS[stage.id]);
    assert.equal(layout.sections.length, 3, stage.name);
    const groupKeys = ['gates', 'obstacles', 'clumps', 'ramps', 'boosts', 'stars', 'powerups'];
    let last = 350;
    for (const piece of layout.sections) {
      assert(!sectionTypes.has(piece.id), piece.id);
      sectionTypes.add(piece.id);
      assert(piece.start - last >= 30 && piece.end < stage.length - 145, piece.id);
      last = piece.end;
      const authored = groupKeys.flatMap(key => layout[key].filter(x => x.section === piece.id));
      assert(authored.length >= 5, piece.id);
      assert(groupKeys.filter(key => layout[key].some(x => x.section === piece.id)).length >= 2, piece.id);
      assert(authored.every(x => -x.z > piece.start && -x.z < piece.end && Math.abs(x.laneX) <= TRACK_HALF_WIDTH - 1.7), piece.id);
      const competing = groupKeys.flatMap(key => layout[key].filter(x => -x.z >= piece.start && -x.z <= piece.end
        && !x.section && !x.id.startsWith('powder')));
      assert.equal(competing.length, 0, piece.id);
    }
    assert.equal(layout.bossZ, -stage.length);
    assert(layout.gates.some(g => g.id === 'gate-finale'));
    assert(layout.boosts.some(g => g.id === 'powder-boost-0'));
  }
  assert.equal(sectionTypes.size, 15);
});

test('slick ice is avoidable and wind changes direction with tapered entry/exit', () => {
  const mirror = SNOW_SECTIONS[1].find(s => s.id === 'mirror-lake');
  assert.equal(sectionSurface(mirror, mirror.start, 0).grip, 10.5);
  assert(sectionSurface(mirror, mirror.start + 41, 0).grip < 7);
  assert.equal(sectionSurface(mirror, mirror.start + 41, 8.6).grip, 10.5);
  assert.equal(sectionSurface(mirror, mirror.end, 0).grip, 10.5);
  const ridge = SNOW_SECTIONS[2].find(s => s.id === 'wind-ridge');
  assert(Math.abs(sectionSurface(ridge, ridge.start + 25, 0).impulse) > 2);
  assert(sectionSurface(ridge, ridge.start + 25, 0).impulse > 0);
  assert(sectionSurface(ridge, ridge.start + 60, 0).impulse < 0);
  assert.equal(sectionSurface(ridge, ridge.end, 0).impulse, 0);
});

test('signature sections offer meaningfully different actions and safe alternatives', () => {
  const [fir, ice, sunset, aurora, fortress] = STAGES.map(s => generateStageLayout(s.id));
  assert.deepEqual(fir.gates.filter(o => o.section === 'fir-slalom').map(o => Math.sign(o.laneX)), [-1, 1, -1]);
  assert(ice.obstacles.filter(o => o.section === 'rolling-gorge').every(o => o.kind === 'roller' && o.rollAmp > 5));
  assert.equal(sunset.ramps.filter(o => o.section === 'double-flight' && o.launch > 18).length, 2);
  assert(aurora.powerups.some(o => o.kind === 'magnet' && o.section === 'magnet-field'));
  assert(aurora.gates.filter(o => o.section === 'aurora-weave').every(o => o.moveAmp > 4));
  const court = fortress.gates.find(o => o.section === 'shield-court' && o.op === 'div');
  assert(fortress.powerups.some(o => o.section === 'shield-court' && o.kind === 'shield' && o.z > court.z));
  assert(fortress.clumps.some(o => o.section === 'shield-court' && o.z === court.z + 1 && o.laneX * court.laneX < 0));
});
