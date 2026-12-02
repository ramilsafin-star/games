import * as T from './vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';

export const U = 3;

export const WORLDS = {
  city: {
    name: 'Солнечный квартал',
    skyTop: '#4bbcf5',
    skyHorizon: '#c5f2e8',
    fogColor: '#b7ecde',
    ground: '#63b856',
    groundDeep: '#48933f',
    tileFixed: '#82cf65',
    tileMovable: '#b4e879',
    tileSkirt: '#4e8c45',
    turntableRim: '#fff0c2',
    street: '#3b4a59',
    curb: '#fce9c2',
    dash: '#fff5d1',
    accent: '#ff9f43',
  },
  harbor: {
    name: 'Морской порт',
    skyTop: '#35a9f0',
    skyHorizon: '#b9eeff',
    fogColor: '#a8e6fa',
    ground: '#2296bf',
    groundDeep: '#18759c',
    tileFixed: '#d4b377',
    tileMovable: '#f5da98',
    tileSkirt: '#9e7a4f',
    turntableRim: '#fff5d6',
    street: '#41576e',
    curb: '#f5ebd1',
    dash: '#fff4cf',
    accent: '#26d9d2',
  },
  festival: {
    name: 'Площадь фонарей',
    skyTop: '#362b63',
    skyHorizon: '#c985bc',
    fogColor: '#8d6aa1',
    ground: '#624d80',
    groundDeep: '#473661',
    tileFixed: '#8d70a8',
    tileMovable: '#b494cf',
    tileSkirt: '#523e6b',
    turntableRim: '#ffe0a3',
    street: '#413859',
    curb: '#ffda9e',
    dash: '#ffe79e',
    accent: '#ff7b6b',
  },
};

const mats = new Map();
const geos = new Map();

export function stdMat(color, roughness = 0.72, metalness = 0.04) {
  const key = `std:${color}:${roughness}:${metalness}`;
  if (!mats.has(key)) {
    mats.set(key, new T.MeshStandardMaterial({ color, roughness, metalness }));
  }
  return mats.get(key);
}

export function glowMat(color, emissive, intensity = 0.9) {
  const key = `glow:${color}:${emissive}:${intensity}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new T.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: 0.35,
      }),
    );
  }
  return mats.get(key);
}

export function paintMat(color) {
  const key = `paint:${color}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new T.MeshPhysicalMaterial({
        color,
        metalness: 0.14,
        roughness: 0.24,
        clearcoat: 0.85,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.15,
      }),
    );
  }
  return mats.get(key);
}

const unitBox = new T.BoxGeometry(1, 1, 1);
const unitSphere = new T.SphereGeometry(1, 14, 10);
const unitCyl = new T.CylinderGeometry(1, 1, 1, 16);
const unitCone = new T.ConeGeometry(1, 1, 12);
const unitPyramid = new T.ConeGeometry(1, 1, 4);
const sailGeo = (() => {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.68, 0.04);
  s.lineTo(0.04, 0.94);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false });
  g.center();
  return g;
})();
const jibGeo = (() => {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.lineTo(-0.42, 0.04);
  s.lineTo(-0.02, 0.78);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
  g.center();
  return g;
})();

export function getRoundedBoxGeo(w, h, d, r) {
  const rad = Math.min(r, w / 2, h / 2, d / 2);
  const key = `rbox:${w}:${h}:${d}:${rad}`;
  if (!geos.has(key)) {
    geos.set(key, new RoundedBoxGeometry(w, h, d, 2, rad));
  }
  return geos.get(key);
}

export function addMesh(parent, geo, matOrColor, x = 0, y = 0, z = 0) {
  const mat = typeof matOrColor === 'string' ? stdMat(matOrColor) : matOrColor;
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function addBox(parent, x, y, z, w, h, d, matOrColor, r = 0) {
  if (r > 0) {
    return addMesh(parent, getRoundedBoxGeo(w, h, d, r), matOrColor, x, y, z);
  }
  const m = addMesh(parent, unitBox, matOrColor, x, y, z);
  m.scale.set(w, h, d);
  return m;
}

export function addSphere(parent, x, y, z, rx, ry, rz, matOrColor) {
  const m = addMesh(parent, unitSphere, matOrColor, x, y, z);
  m.scale.set(rx, ry, rz);
  return m;
}

export function addCyl(parent, x, y, z, rTop, rBot, h, matOrColor) {
  if (Math.abs(rTop - rBot) < 0.001) {
    const m = addMesh(parent, unitCyl, matOrColor, x, y, z);
    m.scale.set(rTop, h, rTop);
    return m;
  }
  const key = `cyl:${rTop}:${rBot}:${h}`;
  if (!geos.has(key)) geos.set(key, new T.CylinderGeometry(rTop, rBot, h, 14));
  return addMesh(parent, geos.get(key), matOrColor, x, y, z);
}

export function addCone(parent, x, y, z, r, h, matOrColor) {
  const m = addMesh(parent, unitCone, matOrColor, x, y, z);
  m.scale.set(r, h, r);
  return m;
}

function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

export function makeSkyEnvironment(renderer, worldKey) {
  const w = WORLDS[worldKey] || WORLDS.city;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, w.skyTop);
  grad.addColorStop(0.55, w.skyHorizon);
  grad.addColorStop(0.65, '#ffffff');
  grad.addColorStop(1, w.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft sunlit specular hotspot for car clearcoat highlights
  const sun = ctx.createRadialGradient(72, 34, 2, 72, 34, 42);
  sun.addColorStop(0, 'rgba(255,253,238,0.95)');
  sun.addColorStop(0.4, 'rgba(255,245,205,0.45)');
  sun.addColorStop(1, 'rgba(255,245,205,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

export function makeSkyBackdrop(worldKey) {
  const w = WORLDS[worldKey] || WORLDS.city;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, w.skyTop);
  grad.addColorStop(0.62, w.skyHorizon);
  grad.addColorStop(1, w.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// --- Toy Scenery Props ---

function buildTree(parent, x, z, scale = 1, palette = ['#54b956', '#72cf5d'], trunk = '#8a5d3b') {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const t = addCyl(g, 0, 0.34, 0, 0.11, 0.16, 0.68, trunk);
  t.castShadow = true;
  const c1 = addSphere(g, 0, 0.85, 0, 0.48, 0.45, 0.48, palette[0]);
  c1.castShadow = true;
  c1.receiveShadow = true;
  const c2 = addSphere(g, 0.22, 1.05, 0.12, 0.32, 0.3, 0.32, palette[1]);
  c2.castShadow = true;
  addSphere(g, -0.2, 0.98, -0.14, 0.28, 0.28, 0.28, palette[1]);
  parent.add(g);
  return g;
}

function buildPine(parent, x, z, scale = 1, color = '#3f9d64') {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  addCyl(g, 0, 0.26, 0, 0.1, 0.14, 0.52, '#7c5338').castShadow = true;
  const tiers = [
    [0.72, 0.52, 0.68],
    [1.08, 0.42, 0.58],
    [1.38, 0.28, 0.45],
  ];
  for (const [y, r, h] of tiers) {
    const c = addCone(g, 0, y, 0, r, h, color);
    c.castShadow = true;
    c.receiveShadow = true;
  }
  parent.add(g);
  return g;
}

function buildPalm(parent, x, z, scale = 1, rot = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.scale.setScalar(scale);
  for (let i = 0; i < 4; i++) {
    const seg = addCyl(g, i * 0.055, 0.18 + i * 0.24, 0, 0.08 - i * 0.01, 0.105 - i * 0.01, 0.28, i % 2 ? '#9a663e' : '#805232');
    seg.rotation.z = -0.11;
    seg.castShadow = true;
  }
  const top = new T.Group();
  top.position.set(0.18, 1.08, 0);
  g.add(top);
  for (let i = 0; i < 6; i++) {
    const arm = new T.Group();
    arm.rotation.y = (i * Math.PI * 2) / 6;
    const leafCol = i % 2 ? '#3fa958' : '#58c460';
    const base = addBox(arm, 0.25, 0.06, 0, 0.48, 0.05, 0.18, leafCol, 0.02);
    base.rotation.z = -0.12;
    base.castShadow = true;
    const tip = addCone(arm, 0.62, -0.05, 0, 0.11, 0.42, leafCol);
    tip.rotation.z = -Math.PI / 2 - 0.42;
    tip.scale.z = 0.55;
    tip.castShadow = true;
    top.add(arm);
  }
  addSphere(top, 0.05, -0.08, 0.04, 0.09, 0.08, 0.09, '#6e4226');
  addSphere(top, -0.04, -0.08, -0.05, 0.09, 0.08, 0.09, '#7d4c2d');
  parent.add(g);
  return g;
}

function buildFlowers(parent, x, z, rand) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  const colors = ['#ff6b8b', '#ffd54f', '#ff8e53', '#ffffff', '#b388ff'];
  for (let i = 0; i < 5; i++) {
    const fx = (rand() - 0.5) * 0.85;
    const fz = (rand() - 0.5) * 0.85;
    addSphere(g, fx, 0.07, fz, 0.16, 0.09, 0.16, '#58b355');
    addSphere(g, fx, 0.15, fz, 0.08, 0.07, 0.08, colors[Math.floor(rand() * colors.length)]);
  }
  parent.add(g);
}

function buildHouse(parent, x, z, wallColor, roofColor, rot = 0, tall = false, nightGlow = false) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const h = tall ? 1.15 : 0.78;
  const body = addBox(g, 0, h / 2 + 0.06, 0, 1.32, h, 1.12, wallColor, 0.08);
  body.castShadow = true;
  body.receiveShadow = true;

  // Plinth
  addBox(g, 0, 0.08, 0, 1.4, 0.16, 1.2, '#e6dcc8', 0.04);

  // Crisp 4-sided pitched toy roof + eaves trim
  addBox(g, 0, h + 0.08, 0, 1.42, 0.08, 1.22, '#fff5df', 0.02);
  const roof = addMesh(g, unitPyramid, roofColor, 0, h + 0.42, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.04, 0.64, 0.94);
  roof.castShadow = true;
  roof.receiveShadow = true;

  // Chimney
  addBox(g, 0.34, h + 0.44, -0.22, 0.18, 0.34, 0.18, '#d97a6c', 0.02).castShadow = true;

  // Door & glowing windows
  const winMat = nightGlow ? glowMat('#ffe88a', '#ffbe45', 1.35) : glowMat('#fff8dc', '#ffe082', 0.35);
  addBox(g, 0, 0.32, 0.565, 0.28, 0.44, 0.04, '#8d5b3c', 0.02);
  for (const sx of [-0.38, 0.38]) {
    addBox(g, sx, 0.48, 0.565, 0.24, 0.24, 0.04, winMat, 0.03);
    if (tall) addBox(g, sx, 0.88, 0.565, 0.24, 0.24, 0.04, winMat, 0.03);
    addBox(g, sx, 0.48, -0.565, 0.24, 0.24, 0.04, winMat, 0.03);
  }
  // Striped awning above front door
  addBox(g, 0, 0.62, 0.65, 0.54, 0.1, 0.22, roofColor, 0.03);
  parent.add(g);
  return g;
}

function buildContainers(parent, x, z, rot = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  const cols = ['#ef5350', '#29b6f6', '#ffb74d', '#66bb6a'];
  addBox(g, -0.34, 0.24, 0, 0.58, 0.48, 1.25, cols[0], 0.04).castShadow = true;
  addBox(g, 0.32, 0.24, 0.05, 0.58, 0.48, 1.25, cols[1], 0.04).castShadow = true;
  addBox(g, 0, 0.72, -0.04, 0.6, 0.48, 1.25, cols[2], 0.04).castShadow = true;
  parent.add(g);
}

function buildLighthouse(parent, x, z, animated) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  // Rocky island base
  addCyl(g, 0, 0.14, 0, 1.15, 1.32, 0.34, '#caa878').receiveShadow = true;
  addCyl(g, 0, 0.36, 0, 0.52, 0.62, 0.22, '#e8ddc2').castShadow = true;
  const bands = [
    [0.64, 0.46, 0.52, 0.38, '#fff7e6'],
    [1.02, 0.4, 0.46, 0.38, '#ee5253'],
    [1.4, 0.35, 0.4, 0.38, '#fff7e6'],
    [1.76, 0.31, 0.35, 0.34, '#ee5253'],
  ];
  for (const [y, rt, rb, h, c] of bands) {
    const b = addCyl(g, 0, y, 0, rt, rb, h, c);
    b.castShadow = true;
    b.receiveShadow = true;
  }
  // Gallery & lantern
  addCyl(g, 0, 1.98, 0, 0.4, 0.38, 0.1, '#2f4858');
  const lamp = addCyl(g, 0, 2.2, 0, 0.24, 0.24, 0.34, glowMat('#fff7a8', '#ffd54f', 1.5));
  addCone(g, 0, 2.54, 0, 0.32, 0.34, '#ee5253').castShadow = true;

  // Rotating subtle light beam
  const beamGroup = new T.Group();
  beamGroup.position.set(0, 2.2, 0);
  const beamMat = new T.MeshBasicMaterial({
    color: '#fff6a6',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const coneGeo = new T.ConeGeometry(0.65, 2.8, 12, 1, true);
  coneGeo.translate(0, -1.4, 0);
  coneGeo.rotateZ(Math.PI / 2);
  const beam = new T.Mesh(coneGeo, beamMat);
  beamGroup.add(beam);
  g.add(beamGroup);
  animated.push((t) => {
    beamGroup.rotation.y = t * 1.1;
  });
  lamp.castShadow = false;
  parent.add(g);
}

function buildSailboat(parent, x, z, rot, color, animated, phase = 0) {
  const g = new T.Group();
  g.position.set(x, 0.04, z);
  g.rotation.y = rot;
  const hull = addBox(g, 0, 0.12, 0.08, 0.54, 0.22, 0.96, '#fff6e5', 0.09);
  hull.castShadow = true;
  const bow = addCone(g, 0, 0.12, -0.58, 0.26, 0.46, '#fff6e5');
  bow.rotation.x = -Math.PI / 2;
  bow.scale.z = 0.42;
  bow.castShadow = true;
  addBox(g, 0, 0.22, 0.04, 0.42, 0.07, 0.82, color, 0.03);
  addCyl(g, 0, 0.72, 0.02, 0.028, 0.035, 1.05, '#8d5b3c');
  const mainSail = addMesh(g, sailGeo, '#ffffff', 0, 0.74, 0.36);
  mainSail.rotation.y = -Math.PI / 2;
  mainSail.castShadow = true;
  const jib = addMesh(g, jibGeo, color, 0, 0.66, -0.22);
  jib.rotation.y = -Math.PI / 2;
  jib.castShadow = true;
  animated.push((t) => {
    g.position.y = 0.04 + Math.sin(t * 1.9 + phase) * 0.045;
    g.rotation.z = Math.sin(t * 1.5 + phase) * 0.06;
    g.rotation.x = Math.cos(t * 1.2 + phase) * 0.035;
  });
  parent.add(g);
}

function buildLanternPole(parent, x, z, lanternColor, animated, phase = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  addCyl(g, 0, 0.66, 0, 0.045, 0.07, 1.32, '#3b2e4d').castShadow = true;
  addBox(g, 0.18, 1.28, 0, 0.4, 0.05, 0.05, '#3b2e4d', 0.02);
  const orb = new T.Group();
  orb.position.set(0.35, 1.06, 0);
  addSphere(orb, 0, 0, 0, 0.2, 0.25, 0.2, glowMat(lanternColor, lanternColor, 1.65));
  addCyl(orb, 0, 0.23, 0, 0.08, 0.08, 0.05, '#2a2038');
  addCyl(orb, 0, -0.23, 0, 0.08, 0.08, 0.05, '#2a2038');
  g.add(orb);
  animated.push((t) => {
    orb.rotation.z = Math.sin(t * 2.1 + phase) * 0.12;
  });
  parent.add(g);
}

function buildFestivalPavilion(parent, x, z, canopyA, canopyB, rot = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  addBox(g, 0, 0.12, 0, 1.35, 0.24, 1.15, '#e8d7be', 0.04).receiveShadow = true;
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.42, 0.42]) {
      addCyl(g, sx, 0.55, sz, 0.045, 0.05, 0.72, '#5c4166').castShadow = true;
    }
  }
  addBox(g, 0, 0.36, 0.35, 1.05, 0.32, 0.26, '#fff0c7', 0.04);
  addBox(g, 0, 0.9, 0, 1.34, 0.08, 1.16, '#fff0c7', 0.02);
  const roof = addMesh(g, unitPyramid, canopyA, 0, 1.2, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.02, 0.56, 0.92);
  roof.castShadow = true;
  addSphere(g, 0, 1.52, 0, 0.13, 0.13, 0.13, glowMat(canopyB, canopyB, 1.55));
  parent.add(g);
}

export function buildWorldDiorama(root, level, posFn) {
  const worldKey = level.world || 'city';
  const theme = WORLDS[worldKey] || WORLDS.city;
  const rand = makeRng(`${level.name}:${worldKey}`);
  const animated = [];

  // Broad surrounding ground / water plane
  const groundPlane = addBox(root, 0, -0.34, 0, 220, 0.36, 220, theme.ground);
  groundPlane.receiveShadow = true;

  const occupied = new Set(level.tiles.map((t) => `${t.x},${t.z}`));
  const minX = -2;
  const maxX = level.width + 1;
  const minZ = -2;
  const maxZ = level.height + 1;

  // Harbor island quay slab under playable area + wooden dock pilings + animated water foam
  if (worldKey === 'harbor') {
    const quayW = level.width * U + 1.2;
    const quayH = level.height * U + 1.2;
    const quay = addBox(root, 0, -0.08, 0, quayW, 0.28, quayH, '#d9b575', 0.25);
    quay.receiveShadow = true;
    addBox(root, 0, -0.2, 0, quayW + 0.34, 0.14, quayH + 0.34, '#9e7446', 0.12);
    // Wooden dock bollards along perimeter
    for (let px = -quayW / 2 + 0.8; px <= quayW / 2 - 0.8; px += 2.6) {
      addCyl(root, px, 0.14, -quayH / 2 + 0.12, 0.09, 0.1, 0.36, '#7a5436').castShadow = true;
      addCyl(root, px, 0.14, quayH / 2 - 0.12, 0.09, 0.1, 0.36, '#7a5436').castShadow = true;
    }

    // Gentle foam rings / water highlights around quay
    const foamMat = new T.MeshBasicMaterial({ color: '#c4f4ff', transparent: true, opacity: 0.45 });
    const foamRing = addBox(root, 0, -0.145, 0, quayW + 0.8, 0.02, quayH + 0.8, foamMat, 0.3);
    animated.push((t) => {
      const s = 1 + Math.sin(t * 1.8) * 0.015;
      foamRing.scale.set(s, 1, s);
    });
  }

  // City park border pad under the neighborhood
  if (worldKey === 'city') {
    const pad = addBox(root, 0, -0.14, 0, level.width * U + 2.4, 0.14, level.height * U + 2.4, '#74c45c', 0.3);
    pad.receiveShadow = true;
  }

  if (worldKey === 'festival') {
    const pad = addBox(root, 0, -0.14, 0, level.width * U + 2.4, 0.14, level.height * U + 2.4, '#745a91', 0.3);
    pad.receiveShadow = true;
  }

  const houseColors = ['#ffd97d', '#ff9b85', '#9bf6ff', '#caffbf', '#ffd6a5', '#f6b8d0'];
  const roofColors = ['#ef5b5b', '#3a86ff', '#ff8c42', '#2ec4b6', '#9b5de5'];
  const lanternColors = ['#ff6b6b', '#ffd166', '#4ecdc4', '#ff8fab', '#f9c74f'];

  // Pick a guaranteed visible harbor lighthouse cell adjacent to the finish tile!
  let lighthouseCell = null;
  if (worldKey === 'harbor') {
    const fin = level.tiles.at(-1);
    const candidates = [
      [fin.x + 1, fin.z],
      [fin.x, fin.z - 1],
      [fin.x - 1, fin.z],
      [fin.x, fin.z + 1],
      [fin.x + 1, fin.z - 1],
      [fin.x - 1, fin.z - 1],
    ];
    for (const [cx, cz] of candidates) {
      if (!occupied.has(`${cx},${cz}`)) {
        lighthouseCell = `${cx},${cz}`;
        const [wx, wz] = posFn({ x: cx, z: cz });
        buildLighthouse(root, wx, wz, animated);
        break;
      }
    }
  }

  for (let gx = minX; gx <= maxX; gx++) {
    for (let gz = minZ; gz <= maxZ; gz++) {
      const cellKey = `${gx},${gz}`;
      if (occupied.has(cellKey) || cellKey === lighthouseCell) continue;

      const isInner = gx >= 0 && gx < level.width && gz >= 0 && gz < level.height;
      const isNearOuter = gx >= -1 && gx <= level.width && gz >= -1 && gz <= level.height;
      const [wx, wz] = posFn({ x: gx, z: gz });
      const jx = wx + (rand() - 0.5) * 0.45;
      const jz = wz + (rand() - 0.5) * 0.45;
      const rot = Math.floor(rand() * 4) * (Math.PI / 2);

      if (worldKey === 'city') {
        if (isInner) {
          const r = rand();
          if (r < 0.34) {
            buildHouse(
              root,
              wx,
              wz,
              houseColors[Math.floor(rand() * houseColors.length)],
              roofColors[Math.floor(rand() * roofColors.length)],
              rot,
              false,
              false,
            );
          } else if (r < 0.72) {
            buildTree(root, jx, jz, 0.88 + rand() * 0.25);
            if (rand() < 0.55) buildFlowers(root, wx - (jx - wx) * 0.7, wz - (jz - wz) * 0.7, rand);
          } else {
            buildFlowers(root, wx, wz, rand);
            buildPine(root, wx + 0.45, wz - 0.35, 0.72);
          }
        } else if (isNearOuter || rand() < 0.7) {
          const r = rand();
          if (r < 0.42) {
            buildHouse(
              root,
              jx,
              jz,
              houseColors[Math.floor(rand() * houseColors.length)],
              roofColors[Math.floor(rand() * roofColors.length)],
              rot,
              rand() < 0.45,
              false,
            );
          } else if (r < 0.82) {
            buildTree(root, jx, jz, 0.95 + rand() * 0.35);
          } else {
            buildPine(root, jx, jz, 0.95 + rand() * 0.25);
          }
        }
      } else if (worldKey === 'harbor') {
        if (isInner) {
          // Inside harbor quay: palms, containers, sandy patches
          const r = rand();
          if (r < 0.38) {
            buildPalm(root, jx, jz, 0.85 + rand() * 0.2, rand() * Math.PI * 2);
          } else if (r < 0.7) {
            buildContainers(root, wx, wz, rot);
          } else {
            addCyl(root, wx, 0.08, wz, 0.85, 0.95, 0.14, '#f2d9a2').receiveShadow = true;
            buildPalm(root, wx + 0.22, wz - 0.2, 0.78, rand() * Math.PI * 2);
          }
        } else {
          // Outer ocean ring: bobbing sailboats & sandy islets!
          if (rand() < 0.45) {
            const boatColors = ['#ef5350', '#ffb300', '#26a69a', '#5c6bc0', '#ec407a'];
            buildSailboat(
              root,
              jx,
              jz,
              rand() * Math.PI * 2,
              boatColors[Math.floor(rand() * boatColors.length)],
              animated,
              rand() * Math.PI * 2,
            );
          } else if (isNearOuter && rand() < 0.28) {
            // Tiny sandy islet with palm
            addCyl(root, wx, -0.06, wz, 0.95, 1.15, 0.2, '#ebd19c').receiveShadow = true;
            buildPalm(root, wx, wz, 0.88, rand() * Math.PI * 2);
          }
        }
      } else if (worldKey === 'festival') {
        if (isInner) {
          const r = rand();
          const lc = lanternColors[Math.floor(rand() * lanternColors.length)];
          if (r < 0.36) {
            buildFestivalPavilion(root, wx, wz, lc, '#fff1a8', rot);
          } else if (r < 0.72) {
            buildTree(root, jx, jz, 0.88 + rand() * 0.22, ['#f48fb1', '#ffbdd4'], '#63415e');
            buildLanternPole(root, wx - 0.55, wz + 0.45, lc, animated, rand() * 6);
          } else {
            buildLanternPole(root, wx, wz, lc, animated, rand() * 6);
            buildFlowers(root, wx + 0.35, wz - 0.3, rand);
          }
        } else if (isNearOuter || rand() < 0.72) {
          const lc = lanternColors[Math.floor(rand() * lanternColors.length)];
          const r = rand();
          if (r < 0.36) {
            buildHouse(
              root,
              jx,
              jz,
              '#e8c5e5',
              roofColors[Math.floor(rand() * roofColors.length)],
              rot,
              rand() < 0.4,
              true,
            );
          } else if (r < 0.7) {
            buildLanternPole(root, jx, jz, lc, animated, rand() * 6);
          } else {
            buildTree(root, jx, jz, 0.92 + rand() * 0.25, ['#f075a8', '#ffb3d1'], '#5c3c57');
          }
        }
      }
    }
  }

  // Drifting glowing festival fireflies / lanterns
  if (worldKey === 'festival') {
    const orbGroup = new T.Group();
    const orbs = [];
    for (let i = 0; i < 16; i++) {
      const col = lanternColors[i % lanternColors.length];
      const m = addSphere(
        orbGroup,
        (rand() - 0.5) * (level.width * U + 6),
        0.9 + rand() * 1.4,
        (rand() - 0.5) * (level.height * U + 6),
        0.075,
        0.075,
        0.075,
        glowMat(col, col, 1.8),
      );
      orbs.push({ mesh: m, baseY: m.position.y, phase: rand() * Math.PI * 2 });
    }
    root.add(orbGroup);
    animated.push((t) => {
      for (const o of orbs) {
        o.mesh.position.y = o.baseY + Math.sin(t * 1.4 + o.phase) * 0.22;
      }
    });
  }

  return animated;
}
