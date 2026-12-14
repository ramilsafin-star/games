import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, loadProfile, STORE_KEY } from './data.js';
import { TrackSpline } from './track.js';

test('unified championship keeps four original and eight previous courses', () => {
  assert.equal(TRACKS.length, 12);
  assert.equal(new Set(TRACKS.map(t => t.id)).size, 12);
  assert.deepEqual(TRACKS.filter(t => !t.portal).map(t => t.length), [3880, 4040, 4210, 4460]);
  assert.equal(TRACKS.filter(t => t.portal).length, 8);
  assert.equal(Math.max(...TRACKS.map(t => t.length)), 5030);
  for (const track of TRACKS) {
    const spline = new TrackSpline(track);
    assert.ok(spline.sample(track.length).pos.y < -65, track.id);
    assert.ok(spline.points.every(f => Number.isFinite(f.pos.x + f.pos.y + f.pos.z)), track.id);
  }
});

test('one-time migration keeps the better wallet and supported upgrades without importing old times', () => {
  const values = new Map([
    ['skate_rush_profile_v2', JSON.stringify({
      coins: 850, ownedBoards: ['classic', 'gold', 'unknown'],
      upgrades: { speed: 4, turbo: 5 }, bestTimes: { cape: 15 },
    })],
  ]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    const p = loadProfile();
    assert.equal(p.coins, 850);
    assert.equal(p.upgrades.nitro, 5);
    assert.ok(!p.ownedBoards.includes('unknown'));
    assert.deepEqual(p.bestTimes, {});
    values.set(STORE_KEY, JSON.stringify({ ...p, coins: 12 }));
    assert.equal(loadProfile().coins, 12);
    assert.equal(JSON.parse(values.get('skate_rush_profile_v2')).coins, 850);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

import { openRoutes, routeDistance, routeOpening } from './open-routes.js';
test('each extended course has roomy turn-offs and signed, measurable inside lines', () => {
  for (const t of TRACKS) {
    const spline = new TrackSpline(t);
    const zones = openRoutes(spline);
    assert.ok(zones.length >= 6, t.id);
    assert.ok(zones.some(z => z.end > t.length * .8), t.id);
    assert.ok(zones.some(z => z.side < 0) && zones.some(z => z.side > 0), t.id);
    assert.ok(zones.some(z => z.shortcut), t.id);
    for (const z of zones) {
      assert.equal(routeOpening(z, z.start), 0);
      assert.equal(routeOpening(z, z.end), 0);
      assert.equal(routeOpening(z, (z.start + z.end) / 2), 1);
      assert.ok([...spline.tunnels, ...spline.bridges].every(b => b.end < z.start || b.start > z.end));
      if (z.shortcut) assert.ok(routeDistance(spline, z.start, z.end, 0) -
        routeDistance(spline, z.start, z.end, z.side * (t.width / 2 + 11)) > 2.5);
    }
  }
});

test('long courses separate time records without removing rewards and medals', () => {
  let payload = JSON.stringify({ unifiedMigration: true, coins: 950, bestTimes: { cityhill: 37 }, medals: { cityhill: 1 } });
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: {
      getItem: key => key === STORE_KEY ? payload : null,
      setItem: (key, value) => { if (key === STORE_KEY) payload = value; },
    },
  });
  try {
    const first = loadProfile();
    assert.deepEqual(first.bestTimes, {});
    assert.deepEqual(first.shortCourseBestTimes, { cityhill: 37 });
    assert.equal(first.coins, 950);
    assert.deepEqual(first.medals, { cityhill: 1 });
    payload = JSON.stringify({ ...first, bestTimes: { cityhill: 68 } });
    assert.deepEqual(loadProfile().bestTimes, { cityhill: 68 });
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

import { courseSectors, sectorFeatures } from './course-sectors.js';
test('each of the twelve courses has a distinct, safe three-section progression', () => {
  const signatures = new Set(), labels = new Set();
  for (const track of TRACKS) {
    const spline = new TrackSpline(track);
    const sections = courseSectors(spline, openRoutes(spline));
    assert.equal(sections.length, 3, track.id);
    assert.equal(new Set(sections.map(s=>s.kind)).size, 3, track.id);
    signatures.add(sections.map(s=>s.kind).join('/'));
    assert.ok(sections[0].start < track.length * .4 && sections.at(-1).start > track.length * .7, track.id);
    for(const [i,s] of sections.entries()){
      labels.add(s.name);
      assert.ok(i===0 || s.start>sections[i-1].end+30, s.name);
      assert.ok([...spline.tunnels,...spline.bridges].every(o=>o.end < s.start || o.start > s.end),s.name);
      const f=sectorFeatures(s,spline.halfWidth);
      const all=[...f.ramps,...f.boosts,...f.coins,...f.cones];
      assert.ok(all.length>=4 && all.every(e=>e.s>s.start && e.s<s.end),s.name);
      if(s.kind==='choice'){
        assert.ok(s.zone && f.coins.some(e=>Math.abs(e.x)>spline.halfWidth+5),s.name);
        assert.ok(f.boosts.some(e=>e.raised),s.name);
      }
      if(s.kind==='air'){
        assert.equal(f.ramps.length,2);
        assert.ok(f.ramps.every(e=>Math.abs(e.x)-2.75>3),s.name);
      }
      if(s.kind==='slalom')assert.ok(f.cones.length>=8 && f.cones.every(e=>Math.abs(e.x)>=2),s.name);
    }
  }
  assert.equal(labels.size,36);
  assert.equal(signatures.size,12);
});
