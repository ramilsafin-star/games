// Модели «Маяка»: всё собирается из простых фигур и сливается в одну геометрию с цветами в вершинах.
// У вершины есть ещё «свечение» (glow): окна, гирлянды и стёкла горят сами, без света сцены.
// Нос лодки смотрит в −Z, как принято в three.js.
import * as T from "../vendor/three/three.module.min.js?v=092eaf93";

const TAU = Math.PI * 2;
const M = new T.Matrix4();
const Q = new T.Quaternion();
const E = new T.Euler();
const P = new T.Vector3();
const S = new T.Vector3();
const V = new T.Vector3();
const C1 = new T.Color();
const C2 = new T.Color();

const GEO = {
  box: new T.BoxGeometry(1, 1, 1),
  ball: new T.SphereGeometry(0.5, 10, 7),
  ico: new T.IcosahedronGeometry(1, 1),
  blob: new T.IcosahedronGeometry(1, 3),
  cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cyl6: new T.CylinderGeometry(0.5, 0.5, 1, 6),
  cone: new T.ConeGeometry(0.5, 1, 10),
  cone4: new T.ConeGeometry(0.5, 1, 4),
  cone6: new T.ConeGeometry(0.5, 1, 6),
  torus: new T.TorusGeometry(0.5, 0.16, 6, 14),
  ring: new T.TorusGeometry(0.5, 0.05, 5, 16),
};

// Сборщик: складывает фигуры в общий список вершин.
export class Kit {
  constructor() {
    this.pos = [];
    this.col = [];
    this.glow = [];
  }

  // p — место, r — поворот, s — размер; glow — свечение; top — второй цвет (градиент снизу вверх); warp(v) — правка вершины
  add(geo, hex, { p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = 0, top = null, warp = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const a = g.attributes.position;
    const scale = typeof s === "number" ? [s, s, s] : s;
    M.compose(P.set(p[0], p[1], p[2]), Q.setFromEuler(E.set(r[0], r[1], r[2])), S.set(scale[0], scale[1], scale[2]));
    C1.set(hex);
    if (top !== null) C2.set(top);
    let minY = Infinity;
    let maxY = -Infinity;
    if (top !== null) {
      for (let i = 0; i < a.count; i++) {
        const y = a.getY(i);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i);
      const k = top !== null ? (V.y - minY) / (maxY - minY || 1) : 0;
      if (warp) warp(V);
      V.applyMatrix4(M);
      this.pos.push(V.x, V.y, V.z);
      if (top !== null) this.col.push(C1.r + (C2.r - C1.r) * k, C1.g + (C2.g - C1.g) * k, C1.b + (C2.b - C1.b) * k);
      else this.col.push(C1.r, C1.g, C1.b);
      this.glow.push(glow);
    }
    if (g !== geo) g.dispose();
    return this;
  }

  // треугольники напрямую: список точек по три; у точки может быть свой цвет (четвёртым значением)
  tris(points, hex, glow = 0) {
    for (const pt of points) {
      C1.set(pt[3] || hex);
      this.pos.push(pt[0], pt[1], pt[2]);
      this.col.push(C1.r, C1.g, C1.b);
      this.glow.push(glow);
    }
    return this;
  }

  build() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute("glow", new T.Float32BufferAttribute(this.glow, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// Игрушечный материал: цвет из вершин, плоские грани, свечение отдельных вершин.
export function toyMaterial(extra = {}) {
  const material = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, ...extra });
  material.userData.glow = { value: 1 };
  material.userData.self = { value: 0 }; // собственный свет: лодка с горящим фонариком освещает сама себя
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = material.userData.glow;
    shader.uniforms.uSelf = material.userData.self;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glow;\nvarying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;\nuniform float uGlow;\nuniform float uSelf;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * (vGlow * uGlow + uSelf);");
  };
  material.customProgramCacheKey = () => "toy";
  return material;
}

const rnd = (seed) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// Корпус лодки: набор сечений от кормы (+Z) к носу (−Z). Возвращает три набора треугольников: днище, борт-полоса, палуба.
function hull(L, W, H, { blunt = 0.25, sheer = 0.28, deckDrop = 0.06 } = {}) {
  const N = 9;
  const rows = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const z = L / 2 - t * L;
    let w = t < 0.3 ? 0.84 + 0.16 * Math.sin((t / 0.3) * Math.PI / 2) : Math.cos(((t - 0.3) / 0.7) * Math.PI / 2) ** (0.62 + blunt);
    if (i === N) w = 0.02;
    const half = (W / 2) * w;
    const top = H * (1 + sheer * t * t);
    const keel = H * 0.02 + H * 0.35 * Math.max(0, t - 0.6) ** 1.5;
    rows.push({ z, half, top, keel });
  }
  const lower = [];
  const band = [];
  const deck = [];
  const quad = (list, a, b, c, d) => list.push(a, b, c, a, c, d);
  for (let i = 0; i < N; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    for (const side of [-1, 1]) {
      const pt = (row, kx, y) => [side * row.half * kx, y, row.z];
      const ka = [pt(a, 0, a.keel), pt(a, 0.72, a.keel + (a.top - a.keel) * 0.34), pt(a, 0.98, a.keel + (a.top - a.keel) * 0.66), pt(a, 1.03, a.top)];
      const kb = [pt(b, 0, b.keel), pt(b, 0.72, b.keel + (b.top - b.keel) * 0.34), pt(b, 0.98, b.keel + (b.top - b.keel) * 0.66), pt(b, 1.03, b.top)];
      if (side > 0) {
        quad(lower, ka[0], kb[0], kb[1], ka[1]);
        quad(lower, ka[1], kb[1], kb[2], ka[2]);
        quad(band, ka[2], kb[2], kb[3], ka[3]);
      } else {
        quad(lower, ka[1], kb[1], kb[0], ka[0]);
        quad(lower, ka[2], kb[2], kb[1], ka[1]);
        quad(band, ka[3], kb[3], kb[2], ka[2]);
      }
    }
    quad(deck, [-a.half * 0.98, a.top - deckDrop, a.z], [a.half * 0.98, a.top - deckDrop, a.z], [b.half * 0.98, b.top - deckDrop, b.z], [-b.half * 0.98, b.top - deckDrop, b.z]);
  }
  // корма
  const s = rows[0];
  const sy = (k) => s.keel + (s.top - s.keel) * k;
  lower.push([0, s.keel, s.z], [s.half * 0.72, sy(0.34), s.z], [-s.half * 0.72, sy(0.34), s.z]);
  quad(lower, [-s.half * 0.72, sy(0.34), s.z], [s.half * 0.72, sy(0.34), s.z], [s.half * 0.98, sy(0.66), s.z], [-s.half * 0.98, sy(0.66), s.z]);
  quad(band, [-s.half * 0.98, sy(0.66), s.z], [s.half * 0.98, sy(0.66), s.z], [s.half * 1.03, s.top, s.z], [-s.half * 1.03, s.top, s.z]);
  return { lower, band, deck, top: (t) => H * (1 + sheer * t * t) };
}

// Fishermen have a shaped collar, sleeves, a rubber brim and a simple readable face.
function sailor(kit, x, y, z, coat, hat) {
  kit.add(GEO.ball, coat, { p: [x,y+.16,z],s:[.32,.37,.28],top:coat });
  kit.add(GEO.ball, "#fff3c4", { p: [x,y+.32,z],s:[.25,.072,.235] });
  for (const side of [-1,1]) {
    kit.add(GEO.ball,coat,{p:[x+side*.149,y+.18,z-.048],r:[.51,0,side*-.38],s:[.13,.22,.14]});
    kit.add(GEO.ball,"#f2c9a2",{p:[x+side*.16,y+.11,z-.117],s:.082});
    kit.add(GEO.ball,"#46332c",{p:[x+side*.045,y+.406,z-.093],s:.019});
  }
  kit.add(GEO.ball, "#f2c9a2", { p: [x,y+.405,z],s:[.193,.213,.183] });
  kit.add(GEO.ball,hat,{p:[x,y+.492,z],s:[.216,.142,.209]});
  kit.add(GEO.ball,hat,{p:[x,y+.456,z-.045],s:[.259,.052,.252]});
}

// Geometry is immutable and shared across visitors to the bay; only their joints move.
const oarCache=new Map();
export function oarGeometry(side) {
  if(!oarCache.has(side)){
    const k=new Kit();
    k.add(GEO.cyl6,"#c28b56",{p:[side*.18,0,0],r:[0,0,Math.PI/2],s:[.043,.60,.043],top:"#f7d8a3"});
    k.add(GEO.ball,"#b47a3e",{p:[side*.55,0,0],s:[.29,.047,.146],top:"#f6dbab"});
    k.add(GEO.cyl6,"#edd3ab",{p:[side*.38,0,0],r:[0,0,Math.PI/2],s:[.065,.047,.065]});
    oarCache.set(side,k.build());
  }
  return oarCache.get(side);
}
function laidSail(kit, {lo,hi,z,width,billow,colors}) {
  const panel=(u,v)=>{
    const chord=width*(1-v)*(1+.18*v);
    return [billow*Math.sin(u*Math.PI)*(1-.55*v),lo+(hi-lo)*v,z+u*chord];
  };
  for(let j=0;j<12;j++) for(let i=0;i<5;i++){
    const u=i/5,v=j/12,uu=(i+1)/5,vv=(j+1)/12;
    const a=panel(u,v),b=panel(uu,v),c=panel(uu,vv),d=panel(u,vv);
    kit.tris([a,b,c,a,c,d],j===2||j===3?colors[1]:colors[0]);
  }
}
// где у лодки висит фонарик и какого она размера (для пены и значков)
export const BOAT_LOOK = {
  row: { lantern: [0, 0.98, -0.52], size: 1.5, height: 1.3 },
  sail: { lantern: [0, 2.22, -0.08], size: 1.9, height: 2.5 },
  speed: { lantern: [0, 1.12, 0.18], size: 1.75, height: 1.45 },
  ferry: { lantern: [0, 1.95, -0.42], size: 2.9, height: 2.25 },
  lamp: { lantern: [0, 2.12, 0.05], size: 1.9, height: 2.45 },
};

function buildBoat(kind) {
  const kit = new Kit();
  if (kind === "row") {
    const h = hull(1.5, 0.66, 0.36, { deckDrop: 0.16 });
    kit.tris(h.lower, "#9a6238").tris(h.band, "#f3e3bd").tris(h.deck, "#6b4426");
    kit.add(GEO.box, "#c79a62", { p: [0, 0.27, 0.22], s: [0.52, 0.05, 0.14] });
    kit.add(GEO.box, "#c79a62", { p: [0, 0.27, -0.25], s: [0.46, 0.05, 0.14] });
    sailor(kit, 0, 0.27, 0.22, "#f4c531", "#d8463c");
    for(const side of [-1,1])kit.add(GEO.cyl6,"#896140",{p:[side*.315,.385,.1],s:[.062,.081,.062]});
    // шест с фонарём на носу
    kit.add(GEO.cyl6, "#5d3b22", { p: [0, 0.62, -0.52], s: [0.05, 0.62, 0.05] });
  } else if (kind === "sail") {
    const h = hull(1.9, 0.74, 0.42);
    kit.tris(h.lower, "#f1f4f6").tris(h.band, "#dc4a40").tris(h.deck, "#c59662");
    kit.add(GEO.box, "#e7eef3", { p: [0, 0.52, 0.35], s: [0.42, 0.22, 0.5] });
    kit.add(GEO.box, "#ffd98a", { p: [0.215, 0.53, 0.35], s: [0.02, 0.1, 0.3], glow: 1.6 });
    kit.add(GEO.box, "#ffd98a", { p: [-0.215, 0.53, 0.35], s: [0.02, 0.1, 0.3], glow: 1.6 });
    kit.add(GEO.cyl6, "#6b4426", { p: [0, 1.28, -0.08], s: [0.06, 1.85, 0.06] });
    kit.add(GEO.cyl6, "#6b4426", { p: [0, 0.66, 0.42], r: [Math.PI / 2, 0, 0], s: [0.045, 1.0, 0.045] });
    // грот и стаксель
    laidSail(kit,{lo:.72,hi:2.05,z:-.06,width:.94,billow:.18,colors:["#fff4d8","#d65e52"]});
    laidSail(kit,{lo:.63,hi:1.9,z:-.14,width:-.71,billow:-.13,colors:["#ffe7bb","#517eb6"]});
    kit.tris([[0, 2.2, -0.08], [0, 2.08, -0.08], [0, 2.14, 0.24]], "#e8483f");
    sailor(kit, 0.12, 0.38, 0.72, "#3f7fd0", "#f4c531");
  } else if (kind === "speed") {
    const h = hull(1.75, 0.7, 0.34, { blunt: -0.05, sheer: 0.4 });
    kit.tris(h.lower, "#ff9b3d").tris(h.band, "#fff6e6").tris(h.deck, "#ffd9a0");
    kit.add(GEO.box, "#fff6e6", { p: [0, 0.42, 0.18], s: [0.5, 0.2, 0.62] });
    kit.add(GEO.box, "#9fe3ff", { p: [0, 0.56, -0.16], r: [0.5, 0, 0], s: [0.46, 0.22, 0.03], glow: 0.5 });
    kit.add(GEO.box, "#30343f", { p: [0, 0.33, 0.9], s: [0.2, 0.3, 0.16] });
    kit.add(GEO.box, "#e8483f", { p: [0, 0.2, 0.3], s: [0.72, 0.05, 0.9] });
    kit.add(GEO.cyl6, "#d8dde6", { p: [0, 0.8, 0.18], s: [0.04, 0.6, 0.04] });
    sailor(kit, 0, 0.5, 0.3, "#35b08a", "#ffffff");
  } else if (kind === "ferry") {
    const h = hull(2.9, 1.3, 0.5, { blunt: 0.6, sheer: 0.12 });
    kit.tris(h.lower, "#2f5aa8").tris(h.band, "#f4f7fa").tris(h.deck, "#b9c7d6");
    kit.add(GEO.box, "#f4f7fa", { p: [0, 0.74, 0.08], s: [1.04, 0.46, 1.95] });
    kit.add(GEO.box, "#e3ebf2", { p: [0, 1.16, -0.1], s: [0.86, 0.36, 1.3] });
    kit.add(GEO.box, "#2f5aa8", { p: [0, 0.99, 0.08], s: [1.1, 0.05, 2.02] });
    kit.add(GEO.box, "#2f5aa8", { p: [0, 1.36, -0.1], s: [0.92, 0.05, 1.38] });
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) kit.add(GEO.box, "#ffd27a", { p: [side * 0.525, 0.76, -0.72 + i * 0.32], s: [0.02, 0.17, 0.2], glow: 2.0 });
    }
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) kit.add(GEO.box, "#ffe6a8", { p: [side * 0.435, 1.17, -0.56 + i * 0.3], s: [0.02, 0.14, 0.18], glow: 2.0 });
    }
    kit.add(GEO.box, "#bfe9ff", { p: [0, 1.18, -0.76], s: [0.7, 0.16, 0.02], glow: 0.9 });
    kit.add(GEO.cyl, "#e2483e", { p: [0, 1.62, 0.3], s: [0.3, 0.5, 0.3] });
    kit.add(GEO.cyl, "#262b36", { p: [0, 1.9, 0.3], s: [0.32, 0.1, 0.32] });
    kit.add(GEO.cyl6, "#d8dde6", { p: [0, 1.64, -0.42], s: [0.04, 0.55, 0.04] });
    // Glass mullions, painted deck rails and separate red/green running lamps.
    for(const side of [-1,1]){
      const x=side*.516;
      for(const z of [-1.10,-.62,-.13,.36,.83,1.18])
        kit.add(GEO.cyl6,"#e7e8d6",{p:[x,.88,z],s:[.026,.22,.026]});
      kit.add(GEO.box,"#ede5d0",{p:[x,.981,.055],s:[.042,.035,2.29]});
      kit.add(GEO.ball,side===-1?"#ff5b50":"#61efaa",{p:[side*.475,1.28,-.60],s:.148,glow:1.8});
    }
    for(const x of [-.235,0,.235])
      kit.add(GEO.box,"#27475b",{p:[x,1.18,-.784],s:[.026,.174,.020]});
    kit.add(GEO.torus, "#ff8f3a", { p: [0.56, 0.62, 0.86], r: [0, Math.PI / 2, 0], s: 0.24 });
    kit.add(GEO.torus, "#ff8f3a", { p: [-0.56, 0.62, 0.86], r: [0, Math.PI / 2, 0], s: 0.24 });
  } else {
    // фонарщик: джонка с ребристым парусом и гирляндой
    const h = hull(1.9, 0.78, 0.46, { blunt: 0.3, sheer: 0.5 });
    kit.tris(h.lower, "#a33434").tris(h.band, "#eab852").tris(h.deck, "#b98352");
    kit.add(GEO.box, "#7e2727", { p: [0, 0.6, 0.62], s: [0.5, 0.3, 0.46] });
    kit.add(GEO.box, "#eab852", { p: [0, 0.77, 0.62], s: [0.58, 0.05, 0.54] });
    kit.add(GEO.box, "#ffd98a", { p: [0, 0.6, 0.385], s: [0.3, 0.12, 0.02], glow: 1.6 });
    kit.add(GEO.cyl6, "#5d3b22", { p: [0, 1.22, 0.05], s: [0.06, 1.8, 0.06] });
    for (let i = 0; i < 4; i++) {
      kit.add(GEO.box, i % 2 ? "#f6a04a" : "#f08a3c", { p: [0.04, 0.78 + i * 0.3, -0.05], r: [0, 0.12, 0], s: [0.03, 0.27, 0.92 - i * 0.1] });
      kit.add(GEO.box, "#7e4a22", { p: [0.04, 0.93 + i * 0.3, -0.05], r: [0, 0.12, 0], s: [0.05, 0.03, 0.96 - i * 0.1] });
    }
    // гирлянда от носа через мачту к корме
    const colors = ["#ffd45e", "#ff8d6b", "#9be6ff", "#ffd45e", "#ff9ad5", "#b8ff9a", "#ffd45e"];
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const z = -0.9 + t * 1.8;
      const y = 0.75 + (1 - Math.abs(t - 0.53) * 2) * 1.05 - Math.sin(t * Math.PI * 2) ** 2 * 0.12;
      kit.add(GEO.ball, colors[i], { p: [0, y, z], s: 0.11, glow: 3.2 });
    }
    sailor(kit, -0.14, 0.42, -0.42, "#4f9be0", "#e8483f");
  }
  return kit.build();
}

const boatCache = new Map();
export function boatGeometry(kind) {
  if (!boatCache.has(kind)) boatCache.set(kind, buildBoat(kind));
  return boatCache.get(kind);
}

// Спасательный круг с экипажем: без драмы, машет рукой.
let ringGeo = null;
export function lifeRingGeometry() {
  if (ringGeo) return ringGeo;
  const kit = new Kit();
  kit.add(GEO.torus, "#ff8f3a", { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], s: 0.62 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4;
    kit.add(GEO.box, "#ffffff", { p: [Math.cos(a) * 0.31, 0.08, Math.sin(a) * 0.31], r: [0, -a, 0], s: [0.13, 0.22, 0.2] });
  }
  kit.add(GEO.cone, "#f4c531", { p: [0, 0.2, 0], s: [0.3, 0.36, 0.3] });
  kit.add(GEO.ball, "#f2c9a2", { p: [0, 0.46, 0], s: 0.22 });
  kit.add(GEO.ball, "#d8463c", { p: [0, 0.54, 0], s: [0.24, 0.13, 0.24] });
  kit.add(GEO.box, "#f4c531", { p: [0.2, 0.5, 0], r: [0, 0, -0.7], s: [0.08, 0.32, 0.08] });
  ringGeo = kit.build();
  return ringGeo;
}

// ---------- Рифы ----------
// Каждый камень — помятый многогранник; все камни ночи сливаются в одну геометрию.
export function reefGeometry(rocks, seed = 1) {
  const kit = new Kit();
  const random = rnd(seed);
  for (const rock of rocks) {
    const height = rock.r * (0.55 + random() * 0.55);
    const phase = random() * 10;
    const warp = (v) => {
      // сдвиг по направлению от центра: одинаковый для совпадающих вершин
      const k = 1 + 0.2 * Math.sin(v.x * 4.1 + phase) * Math.cos(v.z * 3.7 + phase * 1.7) + 0.12 * Math.sin(v.y * 6.3 + phase * 0.6);
      v.x *= k;
      v.z *= k;
      // верх срезан: получается плоская макушка, а не шар
      v.y = Math.min(v.y, 0.62 + 0.2 * Math.sin(v.x * 3 + phase)) * (v.y > 0 ? 1 : 0.5);
    };
    kit.add(GEO.ico, "#12151b", { p: [rock.x, height * 0.1, -rock.z], r: [0, random() * TAU, 0], s: [rock.r * 0.96, height, rock.r * 0.96], top: "#8f8f8c", warp });
    // спутники поменьше — кромка получается неровной
    const extra = 1 + Math.floor(random() * 2);
    for (let i = 0; i < extra; i++) {
      const a = random() * TAU;
      const r = rock.r * (0.28 + random() * 0.2);
      const d = rock.r * 0.7;
      kit.add(GEO.ico, "#12151b", { p: [rock.x + Math.cos(a) * d, r * 0.15, -rock.z + Math.sin(a) * d], r: [random(), random() * TAU, 0], s: [r, r * 0.9, r], top: "#77777a", warp });
    }
    // на некоторых камнях спит чайка
    if (random() < 0.16 && rock.r > 0.8) {
      const y = height * 1.02;
      kit.add(GEO.ball, "#f4f6f8", { p: [rock.x, y + 0.1, -rock.z], s: [0.2, 0.17, 0.3] });
      kit.add(GEO.ball, "#f4f6f8", { p: [rock.x, y + 0.22, -rock.z + 0.12], s: 0.13 });
      kit.add(GEO.cone, "#ffb347", { p: [rock.x, y + 0.21, -rock.z + 0.21], r: [Math.PI / 2, 0, 0], s: [0.05, 0.1, 0.05] });
    }
  }
  return kit.build();
}

// ---------- Маяк ----------
// Стоит в начале координат своей группы; lampY — высота лампы.
export const LAMP_Y = 4.72;
// paint — краска из мастерской: { stripe, roof }
export function lighthouseGeometry(paint = {}) {
  const stripe = paint.stripe || "#e2483e";
  const roof = paint.roof || "#d8443b";
  const kit = new Kit();
  const random = rnd(77);
  const warp = (v) => {
    const k = 1 + 0.16 * Math.sin(v.x * 3.3 + 1) * Math.cos(v.z * 2.9) + 0.1 * Math.sin(v.y * 5);
    v.x *= k;
    v.z *= k;
  };
  // скала
  kit.add(GEO.blob, "#192638", { p: [0, 0.05, 0.1], s: [1.75, 0.85, 1.5], top: "#6f7a88", warp });
  kit.add(GEO.ico, "#232d45", { p: [-1.35, 0, 0.5], r: [0, 1, 0], s: [0.95, 0.5, 0.85], top: "#6d7b99", warp });
  kit.add(GEO.ico, "#232d45", { p: [1.3, 0, -0.15], r: [0, 2, 0], s: [0.85, 0.48, 0.9], top: "#6d7b99", warp });
  kit.add(GEO.ico, "#232d45", { p: [0.4, 0, -1.1], r: [0, 4, 0], s: [0.8, 0.36, 0.6], top: "#6d7b99", warp });
  // Высокая каменная башня; фирменная краска остаётся тонким поясом и красит крышу.
  const base = 0.72, tall = 3.3, rows = 24, blocks = 42;
  const stone = new T.Color("#d4d7ce"), darkStone = new T.Color("#777e95");
  const radius = (y) => 0.66 - ((y-base)/tall) * 0.25;
  const ringPt = (ang,y,inset,c) => [(radius(y)-inset)*Math.sin(ang), y, (radius(y)-inset)*Math.cos(ang), c];
  for(let row=0; row<rows; row++){
    const y0=base+(tall/rows)*row, y1=base+(tall/rows)*(row+1);
    for(let i=0;i<blocks;i++){
      const lo=(i+(row%2)*.5)*TAU/blocks,hi=lo+TAU/blocks, seam=.0085;
      const tint=stone.clone().lerp(darkStone,.06+random()*.12+(row===0?.12:0));
      if(row===4||row===13)tint.lerp(new T.Color(stripe),.66);
      const c="#"+tint.getHexString();
      const p1=ringPt(lo+seam,y0+.008,0,c),p2=ringPt(hi-seam,y0+.008,0,c);
      const p3=ringPt(hi-seam,y1-.008,0,c),p4=ringPt(lo+seam,y1-.008,0,c);
      kit.tris([p1,p2,p3,p1,p3,p4],c);
    }
  }
  const pier = new T.CylinderGeometry(.405,.65,tall,42);
  kit.add(pier,"#a4a8ae",{p:[0,base+tall/2,0],s:[.975,1,.975]});pier.dispose();
  for(let j=0;j<3;j++)
    kit.add(GEO.cyl,["#3f4753","#737a87","#a1a7aa"][j],{p:[0,base+j*.07,0],s:[1.49-j*.07,.075,1.49-j*.07]});
  // Проём с каменным обрамлением, тёплым остеклением и лестницей по склону.
  function arch(x,y,z,w,h,ang){
    const sides=16, r=w*.5, shoulder=y+h-r;
    const ringPt = (u,dr) => [x+Math.sin(u)*(r+dr)*Math.cos(ang),shoulder+Math.cos(u)*(r+dr),z-Math.sin(u)*(r+dr)*Math.sin(ang)];
    for(let i=0;i<sides;i++){
      const a=i*Math.PI/sides - Math.PI*.5,b=(i+1)*Math.PI/sides - Math.PI*.5;
      const p1=ringPt(a,0),p2=ringPt(b,0),p3=ringPt(b,.028),p4=ringPt(a,.028);
      kit.tris([p1,p2,p3,p1,p3,p4],"#7f7061");
    }
    const l=shoulder-y;
    for(const side of [-1,1])kit.add(GEO.box,"#7f7061",{p:[x+side*w*.5*Math.cos(ang),y+l*.5,z-side*w*.5*Math.sin(ang)],r:[0,ang,0],s:[.028,l,.033]});
    kit.add(GEO.box,"#ffbf57",{p:[x,y+h*.42,z-.007],r:[0,ang,0],s:[w*.82,h*.83,.018],glow:1.75});
    kit.add(GEO.box,"#604654",{p:[x,y+h*.4,z+.006],r:[0,ang,0],s:[.016,h*.72,.025]});
  }
  arch(0,.82,.657,.33,.62,0);
  arch(-.15,base+1.11,.537,.19,.39,-.28);
  arch(.16,base+2.09,.476,.16,.34,.30);
  arch(-.079,base+2.67,.445,.138,.30,-.20);
  for(let i=0;i<9;i++){
    const h=.70-i*.07,z=.69+i*.112;
    kit.add(GEO.box,"#626a78",{p:[0,h-.065,z],s:[.45+i*.016,.16,.126],top:i%2?"#b6ad98":"#a8a397"});
  }
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const h=.69-i*.14,z=.74+i*.22;
    kit.add(GEO.cyl6,"#60493b",{p:[side*.32,h+.16,z],s:[.058,.29,.058]});
    if(i>0)kit.add(GEO.box,"#84634d",{p:[side*.32,h+.35,z-.13],r:[.51,0,0],s:[.044,.045,.30]});
  }
  // балкон с перилами
  const top = base + tall;
  kit.add(GEO.cyl, "#39435a", { p: [0, top + 0.05, 0], s: [1.34, 0.12, 1.34] });
  kit.add(GEO.ring, "#d7dde8", { p: [0, top + 0.3, 0], r: [Math.PI / 2, 0, 0], s: 1.3 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    kit.add(GEO.cyl6, "#d7dde8", { p: [Math.cos(a) * 0.64, top + 0.2, Math.sin(a) * 0.64], s: [0.03, 0.24, 0.03] });
  }
  // фонарная комната: стекло светится
  kit.add(GEO.cyl, "#ffe09a", { p: [0, top + 0.42, 0], s: [0.72, 0.6, 0.72], glow: 2.45 });
  // The lens housing has bronze diamond mullions rather than a flat luminous cap.
  for(const [y,r] of [[.147,.391],[.48,.387],[.721,.379]]){
    const band=new T.TorusGeometry(r,.018,6,36);
    kit.add(band,"#aa7947",{p:[0,top+y,0],r:[Math.PI/2,0,0],top:"#f8bf7b"});
    band.dispose();
  }
  for(let i=0;i<8;i++){
    const a=TAU*i/8,b=a+TAU/8,mid=(a+b)*.5;
    for(const dir of [-1,1]){
      const u=dir>0?a:b, v=dir>0?b:a;
      const path=new T.CatmullRomCurve3([
        new T.Vector3(Math.cos(u)*.359,top+.226,Math.sin(u)*.359),
        new T.Vector3(Math.cos(mid)*.361,top+.426,Math.sin(mid)*.361),
        new T.Vector3(Math.cos(v)*.360,top+.629,Math.sin(v)*.360)
      ]);
      const brace=new T.TubeGeometry(path,6,.0105,5,false);
      kit.add(brace,"#93613b",{top:"#d9a276"});brace.dispose();
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    kit.add(GEO.box, "#39435a", { p: [Math.cos(a) * 0.36, top + 0.42, Math.sin(a) * 0.36], r: [0, -a, 0], s: [0.04, 0.62, 0.05] });
  }
  const cupola = new T.SphereGeometry(.52,20,10,0,TAU,0,Math.PI*.56);
  kit.add(cupola,roof,{p:[0,top+.73,0],s:[1,.93,1],top:"#f16c55"});cupola.dispose();
  kit.add(GEO.ring,"#aa7253",{p:[0,top+.745,0],r:[Math.PI/2,0,0],s:1.01});
  kit.add(GEO.cyl6,"#563d3e",{p:[0,top+1.29,0],s:[.031,.22,.031]});
  kit.add(GEO.ball, "#f4c531", { p: [0, top + 1.28, 0], s: 0.13 });
  // домик смотрителя
  kit.add(GEO.box, "#f1ead9", { p: [1.25, 0.78, 0.35], s: [0.95, 0.62, 0.8] });
  kit.add(GEO.cone4, "#b9473c", { p: [1.25, 1.3, 0.35], r: [0, Math.PI / 4, 0], s: [1.5, 0.5, 1.3] });
  kit.add(GEO.box, "#ffd27a", { p: [1.25, 0.82, 0.76], s: [0.24, 0.22, 0.03], glow: 2.4 });
  kit.add(GEO.box, "#ffd27a", { p: [0.77, 0.82, 0.35], s: [0.03, 0.2, 0.22], glow: 2.0 });
  kit.add(GEO.box, "#8c5a3a", { p: [1.5, 1.42, 0.2], s: [0.16, 0.36, 0.16] });
  // Gold-green moss clings to the exposed flanks, outside the water route.
  for(let i=0;i<51;i++){
    const a=random()*TAU,d=.96+random()*.56;
    const x=Math.cos(a)*d,z=.11+Math.sin(a)*d*.84;
    if(Math.abs(x)<.42&&z>.66)continue; // leave the stairs and approach readable
    const y=.18+.45*Math.sqrt(Math.max(0,1-(d/1.76)**2))-.065;
    const m=.09+random()*.15;
    kit.add(GEO.ico,["#3e5b3e","#577641","#6a7b42","#48583a"][i%4],{
      p:[x,y,z],r:[.28,a,-.31*Math.sin(a)],s:[m,.035+random()*.04,m*.72],top:"#89985c"
    });
  }
  // кустики и камешки
  for (let i = 0; i < 5; i++) {
    const a = random() * TAU;
    const d = 1.2 + random() * 0.5;
    kit.add(GEO.ball, "#2f6b4c", { p: [Math.cos(a) * d, 0.55 - d * 0.18, Math.sin(a) * d * 0.8], s: [0.3, 0.2, 0.3], top: "#5fa06c" });
  }
  return kit.build();
}

// ---------- Берег и деревня у гавани ----------
// hw — полуширина бухты, hx — где вход в гавань. Вода заходит в бухточку у причала.
export function shoreGeometry(hw, hx) {
  const kit = new Kit();
  const random = rnd(Math.round(hw * 100) + 5);
  const noise = (x) => Math.sin(x * 0.53 + 1.3) * 0.22 + Math.sin(x * 1.37 + 0.2) * 0.12 + Math.sin(x * 0.19) * 0.3;
  const X0 = -hw - 26;
  const X1 = hw + 26;
  const cols = 96;
  const rows = [0.45, -0.25, -0.9, -1.8, -3.0, -4.6, -6.5, -9.5, -16, -40]; // z правил: от кромки воды вглубь суши
  const height = [-0.12, 0.1, 0.28, 0.42, 0.55, 0.75, 0.95, 1.1, 1.3, 1.3];
  const tone = ["#8f8468", "#857f62", "#4f7c57", "#3f6f4f", "#356549", "#2d5a44", "#27503f", "#22473a", "#1c3c33", "#17332d"];
  const pt = (i, j) => {
    const x = X0 + ((X1 - X0) * i) / cols;
    // бухточка гавани: кромка отступает вглубь суши
    const cove = Math.exp(-(((x - hx) / 1.9) ** 4));
    let z = rows[j] + noise(x + j * 3.1) * (j === 0 ? 0.55 : 0.8) - cove * (j < 3 ? 1.75 - j * 0.42 : 0);
    // за краями бухты берег выдаётся мысами в море
    const cape = Math.max(0, Math.abs(x) - hw - 0.6);
    z += Math.min(7, cape * 0.85) * Math.max(0, 1 - j / 9);
    const y = height[j] + (j > 1 ? noise(x * 1.7 + j) * 0.22 : 0) + Math.min(1.6, cape * 0.12) * (j > 1 ? 1 : 0) - cove * (j < 3 ? 0.2 : 0);
    return [x, y, -z, tone[j]];
  };
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols; i++) {
      const a = pt(i, j);
      const b = pt(i + 1, j);
      const c = pt(i + 1, j + 1);
      const d = pt(i, j + 1);
      if ((i + j) % 2) kit.tris([a, b, c, a, c, d], tone[j]);
      else kit.tris([a, b, d, b, c, d], tone[j]);
    }
  }
  // ёлки и кусты
  for (let i = 0; i < 70; i++) {
    const x = X0 + random() * (X1 - X0);
    const z = -1.6 - random() * 6.5;
    if (x - hx > -5.8 && x - hx < 3.3 && z > -4.6) continue;
    if (Math.abs(x - 0.4) < 2.7 && z > -4) continue;
    const cape = Math.max(0, Math.abs(x) - hw - 0.6);
    const zz = z + Math.min(7, cape * 0.85) * 0.5;
    const y = 0.45 + Math.min(1.6, cape * 0.12) + (-z) * 0.07;
    const s = 0.7 + random() * 0.7;
    if (random() < 0.7) {
      kit.add(GEO.cyl6, "#4a3424", { p: [x, y + 0.15 * s, -zz], s: [0.12 * s, 0.4 * s, 0.12 * s] });
      kit.add(GEO.cone6, "#1d4a3a", { p: [x, y + 0.75 * s, -zz], s: [0.85 * s, 1.0 * s, 0.85 * s], top: "#3f7d5c" });
      kit.add(GEO.cone6, "#235443", { p: [x, y + 1.25 * s, -zz], s: [0.6 * s, 0.8 * s, 0.6 * s], top: "#4f9069" });
    } else kit.add(GEO.ico, "#2c3650", { p: [x, y, -zz], r: [0, random() * 6, 0], s: [0.5 * s, 0.34 * s, 0.45 * s], top: "#7f8dab" });
  }
  return kit.build();
}

// Деревня: дома с окнами, причалы, створные огни, колокол, гирлянда. Начало координат — вход в гавань.
// Возвращает геометрию и список окон, которые зажигаются по мере прихода лодок.
export function harborGeometry() {
  const kit = new Kit();
  const windows = []; // { x, y, z, rot }
  const house = (x, z, w, d, h, wall, roof, rot = 0) => {
    const y0 = 0.42 + (-z) * 0.07;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    kit.add(GEO.box, wall, { p: [x, y0 + h / 2, -z], r: [0, rot, 0], s: [w, h, d] });
    kit.add(GEO.cone4, roof, { p: [x, y0 + h + 0.26, -z], r: [0, rot + Math.PI / 4, 0], s: [w * 1.55, 0.56, d * 1.55] });
    kit.add(GEO.box, "#6b4426", { p: [x + sn * (d / 2 + 0.01) - cs * w * 0.24, y0 + 0.2, -z + cs * (d / 2 + 0.01) + sn * w * 0.24], r: [0, rot, 0], s: [0.2, 0.4, 0.04] });
    // окна на стороне, обращённой к морю и к зрителю
    const n = w > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? w * 0.18 : (i - 0.2) * w * 0.42;
      windows.push({ x: x + sn * (d / 2 + 0.02) + cs * off, y: y0 + h * 0.62, z: -z + cs * (d / 2 + 0.02) - sn * off, rot });
    }
    kit.add(GEO.box, "#8c5a3a", { p: [x + w * 0.22, y0 + h + 0.42, -z], s: [0.14, 0.34, 0.14] });
  };
  house(-3.3, -2.3, 1.0, 0.9, 0.78, "#f3e6c8", "#c5503f", 0.25);
  house(-2.0, -3.1, 1.25, 1.0, 0.95, "#e9d6b0", "#8a4d86", 0.1);
  house(-0.5, -2.6, 0.95, 0.9, 0.8, "#dfeaf0", "#c5503f", -0.1);
  house(0.9, -3.3, 1.2, 1.0, 1.0, "#f3e6c8", "#3d7a8a", -0.15);
  house(2.3, -2.4, 0.95, 0.85, 0.76, "#f0d9c0", "#c5503f", -0.3);
  house(-4.6, -3.4, 1.0, 0.9, 0.85, "#dfeaf0", "#8a4d86", 0.3);
  // причалы: доски на сваях
  const pier = (x, z0, z1, w) => {
    const len = z1 - z0;
    kit.add(GEO.box, "#b98a55", { p: [x, 0.3, -(z0 + z1) / 2], s: [w, 0.07, len] });
    for (let z = z0 + 0.2; z < z1; z += 0.62) {
      kit.add(GEO.cyl6, "#5d3b22", { p: [x - w / 2 + 0.05, 0.12, -z], s: [0.09, 0.6, 0.09] });
      kit.add(GEO.cyl6, "#5d3b22", { p: [x + w / 2 - 0.05, 0.12, -z], s: [0.09, 0.6, 0.09] });
    }
  };
  pier(1.05, -1.3, 1.0, 0.5);
  pier(-1.15, -1.5, 0.45, 0.46);
  // створные огни у входа: зелёный и красный
  for (const [x, hex] of [[-1.85, "#62ffa0"], [1.85, "#ff6a5c"]]) {
    kit.add(GEO.ico, "#2a3450", { p: [x, 0.05, -0.75], s: [0.5, 0.32, 0.46], top: "#7f8dab" });
    kit.add(GEO.cyl6, "#f1ead9", { p: [x, 0.62, -0.75], s: [0.16, 0.8, 0.16] });
    kit.add(GEO.ball, hex, { p: [x, 1.1, -0.75], s: 0.22, glow: 3.0 });
  }
  // фонарные столбы и гирлянда вдоль большого причала
  const posts = [[1.05, -1.2], [1.05, -0.1], [1.05, 0.95]];
  for (const [x, z] of posts) kit.add(GEO.cyl6, "#3a2a1e", { p: [x + 0.2, 0.75, -z], s: [0.05, 0.9, 0.05] });
  const bulbs = ["#ffd45e", "#ff9ad5", "#9be6ff", "#ffd45e", "#b8ff9a", "#ff8d6b", "#ffd45e", "#9be6ff"];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const z = -1.2 + t * 2.15;
    const sag = Math.sin((t * 2 % 1) * Math.PI) * 0.16;
    kit.add(GEO.ball, bulbs[i % bulbs.length], { p: [1.25, 1.16 - sag, -z], s: 0.085, glow: 3.0 });
  }
  // столб для колокола (сам колокол — отдельная модель, он качается)
  kit.add(GEO.cyl6, "#3a2a1e", { p: [-1.15, 0.72, -0.3], s: [0.07, 0.86, 0.07] });
  kit.add(GEO.box, "#3a2a1e", { p: [-0.98, 1.12, -0.3], s: [0.42, 0.06, 0.06] });
  // лодочки на привязи
  const small = hull(0.9, 0.42, 0.22, { deckDrop: 0.1 });
  const moored = (x, z, rot, hex) => {
    const m = new T.Matrix4().compose(new T.Vector3(x, 0.02, -z), new T.Quaternion().setFromEuler(new T.Euler(0, rot, 0)), new T.Vector3(1, 1, 1));
    const move = (list) => list.map((p) => { const v = new T.Vector3(p[0], p[1], p[2]).applyMatrix4(m); return [v.x, v.y, v.z]; });
    kit.tris(move(small.lower), hex).tris(move(small.band), "#f3e3bd").tris(move(small.deck), "#6b4426");
  };
  moored(0.42, -0.5, 0.3, "#4f9be0");
  moored(-0.55, -1.0, -0.5, "#d8463c");
  // бочки и ящики
  kit.add(GEO.cyl, "#8c5a3a", { p: [1.05, 0.46, 1.05], s: [0.2, 0.26, 0.2] });
  kit.add(GEO.box, "#c79a62", { p: [0.95, 0.44, 0.66], r: [0, 0.4, 0], s: [0.22, 0.2, 0.22] });
  return { geometry: kit.build(), windows };
}

export function bellGeometry() {
  const kit = new Kit();
  kit.add(GEO.cone, "#f2c14a", { p: [0, -0.13, 0], s: [0.3, 0.3, 0.3], top: "#ffe08a" });
  kit.add(GEO.cyl, "#f2c14a", { p: [0, -0.28, 0], s: [0.34, 0.05, 0.34] });
  kit.add(GEO.ball, "#8c5a3a", { p: [0, -0.33, 0], s: 0.08 });
  return kit.build();
}

// ---------- Тень: чернильная клякса ----------
// Тело колышется в шейдере; сверху — два светящихся глаза (отдельные меши, чтобы моргать и таращиться).
export function shadeBodyGeometry() {
  const kit = new Kit();
  const warp = (v) => {
    const a = Math.atan2(v.z, v.x);
    // снизу клякса растекается лапками
    const low = Math.max(0, -v.y + 0.1);
    const k = 1 + low * (0.42 + 0.3 * Math.sin(a * 5)) + 0.07 * Math.sin(a * 3 + v.y * 4);
    v.x *= k;
    v.z *= k;
    v.y = v.y * 0.72 + 0.3;
    if (v.y < 0.02) v.y = 0.02;
  };
  kit.add(GEO.blob, "#2c1456", { top: "#5a2f9c", warp });
  // хохолок
  kit.add(GEO.ball, "#5a2f9c", { p: [0.08, 1.02, 0], s: [0.2, 0.3, 0.2] });
  kit.add(GEO.ball, "#5a2f9c", { p: [0.2, 1.2, 0.02], s: 0.13 });
  return kit.build();
}

export function shadeMaterial() {
  const uniforms = { uTime: { value: 0 }, uPhase: { value: 0 }, uFear: { value: 0 }, uFade: { value: 1 } };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexColors: true,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime, uPhase, uFear;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vColor = color;
        vec3 p = position;
        float a = atan(p.z, p.x);
        float low = 1.0 - smoothstep(0.0, 0.6, p.y);
        // лапки шевелятся, тело дышит; от страха клякса дрожит
        float wave = sin(a * 5.0 + uTime * 2.3 + uPhase) * 0.10 * low + sin(uTime * 3.1 + p.y * 3.0 + uPhase) * 0.035;
        wave += sin(uTime * 46.0 + a * 9.0) * 0.045 * uFear;
        p.xz *= 1.0 + wave;
        p.y *= 1.0 + sin(uTime * 2.6 + uPhase) * 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFear, uFade;
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float ndv = max(dot(normalize(vNormal), vView), 0.0);
        float rim = pow(1.0 - ndv, 2.0);
        float top = normalize(vNormal).y * 0.5 + 0.5;
        vec3 col = vColor * (0.55 + 0.75 * top);
        // светящаяся кромка: по ней кляксу видно на тёмной воде
        col += vec3(0.95, 0.30, 1.35) * rim * 1.25;
        // на свету клякса бледнеет
        col = mix(col, vec3(1.25, 0.95, 1.5), uFear * (0.25 + 0.5 * rim));
        gl_FragColor = vec4(col, uFade);
      }
    `,
  });
  return material;
}

// ---------- Вторая глава: кит-фонарик и находки ----------
// Кит смотрит носом в +X: так он плывёт поперёк бухты. Добрый: большие глаза, улыбка, светлячки на спине.
let whaleGeo = null;
export function whaleGeometry() {
  if (whaleGeo) return whaleGeo;
  const kit = new Kit();
  const body = (v) => {
    // к хвосту тело сужается
    const k = 1 - Math.max(0, -v.x) * 0.42;
    v.y *= k;
    v.z *= k;
  };
  kit.add(GEO.blob, "#2f7fc4", { p: [0, 0.35, 0], s: [1.5, 0.62, 0.72], top: "#5ab4ec", warp: body });
  kit.add(GEO.blob, "#e8f4ff", { p: [0.25, 0.08, 0], s: [1.15, 0.32, 0.58] }); // светлое брюшко
  // хвост
  kit.add(GEO.ball, "#3a8ad0", { p: [-1.55, 0.42, 0], s: [0.5, 0.26, 0.3] });
  for (const side of [-1, 1]) {
    kit.add(GEO.ball, "#4a9ad8", { p: [-1.95, 0.62, side * 0.32], r: [side * 0.5, 0, 0.5], s: [0.5, 0.12, 0.42] });
    // плавники
    kit.add(GEO.ball, "#3a8ad0", { p: [0.45, 0.05, side * 0.68], r: [side * 0.6, 0.4 * side, -0.3], s: [0.5, 0.1, 0.26] });
    // глаза: белок, зрачок, блик
    kit.add(GEO.ball, "#ffffff", { p: [0.95, 0.52, side * 0.5], s: [0.26, 0.28, 0.12] });
    kit.add(GEO.ball, "#1d2340", { p: [1.02, 0.52, side * 0.55], s: [0.15, 0.17, 0.06] });
    kit.add(GEO.ball, "#ffffff", { p: [1.06, 0.58, side * 0.58], s: 0.05, glow: 1.5 });
    // румянец
    kit.add(GEO.ball, "#ff9fbf", { p: [1.08, 0.3, side * 0.5], s: [0.16, 0.08, 0.05] });
  }
  // улыбка
  kit.add(GEO.torus, "#173a6a", { p: [1.38, 0.3, 0], r: [Math.PI / 2, 0, Math.PI / 2], s: [0.46, 0.46, 0.2] });
  // светлячки-фонарики на спине
  for (let i = 0; i < 5; i++) kit.add(GEO.ball, "#ffe9a6", { p: [0.8 - i * 0.48, 0.92 - Math.abs(i - 1.5) * 0.06, (i % 2 ? 1 : -1) * 0.18], s: 0.13, glow: 3 });
  whaleGeo = kit.build();
  return whaleGeo;
}

// Находки: письмо в бутылке, светобуй, звёздочка
const findCache = new Map();
export function findGeometry(kind) {
  if (findCache.has(kind)) return findCache.get(kind);
  const kit = new Kit();
  if (kind === "bottle") {
    kit.add(GEO.cyl, "#7fd6c8", { p: [0, 0.18, 0], r: [0, 0, Math.PI / 2 - 0.25], s: [0.32, 0.62, 0.32] });
    kit.add(GEO.cyl, "#7fd6c8", { p: [0.36, 0.28, 0], r: [0, 0, Math.PI / 2 - 0.25], s: [0.14, 0.26, 0.14] });
    kit.add(GEO.cyl, "#b07a4a", { p: [0.5, 0.31, 0], r: [0, 0, Math.PI / 2 - 0.25], s: [0.16, 0.1, 0.16] });
    kit.add(GEO.box, "#fff3d0", { p: [-0.02, 0.18, 0], r: [0, 0, -0.25], s: [0.38, 0.16, 0.16], glow: 1.6 });
    kit.add(GEO.ring, "#d84a4a", { p: [-0.02, 0.18, 0], r: [0, Math.PI / 2, -0.25], s: 0.19 });
  } else if (kind === "buoy") {
    kit.add(GEO.cone6, "#e2483e", { p: [0, 0.18, 0], s: [0.62, 0.42, 0.62] });
    kit.add(GEO.cyl6, "#f6f3ea", { p: [0, 0.48, 0], s: [0.22, 0.2, 0.22] });
    kit.add(GEO.cyl6, "#e2483e", { p: [0, 0.66, 0], s: [0.2, 0.16, 0.2] });
    kit.add(GEO.ball, "#fff0b8", { p: [0, 0.84, 0], s: 0.2, glow: 3 });
    kit.add(GEO.cone6, "#39435a", { p: [0, 0.98, 0], s: [0.2, 0.1, 0.2] });
  } else {
    // звёздочка: пятиконечная, толстенькая, золотая
    const pts = [];
    const R = 0.42;
    const r = 0.19;
    const h = 0.09;
    const at = (k, rad, y) => [Math.cos((k * Math.PI) / 5 - Math.PI / 2) * rad, y, Math.sin((k * Math.PI) / 5 - Math.PI / 2) * rad];
    for (let k = 0; k < 10; k++) {
      const a = at(k, k % 2 ? r : R, 0);
      const b = at(k + 1, (k + 1) % 2 ? r : R, 0);
      // лицевая и задняя стороны, бок
      pts.push([0, 0, h], [a[0], a[2], 0], [b[0], b[2], 0]);
      pts.push([0, 0, -h], [b[0], b[2], 0], [a[0], a[2], 0]);
    }
    kit.tris(pts, "#ffd23f", 1.4);
  }
  const g = kit.build();
  findCache.set(kind, g);
  return g;
}

export const SHARED = GEO;
