import * as THREE from '../vendor/three/three.module.min.js';

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

/**
 * Zero-GC pooled particle systems for:
 * 1. Dynamic snow-spray clumps & powder kicking up from the rolling snowball
 * 2. Shattering crystalline ice & granite debris on fortress/boulder/boss smash
 * 3. Sparkling ambient alpine snow flurries in sunlight
 * 4. Carved snow-groove wake decals trailing behind the snowball
 */
export function createParticleSystem(scene, tex) {
  // --- 1. Snow Spray Clumps (pooled InstancedMesh) ---
  const SPRAY_MAX = 140;
  const sprayGeo = new THREE.IcosahedronGeometry(0.24, 0);
  const sprayMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
  });
  const sprayMesh = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_MAX);
  sprayMesh.frustumCulled = false;
  scene.add(sprayMesh);

  const spray = Array.from({ length: SPRAY_MAX }, () => ({
    life: 0,
    maxLife: 1,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    rx: 0,
    ry: 0,
  }));
  let sprayCursor = 0;

  // --- 2. Shattering Ice & Debris Chunks (pooled InstancedMesh) ---
  const SHARD_MAX = 110;
  const shardGeo = new THREE.OctahedronGeometry(0.45, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.08,
    clearcoat: 1.0,
    emissive: 0x0b4c8c,
    emissiveIntensity: 0.25,
  });
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_MAX);
  shardMesh.frustumCulled = false;
  scene.add(shardMesh);

  const shards = Array.from({ length: SHARD_MAX }, () => ({
    life: 0,
    maxLife: 1,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
    rx: 0,
    ry: 0,
    vrx: 0,
    vry: 0,
  }));
  let shardCursor = 0;

  // --- 3. Ambient Sunlit Alpine Snowfall (local box following camera) ---
  const FLAKE_COUNT = 220;
  const flakePos = new Float32Array(FLAKE_COUNT * 3);
  const flakeVel = new Float32Array(FLAKE_COUNT);
  for (let i = 0; i < FLAKE_COUNT; i++) {
    flakePos[i * 3] = (Math.random() - 0.5) * 64;
    flakePos[i * 3 + 1] = Math.random() * 26;
    flakePos[i * 3 + 2] = (Math.random() - 0.5) * 76;
    flakeVel[i] = 2.2 + Math.random() * 2.8;
  }
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakeMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.28,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const flakes = new THREE.Points(flakeGeo, flakeMat);
  flakes.frustumCulled = false;
  scene.add(flakes);

  // --- 4. Carved Snow Wake Trail Stamps (pooled InstancedMesh discs hugging slope) ---
  const TRAIL_MAX = 72;
  const trailGeo = new THREE.CircleGeometry(1.0, 14);
  trailGeo.rotateX(-Math.PI / 2);
  const trailMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    color: 0x7db3eb,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, TRAIL_MAX);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 1;
  scene.add(trailMesh);

  const trail = Array.from({ length: TRAIL_MAX }, () => ({
    life: 0,
    x: 0,
    y: -999,
    z: 0,
    radius: 1,
    pitch: -0.115,
  }));
  let trailCursor = 0;

  // Initialize all instance matrices off-screen
  _dummy.position.set(0, -999, 0);
  _dummy.scale.setScalar(0.001);
  _dummy.updateMatrix();
  for (let i = 0; i < SPRAY_MAX; i++) sprayMesh.setMatrixAt(i, _dummy.matrix);
  for (let i = 0; i < SHARD_MAX; i++) {
    shardMesh.setMatrixAt(i, _dummy.matrix);
    shardMesh.setColorAt(i, _col.setHex(0x88ebff));
  }
  for (let i = 0; i < TRAIL_MAX; i++) trailMesh.setMatrixAt(i, _dummy.matrix);
  sprayMesh.instanceMatrix.needsUpdate = true;
  shardMesh.instanceMatrix.needsUpdate = true;
  if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  trailMesh.instanceMatrix.needsUpdate = true;

  function emitSnowSpray(x, y, z, radius, speed, steerVel, count = 4) {
    for (let i = 0; i < count; i++) {
      const p = spray[sprayCursor];
      sprayCursor = (sprayCursor + 1) % SPRAY_MAX;
      const side = (Math.random() - 0.5) * 2;
      p.life = 0.35 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.x = x + side * radius * 0.72;
      p.y = y + 0.15 + Math.random() * radius * 0.35;
      p.z = z + radius * 0.35 + Math.random() * 0.5;
      p.vx = side * (2.6 + Math.random() * 3.8) - steerVel * 0.32;
      p.vy = 2.4 + Math.random() * (3.6 + speed * 0.08);
      p.vz = 2.5 + Math.random() * 4.5;
      p.scale = (0.45 + Math.random() * 0.85) * Math.min(1.6, 0.7 + radius * 0.35);
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
    }
  }

  function emitShatterBurst(x, y, z, colorHex = 0x7ae8ff, count = 26, spread = 2.5) {
    _col.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = shardCursor;
      const p = shards[idx];
      shardCursor = (shardCursor + 1) % SHARD_MAX;
      p.life = 0.7 + Math.random() * 0.8;
      p.maxLife = p.life;
      p.x = x + (Math.random() - 0.5) * spread * 2;
      p.y = y + Math.random() * spread;
      p.z = z + (Math.random() - 0.5) * 1.4;
      const ang = Math.random() * Math.PI * 2;
      const spd = 4.5 + Math.random() * 11.5;
      p.vx = Math.cos(ang) * spd;
      p.vy = 5.5 + Math.random() * 9.5;
      p.vz = -4.0 - Math.random() * 9.5;
      p.scale = 0.55 + Math.random() * 1.35;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
      p.vrx = (Math.random() - 0.5) * 12;
      p.vry = (Math.random() - 0.5) * 12;
      shardMesh.setColorAt(idx, _col);
    }
    if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  }

  function stampTrail(x, y, z, radius) {
    const t = trail[trailCursor];
    trailCursor = (trailCursor + 1) % TRAIL_MAX;
    t.life = 2.4;
    t.x = x;
    t.y = y + 0.04;
    t.z = z;
    t.radius = radius * 0.96;
  }

  function update(dt, anchorX, anchorY, anchorZ) {
    // Update snow spray
    for (let i = 0; i < SPRAY_MAX; i++) {
      const p = spray[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 14.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += 5 * dt;
        p.ry += 4 * dt;
        const frac = Math.max(0, p.life / p.maxLife);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rx, p.ry, 0);
        _dummy.scale.setScalar(p.scale * frac);
      } else {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      sprayMesh.setMatrixAt(i, _dummy.matrix);
    }
    sprayMesh.instanceMatrix.needsUpdate = true;

    // Update shattering shards
    for (let i = 0; i < SHARD_MAX; i++) {
      const p = shards[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 19.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        const frac = Math.max(0, p.life / p.maxLife);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rx, p.ry, 0);
        _dummy.scale.setScalar(p.scale * (0.35 + frac * 0.65));
      } else {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      shardMesh.setMatrixAt(i, _dummy.matrix);
    }
    shardMesh.instanceMatrix.needsUpdate = true;

    // Update carved snow wake trail
    for (let i = 0; i < TRAIL_MAX; i++) {
      const t = trail[i];
      if (t.life > 0) {
        t.life -= dt;
        const s = t.radius * Math.min(1, t.life * 0.9);
        _dummy.position.set(t.x, t.y, t.z);
        _dummy.rotation.set(-0.115, 0, 0);
        _dummy.scale.set(s, 1, s * 1.45);
      } else {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      trailMesh.setMatrixAt(i, _dummy.matrix);
    }
    trailMesh.instanceMatrix.needsUpdate = true;

    // Wrap ambient alpine snowfall seamlessly around the active viewport anchor
    const posArr = flakeGeo.attributes.position.array;
    for (let i = 0; i < FLAKE_COUNT; i++) {
      const idx = i * 3;
      posArr[idx + 1] -= flakeVel[i] * dt;
      posArr[idx] += Math.sin(posArr[idx + 1] * 0.5 + i) * 0.8 * dt;

      if (posArr[idx + 1] < anchorY - 4) posArr[idx + 1] = anchorY + 22;
      if (posArr[idx + 1] > anchorY + 25) posArr[idx + 1] = anchorY - 2;
      if (posArr[idx] < anchorX - 32) posArr[idx] += 64;
      if (posArr[idx] > anchorX + 32) posArr[idx] -= 64;
      if (posArr[idx + 2] < anchorZ - 42) posArr[idx + 2] += 76;
      if (posArr[idx + 2] > anchorZ + 34) posArr[idx + 2] -= 76;
    }
    flakeGeo.attributes.position.needsUpdate = true;
  }

  function reset() {
    for (let i = 0; i < SPRAY_MAX; i++) spray[i].life = 0;
    for (let i = 0; i < SHARD_MAX; i++) shards[i].life = 0;
    for (let i = 0; i < TRAIL_MAX; i++) trail[i].life = 0;
  }

  return {
    emitSnowSpray,
    emitShatterBurst,
    stampTrail,
    update,
    reset,
    dispose() {
      sprayGeo.dispose();
      sprayMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      flakeGeo.dispose();
      flakeMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
    },
  };
}
