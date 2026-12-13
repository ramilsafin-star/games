import * as T from './vendor/three/three.module.min.js';
import { steps, roadPoint, makeTrack, sampleTrack } from './puzzle.mjs?v=roads8';
import {
  U,
  WORLDS,
  stdMat,
  glowMat,
  paintMat,
  surfaceMat,
  addMesh,
  addBox,
  addSphere,
  addCyl,
  makeSkyEnvironment,
  makeSkyBackdrop,
  buildWorldDiorama,
} from './scenery.mjs?v=roads8';

export const worlds = WORLDS;

export const paints = [
  ['Жёлтое такси', '#ffc821'],
  ['Коралловая', '#ff4757'],
  ['Бирюзовый кемпер', '#00cbb8'],
  ['Фиолетовая', '#9b5de5'],
  ['Синий пикап', '#2979ff'],
];

const rubber = stdMat('#181f25', 0.92, 0.01);
const glass = new T.MeshPhysicalMaterial({
  color: '#304554', roughness: 0.24, metalness: 0.22,
  clearcoat: 0.9, envMapIntensity: 1.55,
});
const steel = stdMat('#c7d1d2', 0.27, 0.64);
const roadHeight = 0.36;
const wheelGeo = new T.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2);
const puffGeo = new T.SphereGeometry(1, 8, 6);
const confettiGeo = new T.BoxGeometry(0.14, 0.03, 0.09);
const ringGeo = new T.RingGeometry(0.95, 1.18, 32).rotateX(-Math.PI / 2);
const easingOutBack = (t) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function setupLighting(scene, worldKey) {
  const isFestival = worldKey === 'festival';
  scene.add(
    new T.HemisphereLight(
      isFestival ? '#dcc6ff' : '#e5f7ff',
      isFestival ? '#362654' : '#52624e',
      isFestival ? 0.83 : 0.82,
    ),
  );
  const sun = new T.DirectionalLight(isFestival ? '#ffd1a3' : '#fff0d3', isFestival ? 1.45 : 2.15);
  sun.position.set(-15, 20, -9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 57 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  const fill = new T.DirectionalLight(isFestival ? '#8eb8ff' : '#bfe9ff', 0.28);
  fill.position.set(14, 10, 16);
  scene.add(fill);
}

const shadowG = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let shadowM;
function softShadow(g, w, d) {
  if (!shadowM) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const fade = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
    fade.addColorStop(0, 'rgba(8,22,34,.55)');
    fade.addColorStop(1, 'rgba(8,22,34,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
    shadowM = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
  const m = addMesh(g, shadowG, shadowM, 0, 0.025, 0);
  m.scale.set(w, 1, d);
}

function makeCar(variant, isFestival) {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  const wheels = [];

  const color = paints[variant % paints.length][1];
  const paint = paintMat(color);
  const dark = '#243c4a';
  const length = variant === 2 || variant === 4 ? 2.24 : 2.02;
  const half = length / 2;
  const isVan = variant === 2;
  const isPickup = variant === 4;
  const isSport = variant === 1;
  const isTaxi = variant === 0;
  const roofY = isVan ? 1.46 : 1.24;
  const cabZ = isPickup ? -0.18 : isVan ? 0 : 0.04;

  softShadow(root, 2.38, length + 0.42);

  // Main chassis
  const hull = addBox(body, 0, 0.49, 0, 1.54, 0.52, length, paint, 0.18);
  hull.castShadow = true;
  addBox(body, 0, 0.27, 0, 1.62, 0.16, length - 0.12, dark, 0.08);

  // Cabin / greenhouse
  const cabLen = isVan ? 1.56 : isPickup ? 0.94 : 1.12;
  // Four tapered sides make the windscreen read as sloped glass, rather than a black cube.
  const cabinShape = new T.BufferGeometry();
  const baseZ = cabLen / 2;
  const nose = isVan ? 0.12 : 0.26;
  cabinShape.setAttribute('position', new T.Float32BufferAttribute([
    -.67, -.27, -baseZ,  .67, -.27, -baseZ,  .67, -.27, baseZ,  -.67, -.27, baseZ,
    -.53, .25, -baseZ + nose, .53, .25, -baseZ + nose,
    .53, .25, baseZ - .11, -.53, .25, baseZ - .11,
  ], 3));
  cabinShape.setIndex([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5]);
  const facetedCabin = cabinShape.toNonIndexed();
  cabinShape.dispose();
  facetedCabin.computeVertexNormals();
  const cab = addMesh(body, facetedCabin, glass, 0, roofY - 0.27, cabZ);
  cab.userData.ownGeometry = true;
  cab.castShadow = true;
  addBox(body, 0, roofY + 0.005, cabZ + nose / 2 - 0.055, 1.12, 0.11, cabLen - nose - 0.08, isTaxi ? '#fff7dc' : paint, 0.09);

  // Hood detail
  addBox(body, 0, 0.74, -half + 0.36, 1.38, 0.22, 0.56, paint, 0.09);

  // Headlights & taillights
  const headlightMat = glowMat('#fff7c2', '#ffe97d', isFestival ? 1.6 : 0.7);
  const tailMat = glowMat('#e12d55', '#ff3b6b', isFestival ? 1.2 : 0.45);
  for (const s of [-1, 1]) {
    addBox(body, s * 0.54, 0.56, -half + 0.015, 0.26, 0.14, 0.08, headlightMat, 0.04);
    addBox(body, s * 0.55, 0.52, half - 0.015, 0.24, 0.12, 0.08, tailMat, 0.04);
    const pillar = addBox(body, s * 0.60, roofY - 0.26, cabZ + 0.12, 0.06, 0.54, 0.058, dark, 0.015);
    pillar.rotation.z = s * 0.25;
    // Side mirrors
    addBox(body, s * 0.77, 0.84, cabZ - 0.36, 0.18, 0.1, 0.18, dark, 0.04);
    // Door handles
    addBox(body, s * 0.78, 0.63, cabZ + 0.15, 0.05, 0.055, 0.18, '#f5dec2', 0.02);

    // Spinning wheel pairs
    for (const z of [-half + 0.42, half - 0.42]) {
      const wg = new T.Group();
      wg.position.set(s * 0.79, 0.3, z);
      const tire = addMesh(wg, wheelGeo, rubber, 0, 0, 0);
      tire.scale.set(0.22, 0.29, 0.29);
      tire.castShadow = true;
      const rim = addMesh(wg, wheelGeo, dark, s * 0.11, 0, 0);
      rim.scale.set(0.04, 0.172, 0.172);
      for (let spoke = 0; spoke < 5; spoke++) {
        const a = spoke * Math.PI * 2 / 5;
        const m = addBox(wg, s * 0.133, Math.sin(a) * 0.102, Math.cos(a) * 0.102, 0.03, 0.043, 0.13, steel);
        m.rotation.x = -a;
      }
      const hub = addMesh(wg, wheelGeo, dark, s * 0.132, 0, 0);
      hub.scale.set(0.02, 0.07, 0.07);
      root.add(wg);
      wheels.push(wg);
    }
  }

  // Bumpers / grille
  addBox(body, 0, 0.35, -half + 0.01, 0.62, 0.12, 0.05, dark, 0.025);
  addBox(body, 0, 0.34, half - 0.01, 0.48, 0.12, 0.05, '#f9edc9', 0.02);
  addBox(body, 0, 0.34, half + 0.018, 0.28, 0.045, 0.01, dark, 0.005);
  for (const y of [0.32, 0.36, 0.40]) addBox(body, 0, y, -half - 0.017, 0.54, 0.012, 0.012, steel);

  // Per-variant personality
  if (isTaxi) {
    // Taxi roof sign + side checkers
    addBox(body, 0, roofY + 0.17, cabZ, 0.56, 0.16, 0.24, glowMat('#fff6b3', '#ffd54f', 1.1), 0.05);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        addBox(body, s * 0.775, 0.59, -0.46 + i * 0.3, 0.03, 0.1, 0.14, i % 2 ? '#233846' : '#fff8de');
      }
    }
  } else if (isSport) {
    // Racing twin white stripes & rear wing
    for (const s of [-0.22, 0.22]) {
      addBox(body, s, 0.86, -half + 0.34, 0.13, 0.03, 0.48, '#fff7e6');
    }
    for (const s of [-0.46, 0.46]) addBox(body, s, 0.8, half - 0.22, 0.09, 0.22, 0.1, dark);
    addBox(body, 0, 0.92, half - 0.2, 1.44, 0.08, 0.22, paint, 0.03).castShadow = true;
  } else if (isVan) {
    // Camper roof rack & colorful luggage
    addBox(body, 0, roofY + 0.11, 0.05, 1.04, 0.05, 1.12, '#eef2f5', 0.02);
    addBox(body, -0.22, roofY + 0.22, 0.1, 0.44, 0.18, 0.54, '#ffb74d', 0.05);
    addBox(body, 0.24, roofY + 0.21, -0.1, 0.4, 0.16, 0.72, '#ff7043', 0.05);
  } else if (isPickup) {
    // Pickup cargo bed with colorful crates
    addBox(body, 0, 0.54, 0.58, 1.38, 0.22, 0.78, dark, 0.05);
    addBox(body, -0.26, 0.76, 0.56, 0.48, 0.34, 0.48, '#ffca28', 0.05).castShadow = true;
    addBox(body, 0.28, 0.72, 0.62, 0.44, 0.28, 0.44, '#66bb6a', 0.05).castShadow = true;
  } else {
    // Cute compact roof badge
    addBox(body, 0, roofY + 0.09, cabZ, 0.68, 0.05, 0.52, '#fff5e4', 0.02);
  }

  root.userData = { wheels, body };
  return root;
}

const strips = new Map();
function strip(sides, halfWidth, offset = 0, start = 0, end = 1) {
  const key = [...sides, halfWidth, offset, start, end].join('/');
  if (strips.has(key)) return strips.get(key);
  const pts = [];
  const idx = [];
  const uvs = [];
  const slices = 28;
  for (let i = 0; i <= slices; i++) {
    const t = start + ((end - start) * i) / slices;
    const [x, z] = roadPoint(sides, t);
    const a = roadPoint(sides, Math.max(0, t - 0.004));
    const b = roadPoint(sides, Math.min(1, t + 0.004));
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    for (const edge of [offset - halfWidth, offset + halfWidth]) {
      const px = x * U - (dz / len) * edge;
      const pz = z * U + (dx / len) * edge;
      pts.push(px, 0, pz);
      uvs.push(px / U + 0.5, pz / U + 0.5);
    }
    if (i > 0) {
      const j = i * 2;
      idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  strips.set(key, geo);
  return geo;
}

function buildRoadSurface(g, sides, theme) {
  addMesh(g, strip(sides, 1.015), stdMat(theme.tileSkirt), 0, 0.285, 0).receiveShadow = true;
  const curb = addMesh(g, strip(sides, 0.97), surfaceMat('stone', theme.curb), 0, 0.306, 0);
  curb.receiveShadow = true;
  const asphalt = addMesh(g, strip(sides, 0.88), surfaceMat('asphalt', theme.street), 0, 0.322, 0);
  asphalt.receiveShadow = true;

  for (const edge of [-0.80, 0.80]) {
    addMesh(g, strip(sides, 0.017, edge), '#f4e3be', 0, 0.328, 0);
  }
  for (const t of [0.09, 0.40, 0.71]) {
    addMesh(g, strip(sides, 0.027, 0, t, t + 0.14), theme.dash, 0, 0.332, 0);
  }

  // Roadside route indicator studs (lit up when connected from start)
  const studs = [];
  for (const t of [0.24, 0.5, 0.76]) {
    const [rx, rz] = roadPoint(sides, t);
    const a = roadPoint(sides, Math.max(0, t - 0.01));
    const b = roadPoint(sides, Math.min(1, t + 0.01));
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    for (const s of [-0.91, 0.91]) {
      const sx = rx * U - (dz / len) * s;
      const sz = rz * U + (dx / len) * s;
      const stud = addBox(g, sx, 0.342, sz, 0.11, 0.055, 0.11, '#7a8a8f', 0.025);
      studs.push(stud);
    }
  }
  return studs;
}

function checkerStrip(g, x, y, z, w, h, d) {
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 2; j++) {
      addBox(
        g,
        x + ((i - 2.5) * w) / 6,
        y + ((j - 0.5) * h) / 2,
        z,
        w / 6,
        h / 2,
        d,
        (i + j) % 2 ? '#20374a' : '#fff7dc',
      );
    }
  }
}

let flagFabric;
function clothMaterial() {
  if (flagFabric) return flagFabric;
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#f5edd6' : '#243647';
      ctx.fillRect(col * 24, row * 24, 24, 24);
    }
  }
  ctx.fillStyle = 'rgba(255,244,218,.36)';
  for (let x = 4; x < 118; x += 5) {
    ctx.fillRect(x, 2, 2, 1);
    ctx.fillRect(x, 69, 2, 1);
  }
  ctx.fillStyle = '#bf9c64';
  ctx.fillRect(117, 0, 3, 72);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  flagFabric = new T.MeshStandardMaterial({map: texture, side: T.DoubleSide, roughness: 0.88});
  return flagFabric;
}

function buildCheckeredCloth(parent) {
  const geo = new T.PlaneGeometry(0.82, 0.43, 16, 5);
  geo.translate(-0.41, 0, 0);
  const pos = geo.getAttribute('position');
  pos.setUsage(T.DynamicDrawUsage);
  const base = pos.array.slice();
  const mesh = addMesh(parent, geo, clothMaterial(), 0, 1.24, 0);
  mesh.userData.ownGeometry = true;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const shape = (time, soft) => {
    for (let i = 0; i < pos.count; i++) {
      const x = base[3 * i], y = base[3 * i + 1], span = -x / 0.82;
      const wind = soft ? 0 : time * 6.1;
      const wave = span * (0.12 * Math.sin(wind - span * 9.5 + y * 3.2)
        + 0.035 * Math.sin(wind * 1.6 - span * 15));
      pos.setXYZ(i, x + Math.abs(wave) * 0.16, y - 0.07 * span * span + 0.24 * wave, wave);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  shape(0, true);
  let fixed = true;
  return (time, soft) => {
    if (!soft || !fixed) shape(time, soft);
    fixed = soft;
  };
}

function finishBoard(gate, carCount) {
  const parent = new T.Group();
  parent.name = 'Convoy arrival board';
  parent.position.set(0, 1.77, -0.45);
  gate.add(parent);
  const span = 0.35 * carCount + 0.18;
  addBox(parent, 0, 0, 0, span, 0.25, 0.33, paintMat('#e8ac48'), 0.055).castShadow = true;
  const points = [];
  for (const sign of [-1, 1]) {
    addBox(parent, 0, 0, sign * 0.169, span - 0.10, 0.17, 0.034, '#37525b', 0.024);
    for (let i = 0; i < carCount; i++) {
      const x = (i - (carCount - 1) / 2) * 0.35;
      const cap = new T.MeshStandardMaterial({ color: '#607685', emissive: '#000000', emissiveIntensity: 0, roughness: 0.33 });
      const lamp = addSphere(parent, x, 0, sign * 0.192, 0.064, 0.061, 0.032, cap);
      lamp.name = 'Finish arrival light';
      lamp.userData.ownMaterial = true;
      points.push({ lamp, i });
    }
  }
  const empty = new T.Color('#667a84'), ready = new T.Color('#84cacf'), full = new T.Color('#b6ff78');
  const cool = new T.Color('#267179'), green = new T.Color('#3cff70');
  let readyState, arrivedState = 0, changed = -10;
  return {
    parent,
    points,
    arrive(n, t) { arrivedState = n; changed = t; },
    ready(on) { readyState = on; },
    update(t, reduced) {
      const pulse = reduced ? 0 : Math.max(0, 1 - (t - changed) * 2.85);
      for (const { lamp, i } of points) {
        const filled = i < arrivedState, just = i === arrivedState - 1 ? pulse : 0;
        lamp.material.color.copy(filled ? full : readyState ? ready : empty);
        lamp.material.emissive.copy(filled ? green : cool);
        lamp.material.emissiveIntensity = filled ? 0.64 + just * 0.66 : readyState ? 0.16 : 0;
        lamp.scale.z = 0.032 * (1 + 0.12 * just);
      }
    },
  };
}

function buildTerminal(g, tile, theme, carCount) {
  const side = tile.sides[0];
  const finish = tile.kind === 'finish';
  const gate = new T.Group();
  g.add(gate);
  gate.rotation.y = (-side * Math.PI) / 2;

  if (!finish) {
    // START PLAZA & EXIT ARCHWAY: placed near the exit edge (z = -1.24) so all 5 cars park cleanly behind!
    addBox(gate, 0, 0.295, 0.22, 1.9, 0.06, 2.35, surfaceMat('asphalt', theme.street), 0.08).receiveShadow = true;
    addBox(gate, 0, 0.33, -1.04, 1.66, 0.02, 0.08, '#fff2ca');
    for (const s of [-1.14, 1.14]) {
      addBox(gate, s, 0.85, -1.22, 0.18, 1.14, 0.2, '#2ca89e', 0.05).castShadow = true;
      addBox(gate, s, 0.36, -1.22, 0.32, 0.22, 0.34, theme.curb, 0.05);
    }
    const header = addBox(gate, 0, 1.48, -1.22, 2.48, 0.34, 0.28, paintMat('#178f89'), 0.09);
    header.castShadow = true;
    addBox(gate, 0, 1.67, -1.22, 2.34, 0.08, 0.22, '#ffd147', 0.03);
    // Traffic lights on start arch (turns green when complete!)
    const lampObjs = [];
    for (const [idx, sx] of [-0.46, 0, 0.46].entries()) {
      const front = addSphere(
        gate,
        sx,
        1.48,
        -1.08,
        0.1,
        0.1,
        0.05,
        idx === 0 ? glowMat('#ff7043', '#ff5722', 1.2) : stdMat('#274745'),
      );
      const back = addSphere(
        gate,
        sx,
        1.48,
        -1.36,
        0.1,
        0.1,
        0.05,
        idx === 0 ? glowMat('#ff7043', '#ff5722', 1.2) : stdMat('#274745'),
      );
      lampObjs.push({ front, back });
    }
    return { kind: 'start', gate, lampObjs };
  }

  // FINISH ARCHWAY & VICTORY PAD
  addBox(gate, 0, 0.295, 0.15, 1.9, 0.06, 2.2, surfaceMat('asphalt', theme.street), 0.08).receiveShadow = true;
  // Checkered road line at center entrance
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 2; j++) {
      addBox(
        gate,
        (i - 2.5) * 0.24,
        0.335,
        -0.55 + j * 0.22,
        0.24,
        0.03,
        0.22,
        (i + j) % 2 ? '#1e3445' : '#fff8df',
      );
    }
  }

  for (const s of [-1.14, 1.14]) {
    addBox(gate, s, 0.88, -0.45, 0.18, 1.2, 0.22, '#f5a63d', 0.05).castShadow = true;
    addBox(gate, s, 0.36, -0.45, 0.32, 0.22, 0.34, theme.curb, 0.05);
  }
  const arch = addBox(gate, 0, 1.54, -0.45, 2.48, 0.36, 0.26, paintMat('#f5a531'), 0.09);
  arch.castShadow = true;
  checkerStrip(gate, 0, 1.54, -0.31, 2.1, 0.26, 0.025);
  checkerStrip(gate, 0, 1.54, -0.59, 2.1, 0.26, 0.025);

  const arrivalBoard = finishBoard(gate, carCount);
  // Spinning golden trophy gem on top of finish arch
  const trophy = addBox(gate, 0, 2.05, -0.45, 0.24, 0.24, 0.24, glowMat('#ffe247', '#ffb703', 1.2), 0.04);
  trophy.rotation.set(Math.PI / 4, Math.PI / 4, 0);

  // Cute trophy / flag pole behind finish line
  const flag = new T.Group();
  flag.position.set(1.12, 0.28, 0.42);
  flag.rotation.y = (side * Math.PI) / 2;
  addCyl(flag, 0, 0.72, 0, 0.04, 0.045, 1.44, '#7d5b42').castShadow = true;
  const animateFlag = buildCheckeredCloth(flag);
  addSphere(flag, 0, 1.46, 0, 0.062, 0.062, 0.062, stdMat('#e6ad58', 0.32, 0.34));
  gate.add(flag);

  // Barrier arm that lifts when route is ready!
  const barrierPivot = new T.Group();
  barrierPivot.position.set(-1.05, 0.72, -0.25);
  for (let i = 0; i < 6; i++) {
    addBox(
      barrierPivot,
      0.18 + i * 0.32,
      0,
      0,
      0.32,
      0.09,
      0.08,
      i % 2 ? '#ffffff' : '#ef5350',
      0.02,
    ).castShadow = true;
  }
  gate.add(barrierPivot);

  return { kind: 'finish', gate, animateFlag, barrierPivot, trophy, arrivalBoard };
}

export class TrafficScene {
  constructor(canvas, onProject) {
    this.canvas = canvas;
    this.onProject = onProject;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(32, 1, 0.5, 220);
    this.root = new T.Group();
    this.fxGroup = new T.Group();
    this.scene.add(this.root);
    this.scene.add(this.fxGroup);

    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.envCache = new Map();
    this.bgCache = new Map();
    this.animatedProps = [];
    this.particles = [];
    this.ripples = [];
    this.routeComplete = false;
    this.routeTrack = null;
    this.routeOrb = null;
    this.hintedId = null;
    this.lastTime = performance.now();

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  position(t) {
    return [(t.x - (this.level.width - 1) / 2) * U, (t.z - (this.level.height - 1) / 2) * U];
  }

  load(level, route = []) {
    this.level = level;
    this.ride = null;
    this.tiles = new Map();
    this.terminals = [];
    for (const r of this.ripples) r.mesh.material.dispose();
    for (const p of this.particles) if (p.puff) p.mesh.material.dispose();
    this.particles = [];
    this.ripples = [];
    this.fxGroup.clear();
    this.routeOrb = addSphere(this.fxGroup, 0, -10, 0, 0.14, 0.08, 0.14, glowMat('#fff380', '#ffc300', 1.9));
    this.routeOrb.visible = false;
    this.root.traverse((m) => {
      if (m.isInstancedMesh) m.dispose();
      if (m.userData.ownGeometry) m.geometry.dispose();
      if (m.userData.ownMaterial) m.material.dispose();
    });
    this.root.clear();

    // Clear previous lights from scene (keep root & fxGroup)
    for (const child of [...this.scene.children]) {
      if (child !== this.root && child !== this.fxGroup) this.scene.remove(child);
    }

    const worldKey = level.world || 'city';
    const theme = WORLDS[worldKey] || WORLDS.city;
    if (!this.envCache.has(worldKey)) this.envCache.set(worldKey, makeSkyEnvironment(this.renderer, worldKey));
    if (!this.bgCache.has(worldKey)) this.bgCache.set(worldKey, makeSkyBackdrop(worldKey));
    this.scene.environment = this.envCache.get(worldKey);
    this.scene.background = this.bgCache.get(worldKey);
    this.scene.fog = new T.Fog(theme.fogColor, 34, 92);

    setupLighting(this.scene, worldKey);
    this.animatedProps = buildWorldDiorama(this.root, level, (t) => this.position(t));

    const isFestival = worldKey === 'festival';

    for (const tile of level.tiles) {
      const base = new T.Group();
      const turn = new T.Group();
      const [x, z] = this.position(tile);
      base.position.set(x, 0, z);
      base.add(turn);
      this.root.add(base);

      // Fixed dark foot below the moving cast slab keeps a contact shadow
      // and makes the tiles read as separate physical pieces when they turn.
      addBox(base, 0, -0.084, 0, U - 0.23, 0.14, U - 0.23, theme.tileSkirt, 0.045).receiveShadow = true;
      const skirt = addBox(turn, 0, 0.04, 0, U - 0.065, 0.22, U - 0.065, surfaceMat('stone', theme.tileSkirt), 0.055);
      skirt.receiveShadow = true;
      skirt.castShadow = true;

      if (tile.movable) {
        // Warm turntable rim for movable tiles
        const rim = addBox(turn, 0, 0.145, 0, U - 0.14, 0.16, U - 0.14, theme.turntableRim, 0.12);
        rim.receiveShadow = true;
        rim.castShadow = true;
        const pad = addBox(turn, 0, 0.185, 0, U - 0.17, 0.14, U - 0.17, surfaceMat('stone', theme.tileMovable), 0.05);
        pad.receiveShadow = true;
        // Tactile corner pegs on movable tiles
        for (const sx of [-1.18, 1.18]) {
          for (const sz of [-1.18, 1.18]) {
            addSphere(turn, sx, 0.25, sz, 0.055, 0.035, 0.055, theme.accent);
          }
        }
      } else {
        const pad = addBox(turn, 0, 0.165, 0, U - 0.085, 0.17, U - 0.085, surfaceMat('stone', theme.tileFixed), 0.055);
        pad.receiveShadow = true;
      }

      const ends = tile.kind === 'road' ? tile.sides : [null, tile.sides[0]];
      const studs = buildRoadSurface(turn, ends, theme);

      let term = null;
      if (tile.kind !== 'road') {
        term = buildTerminal(base, tile, theme, level.cars);
        this.terminals.push(term);
      }

      // 3D subtle hint ring (only visible when this tile is guided/hinted)
      const hintRing = new T.Mesh(
        ringGeo,
        new T.MeshBasicMaterial({ color: '#ffe55c', transparent: true, opacity: 0 }),
      );
      hintRing.userData.ownMaterial = true;
      hintRing.position.set(0, 0.355, 0);
      hintRing.scale.setScalar(1.08);
      base.add(hintRing);

      turn.rotation.y = (-tile.initial * Math.PI) / 2;
      this.tiles.set(tile.id, {
        base,
        turn,
        studs,
        hintRing,
        from: turn.rotation.y,
        target: turn.rotation.y,
        start: 0,
      });
    }

    const carScale = level.cars >= 4 ? 0.37 : 0.42;
    this.cars = Array.from({ length: level.cars }, (_, i) => {
      const car = makeCar(i, isFestival);
      car.scale.setScalar(carScale);
      this.root.add(car);
      this.park(car, i, level.cars);
      return car;
    });

    this.updateRoute(route, false);
    this.resize();
  }

  park(car, i, total) {
    const start = this.level.tiles[0];
    const [x, z] = this.position(start);
    const [dx, dz] = steps[start.sides[0]];
    let sideways = 0;
    let back = 0;

    if (total <= 3) {
      sideways = i === 0 ? 0 : i === 1 ? -0.45 : 0.45;
      back = i === 0 ? -0.24 : 0.66;
    } else if (total === 4) {
      sideways = i % 2 === 0 ? -0.44 : 0.44;
      back = i < 2 ? -0.28 : 0.64;
    } else {
      if (i === 0) {
        sideways = 0;
        back = -0.46;
      } else if (i < 3) {
        sideways = i === 1 ? -0.42 : 0.42;
        back = 0.32;
      } else {
        sideways = i === 3 ? -0.42 : 0.42;
        back = 1.1;
      }
    }

    car.position.set(x - dx * back - dz * sideways, roadHeight, z - dz * back + dx * sideways);
    car.rotation.y = Math.atan2(-dx, -dz);
    car.userData.prevAngle = car.rotation.y;
  }

  setHint(id) {
    this.hintedId = id;
    if (!this.tiles) return;
    for (const [tid, t] of this.tiles.entries()) {
      t.hintRing.material.opacity = tid === id ? 0.85 : 0;
    }
  }

  updateRoute(route = [], complete = false) {
    this.routeComplete = complete;
    this.routeTrack = !complete && route.length > 1 ? makeTrack(route) : null;
    if (this.routeOrb) this.routeOrb.visible = !!this.routeTrack;
    const connected = new Set(route.map((r) => r.id));
    if (this.tiles) {
      for (const [id, t] of this.tiles.entries()) {
        const active = connected.has(id);
        const mat = active
          ? glowMat(complete ? '#4dff88' : '#ffe45e', complete ? '#1ce668' : '#ffb703', complete ? 1.6 : 1.05)
          : stdMat('#647882');
        for (const stud of t.studs) stud.material = mat;
      }
    }
    for (const term of this.terminals || []) {
      if (term.kind === 'finish') term.arrivalBoard.ready(complete);
      if (term.kind === 'start') {
        const colors = complete
          ? [stdMat('#274745'), stdMat('#274745'), glowMat('#6eff8a', '#1ef052', 1.8)]
          : [glowMat('#ff6b4a', '#ff4022', 1.4), stdMat('#274745'), stdMat('#274745')];
        term.lampObjs.forEach((pair, idx) => {
          const mat = colors[idx % 3];
          pair.front.material = mat;
          pair.back.material = mat;
        });
      }
    }
  }

  tapPulse(id, snapConnected = false) {
    const t = this.tiles?.get(id);
    if (!t) return;
    const m = new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({
        color: snapConnected ? '#7aff9e' : '#fff480',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    m.position.set(t.base.position.x, 0.37, t.base.position.z);
    m.scale.setScalar(0.55);
    this.fxGroup.add(m);
    this.ripples.push({ mesh: m, age: 0, dur: 0.4 });
    if (snapConnected) {
      this.spawnConfetti(t.base.position.x, 0.25, t.base.position.z, 10);
    }
  }

  rotate(id, count, snapConnected = false) {
    const t = this.tiles.get(id);
    t.from = t.turn.rotation.y;
    t.target = (-count * Math.PI) / 2;
    t.start = performance.now();
    if (!this.reduced.matches) this.tapPulse(id, snapConnected);
  }

  spawnConfetti(x, y, z, count = 26) {
    const palette = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff99c8'];
    for (let i = 0; i < count; i++) {
      const m = new T.Mesh(confettiGeo, stdMat(palette[i % palette.length], 0.4));
      m.position.set(x + (Math.random() - 0.5) * 0.8, y + 0.5, z + (Math.random() - 0.5) * 0.8);
      this.fxGroup.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 3.4 + Math.random() * 3.2,
        vz: Math.sin(ang) * spd,
        vrx: (Math.random() - 0.5) * 10,
        vry: (Math.random() - 0.5) * 10,
        gravity: 8.5,
        age: 0,
        life: 1.5 + Math.random() * 0.6,
      });
    }
  }

  spawnPuff(x, y, z) {
    if (this.particles.length > 75) return;
    const m = new T.Mesh(
      puffGeo,
      new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(0.08);
    this.fxGroup.add(m);
    this.particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 0.3,
      vy: 0.55 + Math.random() * 0.35,
      vz: (Math.random() - 0.5) * 0.3,
      vrx: 0,
      vry: 0,
      gravity: -0.2,
      puff: true,
      age: 0,
      life: 0.48,
    });
  }

  resize() {
    if (!this.level) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);

    const cam = this.camera;
    const aspect = w / h;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();

    const headerEl = document.querySelector('header');
    const headerBot = headerEl ? headerEl.getBoundingClientRect().bottom : 58;
    const margin = w < 700 ? 10 : 20;
    const top = Math.max(h < 450 ? 54 : 68, headerBot + 8);
    const bottom = h < 450 ? 8 : 16;

    const availLeft = -1 + (2 * margin) / w;
    const availRight = 1 - (2 * margin) / w;
    const availTop = 1 - (2 * top) / h;
    const availBot = -1 + (2 * bottom) / h;
    const ndcX0 = (availLeft + availRight) / 2;
    const ndcY0 = (availTop + availBot) / 2;
    const halfW = (availRight - availLeft) / 2;
    const halfH = (availTop - availBot) / 2;

    const corners = [];
    for (const t of this.level.tiles) {
      const [x, z] = this.position(t);
      const r = U * 0.51;
      for (const dx of [-r, r]) {
        for (const dz of [-r, r]) {
          corners.push(new T.Vector3(x + dx, 0.04, z + dz));
          corners.push(new T.Vector3(x + dx, 0.38, z + dz));
        }
      }
      if (t.kind === 'finish' || t.kind === 'start') {
        corners.push(new T.Vector3(x, 1.9, z));
      }
    }

    const boxCenter = new T.Vector3();
    for (const c of corners) boxCenter.add(c);
    boxCenter.divideScalar(corners.length || 1);
    boxCenter.y = 0.35;

    const swap = this.level.width > this.level.height;
    const across = (aspect >= 1) !== swap;
    const tanHalfFov = Math.tan(T.MathUtils.degToRad(cam.fov / 2));

    let best = null;
    for (const delta of [-0.14, 0.14, -0.07, 0.07]) {
      let angle = (across ? Math.PI / 2 : 0) + delta;
      const a = this.level.tiles[0];
      const b = this.level.tiles.at(-1);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      if (
        aspect >= 1
          ? dx * Math.cos(angle) - dz * Math.sin(angle) < 0
          : dx * Math.sin(angle) + dz * Math.cos(angle) > 0
      ) {
        angle += Math.PI;
      }

      const dir = new T.Vector3(Math.sin(angle) * 0.64, 1.0, Math.cos(angle) * 0.64).normalize();
      const forward = dir.clone().negate();
      const right = new T.Vector3().crossVectors(forward, new T.Vector3(0, 1, 0)).normalize();
      const camUp = new T.Vector3().crossVectors(right, forward).normalize();

      const evalDist = (dist) => {
        let target = boxCenter.clone();
        let bounds;
        for (let iter = 0; iter < 3; iter++) {
          cam.position.copy(target).addScaledVector(dir, dist);
          cam.lookAt(target);
          cam.updateMatrixWorld();
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          for (const c of corners) {
            const p = c.clone().project(cam);
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          bounds = { minX, maxX, minY, maxY };
          const errX = (minX + maxX) / 2 - ndcX0;
          const errY = (minY + maxY) / 2 - ndcY0;
          target.addScaledVector(right, errX * dist * tanHalfFov * aspect);
          target.addScaledVector(camUp, errY * dist * tanHalfFov);
        }
        cam.position.copy(target).addScaledVector(dir, dist);
        cam.lookAt(target);
        cam.updateMatrixWorld();
        let minX = Infinity,
          maxX = -Infinity,
          minY = Infinity,
          maxY = -Infinity;
        for (const c of corners) {
          const p = c.clone().project(cam);
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const fits =
          maxX - minX <= halfW * 2 &&
          maxY - minY <= halfH * 2 &&
          minX >= availLeft &&
          maxX <= availRight &&
          minY >= availBot &&
          maxY <= availTop;
        return { fits, target, span: Math.max((maxX - minX) / (halfW * 2), (maxY - minY) / (halfH * 2)) };
      };

      let lo = 6;
      let hi = 110;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        if (evalDist(mid).fits) hi = mid;
        else lo = mid;
      }
      const dist = hi * 1.035;
      const res = evalDist(dist);
      if (!best || dist < best.dist) {
        best = { dist, dir, target: res.target };
      }
    }

    cam.position.copy(best.target).addScaledVector(best.dir, best.dist);
    cam.lookAt(best.target);
    cam.updateMatrixWorld();

    const px = (x, y, z) => {
      const v = new T.Vector3(x, y, z).project(cam);
      return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2];
    };
    this.onProject(
      this.level.tiles.map((tile) => {
        const [x, z] = this.position(tile);
        const r = U * 0.49;
        return {
          id: tile.id,
          points: [
            [-r, -r],
            [r, -r],
            [r, r],
            [-r, r],
          ].map(([a, b]) => px(x + a, 0.34, z + b)),
          center: px(x, 0.34, z),
        };
      }),
    );
  }

  drive(route, arrive, done) {
    const track = makeTrack(route);
    this.ride = {
      track,
      length: track.at(-1).d,
      start: performance.now() + 260,
      arrive,
      done,
      arrived: 0,
      parked: this.cars.map((c) => c.position.clone()),
      puffTimers: this.cars.map(() => 0),
    };
  }

  frame(now) {
    requestAnimationFrame(this.frame);
    if (!this.level) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const tSec = now / 1000;
    const reduced = this.reduced.matches;

    // Animated world props (boats, lighthouse beam, lanterns, water foam)
    if (!reduced) {
      for (const fn of this.animatedProps) fn(tSec);
    }

    // Hint ring gentle pulse & finish barrier lift
    if (this.hintedId && this.tiles?.has(this.hintedId)) {
      const hr = this.tiles.get(this.hintedId).hintRing;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 5.2);
      hr.material.opacity = 0.45 + pulse * 0.45;
      hr.scale.setScalar(1.03 + pulse * 0.08);
    }

    for (const term of this.terminals || []) {
      if (term.kind === 'finish') {
        term.arrivalBoard.update(tSec, reduced);
        term.animateFlag(tSec, reduced);
        if (term.trophy && !reduced) {
          term.trophy.rotation.y = tSec * 2.2;
        }
        if (term.barrierPivot) {
          const targetRot = this.routeComplete ? 1.15 : 0;
          term.barrierPivot.rotation.z += (targetRot - term.barrierPivot.rotation.z) * Math.min(1, dt * 10);
        }
      }
    }

    // Gliding route pulse orb showing connected road path from Start
    if (this.routeOrb && this.routeTrack && !this.ride && !reduced) {
      const len = this.routeTrack.at(-1).d;
      if (len > 0.2) {
        this.routeOrb.visible = true;
        const d = (tSec * 2.4) % len;
        const pos = sampleTrack(this.routeTrack, d);
        const [rx, rz] = this.position(pos);
        this.routeOrb.position.set(rx, roadHeight + 0.05, rz);
      } else {
        this.routeOrb.visible = false;
      }
    } else if (this.routeOrb) {
      this.routeOrb.visible = false;
    }

    // Tile rotation spring
    for (const t of this.tiles.values()) {
      if (t.turn.rotation.y === t.target && t.turn.position.y === 0) continue;
      const f = reduced ? 1 : Math.min(1, (now - t.start) / 230);
      t.turn.rotation.y = f === 1 ? t.target : t.from + (t.target - t.from) * easingOutBack(f);
      t.turn.position.y = f === 1 ? 0 : 0.18 * Math.sin(f * Math.PI);
    }

    // Tap ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      const p = Math.min(1, r.age / r.dur);
      r.mesh.scale.setScalar(0.55 + p * 0.9);
      r.mesh.material.opacity = 0.9 * (1 - p);
      if (p >= 1) {
        this.fxGroup.remove(r.mesh);
        r.mesh.material.dispose();
        this.ripples.splice(i, 1);
      }
    }

    // Particles (exhaust puffs & confetti)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.fxGroup.remove(p.mesh);
        if (p.puff) p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.vrx * dt;
      p.mesh.rotation.y += p.vry * dt;
      if (p.puff) {
        const k = p.age / p.life;
        p.mesh.scale.setScalar(0.08 + k * 0.14);
        p.mesh.material.opacity = 0.52 * (1 - k);
      }
    }

    // Convoy driving animation
    if (this.ride) {
      const { track, length, start, parked, puffTimers } = this.ride;
      const speed = 1.83;
      const elapsed = Math.max(0, (now - start) / 1000);
      const accelTime = 0.48;
      const motion = touchdown => touchdown < accelTime
        ? speed * touchdown * touchdown / (2 * accelTime)
        : speed * (touchdown - accelTime / 2);
      for (const [i, car] of this.cars.entries()) {
        if (now < start) continue;
        const movementTime = elapsed - i * (reduced ? 0.10 : 0.36);
        if (movementTime < 0) continue;
        const travel = reduced ? movementTime * 7 : motion(movementTime);
        if (travel < 0 || !car.visible) continue;
        if (travel >= length) {
          car.visible = false;
          this.ride.arrive(++this.ride.arrived);
          this.terminals.find(term => term.kind === 'finish')?.arrivalBoard.arrive(this.ride.arrived, tSec);
          if (this.ride.arrived === 1 || this.ride.arrived === this.cars.length) {
            const endTile = this.level.tiles.at(-1);
            const [fx, fz] = this.position(endTile);
            if (!reduced) this.spawnConfetti(fx, 0.85, fz, this.ride.arrived === this.cars.length ? 36 : 16);
          }
          continue;
        }
        const pos = sampleTrack(track, travel);
        const [x, z] = this.position(pos);
        const [sx, sz] = this.position(track[0]);
        const merge = Math.max(0, 1 - travel / 0.35);
        car.position.set(x + (parked[i].x - sx) * merge, roadHeight, z + (parked[i].z - sz) * merge);

        // Smooth angular turn + gentle lean + wheel spin
        let dAng = pos.angle - (car.userData.prevAngle ?? pos.angle);
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        car.rotation.y = pos.angle;
        car.userData.prevAngle = pos.angle;

        if (!reduced && car.userData.body) {
          car.userData.body.position.y = Math.abs(Math.sin(travel * 14)) * 0.028;
          const targetRoll = Math.max(-0.14, Math.min(0.14, dAng * 2.2));
          car.userData.body.rotation.z += (targetRoll - car.userData.body.rotation.z) * Math.min(1, dt * 12);
        }
        for (const w of car.userData.wheels || []) {
          // Track distances are in grid cells; the wheel's scaled radius is in world units.
          const prevTime = Math.max(0, movementTime - dt);
          const roll = reduced ? (movementTime - prevTime) * 7 : travel - motion(prevTime);
          w.rotation.x -= (roll * U) / (0.29 * car.scale.x);
        }

        if (!reduced && now - puffTimers[i] > 170) {
          puffTimers[i] = now;
          const bx = car.position.x + Math.sin(pos.angle) * 0.45;
          const bz = car.position.z + Math.cos(pos.angle) * 0.45;
          this.spawnPuff(bx, roadHeight + 0.16, bz);
        }
      }
      if (this.ride.arrived === this.cars.length) {
        const finish = this.ride.done;
        this.ride = null;
        finish();
      }
    } else if (!reduced) {
      // Tiny cheerful idle bob for parked cars before launch
      for (const [i, car] of this.cars.entries()) {
        if (car.visible && car.userData.body) {
          car.userData.body.position.y = Math.sin(tSec * 4.5 + i * 1.1) * 0.012;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
