import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKATER_DIMS,
  VEHICLE_TYPES,
  TRACKS,
  BOARDS,
  EXPLORE_HALF_WIDTH,
  ROAD_HALF_WIDTH,
  SIDEWALK_WIDTH,
  roadCenterX,
  roadElevationY,
  groundHeightAt,
  surfaceTypeAt,
  hasGuardrailAt,
  generateTrackLayout,
  getBoardStats,
  getUpgradeCost,
  getLeagueForScore,
  computeTrickReward,
  checkVehicleInteraction,
  computeRaceStars,
  createDefaultProfile,
} from './rules.js?v=dbfe8211';

test('every vehicle type is substantially larger than the skater', () => {
  assert.ok(VEHICLE_TYPES.length >= 6, 'expected at least 6 diverse vehicle types');
  for (const v of VEHICLE_TYPES) {
    assert.ok(
      v.length >= SKATER_DIMS.boardLength * 3.8,
      `${v.id} length (${v.length}m) should be much longer than longboard (${SKATER_DIMS.boardLength}m)`
    );
    assert.ok(
      v.width >= SKATER_DIMS.width * 3.0,
      `${v.id} width (${v.width}m) should be much wider than skater (${SKATER_DIMS.width}m)`
    );
    assert.ok(
      v.height > SKATER_DIMS.crouchHeight,
      `${v.id} height (${v.height}m) must exceed crouched skater (${SKATER_DIMS.crouchHeight}m)`
    );
  }
});

test('8 distinct tracks exist with unique ids, biomes, and long downhill courses', () => {
  assert.equal(TRACKS.length, 8);
  const ids = new Set(TRACKS.map((t) => t.id));
  const biomes = new Set(TRACKS.map((t) => t.biome));
  assert.equal(ids.size, TRACKS.length);
  assert.equal(biomes.size, TRACKS.length);
  for (const t of TRACKS) {
    assert.ok(t.length >= 1500, `${t.id} should be at least 1500m long`);
    assert.ok(roadElevationY(t.length, t.index) < roadElevationY(0, t.index) - 140);
  }
});

test('open-world off-road exploration spans well beyond main road with smooth height and guardrail gaps', () => {
  assert.ok(EXPLORE_HALF_WIDTH >= 90, 'expected wide ±90m+ explorable off-road corridor');
  for (let ti = 0; ti < TRACKS.length; ti++) {
    const cx = roadCenterX(220, ti);
    assert.equal(surfaceTypeAt(cx, 220, ti), 'asphalt');
    assert.equal(surfaceTypeAt(cx + ROAD_HALF_WIDTH + 1.5, 220, ti), 'sidewalk');
    const farOffX = cx + 55;
    const surface = surfaceTypeAt(farOffX, 220, ti);
    assert.ok(surface === 'offroad' || surface === 'shortcut');
    const hCenter = groundHeightAt(cx, 220, ti);
    const hOff = groundHeightAt(farOffX, 220, ti);
    assert.ok(Number.isFinite(hOff) && Math.abs(hOff - hCenter) < 20, 'off-road height must be finite and rideable');

    // Verify frequent open guardrail gaps for smooth off-road exit
    let openGaps = 0;
    for (let s = 40; s < 500; s += 10) {
      if (!hasGuardrailAt(s, 1, ti)) openGaps++;
    }
    assert.ok(openGaps >= 12, `track ${ti} should have generous open guardrail gaps`);
  }
});

test('deterministic track layout includes cover-art hero taxi, teal retro car, ramps, and off-road secrets', () => {
  const layoutA = generateTrackLayout(0);
  const layoutB = generateTrackLayout(0);
  assert.equal(layoutA.vehicles.length, layoutB.vehicles.length);
  assert.equal(layoutA.vehicles[0].typeId, 'taxi');
  assert.equal(layoutA.vehicles[1].typeId, 'retro');
  assert.equal(layoutA.ramps[0].id, 'ramp-hero');

  const offroadRamps = layoutA.ramps.filter((r) => r.isOffroad);
  assert.ok(offroadRamps.length >= 10, 'expected off-road secret ramps');
  const offroadCoins = layoutA.coins.filter((c) => Math.abs(c.offset) > ROAD_HALF_WIDTH + SIDEWALK_WIDTH);
  assert.ok(offroadCoins.length >= 40, 'expected generous off-road bonus coins');
});

test('vehicle collision detects hits, near-misses, and high roof jumps', () => {
  const taxi = { typeId: 'taxi', s: 100, offset: 2.2 };
  const directHit = checkVehicleInteraction({ s: 100, offset: 2.2, heightAboveGround: 0, speed: 30 }, taxi);
  assert.equal(directHit.hit, true);

  const roofClear = checkVehicleInteraction({ s: 100, offset: 2.2, heightAboveGround: 2.5, speed: 30 }, taxi);
  assert.equal(roofClear.hit, false);
  assert.equal(roofClear.roofJump, true);

  const nearMiss = checkVehicleInteraction({ s: 100, offset: 4.1, heightAboveGround: 0, speed: 30 }, taxi);
  assert.equal(nearMiss.hit, false);
  assert.equal(nearMiss.nearMiss, true);
});

test('boards, upgrades, tricks, and leagues scale monotonically', () => {
  const baseProfile = createDefaultProfile();
  const baseStats = getBoardStats(baseProfile);

  const upgraded = {
    ...baseProfile,
    equippedBoard: BOARDS[3].id,
    upgrades: { speed: 5, turbo: 5, tricks: 5 },
  };
  const topStats = getBoardStats(upgraded);
  assert.ok(topStats.maxSpeed > baseStats.maxSpeed + 18);
  assert.ok(topStats.jumpImpulse > baseStats.jumpImpulse + 1.5);
  assert.ok(topStats.trickMultiplier > baseStats.trickMultiplier + 0.5);

  assert.ok(getUpgradeCost('speed', 1) < getUpgradeCost('speed', 2));
  assert.equal(getUpgradeCost('speed', 5), null);

  const t1 = computeTrickReward('kickflip', 1, 1);
  const t3 = computeTrickReward('kickflip', 3, 1.5);
  assert.ok(t3.points > t1.points * 2);

  assert.equal(getLeagueForScore(0).id, 'bronze');
  assert.equal(getLeagueForScore(50000).id, 'legend');
  assert.equal(computeRaceStars(1, 40, 44), 3);
  assert.equal(computeRaceStars(2, 46, 44), 2);
  assert.equal(computeRaceStars(4, 52, 44), 1);
});

test('every course has a playable racing line and off-road jumps', () => {
  TRACKS.forEach((track, i) => {
    assert.equal(track.index, i);
    const layout = generateTrackLayout(i);
    assert.equal(layout.ramps.filter(r => !r.isOffroad).length, track.rampCount + 1);
    assert.ok(layout.ramps.some(r => r.isOffroad));
    for (const ramp of layout.ramps) {
      assert.ok(ramp.s > 0 && ramp.s < track.length);
      assert.ok(Math.abs(ramp.offset) < EXPLORE_HALF_WIDTH);
    }
    for (let s = 0; s < track.length; s += 10) {
      assert.ok(roadElevationY(s + 10, i) < roadElevationY(s, i));
      assert.ok(Math.abs(roadCenterX(s + 10, i) - roadCenterX(s, i)) < 5);
    }
  });
});
