import * as T from './vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/three/RoundedBoxGeometry.js';

export const U = 3;

export const WORLDS = {
  city: {
    name: 'Солнечный квартал',
    skyTop: '#a2d4d7',
    skyHorizon: '#c6e8df',
    fogColor: '#aed4ca',
    ground: '#a8d7ce',
    groundDeep: '#83b9ad',
    tileFixed: '#c8d6a5',
    tileMovable: '#e1e6af',
    tileSkirt: '#779e7a',
    turntableRim: '#b7c98a',
    street: '#31404d',
    curb: '#c3c4a0',
    dash: '#f6efdb',
    accent: '#e99b38',
  },
  harbor: {
    name: 'Морской порт',
    skyTop: '#169bf2',
    skyHorizon: '#a8ebff',
    fogColor: '#87dffb',
    ground: '#0ea0d6',
    groundDeep: '#0977a8',
    tileFixed: '#ebb968',
    tileMovable: '#ffd878',
    tileSkirt: '#ad783d',
    turntableRim: '#fff5cc',
    street: '#2c4259',
    curb: '#fff0ca',
    dash: '#fff7d4',
    accent: '#00d2cc',
  },
  festival: {
    name: 'Площадь фонарей',
    skyTop: '#271e52',
    skyHorizon: '#a65ca8',
    fogColor: '#5c3f82',
    ground: '#4a356e',
    groundDeep: '#32224f',
    tileFixed: '#725399',
    tileMovable: '#9b74c7',
    tileSkirt: '#3b2859',
    turntableRim: '#ffd470',
    street: '#2c2542',
    curb: '#ffd58c',
    dash: '#ffe885',
    accent: '#ff5c7c',
  },
};

const mats = new Map();
const geos = new Map();
const groundTexCache = new Map();

export function stdMat(color, roughness = 0.68, metalness = 0.04) {
  const key = `std:${color}:${roughness}:${metalness}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new T.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        envMapIntensity: 0.16,
      }),
    );
  }
  return mats.get(key);
}

export function glowMat(color, emissive, intensity = 1.15) {
  const key = `glow:${color}:${emissive}:${intensity}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new T.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: 0.3,
        envMapIntensity: 0.15,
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
        metalness: 0.12,
        roughness: 0.18,
        clearcoat: 0.94,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.35,
      }),
    );
  }
  return mats.get(key);
}

// Procedural finish samples share small, mipmapped textures across every tile;
// asphalt uses tile-local UVs so the aggregate rotates with its road.
export function surfaceMat(kind, color) {
  const key = `surface:${kind}:${color}`;
  if (!mats.has(key)) {
    if (!groundTexCache.has(kind)) {
      const c = document.createElement('canvas');
      const size = c.width = c.height = 128;
      const ctx = c.getContext('2d');
      const data = ctx.createImageData(size, size);
      const random = makeRng(kind);
      const strength = kind === 'asphalt' ? 42 : 17;
      for (let i = 0; i < data.data.length; i += 4) {
        const v = 238 - strength * random() + strength * 0.35 * random();
        data.data.set([v, v, v, 255], i);
      }
      ctx.putImageData(data, 0, 0);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 4;
      groundTexCache.set(kind, tex);
    }
    const map = groundTexCache.get(kind);
    mats.set(key, new T.MeshStandardMaterial({
      color, map, bumpMap: map, bumpScale: kind === 'asphalt' ? 0.018 : 0.008,
      roughness: kind === 'asphalt' ? 0.93 : 0.76,
      envMapIntensity: 0.23,
    }));
  }
  return mats.get(key);
}

function getGroundMaterial(worldKey) {
  const key = `groundMat:${worldKey}`;
  if (mats.has(key)) return mats.get(key);

  let tex = groundTexCache.get(worldKey);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    if (worldKey === 'city') {
      // A matte mint studio floor, not more terrain competing with the puzzle.
      const random = makeRng('mint-floor');
      const pixels = ctx.createImageData(256, 256);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const grain = (random() - 0.5) * 7;
        pixels.data.set([146 + grain, 191 + grain, 181 + grain, 255], i);
      }
      ctx.putImageData(pixels, 0, 0);
    } else if (worldKey === 'harbor') {
      // Periodic travelling wave detail, with a second diagonal frequency
      // breaking up uniform bands. The same field drives the water normals.
      const pixels = ctx.createImageData(256, 256);
      const tau = 2 * Math.PI;
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const u = x / 256, v = y / 256;
          const a = Math.sin(tau * (4 * u + 7 * v) + 1.1 * Math.sin(tau * (2 * u - 3 * v)));
          const b = Math.sin(tau * (9 * u - 3 * v) + 0.6 * Math.sin(tau * (3 * u + 5 * v)));
          const crest = Math.pow((a + 1) * 0.5, 6) * (0.50 + 0.50 * b);
          const shade = 0.62 * a + 0.38 * b;
          pixels.data.set([35 + 12 * shade + 60 * crest, 132 + 14 * shade + 56 * crest,
            175 + 12 * shade + 43 * crest, 255], (x + y * 256) * 4);
        }
      }
      ctx.putImageData(pixels, 0, 0);
    } else {
      // Festival royal twilight mosaic pavers
      ctx.fillStyle = '#4c3673';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#5a4285';
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 32) {
          if (((x + y) / 32) % 2 === 0) {
            ctx.fillRect(x + 2, y + 2, 28, 28);
          }
        }
      }
      ctx.fillStyle = 'rgba(255, 224, 130, 0.25)';
      for (let i = 0; i < 28; i++) {
        ctx.beginPath();
        ctx.arc((i * 83) % 256, (i * 53) % 256, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(28, 28);
    tex.anisotropy = 4;
    groundTexCache.set(worldKey, tex);
  }

  const mat = new T.MeshStandardMaterial({
    map: tex,
    ...(worldKey === 'harbor' ? { bumpMap: tex, bumpScale: 0.08 } : {}),
    roughness: worldKey === 'harbor' ? 0.31 : 0.8,
    metalness: worldKey === 'harbor' ? 0.08 : 0.02,
    envMapIntensity: worldKey === 'harbor' ? 0.56 : 0.14,
  });
  mats.set(key, mat);
  return mat;
}

const unitBox = new T.BoxGeometry(1, 1, 1);
const unitSphere = new T.SphereGeometry(1, 14, 10);
const unitCyl = new T.CylinderGeometry(1, 1, 1, 16);
const unitCone = new T.ConeGeometry(1, 1, 12);
const unitPyramid = new T.ConeGeometry(1, 1, 4);

const sailGeo = (() => {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.72, 0.04);
  s.lineTo(0.04, 0.98);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false });
  g.center();
  return g;
})();

const jibGeo = (() => {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.lineTo(-0.44, 0.04);
  s.lineTo(-0.02, 0.8);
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

  const sun = ctx.createRadialGradient(72, 34, 2, 72, 34, 42);
  sun.addColorStop(0, 'rgba(255,254,242,1)');
  sun.addColorStop(0.4, 'rgba(255,244,195,0.55)');
  sun.addColorStop(1, 'rgba(255,244,195,0)');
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

function buildTree(parent, x, z, scale = 1, palette = ['#2db84b', '#52db5c'], trunk = '#8a5534', fruits = null) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const t = addCyl(g, 0, 0.34, 0, 0.11, 0.16, 0.68, trunk);
  t.castShadow = true;
  const c1 = addSphere(g, 0, 0.85, 0, 0.5, 0.46, 0.5, palette[0]);
  c1.castShadow = true;
  c1.receiveShadow = true;
  const c2 = addSphere(g, 0.22, 1.06, 0.12, 0.34, 0.31, 0.34, palette[1]);
  c2.castShadow = true;
  addSphere(g, -0.2, 0.98, -0.14, 0.29, 0.29, 0.29, palette[1]);
  if (fruits) {
    for (const [fx, fy, fz] of [
      [0.36, 0.82, 0.26],
      [-0.32, 0.92, 0.28],
      [0.12, 1.15, -0.25],
    ]) {
      addSphere(g, fx, fy, fz, 0.08, 0.08, 0.08, fruits);
    }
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
    const seg = addCyl(g, i * 0.055, 0.18 + i * 0.24, 0, 0.08 - i * 0.01, 0.105 - i * 0.01, 0.28, i % 2 ? '#a16638' : '#854f2a');
    seg.rotation.z = -0.11;
    seg.castShadow = true;
  }
  const top = new T.Group();
  top.position.set(0.18, 1.08, 0);
  g.add(top);
  for (let i = 0; i < 6; i++) {
    const arm = new T.Group();
    arm.rotation.y = (i * Math.PI * 2) / 6;
    const leafCol = i % 2 ? '#29ab52' : '#4ad464';
    const base = addBox(arm, 0.25, 0.06, 0, 0.48, 0.05, 0.18, leafCol, 0.02);
    base.rotation.z = -0.12;
    base.castShadow = true;
    const tip = addCone(arm, 0.62, -0.05, 0, 0.11, 0.42, leafCol);
    tip.rotation.z = -Math.PI / 2 - 0.42;
    tip.scale.z = 0.55;
    tip.castShadow = true;
    top.add(arm);
  }
  addSphere(top, 0.05, -0.08, 0.04, 0.09, 0.08, 0.09, '#6e3f20');
  addSphere(top, -0.04, -0.08, -0.05, 0.09, 0.08, 0.09, '#7d4a28');
  parent.add(g);
  return g;
}

function buildFlowers(parent, x, z, rand) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  const colors = ['#ff3d7f', '#ffd60a', '#ff7b00', '#ffffff', '#9d4edd'];
  for (let i = 0; i < 6; i++) {
    const fx = (rand() - 0.5) * 0.92;
    const fz = (rand() - 0.5) * 0.92;
    addSphere(g, fx, 0.08, fz, 0.17, 0.1, 0.17, '#34b54a');
    addSphere(g, fx, 0.17, fz, 0.1, 0.08, 0.1, colors[Math.floor(rand() * colors.length)]);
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

  addBox(g, 0, 0.08, 0, 1.4, 0.16, 1.2, '#f2e8d2', 0.04);

  // Crisp 4-sided pitched toy roof + eaves trim
  addBox(g, 0, h + 0.08, 0, 1.44, 0.08, 1.24, '#fff8e8', 0.02);
  const roof = addMesh(g, unitPyramid, roofColor, 0, h + 0.42, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 0.64, 0.96);
  roof.castShadow = true;
  roof.receiveShadow = true;

  // Chimney
  addBox(g, 0.34, h + 0.45, -0.22, 0.19, 0.36, 0.19, '#e06358', 0.02).castShadow = true;

  // Door & glowing windows
  const winMat = nightGlow ? glowMat('#ffe875', '#ffb703', 1.6) : glowMat('#fff8d6', '#ffd166', 0.55);
  addBox(g, 0, 0.32, 0.565, 0.28, 0.44, 0.04, '#8d5534', 0.02);
  for (const sx of [-0.38, 0.38]) {
    addBox(g, sx, 0.48, 0.565, 0.25, 0.25, 0.04, winMat, 0.03);
    if (tall) addBox(g, sx, 0.88, 0.565, 0.25, 0.25, 0.04, winMat, 0.03);
    addBox(g, sx, 0.48, -0.565, 0.25, 0.25, 0.04, winMat, 0.03);
  }
  // Striped awning above front door
  addBox(g, 0, 0.62, 0.66, 0.56, 0.1, 0.22, roofColor, 0.03);
  parent.add(g);
  return g;
}

function buildUmbrella(parent, x, z, c1, c2) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  addCyl(g, 0, 0.42, 0, 0.03, 0.035, 0.84, '#fff4dc').castShadow = true;
  const top = addCone(g, 0, 0.82, 0, 0.56, 0.26, c1);
  top.castShadow = true;
  addSphere(g, 0, 0.96, 0, 0.06, 0.06, 0.06, c2);
  // Cute beach towel next to umbrella
  addBox(g, 0.22, 0.04, 0.22, 0.36, 0.04, 0.62, c2, 0.02);
  parent.add(g);
}

function buildBuoy(parent, x, z, animated, phase = 0) {
  const g = new T.Group();
  g.position.set(x, 0.02, z);
  addCyl(g, 0, 0.08, 0, 0.28, 0.3, 0.14, '#ff4d4d').castShadow = true;
  addCyl(g, 0, 0.24, 0, 0.12, 0.18, 0.2, '#ffffff');
  addSphere(g, 0, 0.4, 0, 0.075, 0.075, 0.075, glowMat('#ffea61', '#ffc300', 1.4));
  animated.push((t) => {
    g.position.y = 0.02 + Math.sin(t * 2.2 + phase) * 0.045;
    g.rotation.z = Math.sin(t * 1.8 + phase) * 0.1;
  });
  parent.add(g);
}

function buildContainers(parent, x, z, rot = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  addBox(g, -0.34, 0.24, 0, 0.58, 0.48, 1.25, '#ff4d5a', 0.04).castShadow = true;
  addBox(g, 0.32, 0.24, 0.05, 0.58, 0.48, 1.25, '#1eb4ff', 0.04).castShadow = true;
  addBox(g, 0, 0.72, -0.04, 0.6, 0.48, 1.25, '#ffc12e', 0.04).castShadow = true;
  parent.add(g);
}

function buildLighthouse(parent, x, z, animated) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  addCyl(g, 0, 0.14, 0, 1.15, 1.32, 0.34, '#e0ba7d').receiveShadow = true;
  addCyl(g, 0, 0.36, 0, 0.52, 0.62, 0.22, '#fff5dc').castShadow = true;
  const bands = [
    [0.64, 0.46, 0.52, 0.38, '#fffaf0'],
    [1.02, 0.4, 0.46, 0.38, '#ff3d47'],
    [1.4, 0.35, 0.4, 0.38, '#fffaf0'],
    [1.76, 0.31, 0.35, 0.34, '#ff3d47'],
  ];
  for (const [y, rt, rb, h, c] of bands) {
    const b = addCyl(g, 0, y, 0, rt, rb, h, c);
    b.castShadow = true;
    b.receiveShadow = true;
  }
  addCyl(g, 0, 1.98, 0, 0.4, 0.38, 0.1, '#263f52');
  const lamp = addCyl(g, 0, 2.2, 0, 0.25, 0.25, 0.34, glowMat('#fff7a8', '#ffd54f', 1.8));
  addCone(g, 0, 2.54, 0, 0.34, 0.36, '#ff3d47').castShadow = true;

  const beamGroup = new T.Group();
  beamGroup.position.set(0, 2.2, 0);
  const beamMat = new T.MeshBasicMaterial({
    color: '#fff58a',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const coneGeo = new T.ConeGeometry(0.75, 3.2, 12, 1, true);
  coneGeo.translate(0, -1.6, 0);
  coneGeo.rotateZ(Math.PI / 2);
  beamGroup.add(new T.Mesh(coneGeo, beamMat));
  g.add(beamGroup);
  animated.push((t) => {
    beamGroup.rotation.y = t * 1.15;
  });
  lamp.castShadow = false;
  parent.add(g);
}

function buildSailboat(parent, x, z, rot, color, animated, phase = 0) {
  const g = new T.Group();
  g.position.set(x, 0.04, z);
  g.rotation.y = rot;
  const hull = addBox(g, 0, 0.12, 0.08, 0.56, 0.22, 0.98, '#ffffff', 0.09);
  hull.castShadow = true;
  const bow = addCone(g, 0, 0.12, -0.58, 0.27, 0.46, '#ffffff');
  bow.rotation.x = -Math.PI / 2;
  bow.scale.z = 0.42;
  bow.castShadow = true;
  addBox(g, 0, 0.22, 0.04, 0.44, 0.08, 0.84, color, 0.03);
  addCyl(g, 0, 0.74, 0.02, 0.028, 0.035, 1.08, '#8d5534');
  const mainSail = addMesh(g, sailGeo, '#ffffff', 0, 0.76, 0.38);
  mainSail.rotation.y = -Math.PI / 2;
  mainSail.castShadow = true;
  const jib = addMesh(g, jibGeo, color, 0, 0.68, -0.22);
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
  addCyl(g, 0, 0.66, 0, 0.045, 0.07, 1.32, '#2d2240').castShadow = true;
  addBox(g, 0.18, 1.28, 0, 0.4, 0.05, 0.05, '#2d2240', 0.02);
  const orb = new T.Group();
  orb.position.set(0.35, 1.06, 0);
  addSphere(orb, 0, 0, 0, 0.21, 0.26, 0.21, glowMat(lanternColor, lanternColor, 1.8));
  addCyl(orb, 0, 0.24, 0, 0.08, 0.08, 0.05, '#221833');
  addCyl(orb, 0, -0.24, 0, 0.08, 0.08, 0.05, '#221833');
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
  addBox(g, 0, 0.12, 0, 1.35, 0.24, 1.15, '#f0dec2', 0.04).receiveShadow = true;
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.42, 0.42]) {
      addCyl(g, sx, 0.55, sz, 0.045, 0.05, 0.72, '#473059').castShadow = true;
    }
  }
  addBox(g, 0, 0.36, 0.35, 1.05, 0.32, 0.26, glowMat('#fff3c4', '#ffd166', 0.55), 0.04);
  addBox(g, 0, 0.9, 0, 1.36, 0.08, 1.18, '#fff2cc', 0.02);
  const roof = addMesh(g, unitPyramid, canopyA, 0, 1.2, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.04, 0.58, 0.94);
  roof.castShadow = true;
  addSphere(g, 0, 1.54, 0, 0.14, 0.14, 0.14, glowMat(canopyB, canopyB, 1.75));
  parent.add(g);
}

export function buildWorldDiorama(root, level, posFn) {
  const worldKey = level.world || 'city';
  const rand = makeRng(`${level.name}:${worldKey}`);
  const animated = [];

  const groundMat = getGroundMaterial(worldKey);
  const groundPlane = addBox(root, 0, -0.34, 0, 220, 0.36, 220, groundMat);
  groundPlane.receiveShadow = true;

  if (worldKey === 'harbor' && groundMat.map) {
    animated.push((t) => {
      groundMat.map.offset.x = (t * 0.045) % 1;
      groundMat.map.offset.y = (t * 0.033) % 1;
    });
  }

  const occupied = new Set(level.tiles.map((t) => `${t.x},${t.z}`));
  const minX = -2;
  const maxX = level.width + 1;
  const minZ = -2;
  const maxZ = level.height + 1;

  if (worldKey === 'harbor') {
    const quayW = level.width * U + 1.2;
    const quayH = level.height * U + 1.2;
    const quay = addBox(root, 0, -0.08, 0, quayW, 0.28, quayH, '#edc377', 0.25);
    quay.receiveShadow = true;
    addBox(root, 0, -0.2, 0, quayW + 0.34, 0.14, quayH + 0.34, '#a6763f', 0.12);
    for (let px = -quayW / 2 + 0.8; px <= quayW / 2 - 0.8; px += 2.6) {
      addCyl(root, px, 0.14, -quayH / 2 + 0.12, 0.09, 0.1, 0.36, '#7a4f2c').castShadow = true;
      addCyl(root, px, 0.14, quayH / 2 - 0.12, 0.09, 0.1, 0.36, '#7a4f2c').castShadow = true;
    }

    const foamMat = new T.MeshBasicMaterial({ color: '#d4f7ff', transparent: true, opacity: 0.55 });
    const foamRing = addBox(root, 0, -0.145, 0, quayW + 0.82, 0.02, quayH + 0.82, foamMat, 0.3);
    animated.push((t) => {
      const s = 1 + Math.sin(t * 1.9) * 0.016;
      foamRing.scale.set(s, 1, s);
    });
  } else if (worldKey === 'festival') {
    const pad = addBox(root, 0, -0.14, 0, level.width * U + 2.4, 0.14, level.height * U + 2.4, '#5c4385', 0.3);
    pad.receiveShadow = true;
  }

  const roofColors = ['#ff4257', '#2684ff', '#ff851b', '#00bfa6', '#9b4dff'];
  const lanternColors = ['#ff4769', '#ffd12e', '#2ee6d6', '#ff6eb4', '#ffb703'];

  // Place guaranteed harbor lighthouse near finish tile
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
        // Keep all edge connectors visible and the mint negative space intact.
        // Small planted islands appear only beside the actual route.
        const adjacent = [[-1, 0], [1, 0], [0, -1], [0, 1]]
          .some(([dx, dz]) => occupied.has(`${gx + dx},${gz + dz}`));
        if (!adjacent || rand() < (isInner ? 0.36 : 0.84)) continue;
        const park = new T.Group();
        park.position.set(wx, -0.07, wz);
        park.scale.setScalar(isInner ? 0.72 : 0.60);
        park.rotation.y = rot;
        root.add(park);
        addBox(park, 0, 0, 0, 1.94, 0.18, 1.74, surfaceMat('stone', '#a8c08f'), 0.09)
          .receiveShadow = true;
        buildTree(park, -0.46, 0.04, 0.7, ['#507f57', '#78a36b'], '#79654f');
        addBox(park, 0.25, 0.17, 0.26, 0.65, 0.10, 0.21, '#ae7656', 0.035).castShadow = true;
        for (const x of [0.02, 0.49]) {
          addBox(park, x, 0.105, 0.26, 0.05, 0.135, 0.16, '#43554d');
        }
        buildFlowers(park, 0.32, -0.25, rand);
        // Tiny irrigation fountain on the square, entirely outside the puzzle grid tiles.
        if (isInner && (gx + 2 * gz) % 4 === 0) {
          const basin=addCyl(park,.52,.13,-.37,.35,.38,.16,'#e7d8b8');
          basin.castShadow=true;
          addCyl(park,.52,.221,-.37,.28,.28,.024,paintMat('#91cfcd'));
          const drops=new T.InstancedMesh(new T.IcosahedronGeometry(.034,0),glowMat('#d9ffff','#78d4d7',.36),7);
          const proxy=new T.Object3D();
          const paint=(t)=>{
            for(let i=0;i<7;i++){
              const phase=(i/7+t*.85)%1, a=i*2.399963;
              proxy.position.set(.52+Math.sin(a)*phase*.22,.25+1.14*phase*(1-phase),-.37+Math.cos(a)*phase*.22);
              proxy.updateMatrix();drops.setMatrixAt(i,proxy.matrix);
            }
            drops.instanceMatrix.needsUpdate=true;
          };
          drops.frustumCulled=false;
          paint(0);park.add(drops);animated.push(paint);
        }
      } else if (worldKey === 'harbor') {
        if (isInner) {
          const r = rand();
          if (r < 0.34) {
            buildPalm(root, jx, jz, 0.88 + rand() * 0.2, rand() * Math.PI * 2);
          } else if (r < 0.68) {
            buildContainers(root, wx, wz, rot);
          } else {
            addCyl(root, wx, 0.08, wz, 0.88, 0.98, 0.14, '#ffe194').receiveShadow = true;
            buildUmbrella(root, wx - 0.2, wz + 0.15, '#ff4757', '#ffd60a');
            buildPalm(root, wx + 0.32, wz - 0.25, 0.76, rand() * Math.PI * 2);
          }
        } else {
          const r = rand();
          if (r < 0.44) {
            const boatColors = ['#ff3d5a', '#ffb703', '#00bfa6', '#4361ee', '#f72585'];
            buildSailboat(
              root,
              jx,
              jz,
              rand() * Math.PI * 2,
              boatColors[Math.floor(rand() * boatColors.length)],
              animated,
              rand() * Math.PI * 2,
            );
          } else if (r < 0.62) {
            buildBuoy(root, jx, jz, animated, rand() * 6);
          } else if (isNearOuter && rand() < 0.48) {
            addCyl(root, wx, -0.06, wz, 1.0, 1.18, 0.2, '#f5d284').receiveShadow = true;
            buildPalm(root, wx - 0.15, wz, 0.88, rand() * Math.PI * 2);
            if (rand() < 0.6) buildUmbrella(root, wx + 0.32, wz + 0.22, '#00bbf9', '#ffe066');
          }
        }
      } else if (worldKey === 'festival') {
        if (isInner) {
          const r = rand();
          const lc = lanternColors[Math.floor(rand() * lanternColors.length)];
          if (r < 0.38) {
            buildFestivalPavilion(root, wx, wz, lc, '#fff176', rot);
          } else if (r < 0.72) {
            buildTree(root, jx, jz, 0.9 + rand() * 0.22, ['#ff75a8', '#ffb3d1'], '#593354');
            buildLanternPole(root, wx - 0.55, wz + 0.45, lc, animated, rand() * 6);
          } else {
            buildLanternPole(root, wx, wz, lc, animated, rand() * 6);
            buildFlowers(root, wx + 0.35, wz - 0.3, rand);
          }
        } else if (isNearOuter || rand() < 0.75) {
          const lc = lanternColors[Math.floor(rand() * lanternColors.length)];
          const r = rand();
          if (r < 0.38) {
            buildHouse(
              root,
              jx,
              jz,
              '#e6b8f2',
              roofColors[Math.floor(rand() * roofColors.length)],
              rot,
              rand() < 0.4,
              true,
            );
          } else if (r < 0.72) {
            buildLanternPole(root, jx, jz, lc, animated, rand() * 6);
          } else {
            buildTree(root, jx, jz, 0.94 + rand() * 0.25, ['#ff63a5', '#ffa6cc'], '#522f4d');
          }
        }
      }
    }
  }

  // Drifting glowing festival fireflies / lanterns
  if (worldKey === 'festival') {
    const orbGroup = new T.Group();
    const orbs = [];
    for (let i = 0; i < 20; i++) {
      const col = lanternColors[i % lanternColors.length];
      const m = addSphere(
        orbGroup,
        (rand() - 0.5) * (level.width * U + 7),
        0.9 + rand() * 1.5,
        (rand() - 0.5) * (level.height * U + 7),
        0.09,
        0.09,
        0.09,
        glowMat(col, col, 2.0),
      );
      orbs.push({ mesh: m, baseY: m.position.y, phase: rand() * Math.PI * 2 });
    }
    root.add(orbGroup);
    animated.push((t) => {
      for (const o of orbs) {
        o.mesh.position.y = o.baseY + Math.sin(t * 1.45 + o.phase) * 0.24;
      }
    });
  }

  return animated;
}
