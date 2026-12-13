// «Радужная пушка»: добрый шутер. Мир посерел, по небу плывут хмурые тучки. Касаешься тучки —
// пушка стреляет краской, тучка становится цветной и весёлой. За раскрашенных тучек в небе дуга
// за дугой загорается радуга, на последней дуге приходит Большая Хмурь. Проиграть нельзя.
import * as T from "../vendor/three/three.module.min.js?v=c8f098b5";

const TAU = Math.PI * 2;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = T.MathUtils.clamp;
const el = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const PAINTS = ["#ff4f6d", "#ff9a3c", "#ffd23f", "#4cd964", "#3fb4ff", "#6f6bff", "#c56bff"];
const GREY = new T.Color("#9aa3ad");
const ARCS = 7;
const SAVE = "raduga_save";

// ---------- Звук ----------
const Sound = (() => {
  let ctx = null;
  let on = localStorage.getItem("raduga_mute") !== "1";
  const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
  const tone = (f, d = 0.15, type = "sine", v = 0.16, slide = 1, delay = 0) => {
    if (!on) return;
    const a = ac(),
      t = a.currentTime + delay,
      o = a.createOscillator(),
      g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + d + 0.05);
  };
  let note = 0;
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      localStorage.setItem("raduga_mute", on ? "0" : "1");
      if (on) tone(660, 0.12, "triangle");
      return on;
    },
    shoot: () => tone(300, 0.12, "sine", 0.14, 2.2),
    // каждое попадание — следующая нотка гаммы: из выстрелов складывается мелодия
    hit: () => tone(SCALE[note++ % SCALE.length], 0.22, "triangle", 0.2),
    miss: () => tone(220, 0.08, "sine", 0.06, 0.7),
    arc: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.2, 1, i * 0.1)),
    star: () => [988, 1319, 1568].forEach((f, i) => tone(f, 0.2, "square", 0.08, 1, i * 0.06)),
    boss: () => tone(110, 0.6, "sawtooth", 0.12, 0.6),
    bossHit: () => tone(180, 0.18, "square", 0.1, 1.8),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.32, "triangle", 0.2, 1, i * 0.14)),
  };
})();

// ---------- Сцена ----------
const canvas = el("stage");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = T.NeutralToneMapping;
const scene = new T.Scene();
scene.fog = new T.FogExp2("#a8d7f0", 0.012);
const camera = new T.PerspectiveCamera(55, 1, 0.1, 200);
camera.position.set(0, 3, 12);
camera.lookAt(0, 5.5, -12);
scene.add(new T.HemisphereLight(0xffffff, 0x8d88c8, 1.65));
const sun = new T.DirectionalLight(0xffedc4, 2.55);
sun.position.set(-6, 12, 10);
scene.add(sun);
const rim = new T.DirectionalLight(0x6bbcff, 1.9);
rim.position.set(6, 6, -7);
scene.add(rim);

const GEO = {
  ball: new T.SphereGeometry(1, 20, 14),
  wheel: new T.CylinderGeometry(1, 1, 1, 32),
  mouthRing: new T.TorusGeometry(0.55, 0.115, 10, 36),
  droplet: new T.SphereGeometry(1, 10, 8),
  low: new T.IcosahedronGeometry(1, 0),
  cyl: new T.CylinderGeometry(1, 1, 1, 14),
  frown: new T.TorusGeometry(0.16, 0.035, 6, 12, Math.PI),
};
const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const part = (geo, material, sx, sy, sz) => {
  const m = new T.Mesh(geo, material);
  m.scale.set(sx, sy ?? sx, sz ?? sx);
  return m;
};
const at = (m, x, y, z) => (m.position.set(x, y, z), m);

// Мир сереет и расцветает: у каждой вещи есть «настоящий» цвет, colorness смешивает его с серым
const tinted = [];
function world(material, color) {
  const full = new T.Color(color),
    hsl = {};
  full.getHSL(hsl);
  tinted.push({ material, full, grey: new T.Color().setHSL(hsl.h, 0.04, hsl.l * 0.85 + 0.08) });
  return material;
}
let colorness = 0;
const skyTop = [new T.Color("#367dbe"), new T.Color("#087cf1")],
  skyLow = [new T.Color("#dae5e7"), new T.Color("#b5f2ff")],
  c1 = new T.Color(),
  c2 = new T.Color();
let appliedColorness = -1;
function applyColorness() {
  if (Math.abs(colorness - appliedColorness) < 0.002) return;
  appliedColorness = colorness;
  const colorMix = 0.62 + colorness * 0.38;
  for (const t of tinted) t.material.color.copy(t.grey).lerp(t.full, colorMix);
  c1.copy(skyTop[0]).lerp(skyTop[1], colorness);
  c2.copy(skyLow[0]).lerp(skyLow[1], colorness);
  scene.fog.color.copy(c2);
  document.body.style.background = `radial-gradient(ellipse at 18% 21%, #ffedba80, transparent 33%), linear-gradient(#${c1.getHexString()}, #${c2.getHexString()} 76%)`;
}

// Clay valley: silhouetted ridges, trees, a reflective river and layered waterfalls.
const grass = world(mat("#fff", { roughness: 0.95 }), "#58b83d");
const meadow = world(mat("#fff"), "#93d847");
const leaf = world(mat("#fff"), "#398f5c");
const bark = world(mat("#fff"), "#8d5b48");
const rock = world(mat("#fff", { flatShading: true }), "#9a91aa");
const turf = world(mat("#fff"), "#66c150");
const water = world(mat("#fff", { roughness: 0.2, emissive: "#1895c7", emissiveIntensity: 0.24 }), "#2acde9");
const foam = mat("#e6feff", { roughness: 0.36, emissive: "#73dffa", emissiveIntensity: 0.27 });
const cloudsFar = mat("#f7f4ff", { roughness: 1 });
const shadow = new T.MeshBasicMaterial({ color: "#24384e", transparent: true, opacity: 0.19, depthWrite: false });
scene.add(at(part(GEO.ball, grass, 22, 1.8, 20), -15, -2.12, -5));
scene.add(at(part(GEO.ball, meadow, 17, 1.35, 18), 13, -2.08, -12));
scene.add(at(part(GEO.ball, grass, 29, 1.3, 10), 0, -2.19, -31));
scene.add(at(part(GEO.ball, water, 6.5, 0.12, 31), 6.5, -1.48, -22));
scene.add(at(part(GEO.ball, shadow, 2.0, 0.03, 1.43), 0, -0.26, 2.45));
for (const [x, z, r] of [[-30,-61,18],[-13,-74,24],[13,-73,25],[33,-62,21]]) {
  scene.add(at(part(GEO.ball, leaf, r, r * 0.55, 12), x, -6.9, z));
}
// One instanced draw for the tufts and one for the wildflowers, even on mobile.
const fieldGrass = new T.InstancedMesh(new T.ConeGeometry(1, 1, 3), grass, 180);
const flowers = new T.InstancedMesh(GEO.ball, mat("#fff", { roughness: 0.65 }), 72);
const sprig = new T.Object3D();
const flowerTint = new T.Color();
for (let i = 0; i < fieldGrass.count; i++) {
  const x = (Math.sin(i * 35.17) * 0.5 + 0.5) * 32 - 18;
  const z = (Math.sin(i * 8.31) * 0.5 + 0.5) * 19 - 14;
  const ground = Math.max(
    -2.12 + 1.8 * Math.sqrt(Math.max(0, 1 - ((x + 15) / 22) ** 2 - ((z + 5) / 20) ** 2)),
    -2.08 + 1.35 * Math.sqrt(Math.max(0, 1 - ((x - 13) / 17) ** 2 - ((z + 12) / 18) ** 2)));
  sprig.position.set(x, ground + 0.07, z);
  sprig.rotation.set(0, i, 0.24 * Math.sin(i));
  sprig.scale.set(0.10, 0.23 + 0.13 * Math.abs(Math.sin(i)), 0.09);
  sprig.updateMatrix();
  fieldGrass.setMatrixAt(i, sprig.matrix);
  if (i < flowers.count) {
    sprig.position.y += 0.15;
    sprig.scale.set(0.21, 0.14, 0.20);
    sprig.updateMatrix();
    flowers.setMatrixAt(i, sprig.matrix);
    flowers.setColorAt(i, flowerTint.set(["#fa8caa", "#f6d63e", "#c5a5ff"][i % 3]));
  }
}
scene.add(fieldGrass, flowers);
// Each completed rainbow arc leaves a glossy patch of its colour at the
// edge of the meadow. These meshes are scenic: cloud selection is unchanged.
const meadowPaint=[];
const patchSites=[[-4.5,2.1],[-2.8,-1.0],[3.25,.25],[4.3,1.38],[-5.7,-2.3],[6.02,-1.5],[1.84,-2.48]];
for(let i=0;i<ARCS;i++){
  const shape=new T.Shape();
  for(let j=0;j<54;j++){
    const a=TAU*j/54;
    const r=.93+.21*Math.sin(a*5+i*1.72)+.11*Math.sin(a*8-i*.8);
    const x=Math.cos(a)*r,y=Math.sin(a)*r*.69;
    if(j===0)shape.moveTo(x,y);else shape.lineTo(x,y);
  }
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.054,bevelEnabled:true,bevelSize:.038,bevelThickness:.028,bevelSegments:2});
  geo.rotateX(-Math.PI/2);
  const surface=new T.MeshPhysicalMaterial({color:PAINTS[i],roughness:.27,metalness:.015,clearcoat:1,clearcoatRoughness:.16,emissive:PAINTS[i],emissiveIntensity:.085});
  const [x,z]=patchSites[i];
  const ground=Math.max(-2.12+1.8*Math.sqrt(Math.max(0,1-((x+15)/22)**2-((z+5)/20)**2)),
      -2.08+1.35*Math.sqrt(Math.max(0,1-((x-13)/17)**2-((z+12)/18)**2)));
  const g=new T.Group(); g.position.set(x,ground+.066,z);g.rotation.y=i*.91;scene.add(g);
  const b=new T.Mesh(geo,surface);b.scale.set(1+.15*(i%3),1,1+.17*(i%2));g.add(b);
  for(let k=0;k<3;k++){
    const a=.87+k*1.72+i*.55;
    const drop=part(GEO.ball,surface,.12+.013*k,.035,.092);
    drop.position.set(Math.sin(a)*(1.08+k*.10),.063,Math.cos(a)*(.79+k*.09));g.add(drop);
  }
  g.visible=false;
  meadowPaint.push({g,k:0});
}

const waterfallTime={value:0};
const waterfallGeo=new T.PlaneGeometry(2.1,1,16,24);
const wp=waterfallGeo.attributes.position;
for(let i=0;i<wp.count;i++){
  const y=wp.getY(i)+.5,x=wp.getX(i);
  wp.setXYZ(i,x*(.83+.24*(1-y)**3),wp.getY(i),.83*(1-y)**3-.19*x*x);
}
waterfallGeo.computeVertexNormals();
const waterfallCurtain = new T.ShaderMaterial({
  uniforms:{waterfallTime},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    uniform float waterfallTime; varying vec2 p;
    void main(){
      float r=sin(p.x*54.+sin(p.y*11.+waterfallTime*2.)*1.1)*.5+.5;
      float drift=sin(p.y*72.+waterfallTime*7.+p.x*9.);
      float stripe=sin(p.x*28.+p.y*4.)*.5+.5;
      float foam=smoothstep(.12,1.,r*stripe*.85+drift*.18)+(1.-smoothstep(.0,.28,p.y))*.38;
      vec3 color=mix(vec3(.015,.42,.70),vec3(.78,.97,1.),clamp(foam,0.,1.));
      float sideFade=smoothstep(.0,.14,p.x)*(1.-smoothstep(.86,1.,p.x));
      gl_FragColor=vec4(color,sideFade*(.74+.18*stripe));
      #include <colorspace_fragment>
    }`
});
const falls = [];
for (const [x,z,height,side] of [[-14,-27,8,-1], [15,-31,10,1], [-25,-40,14,-1], [28,-43,13,1]]) {
  scene.add(at(part(GEO.low, rock, 5.3, height * 0.78, 4.4), x, 0, z));
  scene.add(at(part(GEO.ball, turf, 4.3, 1.4, 3.9), x, height * 0.59, z));
  const fx = x - side * 0.8;
  const top=height*.585, poolY=-.76;
  const falling=at(part(waterfallGeo,waterfallCurtain,1,top-poolY,1),fx,(top+poolY)*.5,z+4.04);
  falling.name="Glassy valley waterfall";scene.add(falling);
  for (let i = 0; i < 3; i++) {
    const stripe = at(part(GEO.ball, foam, 0.07 + i * 0.04, height * 0.14, 0.08), fx + (i - 1) * 0.39, 0, z + 4.18);
    falls.push({ stripe, h: height, phase: i / 3 });
    scene.add(stripe);
  }
  for (let i = 0; i < 3; i++) scene.add(at(part(GEO.ball, foam, 0.65, 0.3, 0.54), fx + (i - 1) * 0.65, -0.75, z + 4.3));
}
for (const [x,y,z,scale] of [[-8,-0.6,-7,0.83],[6,-0.7,-10,0.6],[-10,1,-29,1.08],[11,2,-33,1.2],[-16,4,-42,1.35],[19,4,-44,1.1]]) {
  scene.add(at(part(GEO.cyl, bark, 0.16 * scale, 1.3 * scale, 0.16 * scale), x, y + 0.56 * scale, z));
  for (const [dx,dy,k] of [[0,1.9,0.8],[-0.52,1.58,0.58],[0.59,1.72,0.62]]) {
    scene.add(at(part(GEO.ball, leaf, k * scale), x + dx * scale, y + dy * scale, z));
  }
}
for (const [x,y,z,s] of [[-24,18,-54,2.4],[20,20,-59,2.1],[-13,26,-67,1.7],[29,11,-52,1.4]]) {
  for (const [dx,dy,k] of [[0,0,1.2],[-1.2,-0.23,0.75],[1.13,-0.18,0.75],[0.45,0.56,0.82]]) {
    scene.add(at(part(GEO.ball, cloudsFar, k * s, k * s * 0.67, k * s), x + dx * s, y + dy * s, z));
  }
}
const sunBall = at(part(GEO.ball, new T.MeshBasicMaterial({ color: "#fff3c2", fog: false }), 2.1), -17, 22, -58);
scene.add(sunBall);

// Радуга: семь дуг, загораются по одной
const arcs = [];
for (let i = 0; i < ARCS; i++) {
  const m = mat(GREY.clone(), { roughness: 0.27, emissive: PAINTS[i], emissiveIntensity: 0, transparent: true, opacity: 0.18, depthWrite: false });
  const a = new T.Mesh(new T.TorusGeometry(16.2 - i * 0.95, 0.43, 12, 72, Math.PI), m);
  a.position.set(0, -2.5, -33);
  scene.add(a);
  arcs.push({ mesh: a, mat: m, color: new T.Color(PAINTS[i]), lit: 0 });
}

// ---------- Пушка ----------
const cannon = new T.Group();
cannon.position.set(0, 0.45, 2.45);
cannon.rotation.y = -0.31;
cannon.scale.setScalar(0.92);
const barrelPivot = new T.Group();
barrelPivot.position.y = 0.64;
const barrel = new T.Group();
const tankMat = mat(PAINTS[0], { roughness: 0.20, emissive: PAINTS[0], emissiveIntensity: 0.2 });
const red = mat("#ff3154", { roughness: 0.22 });
const blue = mat("#168edc", { roughness: 0.28 });
const yellow = mat("#ffbe18", { roughness: 0.25 });
const brass = mat("#ffdc7f", { roughness: 0.24, metalness: 0.22 });
const rubber = mat("#382749", { roughness: 0.76 });
const bore = mat("#411733", { roughness: 0.9 });
const darkFace = new T.MeshBasicMaterial({ color: "#231b39" });
const cream = mat("#fff8f1", { roughness: 0.28 });
const iris = mat("#2c5c95", { roughness: 0.17 });
const glint = new T.MeshBasicMaterial({ color: "#fffafa" });
function axle(material, radius, length, x, y, z) {
  const shape = at(part(GEO.wheel, material, radius, length, radius), x, y, z);
  shape.rotation.z = Math.PI / 2;
  return shape;
}
function tube(material, radius, length, z) {
  const shape = at(part(GEO.wheel, material, radius, length, radius), 0, 0, z);
  shape.rotation.x = Math.PI / 2;
  return shape;
}
barrel.add(tube(yellow, 0.50, 1.43, 0.83), tube(blue, 0.53, 0.57, 0.36),
  tube(bore, 0.52, 0.07, 1.61), at(part(GEO.mouthRing, red, 1), 0, 0, 1.66),
  at(part(GEO.ball, tankMat, 0.42, 0.33, 0.43), 0, 0.43, 0.37));
for (let i = 0; i < 8; i++) {
  const k = i * TAU / 8;
  barrel.add(at(part(GEO.ball, brass, 0.045), Math.cos(k) * 0.53, Math.sin(k) * 0.53, 1.755));
}
const wheelMark = new T.Shape();
for (let i = 0; i < 10; i++) {
  const a = i * TAU / 10 + Math.PI * .5, r = i%2 ? .11 : .225;
  if (i) wheelMark.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  else wheelMark.moveTo(Math.cos(a)*r,Math.sin(a)*r);
}
wheelMark.closePath();
const badgeGeo = new T.ExtrudeGeometry(wheelMark,{depth:.032,bevelEnabled:true,bevelSegments:1,bevelSize:.014,bevelThickness:.014,steps:1});
const wheelBadges = [], faceEyes = [];
const faceAim = new T.Vector2(), faceLook = new T.Vector2();
const blush = mat("#ff8e70", {roughness:.65});
const tonguePaint = mat("#f3737d", {roughness:.48});
const browPaint = mat("#904d43", {roughness:.55});
const pupilPaint = mat("#201627", {roughness:.24});
let faceJoy = 0;

const muzzle = at(new T.Object3D(), 0, 0, 1.78);
barrel.add(muzzle);
barrelPivot.add(barrel);
cannon.add(barrelPivot, at(part(GEO.ball, yellow, 1.08, 0.58, 0.76), 0, 0.09, 0),
  at(part(GEO.ball, blue, 0.76, 0.30, 0.49), 0, -0.14, 0.48));
for (const side of [-1, 1]) {
  const x = side * 0.92;
  cannon.add(axle(rubber, 0.58, 0.36, x, -0.08, 0), axle(red, 0.48, 0.38, x, -0.08, 0),
    axle(blue, 0.33, 0.42, x, -0.08, 0), axle(brass, 0.13, 0.46, x, -0.08, 0));
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    cannon.add(at(part(GEO.ball, red, 0.075), x + side * 0.18, Math.cos(a) * 0.40 - 0.08, Math.sin(a) * 0.40));
  }
  const cap = new T.Group();
  cap.position.set(x + side * .222,-.08,0);
  cap.rotation.y = side * Math.PI / 2;
  const badge = new T.Mesh(badgeGeo,brass);
  badge.position.z = .015;
  cap.add(badge);
  cannon.add(cap);
  wheelBadges.push(badge);
  const eye = new T.Group();
  eye.name = "Expressive candy eye";
  eye.position.set(side*.254,.295,.687);
  eye.rotation.y=side*.16;
  const lids = new T.Group(), gaze = new T.Group();
  eye.add(lids);
  lids.add(at(part(GEO.ball,darkFace,.172,.208,.063),0,0,.002),
    at(part(GEO.ball,cream,.153,.187,.063),0,0,.021),gaze);
  gaze.add(at(part(GEO.ball,iris,.094,.116,.039),0,0,.067),
    at(part(GEO.ball,pupilPaint,.054,.072,.028),.008,0,.098),
    at(part(GEO.ball,glint,.030,.036,.014),-.023,.036,.121),
    at(part(GEO.ball,glint,.012,.014,.009),.041,-.027,.116));
  const browGeo=new T.TubeGeometry(new T.QuadraticBezierCurve3(
    V(-.102,0,0),V(0,.100,.02),V(.102,0,0)),12,.019,7,false);
  const brow = at(new T.Mesh(browGeo,browPaint),0,.211,.057);
  eye.add(brow);
  cannon.add(eye,at(part(GEO.ball,blush,.098,.047,.024),side*.37,.123,.739));
  faceEyes.push({lids,gaze,brow,side});
}
const cannonSmile = new T.Group();
cannonSmile.name="Candy cannon grin";
cannonSmile.position.set(0,.059,.793);
cannonSmile.add(at(part(GEO.ball,darkFace,.166,.086,.041),0,0,.033),
  at(part(GEO.ball,tonguePaint,.087,.033,.019),0,-.038,.066),
  at(part(GEO.ball,cream,.111,.025,.014),0,.040,.066));
cannon.add(cannonSmile, at(part(GEO.ball, red, 0.16), -0.80, 0.69, 0.27));
function animateFace(t, dt, recoil) {
  faceLook.lerp(faceAim, Math.min(1,dt*11));
  faceJoy *= Math.pow(.027,dt);
  const blinkPhase = t % 4.65;
  const blink = calm || blinkPhase > .18 ? 1 : .16 + .84*Math.abs(blinkPhase-.09)/.09;
  for (const {lids,gaze,brow,side} of faceEyes) {
    lids.scale.y = blink * (1 + faceJoy*.11 - (calm ? 0 : recoil*.13));
    gaze.position.set(faceLook.x*.036, faceLook.y*.037, 0);
    brow.position.y=.211 + faceJoy*.037 + (calm ? 0 : recoil*.019);
    brow.rotation.z=side*faceJoy*.17;
  }
  cannonSmile.scale.set(1+.15*faceJoy,1+.29*faceJoy+(calm?0:recoil*.18),1);
}
scene.add(cannon);
const aim = V(0, 6, -14);
let recoil = 0;
let paint = 0;

// ---------- Хмурые тучки ----------
const glooms = [];
function makeGloom(scale = 1) {
  const g = new T.Group(),
    body = mat(GREY.clone(), { roughness: 0.55 });
  for (const [x, y, z, sx, sy, sz] of [
    [0,0,0,1.06,0.68,0.73], [0.83,-0.10,0.02,0.62,0.49,0.51], [-0.83,-0.09,0,0.64,0.5,0.51],
    [0.48,0.45,-0.04,0.58,0.6,0.52], [-0.44,0.43,-0.02,0.63,0.53,0.53], [0.02,0.55,0.01,0.6,0.65,0.55],
  ]) g.add(at(part(GEO.ball, body, sx, sy, sz), x, y, z));
  const face = new T.Group();
  face.position.z = 0.73;
  const eyes = new T.Group(), happyEyes = new T.Group(), brows = new T.Group();
  for (const side of [-1, 1]) {
    const x = side * 0.27;
    eyes.add(at(part(GEO.ball, cream, 0.17, 0.21, 0.062), x, 0.12, 0),
      at(part(GEO.ball, iris, 0.095, 0.13, 0.042), x - side * 0.01, 0.11, 0.049),
      at(part(GEO.ball, glint, 0.035), x - 0.032, 0.16, 0.081));
    const brow = at(part(GEO.ball, darkFace, 0.175, 0.048, 0.048), x, 0.35, -0.01);
    brow.rotation.z = side * 0.32;
    brows.add(brow);
    happyEyes.add(at(new T.Mesh(GEO.frown, darkFace), x, 0.13, 0.042));
  }
  happyEyes.visible = false;
  const mouth = at(new T.Mesh(GEO.frown, darkFace), 0, -0.33, 0);
  const happyMouth = new T.Group();
  happyMouth.add(at(part(GEO.ball, darkFace, 0.23, 0.145, 0.034), 0, -0.18, 0.05),
    at(part(GEO.ball, red, 0.126, 0.05, 0.025), 0, -0.237, 0.081));
  happyMouth.visible = false;
  const cheeks = [-1, 1].map((side) =>
    at(part(GEO.ball, new T.MeshBasicMaterial({ color: "#ff7797", transparent: true, opacity: 0, depthWrite: false }), 0.15, 0.09, 0.036), side * 0.49, -0.13, -0.012));
  face.add(eyes, happyEyes, brows, mouth, happyMouth, ...cheeks);
  g.add(face);
  g.scale.setScalar(scale);
  return { g, body, mouth, cheeks, eyes, brows, happyEyes, happyMouth, scale };
}
function removeGloom(g) {
  scene.remove(g.g);
  g.body.dispose();
  g.cheeks.forEach((c) => c.material.dispose());
}
let W = 14; // полуширина неба на глубине, где летают тучки
function spawnGloom(intro = false) {
  const side = Math.random() < 0.5 ? -1 : 1,
    z = rand(-16, -5),
    k = (12 - z) / 26; // дальше — шире обзор
  const m = makeGloom(rand(1.2, 1.6));
  const o = {
    ...m,
    pos: V(intro ? side * W * k * 0.35 : side * (W * k + 3), intro ? 6.8 : rand(3.5, 10.5), z),
    vx: -side * (rand(1.6, 2.8) + day * 0.22),
    phase: rand(0, TAU),
    state: "sad",
    t: 0,
    hp: 1,
    boss: false,
    reach: W * k + 4,
  };
  m.g.position.copy(o.pos);
  scene.add(m.g);
  glooms.push(o);
}
function spawnBoss() {
  const m = makeGloom(3.4);
  const o = { ...m, pos: V(0, 22, -15), vx: 1.1, phase: 0, state: "sad", t: 0, hp: 10, boss: true, reach: 8 };
  m.g.position.copy(o.pos);
  scene.add(m.g);
  glooms.push(o);
  Sound.boss();
}

// ---------- Золотая звезда: тройной выстрел ----------
const starShape = new T.Shape();
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * TAU + Math.PI / 2,
    r = i % 2 ? 0.42 : 1;
  starShape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
}
const star = new T.Mesh(new T.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: false }), new T.MeshStandardMaterial({ color: "#ffd23f", emissive: "#ffb000", emissiveIntensity: 0.6, roughness: 0.3 }));
star.visible = false;
scene.add(star);
let starNext = 9,
  starDir = 1,
  tripleUntil = 0;

// ---------- Шарики краски и брызги ----------
const shots = [];
// Cosmetic paint ribbons follow the already-simulated projectile; collision and
// the colour applied to the cloud continue to use only the shot's original tint.
const WASH=112;
const paintRibbon=new T.InstancedMesh(new T.CapsuleGeometry(.51,.68,4,8),
  mat("#fff",{roughness:.27,metalness:.06}),WASH);
paintRibbon.frustumCulled=false; paintRibbon.count=0; scene.add(paintRibbon);
const droplets=Array.from({length:WASH},()=>({p:V(),dir:V(0,1,0),age:0,band:0,arc:0}));
const washMatrix=new T.Object3D(), washY=V(0,1,0),washZ=V(0,0,1),washS=V(),washC=new T.Color(),washCream=new T.Color("#ffeadf");
let paintCursor=0;
function trailPaint(s, goalDir){
  const sideways=washS.crossVectors(goalDir,washZ).normalize();
  if(sideways.lengthSq()<.001)sideways.set(1,0,0);
  const stack=[1,-1,0];
  const main=PAINTS.indexOf(s.color);
  for(let j=0;j<stack.length;j++){
    const d=droplets[paintCursor];paintCursor=(paintCursor+1)%WASH;
    const edge=stack[j];
    d.p.copy(s.mesh.position).addScaledVector(sideways,edge*.22+Math.sin(s.life*20+j)*.10);
    d.dir.copy(goalDir);d.age=.38+(.02*j);d.arc=edge;
    d.band=j===2?main:(main+j+2)%PAINTS.length;
  }
}
function drawPaint(dt){
  let k=0;
  for(const a of droplets){
    if(a.age<=0)continue;
    a.age-=dt;if(a.age<=0)continue;
    const f=Math.min(1,a.age/.38);
    washMatrix.position.copy(a.p);
    washMatrix.position.y+=.018+a.arc*(1-f)*.30;
    washMatrix.quaternion.setFromUnitVectors(washY,a.dir);
    washMatrix.scale.set(.18*f,.82*f,.17*f);
    washMatrix.updateMatrix();paintRibbon.setMatrixAt(k,washMatrix.matrix);
    paintRibbon.setColorAt(k,washC.set(PAINTS[Math.max(0,a.band)]).lerp(washCream,.18*(1-f)));
    k++;
  }
  paintRibbon.count=k;
  paintRibbon.instanceMatrix.needsUpdate=true;
  if(paintRibbon.instanceColor)paintRibbon.instanceColor.needsUpdate=true;
}
const SPARKS = 220;
const sparkMesh = new T.InstancedMesh(GEO.droplet, mat("#fff", { roughness: 0.27, emissive: "#634874", emissiveIntensity: 0.16 }), SPARKS);
sparkMesh.frustumCulled = false;
scene.add(sparkMesh);
const sparks = Array.from({ length: SPARKS }, () => ({ p: V(), v: V(), life: 0, max: 1, s: 0.1 }));
let sparkNext = 0;
const dummy = new T.Object3D(),
  tint = new T.Color();
function burst(p, colors, count, speed, size = 0.16) {
  for (let i = 0; i < count; i++) {
    const s = sparks[sparkNext];
    sparkMesh.setColorAt(sparkNext, tint.set(pick(colors)));
    sparkNext = (sparkNext + 1) % SPARKS;
    s.p.copy(p);
    s.v.set(rand(-1, 1), rand(-0.6, 1.2), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
    s.life = s.max = rand(0.5, 1.1);
    s.s = size * rand(0.6, 1.3);
  }
  sparkMesh.instanceColor.needsUpdate = true;
}

const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  tmp = V();
function fireAt(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  // щедрый прицел: берём тучку (или звезду), ближайшую к лучу пальца
  let target = null,
    best = Infinity;
  for (const g of glooms) {
    if (g.state !== "sad") continue;
    const d = Math.sqrt(ray.ray.distanceSqToPoint(g.pos)) / (g.scale * 1.9);
    if (d < 1 && d < best) (best = d), (target = g);
  }
  if (!target && star.visible && Math.sqrt(ray.ray.distanceSqToPoint(star.position)) < 2.4) target = "star";
  const point = target === "star" ? star.position.clone() : target ? target.pos.clone() : ray.ray.at(24, V());
  aim.copy(point);
  faceAim.set(clamp(ndc.x,-1,1),clamp(ndc.y,-1,1));
  const n = performance.now() < tripleUntil ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const color = PAINTS[paint];
    const mesh = part(GEO.ball, new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.3 }), 0.3);
    muzzle.getWorldPosition(mesh.position);
    if (!calm) burst(mesh.position, [color, "#fff5ca"], 5, 2.8, 0.12);
    scene.add(mesh);
    // лишние шарики тройного выстрела летят в соседние тучки
    let t = target;
    if (i > 0) t = glooms.filter((g) => g.state === "sad" && g !== target && !shots.some((s) => s.target === g))[i - 1] || null;
    shots.push({ mesh, target: t, point: i === 0 ? point : point.clone().add(V((i === 1 ? -1 : 1) * 4, rand(-1, 2), 0)), color, life: 0, nextTrail: 0 });
    paint = (paint + 1) % PAINTS.length;
  }
  tankMat.color.set(PAINTS[paint]);
  tankMat.emissive.set(PAINTS[paint]);
  recoil = 1;
  Sound.shoot();
  el("hand").hidden = true;
}

// ---------- Ход игры ----------
let day = 0,
  rainbows = 0,
  arc = 0, // сколько дуг уже горит
  painted = 0, // раскрашено тучек для текущей дуги
  bossOut = false,
  party = 0, // праздник после победы, секунд осталось
  spawnIn = 0.5;
const need = () => Math.min(10, 6 + day);

function save() {
  localStorage.setItem(SAVE, JSON.stringify({ day, rainbows }));
}
function lightArc() {
  arc++;
  painted = 0;
  Sound.arc();
  const a = arcs[arc - 1];
  burst(V(0, 14, -30), [PAINTS[arc - 1], "#ffffff"], 30, 9, 0.4);
  a.pop = 1;
  if (arc === ARCS) {
    // радуга собрана: праздник, потом новый серый день
    rainbows++;
    day++;
    el("stars-n").textContent = rainbows;
    party = 6;
    Sound.win();
    save();
  }
}
function onPainted(g, color) {
  faceJoy = 1;
  g.state = "happy";
  g.t = 0;
  g.color = new T.Color(color);
  g.eyes.visible = g.brows.visible = g.mouth.visible = false;
  g.happyEyes.visible = g.happyMouth.visible = true;
  Sound.hit();
  burst(g.pos, [color, "#ffffff", "#fff3a0"], g.boss ? 60 : 16, g.boss ? 10 : 5, g.boss ? 0.35 : 0.18);
  if (g.boss) {
    bossOut = false;
    lightArc();
  } else if (arc < ARCS - 1) {
    painted++;
    if (painted >= need()) lightArc();
  }
}
function hitGloom(g, color) {
  if (g.state !== "sad") return;
  g.hp--;
  g.shake = 1;
  if (g.hp <= 0) return onPainted(g, color);
  // Большая Хмурь раскрашивается по кусочку
  Sound.bossHit();
  burst(g.pos, [color, "#ffffff"], 14, 6, 0.25);
  g.body.color.lerp(tint.set(color), 0.12);
  g.g.scale.setScalar(g.scale * (0.86 + 0.14 * (g.hp / 10)));
}

// ---------- Палец: коснулся — выстрел, держишь — очередь ----------
let finger = null,
  auto = 0;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  fireAt(e.clientX, e.clientY);
  auto = 0.24;
});
canvas.addEventListener("pointermove", (e) => {
  if (finger && e.pointerId === finger.id) (finger.x = e.clientX), (finger.y = e.clientY);
});
const lift = (e) => finger && e.pointerId === finger.id && (finger = null);
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);
el("sound").textContent = Sound.on ? "🔊" : "🔇";
el("sound").addEventListener("click", () => (el("sound").textContent = Sound.toggle() ? "🔊" : "🔇"));

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // на узком экране камера смотрит шире, чтобы радуга и тучки помещались
  camera.fov = camera.aspect < 1 ? 78 : 55;
  camera.updateProjectionMatrix();
  W = Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * 26;
}
addEventListener("resize", resize);

// ---------- Кадр ----------
let last = 0;
const look = V(), handAt = V();
const hand = el("hand");
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000 || 0);
  last = ms;
  const t = ms / 1000;
  waterfallTime.value=calm?0:t;
  for (const { stripe, h, phase } of falls) stripe.position.y = h * (0.53 - ((phase + (calm ? 0 : t * 0.72)) % 1) * 0.54);

  // мир расцветает вместе с радугой
  const want = party > 0 ? 1 : (arc + (arc < ARCS - 1 ? painted / need() : 0)) / ARCS;
  colorness += (want - colorness) * Math.min(1, dt * 2);
  applyColorness();
  meadowPaint.forEach((p,i)=>{
    const goal=i<arc?1:0;
    p.k=calm?goal:p.k+(goal-p.k)*Math.min(1,dt*4.4);
    p.g.visible=p.k>.035;
    p.g.scale.set(.32+p.k*.68,1,.32+p.k*.68);
  });
  arcs.forEach((a, i) => {
    const k = i < arc ? 1 : i === arc && arc < ARCS - 1 ? (painted / need()) * 0.6 : 0;
    a.lit += (k - a.lit) * Math.min(1, dt * 4);
    a.mat.color.copy(GREY).lerp(a.color, a.lit);
    a.mat.opacity = 0.19 + a.lit * 0.79;
    a.mat.emissiveIntensity = a.lit * 0.58;
    a.pop = (a.pop || 0) * Math.pow(0.03, dt);
    a.mesh.scale.setScalar(1 + a.pop * 0.06 + (party > 0 && !calm ? Math.sin(t * 6 + i) * 0.012 : 0));
  });

  // праздник: салют, потом новый день
  if (party > 0) {
    party -= dt;
    if (Math.random() < dt * 5) burst(V(rand(-14, 14), rand(6, 16), rand(-26, -12)), [pick(PAINTS), pick(PAINTS), "#ffffff"], 26, 8, 0.3);
    if (party <= 0) {
      arc = 0;
      painted = 0;
    }
  }

  // новые тучки
  spawnIn -= dt;
  const sad = glooms.filter((g) => g.state === "sad" && !g.boss).length;
  if (party <= 0 && spawnIn <= 0 && sad < (bossOut ? 3 : 6)) {
    spawnGloom();
    spawnIn = rand(0.7, 1.4);
  }
  if (party <= 0 && arc === ARCS - 1 && !bossOut && !glooms.some((g) => g.boss)) {
    bossOut = true;
    spawnBoss();
  }

  for (let i = glooms.length - 1; i >= 0; i--) {
    const g = glooms[i];
    g.t += dt;
    g.shake = (g.shake || 0) * Math.pow(0.01, dt);
    if (g.state === "sad") {
      if (g.boss) {
        // Большая Хмурь спускается и качается посреди неба
        g.pos.y += (9 - g.pos.y) * Math.min(1, dt * 0.8);
        g.pos.x = Math.sin(t * 0.5) * 6;
      } else {
        g.pos.x += g.vx * dt;
        if (Math.abs(g.pos.x) > g.reach && Math.sign(g.pos.x) === Math.sign(g.vx)) {
          removeGloom(g);
          glooms.splice(i, 1);
          continue;
        }
      }
      g.g.position.copy(g.pos);
      g.g.position.y += calm ? 0 : Math.sin(t * 1.6 + g.phase) * 0.35;
      g.g.position.x += Math.sin(t * 40) * 0.25 * g.shake;
      g.g.rotation.z = calm ? 0 : Math.sin(t * 1.1 + g.phase) * 0.06;
      g.eyes.scale.y = calm ? 1 : 1 - 0.85 * Math.max(0, Math.sin(t * 1.4 + g.phase)) ** 44;
    } else {
      // раскрашенная: вспыхивает цветом, улыбается и весело улетает вверх
      const k = Math.min(1, g.t / 0.25);
      g.body.color.lerp(g.color, k);
      g.body.emissive.copy(g.color);
      g.body.emissiveIntensity = 0.18 + (calm ? 0 : 0.26 * (1 - k));
      g.cheeks.forEach((c) => (c.material.opacity = k));
      const pop = 1 + Math.sin(Math.min(1, g.t / 0.35) * Math.PI) * 0.35;
      g.pos.y += dt * (1.5 + g.t * 3);
      g.g.position.copy(g.pos);
      g.g.rotation.z = calm ? 0 : Math.sin(g.t * 9) * 0.35;
      const fade = clamp((g.boss ? 3 : 2) - g.t, 0, 1);
      g.g.scale.setScalar(Math.max(0.001, g.scale * pop * fade));
      if (Math.random() < dt * 10) burst(g.pos, [g.color.getStyle(), "#ffffff"], 1, 2, 0.12);
      if (fade <= 0) {
        removeGloom(g);
        glooms.splice(i, 1);
      }
    }
  }

  // звезда пролетает раз в какое-то время
  starNext -= dt;
  if (!star.visible && starNext <= 0 && party <= 0) {
    star.visible = true;
    starDir = Math.random() < 0.5 ? -1 : 1;
    star.position.set(-starDir * (W * 0.8), rand(8, 11), -10);
  }
  if (star.visible) {
    star.position.x += starDir * 7 * dt;
    star.position.y += Math.sin(t * 3) * dt * 1.5;
    star.rotation.z = t * 3;
    star.rotation.y = Math.sin(t * 2) * 0.5;
    if (Math.abs(star.position.x) > W) (star.visible = false), (starNext = rand(12, 20));
  }
  el("power").hidden = ms > tripleUntil;

  // шарики краски: летят к своей тучке и не промахиваются
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life += dt;
    const goal = s.target === "star" ? star.position : s.target && s.target.state === "sad" ? s.target.pos : s.point;
    tmp.copy(goal).sub(s.mesh.position);
    const dist = tmp.length(),
      step = 46 * dt;
    const r = s.target === "star" ? 1.2 : s.target && s.target !== "star" ? s.target.scale * 0.9 : 0.5;
    if (dist < step + r || s.life > 2) {
      if (s.target === "star" && star.visible) {
        star.visible = false;
        starNext = rand(14, 22);
        tripleUntil = ms + 7000;
        Sound.star();
        burst(star.position, ["#ffd23f", "#ffffff", "#ff9a3c"], 40, 9, 0.25);
      } else if (s.target && s.target !== "star" && s.target.state === "sad") hitGloom(s.target, s.color);
      else {
        burst(s.mesh.position, [s.color], 8, 4, 0.2);
        Sound.miss();
      }
      scene.remove(s.mesh);
      s.mesh.material.dispose();
      shots.splice(i, 1);
      continue;
    }
    s.mesh.position.addScaledVector(tmp.normalize(), step);
    s.mesh.scale.setScalar(0.3 * (1 + (calm ? 0 : Math.sin(s.life * 40) * 0.12)));
    if (!calm && ms >= s.nextTrail) {
      burst(s.mesh.position, [s.color, "#fff8d5"], 3, 1.9, 0.135);
      trailPaint(s,tmp);
      s.nextTrail = ms + 23;
    }
  }

  // держишь палец — очередь
  if (finger) {
    auto -= dt;
    if (auto <= 0) {
      fireAt(finger.x, finger.y);
      auto = 0.2;
    }
  }

  // пушка поворачивается к цели и отдаёт назад при выстреле
  look.lerp(aim, Math.min(1, dt * 14));
  barrelPivot.lookAt(look);
  recoil *= Math.pow(0.002, dt);
  animateFace(t,dt,recoil);
  barrel.position.z = calm ? 0 : -recoil * 0.45;
  for (let i = 0; i < wheelBadges.length; i++) {
    wheelBadges[i].rotation.z = calm ? 0 : recoil * .38 * (i ? 1 : -1);
  }
  cannon.rotation.z = calm ? 0 : -.052 * recoil;
  cannon.scale.setScalar(0.92 + (ms < tripleUntil && !calm ? Math.sin(t * 14) * 0.03 : 0));

  sparks.forEach((s, i) => {
    if (s.life > 0) {
      s.life -= dt;
      s.v.y -= 9 * dt;
      s.p.addScaledVector(s.v, dt);
    }
    dummy.position.copy(s.p);
    dummy.rotation.set(s.life * 6, s.life * 4, 0);
    const radius = s.life > 0 ? (s.life / s.max) * s.s : 0;
    dummy.scale.set(radius, radius * 1.7, radius);
    dummy.updateMatrix();
    sparkMesh.setMatrixAt(i, dummy.matrix);
  });
  sparkMesh.instanceMatrix.needsUpdate = true;
  drawPaint(dt);
  if (!hand.hidden && glooms[0]) {
    handAt.copy(glooms[0].g.position).project(camera);
    hand.style.left = `${clamp((handAt.x + 1) * 50, 5, 85)}%`;
    hand.style.top = `${clamp((1 - handAt.y) * 50 + 4, 12, 85)}%`;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

try {
  const d = JSON.parse(localStorage.getItem(SAVE) || "null");
  day = d?.day || 0;
  rainbows = d?.rainbows || 0;
} catch {}
el("stars-n").textContent = rainbows;
look.copy(aim);
resize();
spawnGloom(true);
applyColorness();
requestAnimationFrame(frame);
// для проверок из консоли и тестов
window.raduga = {
  state: () => ({ day, rainbows, arc, painted, terrainFlow:waterfallTime.value, puddles:meadowPaint.filter(p=>p.g.visible).length, need: need(), glooms: glooms.length, sad: glooms.filter((g) => g.state === "sad").length, boss: glooms.some((g) => g.boss), party, triple: performance.now() < tripleUntil }),
  // где на экране сейчас хмурые тучки (и звезда) — чтобы робот мог в них попасть
  targets: () =>
    glooms
      .filter((g) => g.state === "sad")
      .map((g) => {
        const p = g.g.position.clone().project(camera);
        return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, boss: g.boss };
      })
      .concat(star.visible ? [(() => { const p = star.position.clone().project(camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, star: true }; })()] : []),
};
