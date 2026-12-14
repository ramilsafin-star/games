// Сцена «Вихря»: игрушечная карта, предметы пачками, вихри, частицы, камера и пьедестал.
// Правила (rules.js) ничего не знают о графике: сцена только читает их состояние.
import { T, TAU, clamp, lerp, smooth, PRIM, Shape, canvasTexture } from "./kit.js?v=ae43a6e1";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=ae43a6e1";
import { modelOf, PAINTS, decorTree } from "./models.js?v=ae43a6e1-scene5";
import { Particles } from "./fx.js?v=ae43a6e1";
import { MAPS, POWERS } from "./rules.js?v=ae43a6e1";
import { TRAILS } from "./economy.js?v=ae43a6e1-scene2";
import { Post, skyMaterial, cloudShadows, StormWall, PowerOrbs, Waves, Halos, bossFace } from "./extras.js?v=ae43a6e1";

// Сочность бледных цветов и мягкий контраст прямо в шейдерах (без отдельного прохода).
// Только при выводе прямо на экран (TONE_MAPPING): с постобработкой то же делает последний проход.
if (!T.ShaderChunk.colorspace_fragment.includes("vihrC")) {
  T.ShaderChunk.colorspace_fragment += `
  #ifdef TONE_MAPPING
  {
    vec3 vihrC = gl_FragColor.rgb;
    float vihrMx = max(vihrC.r, max(vihrC.g, vihrC.b)), vihrMn = min(vihrC.r, min(vihrC.g, vihrC.b));
    float vihrL = dot(vihrC, vec3(0.299, 0.587, 0.114));
    vihrC = mix(vec3(vihrL), vihrC, 1.0 + 0.3 * (1.0 - clamp(vihrMx - vihrMn, 0.0, 1.0)));
    vec3 vihrS = clamp(vihrC, 0.0, 1.0);
    vihrC += (vihrS * vihrS * (3.0 - 2.0 * vihrS) - vihrS) * 0.18;
    gl_FragColor.rgb = vihrC;
  }
  #endif`;
}

const POWER_COL = Object.fromEntries(Object.entries(POWERS).map(([k, p]) => [k, p.color]));
// Ураган-великан: серо-синий, со светлыми прожилками
const BOSS_LOOK = { name: "Ураган-великан", a: "#3c4470", b: "#aeb8dc", c: "#f2f4ff", mode: 0 };
// Уровни качества: 0 низкое, 1 среднее, 2 высокое
export const QUALITY_NAMES = ["Низкое", "Среднее", "Высокое"];

// Оформление карт
const THEMES = {
  farm: {
    skyTop: "#5fb4f0", skyLow: "#dff3ff", fog: "#cfeaff", grass: "#7cc65a", grass2: "#6bb84c", outside: "#6aad4b",
    road: "#c9a46a", roadEdge: "#b08a52", dust: "#d9c095", sun: "#fff3dc", sunPower: 2.6, hemiSky: "#dff1ff", hemiGround: "#6a8a4a",
    border: "fence", decor: ["tree", "pine"], hills: "#68a84c",
  },
  town: {
    skyTop: "#6fa8f0", skyLow: "#e4efff", fog: "#d6e6fa", grass: "#86c96b", grass2: "#78bb5e", outside: "#7ab860",
    road: "#5f6470", roadEdge: "#d8d4cc", dust: "#c8c4bc", sun: "#fff6e6", sunPower: 2.5, hemiSky: "#e6f0ff", hemiGround: "#6a7a6a",
    border: "hedge", decor: ["tree", "pine"], hills: "#72b25a",
  },
  port: {
    skyTop: "#4fa0e8", skyLow: "#e6f6ff", fog: "#cde9fa", grass: "#bdb6a8", grass2: "#b0a99a", outside: "#2f8fd0",
    road: "#8f8c86", roadEdge: "#f0c23a", dust: "#e8f4ff", sun: "#fff6e6", sunPower: 2.6, hemiSky: "#e0f2ff", hemiGround: "#7a8a96",
    border: "bollard", decor: ["palm"], hills: "#7ab05a", sea: true,
  },
  park: {
    skyTop: "#8fa8ff", skyLow: "#ffe6f4", fog: "#f6e2f6", grass: "#8fdc7a", grass2: "#80d06b", outside: "#86cf72",
    road: "#ffdcae", roadEdge: "#f2c48a", dust: "#ffe6c8", sun: "#fff0f6", sunPower: 2.5, hemiSky: "#fff0fa", hemiGround: "#7aa070",
    border: "picket", decor: ["candy", "tree"], hills: "#86cf72",
  },
};

const FUNNEL_H = 3.6; // высота воронки в радиусах
const HERO_WIDTH = 1.36, HERO_HEIGHT = 1.37; // только визуальный масштаб игрока
const profile = (y) => 0.28 + 0.92 * Math.pow(y, 1.6);

// ---------- Шейдер воронки ----------
const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(vec2(mod(i.x, period), i.y));
  float b = hash(vec2(mod(i.x + 1.0, period), i.y));
  float c = hash(vec2(mod(i.x, period), i.y + 1.0));
  float d = hash(vec2(mod(i.x + 1.0, period), i.y + 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`;
const FUNNEL_VERT = /* glsl */ `
uniform float time, seed, hero, pickup;
uniform vec2 bend;
varying vec2 vUv;
varying float vFres, vHeight, vLight;
void main() {
  vUv = uv;
  vec3 p = position;
  float y = p.y;
  vHeight = y;
  float angle = uv.x * 6.2831853;
  float swell = 1.0 + hero * (0.055 * sin(angle * 3.0 - y * 18.0 + time * 4.0) + pickup * 0.075 * sin(y * 11.0 - time * 11.0));
  p.xz *= swell;
  float sway = 0.07 + 0.04 * sin(time * 0.7 + seed);
  p.x += sin(y * 3.6 + time * 2.1 + seed) * sway * y + bend.x * y * y;
  p.z += cos(y * 3.0 + time * 1.7 + seed * 1.3) * sway * y + bend.y * y * y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vFres = abs(dot(n, normalize(-mv.xyz)));
  vLight = dot(normal, normalize(vec3(-0.65, 0.65, 0.4)));
  gl_Position = projectionMatrix * mv;
}`;
const FUNNEL_FRAG = /* glsl */ `
uniform float time, flow, alpha, mode, glow, hero, shell, pickup;
uniform float motion;
uniform vec3 colA, colB, colC;
varying vec2 vUv;
varying float vFres, vHeight, vLight;
${NOISE}
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  float y = vUv.y;
  float s = vUv.x * 4.0 + y * 1.7 - time * flow;
  float n = noise(vec2(s * 3.0, y * 5.0 - time * 1.2), 12.0) * 0.65 + noise(vec2(s * 7.0 + 3.1, y * 11.0 - time * 2.0), 28.0) * 0.35;
  float band = smoothstep(0.46, 0.64, n);
  vec3 col = mix(colA, colB, smoothstep(0.0, 0.95, y));
  if (mode > 0.5 && mode < 1.5) col = mix(hue(fract(vUv.x * 2.0 + y * 0.7 - time * 0.12)), vec3(1.0), 0.15);
  if (mode > 2.5 && mode < 3.5) col = mix(colB, colA, step(0.5, fract(s * 1.25)));
  if (mode > 3.5) col = mix(colA, colB, clamp(y * 0.8 + n * 0.5, 0.0, 1.0));
  col = mix(col, colC, band * 0.72);
  // край воронки светлее — силуэт читается на любой земле
  float helix = 0.5 + 0.5 * sin(6.2831853 * (s + y * 1.8 + (n - 0.5) * 0.36));
  float rim = pow(1.0 - vFres, 2.6);
  col = mix(col, colC, smoothstep(0.82, 0.996, helix) * (0.25 + 0.35 * rim));
  col += rim * vec3(0.17, 0.10, 0.23);
  if (mode > 1.5 && mode < 2.5) {
    vec2 cell = vec2(mod(floor(vUv.x * 48.0 + time * flow * 10.0), 48.0), floor(y * 30.0));
    col += step(0.975, hash(cell)) * 1.6;
  }
  // «Великан»: яркие прожилки и светящийся край
  col += glow * (band * 0.55 + (1.0 - vFres) * 0.9 + 0.25 * sin(time * 9.0 + y * 12.0)) * mix(colC, vec3(1.0, 0.85, 1.0), 0.5);
  float a = 0.42 + 0.58 * band + glow * 0.15;
  a *= smoothstep(0.0, 0.08, y) * (1.0 - 0.85 * smoothstep(0.7, 1.0, y));
  a *= mix(1.0, 0.72, vFres);
  if (hero > 0.5) {
    y = vHeight;
    float spin = vUv.x * 2.0 + y * 3.35 - time * 0.64;
    float sweep = fract(spin + (n - 0.5) * 0.14);
    float broad = sin(spin * 6.2831853) * 0.5 + 0.5;
    float softLight = smoothstep(-0.8, 0.9, vLight);
    vec3 rich = mix(colA * 0.58, colB, 0.25 + 0.75 * broad);
    rich = mix(rich, colC, smoothstep(0.65, 1.0, broad) * 0.24);
    if (mode > 0.5) rich = mix(rich, col, 0.68);
    col = rich * (0.76 + 0.35 * softLight) + rim * colB * 0.35;
    col += pickup * colC * (0.11 + 0.30 * broad) + glow * colC * 0.34;
    a = smoothstep(0.0, 0.05, y) * (0.98 - 0.08 * smoothstep(0.8, 1.04, y));
    if (shell > 0.5) {
      float ribbon = smoothstep(0.63, 0.77, sweep) * (1.0 - smoothstep(0.84, 0.97, sweep));
      float filament = smoothstep(0.48, 0.50, sweep) * (1.0 - smoothstep(0.52, 0.54, sweep));
      col = mix(colB, colC, 0.72 + 0.26 * smoothstep(0.76, 0.86, sweep));
      col += pickup * 0.32;
      a = max(ribbon * (0.91 + 0.08 * pickup), filament * 0.44)
        * smoothstep(0.025, 0.12, y) * (1.0 - smoothstep(0.95, 1.04, y));
      // Long white-pink arcs in the reference illustration belong to the
      // moving wind, not to the painted body or the pickup-only effect.
      if (mode < 0.5) {
        float roll = vUv.x + 2.84 * y - time * motion * .43 + .047 * sin(11.0 * y);
        float distanceToArc = abs(fract(roll) - .5);
        float core = 1.0 - smoothstep(.009, .032, distanceToArc);
        float fringe = (1.0 - smoothstep(.02, .082, distanceToArc)) * .30;
        float shine = max(core * .91, fringe) * (.36 + .64 * smoothstep(.25, .88,
          .5 + .5 * sin(6.2831853 * (vUv.x - time * motion * .075 + y * .58))));
        shine *= smoothstep(.03, .17, y) * (1.0 - smoothstep(.86, 1.01, y));
        col = mix(col, vec3(.98,.66,1.0), shine);
        a = max(a, shine);
      }
    }
  }
  gl_FragColor = vec4(col, clamp(a * alpha, 0.0, 1.0));
  #include <colorspace_fragment>
}`;
const RING_FRAG = /* glsl */ `
uniform float time, alpha, line, gust, heading, pickup;
uniform vec3 col;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  float streak = 0.5 + 0.5 * sin(a * 7.0 + r * 10.0 - time * 7.0);
  float ring = (1.0-smoothstep(0.7,1.0,r)) * smoothstep(0.1,0.5,r);
  float al = ring * (0.18 + 0.4 * streak) * alpha;
  float edge = (1.0-smoothstep(0.0,0.035,abs(r-0.8))) * line * (0.6 + 0.4 * step(0.5, fract(a * 6.0 + time * 0.6)));
  float direction = .52 + .48 * pow(.5+.5*cos(a-heading), 2.0);
  float curve = .5 + .5 * sin(a * 8.0 - r * 22.0 - time * 5.2);
  float filaments = smoothstep(.895, .985, curve) * ring * (gust + pickup*.48) * line * direction;
  vec3 dust = mix(col, vec3(1.0,.62,.94), max(edge,filaments*.79));
  gl_FragColor = vec4(dust, max(al, max(edge * .55,filaments * alpha * .77)));
  #include <colorspace_fragment>
}`;
const PLAIN_VERT = /* glsl */ `
varying vec2 vUv;
varying vec2 vW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const WATER_FRAG = /* glsl */ `
uniform float time;
varying vec2 vW;
void main() {
  float w1 = sin(vW.x * 0.55 + time * 1.1 + sin(vW.y * 0.3) * 2.0) * sin(vW.y * 0.42 - time * 0.9);
  float w2 = sin(vW.x * 1.3 - time * 1.7) * sin(vW.y * 1.1 + time * 1.3);
  float l = smoothstep(0.62, 0.96, w1 * 0.7 + w2 * 0.35);
  gl_FragColor = vec4(vec3(1.0), l * 0.42);
  #include <colorspace_fragment>
}`;

// ---------- Воронка одного вихря ----------
let funnelGeo = null, heroGeo = null;
function funnelGeometry(hero) {
  if (hero ? heroGeo : funnelGeo) return hero ? heroGeo : funnelGeo;
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const y = i / 16;
    pts.push(new T.Vector2(profile(y), y));
  }
  if (hero) {
    // Скруглённая макушка даёт читаемый силуэт и не выглядит пустой сверху.
    for (const [r, y] of [[1.14, 1.025], [0.96, 1.05], [0.69, 1.065], [0.36, 1.075], [0, 1.078]]) pts.push(new T.Vector2(r, y));
    return heroGeo = new T.LatheGeometry(pts, 44);
  }
  return funnelGeo = new T.LatheGeometry(pts, 36);
}
const colorOf = (hex) => new T.Color(hex);
function whirlwindFace() {
  const face=new T.Group();
  face.name="Sculpted whirlwind face";
  const meshFace=(root,geo,mat,x,y,z,sx=1,sy=1,sz=1)=>{
    const o=new T.Mesh(geo,mat);
    o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.renderOrder=5;
    root.add(o);return o;
  };
  const makeMat=(color,flat=false)=>{
    const opts={color,transparent:true,opacity:1,depthWrite:false};
    const m=flat?new T.MeshBasicMaterial(opts):new T.MeshStandardMaterial({...opts,roughness:.48,emissive:color,emissiveIntensity:.23});
    face.userData.palette.push(m);return m;
  };
  face.userData.palette=[];
  const lining=makeMat("#3a1c50",true), white=makeMat("#fff4fb"), iris=makeMat("#552a88",true);
  const pupil=makeMat("#211039",true), shine=makeMat("#ffffff",true), tongue=makeMat("#ff77b0");
  const spot=makeMat("#e55ca2");
  const bead=new T.SphereGeometry(1,16,12);
  const eyes=new T.Group();
  face.add(eyes);face.userData.eyes=eyes;
  face.userData.lookers=[];face.userData.brows=[];
  for(const side of [-1,1]){
    const x=side*.205;
    meshFace(eyes,bead,lining,x,.115,0,.148,.22,.038);
    meshFace(eyes,bead,white,x,.112,.026,.13,.197,.041);
    const gaze=new T.Group();gaze.position.x=x;eyes.add(gaze);
    meshFace(gaze,bead,iris,.014,.098,.061,.081,.144,.034);
    meshFace(gaze,bead,pupil,.028,.104,.083,.057,.109,.023);
    meshFace(gaze,bead,shine,.048,.166,.101,.025,.037,.013);
    meshFace(gaze,bead,shine,.001,.079,.102,.009,.013,.008);
    face.userData.lookers.push({gaze,x});
    meshFace(face,bead,spot,side*.258,-.111,.023,.082,.045,.02);
    const points=[[-.126,-side*.024],[.012,.045],[.108,side*.009]]
      .map(([u,v])=>new T.Vector3(x+u,.385+v,.039));
    const brow=new T.TubeGeometry(new T.CatmullRomCurve3(points),12,.024,6,false);
    face.userData.brows.push(meshFace(face,brow,lining,0,0,0));
  }
  const mouth=new T.Shape();
  mouth.moveTo(-.145,-.223);mouth.quadraticCurveTo(.01,-.166,.149,-.212);
  mouth.bezierCurveTo(.15,-.441,-.10,-.465,-.145,-.223);mouth.closePath();
  const smile=meshFace(face,new T.ExtrudeGeometry(mouth,{depth:.027,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:1}),lining,0,0,.030);
  face.userData.smile=smile;
  face.userData.tongue=meshFace(face,bead,tongue,.012,-.338,.065,.078,.040,.015);
  return face;
}

// Two tapered curls sweep up from the base after a real pickup.
function pickupCurl() {
  const pos=[],uv=[],inds=[];
  const sides=36;
  for(let i=0;i<=sides;i++){
    const u=i/sides,a=-1.52+u*3.93,r=.60+u*.58,h=.12+u*.41;
    const feather=Math.sin(u*Math.PI)**.62;
    for(const k of [-1,1]){
      const rr=r+k*.027*feather;
      pos.push(Math.cos(a)*rr,h+k*.019*feather,Math.sin(a)*rr);
      uv.push(u,(k+1)/2);
    }
    const j=i*2;if(i)inds.push(j-2,j-1,j,j-1,j+1,j);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(inds);
  const u={light:{value:0}};
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tk; void main(){ tk=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 tk; uniform float light;
      void main(){float w=pow(max(0.,sin(tk.x*3.141593)),1.6)*(1.-smoothstep(.20,.5,abs(tk.y-.5)));
      gl_FragColor=vec4(vec3(.92,.56,1.), w*light);}`});
  const group=new T.Group();
  for(let i=0;i<2;i++){
    const strip=new T.Mesh(geo,m);strip.rotation.y=i*Math.PI*.91;strip.position.y=i*.10;
    strip.renderOrder=5;strip.frustumCulled=false;group.add(strip);
  }
  group.visible=false;
  return {group,geo,u};
}
class Funnel {
  constructor(view, look, seed, hero = false) {
    this.view = view;
    this.width = hero ? HERO_WIDTH : 1;
    this.height = hero ? HERO_HEIGHT : 1;
    this.pickup = 0;
    this.group = new T.Group();
    this.uniforms = [];
    const make = (flow, k) => {
      const u = {
        time: { value: 0 }, seed: { value: seed }, bend: { value: new T.Vector2() }, flow: { value: flow }, alpha: { value: 1 }, glow: { value: 0 },
        hero: { value: +hero }, shell: { value: k }, pickup: { value: 0 },
        mode: { value: 0 }, motion: { value: 1 }, colA: { value: new T.Color() }, colB: { value: new T.Color() }, colC: { value: new T.Color() },
      };
      this.uniforms.push(u);
      const m = new T.Mesh(funnelGeometry(hero), new T.ShaderMaterial({ uniforms: u, vertexShader: FUNNEL_VERT, fragmentShader: FUNNEL_FRAG, transparent: true, depthWrite: false, side: hero ? T.FrontSide : T.DoubleSide }));
      m.frustumCulled = false;
      m.renderOrder = 3 + k;
      return m;
    };
    this.inner = make(1.6, 0);
    this.outer = make(0.9, 1);
    if (hero) {
      this.inner.scale.set(0.92, 0.98, 0.92);
      this.outer.scale.set(1.05, 1, 1.05);
    } else this.inner.scale.set(0.7, 0.97, 0.7);
    this.body = new T.Group();
    this.body.add(this.inner, this.outer);
    this.group.add(this.body);
    if (hero) {
      this.face = whirlwindFace();
      this.group.add(this.face);
      this.curls=pickupCurl();
      this.group.add(this.curls.group);
      this.curlsSeen=0;
      this.curlLast=null;
      const leaf = new T.BufferGeometry();
      leaf.setAttribute("position",new T.Float32BufferAttribute([-.52,0,0,0,.24,.14,.53,0,0,0,-.24,.11,0,0,.25],3));
      leaf.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);leaf.computeVertexNormals();
      const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.72,side:T.DoubleSide});
      this.leaves=new T.InstancedMesh(leaf, material, 15);
      this.leaves.frustumCulled=false;
      this.leafDummy=new T.Object3D();
      for(let i=0;i<15;i++)this.leaves.setColorAt(i,new T.Color(["#95bc37","#bfd151","#638c42","#d3cb5c"][i%4]));
      this.group.add(this.leaves);
    }
    this.ringU = { time: { value: 0 }, alpha: { value: 1 }, line: { value: 0 }, gust: { value: 0 }, heading: { value: 0 }, pickup: { value: 0 }, col: { value: new T.Color("#d9c095") } };
    this.ring = new T.Mesh(new T.CircleGeometry(1, 40), new T.ShaderMaterial({ uniforms: this.ringU, vertexShader: PLAIN_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.06;
    this.ring.renderOrder = 2;
    this.group.add(this.ring);
    this.shield = new T.Mesh(PRIM.ball, new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.2, depthWrite: false }));
    this.shield.visible = false;
    this.group.add(this.shield);
    this.vr = 1;
    this.glow = 0; // свечение «Великана»
    this.life = 1; // 0..1 — появление и исчезновение
    this.dead = false;
    this.lean = new T.Vector2();
    this.setLook(look);
  }
  setLook(look) {
    this.look = look;
    const a = colorOf(look.a), b = colorOf(look.b), c = colorOf(look.c || "#ffffff");
    this.uniforms.forEach((u, k) => {
      u.colA.value.copy(k ? a : a.clone().multiplyScalar(0.62));
      u.colB.value.copy(k ? b.clone().lerp(a, 0.25) : b.clone().lerp(a, 0.55));
      u.colC.value.copy(c.clone().lerp(b, 0.35));
      u.mode.value = look.mode || 0;
    });
  }
  label(text, color, player) {
    if (this.sprite) {
      this.group.remove(this.sprite);
      this.sprite.material.map.dispose();
      this.sprite.material.dispose();
    }
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const g = c.getContext("2d");
    // длинное имя (Ураган-великан) — мельче, чтобы влезло в табличку
    let fs = 30;
    g.font = `800 ${fs}px Rubik, system-ui, sans-serif`;
    while (g.measureText(text).width > 190 && fs > 18) g.font = `800 ${--fs}px Rubik, system-ui, sans-serif`;
    const w = Math.min(244, g.measureText(text).width + 50);
    g.fillStyle = player ? "rgba(255,255,255,.96)" : "rgba(28,30,48,.72)";
    g.beginPath();
    g.roundRect(128 - w / 2, 10, w, 44, 22);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.arc(128 - w / 2 + 22, 32, 9, 0, TAU);
    g.fill();
    g.fillStyle = player ? "#1c2040" : "#ffffff";
    g.textBaseline = "middle";
    g.fillText(text, 128 - w / 2 + 38, 33);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    this.sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true }));
    this.sprite.renderOrder = 20;
    this.sprite.center.set(0.5, 0);
    this.group.add(this.sprite);
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.material) {
        if (o !== this.face) o.material.map?.dispose();
        o.material.dispose();
      }
    });
    this.ring.geometry.dispose();
    if(this.face){
      const geometry=new Set();this.face.traverse(o=>{if(o.geometry)geometry.add(o.geometry);});
      for(const g of geometry)g.dispose();
    }
    this.leaves?.geometry.dispose();
    this.curls?.geo.dispose();
  }
  update(dt, t, x, z, R, catchR, vx, vz, labelScale) {
    this.vr += (R - this.vr) * Math.min(1, dt * 3);
    const r = this.vr * this.life;
    const bodyR = r * this.width, bodyH = r * FUNNEL_H * this.height;
    const age = Math.max(0, t - (this.pickupAt ?? -10));
    this.pickup = this.view.reduced ? 0 : Math.max(0, 1 - age / 0.48);
    if(this.curls){
      const on=this.pickup>.015;
      this.curls.group.visible=on;
      if(on){
        const k=1-this.pickup;
        this.curls.group.rotation.y=t*4.6;
        this.curls.group.scale.set(bodyR*(.91+k*.27),bodyH,bodyR*(.91+k*.27));
        this.curls.u.light.value=Math.sin(Math.PI*Math.min(1,k*1.72))*this.pickup*.68;
        if(this.pickupAt!==this.curlLast){this.curlLast=this.pickupAt;this.curlsSeen++;}
      }
    }
    if (this.face) {
      const camera = this.view.camera.position;
      const dx = camera.x - x, dz = camera.z - z, d = Math.hypot(dx, dz) || 1;
      this.face.position.set(bodyR * (0.98 * dx / d + this.lean.x * 0.36),
        bodyH * 0.725, bodyR * (0.98 * dz / d + this.lean.y * 0.36));
      const blink = (t + 1.4) % 4.7;
      this.face.quaternion.copy(this.view.camera.quaternion);
      this.face.scale.set(bodyR*(1.82+this.pickup*.13),bodyR*1.30,bodyR);
      const face=this.face.userData, reduced=this.view.reduced;
      face.eyes.scale.y=!reduced&&blink<.14?.23+.77*Math.abs(blink/.07-1):1;
      const cam=this.view.camera.matrixWorld.elements;
      let look=(vx*cam[0]+vz*cam[2])*.007;
      let lift=0;
      if(this.lastLift && this.pickup>.01) {
        const lx=this.lastLift.x-x,lz=this.lastLift.z-z;
        look=lerp(look,clamp((lx*cam[0]+lz*cam[2])/Math.max(1.0,bodyR)*.04,-.045,.04),
          this.pickup*.82);
        lift=this.pickup*.018;
      }
      this.lookX=lerp(this.lookX||0,reduced?0:clamp(look,-.043,.036),Math.min(1,dt*11));
      for(const {gaze,x} of face.lookers) {
        gaze.position.x=x+this.lookX;
        gaze.position.y=reduced?0:lift;
      }
      face.brows.forEach((b,i)=>{b.position.y=reduced?0:this.pickup*(.032+i*.010)+this.lookX*(i===0?-.24:.24);});
      face.smile.scale.y=1+.22*this.pickup;
      face.smile.position.y=.044*this.pickup;
      face.tongue.position.y=-.338-.027*this.pickup;
      face.tongue.scale.y=.040+.013*this.pickup;
      for(const m of face.palette)m.opacity=this.life;
      if(this.leaves){
        const dL=this.leafDummy;
        const tt=this.view.reduced?0:t;
        const count=this.view.quality===0?8:15;
        for(let i=0;i<count;i++){
          const a=i*2.39+tt*(1.9+(i%3)*.10);
          const h=((i*.337+tt*.115)%1)*.86+.11;
          const radius=bodyR*(.58+profile(h)*.96+.16*Math.sin(i+tt*.62));
          const size=Math.max(.18,Math.min(.74, bodyR*.31))*(.62+(i%5)*.11)*(1+.24*this.pickup)*this.life;
          dL.position.set(Math.cos(a)*radius+this.lean.x*bodyR*h*h,bodyH*h,Math.sin(a)*radius+this.lean.y*bodyR*h*h);
          dL.rotation.set(tt*1.6+i*.7,a*.85,tt*2.1-i*.4);dL.scale.setScalar(size);
          dL.updateMatrix();this.leaves.setMatrixAt(i,dL.matrix);
        }
        this.leaves.count=count;
        this.leaves.instanceMatrix.needsUpdate=true;
      }
    }
    this.group.position.set(x, 0, z);
    this.body.scale.set(bodyR, bodyH, bodyR);
    // верх отстаёт при движении
    this.lean.x += (-vx * 0.035 - this.lean.x) * Math.min(1, dt * 4);
    this.lean.y += (-vz * 0.035 - this.lean.y) * Math.min(1, dt * 4);
    for (const u of this.uniforms) {
      u.time.value = t;
      u.bend.value.copy(this.lean);
      u.alpha.value = Math.min(1, this.life * 1.4);
      u.glow.value = this.glow;
      u.pickup.value = this.pickup;
      u.motion.value = this.view.reduced ? 0 : 1;
    }
    const ringR = Math.max(catchR, this.vr) * 1.25 * this.life;
    this.ring.scale.set(ringR, ringR, 1);
    this.ringU.time.value = this.view.reduced ? 0 : t;
    this.ringU.gust.value = this.view.reduced ? 0 : Math.min(.95,Math.hypot(vx,vz)*.11);
    this.ringU.heading.value = Math.atan2(-vz,vx);
    this.ringU.pickup.value = this.pickup;
    this.ringU.alpha.value = this.life;
    if (this.sprite) {
      this.sprite.visible = !this.view.hideLabels;
      this.sprite.position.set(this.lean.x * bodyR, bodyH * (this.face ? 1.09 : 1) + 0.6, this.lean.y * bodyR);
      this.sprite.scale.set(labelScale * 4, labelScale, 1);
      this.sprite.material.opacity = this.life;
    }
  }
}

// ---------- Сцена ----------
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.04;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    // качество: по умолчанию высокое; заметно слабое устройство — среднее; дальше решает частота кадров
    this.pref = -1; // -1 — авто
    const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency || 8;
    this.autoStart = (mem && mem < 4) || (coarse && cores < 4) ? 1 : 2;
    this.quality = this.autoStart;
    this.perf = { sum: 0, n: 0, slow: 0, wait: 0, drops: 0 };
    this.post = null;
    this.scene = new T.Scene();
    const pm = new T.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pm.dispose();
    this.camera = new T.PerspectiveCamera(42, 1, 0.5, 1600);
    this.camera.position.set(0, 30, 30);
    this.scene.add(this.camera);
    this.time = 0;
    this.shake = 0;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // свет
    this.hemi = new T.HemisphereLight("#dff1ff", "#6a8a4a", 1.5);
    this.sun = new T.DirectionalLight("#fff3dc", 2.6);
    this.sun.position.set(-30, 60, 25);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.near = 1;
    sc.far = 260;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    // небо
    this.skyU = { top: { value: new T.Color() }, low: { value: new T.Color() } };
    const sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), skyMaterial(this.skyU));
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.sky = sky;
    this.scene.add(sky);
    this.scene.fog = new T.Fog("#cfeaff", 80, 260);

    this.fx = new Particles(this.scene, 2600);
    this.storm = new StormWall(this.scene);
    this.orbs = new PowerOrbs(this.scene);
    this.waves = new Waves(this.scene, 12);
    this.halos = new Halos(this.scene);
    this.haloList = [];
    this.flashEl = document.getElementById("flash");
    this.bossF = null;
    this.world = new T.Group(); // всё, что относится к карте
    this.scene.add(this.world);
    this.objMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });
    this.debrisMesh = null;
    this.funnels = [];
    this.round = null;
    this.mode = "menu";
    this.look = new T.Vector3();
    this.camDist = 30;
    this.podium = null;
    this.thumbCache = new Map();
    this.waterU = { time: { value: 0 } };
    this.size = { w: 1, h: 1 };
    this.applyQuality();
  }

  // выбор игрока: -1 авто, 0..2 — вручную
  setPref(pref) {
    this.pref = pref;
    this.quality = pref >= 0 ? pref : this.autoStart;
    this.perf.sum = this.perf.n = 0;
    this.perf.wait = 1.5;
    this.applyQuality();
  }
  applyQuality() {
    const q = this.quality;
    const ratio = Math.min(devicePixelRatio || 1, q >= 2 ? 2 : q === 1 ? 1.5 : 1);
    this.renderer.setPixelRatio(ratio);
    // частиц меньше на слабых уровнях
    this.fx.density = q >= 2 ? 1 : q === 1 ? 0.7 : 0.4;
    // свечение и сглаживание — только на высоком (без MSAA)
    if (q >= 2 && !this.post) this.post = new Post(this.renderer, this.scene, this.camera);
    if (q < 2 && this.post) {
      this.post.dispose();
      this.post = null;
    }
    if (this.clouds) this.clouds.visible = q >= 1;
    const shadows = q >= 1;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.scene.traverse((o) => {
        if (o.material) o.material.needsUpdate = true;
      });
    }
    this.sun.castShadow = shadows;
    const size = q >= 2 ? 2048 : 1024;
    this.renderer.shadowMap.type = q >= 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h, this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const px = this.renderer.getDrawingBufferSize(new T.Vector2()).y;
    this.fx.setScale(px / (2 * Math.tan((this.camera.fov * Math.PI) / 360)));
  }

  // ---------- Карта ----------
  setRound(round, looks) {
    this.round = round;
    const map = round.map;
    const theme = (this.theme = THEMES[map.id]);
    this.clearWorld();
    this.scene.fog.color.set(theme.fog);
    this.skyU.top.value.set(theme.skyTop);
    this.skyU.low.value.set(theme.skyLow);
    this.hemi.color.set(theme.hemiSky);
    this.hemi.groundColor.set(theme.hemiGround);
    this.sun.color.set(theme.sun);
    this.sun.intensity = theme.sunPower;
    this.buildGround(round, theme);
    this.buildObjects(round);
    this.buildFunnels(round, looks);
    this.fx.clear();
    this.waves.clear();
    this.orbs.clear();
    for (const p of round.powers) this.orbs.add(p.id, p.kind, p.x, p.z);
    this.skyU.sunCol.value.set(theme.sun);
    this.skyU.cloud.value = 1;
    // тени облаков бегут по земле
    this.clouds = cloudShadows(round.half);
    this.clouds.visible = this.quality >= 1;
    this.world.add(this.clouds);
    this.goldOn = false;
    if (this.bossF) this.bossF.group.visible = false;
    this.bossT = 0;
    // Let the actual render prepare its shaders for the active framebuffer.
  }
  clearWorld() {
    for (const child of [...this.world.children]) {
      child.removeFromParent();
      child.traverse?.((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.material && o.material !== this.objMat) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
        if (o.geometry && o.userData.own) o.geometry.dispose();
      });
    }
    for (const f of this.funnels) f.dispose();
    this.funnels = [];
    this.kindMeshes = [];
  }

  buildGround(round, theme) {
    const H = round.half;
    const S = this.quality >= 1 ? 2048 : 1024;
    const k = S / (2 * H);
    const X = (x) => (x + H) * k, Z = (z) => (z + H) * k;
    let seed = 7;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const tex = canvasTexture(S, S, (g) => {
      g.fillStyle = theme.grass;
      g.fillRect(0, 0, S, S);
      // травинки и пятна
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = rnd() < 0.5 ? theme.grass2 : "rgba(255,255,255,0.10)";
        const s = 1 + rnd() * 3.5;
        g.fillRect(rnd() * S, rnd() * S, s, s);
      }
      const rect = (p, fill) => {
        g.fillStyle = fill;
        g.fillRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * k, (p.z1 - p.z0) * k);
      };
      const rounded = (p, fill, rad = 1.2) => {
        g.fillStyle = fill;
        g.beginPath();
        g.roundRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * k, (p.z1 - p.z0) * k, rad * k);
        g.fill();
      };
      const circle = (p, fill) => {
        g.fillStyle = fill;
        g.beginPath();
        g.arc(X((p.x0 + p.x1) / 2), Z((p.z0 + p.z1) / 2), ((p.x1 - p.x0) / 2) * k, 0, TAU);
        g.fill();
      };
      const patches = [...round.patches.filter((p) => p.under), ...round.patches.filter((p) => !p.under)];
      // дороги
      const id = round.map.id;
      const ring = round.roads.find((r) => r.ring);
      const roadFill = id === "farm" ? theme.road : theme.road;
      g.fillStyle = roadFill;
      g.fillRect(0, 0, S, ring.width * k);
      g.fillRect(0, S - ring.width * k, S, ring.width * k);
      g.fillRect(0, 0, ring.width * k, S);
      g.fillRect(S - ring.width * k, 0, ring.width * k, S);
      for (const r of round.roads) if (!r.ring) rect(r, roadFill);
      if (id === "farm") {
        // колеи на просёлке
        g.strokeStyle = "rgba(120,80,40,.25)";
        g.lineWidth = 0.35 * k;
        for (const r of round.roads) {
          if (r.ring) continue;
          const vertical = r.x1 - r.x0 < r.z1 - r.z0;
          for (const o of [-1.2, 1.2]) {
            g.beginPath();
            if (vertical) (g.moveTo(X(r.cx + o), Z(r.z0)), g.lineTo(X(r.cx + o), Z(r.z1)));
            else (g.moveTo(X(r.x0), Z(r.cz + o)), g.lineTo(X(r.x1), Z(r.cz + o)));
            g.stroke();
          }
        }
        for (let i = 0; i < 1600; i++) {
          g.fillStyle = "rgba(150,110,60,.3)";
          const r = round.roads[Math.floor(rnd() * round.roads.length)];
          if (r.ring) continue;
          g.fillRect(X(r.x0 + rnd() * (r.x1 - r.x0)), Z(r.z0 + rnd() * (r.z1 - r.z0)), 2, 2);
        }
      } else if (id === "town" || id === "port") {
        // разметка
        g.strokeStyle = id === "town" ? "rgba(255,255,255,.85)" : "rgba(255,206,60,.9)";
        g.lineWidth = 0.22 * k;
        g.setLineDash([2.2 * k, 2.2 * k]);
        for (const r of round.roads) {
          if (r.ring) continue;
          const vertical = r.x1 - r.x0 < r.z1 - r.z0;
          g.beginPath();
          if (vertical) (g.moveTo(X(r.cx), Z(r.z0)), g.lineTo(X(r.cx), Z(r.z1)));
          else (g.moveTo(X(r.x0), Z(r.cz)), g.lineTo(X(r.x1), Z(r.cz)));
          g.stroke();
        }
        g.setLineDash([]);
      }
      // кварталы: края тротуаров
      for (const b of round.blocks) {
        if (id === "town") rounded(b, theme.roadEdge, 1.5);
        if (id === "port" && b.type !== "sea" && b.type !== "basin") rounded(b, "#cfc9bd", 0.6);
        if (id === "park") rounded(b, theme.grass, 3);
      }
      for (const p of patches) {
        switch (p.type) {
          case "pen":
            rounded(p, "#9fcf62");
            for (let i = 0; i < 60; i++) {
              g.fillStyle = "rgba(160,120,60,.28)";
              g.beginPath();
              g.arc(X(p.x0 + rnd() * (p.x1 - p.x0)), Z(p.z0 + rnd() * (p.z1 - p.z0)), (0.3 + rnd() * 0.7) * k, 0, TAU);
              g.fill();
            }
            break;
          case "yard":
            rounded(p, id === "port" ? "#c9c3b6" : "#93cf68", 2);
            break;
          case "field":
            rounded(p, "#e9cd62", 1);
            g.strokeStyle = "rgba(190,150,50,.55)";
            g.lineWidth = 0.4 * k;
            for (let v = 1; v < 20; v++) {
              g.beginPath();
              if (p.across) {
                const x = p.x0 + ((p.x1 - p.x0) * v) / 20;
                g.moveTo(X(x), Z(p.z0 + 0.5));
                g.lineTo(X(x), Z(p.z1 - 0.5));
              } else {
                const z = p.z0 + ((p.z1 - p.z0) * v) / 20;
                g.moveTo(X(p.x0 + 0.5), Z(z));
                g.lineTo(X(p.x1 - 0.5), Z(z));
              }
              g.stroke();
            }
            break;
          case "garden":
            rounded(p, "#9a6a42", 1);
            g.fillStyle = "rgba(70,140,50,.55)";
            for (let v = 0; v < 10; v++) {
              const z = p.z0 + 1 + ((p.z1 - p.z0 - 2) * v) / 9;
              g.fillRect(X(p.x0 + 0.8), Z(z) - 0.25 * k, (p.x1 - p.x0 - 1.6) * k, 0.5 * k);
            }
            break;
          case "lawn":
            rounded(p, "#8fd46c", 2.5);
            break;
          case "park":
            rounded(p, "#7cc85e", 2.5);
            g.fillStyle = "#e6d8b8";
            g.fillRect(X(p.x0), Z((p.z0 + p.z1) / 2) - 0.9 * k, (p.x1 - p.x0) * k, 1.8 * k);
            break;
          case "plaza": {
            rounded(p, id === "park" ? "#ffe9c9" : id === "port" ? "#d4cec2" : "#e9e1d2", 1.5);
            g.strokeStyle = id === "park" ? "rgba(240,180,140,.5)" : "rgba(160,150,135,.4)";
            g.lineWidth = 1;
            for (let x = p.x0 + 2; x < p.x1; x += 2) (g.beginPath(), g.moveTo(X(x), Z(p.z0)), g.lineTo(X(x), Z(p.z1)), g.stroke());
            for (let z = p.z0 + 2; z < p.z1; z += 2) (g.beginPath(), g.moveTo(X(p.x0), Z(z)), g.lineTo(X(p.x1), Z(z)), g.stroke());
            break;
          }
          case "lot":
            rounded(p, "#6a6f7a", 1);
            g.strokeStyle = "rgba(255,255,255,.8)";
            g.lineWidth = 0.15 * k;
            for (let x = p.x0 + 2.4; x < p.x1 - 1; x += 2.6) (g.beginPath(), g.moveTo(X(x), Z(p.z0 + 0.5)), g.lineTo(X(x), Z(p.z0 + 4)), g.stroke());
            break;
          case "square":
            circle(p, "#e9dcc4");
            g.strokeStyle = "rgba(170,140,110,.5)";
            g.lineWidth = 0.3 * k;
            for (let rr = 2; rr < (p.x1 - p.x0) / 2; rr += 2.2) {
              g.beginPath();
              g.arc(X((p.x0 + p.x1) / 2), Z((p.z0 + p.z1) / 2), rr * k, 0, TAU);
              g.stroke();
            }
            break;
          case "water":
          case "pond": {
            const fill = "#3a9ed8";
            if (p.round) {
              circle({ x0: p.x0 - 0.8, z0: p.z0 - 0.8, x1: p.x1 + 0.8, z1: p.z1 + 0.8 }, "#f0dca8");
              circle(p, fill);
            } else rect(p, fill);
            break;
          }
          case "arena":
            rounded(p, "#ffc8e0", 2);
            rounded({ x0: p.x0 + 0.5, z0: p.z0 + 0.5, x1: p.x1 - 0.5, z1: p.z1 - 0.5 }, "#c8b8ff", 1.6);
            break;
          case "round": {
            circle(p, "#ffe2f0");
            const cx = X((p.x0 + p.x1) / 2), cz = Z((p.z0 + p.z1) / 2), rr = ((p.x1 - p.x0) / 2) * k;
            for (let i = 0; i < 16; i++) {
              g.fillStyle = i % 2 ? "rgba(255,200,120,.45)" : "rgba(180,160,255,.35)";
              g.beginPath();
              g.moveTo(cx, cz);
              g.arc(cx, cz, rr, (i / 16) * TAU, ((i + 1) / 16) * TAU);
              g.fill();
            }
            break;
          }
          case "rock":
            circle(p, "#9a9a96");
            break;
        }
      }
      // волны на воде
      g.strokeStyle = "rgba(255,255,255,.25)";
      g.lineWidth = 0.25 * k;
      for (const w of round.waterAreas) {
        for (let i = 0; i < 40; i++) {
          const x = clamp(w.x0 + rnd() * (w.x1 - w.x0), -H, H), z = clamp(w.z0 + rnd() * (w.z1 - w.z0), -H, H);
          if (w.round && Math.hypot(x - (w.x0 + w.x1) / 2, z - (w.z0 + w.z1) / 2) > (w.x1 - w.x0) / 2 - 1) continue;
          g.beginPath();
          g.arc(X(x), Z(z), 1.2 * k, Math.PI * 1.15, Math.PI * 1.85);
          g.stroke();
        }
      }
      // край арены чуть темнее
      const edge = g.createLinearGradient(0, 0, 0, 3 * k);
      edge.addColorStop(0, "rgba(0,0,0,.18)");
      edge.addColorStop(1, "rgba(0,0,0,0)");
      for (let s = 0; s < 4; s++) {
        g.save();
        g.translate(S / 2, S / 2);
        g.rotate((s * Math.PI) / 2);
        g.translate(-S / 2, -S / 2);
        g.fillStyle = edge;
        g.fillRect(0, 0, S, 3 * k);
        g.restore();
      }
    });
    tex.anisotropy = 4;
    const ground = new T.Mesh(new T.PlaneGeometry(2 * H, 2 * H), new T.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }));
    ground.userData.own = true;
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.world.add(ground);

    // за краем арены
    const outside = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshStandardMaterial({ color: theme.outside, roughness: 1 }));
    outside.userData.own = true;
    outside.rotation.x = -Math.PI / 2;
    outside.position.y = theme.sea ? -0.25 : -0.03;
    outside.receiveShadow = true;
    this.world.add(outside);
    if (theme.sea) {
      const shimmer = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShaderMaterial({ uniforms: this.waterU, vertexShader: PLAIN_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false }));
      shimmer.userData.own = true;
      shimmer.rotation.x = -Math.PI / 2;
      shimmer.position.y = -0.2;
      this.world.add(shimmer);
      // причал: бетонная кромка арены над водой
      const quay = new T.Mesh(new T.BoxGeometry(2 * H + 0.6, 1.2, 2 * H + 0.6), new T.MeshStandardMaterial({ color: "#a8a39a", roughness: 0.9 }));
      quay.userData.own = true;
      quay.position.y = -0.61;
      this.world.add(quay);
    }
    // блики на воде внутри арены
    for (const w of round.waterAreas) {
      const big = w.x1 - w.x0 > 400;
      if (big) continue;
      const geo = w.round ? new T.CircleGeometry((w.x1 - w.x0) / 2, 40) : new T.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0);
      const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: this.waterU, vertexShader: PLAIN_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false }));
      m.userData.own = true;
      m.rotation.x = -Math.PI / 2;
      m.position.set((w.x0 + w.x1) / 2, 0.03, (w.z0 + w.z1) / 2);
      this.world.add(m);
    }
    if (theme.sea) {
      // море внутри арены (верхняя полоса) — тоже блестит
      const sea = round.waterAreas.find((w) => w.x1 - w.x0 > 400);
      if (sea) {
        const m = new T.Mesh(new T.PlaneGeometry(2 * H, sea.z1 + H), new T.ShaderMaterial({ uniforms: this.waterU, vertexShader: PLAIN_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false }));
        m.userData.own = true;
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0.03, (sea.z1 - H) / 2);
        this.world.add(m);
      }
    }

    // ограда арены
    const border = new Shape();
    const bp = [];
    const step = theme.border === "bollard" ? 4 : 2;
    for (let s = -H; s < H; s += step) {
      if (!theme.sea) bp.push([s + step / 2, -H, 0]);
      bp.push([s + step / 2, H, 0], [-H, s + step / 2, Math.PI / 2], [H, s + step / 2, Math.PI / 2]);
    }
    if (theme.border === "fence") {
      border.add("box", "#8a5a33", [0, 0.5, 0], [0.16, 1.0, 0.16]);
      border.add("box", "#c98a4b", [0, 0.4, 0], [2.02, 0.12, 0.08]);
      border.add("box", "#c98a4b", [0, 0.78, 0], [2.02, 0.12, 0.08]);
    } else if (theme.border === "hedge") {
      border.add("rbox", "#4f9f45", [0, 0.55, 0], [2.06, 1.1, 1.0]);
      border.add("lump", "#62b856", [0.4, 1.0, 0], 0.5);
    } else if (theme.border === "bollard") {
      border.add("cyl", "#3a3f4a", [0, 0.35, 0], [0.22, 0.7, 0.22]);
      border.add("ball", "#3a3f4a", [0, 0.72, 0], 0.24);
      border.add("box", "#f0c23a", [0, 0.06, 0], [4, 0.12, 0.5]);
    } else {
      for (const [x, c] of [[-0.6, "#ff9fc8"], [0, "#9fd8ff"], [0.6, "#fff07a"]]) {
        border.add("box", c, [x, 0.5, 0], [0.32, 1.0, 0.1]);
        border.add("pyr", c, [x, 1.1, 0], [0.23, 0.25, 0.08], [0, Math.PI / 4, 0]);
      }
      border.add("box", "#ffffff", [0, 0.6, -0.08], [2.02, 0.1, 0.06]);
    }
    this.world.add(this.instancedDecor(border.build(), bp.map(([x, z, r]) => [x, z, r, 1])));

    // деревья и холмы за краем
    const places = [];
    for (let i = 0; i < 260; i++) {
      const side = Math.floor(rnd() * 4), along = (rnd() * 2 - 1) * (H + 40), out = H + 4 + Math.pow(rnd(), 1.6) * 60;
      const [x, z] = side === 0 ? [along, -out] : side === 1 ? [along, out] : side === 2 ? [-out, along] : [out, along];
      places.push([x, z, rnd() * TAU, 0.8 + rnd() * 0.9]);
    }
    if (!theme.sea) {
      const kinds = theme.decor;
      kinds.forEach((kind, n) => {
        this.world.add(this.instancedDecor(decorTree(kind), places.filter((_, i) => i % kinds.length === n)));
      });
      const hill = new Shape();
      hill.add("ball", theme.hills, [0, 0, 0], [1, 0.35, 1]);
      const hills = [];
      for (let i = 0; i < 30; i++) {
        const a = rnd() * TAU, d = H * 1.6 + rnd() * 120;
        hills.push([Math.cos(a) * d, Math.sin(a) * d, 0, 14 + rnd() * 22]);
      }
      this.world.add(this.instancedDecor(hill.build(false), hills, false));
    } else {
      // острова с пальмами в море
      const isle = new Shape();
      isle.add("ball", "#f0dca8", [0, 0, 0], [1, 0.25, 1]);
      isle.add("ball", "#7ab05a", [0, 0.15, 0], [0.7, 0.25, 0.7]);
      const isles = [];
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU, d = H * 1.5 + rnd() * 140;
        isles.push([Math.cos(a) * d, Math.sin(a) * d, 0, 10 + rnd() * 14]);
      }
      this.world.add(this.instancedDecor(isle.build(false), isles, false));
      this.world.add(this.instancedDecor(decorTree("palm"), isles.flatMap(([x, z, , s]) => [[x, z + 1, 0, 1.4], [x + s * 0.3, z - s * 0.2, 1, 1.2], [x - s * 0.25, z + s * 0.25, 2, 1.1]])));
    }
  }
  instancedDecor(geo, list, shadow = true) {
    const m = new T.InstancedMesh(geo, this.objMat, list.length);
    m.userData.own = true;
    const d = new T.Object3D();
    list.forEach(([x, z, r, s], i) => {
      d.position.set(x, 0, z);
      d.rotation.set(0, r, 0);
      d.scale.setScalar(s);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.castShadow = shadow;
    m.receiveShadow = false;
    m.frustumCulled = false;
    return m;
  }

  // ---------- Предметы пачками ----------
  buildObjects(round) {
    const kinds = round.kinds;
    const counts = kinds.map(() => 0);
    this.slot = round.objs.map((o) => counts[o.k]++);
    this.kindMeshes = kinds.map((kind, k) => {
      if (!counts[k]) return null;
      const model = modelOf(kind.id);
      const make = (geo) => {
        const m = new T.InstancedMesh(geo, this.objMat, counts[k]);
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        this.world.add(m);
        return m;
      };
      const km = { kind, base: make(model.base), paint: model.paint ? make(model.paint) : null, spin: model.spin ? make(model.spin.geo) : null, spinInfo: model.spin, dirty: true };
      const white = new T.Color(1, 1, 1);
      for (let n = 0; n < counts[k]; n++) {
        km.base.setColorAt(n, white);
        if (km.spin) km.spin.setColorAt(n, white);
      }
      if (km.paint) {
        const palette = PAINTS[kind.id] || ["#ffffff"];
        const c = new T.Color();
        round.objs.forEach((o) => {
          if (o.k === k) km.paint.setColorAt(this.slot[o.i], c.set(palette[o.tint % palette.length]));
        });
        km.paint.instanceColor.needsUpdate = true;
      }
      return km;
    });
    // состояние каждого предмета на экране
    this.vis = round.objs.map((o) => ({ mode: 0, t0: 0, x0: 0, z0: 0, a0: 0, r0: 0, by: 0, wob: 0, spinDir: 1, tx: 0, tz: 0 }));
    this.moving = round.objs.filter((o) => {
      const kind = kinds[o.k];
      return kind.walk || kind.bob || kind.spin;
    });
    this.flying = [];
    this.wobbling = new Set();
    for (const o of round.objs) this.placeRest(o);
    // обломки, кружащие в вихрях
    if (!this.debrisMesh) {
      this.debrisMesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), 6 * 14);
      this.debrisMesh.frustumCulled = false;
      this.debrisMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.scene.add(this.debrisMesh);
      this.debris = Array.from({ length: 6 * 14 }, (_, i) => ({ a: Math.random() * TAU, h: Math.random(), s: 0.05 + Math.random() * 0.07, sp: 0.8 + Math.random() * 0.8, r: 0.9 + Math.random() * 0.3, rot: Math.random() * TAU }));
    }
    const c = new T.Color();
    const tones = [this.theme.dust, this.theme.grass2, "#8a6a4a", "#ffffff"];
    for (let i = 0; i < this.debris.length; i++) this.debrisMesh.setColorAt(i, c.set(tones[i % tones.length]));
    this.debrisMesh.instanceColor.needsUpdate = true;
  }

  setMatrix(o, x, y, z, ry, s, rx = 0, rz = 0) {
    const km = this.kindMeshes[o.k];
    if (!km) return;
    const d = this.dummy || (this.dummy = Object.assign(new T.Object3D(), {}));
    d.rotation.order = "YXZ";
    d.position.set(x, y, z);
    d.rotation.set(rx, ry, rz);
    d.scale.setScalar(Math.max(0, s));
    d.updateMatrix();
    const slot = this.slot[o.i];
    km.base.setMatrixAt(slot, d.matrix);
    if (km.paint) km.paint.setMatrixAt(slot, d.matrix);
    if (km.spin) {
      const sp = km.spinInfo;
      const m = this.spinM || (this.spinM = new T.Matrix4());
      const r = this.spinR || (this.spinR = new T.Matrix4());
      const a = this.time * sp.speed + slot * 1.7;
      if (sp.axis === "x") r.makeRotationX(a);
      else if (sp.axis === "y") r.makeRotationY(a);
      else r.makeRotationZ(a);
      m.makeTranslation(sp.pivot[0], sp.pivot[1], sp.pivot[2]).multiply(r);
      m.premultiply(d.matrix);
      km.spin.setMatrixAt(slot, m);
    }
    km.dirty = true;
  }
  placeRest(o) {
    if (o.taken) return this.setMatrix(o, 0, -50, 0, 0, 0);
    this.setMatrix(o, o.x, 0, o.z, o.rot, o.scale);
  }

  // «Золотой час»: предметы светятся золотом
  setGold(list) {
    const round = this.round;
    const gold = new T.Color(1.7, 1.3, 0.42), white = new T.Color(1, 1, 1), c = new T.Color();
    const on = new Set(list || []);
    this.goldOn = !!list;
    this.goldList = list ? [...on] : [];
    for (const o of round.objs) {
      const km = this.kindMeshes[o.k];
      if (!km) continue;
      const slot = this.slot[o.i];
      const g = on.has(o.i);
      km.base.setColorAt(slot, g ? gold : white);
      if (km.spin) km.spin.setColorAt(slot, g ? gold : white);
      if (km.paint) {
        const palette = PAINTS[km.kind.id] || ["#ffffff"];
        c.set(palette[o.tint % palette.length]);
        km.paint.setColorAt(slot, g ? c.lerp(gold, 0.75) : c);
      }
    }
    for (const km of this.kindMeshes) {
      if (!km) continue;
      km.base.instanceColor.needsUpdate = true;
      if (km.spin) km.spin.instanceColor.needsUpdate = true;
      if (km.paint) km.paint.instanceColor.needsUpdate = true;
    }
  }
  // бонусы
  onPowerNew(e) {
    this.orbs.add(e.id, e.kind, e.x, e.z);
    this.waves.add(e.x, e.z, 0.5, 3, POWER_COL[e.kind], 0.6);
  }
  onPowerGone(e) {
    const g = this.orbs.list.get(e.id);
    if (g) this.fx.sparkle(g.position.x, 1.6, g.position.z, "#ffffff", 6, 0.7);
    this.orbs.remove(e.id);
  }
  onPower(e) {
    this.orbs.remove(e.id);
    const T0 = this.round.tornados[e.by];
    const col = POWER_COL[e.kind];
    const big = e.kind === "giant";
    this.waves.add(e.x, e.z, 1, big ? T0.R * 6 + 6 : 6, col, big ? 0.9 : 0.6, big ? T0.R * 4 + 6 : 5, 1.6);
    this.fx.sparkle(e.x, 1.6, e.z, col, 14, 1);
    if (e.by === 0) {
      if (big) this.shake = Math.max(this.shake, 0.55);
      this.flash(col, big ? 0.55 : 0.3);
    }
  }
  // вспышка на весь экран (CSS)
  flash(color = "#ffffff", power = 0.4) {
    const el = this.flashEl;
    if (!el || this.reduced) return;
    el.style.background = `radial-gradient(ellipse at 50% 55%, ${color}00 25%, ${color} 120%)`;
    el.style.setProperty("--a", power);
    el.classList.remove("on");
    void el.offsetWidth;
    el.classList.add("on");
  }
  // Ураган-великан
  onBoss(e) {
    if (e.on) {
      if (!this.bossF) {
        this.bossF = new Funnel(this, BOSS_LOOK, 9.1);
        this.bossF.label("Ураган-великан", "#8a94c0", false);
        this.bossF.ringU.line.value = 1;
        this.bossF.ringU.col.value.set("#7a84b8");
        this.bossFace = bossFace();
        this.bossF.group.add(this.bossFace);
        this.scene.add(this.bossF.group);
      }
      const f = this.bossF;
      f.group.visible = true;
      f.life = 0.02;
      f.dead = false;
      f.vr = e.R;
      this.bossT = 0;
      this.waves.add(e.x, e.z, 2, e.R * 6, "#c8d0ff", 1.1, e.R * 5, e.R * 2);
    } else if (this.bossF) {
      this.bossF.dead = true;
      this.fx.sparkle(e.x, 3, e.z, "#dfe6ff", 16, 1.4);
    }
  }
  onBossDown(e) {
    if (this.bossF) {
      this.bossF.dead = true;
      this.bossF.to = e.by;
    }
    const A = this.round.tornados[e.by];
    this.fx.burst(e.x, e.z, A.R * 1.4, "#c8d0ff");
    this.fx.confetti(e.x, A.R * 2.5, e.z, A.R * 2, 50);
    this.waves.add(e.x, e.z, A.R, A.R * 7, "#ffffff", 1.1, A.R * 6, A.R * 2);
    if (e.by === 0) (this.shake = Math.max(this.shake, 0.9)), this.flash("#ffffff", 0.6);
  }

  // события правил
  onLift(o) {
    const v = this.vis[o.i];
    const T0 = this.round.tornados[o.by];
    v.mode = 1;
    v.t0 = this.time;
    v.x0 = o.x;
    v.z0 = o.z;
    v.by = o.by;
    v.a0 = Math.atan2(o.z - T0.z, o.x - T0.x);
    v.r0 = Math.hypot(o.z - T0.z, o.x - T0.x);
    v.tx = (Math.random() - 0.5) * 9;
    v.tz = (Math.random() - 0.5) * 9;
    this.wobbling.delete(o);
    this.flying.push(o);
    if (T0.player && !this.reduced) {
      const f = this.funnels[o.by];
      if (f) {
        f.pickupAt = this.time;
        f.lastLift={x:o.x,z:o.z};
      }
      // Короткое кольцо начинается у предмета, а не у условно увеличенной воронки.
      this.waves.add(o.x, o.z, 0.22, Math.min(3.2, 1.5 + o.size * 0.42), f?.look.c || "#f6d5ff", 0.42);
    }
  }
  onBack(o) {
    const v = this.vis[o.i];
    v.mode = 3;
    v.t0 = this.time;
    this.fx.sparkle(o.x, 0.6, o.z, "#ffffff", 5, 0.6);
  }
  onEat(e) {
    const f = this.funnels[e.victim];
    if (f) {
      f.dead = true;
      f.deathT = this.time;
      f.to = e.by;
    }
    // втянул Ураган-великан (by = -2) или соперник
    const A = e.by === -2 ? this.round.boss : this.round.tornados[e.by];
    const col = this.funnels[e.victim]?.look.a || "#ffffff";
    this.fx.burst(e.x, e.z, A.R, col);
    // ударная волна и вспышка
    this.waves.add(e.x, e.z, A.R * 0.8, A.R * 4.5 + 4, "#ffffff", 0.8, A.R * 3 + 3, A.R * 1.5);
    this.waves.add(e.x, e.z, A.R * 0.5, A.R * 3 + 2, col, 1.0);
    if (e.victim === 0 || e.by === 0) {
      this.shake = Math.max(this.shake, 0.75);
      this.flash(e.by === 0 ? "#fff6c8" : "#ff8a7a", 0.4);
    }
  }
  onRespawn(T0) {
    const f = this.funnels[T0.i];
    if (!f) return;
    f.dead = false;
    f.life = 0.05;
    f.vr = T0.R;
    this.fx.sparkle(T0.x, 1, T0.z, "#ffffff", 10, 1);
  }

  updateObjects(dt) {
    const round = this.round, t = this.time;
    // полёт в вихре: по спирали вверх, кувыркаясь и уменьшаясь
    for (let n = this.flying.length - 1; n >= 0; n--) {
      const o = this.flying[n], v = this.vis[o.i], kind = round.kinds[o.k];
      const f = this.funnels[v.by], Tz = round.tornados[v.by];
      const dur = 1.05 + Math.min(0.55, kind.size * 0.12);
      const u = (t - v.t0) / dur;
      if (u >= 1 || !f || f.dead) {
        v.mode = 2;
        this.flying.splice(n, 1);
        this.setMatrix(o, 0, -50, 0, 0, 0);
        if (f && !f.dead) {
          const top = f.vr * FUNNEL_H * f.height * 0.85;
          this.fx.puff(Tz.x + f.lean.x * f.vr * 0.7, top, Tz.z + f.lean.y * f.vr * 0.7, kind.puff || "star", kind.size);
        }
        continue;
      }
      const vr = f.vr * f.width, H = f.vr * FUNNEL_H * f.height;
      const e = smooth(0, 1, u);
      const ang = v.a0 + (u * 3 + u * u * 7);
      const rise = Math.pow(u, 1.35);
      // по спирали снаружи воронки: так поднятое видно, а не прячется внутри
      const rr = lerp(v.r0, vr * Math.max(0.62 + 0.55 * rise, profile(rise * 0.85) * 1.12) + o.size * 0.45, smooth(0, 0.35, u));
      const y = rise * H * 0.85;
      const s = o.scale * (1 - 0.7 * Math.pow(u, 2));
      const lx = f.lean.x * vr * rise * rise, lz = f.lean.y * vr * rise * rise;
      const px = Tz.x + Math.cos(ang) * rr + lx, pz = Tz.z + Math.sin(ang) * rr + lz;
      this.setMatrix(o, px, y, pz, o.rot + u * 6, s, v.tx * e, v.tz * e);
      if (this.fx.density > 0 && (v.by === 0 || kind.size > 2) && Math.random() < dt * this.fx.density * 11) {
        this.fx.sparkle(px, y + kind.size * 0.25, pz, f.look.c || "#eee0ff", 1, 0.45);
      }
    }
    // ходячие, качающиеся, крутящиеся
    for (const o of this.moving) {
      const v = this.vis[o.i];
      if (o.taken || v.mode === 1 || v.mode === 4) continue;
      const kind = round.kinds[o.k];
      if (v.mode === 3) continue;
      let y = 0, rx = 0, rz = 0;
      if (kind.walk) {
        const speed = Math.hypot(o.vx, o.vz);
        if (!kind.water && kind.id !== "bumper") y = Math.abs(Math.sin(t * 11 + o.i)) * Math.min(0.14, speed * 0.06);
      }
      if (kind.bob) {
        const ph = t * (kind.water ? 1.4 : 1.1) + o.i * 1.37;
        y += Math.sin(ph) * (kind.water ? 0.06 : 0.12);
        rx = Math.sin(ph * 0.8) * (kind.water ? 0.05 : 0.06);
        rz = Math.cos(ph * 0.9) * (kind.water ? 0.04 : 0.06);
      }
      this.setMatrix(o, o.x, y, o.z, o.rot, o.scale, rx, rz);
    }
    // возвращение: выскакивает из земли
    for (const o of round.objs) {
      const v = this.vis[o.i];
      if (v.mode !== 3) continue;
      const u = (t - v.t0) / 0.45;
      if (u >= 1) {
        v.mode = 0;
        this.placeRest(o);
      } else {
        const s = o.scale * (1 + Math.sin(u * Math.PI) * 0.25) * smooth(0, 0.6, u);
        this.setMatrix(o, o.x, 0, o.z, o.rot, s);
      }
    }
    // крупные предметы рядом с игроком дрожат: «ещё чуть-чуть»
    const P = round.player;
    const near = new Set();
    if (P.alive) {
      const reach = P.R * 1.2 + round.map.maxSize;
      round.around(P.x, P.z, reach, (o) => {
        if (o.taken || o.need <= P.R) return;
        const d = Math.hypot(o.x - P.x, o.z - P.z);
        if (d < P.R * 1.15 + o.size * 0.8) near.add(o);
      });
    }
    for (const o of this.wobbling) {
      if (!near.has(o)) {
        this.wobbling.delete(o);
        this.vis[o.i].mode = 0;
        this.placeRest(o);
      }
    }
    for (const o of near) {
      const v = this.vis[o.i];
      if (v.mode === 1 || v.mode === 3) continue;
      v.mode = 4;
      this.wobbling.add(o);
      const close = clamp(1 - (o.need - P.R) / (P.R * 0.8), 0.15, 1);
      const w = Math.sin(t * 19 + o.i) * 0.06 * close, w2 = Math.cos(t * 23 + o.i) * 0.05 * close;
      const lift = close > 0.7 ? (close - 0.7) * 0.9 * (0.6 + 0.4 * Math.sin(t * 9 + o.i)) : 0;
      this.setMatrix(o, o.x, lift, o.z, o.rot + Math.sin(t * 7 + o.i) * 0.04 * close, o.scale, w, w2);
    }
    for (const km of this.kindMeshes) {
      if (!km || !km.dirty) continue;
      km.base.instanceMatrix.needsUpdate = true;
      if (km.paint) km.paint.instanceMatrix.needsUpdate = true;
      if (km.spin) km.spin.instanceMatrix.needsUpdate = true;
      km.dirty = false;
    }
  }
  // ---------- Вихри ----------
  buildFunnels(round, looks) {
    this.funnels = round.tornados.map((T0, i) => {
      const f = new Funnel(this, looks[i], i * 2.3, T0.player);
      f.label(T0.player ? "Ты" : T0.name, looks[i].a, T0.player);
      f.ringU.col.value.set(this.theme.dust);
      f.ringU.line.value = T0.player ? 1 : 0;
      f.vr = T0.R;
      this.scene.add(f.group);
      return f;
    });
    if (!this.crown) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      g.fillStyle = "#ffd23f";
      g.strokeStyle = "#9a5a10";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(8, 50);
      g.lineTo(6, 18);
      g.lineTo(20, 32);
      g.lineTo(32, 10);
      g.lineTo(44, 32);
      g.lineTo(58, 18);
      g.lineTo(56, 50);
      g.closePath();
      g.fill();
      g.stroke();
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      this.crown = new T.Sprite(new T.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false }));
      this.crown.renderOrder = 21;
      this.crown.center.set(0.5, 0);
      this.scene.add(this.crown);
    }
  }
  updateBoss(dt, labelScale) {
    const f = this.bossF, B = this.round.boss;
    if (!f || !f.group.visible || !B) return;
    const t = this.time;
    if (f.dead) {
      f.life = Math.max(0, f.life - dt * 1.6);
      const A = f.to >= 0 ? this.round.tornados[f.to] : null;
      const x = A ? f.group.position.x + (A.x - f.group.position.x) * Math.min(1, dt * 5) : f.group.position.x;
      const z = A ? f.group.position.z + (A.z - f.group.position.z) * Math.min(1, dt * 5) : f.group.position.z;
      f.update(dt, t, x, z, f.vr, 0, 0, 0, labelScale);
      if (f.life <= 0) f.group.visible = false;
    } else {
      f.life = Math.min(1, f.life + dt * 0.9);
      f.glow = 0.25 + 0.15 * Math.sin(t * 3);
      f.update(dt, t, B.x, B.z, B.R, B.R, B.vx, B.vz, labelScale);
      // искры-молнии на верхушке
      if (Math.random() < dt * 10 * this.fx.density) {
        const a = Math.random() * TAU, h = 0.4 + Math.random() * 0.6, rr = f.vr * profile(h);
        this.fx.emit({ x: B.x + Math.cos(a) * rr, y: h * f.vr * FUNNEL_H, z: B.z + Math.sin(a) * rr, vy: 0.5, ttl: 0.35, size: 0.7 + f.vr * 0.1, color: "#e8eeff", frame: 6, drag: 2 });
      }
      if (Math.random() < dt * (8 + B.R * 2)) this.fx.dust(B.x, B.z, f.vr, this.theme.dust);
    }
    // лицо — на середине воронки, смотрит в камеру
    const fr = f.vr * f.life;
    this.bossFace.position.set(f.lean.x * fr * 0.5, fr * FUNNEL_H * 0.42, f.lean.y * fr * 0.5);
    this.bossFace.scale.set(fr * 2.1, fr * 1.31, 1);
    this.bossFace.material.opacity = f.life;
  }
  setPlayerLook(look) {
    this.funnels[0]?.setLook(look);
  }
  updateFunnels(dt) {
    const round = this.round, t = this.time;
    const labelScale = (30 / this.size.h) * Math.tan((this.camera.fov * Math.PI) / 360) * 2;
    let leader = null;
    for (const T0 of round.tornados) if (T0.alive && (!leader || T0.r2 > leader.r2)) leader = T0;
    for (const T0 of round.tornados) {
      const f = this.funnels[T0.i];
      if (!f) continue;
      if (f.dead) {
        // втянут: съёживается и летит к победителю (или к Урагану-великану)
        const A = f.to === -2 ? round.boss : round.tornados[f.to];
        const u = (t - f.deathT) / 0.5;
        f.life = Math.max(0, 1 - u);
        const x = lerp(f.group.position.x, A.x, Math.min(1, dt * 6)), z = lerp(f.group.position.z, A.z, Math.min(1, dt * 6));
        f.group.visible = f.life > 0;
        f.update(dt, t, x, z, f.vr, 0, 0, 0, labelScale);
        continue;
      }
      if (!T0.alive) {
        f.group.visible = false;
        continue;
      }
      f.group.visible = true;
      f.life = Math.min(1, f.life + dt * 1.8);
      // «Великан» — воронка шире и светится
      const giant = round.has(T0, "giant");
      f.glow += ((giant ? 1 : 0) - f.glow) * Math.min(1, dt * 5);
      f.update(dt, t, T0.x, T0.z, round.effR(T0), round.catchRadius(T0), T0.vx, T0.vz, labelScale);
      const dens = this.fx.density;
      f.pulse = (f.pulse || 0) - dt;
      if (f.pulse <= 0 && (giant || round.has(T0, "magnet"))) {
        f.pulse = giant ? 0.5 : 0.42;
        if (giant) this.waves.add(T0.x, T0.z, f.vr * 1.05, f.vr * 2.1, "#b06cff", 0.55);
        else this.waves.add(T0.x, T0.z, round.catchRadius(T0) * 1.7, round.catchRadius(T0) * 0.7, "#ff5a7a", 0.42);
      }
      if (giant && Math.random() < dt * 30 * dens) {
        const a = Math.random() * TAU, rr = f.vr * (0.6 + Math.random() * 0.7);
        this.fx.emit({ x: T0.x + Math.cos(a) * rr, y: Math.random() * f.vr * 2.5, z: T0.z + Math.sin(a) * rr, vy: 2 + Math.random() * 3, ttl: 0.8, size: 0.5 + f.vr * 0.12, color: Math.random() < 0.5 ? "#e6c8ff" : "#ffffff", frame: 6, drag: 1.5, spin: 3 });
      }
      if (round.has(T0, "magnet") && Math.random() < dt * 22 * dens) {
        // искры летят к вихрю со всех сторон
        const a = Math.random() * TAU, rr = round.catchRadius(T0) * 1.3;
        this.fx.emit({ x: T0.x + Math.cos(a) * rr, y: 0.4 + Math.random() * 1.2, z: T0.z + Math.sin(a) * rr, vx: -Math.cos(a) * rr * 1.6, vz: -Math.sin(a) * rr * 1.6, ttl: 0.55, size: 0.45, color: "#ff8a9a", frame: 6, drag: 0.5 });
      }
      if (round.has(T0, "bolt") && Math.random() < dt * 26 * dens) {
        this.fx.emit({ x: T0.x + (Math.random() - 0.5) * f.vr, y: 0.3 + Math.random() * f.vr * 1.5, z: T0.z + (Math.random() - 0.5) * f.vr, vx: -T0.vx * 0.2, vz: -T0.vz * 0.2, vy: 0.5, ttl: 0.45, size: 0.5, color: Math.random() < 0.5 ? "#ffe25a" : "#ffffff", frame: 6, drag: 2 });
      }
      // мусор и искры в воронке: кружатся и поднимаются
      if (Math.random() < dt * (6 + f.vr * 2) * dens) {
        const h = Math.random(), a = Math.random() * TAU, rr = f.vr * profile(h) * 1.05;
        const leaf = Math.random() < 0.6;
        this.fx.emit({
          x: T0.x + Math.cos(a) * rr, y: h * f.vr * FUNNEL_H * 0.8, z: T0.z + Math.sin(a) * rr, vy: 1 + f.vr * 0.5,
          ttl: 0.9 + Math.random() * 0.6, size: (0.25 + Math.random() * 0.2) * (0.7 + f.vr * 0.35), color: leaf ? this.theme.grass2 : Math.random() < 0.5 ? "#ffffff" : this.theme.dust,
          frame: leaf ? 3 : 7, drag: 0.6, spin: 8, swirl: { x: T0.x, z: T0.z, w: 1.4 / Math.max(0.8, Math.sqrt(f.vr)) },
        });
      }
      if (this.quality >= 2 && Math.random() < dt * (4 + f.vr)) {
        const a = Math.random() * TAU, rr = f.vr * 0.5;
        this.fx.emit({ x: T0.x + Math.cos(a) * rr, y: 0.3, z: T0.z + Math.sin(a) * rr, vy: 2 + f.vr, ttl: 0.9, size: 0.3 + f.vr * 0.06, color: "#fff6c8", frame: 6, drag: 0.4, swirl: { x: T0.x, z: T0.z, w: 2 } });
      }
      const shielded = round.t < T0.shield;
      f.shield.visible = shielded;
      if (shielded) {
        f.shield.scale.setScalar(f.vr * 1.6);
        f.shield.position.y = f.vr * 1.2;
        f.shield.material.opacity = 0.12 + 0.1 * Math.sin(t * 12);
      }
      // пыль у основания
      if (Math.random() < dt * (8 + T0.R * 2) * (0.5 + 0.5 * this.fx.density)) this.fx.dust(T0.x, T0.z, f.vr, this.theme.dust);
    }
    this.updateBoss(dt, labelScale);
    if (leader && this.funnels[leader.i] && this.mode === "play" && !this.hideLabels) {
      const f = this.funnels[leader.i];
      this.crown.visible = true;
      this.crown.position.set(leader.x + f.lean.x * f.vr, f.vr * f.life * FUNNEL_H * f.height * (f.face ? 1.09 : 1) + 0.6, leader.z + f.lean.y * f.vr);
      this.crown.center.set(0.5, -1.15);
      this.crown.scale.set(labelScale * 1.2, labelScale * 1.2, 1);
    } else this.crown.visible = false;
    // обломки в вихрях
    if (this.debrisMesh) {
      const d = this.dummy || (this.dummy = new T.Object3D());
      d.rotation.order = "XYZ";
      for (let i = 0; i < this.debris.length; i++) {
        const q = this.debris[i], T0 = round.tornados[Math.floor(i / 14)], f = T0 && this.funnels[T0.i];
        if (!f || !f.group.visible) {
          d.scale.setScalar(0);
          d.position.set(0, -50, 0);
        } else {
          q.h = (q.h + dt * 0.18 * q.sp) % 1;
          q.a += dt * q.sp * (4.5 / Math.max(0.6, Math.sqrt(f.vr)));
          q.rot += dt * 5;
          const r = f.vr * f.life * profile(q.h) * q.r;
          const lx = f.lean.x * f.vr * q.h * q.h, lz = f.lean.y * f.vr * q.h * q.h;
          d.position.set(f.group.position.x + Math.cos(q.a) * r + lx, q.h * f.vr * f.life * FUNNEL_H, f.group.position.z + Math.sin(q.a) * r + lz);
          d.rotation.set(q.rot, q.rot * 0.7, 0);
          d.scale.setScalar(q.s * Math.max(0.6, f.vr) * f.life * Math.sin(q.h * Math.PI));
        }
        d.updateMatrix();
        this.debrisMesh.setMatrixAt(i, d.matrix);
      }
      this.debrisMesh.count = Math.min(this.debris.length, round.tornados.length * 14);
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------- Пьедестал ----------
  showPodium(order, looks) {
    if (!this.podium) this.buildPodium();
    const p = this.podium;
    p.group.visible = true;
    p.funnels.forEach((f, k) => {
      const o = order[k];
      f.group.visible = !!o;
      if (!o) return;
      f.setLook(looks[o.i]);
      f.label(o.player ? "Ты" : o.name, looks[o.i].a, o.player);
      f.life = 0.05;
    });
    p.t0 = this.time;
    this.mode = "podium";
    this.crown.visible = false;
  }
  hidePodium() {
    if (this.podium) this.podium.group.visible = false;
  }
  buildPodium() {
    const group = new T.Group();
    group.position.set(0, 0, 3000);
    const s = new Shape();
    s.add("cyl", "#ffe6f2", [0, -0.3, 0], [16, 0.6, 16]);
    s.add("cyl", "#c8b8ff", [0, -0.62, 0], [16.6, 0.4, 16.6]);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      s.add("ball", i % 2 ? "#ffd23f" : "#ff8fb8", [Math.cos(a) * 15.6, 0.1, Math.sin(a) * 15.6], 0.3);
    }
    const blocks = [[0, 3.0, "#ffcf3a", "1"], [-4, 2.0, "#cfd8e6", "2"], [4, 1.3, "#e8a05a", "3"]];
    for (const [x, h, c] of blocks) {
      s.add("rbox", c, [x, h / 2, 0], [3.6, h, 3.6]);
      s.add("rbox", "#ffffff", [x, h + 0.05, 0], [3.7, 0.12, 3.7]);
    }
    const base = new T.Mesh(s.build(), this.objMat);
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);
    for (const [x, h, , num] of blocks) {
      const tex = canvasTexture(128, 128, (g) => {
        g.fillStyle = "rgba(255,255,255,.9)";
        g.beginPath();
        g.arc(64, 64, 52, 0, TAU);
        g.fill();
        g.fillStyle = "#3a2a5a";
        g.font = "900 82px Rubik, system-ui, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(num, 64, 70);
      });
      const plate = new T.Mesh(new T.PlaneGeometry(1.8, 1.8), new T.MeshBasicMaterial({ map: tex, transparent: true }));
      plate.position.set(x, h / 2, 1.82);
      group.add(plate);
    }
    const funnels = blocks.map(([x, h], k) => {
      const f = new Funnel(this, { a: "#888", b: "#fff" }, k * 3.1);
      f.base = [x, h];
      f.ringU.alpha.value = 0;
      group.add(f.group);
      return f;
    });
    this.scene.add(group);
    this.podium = { group, funnels, t0: 0 };
  }
  updatePodium(dt) {
    const p = this.podium;
    const t = this.time;
    const labelScale = (30 / this.size.h) * Math.tan((this.camera.fov * Math.PI) / 360) * 2;
    p.funnels.forEach((f, k) => {
      if (!f.group.visible) return;
      const grow = smooth(0, 0.8, t - p.t0 - k * 0.25);
      f.life = Math.max(0.02, grow);
      const R = [1.25, 1.05, 0.95][k];
      f.vr = R;
      f.update(dt, t, f.base[0], 0, R, 0, Math.sin(t * 1.3 + k) * 2, 0, labelScale);
      f.group.position.y = f.base[1];
      f.group.position.z = 0;
    });
    const g = p.group.position;
    if (Math.random() < dt * 9) this.fx.confetti(g.x, g.y + 9, g.z, 14, 3);
  }

  // ---------- Миниатюры предметов для подсказок ----------
  thumbs(mapIndex) {
    if (this.thumbCache.has(mapIndex)) return this.thumbCache.get(mapIndex);
    const S = 160, OUT = 80;
    const rt = new T.WebGLRenderTarget(S, S);
    // цель рендера хранит линейный цвет: переводим в sRGB таблицей
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const c = i / 255;
      lut[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
    }
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight("#ffffff", "#8a8a9a", 2.2));
    const sun = new T.DirectionalLight("#ffffff", 2.2);
    sun.position.set(-3, 6, 5);
    scene.add(sun);
    scene.environment = this.scene.environment;
    scene.environmentIntensity = 0.4;
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 500);
    const pixels = new Uint8Array(S * S * 4);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = S;
    const g = canvas.getContext("2d");
    const img = g.createImageData(S, S);
    const small = document.createElement("canvas");
    small.width = small.height = OUT;
    const sg = small.getContext("2d");
    const out = MAPS[mapIndex].kinds.map((kind) => {
      const model = modelOf(kind.id);
      const group = new T.Group();
      for (const geo of [model.base, model.paint]) {
        if (!geo) continue;
        const m = new T.Mesh(geo, this.objMat);
        if (geo === model.paint) {
          m.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, color: (PAINTS[kind.id] || ["#fff"])[0] });
        }
        group.add(m);
      }
      if (model.spin) {
        const m = new T.Mesh(model.spin.geo, this.objMat);
        m.position.set(...model.spin.pivot);
        group.add(m);
      }
      group.rotation.y = -0.6;
      scene.add(group);
      const box = new T.Box3().setFromObject(group);
      const sphere = box.getBoundingSphere(new T.Sphere());
      const d = sphere.radius / Math.sin((cam.fov * Math.PI) / 360) * 1.02;
      cam.position.set(sphere.center.x, sphere.center.y + d * 0.42, sphere.center.z + d * 0.9);
      cam.lookAt(sphere.center);
      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.clear();
      this.renderer.render(scene, cam);
      this.renderer.readRenderTargetPixels(rt, 0, 0, S, S, pixels);
      this.renderer.setRenderTarget(null);
      for (let y = 0; y < S; y++) img.data.set(pixels.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = lut[img.data[i]];
        img.data[i + 1] = lut[img.data[i + 1]];
        img.data[i + 2] = lut[img.data[i + 2]];
      }
      g.putImageData(img, 0, 0);
      sg.clearRect(0, 0, OUT, OUT);
      sg.imageSmoothingQuality = "high";
      sg.drawImage(canvas, 0, 0, OUT, OUT);
      scene.remove(group);
      for (const m of group.children) if (m.material !== this.objMat) m.material.dispose();
      return small.toDataURL("image/png");
    });
    rt.dispose();
    this.renderer.setClearColor(0x000000, 1);
    this.thumbCache.set(mapIndex, out);
    return out;
  }

  // точка мира на экране (для стрелок к соперникам)
  project(x, y, z) {
    const v = (this.pv || (this.pv = new T.Vector3())).set(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.size.w, y: (-v.y * 0.5 + 0.5) * this.size.h, behind: v.z > 1 };
  }

  // ---------- Кадр ----------
  render(dt, opts = {}) {
    this.time += dt;
    this.waterU.time.value = this.time;
    this.skyU.time.value = this.time;
    if (this.clouds) this.clouds.userData.u.time.value = this.time;
    const round = this.round;
    // стена «Бури» и молнии
    const zone = round && this.mode !== "podium" ? round.zone : null;
    if (this.storm.update(dt, this.time, zone) && zone && this.mode === "play") {
      const at = this.storm.strike(zone, this.camera.position.x, this.camera.position.z);
      this.fx.sparkle(at.x, 0.6, at.z, "#e8deff", 10, 1.2);
      this.onThunder?.(at);
    }
    // пыль, которую буря несёт по кругу
    if (zone && this.mode === "play" && Math.random() < dt * 30 * this.fx.density) {
      const a = Math.random() * TAU, rr = zone.r * (0.97 + Math.random() * 0.1);
      this.fx.emit({ x: zone.x + Math.cos(a) * rr, y: 0.5 + Math.random() * 6, z: zone.z + Math.sin(a) * rr, vx: -Math.sin(a) * 9, vz: Math.cos(a) * 9, vy: 1, ttl: 1.2, size: 1.2 + Math.random(), grow: 1.8, color: "#b8a8e8", frame: 0, drag: 0.4, alpha: 0.55 });
    }
    this.orbs.update(this.time);
    this.waves.update(dt);
    // золотые предметы: нимб над каждым и искры
    const halos = this.haloList;
    halos.length = 0;
    if (this.goldOn && round && this.mode !== "podium") {
      for (const i of this.goldList) {
        const o = round.objs[i];
        if (o.taken || !(o.gold > round.t)) continue;
        const kind = round.kinds[o.k];
        halos.push({ x: o.x, y: kind.h * o.scale + (this.vis[i].mode === 4 ? 0.4 : 0), z: o.z, r: Math.max(0.35, o.size * 0.55) });
      }
      if (halos.length && Math.random() < dt * 14 * this.fx.density) {
        const q = halos[Math.floor(Math.random() * halos.length)];
        this.fx.sparkle(q.x + (Math.random() - 0.5) * q.r * 2, q.y * (0.3 + Math.random() * 0.8), q.z + (Math.random() - 0.5) * q.r * 2, "#ffe27a", 2, 0.55);
      }
    }
    this.halos.update(halos, this.time);
    if (round && this.mode !== "podium") {
      this.updateObjects(dt);
      this.updateFunnels(dt);
      // след облика за игроком
      const P = round.player;
      const trail = TRAILS[opts.trail ?? 0];
      if (P.alive && opts.trail && Math.hypot(P.vx, P.vz) > 1 && Math.random() < dt * (14 + P.R * 3)) this.fx.trail(P.x, P.z, this.funnels[0].vr, trail);
    }
    if (this.mode === "podium") this.updatePodium(dt);
    this.fx.update(dt);
    this.updateCamera(dt, opts);
    // «Авто»: если кадров меньше ~45 в секунду — снижаем качество (ручной выбор игрока не трогаем)
    const pf = this.perf;
    if (pf.wait > 0) pf.wait -= dt;
    else if (opts.frameMs !== undefined && this.pref < 0) {
      pf.sum += Math.min(opts.frameMs, 100);
      pf.n++;
      if (pf.n >= 90) {
        const avg = pf.sum / pf.n;
        if (avg > 22 && this.quality > 0) {
          this.quality--;
          pf.drops++;
          this.applyQuality();
          pf.wait = 2;
        }
        pf.sum = pf.n = 0;
      }
    }
    if (this.post && this.quality >= 2) this.post.render();
    else this.renderer.render(this.scene, this.camera);
  }

  updateCamera(dt, opts) {
    const cam = this.camera, round = this.round;
    const { w, h } = this.size;
    const portrait = h > w * 1.05;
    const k = Math.min(1, dt * 3.2);
    let tx = 0, tz = 0, ty = 0, dist = 30, pitch = 0.92, yaw = 0;
    if (this.mode === "podium" && this.podium) {
      const g = this.podium.group.position;
      tx = g.x;
      ty = 2.6;
      tz = g.z;
      dist = portrait ? 44 : 19;
      pitch = 0.2;
    } else if (round) {
      const P = round.player, f = this.funnels[0];
      const vr = f ? f.vr : 1;
      if (this.mode === "menu") {
        tx = P.x;
        tz = P.z;
        ty = vr * 1.6;
        dist = (portrait ? 23 : 15) + vr * 5;
        pitch = 0.5;
        yaw = this.time * 0.09;
      } else {
        tx = P.x + P.vx * 0.25;
        tz = P.z + P.vz * 0.25;
        // Более низкий ракурс раскрывает лицо; азимут и запас обзора прежние.
        ty = vr * 1.32;
        dist = (22 + vr * 6.4) * (portrait ? 1.4 : 1);
        pitch = portrait ? 0.81 : 0.70;
      }
    }
    // для снимков карточки: камера на заданной точке
    const o = this.camOverride;
    if (o) {
      ({ tx, ty, tz, dist, pitch, yaw } = { tx, ty, tz, dist, pitch, yaw, ...o });
      this.look.set(tx, ty, tz);
      this.camDist = dist;
      this.camPitch = pitch;
      this.camYaw = yaw;
    }
    if (this.mode !== this.lastMode) {
      // мгновенно на новый план, если сменился режим (меню ↔ раунд ↔ пьедестал)
      if (this.lastMode === "podium" || this.mode === "podium" || !this.lastMode) {
        this.look.set(tx, ty, tz);
        this.camDist = dist;
        this.camPitch = pitch;
        this.camYaw = yaw;
      }
      this.lastMode = this.mode;
    }
    this.look.x += (tx - this.look.x) * Math.min(1, dt * 6);
    this.look.y += (ty - this.look.y) * k;
    this.look.z += (tz - this.look.z) * Math.min(1, dt * 6);
    this.camDist += (dist - this.camDist) * Math.min(1, dt * 1.6);
    this.camPitch += (pitch - this.camPitch) * k;
    this.camYaw += (yaw - this.camYaw) * k;
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    cam.position.set(this.look.x + Math.sin(this.camYaw) * cp * this.camDist, this.look.y + sp * this.camDist, this.look.z + Math.cos(this.camYaw) * cp * this.camDist);
    if (this.shake > 0 && !this.reduced) {
      const j = this.shake * this.shake * 0.6;
      cam.position.x += Math.sin(this.time * 83) * j;
      cam.position.y += Math.cos(this.time * 71) * j;
    }
    this.shake = Math.max(0, this.shake - dt * 1.8);
    cam.lookAt(this.look);
    this.sky.position.copy(cam.position);
    // в меню и на пьедестале предмет сдвинут: рядом панель
    const shift = opts.shift || { x: 0, y: 0 };
    if (shift.x || shift.y) cam.setViewOffset(w, h, -shift.x * w, -shift.y * h, w, h);
    else cam.clearViewOffset();
    // туман по удалению камеры
    const fog = this.scene.fog;
    fog.near = this.camDist * (this.mode === "podium" ? 3 : 1.25);
    fog.far = this.camDist * (this.mode === "podium" ? 8 : 3.4) + 40;
    // тень идёт за камерой
    const sc = this.sun.shadow.camera, span = clamp(this.camDist * 0.95, 20, 120);
    if (sc.right !== span) {
      sc.left = -span;
      sc.right = span;
      sc.top = span;
      sc.bottom = -span;
      sc.updateProjectionMatrix();
    }
    this.sun.target.position.copy(this.look);
    this.sun.position.set(this.look.x - 30, this.look.y + 70, this.look.z + 25);
  }
}

