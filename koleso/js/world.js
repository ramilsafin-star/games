// 3D «Колеса огоньков»: ночной парк аттракционов, колесо обозрения с кабинками,
// огоньки с мордочками на ободе, шарики, енотик Фоня с корзинкой, стрелка перед поворотом, салют.
// Логика (wheel.js) задаёт угол колеса θ(t) и места огоньков; здесь всё рисуется по тем же числам.
import * as T from "../vendor/three/three.module.min.js?v=8c79cf94";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=8c79cf94";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=8c79cf94";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=8c79cf94";
import { polish } from "./gfx.js?v=8c79cf94";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=8c79cf94";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=8c79cf94";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=8c79cf94";
import { RADIUS, CONTACT, FLIGHT } from "./wheel.js?v=8c79cf94";

const pie = Math.PI;
const CAROUSEL_ORB = new T.SphereGeometry(1, 10, 7).toNonIndexed();
// Bake each set of lacquered shapes into a single horse; only the ride's
// articulated motion needs per-frame transforms.
function carouselHorse(poses, materials) {
  const pos=[], normals=[], colors=[];
  const cp=new T.Vector3(),cn=new T.Vector3(),nm=new T.Matrix3(),p=new T.Object3D();
  const v=CAROUSEL_ORB.attributes.position,n=CAROUSEL_ORB.attributes.normal;
  for(const [x,y,z,sx,sy,sz,color,rz] of poses){
    p.position.set(x,y,z);p.scale.set(sx,sy,sz);p.rotation.z=rz;p.updateMatrix();
    nm.getNormalMatrix(p.matrix);
    for(let i=0;i<v.count;i++){
      cp.fromBufferAttribute(v,i).applyMatrix4(p.matrix);
      cn.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      pos.push(cp.x,cp.y,cp.z);normals.push(cn.x,cn.y,cn.z);
      colors.push(color.r,color.g,color.b);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  return new T.Mesh(geo,materials);
}
const D2R = pie / 180;
const clamp = T.MathUtils.clamp;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const metal = (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.3, ...extra });
const glowColor = (c, k = 2.2) => new T.Color(c).multiplyScalar(k);

// Цвета огоньков по порядку и оформление колёс
export const LIGHTS = ["#ffd84a", "#ff6fa8", "#7fe8ff", "#8dff8a", "#ffa04a", "#c79bff", "#ff5f6d", "#5fd0ff"];
const LOOKS = [
  { rim: "#ff6fa8", spoke: "#ffffff", cab: ["#ffba3f", "#ff519f", "#ffad30", "#ff78c7"], sky: ["#133f91", "#3359a3"] },
  { rim: "#3fb4ff", spoke: "#e8f6ff", cab: ["#ffd84a", "#ff6fa8", "#8dff8a", "#ffffff"], sky: ["#14306b", "#2f5aa0"] },
  { rim: "#ffa02e", spoke: "#fff4d8", cab: ["#7fe8ff", "#ff6fa8", "#c79bff", "#8dff8a"], sky: ["#22205a", "#6a3a7a"] },
  { rim: "#8dff8a", spoke: "#ffffff", cab: ["#ff6fa8", "#ffd84a", "#7fe8ff", "#ffa04a"], sky: ["#10285a", "#2a6a7a"] },
  { rim: "#c79bff", spoke: "#fff0ff", cab: ["#ffd84a", "#8dff8a", "#ff6fa8", "#7fe8ff"], sky: ["#1a1850", "#4a2a7a"] },
  { rim: "#ff5f6d", spoke: "#ffe8b0", cab: ["#ffd84a", "#7fe8ff", "#8dff8a", "#c79bff"], sky: ["#160f40", "#6a2a6a"] },
  { rim: "#83c2ff", spoke: "#ebf7ff", cab: ["#c79bff", "#7fe8ff", "#ffd84a", "#ffffff"], sky: ["#121d53", "#3e4687"] },
  { rim: "#65efe0", spoke: "#eafdfa", cab: ["#ff6fa8", "#a8ffa8", "#ffd84a", "#7fe8ff"], sky: ["#0d2851", "#375875"] },
  { rim: "#ffc350", spoke: "#fff7e0", cab: ["#ff6fa8", "#ffd84a", "#8dff8a", "#7fe8ff"], sky: ["#21134c", "#763c76"] },
];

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
  g.addColorStop(0.3, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
const glowSprite = (color, size, opacity = 0.9) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
};
// The plaza is built from shallow beveled stones, not a flat purple disc.
function layMoonlitPlaza() {
  const tiles = new T.Group();
  tiles.name = "Moonlit cobblestone plaza";
  const random = rng(9198);
  const texture = canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle="#ede1d9"; c.fillRect(0,0,w,h);
    for(let i=0;i<1150;i++){
      const x=random()*w,y=random()*h,s=.6+random()*3.5;
      c.fillStyle=i%3?"#8b7b9080":"#fff7e376";
      c.fillRect(x,y,s*1.6,s*.68);
    }
    const tone=c.createRadialGradient(w*.52,h*.46,w*.17,w*.50,h*.51,w*.68);
    tone.addColorStop(0,"#d6b7b300");tone.addColorStop(1,"#58496569");
    c.fillStyle=tone;c.fillRect(0,0,w,h);
  });
  const bases=["#77708b","#686585","#8b788f","#7c6d83","#92788d"].map(c=>new T.Color(c));
  const edge=["#af8e91","#997e97","#c49c97"].map(c=>new T.Color(c));
  const spots=[];
  const ax=8.99,az=6.38,rings=12;
  for(let ring=0;ring<rings;ring++){
    const r=(ring+.47)/rings,n=Math.max(6,Math.round(r*44)),turn=ring*.764;
    for(let j=0;j<n;j++){
      const a=j/n*pie*2+turn+(random()-.5)*.045;
      const vx=Math.sin(a)*ax, vz=Math.cos(a)*az;
      const span=Math.hypot(vx,vz)*pie*2*r/n;
      spots.push({
        x:Math.cos(a)*ax*r, z:Math.sin(a)*az*r, y:.019+(random()-.5)*.027,
        a:Math.atan2(-vz,-vx), span:span*(.88+random()*.045),
        depth:.39 + (.06*random()), tint:ring===rings-1?edge[j%3]:bases[(j+ring*3)%5],
      });
    }
  }
  const geo=new RoundedBoxGeometry(1,1,1,1,.16);
  const stone=new T.InstancedMesh(geo,new T.MeshStandardMaterial({map:texture,roughness:.72,metalness:.055}),spots.length);
  const m=new T.Object3D();
  for(let k=0;k<spots.length;k++){
    const s=spots[k];
    m.position.set(s.x,s.y,s.z);m.rotation.set(0,s.a,0);
    m.scale.set(s.span,.058,s.depth);m.updateMatrix();
    stone.setMatrixAt(k,m.matrix);
    stone.setColorAt(k,s.tint);
  }
  stone.receiveShadow=true;stone.computeBoundingSphere();tiles.add(stone);
  // Two mosaic rings beyond the launch mark. Colour only, no physical targets.
  for(const [r1,r2,c] of [[.885,.897,"#c0a796"],[.914,.922,"#b58fa1"]]){
    const band=new T.Mesh(new T.RingGeometry(r1,r2,80),new T.MeshStandardMaterial({color:c,roughness:.70,metalness:.15}));
    band.rotation.x=-pie/2;band.scale.set(ax,az,1);band.position.y=.056;
    band.receiveShadow=true;tiles.add(band);
  }
  return tiles;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Огонёк: светящийся шарик с мордочкой ----------
const BULB = new T.SphereGeometry(0.22, 22, 16);
const EYE = new T.SphereGeometry(0.035, 10, 8);
const EYE_MAT = new T.MeshBasicMaterial({ color: "#2a1a30" });
const SMILE = new T.TorusGeometry(0.06, 0.014, 6, 14, pie);
const SHINE = new T.SphereGeometry(0.012, 6, 4);
const SHINE_MAT = new T.MeshBasicMaterial({ color: "#ffffff" });
const SHARED_GEOMETRIES = new Set([BULB, EYE, SMILE, SHINE]);
const SHARED_MATERIALS = new Set([EYE_MAT, SHINE_MAT]);
function ogonek(color) {
  const g = new T.Group();
  const bulb = new T.Mesh(BULB, new T.MeshStandardMaterial({ color, emissive: glowColor(color, 1.25), roughness: 0.3, toneMapped: false }));
  g.add(bulb);
  for (const s of [-1, 1]) {
    const e = new T.Mesh(EYE, EYE_MAT);
    e.position.set(s * 0.075, 0.04, 0.2);
    g.add(e);
    const shine = new T.Mesh(SHINE, SHINE_MAT);
    shine.position.set(s * 0.075 + 0.012, 0.055, 0.225);
    g.add(shine);
  }
  const smile = new T.Mesh(SMILE, EYE_MAT);
  smile.rotation.z = pie;
  smile.position.set(0, -0.035, 0.205);
  g.add(smile);
  const halo = glowSprite(color, 1.3, 0.75);
  g.add(halo);
  return { g, bulb, halo };
}

// ---------- Енотик Фоня с корзинкой ----------
function raccoon() {
  const g = new T.Group();
  const hair = canvasTexture(128, 64, (ctx,w,h) => {
    ctx.fillStyle="#b6b6b6"; ctx.fillRect(0,0,w,h); const r=rng(90);
    for(let i=0;i<870;i++){const x=r()*w,y=r()*h, v=Math.round(100+r()*145);
      ctx.strokeStyle=`rgb(${v},${v},${v})`;ctx.lineWidth=0.6+r()*0.5;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+2,y+2,x+3.4,y+4.0);ctx.stroke();}
  });
  const fur = {roughness:0.83,bumpMap:hair,bumpScale:0.015};
  const grey = matte("#827d8c",fur), dark=matte("#2a2538",fur), light=matte("#f7e6d9",fur);
  const gold = metal("#b57928",{roughness:0.34}), leather=matte("#703626"), red=matte("#b82c42",{roughness:.7});
  const lens=glossy("#82b9ff",{roughness:.19,metalness:.27,emissive:"#375a9f",emissiveIntensity:.23});
  const sphere = (r,mat,x,y,z,sx=1,sy=1,sz=1) => {
    const m=new T.Mesh(new T.SphereGeometry(r,16,12),mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
  };
  const body = new T.Group();
  g.add(body);
  const torso = new T.Mesh(new T.SphereGeometry(0.42, 22, 16), grey);
  torso.scale.set(1, 1.1, 0.9);
  torso.position.y = 0.5;
  body.add(torso);
  const belly = new T.Mesh(new T.SphereGeometry(0.28, 18, 12), light);
  belly.scale.set(1, 1.15, 0.6);
  belly.position.set(0, 0.45, 0.25);
  body.add(belly);
  const head = new T.Group();
  head.position.set(0, 1.12, 0.05);
  body.add(head);
  const skull = new T.Mesh(new T.SphereGeometry(0.36, 22, 16), grey);
  skull.scale.set(1.12, 0.95, 1);
  head.add(skull);
  // Short, swept cheek tufts break the smooth outline without touching eyes
  // or goggles. One instanced mesh follows the same animated head.
  const fibers = new T.ConeGeometry(1,1,5,2,true);
  const points = fibers.attributes.position;
  const fiberColors = [];
  const low = new T.Color("#aaa2b2"), high = new T.Color("#e5d8d5"), shade = new T.Color();
  for (let i = 0; i < points.count; i++) {
    const y=points.getY(i), u=y+.5;
    points.setX(i,points.getX(i)+.32*u*u);
    points.setZ(i,points.getZ(i)+.47*u*u);
    shade.copy(low).lerp(high,u);
    fiberColors.push(shade.r,shade.g,shade.b);
  }
  fibers.computeVertexNormals();
  fibers.setAttribute("color",new T.Float32BufferAttribute(fiberColors,3));
  const furTufts=new T.InstancedMesh(fibers,matte("#fff8ed",{vertexColors:true,side:T.DoubleSide}),72);
  furTufts.name="Fonya swept cheek fur";
  const tuftPose=new T.Object3D(), tuftUp=new T.Vector3(0,1,0), tuftDir=new T.Vector3();
  const tuftColor=new T.Color(), variation=rng(5907);
  for (let side of [-1,1]) for (let i=0;i<36;i++) {
    const row=Math.floor(i/9), col=i%9, az=.036+col*.067+variation()*.033;
    const dy=-.183+row*.067+(variation()-.5)*.037;
    const ring=Math.sqrt(1-(dy/.342)**2);
    tuftDir.set(side*(.88+row*.024),-.25-row*.047,(az-.22)*.8).normalize();
    const length=.047+variation()*.036+(row===0?.013:0);
    tuftPose.position.set(side*.403*ring*Math.cos(az),dy,.36*ring*Math.sin(az));
    tuftPose.position.addScaledVector(tuftDir,length*.19);
    tuftPose.quaternion.setFromUnitVectors(tuftUp,tuftDir);
    tuftPose.scale.set(.013+variation()*.006,length,.009+variation()*.006);
    tuftPose.updateMatrix();
    const id=(side<0?0:36)+i;
    furTufts.setMatrixAt(id,tuftPose.matrix);
    tuftColor.set(row<2?"#d0bcc2":"#9a8ba2").multiplyScalar(.86+variation()*.17);
    furTufts.setColorAt(id,tuftColor);
  }
  furTufts.computeBoundingSphere();
  head.add(furTufts);
  // Маска
  for(const side of [-1,1]){
    const mask=sphere(.186,dark,side*.164,.038,.257,1.10,.72,.56);
    mask.rotation.z=side*.28;head.add(mask);
  }
  head.add(sphere(.135,light,0,.078,.304,.35,1.40,.58));
  const muzzle = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), light);
  muzzle.scale.set(1.2, 0.8, 0.9);
  muzzle.position.set(0, -0.11, 0.27);
  head.add(muzzle);
  const nose = new T.Mesh(new T.SphereGeometry(0.055, 12, 8), glossy("#20161e"));
  nose.position.set(0, -0.07, 0.42);
  head.add(nose);
  const smile=sphere(.105,matte("#40263b"),0,-.165,.365,.83,.57,.27);
  const tongue=sphere(.034,matte("#e88596"),0,-.181,.389,1.22,.58,.34);
  head.add(smile,tongue);
  for(const s of [-1,1]) {
    const rim=new T.Mesh(new T.TorusGeometry(.096,.018,8,24),gold);
    rim.position.set(s*.109,.305,.282);rim.rotation.x=-.30;rim.rotation.z=s*.16;
    head.add(rim,sphere(.09,lens,s*.109,.308,.28,1,.97,.45));
    const strap = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(s*.17,.284,.272),new T.Vector3(s*.296,.258,.175),new T.Vector3(s*.325,.235,-.11)
    ]),11,.024,6,false),leather);
    head.add(strap);
  }
  const knot=sphere(.14,red,-.18,.79,.22,1,.77,.71);
  const collar=new T.Mesh(new T.TorusGeometry(.24,.062,9,25),red);
  collar.position.set(0,.81,.053);collar.rotation.x=pie/2-.17;collar.scale.set(1.08,.91,1);
  body.add(collar,knot);
  const scarf=new T.Group();scarf.position.set(-.23,.8,.14);
  for(const [w,l,z] of [[.145,.51,.10],[.11,.40,-.044]]){
    const sh=new T.Shape();sh.moveTo(0,w*.5);sh.bezierCurveTo(-l*.39,.17,-l*.66,-.13,-l,-.028);
    sh.lineTo(-l*.79,-w*.58);sh.bezierCurveTo(-l*.53,-.067,-l*.31,-.106,0,-w*.47);sh.closePath();
    const m=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.027,bevelEnabled:true,bevelThickness:.012,bevelSize:.014,bevelSegments:2,curveSegments:9}),red);
    m.position.z=z; scarf.add(m);
  }
  body.add(scarf);
  for (const s of [-1, 1]) {
    const eye = sphere(.079,glossy("#fff8ef",{roughness:.25}),s*.146,.065,.341,1,1.15,.66);
    head.add(eye);
    const iris = sphere(.052,glossy("#9b6125"),s*.146+.009,.069,.389,1,1.12,.34);
    head.add(iris);
    const pupil = sphere(.036,glossy("#1c1323"),s*.146+.008,.069,.406,1,1.1,.42);
    head.add(pupil);
    const shine = new T.Mesh(SHINE, SHINE_MAT);
    shine.position.set(s * 0.146 - 0.007, 0.091, 0.419);
    head.add(shine);
    (head.userData.eyes ||= []).push(eye, iris, pupil, shine);
    const ear = new T.Mesh(new T.ConeGeometry(0.12, 0.2, 14), grey);
    ear.position.set(s * 0.26, 0.3, -0.02);
    ear.rotation.z = -s * 0.35;
    head.add(ear);
    (head.userData.ears ||= []).push(ear);
    const inner = new T.Mesh(new T.ConeGeometry(0.06, 0.12, 10), light);
    inner.position.set(s * 0.255, 0.29, 0.04);
    inner.rotation.z = -s * 0.35;
    head.add(inner);
    for(let j=-1;j<2;j++){
      const wh = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
        new T.Vector3(s*.126,-.105,.406),new T.Vector3(s*.248,-.097+j*.025,.395),new T.Vector3(s*.355,-.092+j*.053,.327)
      ]),8,.0036,4,false),light);head.add(wh);
    }
    const cheek = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), matte("#ffa6c0"));
    cheek.scale.set(1, 0.6, 0.4);
    cheek.position.set(s * 0.24, -0.08, 0.27);
    head.add(cheek);
  }
  // Полосатый хвост
  const tail = new T.Group();
  const tailCurve = new T.CatmullRomCurve3([[0,0,0],[-.28,.08,-.13],[-.54,.20,-.23],[-.72,.38,-.20],[-.80,.55,-.12]].map(v=>new T.Vector3(...v)));
  const tailGeo=new T.TubeGeometry(tailCurve,40,.16,10,false);
  const tv=tailGeo.attributes.position, vc=[], mid=new T.Vector3();
  const greyC=new T.Color("#a49aad"), darkC=new T.Color("#3e3348");
  for(let i=0;i<tv.count;i++){
    const u=Math.floor(i/11)/40;
    tailCurve.getPointAt(u,mid);
    const rad=.52+Math.sin(u*pie)*.63+(1-u)*.13;
    tv.setXYZ(i,mid.x+(tv.getX(i)-mid.x)*rad,mid.y+(tv.getY(i)-mid.y)*rad,mid.z+(tv.getZ(i)-mid.z)*rad);
    const stripe=T.MathUtils.smoothstep(Math.sin(u*pie*8+.35),-.33,.35), c=greyC.clone().lerp(darkC,stripe);
    vc.push(c.r,c.g,c.b);
  }
  tv.needsUpdate=true;tailGeo.setAttribute("color",new T.Float32BufferAttribute(vc,3));tailGeo.computeVertexNormals();
  tail.position.set(-.24,.23,-.19);
  tail.add(new T.Mesh(tailGeo,matte("#ffffff",{...fur,vertexColors:true})),sphere(.078,grey,-.80,.55,-.12));
  body.add(tail);
  // Лапки держат корзинку перед собой
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(s * 0.36, 0.72, 0.12);
    const a = new T.Mesh(new T.CapsuleGeometry(0.08, 0.28, 6, 10), grey);
    a.position.y = -0.18;
    arm.add(a);
    const paw = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), dark);
    paw.position.y = -0.36;
    arm.add(paw);
    arm.rotation.x = -0.9;
    arm.rotation.z = s * 0.35;
    body.add(arm);
    arms.push(arm);
  }
  for (const s of [-1, 1]) {
    const foot = new T.Mesh(new T.SphereGeometry(0.13, 12, 8), dark);
    foot.scale.set(1, 0.55, 1.3);
    foot.position.set(s * 0.2, 0.06, 0.08);
    body.add(foot);
  }
  // Корзинка
  const basket = new T.Group();
  const weave = canvasTexture(128, 64, (x, w, h) => {
    x.fillStyle = "#c8864a";
    x.fillRect(0, 0, w, h);
    x.strokeStyle = "#8a5428";
    x.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      x.beginPath();
      x.moveTo(0, i * 8);
      x.lineTo(w, i * 8);
      x.stroke();
    }
    for (let i = 0; i < 16; i++) {
      x.beginPath();
      x.moveTo(i * 8 + ((i % 2) * 4), 0);
      x.lineTo(i * 8 + ((i % 2) * 4), h);
      x.stroke();
    }
  });
  weave.wrapS = T.RepeatWrapping;
  weave.repeat.set(3, 1);
  const pot = new T.Mesh(new T.CylinderGeometry(0.42, 0.32, 0.36, 24, 1, true), new T.MeshStandardMaterial({ map: weave, roughness: 0.9, side: T.DoubleSide }));
  basket.add(pot);
  const bottom = new T.Mesh(new T.CircleGeometry(0.32, 20), matte("#8a5428"));
  bottom.rotation.x = -pie / 2;
  bottom.position.y = -0.17;
  basket.add(bottom);
  const lip = new T.Mesh(new T.TorusGeometry(0.42, 0.04, 8, 28), matte("#a86a38"));
  lip.rotation.x = pie / 2;
  lip.position.y = 0.18;
  basket.add(lip);
  basket.position.set(0, 0.62, 0.62);
  g.add(basket);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return { g, body, head, arms, basket, tail, scarf };
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();
    this.scene.fog = new T.Fog(0x2a2a6a, 30, 70);
    this.camera = new T.PerspectiveCamera(45, 1, 0.1, 200);
    this.hemi = new T.HemisphereLight(0xb8c8ff, 0x2a3050, 0.9);
    this.scene.add(this.hemi);
    this.moon = new T.DirectionalLight(0xcfe0ff, 1.1);
    this.moon.position.set(-6, 14, 10);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    Object.assign(this.moon.shadow.camera, { left: -10, right: 10, top: 12, bottom: -3, near: 1, far: 40 });
    this.scene.add(this.moon);
    // Тёплый свет от колеса — разгорается вместе с огоньками
    this.wheelLight = new T.PointLight(0xffc870, 0, 18, 1.6);
    this.scene.add(this.wheelLight);
    this.glowUnder = { value: 0 };
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.85, 0.5, 0.95);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer);
    this.glow = { on: true, slow: 0, seen: 0 };
    this.makeParticles();
    this.buildPark();
    this.levelGroup = new T.Group();
    this.scene.add(this.levelGroup);
    this.fox = raccoon();
    this.fox.g.position.set(0, 0, 0.2);
    this.fox.g.scale.setScalar(1.6);
    // Откуда вылетает огонёк — над корзинкой енотика
    this.launchPos = new T.Vector3(0, 0.62 * 1.25 + 0.42, 0.2 + 0.62 * 1.25);
    this.scene.add(this.fox.g);
    // Огоньки в корзинке и тот, что летит
    this.basketBalls = [];
    for (let k = 0; k < 6; k++) {
      const o = ogonek(LIGHTS[k % LIGHTS.length]);
      o.g.scale.setScalar(0.62);
      o.halo.visible = false;
      this.fox.basket.add(o.g);
      o.g.position.set(((k % 3) - 1) * 0.2, 0.1 + Math.floor(k / 3) * 0.08, (Math.floor(k / 3) - 0.5) * 0.14);
      this.basketBalls.push(o);
    }
    this.flyer = ogonek(LIGHTS[0]);
    this.scene.add(this.flyer.g);
    this.flyer.g.visible = false;
    this.cam = { y: 4, dist: 14 };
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
    this.R = RADIUS.small;
    this.H = RADIUS.small + 3.4;
    this.resize();
    this.onFrame = null;
    this.last = 0;
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }
  tween(seconds, update) {
    return new Promise((done) => this.tweens.push({ at: this.time, dur: this.motion.matches ? seconds * 0.5 : seconds, update, done }));
  }
  // Камера спереди: видно всё колесо с шариками, енотика и корзинку
  fitCamera() {
    const cam = this.camera,
      R = this.R,
      H = this.H;
    const top = H + R + 1.5,
      bottom = -0.2,
      half = R + 1.5;
    const pts = [new T.Vector3(0, top, 0), new T.Vector3(0, bottom, 0.8), new T.Vector3(-half, H, 0), new T.Vector3(half, H, 0)];
    const staging = T.MathUtils.smoothstep(cam.aspect, .68, 1.18);
    if(this.fox) {
      this.fox.g.position.set(-2.59*staging,0,0.2+1.80*staging);
      this.fox.g.rotation.y = .26*staging;
      const size=1.48 + .74*staging;
      this.fox.g.scale.setScalar(size);
      this.launchPos.set(this.fox.g.position.x+.15*staging, .62*size+.43, this.fox.g.position.z+.62*size);
      pts.push(new T.Vector3(this.fox.g.position.x-size*.68,.18,this.fox.g.position.z+.3));
    }
    const v = new T.Vector3();
    const fits = (cy, dist) => {
      cam.position.set(0, cy + dist * 0.12, dist);
      cam.lookAt(0, cy, 0);
      cam.updateMatrixWorld();
      return pts.every((p) => {
        v.copy(p).project(cam);
        return Math.abs(v.x) <= 0.94 && v.y >= -0.9 && v.y <= 0.72;
      });
    };
    let best = null;
    for (let cy = H * 0.3; cy <= H * 1.1; cy += 0.1) {
      let lo = 4,
        hi = 80;
      if (!fits(cy, hi)) continue;
      for (let k = 0; k < 22; k++) {
        const m = (lo + hi) / 2;
        fits(cy, m) ? (hi = m) : (lo = m);
      }
      if (!best || hi < best.dist) best = { cy, dist: hi };
    }
    best = best || { cy: H * 0.6, dist: 16 };
    this.cam.y = best.cy;
    this.cam.dist = best.dist * 1.02;
    this.scene.fog.near = this.cam.dist + 6;
    this.scene.fog.far = this.cam.dist + 45;
  }
  // ---------- Парк вокруг ----------
  buildPark() {
    const S = this.scene;
    const R = rng(11);
    // Небо: градиент, звёзды, луна
    this.sky = new T.Mesh(
      new T.SphereGeometry(120, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new T.Color("#1b2a6b") }, bottom: { value: new T.Color("#5b3a8a") } },
        vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float h = clamp(normalize(p).y * 1.6 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }",
      }),
    );
    S.add(this.sky);
    const n = 260,
      pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = R() * pie * 2,
        e = 0.12 + R() * 1.1;
      pos.set([Math.cos(a) * Math.cos(e) * 100, Math.sin(e) * 100, Math.sin(a) * Math.cos(e) * 100 - 20], i * 3);
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute("position", new T.BufferAttribute(pos, 3));
    this.starsField = new T.Points(sg, new T.PointsMaterial({ color: new T.Color(1.8, 1.8, 1.6), size: 0.6, sizeAttenuation: true, toneMapped: false, fog: false }));
    S.add(this.starsField);
    const moon = new T.Mesh(new T.SphereGeometry(2.45, 28, 18), new T.MeshBasicMaterial({
      color:new T.Color(1.3,1.55,1.92),toneMapped:false,fog:false,
      map:canvasTexture(192,96,(ctx,w,h)=>{
        const craters=rng(43);ctx.fillStyle="#e5f1ff";ctx.fillRect(0,0,w,h);
        for(let i=0;i<85;i++){const x=craters()*w,y=craters()*h,r=2+craters()*12;
          const g=ctx.createRadialGradient(x-.1*r,y-.16*r,.1*r,x,y,r);g.addColorStop(0,"#6178a273");g.addColorStop(.71,"#758bb735");g.addColorStop(1,"#b7dafa00");ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);}
      })
    }));
    moon.position.set(-19, 18.5, -63);
    S.add(moon);
    const mg = glowSprite("#8fbbff", 14, 0.32);
    mg.material.fog = false;
    mg.position.copy(moon.position);
    S.add(mg);
    // Земля: трава и дорожка
    const ground = new T.Mesh(new T.CircleGeometry(70, 48), matte("#1f4a3a", { roughness: 0.95 }));
    ground.rotation.x = -pie / 2;
    ground.receiveShadow = true;
    S.add(ground);
    const path = new T.Mesh(new T.CircleGeometry(6.5, 40), matte("#6a5a7a", { roughness: 0.9 }));
    path.rotation.x = -pie / 2;
    path.position.set(0, 0.01, 1.5);
    path.scale.set(1.4, 1, 1);
    path.receiveShadow = true;
    S.add(path);
    const paving = layMoonlitPlaza();
    paving.position.z=1.5;
    S.add(paving);
    const warmPool=canvasTexture(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,"#ffd791c8");
      g.addColorStop(.28,"#f9b86b88");
      g.addColorStop(1,"#e78e7100");
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    this.plazaGlow=new T.Mesh(new T.PlaneGeometry(8,6.9),new T.MeshBasicMaterial({
      map:warmPool,color:"#ffd5aa",depthWrite:false,transparent:true,opacity:.27,
      blending:T.AdditiveBlending,toneMapped:false,
    }));
    this.plazaGlow.position.set(0,.067,1.10);
    this.plazaGlow.rotation.x=-pie/2;
    S.add(this.plazaGlow);
    // Гирлянды по сторонам площади, позади колеса и вне зоны броска.
    const garland = new T.InstancedMesh(new T.SphereGeometry(0.13, 8, 6),
      new T.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), 48);
    const transform = new T.Matrix4();
    for (let i = 0; i < 48; i++) {
      const u = (i % 24) / 23;
      const z = i < 24 ? -9 : -17;
      garland.setMatrixAt(i, transform.makeTranslation((u - 0.5) * 29, 2.8 + 0.5 * (1 - Math.cos(u * pie * 8)), z));
      garland.setColorAt(i, new T.Color(["#ffd179", "#ffa771", "#ff8ab8"][i % 3]));
    }
    S.add(garland);
    // Холмы вдали
    for (let k = 0; k < 7; k++) {
      const h = new T.Mesh(new T.SphereGeometry(10 + R() * 8, 20, 12), matte("#1a3550"));
      h.scale.y = 0.35;
      h.position.set(-50 + k * 17, -1, -55 - R() * 10);
      S.add(h);
    }
    // Шатры, деревья с гирляндами, фонари, ограда — по бокам; «огни парка» загораются при победе
    this.parkLights = [];
    const tent = (x, z, c1, c2, s = 1) => {
      const g = new T.Group();
      const stripes = canvasTexture(256, 64, (x2, w, h) => {
        for (let i = 0; i < 8; i++) {
          x2.fillStyle = i % 2 ? c1 : c2;
          x2.fillRect((i * w) / 8, 0, w / 8, h);
        }
      });
      const base = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 1.6, 16, 1, true), new T.MeshStandardMaterial({ map: stripes, roughness: 0.8 }));
      base.position.y = 0.8;
      g.add(base);
      const roof = new T.Mesh(new T.ConeGeometry(1.9, 1.5, 16), new T.MeshStandardMaterial({ map: stripes, roughness: 0.8 }));
      roof.position.y = 2.35;
      g.add(roof);
      const flag = new T.Mesh(new T.ConeGeometry(0.15, 0.4, 3), glossy(c1));
      flag.rotation.z = -pie / 2;
      flag.position.set(0.2, 3.3, 0);
      g.add(flag);
      const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.5, 6), glossy("#ffffff"));
      pole.position.y = 3.2;
      g.add(pole);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * pie * 2;
        this.parkBulb(g, Math.cos(a) * 1.62, 1.6, Math.sin(a) * 1.62, LIGHTS[i % LIGHTS.length]);
      }
      g.position.set(x, 0, z);
      g.scale.setScalar(s);
      S.add(g);
    };
    const tree = (x, z, s = 1) => {
      const g = new T.Group();
      const trunk = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, 1.2, 8), matte("#4a3428"));
      trunk.position.y = 0.6;
      g.add(trunk);
      const crown = new T.Mesh(new T.IcosahedronGeometry(1.1, 2), matte(x<0?"#6f346e":"#4d426f", { flatShading: false }));
      crown.position.y = 1.9;
      g.add(crown);
      for(let j=0;j<7;j++){
        const a=j*2.39, m=new T.Mesh(new T.IcosahedronGeometry(.39+R()*.23,1),matte(j%2?"#7c3d71":"#63417d"));
        m.position.set(Math.sin(a)*.67,1.65+j*.14,Math.cos(a)*.73);g.add(m);
      }
      for (let i = 0; i < 7; i++) this.parkBulb(g, Math.cos(i * 0.9) * 0.9, 1.5 + (i % 3) * 0.35, Math.sin(i * 0.9) * 0.9 + 0.3, LIGHTS[(i + 3) % LIGHTS.length]);
      g.position.set(x, 0, z);
      g.scale.setScalar(s);
      S.add(g);
    };
    const post = (x, z) => {
      const g = new T.Group();
      const p = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 2.4, 8), metal("#2a2a40"));
      p.position.y = 1.2;
      g.add(p);
      this.parkBulb(g, 0, 2.5, 0, "#fff0c0", 0.2);
      g.position.set(x, 0, z);
      S.add(g);
    };
    const kiosk=(x,z,paint)=>{
      const g=new T.Group();g.name="lit-ticket-kiosk";g.position.set(x,0,z);g.rotation.y=(x<0?.16:-.16);S.add(g);
      const brass=metal("#d2a467"), body=matte(paint), wood=matte("#503b60");
      function put(geo,material,x,y,z){
        const o=new T.Mesh(geo,material);o.position.set(x,y,z);g.add(o);return o;
      }
      put(new T.BoxGeometry(2.42,1.67,1.32),body,0,.92,0);
      put(new T.BoxGeometry(2.53,.14,1.45),brass,0,.17,0);
      put(new T.BoxGeometry(2.59,.18,1.48),wood,0,1.77,0);
      put(new T.ConeGeometry(1.70,.69,4),body,0,2.18,0).rotation.y=pie*.25;
      put(new T.BoxGeometry(2.58,.11,1.48),brass,0,1.86,0);
      const top=new T.Shape();top.moveTo(-.77,0);top.lineTo(.77,0);top.lineTo(.77,.39);
      top.quadraticCurveTo(.76,.80,0,.84);top.quadraticCurveTo(-.76,.80,-.77,.39);top.closePath();
      const amber=new T.MeshBasicMaterial({color:glowColor("#ffd99c",1.17),toneMapped:false});
      put(new T.ShapeGeometry(top),amber,0,.69,.677);
      for(const x of [-.786,-.255,.255,.786])put(new T.BoxGeometry(.045,.76,.045),brass,x,1.02,.702);
      put(new T.BoxGeometry(1.63,.105,.18),brass,0,.686,.739);
      put(new T.BoxGeometry(1.53,.04,.05),brass,0,1.12,.706);
      const crown=put(new T.TorusGeometry(.24,.041,6,16),brass,0,2.49,.07);
      crown.rotation.y=.3;
      for(let j=0;j<7;j++)this.parkBulb(g,-1.055+j*.35,1.91,.73,j%2?"#ffd692":"#ffe6ab",.052);
      const puddle=canvasTexture(64,64,(ctx,w,h)=>{
        const glow=ctx.createRadialGradient(w/2,h/2,1,w/2,h/2,w*.5);
        glow.addColorStop(0,"#ffc46a74");glow.addColorStop(.55,"#eab36526");glow.addColorStop(1,"#eab36500");
        ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
      });
      const light=put(new T.PlaneGeometry(3.2,2.19),new T.MeshBasicMaterial({
        map:puddle,transparent:true,opacity:.63,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
      }),0,.029,1.17);light.rotation.x=-pie/2;
    };
    kiosk(-6.02,-4.32,"#824762");kiosk(6.31,-5.75,"#65588b");
    // The fair entrance sits behind the wheel and never participates in lamp timing.
    const gateway=new T.Group();
    gateway.name="fair-entry-arch";gateway.position.set(0,0,-1.63);
    S.add(gateway);
    const panel=metal("#a85a79",{roughness:.46}), trim=metal("#dda967",{roughness:.35});
    function entry(geo,material,x,y,z){
      const o=new T.Mesh(geo,material);o.position.set(x,y,z);gateway.add(o);return o;
    }
    entry(new T.TorusGeometry(1.225,.13,9,38,pie),panel,0,1.33,0);
    entry(new T.TorusGeometry(1.236,.051,8,38,pie),trim,0,1.33,.115);
    for(const side of [-1,1]){
      entry(new T.BoxGeometry(.265,1.28,.27),panel,side*1.225,.67,0);
      entry(new T.BoxGeometry(.40,.16,.41),trim,side*1.225,.15,.022);
      entry(new T.BoxGeometry(.058,.98,.085),trim,side*1.224,.715,.15);
      for(let j=0;j<4;j++) this.parkBulb(gateway,side*1.224,.48+j*.23,.208,"#ffcf88",.052);
    }
    for(let i=0;i<15;i++){
      const a=i/14*pie;
      this.parkBulb(gateway,Math.cos(a)*1.235,1.33+Math.sin(a)*1.235,.20,i%3?"#ffe290":"#ffbaab",.052);
    }
    entry(new T.BoxGeometry(2.94,.075,.75),panel,0,.026,.26);
    entry(new T.BoxGeometry(2.51,.091,.67),trim,0,.084,.144);
    entry(new T.BoxGeometry(2.18,.093,.37),panel,0,.124,-.083);
    const badge=new T.Shape();
    for(let i=0;i<10;i++){
      const radius=i%2?.089:.184,a=pie/2+i*pie/5;
      const x=Math.cos(a)*radius,y=Math.sin(a)*radius;
      if(i)badge.lineTo(x,y);else badge.moveTo(x,y);
    }
    badge.closePath();
    const entryStar=new T.Mesh(new T.ShapeGeometry(badge),new T.MeshBasicMaterial({color:glowColor("#ffd571",1.24),toneMapped:false}));
    entryStar.position.set(0,2.77,.16);
    gateway.add(entryStar);
    // Low flowers frame the pavement without covering the wheel or tap area.
    const beds=[[-6.3,4.6],[-4.9,5.75],[-7.2,2.4],[5.5,5.25],[6.9,3.8],[5.9,1.9]];
    const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),matte("#ffffff"),beds.length*11);
    const bloom=new T.InstancedMesh(new T.SphereGeometry(1,8,6),matte("#ffffff",{roughness:.72}),beds.length*35);
    const flowerDummy=new T.Object3D(), pigment=new T.Color();
    beds.forEach(([x,z],k)=>{
      for(let j=0;j<11;j++){
        const a=j*2.399963, r=Math.sqrt(j/10)*1.09;
        flowerDummy.position.set(x+Math.cos(a)*r,.26+.085*Math.cos(a*2),z+Math.sin(a)*r*.69);
        flowerDummy.scale.set(.55-j*.018,.27+j%3*.065,.43);
        flowerDummy.rotation.set(.16,a,0);flowerDummy.updateMatrix();
        canopy.setMatrixAt(k*11+j,flowerDummy.matrix);
        canopy.setColorAt(k*11+j,pigment.set(j%3?"#50804a":"#6d9856"));
      }
      for(let j=0;j<7;j++){
        const a=j*2.399963+k, r=Math.sqrt(j/7)*.98;
        const ex=x+Math.cos(a)*r,ey=.56+.07*Math.sin(a),ez=z+Math.sin(a)*r*.70;
        const tint=["#df80b7","#b696fd","#ff98c8","#f4a8cc"][(j+k)%4];
        for(let l=0;l<5;l++){
          const b=l*pie*.4+a;
          flowerDummy.position.set(ex+Math.cos(b)*.073,ey,ez+Math.sin(b)*.093);
          flowerDummy.scale.set(.095,.049,.063);
          flowerDummy.rotation.set(.08,-b,.14);flowerDummy.updateMatrix();
          bloom.setMatrixAt(k*35+j*5+l,flowerDummy.matrix);
          bloom.setColorAt(k*35+j*5+l,pigment.set(tint));
        }
      }
    });
    canopy.name="Fairground flower bank";
    canopy.receiveShadow=true;
    S.add(canopy,bloom);
    tent(-9.5, -4, "#ff6fa8", "#fff0f6", 1.1);
    tent(12.1, -6.5, "#3fb4ff", "#f0f8ff", 1.2);
    tent(-15, -11, "#ffd84a", "#fff8e0", 1.3);
    tent(16, -12, "#8dff8a", "#f0fff0", 1.2);
    for (const [x, z, s] of [[-6.5, -7, 1.1], [7, -8, 1], [-12, 1, 1.2], [12.5, 0.5, 1.1], [-19, -4, 1.4], [20, -3, 1.3], [0, -14, 1.5], [-4, -16, 1.2], [5, -17, 1.3]]) tree(x, z, s);
    for (const x of [-5.5, -3, 3, 5.5]) post(x, 1.28);
    // Гирлянда между фонарями
    for (let k = 0; k < 28; k++) {
      const x = -6 + k * (12 / 27),
        y = 2.45 - Math.sin((k / 27) * pie) * 0.5;
      const g = new T.Group();
      g.position.set(x, 0, 1.28);
      S.add(g);
      this.parkBulb(g, 0, y, 0, LIGHTS[k % LIGHTS.length], 0.07);
    }
    // Карусель с лошадками справа
    const car = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(2, 2.1, 0.3, 28), glossy("#ff6fa8"));
    base.position.y = 0.15;
    car.add(base);
    const stripedCanopy=new T.LatheGeometry([
      new T.Vector2(2.28,0),new T.Vector2(2.29,.10),new T.Vector2(1.94,.18),
      new T.Vector2(1.50,.37),new T.Vector2(1.01,.70),new T.Vector2(.47,.99),new T.Vector2(.03,1.08),
    ],48).toNonIndexed();
    const cs=stripedCanopy.attributes.position, tints=new Float32Array(cs.count*3), gold=new T.Color("#ffe397"), pink=new T.Color("#d967b5");
    for(let k=0;k<cs.count;k+=3){
      const theta=Math.atan2(cs.getX(k)+cs.getX(k+1)+cs.getX(k+2),cs.getZ(k)+cs.getZ(k+1)+cs.getZ(k+2));
      const c=Math.floor((theta+pie+.0001)/pie*12)%2?pink:gold;
      for(let j=0;j<3;j++)tints.set([c.r,c.g,c.b],(k+j)*3);
    }
    stripedCanopy.setAttribute("color",new T.BufferAttribute(tints,3));
    const roof=new T.Mesh(stripedCanopy,glossy("#ffffff",{vertexColors:true,side:T.DoubleSide}));
    roof.position.y=2.61;car.add(roof);
    const trimMat=metal("#ffc866",{roughness:.36});
    for(const [r,y,s] of [[2.28,2.664,.052],[2.25,2.61,.024],[2.06,.273,.069],[2.08,.114,.044]]){
      const rim=new T.Mesh(new T.TorusGeometry(r,s,7,48),trimMat);rim.rotation.x=pie/2;rim.position.y=y;car.add(rim);
    }
    const crown=new T.Mesh(new T.OctahedronGeometry(.27),glossy("#ffd16f",{emissive:"#d3852e",emissiveIntensity:.3}));
    crown.position.y=3.77;car.add(crown);
    const pole = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 3, 10), metal("#ffd84a"));
    pole.position.y = 1.6;
    car.add(pole);
    this.horses = [];
    const carouselLacquer=glossy("#ffffff",{vertexColors:true,roughness:.43});
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * pie * 2;
      const h = new T.Group();
      const poses=[];
      const coat=new T.Color(["#fcdbbe","#e5a892","#d8e6ff"][i%3]);
      const saddle=new T.Color(["#8953b4","#4f93b7","#d9728f"][i%3]);
      const mane=new T.Color(i%2?"#704459":"#715444"), hoof=new T.Color("#494156");
      const orb=(x,y,z,sx,sy,sz,c,rz=0)=>poses.push([x,y,z,sx,sy,sz,c,rz]);
      orb(0,0,0,.395,.186,.126,coat);
      orb(.245,.144,0,.116,.255,.111,coat,-.49);
      orb(.405,.302,0,.164,.104,.092,coat,-.39);
      orb(.478,.264,0,.092,.057,.091,coat);
      orb(.314,.402,0,.040,.075,.062,coat,.11);
      orb(.175,.228,0,.071,.168,.085,mane,-.55);
      orb(-.365,-.047,0,.072,.191,.076,mane,-.49);
      orb(-.065,.148,0,.168,.075,.145,saddle,0);
      for(const s of [-1,1]){
        orb(.410,.334,s*.079,.026,.023,.014,hoof);
        orb(-.214,-.16,s*.071,.057,.135,.064,coat,-.37);
        orb(-.254,-.242,s*.069,.053,.044,.066,hoof,-.22);
        orb(.267,-.117,s*.078,.058,.138,.059,coat,.70);
        orb(.328,-.208,s*.078,.055,.051,.060,hoof,.61);
      }
      const horse=carouselHorse(poses,carouselLacquer);
      h.add(horse);
      h.userData.horse=horse;
      const rod = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 2.6, 6), metal("#ffd84a"));
      rod.position.y = 0.3;
      h.add(rod);
      h.position.set(Math.cos(a) * 1.5, 1.4, Math.sin(a) * 1.5);
      h.rotation.y = -a;
      h.userData.ph = i;
      car.add(h);
      this.horses.push(h);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * pie * 2;
      this.parkBulb(car, Math.cos(a) * 2.3, 2.65, Math.sin(a) * 2.3, LIGHTS[i % LIGHTS.length], 0.09);
    }
    car.position.set(7.7, 0, -4.5);
    S.add(car);
    this.carousel = car;
    this.setParkLit(0.25);
  }
  parkBulb(parent, x, y, z, color, r = 0.08) {
    const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), new T.MeshBasicMaterial({ color: glowColor(color, 2), toneMapped: false }));
    m.position.set(x, y, z);
    m.userData.base = new T.Color(color);
    parent.add(m);
    this.parkLights.push(m);
    return m;
  }
  // Насколько горит парк: 0 — темно, 1 — все огни (после того как колесо засветилось)
  setParkLit(k) {
    this.parkLit = k;
    for (const m of this.parkLights) m.material.color.copy(m.userData.base).multiplyScalar(0.25 + k * 2.2);
  }
  // ---------- Колесо уровня ----------
  setLevel(level, wheel, index) {
    const G = this.levelGroup;
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    G.traverse((o) => {
      if (o.geometry && !SHARED_GEOMETRIES.has(o.geometry)) geometries.add(o.geometry);
      if (o.material && !SHARED_MATERIALS.has(o.material)) {
        materials.add(o.material);
        if (o.material.map && o.material.map !== glowTex) textures.add(o.material.map);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
    G.clear();
    for (const tween of this.tweens.splice(0)) tween.done();
    const look = LOOKS[index % LOOKS.length];
    this.look = look;
    this.sky.material.uniforms.top.value.set(look.sky[0]);
    this.sky.material.uniforms.bottom.value.set(look.sky[1]);
    this.scene.fog.color.set(look.sky[1]).multiplyScalar(0.6);
    const R = RADIUS[level.size];
    this.R = R;
    this.H = R + 3.4;
    const H = this.H;
    this.level = level;
    this.wheelState = wheel;
    // Опоры
    const legMat = metal("#e8e8f8", { roughness: 0.35 });
    // Опоры стоят позади колеса — не заслоняют огоньки
    for (const s of [-1, 1])
      for (const z of [-0.45, -0.95]) {
        const len = Math.hypot(R * 0.78, H);
        const leg = new T.Mesh(new T.CylinderGeometry(0.09, 0.13, len, 10), legMat);
        leg.position.set((s * R * 0.78) / 2, H / 2, z);
        leg.rotation.z = s * Math.atan2(R * 0.78, H);
        leg.castShadow = true;
        G.add(leg);
      }
    const axle = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1.1, 12), legMat);
    axle.rotation.x = pie / 2;
    axle.position.set(0, H, -0.6);
    G.add(axle);
    // Вращающаяся часть
    const rot = new T.Group();
    rot.position.set(0, H, 0);
    G.add(rot);
    this.rot = rot;
    const rimMat = glossy(look.rim, { emissive: new T.Color(look.rim).multiplyScalar(0.15) });
    for (const z of [-0.18, 0.18]) {
      const rim = new T.Mesh(new T.TorusGeometry(R, 0.08, 10, 96), rimMat);
      rim.position.z = z;
      rot.add(rim);
      const inner = new T.Mesh(new T.TorusGeometry(R * 0.62, 0.05, 8, 72), rimMat);
      inner.position.z = z;
      rot.add(inner);
    }
    const spokeMat = metal("#e9ad56", { metalness: 0.57, roughness: 0.29, emissive: "#61301a", emissiveIntensity: 0.36 });
    const nSp = level.size === "big" ? 20 : 16;
    this.chase = [];
    for (let i = 0; i < nSp; i++) {
      const a = (i / nSp) * pie * 2;
      const sp = new T.Mesh(new T.CylinderGeometry(0.042, 0.058, R, 7), spokeMat);
      sp.position.set((Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, 0);
      sp.rotation.z = a - pie / 2;
      rot.add(sp);
      // Бегущие огоньки по спицам — загораются, когда колесо заполнено
      const b = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: new T.Color("#ffffff").multiplyScalar(0.3), toneMapped: false }));
      b.position.set(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, 0.12);
      rot.add(b);
      this.chase.push(b);
      // Поперечины между ободами
      const bar = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.36, 6), spokeMat);
      bar.rotation.x = pie / 2;
      bar.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      rot.add(bar);
    }
    const hub = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 0.5, 24), glossy(look.rim));
    hub.rotation.x = pie / 2;
    rot.add(hub);
    const star = new T.Mesh(
      new T.CircleGeometry(0.4, 24),
      new T.MeshBasicMaterial({
        map: canvasTexture(128, 128, (x) => {
          x.fillStyle = "#ffffff";
          x.beginPath();
          for (let i = 0; i <= 10; i++) {
            const a = (i / 10) * pie * 2 - pie / 2,
              r = i % 2 ? 22 : 56;
            x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
          }
          x.fill();
        }),
        transparent: true,
        color: new T.Color(2, 1.8, 0.8),
        toneMapped: false,
      }),
    );
    star.position.z = 0.26;
    rot.add(star);
    this.hubStar = star;
    // Двойная латунная гирлянда на кольце: мелкие бусины, не игровые лампы.
    const beads = new T.InstancedMesh(new T.SphereGeometry(0.045, 7, 5),
      new T.MeshBasicMaterial({ color: "#ffe6aa", toneMapped: false }), 96);
    const bead = new T.Matrix4();
    for (let i = 0; i < beads.count; i++) {
      const a = i / 48 * pie * 2;
      const r = i < 48 ? R - 0.12 : R * 0.62 - 0.06;
      beads.setMatrixAt(i, bead.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, 0.24));
    }
    rot.add(beads);
    this.landingPulse = new T.Mesh(new T.TorusGeometry(0.39, 0.026, 6, 32),
      new T.MeshBasicMaterial({ color: "#ffe39b", transparent: true, depthWrite: false, toneMapped: false }));
    this.landingPulse.position.set(0, H - R - 0.28, 0.52);
    this.landingPulse.visible = false;
    this.landAt = -10;
    G.add(this.landingPulse);
    // Кабинки висят на внутреннем ободе и всегда смотрят вниз
    this.cabins = [];
    const nCab = level.size === "big" ? 10 : 8;
    const profile=ps=>new T.LatheGeometry(ps.map(p=>new T.Vector2(...p)),24);
    const lower=profile([[.018,-.63],[.15,-.605],[.236,-.555],[.283,-.464],[.294,-.391]]);
    const upper=profile([[.292,-.161],[.274,-.113],[.173,-.065],[.05,-.051]]);
    const glazing=profile([[.287,-.414],[.297,-.323],[.296,-.228],[.28,-.152]]);
    const globe=new T.SphereGeometry(1,18,12);
    const railGeo=new T.TorusGeometry(.292,.019,7,28).rotateX(-pie/2);
    const stileGeo=new T.CylinderGeometry(.010,.012,.27,7);
    const hingeGeo=new T.CylinderGeometry(.017,.017,.19,7);
    const brass=metal("#ffd287");
    const pane = new T.MeshPhysicalMaterial({
      color:"#ffefdd",roughness:.16,metalness:.27,clearcoat:1,transparent:true,opacity:.27,depthWrite:false,
    });
    for (let i = 0; i < nCab; i++) {
      const a = (i / nCab) * pie * 2 + pie / nCab;
      const piv = new T.Group();
      piv.position.set(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62, 0);
      rot.add(piv);
      const hang = new T.Group();
      hang.name="Glazed fairground gondola";
      piv.add(hang);
      const c = look.cab[i % look.cab.length];
      const enamel = glossy(c, {metalness:.19});
      for (const shape of [lower,upper])hang.add(new T.Mesh(shape,enamel));
      hang.add(new T.Mesh(glazing,pane));
      const litColor = i%2 ? "#ffc3f2" : "#fff0b0";
      const window_=new T.Mesh(globe,new T.MeshBasicMaterial({color:new T.Color(litColor).multiplyScalar(.49),toneMapped:false}));
      window_.position.y=-.282;window_.scale.set(.251,.148,.251);
      hang.add(window_);
      for(const y of [-.403,-.155]){
        const ring=new T.Mesh(railGeo,brass);ring.position.y=y;hang.add(ring);
      }
      const stiles=new T.InstancedMesh(stileGeo,brass,8), item=new T.Object3D();
      for(let j=0;j<8;j++){
        const theta=pie*(j+.5)/4;
        item.position.set(Math.cos(theta)*.288,-.276,Math.sin(theta)*.288);
        item.updateMatrix();stiles.setMatrixAt(j,item.matrix);
      }
      hang.add(stiles);
      const rod = new T.Mesh(hingeGeo,brass);
      rod.position.y = -0.035;
      hang.add(rod);
      this.cabins.push({ hang, window_, litColor });
    }
    // Огоньки на ободе: уже горящие и новые
    this.lampMeshes = new Map();
    for (const l of wheel.lamps) this.addLamp(l, false);
    // Шарики на ободе
    this.balloonMeshes = wheel.balloons.map((b) => {
      const g = new T.Group();
      const ang = b.a * D2R;
      // Шарик смотрит наружу от обода и крутится вместе с колесом; внизу его «прокалывает» огонёк
      g.position.set(Math.cos(ang) * (R + 0.15), Math.sin(ang) * (R + 0.15), 0.25);
      g.rotation.z = ang - pie / 2;
      rot.add(g);
      const holder = new T.Group();
      g.add(holder);
      const c = ["#ff4f6d", "#ffd84a", "#3fb4ff", "#8dff8a", "#c79bff"][b.k % 5];
      const ball = new T.Mesh(new T.SphereGeometry(0.3, 20, 14), glossy(c, { roughness: 0.2, emissive: new T.Color(c).multiplyScalar(0.18) }));
      ball.scale.set(1, 1.18, 1);
      ball.position.y = 0.85;
      holder.add(ball);
      const knot = new T.Mesh(new T.ConeGeometry(0.06, 0.09, 8), glossy(c));
      knot.rotation.x = pie;
      knot.position.y = 0.5;
      holder.add(knot);
      const str = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.5, 4), matte("#ffffff"));
      str.position.y = 0.25;
      holder.add(str);
      return { g, holder, b, ball };
    });
    // Метка точки посадки внизу обода (не крутится) и подсказка «можно/подожди»
    const cy = H - R - 0.28;
    this.contactY = cy;
    this.ring = new T.Mesh(new T.TorusGeometry(0.34, 0.035, 8, 32), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.6), toneMapped: false, transparent: true, opacity: 0.8 }));
    this.ring.position.set(0, cy, 0.3);
    G.add(this.ring);
    this.ringGlow = glowSprite("#ffffff", 1.4, 0.35);
    this.ringGlow.position.copy(this.ring.position);
    G.add(this.ringGlow);
    // Пунктир пути огонька от корзинки к ободу
    this.pathDots = [];
    for (let k = 0; k < 6; k++) {
      const d = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(1.4, 1.4, 1.6), toneMapped: false, transparent: true, opacity: 0.5 }));
      d.position.set(0, 1.55 + ((k + 0.5) / 6) * (cy - 1.85), 0.7);
      G.add(d);
      this.pathDots.push(d);
    }
    // Стрелка перед сменой направления
    this.arrow = new T.Group();
    const arcGeo = new T.TorusGeometry(R + 1.05, 0.11, 8, 40, pie * 0.55);
    const arrowMat = new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.9, 0.6), toneMapped: false, transparent: true });
    const arcM = new T.Mesh(arcGeo, arrowMat);
    arcM.rotation.z = pie * 0.22;
    this.arrow.add(arcM);
    const head = new T.Mesh(new T.ConeGeometry(0.32, 0.6, 16), arrowMat);
    const ha = pie * 0.22 + pie * 0.55;
    head.position.set(Math.cos(ha) * (R + 1.05), Math.sin(ha) * (R + 1.05), 0);
    head.rotation.z = ha;
    this.arrow.add(head);
    this.arrow.position.set(0, H, 0.5);
    this.arrow.visible = false;
    G.add(this.arrow);
    // Метка встречи
    this.bumpMark = new T.Group();
    const bm = new T.Mesh(new T.TorusGeometry(0.36, 0.06, 8, 28), new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.4, 0.6), toneMapped: false }));
    this.bumpMark.add(bm);
    this.bumpMark.add(glowSprite("#ff3060", 1.6, 0.8));
    this.bumpMark.visible = false;
    rot.add(this.bumpMark);
    // Метка упреждения на вращающемся ободе.
    this.landingMark = new T.Mesh(
      new T.TorusGeometry(0.19, 0.035, 8, 28),
      new T.MeshBasicMaterial({ color: "#9cf5ff", transparent: true, opacity: 0.78, depthWrite: false, toneMapped: false }),
    );
    this.landingMark.visible = false;
    rot.add(this.landingMark);
    this.flyer.g.visible = false;
    this.flying = null;
    this.bounce = null;
    this.bumpLamp = null;
    this.doneT = null;
    this.wheelLight.intensity = 0;
    this.wheelLight.position.set(0, H, 3);
    this.setParkLit(0.25);
    this.fitCamera();
    this.paintBasket(wheel.left);
  }
  addLamp(l, fresh) {
    const R = this.R;
    const color = l.preset ? "#ffcf6a" : LIGHTS[l.n % LIGHTS.length];
    const o = ogonek(color);
    if (l.preset) o.bulb.material.emissive.copy(glowColor(color, 0.75));
    const ang = l.a * D2R;
    o.g.position.set(Math.cos(ang) * (R + 0.28), Math.sin(ang) * (R + 0.28), 0.12);
    const socket = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, 0.14, 10), metal("#dddddd"));
    socket.position.set(Math.cos(ang) * (R + 0.07), Math.sin(ang) * (R + 0.07), 0.12);
    socket.rotation.z = ang - pie / 2;
    this.rot.add(socket, o.g);
    if (l.preset) o.halo.material.opacity = 0.3;
    if (fresh) {
      o.g.scale.setScalar(0.01);
      this.tween(0.3, (p) => o.g.scale.setScalar(Math.max(0.01, 1 + Math.sin(p * pie) * 0.4 - (1 - p) * 0.99)));
    }
    this.lampMeshes.set(l, o);
    return o;
  }
  paintBasket(left) {
    this.basketBalls.forEach((b, k) => (b.g.visible = k < Math.min(left - 1, 6)));
  }
  // ---------- События ----------
  event(e, wheel) {
    const cy = this.contactY;
    if (e.type === "launch") {
      const color = LIGHTS[(wheel.level.supply - wheel.left) % LIGHTS.length];
      this.flyer.bulb.material.color.set(color);
      this.flyer.bulb.material.emissive.copy(glowColor(color, 1.25));
      this.flyer.halo.material.color.set(color);
      this.flyer.halo.material.opacity=.75;
      this.flyer.g.visible = true;
      this.flying = { t0: this.time, from: this.launchPos.clone(), to: new T.Vector3(0, cy, 0.3) };
      this.fox.arms.forEach((a) => (a.userData.kick = this.time));
      this.paintBasket(wheel.left - 1);
    } else if (e.type === "land") {
      this.flyer.g.visible = false;
      this.flying = null;
      this.addLamp(e.lamp, true);
      this.glowUnder.value=1;
      const lit = Math.ceil(((wheel.level.supply - e.left) / wheel.level.supply) * this.cabins.length);
      for (let i = 0; i < lit; i++) {
        this.cabins[i].window_.material.color.set(this.cabins[i].litColor).multiplyScalar(1.6);
      }
      this.foxJoy = this.landAt = this.time;
      this.burst(new T.Vector3(0, cy, 0.4), 16, [LIGHTS[e.lamp.n % LIGHTS.length], "#ffffff"], 3);
      this.wheelLight.intensity = 6 * (1 - wheel.left / (wheel.lamps.length + wheel.left));
      this.paintBasket(wheel.left);
    } else if (e.type === "bump") {
      this.flying = null;
      // Метка встречи на ободе (крутится вместе с колесом), огонёк отскакивает в корзинку
      const R = this.R,
        a = e.at * D2R;
      this.bumpMark.position.set(Math.cos(a) * (R + 0.28), Math.sin(a) * (R + 0.28), 0.32);
      this.bumpMark.visible = true;
      this.bumpT = this.time;
      this.foxOops = this.time;
      this.bumpLamp = this.lampMeshes.get(e.with);
      this.bounce = { t0: this.time, from: new T.Vector3(0, cy, 0.3) };
      this.burst(new T.Vector3(0, cy, 0.4), 10, ["#ff6f8f", "#ffffff"], 2.5);
    } else if (e.type === "ready") {
      this.bumpMark.visible = false;
      this.bumpLamp = null;
      this.paintBasket(wheel.left);
    } else if (e.type === "pop") {
      const m = this.balloonMeshes.find((q) => q.b === e.b);
      if (m) {
        const p = new T.Vector3();
        m.ball.getWorldPosition(p);
        this.confetti(p, 50);
        this.burst(p, 12, ["#ffffff", "#ffd84a"], 3);
        m.g.visible = false;
      }
    } else if (e.type === "done") {
      this.doneT = this.time;
      this.fireworks = 0;
    }
  }
  // ---------- Кадр ----------
  sync(wheel, dt, assist, showLanding) {
    const t = this.time,
      calm = this.motion.matches;
    const age = (t - this.landAt) / 0.55;
    this.landingPulse.visible = age < 1;
    this.landingPulse.scale.setScalar(calm ? 1 : 1 + 1.65 * clamp(age, 0, 1));
    this.landingPulse.material.opacity = 0.85 * Math.max(0, 1 - age);
    const th = wheel.theta();
    this.rot.rotation.z = th * D2R;
    this.landingMark.visible = showLanding && wheel.state === "play";
    if (this.landingMark.visible) {
      const a = wheel.predict(wheel.flying?.t0 ?? wheel.t) * D2R;
      this.landingMark.position.set(Math.cos(a) * this.R, Math.sin(a) * this.R, 0.5);
    }
    // Кабинки и мордочки огоньков — всегда «головой вверх»
    for (const c of this.cabins) c.hang.rotation.z = -th * D2R + (calm ? 0 : Math.sin(t * 2 + c.hang.id) * 0.04);
    this.glowUnder.value *= Math.exp(-dt*2.1);
    const filled=wheel.level.supply ? 1-wheel.left/wheel.level.supply : 0;
    this.plazaGlow.material.opacity=.17+.39*filled+(calm?0:.18*this.glowUnder.value);
    for (const o of this.lampMeshes.values()) o.g.rotation.z = -th * D2R;
    for (const m of this.balloonMeshes) m.holder.rotation.z = calm ? 0 : Math.sin(t * 1.6 + m.b.k) * 0.1;
    // Полёт огонька: снизу вверх за 0,18 с
    if (this.flying) {
      const p = clamp((t - this.flying.t0) / FLIGHT, 0, 1);
      this.flyer.g.position.lerpVectors(this.flying.from, this.flying.to, 1 - (1 - p) * (1 - p));
      this.flyer.g.rotation.z = 0;
    } else if (this.bounce) {
      const p = clamp((t - this.bounce.t0) / 0.65, 0, 1);
      const to = this.launchPos;
      this.flyer.g.position.lerpVectors(this.bounce.from, to, p);
      this.flyer.g.position.x += Math.sin(p * pie) * 0.9;
      this.flyer.g.position.y += Math.sin(p * pie) * 0.6;
      this.flyer.g.rotation.z = calm ? 0 : p * pie * 3;
      this.flyer.g.visible = p < 1;
      if (p >= 1) this.bounce = null;
    }
    // Огонёк, готовый к броску, — над корзинкой
    const ready = wheel.state === "play" && !wheel.flying && wheel.left > 0 && !this.bounce;
    if (ready) {
      const color = LIGHTS[(wheel.level.supply - wheel.left) % LIGHTS.length];
      this.flyer.g.visible = true;
      this.flyer.bulb.material.color.set(color);
      this.flyer.bulb.material.emissive.copy(glowColor(color, 1.25));
      this.flyer.halo.material.color.set(color);
      this.flyer.halo.material.opacity=.38;
      this.flyer.g.position.copy(this.launchPos);
      if (!calm) this.flyer.g.position.y += Math.sin(t * 4) * 0.04;
    } else if (!this.flying && !this.bounce) this.flyer.g.visible = false;
    // Кружок посадки: в учебном режиме зелёный — можно, красный — подожди (с учётом полёта)
    let ringColor = new T.Color(1.5, 1.5, 1.6);
    if (assist && wheel.state === "play") ringColor = wheel.blocker(wheel.predict()) ? new T.Color(2.4, 0.35, 0.45) : new T.Color(0.4, 2.4, 0.7);
    if (wheel.state === "bump") ringColor = new T.Color(2.4, 0.35, 0.45);
    this.ring.material.color.copy(ringColor);
    this.ringGlow.material.color.copy(ringColor).multiplyScalar(0.5);
    this.ring.scale.setScalar(calm ? 1 : 1 + Math.sin(t * 5) * 0.06);
    this.pathDots.forEach((d,k)=>{
      const p=(k+.8)/(this.pathDots.length+1), from=this.launchPos;
      d.position.set(from.x*(1-p),T.MathUtils.lerp(from.y,this.contactY,p),T.MathUtils.lerp(from.z,.32,p));
      d.material.opacity=ready ? .2+.48*(.5+.5*Math.sin(t*7-k)) : .08;
    });
    // Метка встречи и красная вспышка у мешающего огонька
    if (this.bumpMark.visible) {
      const f = clamp(1 - (t - this.bumpT) / 1.1, 0, 1);
      this.bumpMark.scale.setScalar(calm ? 1 : 1 + (1 - f) * 0.5);
      if (this.bumpLamp) this.bumpLamp.halo.material.color.set(Math.floor(t * 8) % 2 && !calm ? "#ff3050" : "#ff8090");
    }
    for (const [l, o] of this.lampMeshes) if (o !== this.bumpLamp) o.halo.material.color.set(l.preset ? "#ffcf6a" : LIGHTS[l.n % LIGHTS.length]);
    // Стрелка: колесо скоро повернёт
    const turn = wheel.prog.nextTurn(wheel.t);
    const warn = wheel.state !== "done" && turn && turn.in < 1.3;
    this.arrow.visible = !!warn;
    if (warn) {
      this.arrow.scale.set(turn.dir > 0 ? 1 : -1, 1, 1);
      this.arrow.children[0].material.opacity = calm ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(t * 7));
      this.arrow.rotation.z = calm ? 0 : turn.dir * Math.sin(t * 3) * 0.05;
    }
    // Енотик: лапки вверх при броске, хвостик виляет
    for (const a of this.fox.arms) {
      const k = a.userData.kick ? clamp(1 - (t - a.userData.kick) / 0.35, 0, 1) : 0;
      a.rotation.x = -0.9 - k * 1.2;
    }
    this.fox.basket.position.y = 0.62 + (this.fox.arms[0].userData.kick && t - this.fox.arms[0].userData.kick < 0.3 ? 0.12 : 0);
    this.fox.tail.rotation.y = calm ? 0 : Math.sin(t * 3) * 0.2;
    this.fox.head.rotation.z = calm ? 0 : Math.sin(t * 1.3) * 0.05;
    // Живой енот: моргает, шевелит ушками, провожает огонёк взглядом,
    // подпрыгивает от радости, когда огонёк сел на колесо, и трясёт головой, когда не попал
    {
      const f = this.fox,
        hu = f.head.userData;
      if (hu.blinkAt == null || t > hu.blinkAt + 0.13) hu.blinkAt = t + 1.5 + Math.random() * 3;
      const open = !calm && t > hu.blinkAt ? 0.12 : 1;
      for (const e of hu.eyes || []) e.scale.y = open;
      (hu.ears || []).forEach((e, i) => {
        const k = (t * 0.6 + i * 0.4) % 2.8;
        e.rotation.x = !calm && k < 0.25 ? Math.sin((k / 0.25) * pie * 2) * 0.3 : 0;
      });
      const joy = calm ? 0 : clamp(1 - (t - (this.foxJoy ?? -9)) / 0.5, 0, 1),
        oops = calm ? 0 : clamp(1 - (t - (this.foxOops ?? -9)) / 0.7, 0, 1);
      const up = Math.sin((1 - joy) * pie) * (joy > 0 ? 1 : 0);
      f.g.position.y = up * 0.28;
      f.body.scale.set(1 - up * 0.06, (1 + up * 0.1) * (1 + (calm ? 0 : Math.sin(t * 2.3) * 0.015)), 1 - up * 0.06);
      const want = this.flying ? -0.4 : 0;
      hu.look = (hu.look || 0) + (want - (hu.look || 0)) * Math.min(1, dt * 9);
      f.head.rotation.x = hu.look;
      f.head.rotation.y = (!calm && this.flying ? .21 : .08) + Math.sin(t * 24) * 0.22 * oops;
      f.scarf.rotation.y = calm ? 0 : Math.sin(t*3.1)*.18 + (this.flying ? .2 : 0);
      f.scarf.rotation.z = calm ? 0 : Math.sin(t*3.8)*.075 + (this.flying ? .12 : 0);
    }
    // Падающая звезда над парком
    if (!this.meteor) {
      this.meteor = { parts: [0, 1, 2, 3, 4].map((i) => glowSprite(i ? "#bfe6ff" : "#ffffff", 1.8 - i * 0.3, 0)), at: -9, next: t + 4, from: new T.Vector3(), dir: new T.Vector3() };
      for (const sp of this.meteor.parts) this.scene.add(sp);
    }
    const me = this.meteor;
    if (!calm && t > me.next) {
      const dx = Math.random() < 0.5 ? 1 : -1;
      me.from.set(-dx * (4 + Math.random() * 14), this.H + this.R + 5 + Math.random() * 6, -22);
      me.dir.set(dx * 20, -7 - Math.random() * 4, 0);
      me.at = t;
      me.next = t + 6 + Math.random() * 8;
    }
    const ml = (t - me.at) / 1.1;
    me.parts.forEach((sp, i) => {
      const lt = ml - i * 0.035;
      sp.material.opacity = lt > 0 && lt < 1 ? Math.sin(lt * pie) * (0.9 - i * 0.15) : 0;
      sp.position.copy(me.from).addScaledVector(me.dir, Math.max(0, lt) * 1.1);
    });
    // Победа: бегущие огни по спицам, свет в кабинках, парк загорается, салют
    if (this.doneT !== null) {
      const p = clamp((t - this.doneT) / 1.5, 0, 1);
      this.setParkLit(0.25 + 0.75 * p);
      this.chase.forEach((b, k) => b.material.color.set(LIGHTS[(k + Math.floor(t * 6)) % LIGHTS.length]).multiplyScalar(calm ? 1.6 : 1.2 + Math.sin(t * 8 + k) * 0.8));
      this.cabins.forEach((c) => c.window_.material.color.set(c.litColor).multiplyScalar(2));
      this.wheelLight.intensity = 9;
      this.hubStar.rotation.z = calm ? 0 : t * 2;
      const want = Math.floor((t - this.doneT) / 0.45);
      if (want > this.fireworks && this.fireworks < (calm ? 3 : 9)) {
        this.fireworks++;
        const R = rng(this.fireworks * 13 + 5);
        const at = new T.Vector3((R() - 0.5) * 14, this.H + this.R + 1 + R() * 4, -4 - R() * 6);
        this.burst(at, calm ? 20 : 60, [LIGHTS[this.fireworks % LIGHTS.length], LIGHTS[(this.fireworks + 3) % LIGHTS.length], "#ffffff"], 6);
        this.onFirework?.();
      }
    }
    for (const h of this.horses) {
      const phase=t*2.05+h.userData.ph;
      h.userData.horse.position.y=calm ? 0 : Math.sin(phase)*.24;
      h.userData.horse.rotation.z=calm ? 0 : Math.cos(phase)*.11;
    }
    this.carousel.rotation.y=calm ? 0 : t*.28;
    // Камера
    this.camera.position.set(0, this.cam.y + this.cam.dist * 0.12, this.cam.dist);
    this.camera.lookAt(0, this.cam.y, 0);
  }
  // ---------- Частицы ----------
  makeParticles() {
    const n = 500;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.07, 0), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    const c = 240;
    this.conf = new T.InstancedMesh(new T.PlaneGeometry(0.12, 0.2), new T.MeshBasicMaterial({ side: T.DoubleSide }), c);
    this.conf.frustumCulled = false;
    this.confPool = Array.from({ length: c }, () => ({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Vector3(), life: 0 }));
    this.confNext = 0;
    const cols = ["#ff4f6d", "#ffc533", "#3fdc7a", "#3fb4ff", "#8f5bff"];
    for (let i = 0; i < c; i++) this.conf.setColorAt(i, new T.Color(cols[i % cols.length]));
    this.scene.add(this.sparks, this.conf);
    this.dummy = new T.Object3D();
  }
  burst(at, count, colors, speed) {
    if (this.motion.matches) count = Math.ceil(count / 3);
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, glowColor(colors[k % colors.length], 1.6));
      this.next = (this.next + 1) % this.pool.length;
      s.p.copy(at);
      s.v.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      s.max = s.life = 0.6 + Math.random() * 0.6;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  confetti(at, n = 120) {
    if (this.motion.matches) n = Math.ceil(n / 3);
    for (let k = 0; k < n; k++) {
      const s = this.confPool[this.confNext];
      this.confNext = (this.confNext + 1) % this.confPool.length;
      s.p.copy(at);
      s.v.set((Math.random() - 0.5) * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 3);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.life = 2 + Math.random();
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
    const d = this.dummy;
    this.pool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 2.2 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      d.position.copy(s.p);
      d.rotation.set(s.life * 7, s.life * 5, 0);
      d.scale.setScalar(Math.max(0, s.life / s.max) * s.s);
      d.updateMatrix();
      this.sparks.setMatrixAt(i, d.matrix);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
    this.confPool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 5 * dt;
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
}
