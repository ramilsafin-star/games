// «Планетка»: маленькая планета, которую можно крутить пальцем. Сажаем цветы, деревья и грибы,
// поливаем из тучки — они вырастают, и на планету приходят жители: бабочка, пчела, птица, улитка,
// кот и радуга. Проиграть нельзя, читать не нужно: всё показано картинками.
import * as T from "../vendor/three/three.module.min.js?v=d6bba6e0";

const TAU = Math.PI * 2;
const R = 3; // радиус планеты
const NEAR = Math.cos(0.19); // ближе этого к другой вещи сажать нельзя
const RAIN_REACH = Math.cos(0.5); // докуда достаёт дождь
const MAX_ITEMS = 60;
const BIG = 1.45; // всё на планете крупное, чтобы малышу было видно
const FULL_TURN = TAU * -Math.log(0.2); // начальная скорость, при которой затухающее вращение даёт один оборот
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const el = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ---------- Звук: короткие нотки без файлов ----------
const Sound = (() => {
  let ctx = null;
  let on = localStorage.getItem("planetka_mute") !== "1";
  const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
  const tone = (f, d = 0.15, type = "sine", v = 0.18, slide = 1, delay = 0) => {
    if (!on) return;
    const a = ac(),
      t = a.currentTime + delay,
      o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + d + 0.05);
  };
  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      localStorage.setItem("planetka_mute", on ? "0" : "1");
      if (on) tone(660, 0.12, "triangle");
      return on;
    },
    plant: () => tone(420, 0.14, "triangle", 0.2, 1.6),
    grow: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, "triangle", 0.16, 1, i * 0.07)),
    deny: () => tone(190, 0.1, "sine", 0.15, 0.8),
    erase: () => tone(360, 0.16, "sine", 0.16, 0.45),
    found: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.28, "triangle", 0.2, 1, i * 0.11)),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, "triangle", 0.2, 1, i * 0.14)),
    rain() {
      if (!on) return;
      const a = ac(),
        len = a.sampleRate * 1.6,
        buf = a.createBuffer(1, len, a.sampleRate),
        d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.5;
      const src = a.createBufferSource(),
        lp = a.createBiquadFilter(),
        g = a.createGain();
      src.buffer = buf;
      lp.type = "bandpass";
      lp.frequency.value = 2600;
      g.gain.value = 0.22;
      src.connect(lp).connect(g).connect(a.destination);
      src.start();
    },
  };
})();

// ---------- Сцена ----------
const canvas = el("stage");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = T.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(38, 1, 0.1, 200);
scene.add(new T.HemisphereLight(0xe0f3ff, 0xae9082, 1.68));
const sun = new T.DirectionalLight(0xfff0d0, 2.7);
sun.position.set(6, 7, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 30 });
sun.shadow.bias = -0.0015;
sun.shadow.normalBias = 0.03;
scene.add(sun);

const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra });
const glow = (color) => new T.MeshBasicMaterial({ color });

// Two depth layers of stars sit behind the garden, not on the rotating world.
const starField=new T.Group();
starField.name="Planetka deep starfield";
scene.add(starField);
{
  const n = 420,
    pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(40, 70));
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  starField.add(new T.Points(g,new T.PointsMaterial({color:"#d1d8ff",size:.24,depthWrite:false,transparent:true,opacity:.77})));
  const glints=new T.BufferGeometry();
  const bright=new Float32Array(78*3);
  for(let i=0;i<78;i++) {
    const theta=i*2.3999632, radius=.9*Math.sqrt(i/78);
    bright.set([Math.cos(theta)*radius*43,Math.sin(theta)*radius*36,-26-(i%5)*2.3],i*3);
  }
  glints.setAttribute("position",new T.BufferAttribute(bright,3));
  starField.add(new T.Points(glints,new T.PointsMaterial({color:"#ffefc9",size:.12,depthWrite:false,transparent:true,opacity:.79})));
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const x = cv.getContext("2d"),
    gr = x.createRadialGradient(64, 64, 30, 64, 64, 64);
  gr.addColorStop(0, "rgba(160,200,255,0.55)");
  gr.addColorStop(1, "rgba(160,200,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
  halo.scale.setScalar(R * 3.3);
  halo.renderOrder = -1;
  scene.add(halo);
}

// Планета крутится целиком: всё, что на ней растёт и живёт, — её дети
const world = new T.Group();
scene.add(world);
// Акварельные облачные островки позади планеты (один инстанс-пакет).
const cloudPuffs = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8),
  new T.MeshStandardMaterial({ color: "#eaf7ff", roughness: 1 }), 35);
cloudPuffs.frustumCulled = false;
scene.add(cloudPuffs);
const cloudMatrix = new T.Matrix4(), cloudOrigin = V(), cloudSize = V(), cloudRotation = new T.Quaternion();
function driftClouds(t) {
  const edge = camera.position.z * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
  for (let i = 0; i < 7; i++) {
    const z = -6 - (i % 3) * 2.5;
    const spread = (edge * camera.aspect * (1 - z / camera.position.z) + 2.8);
    const x = ((((i * 0.618 + t * (0.008 + i * 0.0007)) % 1) + 1) % 1 * 2 - 1) * spread;
    const y = edge * [-0.60, 0.50, -0.75, 0.70, -0.40, 0.32, 0.60][i];
    for (let k = 0; k < 5; k++) {
      const dome = 0.43 + 0.3 * Math.sin(k / 4 * Math.PI);
      cloudOrigin.set(x + (k - 2) * 0.66, y + dome * 0.4, z - k * 0.08);
      cloudSize.set(dome * 1.65, dome, dome);
      cloudPuffs.setMatrixAt(i * 5 + k, cloudMatrix.compose(cloudOrigin, cloudRotation, cloudSize));
    }
  }
  cloudPuffs.instanceMatrix.needsUpdate = true;
}
const skyButton=el("sky");
function setSky(space,saveChoice=true) {
  document.body.dataset.sky=space ? "space" : "day";
  skyButton.textContent=space ? "🌌" : "☀️";
  skyButton.setAttribute("aria-pressed",String(space));
  starField.visible=space;
  cloudPuffs.visible=!space;
  if(!space && camera.position.z) driftClouds(0);
  if(saveChoice) localStorage.setItem("planetka_sky",space ? "space" : "day");
}
setSky(localStorage.getItem("planetka_sky")==="space",false);
skyButton.addEventListener("click",()=>setSky(!starField.visible));
// Ручей проложен по склону; последний уступ поднимает воду над каменным обрывом.
function surface(lat, lon) {
  return V(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
}
function creek(f) {
  return {
    lat: -0.60 + f * 1.32,
    lon: -0.19 + 0.15 * Math.sin(f * 9.8) + 0.30 * f,
    width: 0.105 + 0.17 * Math.exp(-((f - 0.08) ** 2) / 0.007),
    lift: 0.057 + 0.19 * Math.exp(-((f - 0.29) ** 2) / 0.012),
  };
}
const streamGeo = new T.PlaneGeometry(1, 1, 8, 56);
const streamUV = streamGeo.attributes.uv, streamPos = streamGeo.attributes.position;
for (let i = 0; i < streamPos.count; i++) {
  const f = streamUV.getY(i), u = streamUV.getX(i) - 0.5;
  const c = creek(f);
  const n = surface(c.lat, c.lon + u * c.width).multiplyScalar(R + c.lift);
  streamPos.setXYZ(i, n.x, n.y, n.z);
}
streamGeo.computeBoundingSphere();
const streamTime = { value: 0 };
const stream = new T.Mesh(streamGeo, new T.ShaderMaterial({
  uniforms: { uTime: streamTime },
  transparent: true, depthWrite: false, side: T.DoubleSide,
  vertexShader: `varying vec2 vUV; void main(){vUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
    uniform float uTime; varying vec2 vUV;
    void main() {
      float edge = smoothstep(0.,0.15,vUV.x) * (1.-smoothstep(0.85,1.,vUV.x));
      float ribbon = 0.5 + 0.5 * sin(vUV.x*39. + vUV.y*9. + sin(vUV.y*17.+uTime*2.));
      float foam = smoothstep(0.58,0.96, sin(vUV.y*51.+uTime*5.+sin(vUV.x*19.)*0.8)*ribbon);
      float fall = smoothstep(0.11,0.18,vUV.y) * (1.-smoothstep(0.27,0.34,vUV.y));
      float pool = (1.-smoothstep(0.04,0.18,vUV.y)) * (0.25+0.48*ribbon);
      float streak = smoothstep(0.32,0.86,sin(vUV.x*71.+sin(vUV.y*5.+uTime*2.))) * fall;
      vec3 water = mix(vec3(0.04,0.66,0.85),vec3(0.86,0.99,1.), clamp(0.37*foam+pool+0.23*ribbon+0.52*streak,0.,1.));
      float fade = smoothstep(0.216,0.288,vUV.y)*(1.-smoothstep(0.94,1.,vUV.y));
      gl_FragColor=vec4(water,fade*edge*0.98);
    }`,
}));
world.add(stream);
// The stream now leaves the slope as a free sheet above a low mossy shelf.
// Both the sheet and spray are one mesh each and share the regular stream clock.
{
  const high=creek(.262), low=creek(.038);
  const a=surface(high.lat,high.lon).multiplyScalar(R+high.lift+.016);
  const b=surface(low.lat,low.lon).multiplyScalar(R+low.lift+.028);
  const line = new T.CatmullRomCurve3([
    a.clone().add(V(0,.052,-.014)),a.clone().add(V(.003,-.11,.072)),
    V(T.MathUtils.lerp(a.x,b.x,.52),a.y*.37+b.y*.63,Math.max(a.z,b.z)+.054),
    V(b.x,b.y+.065,b.z+.328),b.clone().add(V(.02,-.023,.068)),
  ]);
  const sheet = new T.PlaneGeometry(1,1,12,30);
  const pos=sheet.attributes.position, uv=sheet.attributes.uv, c=V(), tangent=V(), side=V();
  for(let i=0;i<pos.count;i++){
    const s=1-uv.getY(i), u=uv.getX(i)-.5;
    line.getPointAt(s,c);line.getTangentAt(s,tangent);
    side.crossVectors(tangent,V(0,0,1)).normalize();
    if(side.x<0)side.negate();
    c.addScaledVector(side,u*(.35+.25*s));
    c.z += .11*(1-u*u*4)*Math.sin(s*Math.PI);
    pos.setXYZ(i,c.x,c.y,c.z);
  }
  sheet.computeBoundingSphere();
  const waterfall=new T.Mesh(sheet,new T.ShaderMaterial({
    uniforms:{uTime:streamTime},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float uTime; varying vec2 p;
      void main(){
        float x=p.x,y=p.y, a=smoothstep(.02,.16,x)*(1.-smoothstep(.85,.98,x));
        float folds=.5+.5*sin(x*89.+sin(y*11.+uTime*2.4)*1.13);
        float whorl=.5+.5*sin(y*49.+uTime*8.+sin(x*15.3)*2.1);
        float splash=1.-smoothstep(.05,.24,y);
        float ripples=smoothstep(.56,.98,folds)*(.34+.66*whorl);
        vec3 col=mix(vec3(.054,.66,.82),vec3(.88,.996,1.),clamp(ripples*.66+splash*.62,.0,.98));
        gl_FragColor=vec4(col,a*(.76+.15*ripples)*smoothstep(.00,.09,y));
      }`,
  }));
  waterfall.name="Freefall waterfall";
  world.add(waterfall);
  const seeds=new T.BufferGeometry(), data=[];
  for(let i=0;i<34;i++)data.push((i*.618033988)%1,(i*.41421356)%1,(i*.324717957)%1);
  seeds.setAttribute("position",new T.Float32BufferAttribute(data,3));
  const spray=new T.Points(seeds,new T.ShaderMaterial({
    uniforms:{uTime:streamTime,at:{value:b.clone().add(V(0,.10,.20))}},depthWrite:false,transparent:true,
    vertexShader:`
      uniform float uTime; uniform vec3 at;varying float alpha;
      void main(){
        vec3 r=position;float t=fract(r.z+uTime*(.53+r.y*.32));
        vec3 particle=at+vec3((r.x-.5)*(.35+.66*t),t*(.33+r.y*.24)-t*t*.51,(r.y-.2)*.37*t);
        vec4 mv=modelViewMatrix*vec4(particle,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(34.*(1.0+r.y)/(1.-mv.z),2.,6.0);
        alpha=.73*(1.-smoothstep(.32,1.,t))*smoothstep(.0,.13,t);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){float v=1.-smoothstep(.09,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(.90,.99,1.,alpha*v);}
    `,
  }));
  spray.frustumCulled=false;
  spray.name="Waterfall splash";
  world.add(spray);
}
const sproutRings = Array.from({ length: 5 }, () => {
  const mesh = new T.Mesh(new T.RingGeometry(0.93, 1, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: "#efffc0", transparent: true, depthWrite: false, side: T.DoubleSide }));
  mesh.visible = false;
  world.add(mesh);
  return { mesh, age: 1 };
});
let ringCursor = 0;
function growthRing(n) {
  const p = sproutRings[ringCursor++ % sproutRings.length];
  seat(p.mesh, n, 0.065);
  p.age = 0;
  p.mesh.visible = true;
}

const PALETTES = [
  { land: ["#6fcf5f", "#58bd57", "#8fdc6a", "#e8d58a"], petals: ["#ff6fa8", "#ffd23f", "#ffffff", "#c58bff", "#ff8a4a"], crown: ["#3fae5b", "#57c06a"] },
  { land: ["#ffb7a0", "#ff9f8f", "#ffd0a8", "#fff0c4"], petals: ["#ff4f8b", "#7fe0ff", "#ffffff", "#b77cff", "#ffe14a"], crown: ["#ff7fb0", "#ffa0c8"] },
  { land: ["#9fe6d8", "#7fd8c8", "#c4f2e6", "#ffffff"], petals: ["#ff8fd0", "#ffe98a", "#ffffff", "#7fa8ff", "#ff9f6b"], crown: ["#3fb8a0", "#62d0b4"] },
];
let palette = PALETTES[0];
let planet = null;
function buildPlanet() {
  if (planet) {
    world.remove(planet);
    planet.geometry.dispose();
    planet.material.dispose();
  }
  const geo = new T.IcosahedronGeometry(R, 34);
  const p = geo.attributes.position,
    colors = new Float32Array(p.count * 3),
    c = new T.Color(),
    a = V(),
    seed = Math.random() * 10;
  const bump = (v) => Math.sin(v.x * 1.9 + seed) * Math.sin(v.y * 2.3 + seed * 2) * Math.sin(v.z * 2.1 + seed * 3);
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    a.multiplyScalar(1 + bump(a) * 0.012);
    p.setXYZ(i, a.x, a.y, a.z);
  }
  const stone = new T.Color(), lichen = new T.Color(), strata = new T.Color(), normal = new Float32Array(p.count * 3);
  const grass = palette.land.map((h) => new T.Color(h));
  stone.set("#765137");
  lichen.set("#ad7750");
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    const n = bump(a), mote = Math.sin(a.x * 32 + a.y * 45) * Math.cos(a.z * 36 - a.y * 22);
    const turf = 0.5 + n * 0.48;
    c.copy(grass[1]).lerp(grass[0], turf).lerp(grass[2], turf * turf * 0.86);
    const rim = -0.14 + 0.13 * Math.sin(Math.atan2(a.x, a.z) * 5 + 0.6)
      + 0.052 * Math.sin(a.x * 10 + a.z * 8);
    const bank = 1 - T.MathUtils.smoothstep(a.y / R, rim - 0.13, rim + 0.08);
    const bands = 0.38 + 0.24 * Math.sin(a.y * 19 + a.x * 2 + a.z * 1.7)
      + 0.18 * Math.sin(a.x * 9 - a.z * 6 + a.y * 3);
    c.lerp(strata.copy(stone).lerp(lichen, bands), bank * 0.91);
    c.offsetHSL(0, 0, mote * 0.021);
    colors.set([c.r, c.g, c.b], i * 3);
    a.normalize();
    normal.set([a.x, a.y, a.z], i * 3);
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.setAttribute("normal", new T.BufferAttribute(normal, 3));
  planet = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  planet.receiveShadow = true;
  world.add(planet);
}

// Ставит вещь на поверхность: «вверх» — от центра планеты
function seat(obj, n, lift = 0) {
  obj.position.copy(n).multiplyScalar(R + lift);
  obj.quaternion.setFromUnitVectors(UP, n);
}
// Летящего ставит в точку pos носом к next
const mx = new T.Matrix4();
function fly(obj, pos, next) {
  const up = pos.clone().normalize(),
    fwd = next.clone().sub(pos);
  fwd.addScaledVector(up, -fwd.dot(up)).normalize();
  const right = V().crossVectors(up, fwd).normalize();
  mx.makeBasis(right, up, fwd);
  obj.quaternion.setFromRotationMatrix(mx);
  obj.position.copy(pos);
}
const shadowed = (g) => (g.traverse((o) => o.isMesh && (o.castShadow = true)), g);
const at = (m, x, y, z) => (m.position.set(x, y, z), m);

// ---------- Что растёт: у каждой вещи росток (sprout) и взрослый вид (full) ----------
const GEO = {
  ball: new T.SphereGeometry(1, 12, 9),
  low: new T.IcosahedronGeometry(1, 0),
  cyl: new T.CylinderGeometry(1, 1, 1, 8),
  cone: new T.ConeGeometry(1, 1, 4),
  box: new T.BoxGeometry(1, 1, 1),
  cap: new T.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2),
};
const part = (geo, material, sx, sy, sz) => {
  const m = new T.Mesh(geo, material);
  m.scale.set(sx, sy ?? sx, sz ?? sx);
  return m;
};
// Micro-scene is purely decorative: it is not saved, picked, watered or scored.
// Start with an open lawn. Low scenery yields visually to anything the player adds.
const detailBins = [];
const sceneryMaterial = new T.MeshStandardMaterial({ roughness: 0.91 });
function makeScenery() {
  let seq = 1932;
  const r = () => ((seq = (Math.imul(1664525, seq) + 1013904223) >>> 0) / 4294967296);
  const lowRock = new T.IcosahedronGeometry(1, 1);
  const twig = new T.CylinderGeometry(0.65, 1, 1, 7);
  const tip = new T.ConeGeometry(1, 1, 7);
  const buckets = new Map([[lowRock, []], [GEO.ball, []], [tip, []], [twig, []]]);
  const roll = new T.Quaternion(), frame = new T.Quaternion(), o = V(), sc = V();
  function add(shape, n, x, y, z, sx, sy, sz, color, angle = 0, priority = false) {
    frame.setFromUnitVectors(UP, n);
    o.set(x, y, z).applyQuaternion(frame).addScaledVector(n, R);
    sc.set(sx, sy, sz);
    roll.setFromAxisAngle(UP, angle).premultiply(frame);
    buckets.get(shape).push({ n, matrix: new T.Matrix4().compose(o, roll, sc), color, priority });
  }
  const clay = ["#9b795a", "#b48767", "#856757", "#a99b84", "#bf9f82"];
  const moss = ["#4c941f", "#70af24", "#9acd38", "#5b9b26"];
  const paletteOf = (colors) => colors[Math.floor(r() * colors.length)];
  // Stone outcrops around the floating island, with overhanging tufts along the rim.
  for (let i = 0; i < 53; i++) {
    const lon = i * TAU / 53, lat = -0.24 + 0.14 * Math.sin(lon * 5 + 0.6) + (r() - 0.5) * 0.27;
    const n = surface(lat, lon), size = 0.13 + r() * 0.21;
    const c = creek((lat + 0.60) / 1.32);
    if (Math.abs(lon - c.lon) < 0.26 || Math.abs(lon - c.lon - TAU) < 0.26) continue;
    add(lowRock, n, 0, -0.095, 0, size, size * 0.88, size * 0.79, paletteOf(clay), r() * TAU);
    for (let k = 0; k < 4; k++)
      add(GEO.ball, n, (r() - 0.5) * size * 1.8, size * 0.36, -(0.13 + size * 0.28) + r() * 0.08,
        0.06 + r() * 0.06, 0.042 + r() * 0.04, 0.054 + r() * 0.045, paletteOf(moss), r() * TAU);
  }
  // Exposed moss and rounded caprock on both sides of the actual falling water.
  for(let i=0;i<18;i++){
    const f=.016+(i/18)*.30, c=creek(f), side=i%2?1:-1;
    const n=surface(c.lat-.022,c.lon+side*(c.width*.63+.071+r()*.115));
    const s=.155+r()*.141, y=.025+r()*.039;
    add(lowRock,n,0,y,0,s*.97,s*.84,s*.81,paletteOf(clay),r()*TAU);
    for(let k=0;k<4;k++){
      const a=k*2.4+r()*.2;
      add(GEO.ball,n,Math.cos(a)*.078,y+s*.63,Math.sin(a)*.066,
        .052+r()*.027,.029+r()*.010,.061,paletteOf(moss),a);
    }
  }
  // Small ivy chains hang down the exposed rim, clear of the stream and build sites.
  const ivyLeaf = new T.SphereGeometry(1,8,6);
  const ivyStem = new T.CylinderGeometry(.76,1,1,5);
  buckets.set(ivyLeaf,[]);buckets.set(ivyStem,[]);
  for(const [i,l0] of [-2.94,-2.36,-1.89,-1.40,-1.01,-.65,.43,.83,1.27,1.72,2.14,2.63].entries()){
    const shade=["#3c7527","#5c9e2b","#82b539","#518e34"][i%4];
    const bend=(k)=>surface(-.23-k*(.048+(i%3)*.008),l0+Math.sin(k*1.04+i)*.04);
    let above=bend(0).multiplyScalar(R+.103);
    for(let k=1;k<=8;k++){
      const n=bend(k), here=n.clone().multiplyScalar(R+.09-k*.0025);
      const direction=above.clone().sub(here), midpoint=above.clone().lerp(here,.5);
      roll.setFromUnitVectors(UP,direction.clone().normalize());
      sc.set(.017-k*.0011,direction.length(),.017-k*.0011);
      buckets.get(ivyStem).push({n,matrix:new T.Matrix4().compose(midpoint,roll,sc),color:"#5b732d"});
      const side=k%2?1:-1;
      add(ivyLeaf,n,side*.063,.088,-.018,.091-k*.004,.031,.072-k*.0035,shade,k*.65+side*.6);
      if(k<6)add(ivyLeaf,n,-side*.055,.09,.019,.073,.029,.065,"#6ea82f",k*.47);
      above=here;
    }
  }
  // Bank cobbles and white foam at the drop. Never put a cobble down the centre of the water.
  for (let i = 0; i < 31; i++) {
    const f = 0.1 + (i / 31) * 0.8, c = creek(f);
    const side = i % 2 ? -1 : 1, n = surface(c.lat, c.lon + side * (c.width / 2 + 0.017 + r() * 0.025));
    const s = 0.055 + r() * 0.075 + (i > 3 && i < 10 ? 0.068 : 0);
    add(lowRock, n, 0, s * 0.28, 0, s, s * 0.88, s * 0.72, paletteOf(clay), r() * TAU);
  }
  for (let i = 0; i < 16; i++) {
    const f = 0.046 + r() * 0.051, c = creek(f);
    const n = surface(c.lat, c.lon + (r() - 0.5) * c.width * 0.77);
    const s = 0.022 + r() * 0.046;
    add(GEO.ball, n, 0, c.lift + 0.009, 0, s, s * 0.36, s * 0.82, i % 2 ? "#f5fdff" : "#b6efff");
  }
  // Sparse ground cover and wildflowers, shared by every palette.
  for (let i = 0; i < 123; i++) {
    const lon = r() * TAU - Math.PI, lat = -0.15 + r() * 1.43;
    const c = creek((lat + 0.60) / 1.32);
    if (Math.abs(lon - c.lon) < c.width / 2 + 0.045) continue;
    const n = surface(lat, lon);
    for (let k = 0; k < 4; k++)
      add(GEO.ball, n, (r() - 0.5) * 0.17, 0.04 + r() * 0.033, (r() - 0.5) * 0.15,
        0.022, 0.04 + r() * 0.045, 0.04 + r() * 0.029, paletteOf(moss), r() * TAU);
    if (i % 6 === 0) {
      const petal = paletteOf(["#fff2d6", "#ffba32", "#e781d7", "#d0a6ff"]);
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5;
        add(GEO.ball, n, Math.cos(a) * 0.033, 0.12, Math.sin(a) * 0.033, 0.03, 0.013, 0.026, petal, a);
      }
      add(GEO.ball, n, 0, 0.129, 0, 0.025, 0.018, 0.025, "#f5ae32");
    }
  }
  // Offset windbreaks give the miniature height without occupying a playable cell.
  for (const [lat, lon, size, spruce] of [[0.59,-1.23,1.05,false],[0.92,0.22,0.86,true],
      [0.61,0.84,0.92,false],[0.78,1.11,0.83,true],[0.39,-2.36,0.87,true],[0.31,2.38,1.03,false]]) {
    const n = surface(lat, lon);
    const trunk = spruce ? "#84552b" : "#9c6035";
    add(twig, n, 0, 0.19 * size, 0, 0.061 * size, 0.48 * size, 0.06 * size, trunk, 0, true);
    if (spruce) {
      for (let k = 0; k < 4; k++) {
        const w = size * (0.32 - k * 0.059);
        add(tip, n, 0, size * (0.34 + 0.167 * k), 0, w, size * (0.43 - 0.024 * k), w,
          ["#287932","#398e37","#539e39","#6aad43"][k], k * 1.9, true);
      }
    } else {
      const leaves = lon > 0 ? ["#ee7eaa","#fa9bbc","#f8b4d2","#df6499"] : ["#589824","#70b42b","#91c439","#80aa25"];
      for (let k = 0; k < 21; k++) {
        const a = k * 2.4, d = (k % 7) * 0.047 * size;
        add(GEO.ball, n, Math.sin(a) * d, size * (0.64 - d * 0.49 + r() * 0.08), Math.cos(a) * d,
          0.119 * size, 0.14 * size, 0.13 * size, paletteOf(leaves), a, true);
        if (lon < 0 && k % 5 === 0)
          add(GEO.ball, n, Math.sin(a) * d * 1.22, 0.47 * size, Math.cos(a) * d * 1.22,
            0.042 * size, 0.043 * size, 0.042 * size, "#ff673f", a, true);
      }
    }
  }
  for (const [geometry, rows] of buckets) {
    const mesh = new T.InstancedMesh(geometry, sceneryMaterial, rows.length);
    if(geometry===ivyLeaf)mesh.name="Planet rim ivy leaves";
    if(geometry===ivyStem)mesh.name="Planet rim ivy stems";
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    world.add(mesh);
    rows.forEach((v, i) => mesh.setColorAt(i, new T.Color(v.color)));
    detailBins.push({ mesh, rows });
  }
}
const detailHidden = new T.Matrix4().makeScale(0, 0, 0);
function refreshScenery() {
  for (const { mesh, rows } of detailBins) {
    rows.forEach((v, i) => mesh.setMatrixAt(i, items.some((it) => it.n.dot(v.n) > (v.priority ? 0.988 : 0.997)) ? detailHidden : v.matrix));
    mesh.instanceMatrix.needsUpdate = true;
  }
}

const GREEN = mat("#4caf50");
const BUILD = {
  flower(v) {
    const sprout = new T.Group(),
      full = new T.Group();
    sprout.add(at(part(GEO.cyl, GREEN, 0.02, 0.16, 0.02), 0, 0.08, 0));
    for (const s of [-1, 1]) {
      const leaf = at(part(GEO.ball, GREEN, 0.07, 0.02, 0.04), s * 0.06, 0.13, 0);
      leaf.rotation.z = s * 0.6;
      sprout.add(leaf);
    }
    const h = 0.34 + (v % 3) * 0.05;
    full.add(at(part(GEO.cyl, GREEN, 0.022, h, 0.022), 0, h / 2, 0));
    const head = new T.Group();
    head.position.y = h;
    const petal = mat(palette.petals[v % palette.petals.length], { roughness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      head.add(at(part(GEO.ball, petal, 0.075, 0.035, 0.075), Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09));
    }
    head.add(at(part(GEO.ball, mat("#ffcf33"), 0.06, 0.05, 0.06), 0, 0.02, 0));
    head.rotation.x = 0.5;
    full.add(head);
    return { sprout, full, head };
  },
  tree(v) {
    const sprout = new T.Group(),
      full = new T.Group(),
      trunk = mat("#8a5a3a"),
      crown = mat(palette.crown[v % palette.crown.length]);
    sprout.add(at(part(GEO.cyl, trunk, 0.025, 0.18, 0.025), 0, 0.09, 0), at(part(GEO.low, crown, 0.1), 0, 0.22, 0));
    full.add(at(part(GEO.cyl, trunk, 0.075, 0.55, 0.075), 0, 0.27, 0));
    if (v % 2) {
      for (let i = 0; i < 3; i++) full.add(at(part(GEO.cone, crown, 0.42 - i * 0.1, 0.4, 0.42 - i * 0.1), 0, 0.55 + i * 0.25, 0));
    } else {
      const dome=at(part(GEO.ball,crown,.345,.248,.322),0,.831,0);
      full.add(dome);
      const leafMat=[crown,crown.clone(),crown.clone()];
      leafMat[1].color.offsetHSL(-.019,.025,.079);
      leafMat[2].color.offsetHSL(.015,.02,-.044);
      const apple=mat("#b9362b",{roughness:.36,metalness:.015});
      const blossom=mat("#ffd2eb",{roughness:.68});
      const fruits=new T.Group();
      for(let i=0;i<8;i++){
        const a=i/8*TAU+v*.144, x=Math.cos(a),z=Math.sin(a);
        const limb=at(part(GEO.cyl,trunk,.024,.315,.024),x*.10,.495+(i%3)*.035,z*.1);
        limb.quaternion.setFromUnitVectors(V(0,1,0),V(x*.7,.6,z*.7).normalize());
        full.add(limb,at(part(GEO.ball,leafMat[i%3],.19,.172,.177),x*.218,.696+(i%3)*.049,z*.218));
        for(let j=0;j<4;j++){
          const a2=a+j*.91;
          const leaf=at(part(GEO.ball,leafMat[(i+j)%3],.082,.041,.045),
            x*.23+Math.cos(a2)*.128,.785+j*.044,z*.23+Math.sin(a2)*.128);
          leaf.rotation.y=-a2;leaf.rotation.z=.24+j*.16;full.add(leaf);
        }
        if(palette===PALETTES[0]){
          const ax=x*(.369+(i%3)*.027),ay=.744+(i%3)*.056,az=z*(.363+(i%3)*.027);
          fruits.add(at(part(GEO.ball,apple,.061,.061,.057),ax,ay,az),
            at(part(GEO.cyl,trunk,.006,.031,.006),ax,ay+.064,az));
        }else if(palette===PALETTES[1]){
          fruits.add(at(part(GEO.ball,blossom,.045,.045,.046),x*.31,.745,z*.31));
        }
      }
      fruits.name="orchard-details";
      full.add(fruits);
    }
    return { sprout, full };
  },
  mushroom(v) {
    const sprout = new T.Group(),
      full = new T.Group(),
      stem = mat("#fff4e0"),
      cap = mat(["#ff5a5a", "#ff9a3c", "#c58bff"][v % 3], { roughness: 0.4 });
    sprout.add(at(part(GEO.cyl, stem, 0.03, 0.06, 0.03), 0, 0.03, 0), at(part(GEO.cap, cap, 0.06, 0.05, 0.06), 0, 0.06, 0));
    full.add(at(part(GEO.cyl, stem, 0.07, 0.2, 0.07), 0, 0.1, 0), at(part(GEO.cap, cap, 0.2, 0.15, 0.2), 0, 0.19, 0));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      full.add(at(part(GEO.ball, glow("#ffffff"), 0.028, 0.012, 0.028), Math.cos(a) * 0.11, 0.3, Math.sin(a) * 0.11));
    }
    return { sprout, full };
  },
  house(v) {
    const sprout = new T.Group(),
      full = new T.Group(),
      wall = mat(["#ffe9c4", "#ffd0dc", "#cfe8ff", "#e3f7c8"][v % 4]),
      roof = mat(["#b94c36", "#c45e44", "#d58650", "#a94b38"][v % 4]);
    const timber = mat("#9f582c"), darkWood = mat("#62351f");
    const glass = new T.MeshStandardMaterial({ color: "#ffc554", emissive: "#c75d15", emissiveIntensity: 0.7, roughness: 0.29 });
    const shingle = roof.clone();
    shingle.color.offsetHSL(0, -0.02, 0.08);
    const foundation = mat("#c6a37a");
    const gable = new T.Shape();
    gable.moveTo(-0.31, 0); gable.lineTo(0.31, 0); gable.lineTo(0, 0.27); gable.closePath();
    full.add(at(part(GEO.box, foundation, 0.67, 0.065, 0.52), 0, 0.027, 0),
      at(part(GEO.box, wall, 0.61, 0.41, 0.46), 0, 0.235, 0),
      at(new T.Mesh(new T.ExtrudeGeometry(gable, { depth: 0.46, bevelEnabled: false }), wall), 0, 0.434, -0.23));
    for (const side of [-1, 1]) {
      const pitched = new T.Group();
      pitched.position.set(side * 0.178, 0.595, 0);
      pitched.rotation.z = -side * 0.72;
      pitched.add(at(part(GEO.box, roof, 0.48, 0.055, 0.64), 0, 0, 0));
      for (let k = 0; k < 5; k++) {
        const tile = at(part(GEO.cyl, k % 2 ? shingle : roof, 0.025, 0.49, 0.025), 0, 0.036, -0.262 + k * 0.13);
        tile.rotation.z = Math.PI / 2;
        pitched.add(tile);
      }
      full.add(pitched);
      const front = side * 0.236;
      full.add(at(part(GEO.box, timber, 0.63, 0.032, 0.035), 0, 0.429, front),
        at(part(GEO.box, timber, 0.033, 0.27, 0.035), 0, 0.549, front));
      for (const x of [-0.198, 0.198]) {
        full.add(at(part(GEO.box, darkWood, 0.133, 0.149, 0.02), x, 0.272, front),
          at(part(GEO.box, glass, 0.096, 0.106, 0.019), x, 0.272, front + side * 0.01),
          at(part(GEO.box, timber, 0.013, 0.112, 0.013), x, 0.272, front + side * 0.023),
          at(part(GEO.box, timber, 0.106, 0.014, 0.013), x, 0.272, front + side * 0.023),
          at(part(GEO.box, timber, 0.165, 0.035, 0.056), x, 0.196, front + side * 0.02));
      }
    }
    const arch = new T.Shape();
    arch.moveTo(-0.071, 0); arch.lineTo(0.071, 0); arch.lineTo(0.071, 0.173);
    arch.absarc(0, 0.173, 0.071, 0, Math.PI, false); arch.closePath();
    for (const side of [-1, 1]) {
      const door = at(new T.Mesh(new T.ExtrudeGeometry(arch, { depth: 0.02, bevelEnabled: false }), timber), 0, 0.051, side * 0.232);
      if (side < 0) door.rotation.y = Math.PI;
      full.add(door, at(part(GEO.ball, glass, 0.016), side * 0.04, 0.148, side * 0.258),
        at(part(GEO.box, foundation, 0.199, 0.048, 0.115), 0, 0.031, side * 0.26));
    }
    full.add(at(part(GEO.box, foundation, 0.102, 0.248, 0.099), 0.163, 0.646, -0.127),
      at(part(GEO.box, timber, 0.125, 0.046, 0.123), 0.163, 0.782, -0.127));
    for(let i=0;i<5;i++){
      const y=.566+i*.044, m=i%2?foundation:mat("#a98965");
      full.add(at(part(GEO.box,m,.112,.033,.026),.164+(i%2?.007:-.006),y,-.072),
        at(part(GEO.box,m,.023,.033,.109),.216,y,-.127));
    }
    const brass=mat("#755130",{roughness:.45,metalness:.25});
    for(const side of [-1,1]){
      const z=side*.279;
      full.add(at(part(GEO.box,glass,.037,.058,.037),side*.108,.303,z),
        at(part(GEO.box,brass,.053,.012,.053),side*.108,.268,z),
        at(part(GEO.box,brass,.056,.011,.056),side*.108,.336,z));
      for(const i of [-1,1]) full.add(at(part(GEO.box,brass,.006,.061,.008),side*.108+i*.019,.302,z+side*.019));
    }

    for (const side of [-1,1]) {
      const greenery=mat("#638e3c");
      for(const wx of [-.198,.198])for(let i=0;i<4;i++){
        const x=wx+(i-1.5)*.032, z=side*.28;
        full.add(at(part(GEO.ball,greenery,.028,.026,.026),x,.226,z),
          at(part(GEO.ball,mat(i%2?"#df7497":"#f3d16b"),.016,.016,.018),x,.251,z));
      }
    }
    const trail = new T.InstancedMesh(GEO.low, mat("#fff1c8"), 12);
    trail.name="Warm cottage stepping stones";
    const p = new T.Object3D(), tint=new T.Color(), pebbles=["#dec097","#f0d8a6","#b7a481"];
    for(const side of [-1,1]) for(let i=0;i<6;i++) {
      const row=Math.floor(i/2), z=.352+row*.111, x=Math.sin(row*.71)*.135+(i%2?.052:-.026);
      p.position.set(side*x,-z*z*.15+.052,side*z);
      p.scale.set(.056+(i%3)*.008,.022,.046+(i%4)*.005);
      p.rotation.set(0,i*.71+side*.4,0);p.updateMatrix();
      const j=i+(side===1?6:0);
      trail.setMatrixAt(j,p.matrix);trail.setColorAt(j,tint.set(pebbles[i%3]));
    }
    trail.computeBoundingSphere();trail.userData.cottageBatch=true;full.add(trail);
    const flowerBed=new T.InstancedMesh(GEO.ball, mat("#ffffff"), 30);
    const colors=["#e87aa3","#f3bb64","#bf84d3","#f8b5ae","#729e48"];
    for(let i=0;i<flowerBed.count;i++){
      const s=i<15?-1:1, k=i%15, x=s*(.25+.055*Math.sin(k*1.1)),z=s*(.335+.031*(k%5));
      p.position.set(x,.076+(k%3)*.023-z*z*.10,z);
      p.scale.set(.027,.018+(k%4)*.003,.024);
      p.rotation.set(.34,k*.71,.17*s);p.updateMatrix();
      flowerBed.setMatrixAt(i,p.matrix);flowerBed.setColorAt(i,tint.set(colors[k%5]));
    }
    flowerBed.computeBoundingSphere();flowerBed.userData.cottageBatch=true;full.add(flowerBed);
    const smoke = [];
    const smokeGeo=new T.SphereGeometry(1,8,6);
    for(let i=0;i<4;i++){
      const mat=new T.MeshStandardMaterial({color:"#fff3ea",transparent:true,opacity:.38,depthWrite:false,roughness:1});
      const p=new T.Mesh(smokeGeo,mat);
      p.castShadow=false; full.add(p);smoke.push(p);
    }
    return { sprout, full, smoke };
  },
};

// ---------- Состояние ----------
const SAVE = "planetka_save";
let items = []; // { type, n, v, grown, g, inner, sprout, full, head, phase }
let rains = 0;
let stars = 0;
let pal = 0;
let tool = "flower";
const tweens = [];
const tween = (seconds, f, ease = (p) => p) =>
  new Promise((done) => tweens.push({ t: 0, d: calm ? 0.001 : seconds, f, ease, done }));
const back = (p) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);

function save() {
  localStorage.setItem(
    SAVE,
    JSON.stringify({ pal, stars, rains, items: items.map((i) => ({ t: i.type, n: i.n.toArray().map((x) => +x.toFixed(4)), v: i.v, g: i.grown ? 1 : 0 })) }),
  );
}

function addItem(type, n, v, grown, animate) {
  const b = BUILD[type](v);
  const g = new T.Group(),
    inner = new T.Group();
  inner.add(b.sprout, b.full);
  inner.rotation.y = v * 1.7;
  g.add(inner);
  seat(g, n);
  g.scale.setScalar(BIG);
  shadowed(g);
  b.full.children.forEach(p=>{
    if (p.userData.cottageBatch) { p.castShadow=false;p.receiveShadow=true; }
  });
  b.smoke?.forEach(p=>{p.castShadow=false;p.receiveShadow=false;});
  world.add(g);
  const it = { type, n: n.clone(), v, grown, g, inner, sprout: b.sprout, full: b.full, head: b.head, smoke:b.smoke, phase: Math.random() * TAU };
  b.full.scale.setScalar(grown ? 1 : 0.001);
  b.sprout.scale.setScalar(grown ? 0.001 : 1);
  b.full.visible = grown;
  b.sprout.visible = !grown;
  items.push(it);
  refreshScenery();
  if (animate) {
    inner.scale.setScalar(0.001);
    tween(0.45, (p) => inner.scale.setScalar(Math.max(0.001, p)), back);
  }
  return it;
}

function grow(it, delay = 0) {
  if (it.grown) return;
  it.grown = true;
  setTimeout(() => {
    if (!items.includes(it)) return;
    it.full.visible = true;
    Sound.grow();
    growthRing(it.n);
    burst(it.n, ["#ffffff", "#ffe98a", "#9be7ff"], 8, 0.6);
    tween(0.6, (p) => {
      it.full.scale.setScalar(Math.max(0.001, p));
      it.sprout.scale.setScalar(Math.max(0.001, 1 - p));
    }, back).then(() => (it.sprout.visible = false));
    setTimeout(checkVisitors, 700);
  }, delay * 1000);
}

function detachItem(it) {
  world.remove(it.g);
  for (const p of it.full.children) if (p.userData.cottageBatch) {
    p.dispose();
    p.material.dispose();
  }
}
function removeItem(it) {
  items.splice(items.indexOf(it), 1);
  refreshScenery();
  burst(it.n, ["#ffffff", "#d9d4e6"], 10, 0.8);
  tween(0.25, (p) => it.inner.scale.setScalar(Math.max(0.001, 1 - p))).then(() => detachItem(it));
}

// ---------- Искры ----------
const SPARKS = 160;
const sparkMesh = new T.InstancedMesh(GEO.low, new T.MeshBasicMaterial(), SPARKS);
sparkMesh.frustumCulled = false;
world.add(sparkMesh);
const sparks = Array.from({ length: SPARKS }, () => ({ p: V(), v: V(), life: 0, max: 1, s: 0.05 }));
let sparkNext = 0;
const dummy = new T.Object3D();
const tint = new T.Color();
function burst(n, colors, count, speed, lift = 0.3) {
  for (let i = 0; i < count; i++) {
    const s = sparks[sparkNext];
    sparkMesh.setColorAt(sparkNext, tint.set(pick(colors)));
    sparkNext = (sparkNext + 1) % SPARKS;
    s.p.copy(n).multiplyScalar(R + lift);
    s.v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1)).addScaledVector(n, speed * 0.8);
    s.life = s.max = rand(0.5, 1);
    s.s = rand(0.03, 0.07);
  }
  sparkMesh.instanceColor.needsUpdate = true;
}

// ---------- Дождь ----------
const drops = [];
const cloudMat = new T.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true });
const dropMat = new T.MeshBasicMaterial({ color: "#8fd4ff", transparent: true, opacity: 0.85 });
function makeCloudFace() {
  const c=document.createElement("canvas");c.width=128;c.height=76;
  const x=c.getContext("2d");
  x.lineCap="round";
  x.strokeStyle="#443253"; x.lineWidth=7;
  for(const a of [42,87]) {
    x.beginPath();x.arc(a,33,7,Math.PI,0);x.stroke();
    x.fillStyle="#ef9aad";x.beginPath();x.ellipse(a+(a<64?-6:6),46,9,5,0,0,TAU);x.fill();
  }
  x.beginPath();x.moveTo(58,42);x.quadraticCurveTo(64,53,71,42);x.stroke();
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  return texture;
}
const cloudFace=makeCloudFace(), cloudLook=V(), cloudBase=V(), cloudFront=V();
function rain(n) {
  rains++;
  Sound.rain();
  const g = new T.Group();
  const mats = cloudMat.clone();
  for (const [x, y, z, s] of [[0, 0, 0, 0.38], [0.34, -0.03, 0.05, 0.28], [-0.33, -0.04, -0.04, 0.3], [0.05, 0.14, 0.1, 0.26]]) g.add(at(part(GEO.ball, mats, s, s * 0.8, s), x, y, z));
  seat(g, n, 1.7);
  const face=new T.Sprite(new T.SpriteMaterial({map:cloudFace,transparent:true,depthWrite:false}));
  face.scale.set(.73,.43,1);g.add(face);
  world.add(g);
  const rainDrops = [];
  for (let i = 0; i < 26; i++) {
    const d = part(GEO.cyl, dropMat, 0.012, 0.12, 0.012);
    d.userData = { x: rand(-0.5, 0.5), z: rand(-0.4, 0.4), ph: Math.random() };
    g.add(d);
    rainDrops.push(d);
  }
  const rec = { g, mats, face, rainDrops, t: 0 };
  drops.push(rec);
  g.scale.setScalar(0.001);
  tween(0.3, (p) => g.scale.setScalar(Math.max(0.001, p)), back);
  // всё, что рядом, вырастает; взрослые цветы радостно качаются
  let grew = 0;
  for (const it of items) {
    if (it.n.dot(n) < RAIN_REACH) continue;
    if (!it.grown) grow(it, rand(0.5, 1.3)), grew++;
    else it.happy = performance.now();
  }
  setTimeout(checkVisitors, 1600);
  save();
  return grew;
}

// ---------- Жители ----------
const VISITORS = [
  { id: "butterfly", icon: "🦋", need: "🌼3", ok: (c) => c.flower >= 3 },
  { id: "bee", icon: "🐝", need: "🌼6", ok: (c) => c.flower >= 6 },
  { id: "bird", icon: "🐦", need: "🌳2", ok: (c) => c.tree >= 2 },
  { id: "snail", icon: "🐌", need: "🍄2", ok: (c) => c.mushroom >= 2 },
  { id: "cat", icon: "🐱", need: "🏠1", ok: (c) => c.house >= 1 },
  { id: "rainbow", icon: "🌈", need: "🌧️3", ok: (c) => c.rain >= 3 },
];
const found = new Set();
const alive = {}; // id -> { g, ... }
const dot = (r = 0.02) => part(GEO.ball, glow("#1d1420"), r);
const MAKE = {
  butterfly() {
    const g = new T.Group(),
      wm = new T.MeshStandardMaterial({ color: "#ff8fd0", side: T.DoubleSide, roughness: 0.6 });
    const wings = [1, -1].map((s) => {
      const hinge = new T.Group(),
        w = new T.Mesh(new T.CircleGeometry(0.11, 10), wm);
      w.rotation.x = -Math.PI / 2;
      w.position.x = 0.1;
      w.scale.z = 1.3;
      hinge.scale.x = s;
      hinge.add(w);
      g.add(hinge);
      return hinge;
    });
    g.add(part(GEO.ball, mat("#5b3a6b"), 0.022, 0.022, 0.09));
    return { g, wings, a: 0, target: null, until: 0 };
  },
  bee() {
    const g = new T.Group();
    g.add(part(GEO.ball, mat("#ffcf33"), 0.05, 0.05, 0.075), at(part(GEO.cyl, mat("#2a2030"), 0.052, 0.025, 0.052), 0, 0, 0));
    g.children[1].rotation.x = Math.PI / 2;
    const wm = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7, side: T.DoubleSide });
    const wings = [1, -1].map((s) => {
      const w = at(part(GEO.ball, wm, 0.05, 0.005, 0.03), s * 0.05, 0.05, 0);
      g.add(w);
      return w;
    });
    g.add(at(dot(0.012), 0.02, 0.015, 0.068), at(dot(0.012), -0.02, 0.015, 0.068));
    return { g, wings, a: 0, target: null, until: 0 };
  },
  bird() {
    const g = new T.Group(),
      body = mat("#5fb6ff");
    g.add(part(GEO.ball, body, 0.1, 0.09, 0.15), at(part(GEO.ball, body, 0.075), 0, 0.07, 0.13), at(part(GEO.cone, mat("#ffb02e"), 0.03, 0.07, 0.03), 0, 0.06, 0.22));
    g.children[2].rotation.x = Math.PI / 2;
    g.add(at(dot(0.013), 0.045, 0.09, 0.18), at(dot(0.013), -0.045, 0.09, 0.18));
    const wings = [1, -1].map((s) => {
      const hinge = new T.Group();
      hinge.add(at(part(GEO.ball, mat("#3f8fe0"), 0.13, 0.015, 0.08), 0.13, 0, 0));
      hinge.scale.x = s;
      hinge.position.y = 0.03;
      g.add(hinge);
      return hinge;
    });
    return { g, wings, a: Math.random() * TAU, axis: V(0.35, 1, 0.2).normalize() };
  },
  snail() {
    const g = new T.Group(),
      skin = mat("#ffd9a8");
    g.add(at(part(GEO.ball, skin, 0.05, 0.035, 0.13), 0, 0.03, 0), at(part(GEO.ball, mat("#c9783c", { roughness: 0.4 }), 0.085, 0.085, 0.06), 0, 0.1, -0.03));
    g.children[1].rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) g.add(at(part(GEO.cyl, skin, 0.008, 0.07, 0.008), s * 0.025, 0.08, 0.11), at(dot(0.012), s * 0.025, 0.12, 0.11));
    return { g, a: Math.random() * TAU, axis: V(1, 0.3, 0.4).normalize() };
  },
  cat() {
    const g = new T.Group(),
      fur = mat("#ff9f4a");
    g.add(at(part(GEO.ball, fur, 0.085, 0.1, 0.085), 0, 0.09, 0), at(part(GEO.ball, fur, 0.075), 0, 0.22, 0.02));
    for (const s of [-1, 1]) {
      g.add(at(part(GEO.cone, fur, 0.03, 0.05, 0.03), s * 0.045, 0.3, 0.02), at(dot(0.011), s * 0.03, 0.235, 0.088));
    }
    g.add(at(part(GEO.ball, mat("#ff7fa8"), 0.012), 0, 0.215, 0.095));
    const tail = new T.Group();
    tail.position.set(0, 0.05, -0.07);
    tail.add(at(part(GEO.cyl, fur, 0.016, 0.16, 0.016), 0, 0.08, 0));
    g.add(tail);
    return { g, tail, home: null };
  },
  rainbow() {
    const g = new T.Group();
    g.name="Planetka horizon rainbow";
    ["#ff5275","#ff9344","#ffd646","#65d678","#41ccd6","#5b9cf4","#b492ff"].forEach((c,i)=>{
      g.add(new T.Mesh(new T.TorusGeometry(1.07-i*.068,.041,8,42,Math.PI),
        new T.MeshBasicMaterial({color:c})));
    });
    const mist=mat("#faf3ef",{flatShading:false});
    for(const [x,y,z,s] of [[.82,.06,.12,.17],[.99,.12,.13,.23],[1.18,.09,.09,.17]]) {
      g.add(at(part(GEO.ball,mist,s,s*.64,s*.75),x,y,z));
    }
    return { g, placed: false };
  },
};

function counts() {
  const c = { flower: 0, tree: 0, mushroom: 0, house: 0, rain: rains };
  for (const it of items) if (it.grown) c[it.type]++;
  return c;
}

function checkVisitors(quiet = false) {
  const c = counts();
  for (const v of VISITORS) {
    if (found.has(v.id) || !v.ok(c)) continue;
    found.add(v.id);
    const who = MAKE[v.id]();
    alive[v.id] = who;
    shadowed(who.g);
    world.add(who.g);
    who.g.scale.setScalar(0.001);
    tween(0.6, (p) => who.g.scale.setScalar(Math.max(0.001, p * BIG)), back);
    const slot = el("st-" + v.id);
    slot.classList.add("got");
    if (!quiet) {
      Sound.found();
      const n = items.length ? pick(items).n : V(0, 1, 0);
      burst(n, ["#ffe14a", "#ff8fd0", "#7fe0ff", "#ffffff"], 30, 1.4, 0.8);
    }
  }
  el("fresh").classList.toggle("ready", found.size === VISITORS.length);
  if (!quiet && found.size === VISITORS.length && !world.userData.won) {
    world.userData.won = true;
    stars++;
    el("stars-n").textContent = stars;
    setTimeout(() => {
      Sound.win();
      for (let i = 0; i < 8; i++) setTimeout(() => burst(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), ["#ffe14a", "#ff8fd0", "#7fe0ff", "#9bff8a", "#ffffff"], 20, 2, 1), i * 180);
      spinBoost = FULL_TURN; // ровно один оборот: сад возвращается к игроку
    }, 900);
    save();
  }
  updateHints();
}

function removeVisitors() {
  for (const id in alive) {
    world.remove(alive[id].g);
    delete alive[id];
  }
  found.clear();
  for (const v of VISITORS) el("st-" + v.id).classList.remove("got");
}

const grownOf = (type) => items.filter((i) => i.type === type && i.grown);
const tmpA = V(),
  tmpB = V();
// точка на маленьком круге вокруг n
function around(n, a, r, h, out) {
  const t1 = tmpA.crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : UP).normalize(),
    t2 = tmpB.crossVectors(n, t1);
  return out.copy(n).addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r).normalize().multiplyScalar(R + h);
}
const p1 = V(),
  p2 = V();
function animateVisitors(t, dt) {
  for (const id of ["butterfly", "bee"]) {
    const w = alive[id];
    if (!w) continue;
    const flowers = grownOf("flower");
    if (!w.target || !items.includes(w.target) || t > w.until) {
      w.target = flowers.length ? pick(flowers) : null;
      w.until = t + rand(4, 8);
    }
    const n = w.target ? w.target.n : UP,
      fast = id === "bee" ? 2.6 : 1.3;
    w.a += dt * fast;
    const r = id === "bee" ? 0.2 : 0.32,
      h = (id === "bee" ? 0.6 : 0.78) + Math.sin(t * 3 + (id === "bee" ? 1 : 0)) * 0.06;
    around(n, w.a, r, h, p1);
    around(n, w.a + 0.2, r, h, p2);
    // плавно перелетает к новому цветку
    w.pos = (w.pos || p1.clone()).lerp(p1, Math.min(1, dt * 2.5));
    fly(w.g, w.pos, p2);
    const flap = Math.sin(t * (id === "bee" ? 60 : 16));
    if (id === "bee") w.wings.forEach((x, i) => (x.rotation.z = (i ? -1 : 1) * (0.3 + flap * 0.5)));
    else w.wings.forEach((x, i) => (x.rotation.z = (i ? -1 : 1) * flap * 1.0));
  }
  const bird = alive.bird;
  if (bird) {
    bird.a += dt * 0.55;
    const q = new T.Quaternion().setFromAxisAngle(bird.axis, bird.a),
      base = tmpA.crossVectors(bird.axis, UP).normalize();
    p1.copy(base).applyQuaternion(q).multiplyScalar(R + 1.25 + Math.sin(t * 1.3) * 0.12);
    q.setFromAxisAngle(bird.axis, bird.a + 0.1);
    p2.copy(tmpB.crossVectors(bird.axis, UP).normalize()).applyQuaternion(q).multiplyScalar(R + 1.25);
    fly(bird.g, p1, p2);
    const flap = Math.sin(t * 9) * 0.8;
    bird.wings.forEach((x, i) => (x.rotation.z = (i ? -1 : 1) * flap));
  }
  const snail = alive.snail;
  if (snail) {
    snail.a += dt * 0.035;
    const q = new T.Quaternion().setFromAxisAngle(snail.axis, snail.a),
      base = tmpA.crossVectors(snail.axis, UP).normalize();
    p1.copy(base).applyQuaternion(q).multiplyScalar(R + 0.01);
    q.setFromAxisAngle(snail.axis, snail.a + 0.05);
    p2.copy(tmpB.crossVectors(snail.axis, UP).normalize()).applyQuaternion(q).multiplyScalar(R + 0.01);
    fly(snail.g, p1, p2);
    snail.g.scale.z = BIG * (1 + Math.sin(t * 2.5) * 0.08);
  }
  const cat = alive.cat;
  if (cat) {
    const houses = grownOf("house");
    if (houses.length && (!cat.home || !items.includes(cat.home))) {
      cat.home = houses[0];
      around(cat.home.n, 1.2, 0.2, 0, p1);
      seat(cat.g, p1.clone().normalize());
    }
    cat.g.visible = houses.length > 0;
    cat.tail.rotation.z = Math.sin(t * 3) * 0.5;
    cat.tail.rotation.x = -0.5;
  }
  const rb = alive.rainbow;
  if (rb && !rb.placed) {
    rb.placed = true;
    // Let the full arch read on the horizon when discovered. It then remains
    // attached to the 3D planet while the player turns the garden.
    const inv=world.quaternion.clone().invert();
    const up=V(.47,.88,-.12).normalize().applyQuaternion(inv);
    const forward=V(0,0,1).applyQuaternion(inv);
    forward.addScaledVector(up,-forward.dot(up)).normalize();
    const right=V().crossVectors(up,forward).normalize();
    rb.g.position.copy(up).multiplyScalar(R-.29);
    rb.g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,forward));
  }
}

// ---------- Подсказки без слов ----------
function updateHints() {
  const sprouts = items.some((i) => !i.grown);
  document.querySelector('[data-tool="rain"]').classList.toggle("pulse", sprouts && rains === 0 && tool !== "rain");
  el("hand").hidden = items.length > 0 || rains > 0;
}

// ---------- Новая планета ----------
function newPlanet(next) {
  for (const it of items) detachItem(it);
  items = [];
  refreshScenery();
  rains = 0;
  removeVisitors();
  world.userData.won = false;
  world.userData.lastRain = null;
  if (next) pal = (pal + 1) % PALETTES.length;
  palette = PALETTES[pal];
  buildPlanet();
  el("fresh").classList.remove("ready", "ask");
  updateHints();
  save();
}

function load() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(SAVE) || "null");
  } catch {}
  pal = data?.pal % PALETTES.length || 0;
  stars = data?.stars || 0;
  palette = PALETTES[pal];
  buildPlanet();
  rains = data?.rains || 0;
  for (const i of data?.items || []) {
    if (BUILD[i.t] && Array.isArray(i.n)) addItem(i.t, V(...i.n).normalize(), i.v || 0, !!i.g, false);
  }
  el("stars-n").textContent = stars;
  checkVisitors(true);
  world.userData.won = found.size === VISITORS.length;
}

// ---------- Интерфейс ----------
el("stickers").innerHTML = VISITORS.map((v) => `<div class="sticker" id="st-${v.id}"><span class="who">${v.icon}</span><span class="need">${v.need}</span></div>`).join("");
const toolButtons = [...document.querySelectorAll("#tools button")];
function setTool(name) {
  tool = name;
  toolButtons.forEach((b) => b.classList.toggle("on", b.dataset.tool === name));
  updateHints();
}
toolButtons.forEach((b) =>
  b.addEventListener("click", () => {
    setTool(b.dataset.tool);
    Sound.plant();
  }),
);
el("sound").textContent = Sound.on ? "🔊" : "🔇";
el("sound").addEventListener("click", () => (el("sound").textContent = Sound.toggle() ? "🔊" : "🔇"));
// «Новая планета» — в два касания, чтобы малыш не стёр всё случайно
let askTimer = 0;
el("fresh").addEventListener("click", () => {
  const b = el("fresh");
  if (b.classList.contains("ask")) {
    clearTimeout(askTimer);
    Sound.win();
    spinBoost = FULL_TURN;
    newPlanet(true);
  } else {
    b.classList.add("ask");
    Sound.deny();
    askTimer = setTimeout(() => b.classList.remove("ask"), 2500);
  }
});

// ---------- Палец: вести — крутить планету, коснуться — действовать ----------
const ray = new T.Raycaster();
const ndc = new T.Vector2();
let drag = null;
let spinX = 0,
  spinY = 0.12,
  spinBoost = 0,
  idle = 0;
const qStep = new T.Quaternion(),
  eul = new T.Euler();
function rotate(dx, dy) {
  qStep.setFromEuler(eul.set(dy, dx, 0));
  world.quaternion.premultiply(qStep);
}
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
  spinX = spinY = 0;
  idle = 0;
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 10) drag.moved = true;
  if (drag.moved) {
    const k = 3.2 / Math.min(innerWidth, innerHeight);
    rotate(dx * k, dy * k);
    spinY = dx * k * 60;
    spinX = dy * k * 60;
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
});
const release = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved) touch(e.clientX, e.clientY);
  drag = null;
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", () => (drag = null));

function touch(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(planet, false)[0];
  if (!hit) return;
  const n = world.worldToLocal(hit.point.clone()).normalize();
  let near = null,
    best = NEAR;
  for (const it of items) {
    const d = it.n.dot(n);
    if (d > best) (best = d), (near = it);
  }
  if (tool === "erase") {
    if (near) {
      removeItem(near);
      Sound.erase();
      save();
      updateHints();
    }
    return;
  }
  if (tool === "rain") {
    world.userData.lastRain = n.clone();
    rain(n);
    updateHints();
    return;
  }
  if (near || items.length >= MAX_ITEMS) {
    // место занято: вещь качается, ничего страшного
    if (near) near.happy = performance.now();
    Sound.deny();
    return;
  }
  const it = addItem(tool, n, Math.floor(Math.random() * 12), tool === "house", true);
  Sound.plant();
  growthRing(n);
  burst(n, ["#ffffff", "#9bff8a"], 6, 0.5);
  if (it.grown) setTimeout(checkVisitors, 500);
  save();
  updateHints();
}

// ---------- Кадр ----------
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // планета целиком помещается и по ширине, и по высоте (сверху наклейки, снизу инструменты)
  const need = R * 1.55,
    half = T.MathUtils.degToRad(camera.fov / 2),
    dist = Math.max(need / Math.tan(half), need / (Math.tan(half) * camera.aspect));
  camera.position.set(0, 0, dist);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  driftClouds(0);
}
addEventListener("resize", resize);

let last = 0;
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0);
  last = ms;
  const t = ms / 1000;
  if (!calm) streamTime.value = t;
  if (!calm) {
    if (cloudPuffs.visible) driftClouds(t);
    if (starField.visible) starField.rotation.y=.026*Math.sin(t*.24);
  }
  for (const p of sproutRings) {
    if (!p.mesh.visible) continue;
    p.age = Math.min(1, p.age + dt * 1.7);
    p.mesh.scale.setScalar(calm ? 0.41 : 0.13 + 0.48 * p.age);
    p.mesh.material.opacity = 0.93 * (1 - p.age);
    p.mesh.visible = p.age < 1;
  }
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t = Math.min(1, tw.t + dt / tw.d);
    tw.f(tw.ease(tw.t));
    if (tw.t === 1) {
      tweens.splice(i, 1);
      tw.done();
    }
  }
  // планета докручивается по инерции, а без пальца медленно вращается сама
  if (!drag) {
    idle += dt;
    spinX *= Math.pow(0.05, dt);
    spinY = spinY * Math.pow(0.05, dt) + (idle > 2.5 && !calm ? 0.1 * (1 - Math.pow(0.05, dt)) : 0);
    spinBoost *= Math.pow(0.2, dt);
    rotate((spinY + spinBoost) * dt, spinX * dt);
  }
  // растения покачиваются; тронутые и политые — радуются
  for (const it of items) {
    const joy = it.happy ? Math.max(0, 1 - (ms - it.happy) / 900) : 0;
    const sway = it.type === "house" ? 0 : Math.sin(t * 1.8 + it.phase) * 0.06;
    it.inner.rotation.z = calm ? 0 : sway + Math.sin(t * 22) * 0.16 * joy;
    if (it.head) it.head.rotation.y = t * 0.6 + it.phase;
    if(it.smoke)for(let k=0;k<it.smoke.length;k++){
      const p=it.smoke[k], f=calm?(.20+k*.16):(t*.43+it.phase+k*.25)%1;
      p.position.set(.163+f*f*.38,.815+f*.42,-.127+.06*f*Math.sin(f*4));
      p.scale.set(.037+f*.088,.026+f*.058,.033+f*.081);
      p.material.opacity=Math.max(0,.39*(1-f));
    }
  }
  // тучки и капли
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.t += dt;
    d.g.getWorldPosition(cloudBase);
    cloudLook.copy(camera.position).sub(cloudBase).normalize();
    d.g.worldToLocal(cloudFront.copy(cloudBase).add(cloudLook.multiplyScalar(.368)));
    d.face.position.copy(cloudFront);d.face.material.opacity=d.mats.opacity;
    for (const r of d.rainDrops) {
      const u = r.userData,
        k = (d.t * 1.6 + u.ph) % 1;
      r.position.set(u.x, -0.15 - k * 1.45, u.z);
      r.visible = d.t < 1.5;
    }
    d.g.position.addScaledVector(d.g.position.clone().normalize(), Math.sin(d.t * 3) * 0.002);
    if (d.t > 1.5) d.mats.opacity = Math.max(0, 1 - (d.t - 1.5) / 0.5);
    if (d.t > 2) {
      world.remove(d.g);
      d.face.material.dispose();
      d.mats.dispose();
      drops.splice(i, 1);
    }
  }
  animateVisitors(t, dt);
  sparks.forEach((s, i) => {
    if (s.life > 0) {
      s.life -= dt;
      s.p.addScaledVector(s.v, dt);
      s.v.multiplyScalar(Math.pow(0.2, dt));
    }
    dummy.position.copy(s.p);
    dummy.rotation.set(s.life * 6, s.life * 4, 0);
    dummy.scale.setScalar(s.life > 0 ? (s.life / s.max) * s.s : 0);
    dummy.updateMatrix();
    sparkMesh.setMatrixAt(i, dummy.matrix);
  });
  sparkMesh.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

world.quaternion.setFromEuler(new T.Euler(0.35, 0.4, 0));
makeScenery();
load();
refreshScenery();
setTool("flower");
resize();
requestAnimationFrame(frame);
// для проверок из консоли и тестов
window.planetka = {
  items: () => items,
  found: () => [...found],
  rain: (n) => rain(V(...n).normalize()),
  add: (type, n) => addItem(type, V(...n).normalize(), Math.floor(Math.random() * 12), true, false),
  check: () => checkVisitors(true),
  touch,
};
