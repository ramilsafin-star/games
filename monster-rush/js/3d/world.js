// Мир вокруг дороги: небо, горы, облака, дорога и разные пейзажи для трёх миров.
import * as T from '../../vendor/three/three.module.min.js?v=77cf01fd';
import { Kit, group, toyMaterial, glowMaterial, canvasTexture, rand, rimColor, rimPower, flat, place, hdr } from './kit.js?v=77cf01fd';

import { canyonBackdrop, canyonRails, waterfallMaterial, sprayMaterial } from './canyon.js?v=cover-canyon-2';

export const PALETTES = [
  {
    // Коралловый каньон: жаркий день
    zenith: 0x136df0, sky: 0x35a7ff, horizon: 0x92dbff, sun: 0xfff0c4, sunAt: [-0.6, 0.49, -0.75], fog: 0xa2d5ee, fogNear: 80, fogFar: 235,
    hemi: [0xe8f6ff, 0x9d73ac, 1.17], light: [0xfff0de, 2.7], rim: 0xffedd5, rimK: 0.16,
    ground: ['#55bbec', '#77cff4', '#90ddff'], road: '#cf334f', roadLight: '#f25269', line: '#ffe3e0', curb: ['#ec784b', '#f9a94f'], glowLine: 0xffb347,
    far: [0xeeb09a, 0xf3bfa6, 0xe6a494], cloud: 0xffffff, cloudShade: 0xc9e2f7, floor: [0xff4d9d, 0xff7a3d, 0xffc531, 0x3ddc84, 0x2fb5ff],
  },
  {
    // Кристальный разлом: сиреневый вечер и светящиеся кристаллы
    zenith: 0x4a23c9, sky: 0xa45cf2, horizon: 0xf39ae0, sun: 0xfff0ff, sunAt: [0.46, 0.38, -0.8], fog: 0xd98ae0, fogNear: 65, fogFar: 225,
    hemi: [0xd9d0ff, 0x70e3e1, 1.18], light: [0xffe6f6, 2.35], rim: 0xc9f5ff, rimK: 0.2,
    ground: ['#3fd6bf', '#2bb9ae', '#7cf0d8'], road: '#3f3a86', roadLight: '#4b45a0', line: '#c9fff4', curb: ['#ff5fc0', '#7ffff0'], glowLine: 0x7ffff0,
    far: [0x7a4fd6, 0x9a68e8, 0x5d3fc0], cloud: 0xffe6fb, cloudShade: 0xd6a8f0, floor: [0xff5fc0, 0xb76bff, 0x5f8dff, 0x35e0ff, 0x4dffa6],
  },
  {
    // Сердце вулкана: раскалённый закат и лава
    zenith: 0x4a1c63, sky: 0xc6405c, horizon: 0xf58b42, sun: 0xffe08a, sunAt: [-0.32, 0.3, -0.9], fog: 0xcf5a3c, fogNear: 60, fogFar: 210,
    hemi: [0xffc9a8, 0xb85c72, 1.25], light: [0xffd9b0, 2.45], rim: 0xffb37a, rimK: 0.22,
    ground: ['#5b3350', '#4a2843', '#7a4560'], road: '#37293f', roadLight: '#43324c', line: '#ffd28a', curb: ['#ffb02e', '#3a2238'], glowLine: 0xff7a26,
    far: [0x5a2a4c, 0x6e3456, 0x472242], cloud: 0x8a5a78, cloudShade: 0x4f2f4a, floor: [0xff3d3d, 0xff7a26, 0xffc531, 0xfff06a, 0xffffff],
  },
];

const SKY_VERT = `
varying vec3 vDir;
void main(){ vDir = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG = `
varying vec3 vDir; uniform vec3 uZenith; uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunAt;
void main(){
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uSky, smoothstep(0.0, 0.2, y));
  c = mix(c, uZenith, smoothstep(0.14, 0.75, y));
  float s = max(dot(d, normalize(uSunAt)), 0.0);
  c += uSun * (pow(s, 900.0) * 7.0 + pow(s, 26.0) * 0.5 + pow(s, 4.0) * 0.16);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function srgb(hex) {
  return new T.Color(hex);
}

function noisy(ctx, w, h, colors, count, size) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.1 + Math.random() * 0.24;
    const s = size * (0.4 + Math.random());
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

// Асфальт с разметкой. Текстура повторяется вдоль дороги
function roadTexture(p, world) {
  return canvasTexture(512, 1024, (c, w, h) => {
    c.fillStyle = p.road;
    if (world === 0) {
      const tint = c.createLinearGradient(0, 0, w, 0);
      for (const [at, color] of [[0, '#bc2d55'], [0.10, '#d43b57'], [0.41, '#ea5366'], [0.58, '#e94058'], [0.88, '#dc3c54'], [1, '#be2c52']]) tint.addColorStop(at, color);
      c.fillStyle = tint;
    }
    c.fillRect(0, 0, w, h);
    noisy(c, w, h, ['#00000030', '#ffffff24', p.roadLight], 5200, 3);
    if (world === 0) {
      // Продольные мазки на каучуковом полотне показывают движение, не имитируя препятствия.
      for (let i = 0; i < 80; i++) {
        c.fillStyle = i % 2 ? '#f9869266' : '#9a163747';
        c.fillRect(rand(i * 2.1) * w, rand(i + 819) * h, 0.6 + rand(i + 5), 14 + rand(i + 3) * 55);
      }
    }
    // Полосы движения и края
    const strip = (x, width) => c.fillRect(x - width / 2, 0, width, h);
    c.fillStyle = p.roadLight;
    c.globalAlpha = world === 0 ? 0.12 : 0.35;
    strip(w * 0.215, 92);
    strip(w * 0.5, 92);
    strip(w * 0.785, 92);
    c.globalAlpha = 1;
    c.fillStyle = p.line;
    strip(w * 0.018, 10);
    strip(w * 0.982, 10);
    if (world === 0) {
      // Printed sidelane garnish only; it cannot masquerade as a pickup.
      for (const x of [w * .049, w * .951]) {
        for (let y = 16; y < h; y += 84) {
          c.lineWidth = 3.2;
          c.strokeStyle = '#ffcb9c9b';
          c.beginPath(); c.moveTo(x - 5, y + 10); c.lineTo(x, y); c.lineTo(x + 5, y + 10); c.stroke();
          c.strokeStyle = '#fa869393';
          c.lineWidth = 1.2;
          c.strokeRect(x - 4, y + 14, 8, 25);
        }
      }
    }
    for (const x of [w * 0.357, w * 0.643]) {
      for (let y = 0; y < h; y += 256) c.fillRect(x - 5, y + (world === 0 ? 24 : 40), 10, world === 0 ? 192 : 140);
    }
  }, { repeat: true, aniso: 8 });
}

// Глянцевые участки на дороге отражают небо (PMREM) и вспышки от выстрелов
function roadRoughnessTexture(world) {
  return canvasTexture(256, 512, (c, w, h) => {
    // Чем темнее пиксель, тем сильнее глянец
    c.fillStyle = world === 0 ? '#d8d8d8' : world === 1 ? '#8a8a8a' : '#a8a8a8';
    c.fillRect(0, 0, w, h);
    noisy(c, w, h, ['#ffffff44', '#00000040'], 1600, 6);
    c.fillStyle = world === 0 ? '#b2b2b2' : world === 1 ? '#3c3c3c' : '#555555';
    c.globalAlpha = 0.55;
    for (const x of [w * 0.215, w * 0.5, w * 0.785]) c.fillRect(x - 24, 0, 48, h);
    if (world === 1) {
      c.fillStyle = '#222222';
      c.globalAlpha = 0.7;
      for (let i = 0; i < 65; i++) c.fillRect(Math.random() * w, Math.random() * h, 4 + Math.random() * 8, 18 + Math.random() * 40);
    }
    c.globalAlpha = 1;
  }, { repeat: true, srgb: false, aniso: 4 });
}

function groundTexture(p, world) {
  return canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = p.ground[0];
    c.fillRect(0, 0, w, h);
    noisy(c, w, h, [p.ground[1], p.ground[2]], 1400, 7);
    if (world === 0) {
      // Тонкие полосы облачного моря внизу
      c.strokeStyle = p.ground[2];
      c.lineWidth = 8;
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 26 + Math.random() * 44;
        c.globalAlpha = 0.35;
        c.beginPath();
        c.arc(x, y, r, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      }
    } else if (world === 1) {
      // Блёстки на бирюзовом мху
      for (let i = 0; i < 120; i++) {
        c.globalAlpha = 0.5 + Math.random() * 0.5;
        c.fillStyle = i % 3 ? '#caffef' : '#ffb7ec';
        c.beginPath();
        c.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2.5, 0, 7);
        c.fill();
      }
    } else {
      // Трещины с лавой
      c.strokeStyle = '#ff8a2a';
      c.shadowColor = '#ffb347';
      c.shadowBlur = 8;
      for (let i = 0; i < 12; i++) {
        c.lineWidth = 1.5 + Math.random() * 3;
        c.globalAlpha = 0.85;
        c.beginPath();
        let x = Math.random() * w;
        let y = Math.random() * h;
        c.moveTo(x, y);
        for (let j = 0; j < 5; j++) {
          x += (Math.random() - 0.5) * 70;
          y += 12 + Math.random() * 34;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.shadowBlur = 0;
    }
    c.globalAlpha = 1;
  }, { repeat: true, aniso: 4 });
}

function curbTexture(p) {
  return canvasTexture(16, 64, (c, w, h) => {
    c.fillStyle = p.curb[0];
    c.fillRect(0, 0, w, h / 2);
    c.fillStyle = p.curb[1];
    c.fillRect(0, h / 2, w, h / 2);
  }, { repeat: true, aniso: 4 });
}

// ---------- Пейзаж ----------

function bush(k, x, z, s, seed, colors) {
  for (let i = 0; i < 5; i++) {
    const a = rand(seed + i) * 6.28;
    const r = rand(seed + i * 2) * 0.55 * s;
    const q = (0.42 + rand(seed + i * 3) * 0.35) * s;
    k.blob(colors[i % colors.length], x + Math.cos(a) * r, q * 0.72, z + Math.sin(a) * r, q);
  }
}

function crystal(k, g, x, z, s, seed, colors) {
  const count = 3 + Math.floor(rand(seed) * 3);
  for (let i = 0; i < count; i++) {
    const a = rand(seed + i) * 6.28;
    const r = i ? 0.5 * s : 0;
    const h = (i ? 1.6 + rand(seed + i * 2) * 1.8 : 3.6) * s;
    const w = (i ? 0.26 : 0.42) * s;
    const color = colors[(i + Math.floor(seed)) % colors.length];
    const tiltX = i ? Math.sin(a) * 0.32 : 0;
    const tiltZ = i ? -Math.cos(a) * 0.32 : 0;
    const shard = new T.CylinderGeometry(w * 0.82, w, h * 0.72, 6);
    const tip = new T.ConeGeometry(w * 0.82, h * 0.28, 6).translate(0, h * 0.5, 0);
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    k.add(flat(place(shard, px, h * 0.34, pz, 1, 1, 1, tiltX, a, tiltZ)), color);
    g.add(flat(place(tip, px, h * 0.34, pz, 1, 1, 1, tiltX, a, tiltZ)), color, 1.55);
  }
}

function mushroom(k, g, x, z, s, seed) {
  const caps = [0xff5fc0, 0xb76bff, 0x35e0ff, 0xffc531];
  const cap = caps[Math.floor(rand(seed) * caps.length)];
  k.cyl(0xf3e7ff, x, 1.0 * s, z, 0.2 * s, 0.34 * s, 2 * s, 0, 0, 0, 10);
  k.add(place(new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, 1.85 * s, z, 1.15 * s, 0.82 * s, 1.15 * s), cap);
  k.cyl(0xe2d0ff, x, 1.84 * s, z, 1.12 * s, 0.45 * s, 0.1 * s, 0, 0, 0, 16);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + seed;
    g.add(place(new T.SphereGeometry(1, 8, 6), x + Math.cos(a) * 0.66 * s, 2.38 * s, z + Math.sin(a) * 0.66 * s, 0.14 * s), 0xfff6c9, 1.5);
  }
}

function spike(k, g, x, z, s, seed) {
  const n = 3 + Math.floor(rand(seed) * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(seed + i) * 6.28;
    const r = i ? rand(seed + i * 2) * 1.1 * s : 0;
    const h = (i ? 1.8 + rand(seed + i * 3) * 2.2 : 4.6) * s;
    const w = (i ? 0.5 : 0.8) * s;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    k.add(flat(place(new T.ConeGeometry(w, h, 5), px, h / 2, pz, 1, 1, 1, Math.sin(a) * 0.12, a, -Math.cos(a) * 0.12)), i % 2 ? 0x37233f : 0x4c2f50);
    // Раскалённая трещина
    g.add(place(new T.BoxGeometry(0.07 * s, h * 0.5, 0.07 * s), px + Math.cos(a) * w * 0.3, h * 0.26, pz + Math.sin(a) * w * 0.3, 1, 1, 1, 0, a, 0), 0xff8a2a, 2.6);
  }
}

function lavaPool(g, k, x, z, s, seed) {
  const pool = new T.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  g.add(place(pool, x, 0.05, z, 2.4 * s, 1, (1.2 + rand(seed)) * s), 0xff7a1f, 2.3);
  g.add(place(pool, x + 0.3 * s, 0.07, z, 1.2 * s, 1, 0.7 * s), 0xffd24a, 3.2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28;
    k.rock(0x2a1b30, x + Math.cos(a) * 2.5 * s, 0.1, z + Math.sin(a) * (1.3 + rand(seed)) * s, 0.5 * s, 0.32 * s, 0.5 * s, seed + i);
  }
}

// Арка над дорогой: пролетает над головой и хорошо передаёт скорость
function arch(k, g, z, p) {
  const [a, b] = p.far;
  for (const s of [-1, 1]) {
    k.box(a, s * 8.1, 4.6, z, 1.5, 9.2, 1.5);
    k.box(b, s * 8.1, 0.45, z, 2.1, 0.9, 2.1);
    k.box(b, s * 8.1, 8.9, z, 2.0, 0.7, 2.0);
    g.add(place(new T.BoxGeometry(0.25, 6.4, 0.08), s * 8.1 - s * 0.55, 4.6, z + 0.78), p.glowLine, 2.2);
  }
  for (const sign of [-1, 1]) {
    const cap = place(new T.BoxGeometry(6.6, 1.12, 1.5), sign * 5.1, 10.1, z);
    cap.rotateZ(-sign * 0.25);
    k.add(cap, b);
    const strip = place(new T.BoxGeometry(6.2, 0.16, 0.08), sign * 5.1, 10.1, z + 0.78);
    strip.rotateZ(-sign * 0.25);
    g.add(strip, p.glowLine, 1.35);
  }
  k.box(a, 0, 11, z, 4.7, 0.88, 1.2);
  g.add(place(new T.OctahedronGeometry(0.74), 0, 11, z + 0.82), p.glowLine, 1.7);

}

// Один участок длиной L по обе стороны дороги
function buildSegment(world, p, L, seedBase) {
  const k = new Kit();
  const big = new Kit();
  const g = new Kit();
  const seed = (i) => seedBase + i * 1.37;
  const side = (i) => (rand(seed(i) + 3) > 0.5 ? 1 : -1);
  if (world === 0) {
    canyonRails(big, g, L);
    // Опоры уходят вниз под полотно; фиолетовые утёсы и зелень не заходят на полосы.
    for (let i = 0; i < 6; i++) {
      const z = -((i + 0.5) / 6) * L;
      for (const d of [-1, 1]) {
        big.box(0x9f4f86, d * 4.9, -3.2, z, 1.9, 6, 2.1, 0, 0, 0, 0.12);
        big.box(0xd96687, d * 4.9, -0.38, z, 3.1, 0.54, 2.8, 0, 0, 0, 0.08);
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = side(i + 20) * (12 + rand(seed(i) + 2) * 12);
      const z = -(i + rand(seed(i) + 6)) * L / 8;
      const r = 2.2 + 2.5 * rand(seed(i));
      k.rock(i % 2 ? 0xae77a0 : 0xcc819d, x, -2.6, z, r * 1.6, 3.4, r, seed(i));
      k.blob(i % 2 ? 0x72b939 : 0x91c942, x, -0.05, z, r * 1.48, 0.87, r * 0.92);
      bush(k, x - 0.7, z, 0.82 + rand(seed(i) + 44), seed(i), [0x57b249, 0x97cc43, 0xc4e06b]);
    }
  } else if (world === 1) {
    const hues = [[0xff5fc0, 0xff9ee0], [0x35e0ff, 0x8ff5ff], [0xb76bff, 0xdcb0ff], [0x4dffa6, 0xb4ffd8]];
    for (let i = 0; i < 26; i++) {
      const s = side(i + 20);
      const x = s * (7.8 + rand(seed(i) + 11) * 22);
      const z = -rand(seed(i) + 13) * L;
      const r = rand(seed(i) + 17);
      if (r < 0.48) crystal(k, g, x, z, 0.9 + rand(seed(i)) * 1.5 + Math.abs(x) * 0.03, seed(i), hues[i % hues.length]);
      else if (r < 0.74) mushroom(k, g, x, z, 0.8 + rand(seed(i)) * 1.1, seed(i));
      else if (r < 0.88) k.rock(0x5a4bb8, x, 0.4, z, 1 + rand(seed(i)) * 1.3, 0.8 + rand(seed(i) + 1) * 0.8, 1.1, seed(i));
      else bush(k, x, z, 0.8 + rand(seed(i)) * 0.5, seed(i), [0x2fe0b8, 0x8bf5d6, 0xff9ee0]);
    }
    for (let i = 0; i < 6; i++) {
      const z = -((i + rand(seed(i))) / 6) * L;
      big.rock(0x6d56cf, side(i) * (24 + rand(seed(i) + 1) * 16), 1.4, z, 4.5 + rand(seed(i)) * 4, 3 + rand(seed(i) + 2) * 4.5, 4.5, seed(i));
    }
  } else {
    for (let i = 0; i < 22; i++) {
      const s = side(i + 20);
      const x = s * (7.8 + rand(seed(i) + 11) * 22);
      const z = -rand(seed(i) + 13) * L;
      const r = rand(seed(i) + 17);
      if (r < 0.46) spike(k, g, x, z, 0.8 + rand(seed(i)) * 1 + Math.abs(x) * 0.03, seed(i));
      else if (r < 0.72) lavaPool(g, k, x * 1.1, z, 0.9 + rand(seed(i)) * 0.8, seed(i));
      else k.rock(0x3b2640, x, 0.45, z, 1 + rand(seed(i)) * 1.4, 0.8 + rand(seed(i) + 1) * 1, 1.1, seed(i));
    }
    for (let i = 0; i < 7; i++) {
      const z = -((i + rand(seed(i))) / 7) * L;
      big.rock(0x4c2f50, side(i) * (24 + rand(seed(i) + 1) * 16), 1.2, z, 4.5 + rand(seed(i)) * 4, 3 + rand(seed(i) + 2) * 5, 4.5, seed(i));
    }
  }
  if (world !== 0) arch(big, g, -L * 0.5, p);
  return { body: k.build({ y0: 0, y1: 3.5, low: 0.72, high: 1 }), big: big.build({ y0: 0, y1: 5, low: 0.78, high: 1 }), light: g.parts.length ? g.build() : null };
}

function buildBackdrop(world, p) {
  if (world === 0) return canyonBackdrop();
  const k = new Kit();
  const g = new Kit();
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const a = -2.4 + t * 1.7 * Math.PI * 0.9;
    const dist = 205 + rand(i) * 60;
    const x = Math.cos(a) * dist * 1.25;
    const z = Math.sin(a) * dist;
    if (z > -70) continue;
    const h = 26 + rand(i + 3) * 50;
    const w = 26 + rand(i + 5) * 34;
    const color = p.far[i % p.far.length];
    k.add(flat(place(new T.ConeGeometry(w, h, world === 1 ? 5 : 6), x, h / 2 - 8, z, 1, 1, 1, 0, i, 0)), color);
  }
  if (world === 2) {
    // Вулкан на горизонте: жерло светится
    const x = 52;
    const z = -225;
    k.add(flat(place(new T.CylinderGeometry(24, 96, 100, 9, 3), x, 42, z)), 0x4a2545);
    g.add(place(new T.CylinderGeometry(23, 23, 2.5, 18), x, 92.5, z), 0xffb347, 3.6);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28;
      g.add(place(new T.BoxGeometry(4.6, 66, 1.5), x + Math.cos(a) * 44, 54, z + 20 + Math.sin(a) * 7, 1, 1, 1, 0, a * 0.2, Math.cos(a) * 0.5), 0xff7a1f, 2.5);
    }
  }
  return { body: k.build(), light: g.parts.length ? g.build() : null };
}

function buildClouds(p, world) {
  const k = new Kit();
  const count = world === 2 ? 11 : 16;
  for (let i = 0; i < count; i++) {
    const x = (rand(i + 1) - 0.5) * 340;
    const y = (world === 0 ? 19 : 38) + rand(i + 2) * (world === 0 ? 40 : 42);
    const z = -80 - rand(i + 3) * 170;
    const s = 5 + rand(i + 4) * 8;
    for (let j = 0; j < 6; j++) {
      const q = s * (0.55 + rand(i * 5 + j) * 0.6);
      const dx = (j - 2.5) * s * 0.72;
      k.ball(p.cloud, x + dx, y + rand(i + j) * s * 0.3, z, q * 1.2, q * 0.74, q);
    }
  }
  const geo = k.build();
  const nor = geo.attributes.normal;
  const col = geo.attributes.color;
  const top = srgb(p.cloud);
  const low = srgb(p.cloudShade);
  const c = new T.Color();
  for (let i = 0; i < nor.count; i++) {
    c.copy(low).lerp(top, Math.max(0, Math.min(1, nor.getY(i) * 0.8 + 0.55)));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return geo;
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.index = -1;
    this.cache = [];
    this.L = 110;
    this.body = toyMaterial({ roughness: 0.82, rim: 0.35 });
    this.glow = glowMaterial();
    this.farMat = new T.MeshLambertMaterial({ vertexColors: true, fog: false });

    this.uniforms = {
      uZenith: { value: new T.Color() }, uSky: { value: new T.Color() }, uHorizon: { value: new T.Color() },
      uSun: { value: new T.Color() }, uSunAt: { value: new T.Vector3() },
    };
    this.sky = new T.Mesh(new T.SphereGeometry(1, 32, 16), new T.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: this.uniforms, side: T.BackSide, depthWrite: false, depthTest: true, fog: false,
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    this.groundMat = new T.MeshStandardMaterial({ roughness: 0.96 });
    this.ground = new T.Mesh(new T.PlaneGeometry(420, 420, 12, 70).rotateX(-Math.PI / 2), this.groundMat);
    this.ground.position.set(0, -0.32, -120);
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    this.roadMat = new T.MeshStandardMaterial({ roughness: 0.82 });
    this.road = new T.Mesh(new T.PlaneGeometry(11.6, 260, 2, 90).rotateX(-Math.PI / 2), this.roadMat);
    this.road.position.set(0, 0, -105);
    this.road.receiveShadow = true;
    scene.add(this.road);

    this.curbMat = new T.MeshStandardMaterial({ roughness: 0.6 });
    this.curbs = [-1, 1].map((s) => {
      const m = new T.Mesh(new T.BoxGeometry(0.62, 0.42, 260, 1, 1, 90), this.curbMat);
      m.position.set(s * 6.05, 0.0, -105);
      m.receiveShadow = true;
      scene.add(m);
      return m;
    });
    this.edgeMat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.edges = [-1, 1].map((s) => {
      const m = new T.Mesh(new T.BoxGeometry(0.07, 0.05, 260, 1, 1, 90), this.edgeMat);
      m.position.set(s * 5.68, 0.03, -105);
      scene.add(m);
      return m;
    });

    this.segments = [0, 1].map(() => {
      const root = group(scene);
      const body = new T.Mesh(new T.BufferGeometry(), this.body);
      body.castShadow = true;
      body.receiveShadow = true;
      const big = new T.Mesh(new T.BufferGeometry(), this.body);
      big.receiveShadow = true;
      const light = new T.Mesh(new T.BufferGeometry(), this.glow);
      root.add(body, big, light);
      return { root, body, big, light };
    });
    this.backdrop = group(scene);
    this.backBody = new T.Mesh(new T.BufferGeometry(), this.farMat);
    this.backLight = new T.Mesh(new T.BufferGeometry(), this.glow);
    this.empty = new T.BufferGeometry();
    this.waterfalls = new T.Mesh(this.empty, waterfallMaterial());
    this.spray = new T.Points(this.empty,sprayMaterial());
    this.mistMotion=matchMedia('(prefers-reduced-motion: reduce)');
    this.spray.frustumCulled=false;
    this.spray.renderOrder=2;
    this.spray.material.uniforms.uScreen.value=renderer.getPixelRatio() || 1;
    this.backdrop.add(this.backBody, this.backLight, this.waterfalls, this.spray);
    this.clouds = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, fog: false }));
    scene.add(this.clouds);

    this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
    scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -26;
    cam.right = 26;
    cam.top = 42;
    cam.bottom = -42;
    cam.near = 1;
    cam.far = 110;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun, this.sun.target);
    scene.fog = new T.Fog(0xffffff, 60, 200);
    this.setWorld(0);
  }

  // Всё тяжёлое считается один раз на мир и остаётся в памяти: смена мира не тормозит
  assets(world) {
    if (this.cache[world]) return this.cache[world];
    const p = PALETTES[world];
    const pm = new T.PMREMGenerator(this.renderer);
    const dome = new T.Scene();
    const geo = new T.SphereGeometry(50, 24, 14);
    const col = new Float32Array(geo.attributes.position.count * 3);
    const c = new T.Color();
    const pos = geo.attributes.position;
    const sunDir = new T.Vector3(...p.sunAt).normalize();
    const v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      if (v.y < 0) c.set(p.ground[0]).lerp(srgb(p.horizon), Math.max(0, 1 + v.y * 5));
      else c.set(p.horizon).lerp(srgb(p.sky), Math.min(1, v.y * 3.5)).lerp(srgb(p.zenith), Math.min(1, Math.max(0, v.y - 0.3) * 1.4));
      c.multiplyScalar(1 + Math.pow(Math.max(0, v.dot(sunDir)), 12) * 4);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    dome.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const env = pm.fromScene(dome, 0.03).texture;
    geo.dispose();
    pm.dispose();

    const road = roadTexture(p, world);
    road.repeat.set(1, 13);
    const roadRough = roadRoughnessTexture(world);
    roadRough.repeat.set(1, 13);
    const ground = groundTexture(p, world);
    ground.repeat.set(22, 22);
    const curb = curbTexture(p);
    curb.repeat.set(1, 40);
    this.cache[world] = {
      env, road, roadRough, ground, curb,
      segments: [buildSegment(world, p, this.L, 10 + world * 100), buildSegment(world, p, this.L, 60 + world * 100)],
      backdrop: buildBackdrop(world, p),
      clouds: buildClouds(p, world),
    };
    return this.cache[world];
  }

  setWorld(world) {
    if (world === this.index) return;
    this.index = world;
    const p = PALETTES[world];
    const a = this.assets(world);
    this.palette = p;
    this.uniforms.uZenith.value.set(p.zenith);
    this.uniforms.uSky.value.set(p.sky);
    this.uniforms.uHorizon.value.set(p.horizon);
    this.uniforms.uSun.value.set(p.sun);
    this.uniforms.uSunAt.value.set(...p.sunAt).normalize();
    this.scene.environment = a.env;
    this.scene.environmentIntensity = 0.45;
    this.scene.fog.color.set(p.fog);
    this.scene.fog.near = p.fogNear;
    this.scene.fog.far = p.fogFar;
    this.hemi.color.set(p.hemi[0]);
    this.hemi.groundColor.set(p.hemi[1]);
    this.hemi.intensity = p.hemi[2];
    this.sun.color.set(p.light[0]);
    this.sun.intensity = p.light[1];
    // Свет падает сзади и сбоку от камеры: фигуры объёмные, а тени ложатся вперёд и вбок
    this.sun.position.set(-p.sunAt[0] * 34 + 9, 44, 34);
    this.sun.target.position.set(0, 0, -14);
    rimColor.value.set(p.rim);
    rimPower.value = p.rimK;
    this.roadMat.map = a.road;
    this.roadMat.roughnessMap = a.roadRough;
    this.roadMat.roughness = 1;
    this.ground.position.y = world === 0 ? -6.5 : -0.32;
    this.groundMat.map = a.ground;
    this.curbMat.map = a.curb;
    this.roadMat.needsUpdate = this.groundMat.needsUpdate = this.curbMat.needsUpdate = true;
    this.edgeMat.color.copy(hdr(p.glowLine, 1.35));
    this.segments.forEach((seg, i) => {
      seg.body.geometry = a.segments[i].body;
      seg.big.geometry = a.segments[i].big;
      seg.light.geometry = a.segments[i].light || new T.BufferGeometry();
    });
    this.backBody.geometry = a.backdrop.body;
    this.backLight.geometry = a.backdrop.light || this.empty;
    this.waterfalls.visible = Boolean(a.backdrop.fall);
    this.waterfalls.geometry = a.backdrop.fall || this.empty;
    this.spray.geometry=a.backdrop.dust || this.empty;
    this.spray.visible=Boolean(a.backdrop.dust);
    this.clouds.geometry = a.clouds;
  }

  update(dt, scroll, camera, time) {
    const a = this.cache[this.index];
    a.road.offset.y = (scroll / 20) % 1;
    a.roadRough.offset.y = a.road.offset.y;
    a.ground.offset.y = (scroll / (420 / 22)) % 1;
    a.curb.offset.y = (scroll / (260 / 40)) % 1;
    const L = this.L;
    this.segments.forEach((seg, i) => {
      seg.root.position.z = ((scroll + i * L) % (2 * L)) + 40 - L;
    });
    this.sky.position.copy(camera.position);
    this.sky.scale.setScalar(300);
    this.backdrop.position.x = camera.position.x * 0.5;
    this.clouds.position.x = camera.position.x * 0.3 + Math.sin(time * 0.03) * 8;
    this.waterfalls.material.uniforms.uTime.value = time;
    this.spray.material.uniforms.uTime.value=this.mistMotion.matches?0:time;
    if (this.index === 2) this.glow.color.setScalar(1 + Math.sin(time * 2.2) * 0.14);
    else this.glow.color.setScalar(1);
  }
}
