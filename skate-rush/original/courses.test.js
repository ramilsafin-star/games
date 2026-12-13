import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, loadProfile, STORE_KEY } from './data.js';
import { TrackSpline } from './track.js';

test('unified championship keeps four original and eight previous courses', () => {
  assert.equal(TRACKS.length, 12);
  assert.equal(new Set(TRACKS.map(t => t.id)).size, 12);
  assert.deepEqual(TRACKS.filter(t => !t.portal).map(t => t.length), [2350, 2450, 2550, 2700]);
  assert.equal(TRACKS.filter(t => t.portal).length, 8);
  assert.equal(Math.max(...TRACKS.map(t => t.length)), 3050);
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
