// 3D «Заводного Скока»: верстак мастерской игрушек, стена с инструментами и полками,
// гайки, винтики, кнопки, кубики-платформы, золотые шестерёнки, флажки на карандашах,
// коробка с деталями и шарнирный заводной кролик.
// Логика (jump.js) живёт в плоскости: x — вдоль верстака, y — вверх; в 3D это (x, y, 0).
import * as T from "../vendor/three/three.module.min.js?v=97fb4cb8";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=97fb4cb8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=97fb4cb8";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=97fb4cb8";
import { polish } from "./gfx.js?v=97fb4cb8";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=97fb4cb8";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=97fb4cb8";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=97fb4cb8";
import { HERO } from "./jump.js?v=97fb4cb8";
import { makeRabbit, poseRabbit } from "./rabbit.js?v=carved-ear261214a";
import { buildWorkshop } from "./workshop.js?v=workshop262209a";

const pie = Math.PI;
const clamp = T.MathUtils.clamp;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const metal = (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.28, ...extra });

// Темы трасс: стена, дерево верстака, свет
export const THEMES = {
  bench: { wall: "#385f7c", dots: "#253e4f", wood: ["#e6a862", "#d18b4c", "#ad612f"], light: 0xffe6be, hemi: [0xd6e7ff, 0x9e7052, 0.91], sun: 2.34, fog: "#405b70", bulbs: false },
  blocks: { wall: "#605c84", dots: "#443c58", wood: ["#eab276", "#d2945d", "#a16740"], light: 0xffdfc4, hemi: [0xe8e5ff, 0xa57960, 0.83], sun: 2.35, fog: "#53435f", bulbs: false },
  sewing: { wall: "#656087", dots: "#474561", wood: ["#e0ad80", "#c48d66", "#955d43"], light: 0xffe2d5, hemi: [0xe8dcff, 0x986877, 0.84], sun: 2.32, fog: "#4b4666", bulbs: true },
  workshop: { wall: "#283858", dots: "#26243f", wood: ["#bd8b5a", "#a87143", "#784c32"], light: 0xffcc89, hemi: [0xc1dbff, 0x895241, 0.75], sun: 2.17, fog: "#272d48", bulbs: true, night: true },
};

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const glowTex = canvasTexture(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
const glowSprite = (color, size, opacity = 0.9) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
};
function rng(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  };
}

// ---------- Шестерёнка ----------
function gearShape(r, teeth, depth = 0.07, hole = 0.3) {
  const s = new T.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * pie * 2;
    const q = i % 4;
    const rr = q === 1 || q === 2 ? r : r * 0.8;
    const p = [Math.cos(a) * rr, Math.sin(a) * rr];
    i ? s.lineTo(...p) : s.moveTo(...p);
  }
  const h = new T.Path();
  h.absarc(0, 0, r * hole, 0, pie * 2, true);
  s.holes.push(h);
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const GEAR_GEO = gearShape(0.3, 10);
const GEAR_MAT = new T.MeshStandardMaterial({ color: "#e5aa28", metalness: 0.78, roughness: 0.23, emissive: "#ff9a1f", emissiveIntensity: 0.17 });
const GEAR_TRIM = new T.TorusGeometry(0.13, 0.016, 7, 23);
const GEAR_RIVET = new T.SphereGeometry(1,9,7);
const GEAR_EDGE = metal("#f2c168",{roughness:.37,emissive:"#b67037",emissiveIntensity:.23});
const GEAR_KEEP = new Set([GEAR_GEO,GEAR_TRIM,GEAR_RIVET]);

// ---------- Препятствия ----------
const STEEL = metal("#c2c9cc", { roughness: 0.32 });
function machinedThread(radius,base,pitch,turns,wire) {
  const count=Math.ceil(turns*15), points=[];
  for(let i=0;i<=count;i++){
    const u=i/count,a=u*turns*2*pie;
    points.push(new T.Vector3(radius*Math.cos(a),base+u*pitch*turns,radius*Math.sin(a)));
  }
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points),count,wire,6,false);
  geo.name="continuous-machined-thread";
  return new T.Mesh(geo,STEEL);
}

function nutMesh() {
  const shape = new T.Shape();
  for (let k=0;k<6;k++) {
    const a= k * pie / 3, x= Math.cos(a) * 0.473, z= Math.sin(a) * 0.473;
    if(k) shape.lineTo(x,z); else shape.moveTo(x,z);
  }
  shape.closePath();
  const hole = new T.Path();
  hole.absarc(0,0,0.231,0,pie*2,true);
  shape.holes.push(hole);
  const geo=new T.ExtrudeGeometry(shape, {depth:0.596,bevelEnabled:true,bevelSize:0.028,bevelThickness:0.032,bevelSegments:2,curveSegments:12});
  geo.rotateX(-pie/2);
  const g = new T.Group(), nut = new T.Mesh(geo, STEEL);
  nut.position.y = 0.032;
  g.add(nut);
  g.add(machinedThread(.222,.189,.083,4.35,.012));
  return g;
}
function boltMesh() {
  const g = new T.Group();
  const head = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.2, 6), STEEL);
  head.rotation.y = pie / 6;
  head.position.y = 0.1;
  g.add(head);
  const shaft = new T.Mesh(new T.CylinderGeometry(0.115, 0.115, 0.72, 16), STEEL);
  shaft.position.y = 0.2 + 0.36;
  g.add(shaft);
  g.add(machinedThread(.113,.265,.094,6.64,.022));
  const tip = new T.Mesh(new T.ConeGeometry(0.115, 0.13, 16), STEEL);
  tip.position.y = 0.92 + 0.065;
  g.add(tip);
  return g;
}
const TACK_COLORS = ["#ff4f6d", "#ffc533", "#3f8cff", "#3fdc7a"];
function tackMesh(k) {
  const g = new T.Group();
  const head = new T.Mesh(new T.CylinderGeometry(0.27, 0.29, 0.1, 22), glossy(TACK_COLORS[k % TACK_COLORS.length]));
  head.position.y = 0.05;
  g.add(head);
  const dome = new T.Mesh(new T.SphereGeometry(0.16, 16, 8, 0, pie * 2, 0, pie / 2), glossy(TACK_COLORS[k % TACK_COLORS.length]));
  dome.position.y = 0.1;
  dome.scale.y = 0.5;
  g.add(dome);
  const pin = new T.Mesh(new T.ConeGeometry(0.07, 0.34, 12), STEEL);
  pin.position.y = 0.08 + 0.17;
  g.add(pin);
  return g;
}
const LETTERS = "АБВГДЕЖЗИКЛМНОПРСТУФ";
function blockMesh(o, k) {
  const g = new T.Group();
  const w = o.x1 - o.x0,
    h = o.y1;
  const color = new T.Color(o.color || "#ff6f8f");
  const box = new T.Mesh(new RoundedBoxGeometry(w, h, 1.3, 3, 0.07), glossy(color, { roughness: 0.4, clearcoat: 0.4 }));
  box.position.set(w / 2, h / 2, 0);
  box.castShadow = box.receiveShadow = true;
  g.add(box);
  // Буквы на передней стенке, как на детских кубиках
  const n = Math.max(1, Math.round(w / 1.1));
  const tex = canvasTexture(128 * n, 128, (x, cw, ch) => {
    for (let i = 0; i < n; i++) {
      x.fillStyle = "#ffffff";
      x.beginPath();
      x.roundRect(i * 128 + 14, 14, 100, 100, 18);
      x.fill();
      x.fillStyle = "#" + color.clone().multiplyScalar(0.75).getHexString();
      x.font = "900 76px system-ui, sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(LETTERS[(k * 3 + i) % LETTERS.length], i * 128 + 64, 70);
    }
  });
  const side = Math.min(h * 0.82, 0.8);
  const face = new T.Mesh(new T.PlaneGeometry(Math.min(w - 0.2, side * n * 1.1), side), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 }));
  face.position.set(w / 2, h / 2, 0.652);
  g.add(face);
  return g;
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    const touch = matchMedia("(pointer: coarse)").matches;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.3 : 1.6));
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();
    this.scene.fog = new T.Fog(0xdff7ef, 30, 70);
    this.camera = new T.PerspectiveCamera(42, 1, 0.1, 200);
    this.hemi = new T.HemisphereLight(0xffffff, 0xe0b890, 1.15);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xfff2dc, 2.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(touch ? 1024 : 1536, touch ? 1024 : 1536);
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 8, bottom: -8, near: 1, far: 50 });
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.021;
    this.sun.shadow.radius = 2.5;
    this.fill = new T.DirectionalLight(0x9ad8ff, 0.92);
    this.fill.position.set(6,5,-4);
    this.scene.add(this.fill);
    this.scene.add(this.sun, this.sun.target);
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Светится только то, что ярче белого: гирлянды, искры, звёздочки (пастельная стена не «плывёт»)
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.30, 0.46, 1.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer, {vibrance:0.24, contrast:0.16, vignette:0.17, sharpen:0.18});
    this.glow = { on: !touch, slow: 0, seen: 0 };
    this.trackGroup = new T.Group();
    this.scene.add(this.trackGroup);
    this.makeParticles();
    this.launchRing = new T.Mesh(new T.RingGeometry(0.78, 0.93, 30),
      new T.MeshBasicMaterial({ color: "#ffe4a4", transparent: true, depthWrite: false,
        side: T.DoubleSide }));
    this.launchRing.rotation.x = -pie / 2;
    this.launchRing.visible = false;
    this.launchAt = -9;
    this.scene.add(this.launchRing);
    // Зайчик живёт вне трассы — между трассами не пересоздаётся
    this.hero = makeRabbit();
    this.heroShade = new T.Mesh(new T.PlaneGeometry(1.95,1.22), new T.MeshBasicMaterial({
      color:"#422516",map:glowTex,transparent:true,opacity:.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    }));
    this.heroShade.rotation.x=-pie/2;
    this.scene.add(this.heroShade,this.hero.group);
    this.stars = new T.Group();
    const starGeo = (() => {
      const s = new T.Shape();
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * pie * 2 + pie / 2,
          r = i % 2 ? 0.045 : 0.11;
        i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      return new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
    })();
    for (let k = 0; k < 3; k++) this.stars.add(new T.Mesh(starGeo, new T.MeshBasicMaterial({ color: new T.Color(2, 1.7, 0.4), toneMapped: false })));
    this.stars.visible = false;
    this.scene.add(this.stars);
    this.cam = { air: 0, off: new T.Vector3(3, 4, 14), look: new T.Vector3(4.5, 1.2, 0), y: 0 };
    this.resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.fitCamera();
    };
    new ResizeObserver(this.resize).observe(canvas);
    this.resize();
    this.onFrame = null;
    this.last = 0;
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }
  tween(seconds, update) {
    return new Promise((done) => this.tweens.push({ at: this.time, dur: this.motion.matches ? seconds * 0.5 : seconds, update, done }));
  }
  // ---------- Камера ----------
  // Подбор камеры под форму экрана: впереди игрушки должно быть видно не меньше AHEAD единиц
  // (тогда первое препятствие видно за 1,2 с до последнего момента отрыва — GR-4), сзади немного,
  // сверху — вся дуга прыжка. В узком экране камера поворачивается вдоль верстака.
  fitCamera(AHEAD = 11) {
    const cam = this.camera,
      a = cam.aspect;
    // Узкий экран: камера поворачивается вдоль верстака (вид три четверти) и смотрит шире
    const wide = clamp((a - 0.5) / 1.0, 0, 1);
    const yaw = T.MathUtils.lerp(0.98, 0.1, wide),
      pitch = T.MathUtils.lerp(0.33, 0.19, wide);
    cam.fov = T.MathUtils.lerp(56, 42, wide);
    cam.updateProjectionMatrix();
    const dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const pts = [new T.Vector3(AHEAD, 0.15, 0), new T.Vector3(-2.2, 0, 0), new T.Vector3(-1.2, 3.3, 0), new T.Vector3(AHEAD, 3.0, 0), new T.Vector3(0, -0.55, 0.9)];
    const v = new T.Vector3();
    const fits = (look, dist) => {
      cam.position.copy(look).addScaledVector(dir, -dist);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      return pts.every((p) => {
        v.copy(p).project(cam);
        return v.z < 1 && Math.abs(v.x) <= 0.95 && v.y >= -0.92 && v.y <= 0.74;
      });
    };
    let best = null;
    for (let lx = 1.5; lx <= 10; lx += 0.25) {
      const look = new T.Vector3(lx, 1.15, 0);
      let lo = 3,
        hi = 80;
      if (!fits(look, hi)) continue;
      for (let k = 0; k < 22; k++) {
        const m = (lo + hi) / 2;
        fits(look, m) ? (hi = m) : (lo = m);
      }
      if (!best || hi < best.dist) best = { lx, dist: hi };
    }
    best = best || { lx: 4.5, dist: 20 };
    // По высоте: опустить верстак к низу экрана, если по ширине место есть (меньше пустого пола)
    const dist = best.dist * 1.02;
    let ly = 1.15;
    for (let y = 1.15; y <= 4; y += 0.05) {
      const look = new T.Vector3(best.lx, y, 0);
      if (!fits(look, dist)) break;
      v.copy(pts[4]).project(cam);
      ly = y;
      if (v.y <= -0.82) break;
    }
    this.cam.look.set(best.lx, ly, 0);
    this.cam.yaw = yaw;
    // Мордочка и шестерёнки — к зрителю: при виде сзади-сбоку зайчик чуть поворачивается к камере
    this.hero.turn.rotation.y = -0.34 - (yaw - 0.1) * 0.69;
    for (const g of this.gears || []) g.g.rotation.y = -yaw * 0.85;
    this.cam.off.copy(dir).multiplyScalar(-dist);
    this.cam.dist = dist;
    // Туман только вдали — за стеной и в конце верстака
    this.scene.fog.near = dist + 10;
    this.scene.fog.far = dist + 55;
  }
  // Видна ли точка трассы, когда игрушка стоит в heroX на опоре supY (для проверки GR-4)
  visibleFrom(heroX, supY, px, py) {
    const cam = this.camera.clone();
    const look = new T.Vector3(heroX, supY, 0).add(this.cam.look);
    cam.position.copy(look).add(this.cam.off);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    const v = new T.Vector3(px, py, 0).project(cam);
    return { ok: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1, x: +v.x.toFixed(3), y: +v.y.toFixed(3) };
  }
  // ---------- Трасса ----------
  setTrack(def, P) {
    const G = this.trackGroup;
    const oldGeometry = new Set();
    G.traverse((o) => {
      if (o.geometry && !GEAR_KEEP.has(o.geometry)) oldGeometry.add(o.geometry);
    });
    for(const g of oldGeometry) g.dispose();
    G.clear();
    this.workshop?.dispose();
    this.launchAt = -9;
    this.def = def;
    this.P = P;
    const th = THEMES[def.theme] || THEMES.bench;
    this.theme = th;
    const x0 = def.start - 16,
      x1 = def.end + 18;
    this.scene.background = new T.Color(th.fog);
    this.scene.fog.color.set(th.fog);
    this.hemi.color.set(th.hemi[0]);
    this.hemi.groundColor.set(th.hemi[1]);
    this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.light);
    this.sun.intensity = th.sun;
    this.fill.intensity = th.night ? 0.70 : 0.90;
    this.workshop = buildWorkshop(G, {theme:th,x0,x1,start:def.start,end:def.end});
    // Препятствия
    this.obsMeshes = P.obs.map((o, k) => {
      let m;
      if (o.solid) m = blockMesh(o, k);
      else if (o.kind === "nut") m = nutMesh();
      else if (o.kind === "bolt") m = boltMesh();
      else {
        m = new T.Group();
        for (let q = 0; q < o.n; q++) {
          const t = tackMesh(q + k);
          t.position.x = 0.31 + q * 0.62;
          m.add(t);
        }
      }
      if (!o.solid) m.position.set(o.kind === "tacks" ? o.x0 : (o.x0 + o.x1) / 2, o.y0, 0);
      else m.position.set(o.x0, 0, 0);
      m.traverse((q) => {
        if (q.isMesh) {
          q.castShadow = true;
          if (!o.solid) q.material = q.material.clone();
        }
      });
      // Красное свечение при столкновении
      const halo = glowSprite("#ff3050", 2.2, 0);
      halo.position.set(o.solid ? (o.x1 - o.x0) / 2 : o.kind === "tacks" ? (o.x1 - o.x0) / 2 : 0, (o.y1 - o.y0) / 2, 0.4);
      m.add(halo);
      G.add(m);
      return { m, o, halo, flash: 0 };
    });
    // Шестерёнки
    this.gears = def.gears.map(([x, y], k) => {
      const g = new T.Group();
      const m = new T.Mesh(GEAR_GEO, GEAR_MAT);
      m.castShadow = true;
      for(const z of [-0.054,0.054]) {
        const trim = new T.Mesh(GEAR_TRIM, GEAR_MAT);
        trim.position.z=z; m.add(trim);
      }
      const rivets=new T.InstancedMesh(GEAR_RIVET,GEAR_EDGE,12);
      const pin=new T.Object3D();
      for(let j=0;j<12;j++){
        const a=j*pie/3;
        pin.position.set(Math.sin(a)*.176,Math.cos(a)*.176,j<6?.051:-.051);
        pin.rotation.z=-a;pin.scale.set(.024,.031,.013);
        pin.updateMatrix();rivets.setMatrixAt(j,pin.matrix);
      }
      rivets.computeBoundingSphere();m.add(rivets);
      g.add(m);
      const halo = glowSprite("#ffd84a", 0.85, 0.33);
      g.add(halo);
      g.position.set(x, y, 0);
      g.rotation.y = -(this.cam.yaw || 0) * 0.85;
      G.add(g);
      return { g, m, x, y, k, taken: false };
    });
    // Флажки на карандашах
    this.flags = def.checks.map((cx, k) => {
      const g = new T.Group();
      const pencil = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1.7, 6), glossy(["#ffc533", "#3fb4ff", "#ff6f8f", "#3fdc7a"][k % 4]));
      pencil.position.y = 0.85;
      g.add(pencil);
      const eraser = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.14, 12), matte("#ff9fb8"));
      eraser.position.y = 1.77;
      g.add(eraser);
      const base = new T.Mesh(new T.CylinderGeometry(0.28, 0.32, 0.16, 20), glossy("#ffffff"));
      base.position.y = 0.08;
      g.add(base);
      const flag = new T.Mesh(new T.PlaneGeometry(0.75, 0.48, 6, 1), new T.MeshStandardMaterial({ color: "#ffffff", side: T.DoubleSide, roughness: 0.6 }));
      flag.geometry.translate(0.375, 0, 0);
      flag.position.set(0.06, 1.5, 0);
      g.add(flag);
      g.position.set(cx, this.supportAt(cx), -0.95);
      g.traverse((o) => o.isMesh && (o.castShadow = true));
      G.add(g);
      return { g, flag, passed: false, x: cx };
    });
    // Старт: заводная подставка с табличкой; финиш: коробка с деталями
    G.add(this.startStand(def.start));
    this.box = this.partsBox(def.end);
    G.add(this.box.g);
    // Полоски «прыгай здесь»: в учебной трассе всегда, в остальных — после двух ошибок у одного места
    this.bands = P.steps.map((s) => {
      const y = this.supportAt(s.a) + 0.012;
      const band = new T.Mesh(
        new T.PlaneGeometry(s.b - s.a + HERO.w * 0.4, 1.1),
        new T.MeshBasicMaterial({
          map: canvasTexture(256, 96, (x, w, h) => {
            x.fillStyle = "rgba(80,240,140,0.55)";
            x.beginPath();
            x.roundRect(4, 4, w - 8, h - 8, 26);
            x.fill();
            x.strokeStyle = "rgba(255,255,255,0.95)";
            x.lineWidth = 6;
            x.setLineDash([16, 12]);
            x.stroke();
            x.fillStyle = "#ffffff";
            x.font = "900 52px system-ui, sans-serif";
            x.textAlign = "center";
            x.textBaseline = "middle";
            x.fillText("прыг!", w / 2, h / 2 + 3);
          }),
          transparent: true,
          depthWrite: false,
        }),
      );
      band.rotation.x = -pie / 2;
      band.position.set((s.a + s.b) / 2, y, 0.15);
      band.visible = !!def.training;
      band.renderOrder = 2;
      G.add(band);
      return band;
    });
    // Метка отрыва и след прыжка после столкновения
    this.mark = new T.Mesh(
      new T.PlaneGeometry(0.7, 0.7),
      new T.MeshBasicMaterial({
        map: canvasTexture(128, 128, (x) => {
          x.strokeStyle = "#ffffff";
          x.lineWidth = 16;
          x.lineCap = "round";
          x.beginPath();
          x.moveTo(24, 24);
          x.lineTo(104, 104);
          x.moveTo(104, 24);
          x.lineTo(24, 104);
          x.stroke();
        }),
        transparent: true,
        depthWrite: false,
        color: "#ff5f7a",
      }),
    );
    this.mark.rotation.x = -pie / 2;
    this.mark.visible = false;
    this.mark.renderOrder = 3;
    G.add(this.mark);
    this.trail = new T.InstancedMesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 }), 80);
    this.trail.count = 0;
    this.trail.frustumCulled = false;
    G.add(this.trail);
    this.path = [];
    // Зайчик на старт
    const h = this.hero;
    h.group.position.set(def.start, this.supportAt(def.start), 0);
    h.group.rotation.set(0, 0, 0);
    h.group.visible = true;
    h.group.scale.setScalar(1);
    this.cam.y = this.supportAt(def.start);
    this.cam.air = 0;
    h.kick = h.land = h.stride = 0;
    this.hitT = -9;
    this.finishT = null;
  }
  supportAt(x) {
    let s = 0;
    for (const o of this.P.obs) if (o.solid && x > o.x0 - 0.01 && x < o.x1 + 0.01 && o.y1 > s) s = o.y1;
    return s;
  }
  startStand(x) {
    const g = new T.Group();
    const disk = new T.Mesh(new T.CylinderGeometry(0.75, 0.85, 0.10, 30), glossy("#146494"));
    disk.position.set(x,-0.043,0);
    disk.receiveShadow = true;
    g.add(disk);
    const sign = new T.Mesh(
      new T.PlaneGeometry(1.4, 0.55),
      new T.MeshBasicMaterial({
        map: canvasTexture(256, 100, (c, w, h) => {
          c.fillStyle = "#3fb4ff";
          c.beginPath();
          c.roundRect(4, 4, w - 8, h - 8, 26);
          c.fill();
          c.fillStyle = "#fff";
          c.font = "900 56px system-ui, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText("СТАРТ", w / 2, h / 2 + 3);
        }),
        transparent: true,
      }),
    );
    sign.position.set(x - 0.6, 1.8, -1.2);
    g.add(sign);
    const pole = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.6, 8), glossy("#ffffff"));
    pole.position.set(x - 0.6, 0.8, -1.25);
    g.add(pole);
    return g;
  }
  partsBox(x) {
    const g = new T.Group();
    const card = matte("#e2b07a", { roughness: 0.9 }),
      cardIn = matte("#c8945c", { roughness: 0.95 });
    const W = 3.2,
      D = 2.4,
      H = 1.15;
    const bottom = new T.Mesh(new T.BoxGeometry(W, 0.06, D), cardIn);
    bottom.position.set(W / 2, 0.03, 0);
    g.add(bottom);
    const walls = [
      [W, H, 0.06, W / 2, H / 2, D / 2],
      [W, H, 0.06, W / 2, H / 2, -D / 2],
      [0.06, H * 0.55, D, 0, (H * 0.55) / 2, 0],
      [0.06, H, D, W, H / 2, 0],
    ];
    for (const [w, h, d, px, py, pz] of walls) {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), card);
      m.position.set(px, py, pz);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // Открытые клапаны
    const flaps = [];
    for (const [pz, s] of [[D / 2, 1], [-D / 2, -1]]) {
      const f = new T.Group();
      f.position.set(W / 2, H, pz);
      const p = new T.Mesh(new T.BoxGeometry(W, 0.05, D * 0.45), card);
      p.position.z = (s * D * 0.45) / 2;
      f.add(p);
      f.rotation.x = s * 0.5;
      g.add(f);
      flaps.push(f);
    }
    // Надпись и детали внутри
    const label = new T.Mesh(
      new T.PlaneGeometry(2.4, 0.6),
      new T.MeshBasicMaterial({
        map: canvasTexture(400, 100, (c, w, h) => {
          c.fillStyle = "#fff6e0";
          c.beginPath();
          c.roundRect(4, 4, w - 8, h - 8, 20);
          c.fill();
          c.fillStyle = "#c0603a";
          c.font = "900 58px system-ui, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText("⚙ ДЕТАЛИ ⚙", w / 2, h / 2 + 3);
        }),
        transparent: true,
      }),
    );
    label.position.set(W / 2, H * 0.55, D / 2 + 0.04);
    g.add(label);
    const R = rng(7);
    for (let k = 0; k < 16; k++) {
      const c = ["#ff4f6d", "#ffc533", "#3fb4ff", "#3fdc7a", "#b47cff"][k % 5];
      const geo = [new T.SphereGeometry(0.16, 12, 10), new T.BoxGeometry(0.26, 0.26, 0.26), new T.CylinderGeometry(0.12, 0.12, 0.3, 12)][k % 3];
      const m = new T.Mesh(geo, glossy(c));
      m.position.set(0.4 + R() * (W - 0.8), 0.2 + R() * 0.35, (R() - 0.5) * (D - 0.6));
      m.rotation.set(R() * 3, R() * 3, R() * 3);
      g.add(m);
    }
    const shine = glowSprite("#ffe066", 3.2, 0.5);
    shine.position.set(W / 2, H + 0.3, 0);
    g.add(shine);
    g.position.set(x, 0, 0);
    return { g, flaps, shine };
  }
  // ---------- События ----------
  event(e, run) {
    const h = this.hero,
      hx = run.hero.x,
      hy = run.hero.y;
    if (e.type === "jump") {
      h.kick = 1;
      if (!this.motion.matches) {
        this.launchRing.position.set(hx, hy + 0.045, 0);
        this.launchAt = this.time;
      }
      this.puff(new T.Vector3(hx, hy + 0.05, 0), 4, "#ffffff");
      this.path = [];
    } else if (e.type === "land") {
      h.land = 1;
      this.puff(new T.Vector3(hx, hy + 0.05, 0), 5, "#f6e2c8");
    } else if (e.type === "gear") {
      this.joyAt = this.time;
      const g = this.gears[e.g.id];
      if (g && !g.taken) {
        g.taken = true;
        const at = g.g.position.clone();
        this.burst(at, 14, ["#ffd84a", "#ffffff", "#ffb02e"], 3);
        const cool=this.motion.matches;
        const rz=g.m.rotation.z;
        this.tween(0.25, (p) => {
          if (!cool) {
            g.g.position.y=at.y+Math.sin(p*pie*.75)*.39;
            g.m.rotation.z=rz+p*pie*1.35;
            g.m.rotation.y=p*pie*.63;
            g.g.scale.setScalar(Math.max(0.001, 1 + p * .7 - p * p * 1.7));
          }
          g.g.visible = p < 1 && !cool;
        });
      }
    } else if (e.type === "check") {
      const f = this.flags[e.i - 1];
      if (f && !f.passed) {
        f.passed = true;
        f.flag.material.color.set("#3fdc7a");
        this.burst(f.g.position.clone().add(new T.Vector3(0.4, 1.5, 0)), 16, ["#3fdc7a", "#ffffff", "#ffd84a"], 3);
      }
    } else if (e.type === "hit") {
      this.hitT = this.time;
      const v = this.obsMeshes[e.o.i];
      if (v) v.flash = this.time;
      // Метка отрыва и след полёта
      if (e.takeoff !== null && e.advice !== "jump") {
        this.mark.position.set(e.takeoff, this.supportAt(e.takeoff) + 0.015, 0.15);
        this.mark.visible = true;
      }
      this.showTrail(e.advice !== "jump");
      this.burst(new T.Vector3(hx + 0.3, hy + 0.6, 0.2), 10, ["#ffffff", "#ffd84a"], 2.5);
      // Правильное место для прыжка — зелёная полоска рядом с крестиком
      const s = this.P.cover.get(e.o.i) || this.P.steps.find((q) => q.o === e.o);
      const k = this.P.steps.indexOf(s);
      if (k >= 0) {
        this.flashBand = k;
        this.bands[k].visible = true;
      }
      // Камера отъезжает назад, чтобы были видны и крестик, и зелёная полоска
      this.hitFocus = Math.min(e.takeoff ?? hx, s ? s.a : hx);
    } else if (e.type === "respawn") {
      this.mark.visible = false;
      this.trail.count = 0;
      if (this.flashBand !== undefined && !this.def.training && !this.keepBand?.has(this.flashBand)) this.bands[this.flashBand].visible = false;
      this.flashBand = undefined;
      this.path = [];
      h.kick = h.land = 0;
      h.group.position.set(run.hero.x, run.hero.y, 0);
      this.burst(new T.Vector3(run.hero.x, run.hero.y + 0.6, 0), 18, ["#ffffff", "#7fe8ff", "#ffd84a"], 2.5);
    } else if (e.type === "finish") {
      this.finishT = this.time;
      this.finishFrom = h.group.position.clone();
    }
  }
  // После двух ошибок у одного места полоска остаётся до конца трассы
  keepBandFor(k) {
    this.keepBand = this.keepBand || new Set();
    this.keepBand.add(k);
    if (this.bands[k]) this.bands[k].visible = true;
  }
  resetBands() {
    this.keepBand = new Set();
    this.bands?.forEach((b) => (b.visible = !!this.def.training));
  }
  showTrail(on) {
    if (!on || this.path.length < 2) {
      this.trail.count = 0;
      return;
    }
    const d = new T.Object3D();
    const pts = this.path,
      n = Math.min(80, Math.floor(pts.length / 2));
    for (let i = 0; i < n; i++) {
      const p = pts[Math.floor((i / n) * pts.length)];
      d.position.set(p.x, p.y + 0.4, 0.05);
      d.updateMatrix();
      this.trail.setMatrixAt(i, d.matrix);
    }
    this.trail.count = n;
    this.trail.instanceMatrix.needsUpdate = true;
  }
  // ---------- Кадр ----------
  sync(run, dt) {
    const t = this.time,
      calm = this.motion.matches;
    const h = this.hero,
      st = run.hero;
    const air = !st.ground;
    const running = run.state === "run" && !air;
    if (run.state !== "hit" && this.finishT === null) {
      h.group.position.set(st.x, st.y, 0);
      h.group.rotation.z = 0;
      if (air) this.path.push({ x: st.x, y: st.y });
    }
    const joy = Math.max(0,1-(t-(this.joyAt ?? -9))*2.4);
    poseRabbit(h,{time:t,dt,vy:st.vy,running,air:air || this.finishT!==null,calm,joy});
    this.workshop.animate(t,st.x,calm);
    // Столкновение: отскок назад, звёздочки над головой
    const since = t - this.hitT;
    if (run.state === "hit") {
      const p = clamp(since / 0.35, 0, 1);
      h.group.position.set(st.x - p * 0.35, st.y + Math.sin(p * pie) * 0.3, 0);
      h.group.rotation.z = calm ? 0 : p * 0.5;
      this.stars.visible = true;
      this.stars.children.forEach((s, k) => {
        const a = t * 5 + (k * pie * 2) / 3;
        s.position.set(h.group.position.x + Math.cos(a) * 0.35, h.group.position.y + 1.25 + Math.sin(a * 2) * 0.04, Math.sin(a) * 0.35);
        s.rotation.y = a;
      });
    } else this.stars.visible = false;
    // Подсветка препятствия после столкновения
    for (const v of this.obsMeshes) {
      const f = v.flash ? clamp(1 - (t - v.flash) / 1.4, 0, 1) : 0;
      if (f === 0 && !v.lit) continue;
      v.lit = f > 0;
      v.halo.material.opacity = calm ? (f > 0 ? 0.6 : 0) : f * (0.55 + 0.35 * Math.sin(t * 18));
      if (v.o.solid) continue;
      v.m.traverse((q) => q.isMesh && q.material.emissive && q.material.emissive.setRGB(f * 0.9, 0, f * 0.15));
    }
    // Шестерёнки крутятся
    for (const g of this.gears) {
      if (g.taken) continue;
      g.m.rotation.z = calm ? 0 : t * 1.8 + g.k;
      g.g.position.y = g.y + (calm ? 0 : Math.sin(t * 2.4 + g.k) * 0.04);
    }
    // Флажки колышутся
    for (const f of this.flags) f.flag.rotation.y = calm ? 0 : Math.sin(t * 3 + f.x) * 0.25;
    // Финиш: прыжок в коробку
    if (this.finishT !== null) {
      const p = clamp((t - this.finishT) / 0.9, 0, 1);
      const to = new T.Vector3(this.def.end + 1.6, 0.25, 0);
      h.group.position.lerpVectors(this.finishFrom, to, p);
      h.group.position.y += Math.sin(p * pie) * 1.8;
      h.group.rotation.z = calm ? 0 : -p * pie * 2;
      if (p === 1 && !this.boxDone) {
        this.boxDone = true;
        this.confetti(new T.Vector3(this.def.end + 1.6, 1.6, 0));
        this.burst(new T.Vector3(this.def.end + 1.6, 1.4, 0), 30, ["#ffd84a", "#ffffff", "#ff6f8f", "#3fdc7a"], 4);
      }
    } else this.boxDone = false;
    this.box.shine.material.opacity = 0.4 + 0.2 * Math.sin(t * 3);
    // Камера: едет вместе с игрушкой, по высоте плавно за опорой
    const supY = st.ground ? st.y : Math.min(this.cam.y, st.y);
    this.cam.y += (supY - this.cam.y) * (1 - Math.pow(0.15, dt));
    let camX = this.finishT !== null ? Math.min(h.group.position.x, this.def.end) : st.x;
    if (run.state === "hit" && this.hitFocus !== undefined) {
      const p = T.MathUtils.smoothstep(since, 0.1, 0.6);
      camX -= clamp(st.x - this.hitFocus - 1.5, 0, 5) * p;
    }
    // Рассеянная контактная тень читается даже при отключённой постобработке.
    const support = this.supportAt(st.x), offSurface = Math.max(0,st.y-support);
    this.heroShade.position.set(h.group.position.x,support+.022,0);
    this.heroShade.scale.set(1+offSurface*.28,1+offSurface*.27,1);
    this.heroShade.material.opacity=.36/(1+offSurface*.73);
    this.heroShade.visible=this.finishT===null;
    const lift = calm ? 0 : clamp(st.y - this.cam.y,0,3) * 0.17;
    this.cam.air += (lift - this.cam.air) * Math.min(1, dt * 5.2);
    const look = this.cam.target ??= new T.Vector3();
    look.set(camX, this.cam.y + this.cam.air, 0).add(this.cam.look);
    this.camera.position.copy(look).add(this.cam.off);
    this.camera.lookAt(look);
    this.sun.position.set(camX - 3.8, 8.5, 4.8);
    this.sun.target.position.set(camX + 3.2, 0, 0);
  }
  // Небольшой живой план для меню. Дистанция в гонке всегда рассчитывается отдельно.
  idle() {
    if (this.motion.matches) return;
    this.hero.head.rotation.z += Math.sin(this.time * 2.1) * 0.065;
    this.hero.head.rotation.y += Math.sin(this.time * 1.35) * 0.065;
  }
  // ---------- Частицы ----------
  makeParticles() {
    const n = 300;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.06, 0), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    this.puffs = new T.InstancedMesh(new T.SphereGeometry(0.1, 10, 8), new T.MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: 0.85 }), 120);
    this.puffs.frustumCulled = false;
    this.puffPool = Array.from({ length: 120 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1 }));
    this.puffNext = 0;
    for (let i = 0; i < 120; i++) this.puffs.setColorAt(i, new T.Color("#ffffff"));
    const c = 240;
    this.conf = new T.InstancedMesh(new T.PlaneGeometry(0.14, 0.22), new T.MeshBasicMaterial({ side: T.DoubleSide }), c);
    this.conf.frustumCulled = false;
    this.confPool = Array.from({ length: c }, () => ({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Vector3(), life: 0 }));
    this.confNext = 0;
    const cols = ["#ff4f6d", "#ffc533", "#3fdc7a", "#3fb4ff", "#8f5bff"];
    for (let i = 0; i < c; i++) this.conf.setColorAt(i, new T.Color(cols[i % cols.length]));
    this.scene.add(this.sparks, this.puffs, this.conf);
    this.dummy = new T.Object3D();
  }
  burst(at, count, colors, speed) {
    if (this.motion.matches) count = Math.ceil(count / 3);
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, new T.Color(colors[k % colors.length]));
      this.next = (this.next + 1) % this.pool.length;
      s.p.copy(at);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      s.max = s.life = 0.45 + Math.random() * 0.5;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  puff(at, count, color) {
    for (let k = 0; k < count; k++) {
      const s = this.puffPool[this.puffNext];
      this.puffs.setColorAt(this.puffNext, new T.Color(color));
      this.puffNext = (this.puffNext + 1) % this.puffPool.length;
      s.p.copy(at);
      s.v.set((Math.random() - 0.5) * 2, 0.5 + Math.random() * 1.2, (Math.random() - 0.5) * 2);
      s.max = s.life = 0.35 + Math.random() * 0.3;
    }
    this.puffs.instanceColor.needsUpdate = true;
  }
  confetti(at) {
    const n = this.motion.matches ? 40 : 120;
    for (let k = 0; k < n; k++) {
      const s = this.confPool[this.confNext];
      this.confNext = (this.confNext + 1) % this.confPool.length;
      s.p.copy(at);
      s.v.set((Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 4);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.life = 2.5 + Math.random();
    }
  }
  frame(ms) {
    if (document.hidden) return;
    const dt = this.last ? clamp((ms - this.last) / 1000, 0, 0.1) : 0;
    this.last = ms;
    this.time += dt;
    const t = this.time;
    for (const tw of [...this.tweens]) {
      const p = clamp((t - tw.at) / tw.dur, 0, 1);
      tw.update(p);
      if (p === 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    if (this.onFrame) this.onFrame(dt);
    const wave = T.MathUtils.clamp((t - this.launchAt) / 0.34, 0, 1);
    this.launchRing.visible = !this.motion.matches && wave < 1;
    this.launchRing.scale.setScalar(0.34 + 1.24 * wave);
    this.launchRing.material.opacity = 0.92 * (1 - wave);
    const d = this.dummy;
    this.pool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 4 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      d.position.copy(s.p);
      d.rotation.set(s.life * 7, s.life * 5, 0);
      d.scale.setScalar(Math.max(0, s.life / s.max) * s.s);
      d.updateMatrix();
      this.sparks.setMatrixAt(i, d.matrix);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
    this.puffPool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 3 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      const f = s.life > 0 ? s.life / s.max : 0;
      d.position.copy(s.p);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(f > 0 ? 0.5 + f * 0.7 : 0);
      d.updateMatrix();
      this.puffs.setMatrixAt(i, d.matrix);
    });
    this.puffs.instanceMatrix.needsUpdate = true;
    this.confPool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 6 * dt;
        s.v.multiplyScalar(Math.pow(0.5, dt));
        s.p.addScaledVector(s.v, dt);
        s.r.addScalar(dt * 5);
      }
      d.position.copy(s.p);
      d.rotation.set(s.r.x, s.r.y, s.r.z);
      d.scale.setScalar(s.life > 0 ? Math.min(1, s.life) : 0);
      d.updateMatrix();
      this.conf.setMatrixAt(i, d.matrix);
    });
    this.conf.instanceMatrix.needsUpdate = true;
    if (this.glow.on) {
      this.composer.render();
      if (dt) {
        this.glow.seen += dt;
        if (dt > 1 / 36) this.glow.slow += dt;
        if (this.glow.seen > 5) {
          if (this.glow.slow > 1.8) this.glow.on = false;
          this.glow.seen = this.glow.slow = 0;
        }
      }
    } else this.renderer.render(this.scene, this.camera);
  }
  snapshot(w = 1600, h = 1000) {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer.render();
    const url = this.renderer.domElement.toDataURL("image/jpeg", 0.9);
    this.resize();
    return url;
  }
}
