// 3D «Велопанды»: трасса-диорама с разрезом земли, панда в шлеме на велосипеде, звёздочки, ворота старта,
// финиш с почтовым ящиком и другом-получателем, таблички через каждые 10 м, флажок рекорда. Вид сбоку.
import * as T from "../vendor/three/three.module.min.js?v=4b7c1a2f";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=4b7c1a2f";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=4b7c1a2f";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=4b7c1a2f";
import { polish } from "./gfx.js?v=4b7c1a2f";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=4b7c1a2f";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=4b7c1a2f";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=4b7c1a2f";
import { makeGround, CONFIG } from "./ride.js?v=4b7c1a2f";

const pie = Math.PI;
const clamp = T.MathUtils.clamp;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const glowing = (color, k = 2) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const FRONT = 6.25;

export const THEMES = {
  park: { sky: ["#5fc8ff", "#c8f0ff"], grass: "#72a94c", grass2: "#a9c46b", lip: "#639343", path: "#bfa997", dirt: ["#c98b55", "#a8703f", "#7a4f2c"], fog: "#d6f1ff", deco: "park" },
  meadow: { sky: ["#7fb8ff", "#ffe8c8"], grass: "#9fdc5a", grass2: "#c2e85f", lip: "#7fbf3f", path: "#e8c890", dirt: ["#c98b55", "#a8703f", "#7a4f2c"], fog: "#fff0dc", deco: "meadow" },
  beach: { sky: ["#3fb4ff", "#d8f6ff"], grass: "#ffe2a0", grass2: "#ffd88a", lip: "#f0c070", path: "#fff0c8", dirt: ["#f0c070", "#d8a050", "#b8803a"], fog: "#e0f8ff", deco: "beach" },
  city: { sky: ["#8f9fff", "#ffd8e8"], grass: "#7fd07f", grass2: "#8fe08f", lip: "#5fb05f", path: "#7a7f92", dirt: ["#b8a8c8", "#9a8ab0", "#7a6a90"], fog: "#f0e0f0", deco: "city" },
  snow: { sky: ["#6f8fff", "#e8f0ff"], grass: "#f8fbff", grass2: "#e6eeff", lip: "#d8e4f8", path: "#c8d8f0", dirt: ["#9eb2d4", "#8197c0", "#64799f"], fog: "#e8eeff", deco: "snow" },
  candy: { sky: ["#ff9fd0", "#fff0c8"], grass: "#ffb8e0", grass2: "#ffd0ea", lip: "#ff8fc8", path: "#fff4f8", dirt: ["#c89be8", "#b07ad8", "#8f5bc0"], fog: "#ffe8f4", deco: "candy" },
};
export const BIKES = [
  { id: "red", name: "Красный", need: 0, frame: "#d74439", helmet: "#efb832" },
  { id: "mint", name: "Мятный", need: 15, frame: "#2fd0a6", helmet: "#ff8fd0" },
  { id: "rocket", name: "Ракета", need: 35, frame: "#3f6bff", helmet: "#ffffff", fire: true },
  { id: "rainbow", name: "Радужный", need: 55, frame: "rainbow", helmet: "#b47cff" },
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
const scarfKnit = canvasTexture(160, 64, (ctx,w,h) => {
  ctx.fillStyle="#c6c6c6";ctx.fillRect(0,0,w,h);
  for(let i=0;i<38;i++)for(let row=0;row<8;row++){
    const x=i*4.3,y=row*8;
    ctx.strokeStyle=(i+row)%3?"#eeeeee":"#dddddd";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(x,y+1);ctx.quadraticCurveTo(x+2.7,y+3,x+1.6,y+6.6);ctx.stroke();
    ctx.strokeStyle="#929292";ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(x+.54,y+1.7);ctx.lineTo(x+1.9,y+6.2);ctx.stroke();
  }
  ctx.fillStyle="#f1f1f1";ctx.fillRect(0,4,w,2);ctx.fillRect(0,h-6,w,2);
});
const scarfRelief=scarfKnit.clone();scarfRelief.colorSpace=T.NoColorSpace;scarfRelief.needsUpdate=true;
const scarfFringe=canvasTexture(128,64,(ctx,w,h)=>{
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#000000";
  for(let j=0;j<8;j++){
    const y=4+j*8,x=103+j%3*3;
    ctx.beginPath();ctx.moveTo(x,y-1);ctx.lineTo(w,y-2.0);ctx.lineTo(w,y+2.0);ctx.closePath();ctx.fill();
  }
});
scarfFringe.colorSpace=T.NoColorSpace;
const glowTex = canvasTexture(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
const shadowTex = canvasTexture(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
const glowSprite = (color, size, opacity = 0.9) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
};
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
const starShape = (() => {
  const s = new T.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k * pie) / 5 + pie / 2,
      r = k % 2 ? 0.14 : 0.32;
    k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
})();
const starGeo = (() => {
  const g = new T.ExtrudeGeometry(starShape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  g.center();
  return g;
})();
const label = (text, bg, fg, w = 128, h = 64) =>
  canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.beginPath();
    x.roundRect(4, 4, w - 8, h - 8, 14);
    x.fill();
    x.fillStyle = fg;
    x.font = `900 ${Math.round(h * 0.52)}px system-ui, sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(text, w / 2, h / 2 + 2);
  });

// Shared maps carry close-up detail on the existing facade, roof and cobble
// meshes. Track switches reuse them and draw-call count stays unchanged.
const streetSurfaces=new Map();
function materialStreet(name){
  if(streetSurfaces.has(name))return streetSurfaces.get(name);
  if(!["plaster","roof","paving","glass"].includes(name))return matte("#ffffff");
  const map=canvasTexture(128,128,(ctx,w,h)=>{
    const random=rng(name.length*457+1538);
    ctx.fillStyle="#ece7df";ctx.fillRect(0,0,w,h);
    if(name==="glass"){
      const g=ctx.createLinearGradient(0,0,98,128);
      g.addColorStop(0,"#edf7ff");g.addColorStop(.42,"#c7e4f0");g.addColorStop(1,"#86acd0");
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#f1f3ea68";
      ctx.beginPath();ctx.moveTo(0,9);ctx.lineTo(w,77);ctx.lineTo(w,96);ctx.lineTo(0,28);ctx.fill();
      ctx.fillStyle="#ffffeb35";ctx.fillRect(6,5,18,114);ctx.fillRect(103,15,17,107);
      return;
    }
    for(let i=0;i<850;i++){
      const v=161+Math.floor(random()*85);
      ctx.fillStyle=`rgba(${v},${v},${v},.32)`;
      ctx.fillRect(random()*w,random()*h,.7+random()*3.2,.7+random()*2.5);
    }
    if(name==="roof"){
      for(let u=0;u<3;u++){
        const x=u*w/3,b=ctx.createLinearGradient(x,0,x+w/3,0);
        b.addColorStop(0,"#49332969");b.addColorStop(.20,"#fff4d640");b.addColorStop(.70,"#fff4d618");b.addColorStop(1,"#4f3e3033");
        ctx.fillStyle=b;ctx.fillRect(x,0,w/3,h);
      }
    }else if(name==="plaster"){
      for(let i=0;i<19;i++){
        const x=random()*w,y=random()*h,s=1+random()*5;
        ctx.fillStyle=i%3?"#99745527":"#fff7dd3e";
        ctx.beginPath();ctx.ellipse(x,y,s*2,s*.6,random()*5,0,pie*2);ctx.fill();
      }
    }else{
      const rim=ctx.createRadialGradient(w/2,h/2,20,w/2,h/2,90);
      rim.addColorStop(0,"#fff4dc00");rim.addColorStop(1,"#553a314f");
      ctx.fillStyle=rim;ctx.fillRect(0,0,w,h);
    }
  });
  const result=name==="glass"?glossy("#ffffff",{map,roughness:.36,clearcoat:.37}):
    matte("#ffffff",{map,bumpMap:map,bumpScale:name==="roof"?.014:name==="paving"?.021:.008});
  result.name="Courier street "+name;
  streetSurfaces.set(name,result);
  return result;
}
// ---------- Панда на велосипеде ----------
// Начало координат — центр заднего колеса, рама вдоль +x
function rider(bike) {
  const L = CONFIG.wheelbase,
    R = CONFIG.wheel;
  const g = new T.Group();
  const frameMat =
    bike.frame === "rainbow"
      ? new T.MeshStandardMaterial({
          roughness: 0.3,
          map: canvasTexture(64, 8, (x) => {
            ["#ff4f6d", "#ffb02e", "#ffe14d", "#3fdc7a", "#3f8cff", "#9b5cff"].forEach((c, i) => {
              x.fillStyle = c;
              x.fillRect(i * 11, 0, 11, 8);
            });
          }),
        })
      : glossy(bike.frame, { metalness: 0.3 });
  const dark = glossy("#2b2b3d", { roughness: 0.4 }),
    chrome = glossy("#e8eef7", { metalness: 0.9, roughness: 0.2 });
  const tube = (a, b, r = 0.045, mat = frameMat) => {
    const va = new T.Vector3(...a),
      vb = new T.Vector3(...b);
    const m = new T.Mesh(new T.CylinderGeometry(r, r, va.distanceTo(vb), 10), mat);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    g.add(m);
    return m;
  };
  // Колёса: шина, обод, спицы
  const wheels = [];
  for (const x of [0, L]) {
    const w = new T.Group();
    w.position.set(x, 0, 0);
    const tire = new T.Mesh(new T.TorusGeometry(R - 0.04, 0.05, 10, 36), dark);
    w.add(tire);
    const grip = new T.InstancedMesh(new T.BoxGeometry(.046, .022, .064), matte("#3d3939"), 28);
    const block = new T.Object3D();
    for(let i=0;i<28;i++){
      const a=i/28*pie*2;
      block.position.set((R-.002)*Math.sin(a),(R-.002)*Math.cos(a),0);
      block.rotation.z=-a;
      block.updateMatrix();grip.setMatrixAt(i,block.matrix);
    }
    w.add(grip);
    const rim = new T.Mesh(new T.TorusGeometry(R - 0.09, 0.015, 6, 36), chrome);
    w.add(rim);
    for (let k = 0; k < 8; k++) {
      const sp = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, (R - 0.09) * 2, 4), chrome);
      sp.rotation.z = (k * pie) / 8;
      w.add(sp);
    }
    const hub = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.12, 12).rotateX(pie / 2), frameMat);
    w.add(hub);
    for (let k = 0; k < 3; k++) {
      const dot = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), glowing(["#ff4f6d", "#ffe14d", "#3fb4ff"][k], 1.2));
      dot.position.set(Math.cos((k * 2 * pie) / 3) * (R - 0.16), Math.sin((k * 2 * pie) / 3) * (R - 0.16), 0.03);
      w.add(dot);
    }
    g.add(w);
    wheels.push(w);
  }
  // Рама
  const crank = [0.42, 0.04, 0];
  tube([0, 0, 0], crank);
  tube(crank, [0.32, 0.5, 0]);
  tube([0, 0, 0], [0.32, 0.5, 0]);
  tube([0.32, 0.5, 0], [0.86, 0.55, 0]);
  tube(crank, [0.86, 0.55, 0]);
  // Fork legs clear the actual turning wheel and have visible chrome suspension stanchions.
  for (const z of [-.091,.091]) {
    const bottom=[L,0,z], mid=[L-.105,.245,z], crown=[.875,.512,z];
    tube(bottom,mid,.036,frameMat);
    tube(mid,crown,.024,chrome);
    tube([L-.034,.11,z],[L-.088,.207,z],.044,frameMat);
  }
  tube([.865,.511,-.119],[.865,.511,.119],.037,dark);
  tube([L,0,-.116],[L,0,.116],.028,chrome);
  const derailleur = new T.Mesh(new T.SphereGeometry(.067,11,8), dark);
  derailleur.position.set(-.047,-.060,.127);g.add(derailleur);
  const chainZ=.133, radiusFront=.097, radiusRear=.055;
  const path = [[-.017,.051,chainZ],[.015,.057,chainZ],[.40,.136,chainZ],[.51,.111,chainZ],
    [.519,.008,chainZ],[.43,-.057,chainZ],[.04,-.055,chainZ],[-.045,-.048,chainZ],[-.059,.011,chainZ]];
  const chainCurve=new T.CatmullRomCurve3(path.map(q=>new T.Vector3(...q)), true, "centripetal");
  // One small repeat map follows the chain path; real rotating cogs remain easy to see at rest.
  const linkMap=canvasTexture(96,24,(ctx,w,h)=>{
    ctx.fillStyle="#3c3540";ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const x=i*24, band=ctx.createLinearGradient(0,0,0,h);
      band.addColorStop(0,"#746b65");band.addColorStop(.42,"#d1c5af");band.addColorStop(1,"#484347");
      ctx.fillStyle=band;ctx.fillRect(x+1,2,21,20);
      ctx.fillStyle="#797e87";ctx.beginPath();ctx.arc(x+5,12,2.4,0,pie*2);ctx.arc(x+19,12,2.4,0,pie*2);ctx.fill();
    }
  });
  linkMap.wrapS=T.RepeatWrapping;linkMap.repeat.x=9;
  const chain=new T.Mesh(new T.TubeGeometry(chainCurve,56,.015,5,true),
    new T.MeshStandardMaterial({map:linkMap,roughness:.65,metalness:.27}));
  chain.name="Moving bicycle chain";g.add(chain);
  const cog=(radius,x,y)=>{
    const m=new T.Mesh(new T.TorusGeometry(radius,.014,5,21),chrome);
    m.position.set(x,y,chainZ-.009);g.add(m);
    for(let i=0;i<3;i++){
      const pin=new T.Mesh(new T.BoxGeometry(radius*1.72,.012,.018),dark);
      pin.rotation.z=i*pie/3;m.add(pin);
    }
    return m;
  };
  const chainCogs=[cog(radiusRear,0,0),cog(radiusFront,...crank)];
  tube([0.86, 0.55, 0], [0.82, 0.78, 0], 0.035, chrome);
  const bar = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.5, 8).rotateX(pie / 2), chrome);
  bar.position.set(0.8, 0.8, 0);
  g.add(bar);
  for (const s of [-1, 1]) {
    const grip = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateX(pie / 2), dark);
    grip.position.set(0.8, 0.8, s * 0.24);
    g.add(grip);
  }
  const seat = new T.Mesh(new RoundedBoxGeometry(0.26, 0.07, 0.16, 2, 0.03), dark);
  seat.position.set(0.3, 0.56, 0);
  g.add(seat);
  // Корзинка с посылкой спереди
  const basket = new T.Mesh(new T.CylinderGeometry(0.17, 0.13, 0.17, 12, 1, true), matte("#c98b55", { side: T.DoubleSide }));
  basket.position.set(1.0, 0.68, 0);
  g.add(basket);
  const parcel = new T.Sprite(new T.SpriteMaterial({ map: canvasTexture(64, 64, () => {}), transparent: true }));
  parcel.position.set(1.0, 0.86, 0);
  parcel.scale.setScalar(0.34);
  parcel.material.depthWrite = false;
  parcel.position.set(1.14, 0.85, 0.16);
  parcel.scale.setScalar(0.19);
  const cargo = new T.Group();
  cargo.position.set(1, 0.73, 0);
  const cardboard = glossy("#ffcb68", { roughness: 0.62, clearcoat: 0.12 });
  const tape = matte("#ffe3a2");
  const box = new T.Mesh(new RoundedBoxGeometry(0.31, 0.24, 0.27, 2, 0.026), cardboard);
  box.position.y = 0.11;
  cargo.add(box);
  const band = new T.Mesh(new T.BoxGeometry(0.085, 0.248, 0.276), tape);
  band.position.copy(box.position);
  cargo.add(band);
  const twine=matte("#93633b",{roughness:1});
  function cord(points, radius=.008) {
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    const o=new T.Mesh(new T.TubeGeometry(path,15,radius,6,false),twine);
    cargo.add(o);
  }
  for(const z of [-.087,.087]){
    cord([[-.148,.105,z],[-.145,.223,z],[-.106,.237,z],[.103,.237,z],[.152,.213,z],[.154,.089,z]]);
  }
  for(const shift of [-1,1]){
    cord([[0,.242,0],[.019*shift,.273,.045*shift],[.101*shift,.27,.030*shift],[.080*shift,.243,-.017*shift],[0,.242,0]],.009);
    cord([[0,.243,0],[.042*shift,.228,-.087*shift],[.083*shift,.205,-.120*shift]],.007);
  }
  const knot=new T.Mesh(new T.SphereGeometry(.017,8,6),twine);
  knot.position.set(0,.248,0);cargo.add(knot);

  parcel.position.sub(cargo.position);
  cargo.add(parcel);
  g.add(cargo);
  const satchel=new T.Group();
  satchel.position.set(-.16,.68,.054);
  const leather = matte("#eba83c"), edging=matte("#563c29"), clip=glossy("#d5a35b",{metalness:.40});
  const pouch=new T.Mesh(new RoundedBoxGeometry(.45,.44,.28,3,.046),leather); satchel.add(pouch);
  const flap=new T.Mesh(new RoundedBoxGeometry(.456,.15,.046,3,.026),matte("#f7ca63"));
  flap.position.set(0,.132,.133);satchel.add(flap);
  for(const a of [-1,1]){
    const strap=new T.Mesh(new T.BoxGeometry(.05,.4,.037),edging); strap.position.set(a*.132,-.010,.149);satchel.add(strap);
    const buckle=new T.Mesh(new RoundedBoxGeometry(.084,.065,.044,2,.014),clip); buckle.position.set(a*.132,.047,.171);satchel.add(buckle);
  }
  for(const z of [-.13,.14]) {
    tube([0,.10,z],[-.25,.466,z],.024,dark);
    tube([.29,.504,z],[-.37,.476,z],.024,dark);
    tube([.22,.47,z],[-.33,.47,z],.02,dark);
  }
  tube([-.36,.475,-.14],[-.36,.475,.145],.026,dark);
  g.add(satchel);
  const lampHousing = new T.Mesh(new T.CylinderGeometry(.082,.074,.080,18).rotateZ(-pie/2), chrome);
  lampHousing.position.set(.954,.53,.024);g.add(lampHousing);
  const lampLens = new T.Mesh(new T.SphereGeometry(.067,16,12),glowing("#fff0be",.46));
  lampLens.scale.set(.32,1,1);
  lampLens.position.set(.999,.53,.024);g.add(lampLens);
  // Педали
  const pedals = new T.Group();
  pedals.position.set(...crank);
  const arm = new T.Mesh(new T.BoxGeometry(0.03, 0.36, 0.03), chrome);
  pedals.add(arm);
  const pedalL = new T.Mesh(new T.BoxGeometry(0.1, 0.03, 0.08), dark);
  pedalL.position.set(0, 0.18, 0.12);
  const pedalR = pedalL.clone();
  pedalR.position.set(0, -0.18, -0.12);
  pedals.add(pedalL, pedalR);
  g.add(pedals);
  // Панда
  const fuzz=canvasTexture(128,64,(ctx,w,h)=>{
    ctx.fillStyle="#a5a5a5";ctx.fillRect(0,0,w,h);
    let seed=3819;
    const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<1000;i++){
      const x=r()*w,y=r()*h,shade=Math.floor(114+r()*124);
      ctx.strokeStyle=`rgb(${shade},${shade},${shade})`;
      ctx.lineWidth=.25+r()*.70;ctx.beginPath();
      ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.72,y+1.6,x+2.25,y+3.01);ctx.stroke();
    }
  });
  fuzz.colorSpace=T.NoColorSpace;
  const white = matte("#f4e8d9", {roughness:.88,bumpMap:fuzz,bumpScale:.010}),
    black = matte("#27202a",{roughness:.84,bumpMap:fuzz,bumpScale:.008});
  const body = new T.Group();
  body.position.set(0.32, 0.6, 0);
  g.add(body);
  const torso = new T.Mesh(new T.SphereGeometry(0.26, 20, 14), white);
  torso.scale.set(0.95, 1.15, 0.9);
  torso.position.set(0.05, 0.22, 0);
  body.add(torso);
  // Белое пузико, цветной шарфик
  const tummy = new T.Mesh(new T.SphereGeometry(0.17, 16, 12), matte("#fff6f0"));
  tummy.scale.set(0.6, 1, 0.9);
  tummy.position.set(0.2, 0.18, 0);
  body.add(tummy);
  const cloth = matte(bike.id === "red" || bike.frame === "rainbow" ? "#c33e37" : bike.frame,{
    side:T.DoubleSide,map:scarfKnit,bumpMap:scarfRelief,bumpScale:.011,roughness:.89,
  });
  const ends = cloth.clone();
  ends.alphaMap=scarfFringe;ends.alphaTest=.5;
  ends.name="Knitted scarf with fringed ends";
  const scarf = new T.Mesh(new T.TorusGeometry(0.15, 0.047, 8, 20), cloth);
  scarf.rotation.x = pie / 2;
  scarf.position.set(0.12, 0.45, 0);
  body.add(scarf);
  const ribbons = [.105,.079].map((width,i)=>{
    const geo=new T.PlaneGeometry(.53-i*.10,width,12,2);
    const mesh=new T.Mesh(geo,ends);
    mesh.position.set(.004,.445,i===0?.077:-.058);
    mesh.name="courier-scarf-ribbon";
    body.add(mesh);
    return {mesh,base:geo.attributes.position.array.slice(),width};
  });
  const jersey = new T.Mesh(new T.SphereGeometry(.23,18,14),matte(bike.id==="red"?"#e6ab3f":bike.helmet));
  jersey.position.set(.061,.191,.005); jersey.scale.set(1,1.04,1.02); body.add(jersey);
  const tail = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), black);
  tail.position.set(-0.2, 0.05, 0);
  body.add(tail);
  const head = new T.Group();
  head.position.set(0.16, 0.6, 0);
  body.add(head);
  const arms = [];
  const skull = new T.Mesh(new T.SphereGeometry(0.262, 28, 20), white);
  skull.scale.set(.99,1,1.08);head.add(skull);
  const muzzle = new T.Mesh(new T.SphereGeometry(.124,22,14),white);
  muzzle.scale.set(.63,.60,1.04); muzzle.position.set(.213,-.068,0);head.add(muzzle);
  const grin = new T.Mesh(new T.SphereGeometry(.057,16,10),matte("#3d2330"));
  grin.scale.set(.32,1,1.33);grin.position.set(.267,-.105,0);head.add(grin);
  const tongue=new T.Mesh(new T.SphereGeometry(.023,12,9),matte("#d47b7c"));
  tongue.scale.x=.36;tongue.position.set(.287,-.127,.012);head.add(tongue);
  for (const s of [-1, 1]) {
    const patch = new T.Mesh(new T.SphereGeometry(0.08, 14, 10), black);
    patch.scale.set(0.45, 1.25, 0.95);
    patch.position.set(0.215, 0.03, s * 0.095);
    patch.rotation.x = s * -0.45;
    head.add(patch);
    head.userData.eyes ||= [];
    head.userData.ears ||= [];
    const eye = new T.Mesh(new T.SphereGeometry(.043, 15, 10), matte("#fff8e9"));
    eye.position.set(0.25, 0.05, s * 0.09);
    head.add(eye);
    const pupil = new T.Mesh(new T.SphereGeometry(0.023, 12, 8), glossy("#493222",{roughness:.22}));
    pupil.position.set(0.272, 0.05, s * 0.09);
    head.add(pupil);
    const glint=new T.Mesh(new T.SphereGeometry(.009,8,6),new T.MeshBasicMaterial({color:0xffffff}));
    glint.position.set(.298,.063,s*.09+.009);head.add(glint);
    head.userData.eyes.push(eye,pupil,glint);
    const cheek = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), matte("#ff9fb8"));
    cheek.scale.set(0.4, 0.6, 1);
    cheek.position.set(0.22, -0.07, s * 0.15);
    head.add(cheek);
    const ear = new T.Mesh(new T.SphereGeometry(0.08, 12, 10), black);
    ear.position.set(-0.02, 0.17, s * 0.21);
    head.add(ear);
    head.userData.ears.push(ear);
    // Ручки: от плеча к рулю, пересчитываются каждый кадр (панда держится прямо, а велосипед встаёт)
    const arm = new T.Mesh(new T.CapsuleGeometry(0.055, 0.3, 6, 8), black);
    g.add(arm);
    arms.push({ arm, s });
  }
  const nose = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), black);
  nose.position.set(0.288, -0.036, 0);
  head.add(nose);
  // Protective glasses: dark lenses with a golden bridge.
  const lens = new T.SphereGeometry(0.076, 15, 10);
  const tint = glossy("#3e7e9f", { roughness: 0.17, clearcoat: 0.86, metalness:.26 });
  const frame = new T.TorusGeometry(0.075, 0.012, 7, 16).rotateY(pie / 2);
  const amber = glossy("#cc8e44", { metalness: 0.4 });
  for (const side of [-1, 1]) {
    const glass = new T.Mesh(lens, tint);
    glass.scale.x = 0.33;
    glass.position.set(0.185, 0.168, side * 0.101);
    glass.rotation.z=.59;
    head.add(glass);
    const rim = new T.Mesh(frame, amber);
    rim.position.copy(glass.position);
    rim.rotation.z=.59;
    head.add(rim);
  }
  const bridge = new T.Mesh(new T.BoxGeometry(0.035, 0.025, 0.09), amber);
  bridge.position.set(0.198, 0.179, 0);
  head.add(bridge);
  // Шлем
  // Шлем — шапочкой на макушке, уши торчат по бокам
  const helmet = new T.Mesh(new T.SphereGeometry(0.262, 22, 14, 0, pie * 2, 0, pie * 0.32), glossy(bike.helmet, { roughness: 0.25 }));
  helmet.position.set(-0.03, 0.06, 0);
  helmet.rotation.z = 0.25;
  head.add(helmet);
  const visor = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.02, 16, 1, false, -pie / 2, pie), glossy(bike.helmet, { roughness: 0.25 }));
  visor.position.set(0.18, 0.17, 0);
  visor.rotation.z = -0.25;
  head.add(visor);
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new T.Mesh(new T.CapsuleGeometry(0.06, 0.32, 6, 8), black);
    g.add(leg);
    legs.push({ leg, s });
  }
  // Пламя у ракеты
  let fire = null;
  if (bike.fire) {
    fire = glowSprite("#ff9a3f", 0.7, 0.9);
    fire.position.set(-0.35, 0.25, 0);
    g.add(fire);
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  body.scale.setScalar(1.26);
  return { group: g, wheels, pedals, legs, arms, head, body, parcel, cargo, satchel, ribbons, cardboard, fire, linkMap, chainCogs, crank: new T.Vector3(...crank) };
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
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();
    this.scene.fog = new T.Fog(0xd6f1ff, 40, 120);
    this.camera = new T.PerspectiveCamera(34, 1, 0.1, 400);
    this.hemi = new T.HemisphereLight(0xffffff, 0x88c870, 1.15);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xfff0d8, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, top: 8, bottom: -6, near: 1, far: 50 });
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.4, 1.35);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer);
    this.glow = { on: true, slow: 0, seen: 0 };
    this.trackGroup = new T.Group();
    this.scene.add(this.trackGroup);
    this.makeParticles();
    this.camX = 0;
    this.camY = 2;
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
  // ---------- Трасса ----------
  setTrack(track) {
    const G = this.trackGroup;
    G.traverse((o) => o.geometry && o.geometry.dispose());
    G.clear();
    this.track = track;
    this.deliveryMills=[];
    const th = THEMES[track.theme];
    this.theme = th;
    const g = makeGround(track.ground);
    this.g = g;
    const R = rng(track.index * 977 + 3);
    this.scene.background = canvasTexture(4, 256, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, th.sky[0]);
      gr.addColorStop(1, th.sky[1]);
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
    });
    this.scene.fog.color.set(th.fog);
    const x0 = -25,
      x1 = track.length + 40;
    // Поверхность: газон по краям, дорожка посередине
    const xs = [];
    for (let x = x0; x <= x1; x += 0.4) xs.push(x);
    const zs = [FRONT, FRONT - 0.2, 3.1, 1.65, 0.75, 0.55, -0.55, -0.75, -2.5, -6, -12, -22];
    const pos = [],
      col = [],
      idx = [];
    const c = new T.Color(),
      cg = new T.Color(th.grass),
      cg2 = new T.Color(th.grass2),
      cp = new T.Color(th.path);
    zs.forEach((z, j) => {
      for (const x of xs) {
        let y = g(x);
        if (z < -2) y += Math.max(0, Math.sin(x * 0.3 + z) * 0.6) * Math.min(1, (-2 - z) / 6);
        pos.push(x, y, z);
        if (Math.abs(z) <= 0.56) c.copy(cp).multiplyScalar(0.95 + 0.05 * Math.sin(x * 3));
        else c.copy(cg).lerp(cg2, 0.5 + 0.5 * Math.sin(x * 1.3 + z * 2));
        col.push(c.r, c.g, c.b);
      }
    });
    const n = xs.length;
    for (let j = 0; j < zs.length - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i,
          b = a + n;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const top = new T.BufferGeometry();
    top.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    top.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    top.setIndex(idx);
    top.computeVertexNormals();
    const topMesh = new T.Mesh(top, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    topMesh.receiveShadow = true;
    G.add(topMesh);
    // Разрез земли: слои
    {
      const rows = 14,
        fp = [],
        fc = [],
        fi = [];
      const d0 = new T.Color(th.dirt[0]),
        d1 = new T.Color(th.dirt[1]),
        d2 = new T.Color(th.dirt[2]);
      xs.forEach((x) => {
        const t0 = g(x) - 0.05;
        for (let r = 0; r <= rows; r++) {
          const y = t0 + ((-6 - t0) * r) / rows,
            depth = t0 - y;
          const band = Math.sin((depth + Math.sin(x * 0.5) * 0.3) * 2.6) * 0.5 + 0.5;
          c.copy(d0).lerp(d1, clamp(depth / 2, 0, 1)).lerp(d2, clamp((depth - 2) / 4, 0, 1));
          if (band > 0.75) c.lerp(d0, 0.15);
          if (depth < 0.15) c.lerp(new T.Color(th.lip), 0.5);
          fp.push(x, y, FRONT);
          fc.push(c.r, c.g, c.b);
        }
      });
      for (let i = 0; i < xs.length - 1; i++)
        for (let r = 0; r < rows; r++) {
          const a = i * (rows + 1) + r,
            b = a + rows + 1;
          fi.push(a, b, a + 1, a + 1, b, b + 1);
        }
      const face = new T.BufferGeometry();
      face.setAttribute("position", new T.Float32BufferAttribute(fp, 3));
      face.setAttribute("color", new T.Float32BufferAttribute(fc, 3));
      face.setIndex(fi);
      face.computeVertexNormals();
      G.add(new T.Mesh(face, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide })));
    }
    this.decorate(track, th, g, R, x0, x1);
    if (th.deco === "park" || th.deco === "city") {
      this.deliveryLane(g, x0, x1);
      this.addDeliveryMill(g,5.49,-8.70,.88);
      if(track.length>39)this.addDeliveryMill(g,track.length*.66,-10.9,.88);
    }
    // Таблички через каждые 10 м после ворот
    for (let m = 10; CONFIG.gate + m < track.length; m += 10) {
      const x = CONFIG.gate + m;
      const sign = new T.Group();
      const post = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.1, 8), matte("#a8743f"));
      post.position.y = 0.55;
      sign.add(post);
      const plate = new T.Mesh(new RoundedBoxGeometry(0.7, 0.4, 0.06, 2, 0.05), new T.MeshStandardMaterial({ map: label(m + " м", "#ffffff", "#2a4a8a"), roughness: 0.6 }));
      plate.position.y = 1.2;
      sign.add(plate);
      sign.position.set(x, g(x), -1.1);
      sign.traverse((o) => o.isMesh && (o.castShadow = true));
      G.add(sign);
    }
    // Стартовые ворота — арка с шариками
    G.add(this.arch(CONFIG.gate, g(CONFIG.gate), "СТАРТ", "#3fdc7a"));
    // Финиш: арка, почтовый ящик, друг-получатель
    G.add(this.arch(track.length, g(track.length), "ФИНИШ", "#ff4f6d", true));
    const box = new T.Group();
    const bx = new T.Mesh(new RoundedBoxGeometry(0.5, 0.6, 0.42, 2, 0.1), glossy("#3f6bff"));
    bx.position.y = 1.15;
    box.add(bx);
    const leg = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.9, 8), matte("#555"));
    leg.position.y = 0.45;
    box.add(leg);
    box.position.set(track.length + 2.2, g(track.length + 2.2), -1.0);
    box.traverse((o) => o.isMesh && (o.castShadow = true));
    G.add(box);
    this.friend = this.bunny();
    this.friend.position.set(track.length + 3.2, g(track.length + 3.2), -0.6);
    this.friend.rotation.y = -0.9;
    G.add(this.friend);
    // Звёздочки
    this.stars = track.stars.map(([x, y, h]) => {
      const m = new T.Mesh(starGeo, glowing(h === "high" ? "#ffd23f" : "#7fe8ff", 1.6));
      m.position.set(x, y, 0);
      m.castShadow = true;
      const halo = glowSprite(h === "high" ? "#ffe066" : "#9ff0ff", 1.4, 0.6);
      halo.position.copy(m.position);
      G.add(m, halo);
      return { mesh: m, halo, taken: false, base: y };
    });
    // Флажок рекорда
    this.recordFlag = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2, 8), matte("#ffffff"));
    pole.position.y = 1;
    this.recordFlag.add(pole);
    const cloth = new T.Mesh(new T.PlaneGeometry(0.9, 0.5), new T.MeshStandardMaterial({ map: label("рекорд", "#ffc533", "#7a3f00", 128, 64), side: T.DoubleSide }));
    cloth.position.set(0.45, 1.7, 0);
    this.recordFlag.add(cloth);
    this.recordFlag.visible = false;
    G.add(this.recordFlag);
    // Свет следует за велосипедом
    this.sun.position.set(-6, 14, 10);
  }
  arch(x, y, text, color, finish) {
    const g = new T.Group();
    for (const z of [-1.1, 1.1]) {
      const p = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 2.6, 10), glossy("#ffffff"));
      p.position.set(0, 1.3, z);
      g.add(p);
    }
    const top = new T.Mesh(new RoundedBoxGeometry(0.2, 0.5, 2.6, 2, 0.06), new T.MeshStandardMaterial({ color: color, roughness: 0.5 }));
    top.position.y = 2.7;
    g.add(top);
    const plate = new T.Mesh(new T.PlaneGeometry(2.2, 0.46), new T.MeshBasicMaterial({ map: label(text, color, "#ffffff", 256, 54) }));
    plate.position.set(0.11, 2.7, 0);
    plate.rotation.y = pie / 2;
    g.add(plate);
    // Шарики
    const cols = ["#ff4f6d", "#ffd23f", "#3fb4ff", "#3fdc7a", "#b47cff"];
    for (let k = 0; k < 6; k++) {
      const b = new T.Mesh(new T.SphereGeometry(0.2, 14, 10), glossy(cols[k % 5], { roughness: 0.2 }));
      b.scale.y = 1.2;
      b.position.set(0, 2.95 + (k % 2) * 0.15, -1.2 + k * 0.48);
      g.add(b);
    }
    if (finish) {
      const chk = new T.Mesh(
        new T.PlaneGeometry(0.6, 2.2),
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          map: canvasTexture(16, 64, (c) => {
            for (let i = 0; i < 2; i++)
              for (let j = 0; j < 8; j++) {
                c.fillStyle = (i + j) % 2 ? "#222" : "#fff";
                c.fillRect(i * 8, j * 8, 8, 8);
              }
          }),
        }),
      );
      chk.rotation.set(-pie / 2, 0, 0);
      chk.position.set(0, 0.02, 0);
      g.add(chk);
    }
    g.position.set(x, y, 0);
    g.traverse((o) => o.isMesh && (o.castShadow = true));
    return g;
  }
  bunny() {
    const g = new T.Group();
    const fur = matte("#ffffff"),
      pink = matte("#ffb3c8");
    const body = new T.Mesh(new T.SphereGeometry(0.3, 18, 12), fur);
    body.scale.set(0.9, 1.1, 0.85);
    body.position.y = 0.33;
    g.add(body);
    const head = new T.Group();
    head.position.y = 0.82;
    g.add(head);
    head.add(new T.Mesh(new T.SphereGeometry(0.25, 18, 12), fur));
    for (const s of [-1, 1]) {
      const ear = new T.Mesh(new T.CapsuleGeometry(0.07, 0.34, 6, 10), fur);
      ear.position.set(s * 0.1, 0.36, 0);
      ear.rotation.z = -s * 0.15;
      head.add(ear);
      const eye = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), glossy("#1d1420", { roughness: 0.15 }));
      eye.position.set(s * 0.09, 0.04, 0.22);
      head.add(eye);
      const cheek = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), pink);
      cheek.scale.set(1, 0.6, 0.4);
      cheek.position.set(s * 0.15, -0.05, 0.19);
      head.add(cheek);
    }
    g.userData.head = head;
    g.traverse((o) => o.isMesh && (o.castShadow = true));
    g.scale.setScalar(1.3);
    return g;
  }
  deliveryLane(g, x0, x1) {
    // All extras are outside collision simulation; instancing keeps the street inexpensive.
    const lists={plaster:[],roof:[],trim:[],glass:[],shade:[],plant:[],bloom:[],iron:[],amber:[],paving:[]};
    const houses=[0xd89a69,0xe6b984,0xcd8c70,0xe0c09b];
    const tiles=[0x9b4838,0xb85b43,0xc96b4e,0xd37f55];
    const stones=[0xa49d90,0xb6a295,0x948e88,0xb3a99b,0xaca19a];
    const leaf=[0x608840,0x7f9b4e,0x598545,0x9ea74c];
    const blooms=[0xd24463,0xe97c8e,0xf2bc68,0xffe6b0];
    const add=(name,x,y,z,a,b,c,k=0xffffff,rx=0,ry=0,rz=0)=>lists[name].push([x,y,z,a,b,c,k,rx,ry,rz]);
    for(let i=0,x=x0+2;x<x1;x+=5.2,i++){
      const z=-4.6-(i%3)*.65, y=g(x),h=2.68+(i%4)*.47,C=houses[i%4],face=z+1;
      add("plaster",x,y+h/2,z,4.2,h,2,C);
      add("trim",x,y+.19,face,4.27,.34,.11,0xa99785);
      add("trim",x,y+h-.05,face+.08,4.32,.16,.19,0xc88d66);
      for(const s of [-1,1]) for(let u=0;u<5;u++)for(let v=0;v<6;v++){
        add("roof",x-1.94+u*.957,y+h+.86-v*.137,z+s*(.095+v*.266),1.01,.082,.314,tiles[(i+u+v*2)%4],s*.48);
      }
      add("trim",x,y+h+.88,z,4.85,.154,.18,0xa25038);
      for(const k of [-1,0,1]){
        const wx=x+k*1.25, wy=y+h*.73;
        add("trim",wx,wy,face+.029,.62,.75,.105,0xad6d51);
        add("glass",wx,wy,face+.09,.44,.55,.055,(i+k+6)%3===0?0x81b3c9:0x6593ab);
        add("trim",wx,wy,face+.122,.052,.56,.035,0x805038);
        add("trim",wx,wy+.028,face+.12,.46,.046,.039,0x805038);
        add("trim",wx,wy-.38,face+.21,.76,.116,.34,0xbc7b51);
        for(let l=0;l<5;l++){
          add("plant",wx+(l-2)*.13,wy-.28,face+.265,.123,.14,.123,leaf[(l+i)%4]);
          add("bloom",wx+(l-2)*.121,wy-.159+Math.sin(l+i)*.06,face+.29,.072,.062,.060,blooms[(l+i)%4]);
        }
      }
      add("trim",x-.69,y+.59,face+.054,.87,1.18,.128,0x694938);
      add("trim",x-.69,y+1.11,face+.09,.97,.11,.14,0xb38262);
      add("glass",x-.69,y+.81,face+.125,.54,.42,.045,0x80a1af);
      add("glass",x+.80,y+.77,face+.068,1.14,.61,.09,0x719aac);
      // Thick painted shutters and trailing ivy replace flat facade squares.
      for(const wx of [x-1.25,x+1.25]){
        for(const s of [-1,1]){
          add("trim",wx+s*.388,y+h*.73,face+.084,.18,.61,.064,i%2?0x745a48:0x527355,0,s*.14);
          for(let k=0;k<3;k++) add("trim",wx+s*.393,y+h*.73+(k-1)*.142,face+.124,.138,.027,.037,i%2?0xa57452:0x78966b);
        }
      }
      if(i%3!==2){
        for(let j=0;j<12;j++){
          const k=j/11, cx=x+1.9+.11*Math.sin(j*1.67),cy=y+.25+(h-.20)*k;
          add("plant",cx,cy,face+.096,.13,.16,.08,leaf[(j+i)%4],0,0,.54*Math.sin(j*2.7));
          if(j%3===0)add("bloom",cx+.093,cy+.025,face+.149,.049,.043,.045,blooms[(j+i)%4]);
        }
      }
      for(let j=0;j<12;j++){
        const sx=x-1.65+j*.283;
        add("shade",sx,y+1.44,face+.42,.284,.045,.67,j%2?0xf9e4c6:0xb64943,.20);
        add("shade",sx,y+1.32,face+.74,.282,.172,.037,j%2?0xf9e4c6:0xb64943);
      }
      const l=x+2.35,zl=-2.13,Y=g(l);
      add("iron",l,Y+.91,zl,.062,1.82,.062,0x42413a);
      add("iron",l,Y+.09,zl,.17,.18,.17,0x42413a);
      add("amber",l,Y+1.91,zl,.22,.23,.22,0xffc777);
      add("iron",l,Y+2.05,zl,.26,.08,.26,0x3f423a);
      add("iron",l,Y+1.76,zl,.23,.076,.23,0x3f423a);
      // The slatted wooden benches by the shopfronts echo the street in the
      // cover. They are batched with the facade, beyond the cycling path.
      if(i%2===0){
        const bx=x+1.26,bz=-1.65,by=g(bx),iron=0x3b5145;
        for(let j=0;j<4;j++)add("trim",bx,by+.39,bz-.24+.147*j,1.63,.075,.128,j%2?0xa46b42:0xb97644);
        for(let j=0;j<3;j++)add("trim",bx,by+.57+j*.115,bz-.30-j*.027,1.64,.094,.069,0xb47850,0,0,.006);
        for(const s of [-1,1]){
          const ax=bx+s*.59;
          add("iron",ax,by+.22,bz-.22,.085,.44,.086,iron,-.13);
          add("iron",ax,by+.19,bz+.19,.083,.39,.089,iron,.17);
          add("iron",ax,by+.48,bz-.29,.072,.56,.080,iron,-.22);
          add("iron",ax,by+.57,bz-.045,.10,.065,.50,iron);
          for(let j=0;j<3;j++)add("iron",ax,by+.57+j*.115,bz-.255-j*.027,.038,.033,.019,0xc1874f);
        }
      }
    }
    for(let i=0,x=x0;x<x1;x+=1.1,i++){
      const side=i%4<3?1:-1,z=side*(1.15+(i%7)*.29),y=g(x);
      const n=i*.72;
      for(let j=0;j<3;j++){
        const d=(j-1)*.12;
        add("plant",x+d,y+.11,z,.13,.14,.12,leaf[(j+i)%4],0,n);
        add("bloom",x+d+.017,y+.239,z,.046,.039,.043,blooms[(j+i)%4],0,n);
      }
    }
    for(let j=0,x=x0;x<x1;x+=.442,j++){
      for(let k=0;k<4;k++){
        const px=x+(k%2)*.217, py=g(px)+.018;
        add("paving",px,py,.40-k*.267,.425,.049,.248,stones[(j*3+k*2+Math.floor(j/3))%5],0,Math.sin(j*4.3+k)*.055);
      }
      for(const side of [-1,1]) add("paving",x,g(x)+.035,side*.67,.427,.10,.125,stones[(j+3)%5]);
    }
    const o=new T.Object3D(), shadeTint=new T.Color();
    for(const [name,items] of Object.entries(lists)){
      const geo=name==="plant"||name==="bloom" ? new T.IcosahedronGeometry(1,1) : name==="paving" ? new RoundedBoxGeometry(1,1,1,1,.14) : new T.BoxGeometry(1,1,1);
      const material=name==="amber"?glowing("#ffffff",.49):materialStreet(name);
      if(name==="amber")material.emissive.set(0xd38c42);
      const chunks = new Map();
      for(const row of items){
        const index=Math.floor(row[0]/19);
        if(!chunks.has(index))chunks.set(index,[]);
        chunks.get(index).push(row);
      }
      for(const rows of chunks.values()){
        const mesh=new T.InstancedMesh(geo,material,rows.length);
        for(let i=0;i<rows.length;i++){
          const [x,y,z,a,b,c,k,rx,ry,rz]=rows[i];
          o.position.set(x,y,z);o.scale.set(a,b,c);o.rotation.set(rx,ry,rz);o.updateMatrix();
          mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,shadeTint.setHex(k));
        }
        mesh.computeBoundingSphere();
        mesh.receiveShadow=name==="paving";
        this.trackGroup.add(mesh);
      }
    }
  }
  addDeliveryMill(g,x,z,scale) {
    const tower=new T.Group();tower.position.set(x,g(x)-.18,z);tower.scale.setScalar(scale);
    tower.name="courier-lane-windmill";
    this.trackGroup.add(tower);
    const stucco=matte("#e3bb88"), red=matte("#a14441"), brown=matte("#765343"), cream=matte("#f7d8a4");
    const box=new T.BoxGeometry(1,1,1);
    const part=(parent,geo,m,x,y,z,wx=1,wy=1,wz=1)=>{
      const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(wx,wy,wz);parent.add(o);return o;
    };
    part(tower,new T.CylinderGeometry(.76,1.18,4,12),stucco,0,2,0);
    part(tower,new T.CylinderGeometry(.94,1.17,.23,12),brown,0,.2,0);
    part(tower,new T.ConeGeometry(1.02,1.19,12),red,0,4.56,0);
    part(tower,box,brown,0,1.01,1.07,.53,.9,.071);
    for(const x of [-.54,.50]){
      part(tower,box,brown,x,2.52,.83,.31,.46,.085);
      part(tower,box,cream,x,2.54,.875,.218,.36,.061);
    }
    const rotor=new T.Group();rotor.name="red-windmill-sails";rotor.position.set(0,3.8,.89);tower.add(rotor);
    for(let i=0;i<4;i++){
      const blade=new T.Group();blade.rotation.z=i*Math.PI/2+.24;rotor.add(blade);
      part(blade,box,brown,0,1.04,0,.112,2.15,.095);
      part(blade,box,red,.21,1.39,.029,.39,1.30,.058);
      for(let j=0;j<4;j++)part(blade,box,cream,.21,.94+j*.28,.062,.36,.039,.037);
    }
    part(rotor,new T.SphereGeometry(.19,12,8),red,0,0,.11);
    this.deliveryMills.push({rotor,phase:x*.16});
  }
  decorate(track, th, g, R, x0, x1) {
    const G = this.trackGroup;
    const add = (m, x, z, s = 1) => {
      m.position.set(x, g(x) - 0.05, z);
      m.scale.multiplyScalar(s);
      m.traverse((o) => o.isMesh && (o.castShadow = true));
      G.add(m);
    };
    const tree = (color, pine) => {
      const t = new T.Group();
      const trunk = new T.Mesh(new T.CylinderGeometry(0.12, 0.17, 1, 8), matte("#8a5a35"));
      trunk.position.y = 0.5;
      t.add(trunk);
      if (pine)
        for (let k = 0; k < 3; k++) {
          const cone = new T.Mesh(new T.ConeGeometry(0.8 - k * 0.2, 1, 8), matte(color, { flatShading: true }));
          cone.position.y = 1.1 + k * 0.55;
          t.add(cone);
          if (th.deco === "snow") {
            const cap = new T.Mesh(new T.ConeGeometry(0.45 - k * 0.1, 0.4, 8), matte("#ffffff"));
            cap.position.y = 1.45 + k * 0.55;
            t.add(cap);
          }
        }
      else {
        const crown = new T.Mesh(new T.IcosahedronGeometry(0.85, 1), matte(color, { flatShading: true }));
        crown.position.y = 1.5;
        t.add(crown);
      }
      return t;
    };
    const greens = ["#3fbf5a", "#5bd46d", "#2fa04c", "#7fdc6a"];
    for (let x = x0; x < x1; x += 3 + R() * 4) {
      const z = -2.2 - R() * 10;
      const d = th.deco;
      if (d === "park" || d === "meadow") add(tree(d === "meadow" ? ["#7fcf3f", "#a8dc4f", "#5fb83f"][Math.floor(R() * 3)] : greens[Math.floor(R() * 4)], R() < 0.3), x, z, 0.8 + R() * 0.8);
      else if (d === "snow") add(tree(["#2e8a64", "#3a9c72"][Math.floor(R() * 2)], true), x, z, 0.8 + R() * 0.9);
      else if (d === "beach") {
        const p = new T.Group();
        const trunk = new T.Mesh(new T.CylinderGeometry(0.1, 0.16, 2.6, 8), matte("#b8864f"));
        trunk.position.y = 1.3;
        trunk.rotation.z = 0.15;
        p.add(trunk);
        for (let k = 0; k < 6; k++) {
          const leaf = new T.Mesh(new T.ConeGeometry(0.18, 1.4, 4), matte("#3fbf5a", { flatShading: true }));
          leaf.position.set(0.2, 2.6, 0);
          leaf.rotation.set(0, (k * pie) / 3, 1.9);
          p.add(leaf);
        }
        add(p, x, z, 0.8 + R() * 0.5);
      } else if (d === "city") {
        const hgt = 2 + R() * 5;
        const b = new T.Mesh(new RoundedBoxGeometry(2.2, hgt, 2, 2, 0.1), matte(["#ffd6e0", "#d6e8ff", "#fff0c8", "#e0d6ff"][Math.floor(R() * 4)]));
        b.position.y = hgt / 2;
        const grp = new T.Group();
        grp.add(b);
        for (let wy = 0.8; wy < hgt - 0.5; wy += 1) {
          for (const wx of [-0.5, 0.5]) {
            const w = new T.Mesh(new T.PlaneGeometry(0.45, 0.55), new T.MeshStandardMaterial({ color: "#9fd8ff", emissive: "#fff3c0", emissiveIntensity: R() < 0.3 ? 0.6 : 0.05 }));
            w.position.set(wx, wy, 1.01);
            grp.add(w);
          }
        }
        add(grp, x, z - 2, 1);
      } else if (d === "candy") {
        const lol = new T.Group();
        const stick = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 2, 8), matte("#ffffff"));
        stick.position.y = 1;
        lol.add(stick);
        const candy = new T.Mesh(
          new T.CylinderGeometry(0.6, 0.6, 0.18, 24),
          new T.MeshStandardMaterial({
            roughness: 0.3,
            map: canvasTexture(64, 64, (c) => {
              const cols = ["#ff4f8b", "#ffffff", "#ffd23f", "#3fb4ff"];
              for (let k = 0; k < 12; k++) {
                c.fillStyle = cols[k % 4];
                c.beginPath();
                c.moveTo(32, 32);
                c.arc(32, 32, 32, (k * pie) / 6, ((k + 1) * pie) / 6);
                c.fill();
              }
            }),
          }),
        );
        candy.rotation.x = pie / 2;
        candy.position.y = 2.3;
        lol.add(candy);
        add(lol, x, z, 0.8 + R() * 0.6);
      }
    }
    // Фон темы
    if (th.deco === "beach") {
      const sea = new T.Mesh(new T.PlaneGeometry(400, 80), new T.MeshStandardMaterial({ color: "#3fb4ff", roughness: 0.2, emissive: "#1f7fd0", emissiveIntensity: 0.15 }));
      sea.rotation.x = -pie / 2;
      sea.position.set(track.length / 2, -0.3, -50);
      G.add(sea);
    }
    if (th.deco === "snow" || th.deco === "meadow") {
      for (let k = 0; k < 12; k++) {
        const h = 10 + R() * 12;
        const m = new T.Mesh(new T.ConeGeometry(7 + R() * 5, h, 6), matte(th.deco === "snow" ? "#b8c8ef" : "#9cd0a0", { flatShading: true }));
        m.position.set(x0 + k * ((x1 - x0) / 11), h / 2 - 1, -45 - R() * 15);
        G.add(m);
        if (th.deco === "snow") {
          const cap = new T.Mesh(new T.ConeGeometry(2.6, h * 0.3, 6), matte("#ffffff", { flatShading: true }));
          cap.position.set(m.position.x, h - 1 - h * 0.15, m.position.z + 0.6);
          G.add(cap);
        }
      }
    }
    // Облака
    this.clouds = [];
    for (let k = 0; k < 14; k++) {
      const c = new T.Group();
      for (let p = 0; p < 4; p++) {
        const s = new T.Mesh(new T.SphereGeometry(1 + R() * 0.8, 14, 10), new T.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.3 }));
        s.position.set(p * 1.1 - 1.6, Math.sin(p) * 0.4, 0);
        s.scale.y = 0.7;
        c.add(s);
      }
      c.position.set(x0 + R() * (x1 - x0), 9 + R() * 6, -20 - R() * 15);
      G.add(c);
      this.clouds.push(c);
    }
    // Цветы вдоль дорожки спереди
    const petal = new T.SphereGeometry(0.07, 8, 6);
    const fcols = th.deco === "snow" ? ["#ffffff", "#9fd8ff"] : th.deco === "candy" ? ["#ffffff", "#ffd23f", "#3fb4ff"] : ["#ff6fa8", "#ffd23f", "#ffffff", "#b47cff", "#ff8f3f"];
    for (let x = x0; x < x1; x += 0.8 + R() * 1.2) {
      const f = new T.Group();
      const c = fcols[Math.floor(R() * fcols.length)];
      for (let p = 0; p < 5; p++) {
        const pe = new T.Mesh(petal, matte(c));
        pe.position.set(Math.cos((p / 5) * pie * 2) * 0.07, 0.16, Math.sin((p / 5) * pie * 2) * 0.07);
        pe.scale.y = 0.5;
        f.add(pe);
      }
      const mid = new T.Mesh(petal, matte("#ffd23f"));
      mid.position.y = 0.17;
      mid.scale.setScalar(0.6);
      f.add(mid);
      f.position.set(x, g(x), 1.0 + R() * 1.2);
      G.add(f);
    }
  }
  // ---------- Велосипед ----------
  setBike(bike, parcelEmoji) {
    if (this.rider) this.rider.group.removeFromParent();
    this.rider = rider(bike);
    this.scene.add(this.rider.group);
    this.rider.parcel.material.map = canvasTexture(64, 64, (x) => {
      x.font = "52px 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(parcelEmoji || "📦", 32, 36);
    });
    this.rider.parcel.material.needsUpdate = true;
    this.shadows = [0, 1].map(() => {
      const m = new T.Mesh(new T.PlaneGeometry(0.9, 0.5), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      m.rotation.x = -pie / 2;
      this.scene.add(m);
      return m;
    });
    this.spin = 0;
    this.fallen = 0;
  }
  // Расставить велосипед по состоянию заезда
  syncRide(ride, dt) {
    const rd = this.rider;
    if (!rd || !this.g) return;
    const g = this.g,
      R = CONFIG.wheel;
    const x = ride.x,
      y = g(x) + R;
    rd.group.position.set(x, y, 0);
    if (!this.fallen) rd.group.rotation.z = ride.a;
    const moving = ride.state === "ride";
    this.spin += (moving ? CONFIG.speed / R : 0) * dt;
    for (const w of rd.wheels) w.rotation.z = -this.spin;
    rd.pedals.rotation.z = -this.spin * .45;
    rd.chainCogs[0].rotation.z=-this.spin;
    rd.chainCogs[1].rotation.z=rd.pedals.rotation.z;
    rd.linkMap.offset.x=this.motion.matches?0:T.MathUtils.euclideanModulo(this.spin*.18,1);
    const tip = ride.cfg.tip;
    const danger = moving ? clamp((ride.a - ride.slope(x) - (tip - 0.24)) / 0.24, 0, 1) : 0;
    rd.cargo.rotation.z = moving && !this.motion.matches ? Math.sin(this.spin * 0.75) * (0.05 + 0.19 * danger) - ride.a * 0.1 : 0;
    rd.cardboard.color.setRGB(1, 0.60 - 0.28 * danger, 0.14);
    rd.cargo.position.y = 0.73 + (moving && !this.motion.matches ? 0.024 * Math.sin(this.spin * 1.46) : 0);
    const wave=(!this.motion.matches && moving)?1:0;
    for(const [i,{mesh,base}] of rd.ribbons.entries()){
      const pos=mesh.geometry.attributes.position;
      for(let j=0;j<pos.count;j++){
        const u=(base[j*3]+.265-i*.05)/(.53-i*.10);
        pos.setXYZ(j,-u*(.53-i*.10),base[j*3+1]+(.052*Math.sin(this.time*9-u*5+i)*wave+.095-i*.045)*u,Math.sin(this.time*7-u*5+i)*u*.046*wave);
      }
      pos.needsUpdate=true;
      mesh.geometry.computeVertexNormals();
    }
    rd.satchel.rotation.z=Math.sin(this.spin*.58)*.095*wave-.22*ride.a;
    // Панда держится почти прямо: тело поворачивается назад относительно рамы
    if (!this.fallen) rd.body.rotation.z = -ride.a * 0.72;
    rd.body.updateMatrix();
    const fromBody = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(rd.body.matrix);
    rd.arms.forEach(({ arm, s }) => {
      const sh = fromBody(0.14, 0.38, s * 0.15),
        grip = this.fallen ? fromBody(0.36, 0.2, s * 0.24) : new T.Vector3(0.8, 0.8, s * 0.24);
      arm.position.copy(sh).add(grip).multiplyScalar(0.5);
      arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), grip.clone().sub(sh).normalize());
      arm.scale.y = sh.distanceTo(grip) / 0.41;
    });
    // Ножки к педалям
    rd.legs.forEach(({ leg, s }) => {
      const ang = -this.spin * 0.45 + (s > 0 ? 0 : pie);
      const foot = new T.Vector3(rd.crank.x + Math.sin(-ang) * 0.18, rd.crank.y + Math.cos(-ang) * 0.18 * -1, s * 0.12);
      foot.set(rd.crank.x - Math.sin(ang) * 0.18, rd.crank.y + Math.cos(ang) * 0.18, s * 0.12);
      const hip = fromBody(0.04, 0.06, s * 0.12);
      leg.position.copy(hip).add(foot).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), foot.clone().sub(hip).normalize());
      leg.scale.y = hip.distanceTo(foot) / 0.44;
    });
    // Голова держит взгляд вперёд, панда радуется на заднем колесе
    // Мордочка повёрнута к зрителю
    rd.head.rotation.set(0, -0.85, -ride.a * 0.2 + (moving ? Math.sin(this.spin * 0.9) * 0.05 : 0));
    // Живая мордочка: моргает, ушки трепещут на ветру, от звёздочки голова радостно «пружинит»
    const hu = rd.head.userData,
      tt = this.time;
    if (hu.eyes) {
      if (hu.blinkAt == null || tt > hu.blinkAt + 0.13) hu.blinkAt = tt + 1.5 + Math.random() * 3;
      const open = tt > hu.blinkAt ? 0.1 : 1;
      for (const e of hu.eyes) e.scale.y = open;
      hu.ears.forEach((e, i) => {
        const wind = moving ? 1 : 0.15;
        e.scale.set(1 + Math.sin(tt * 17 + i * 2) * 0.1 * wind, 1 - Math.sin(tt * 17 + i * 2) * 0.08 * wind, 1);
        e.position.x = -0.02 - 0.02 * wind;
      });
      const joy = Math.max(0, 1 - (tt - (this.joyAt ?? -9)) * 2.2);
      rd.head.scale.setScalar(1 + Math.sin(joy * pie * 3) * joy * 0.16);
    }
    if (rd.fire) rd.fire.scale.setScalar(moving ? 0.6 + Math.sin(this.time * 30) * 0.12 : 0.001);
    // Тени под колёсами: под передним — чем выше колесо, тем меньше и бледнее
    const fw = ride.frontWheel();
    const [s0, s1] = this.shadows;
    s0.position.set(x, g(x) + 0.02, 0);
    const fh = fw[1] - R - g(fw[0]);
    s1.position.set(fw[0], g(fw[0]) + 0.02, 0);
    s1.scale.setScalar(Math.max(0.35, 1 - fh * 0.5));
    s1.material.opacity = Math.max(0.25, 1 - fh * 0.6);
    // Пыль из-под заднего колеса
    if (moving && Math.random() < dt * 14) this.puff([x - 0.2, g(x) + 0.05, 0.1], 1, this.theme.deco === "snow" ? "#ffffff" : this.theme.path, 0.5);
    // Звёздочки
    for (const s of this.stars || []) {
      if (s.taken) continue;
      s.mesh.rotation.y = this.time * 2.4;
      s.mesh.position.y = s.base + Math.sin(this.time * 3 + s.mesh.position.x) * 0.05;
      s.halo.position.y = s.mesh.position.y;
    }
    // Камера: чуть впереди велосипеда, плавно
    const aspect = this.camera.aspect;
    const lookAhead = aspect > 1 ? 2.45 : 1.45;
    const tx = x + lookAhead,
      ty = g(x + 2) + 1.5;
    const a = 1 - Math.pow(0.02, dt);
    this.camX += (tx - this.camX) * a;
    this.camY += (ty - this.camY) * a;
    const vf = T.MathUtils.degToRad(34);
    const needW = aspect > 1 ? 10.9 : 6.9,
      needH = 5.03;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const dist = Math.max(needW / 2 / Math.tan(hf / 2), needH / 2 / Math.tan(vf / 2));
    this.camera.position.set(this.camX + dist*.055, this.camY + dist * 0.165, dist);
    this.camera.lookAt(this.camX, this.camY, 0);
    this.sun.position.set(x - 6, 14, 10);
    this.sun.target.position.set(x, 0, 0);
  }
  // Велосипед ровно у старта (до начала)
  placeAtStart(ride) {
    this.camX = ride.x + 3;
    this.camY = this.g(ride.x) + 1.4;
    this.fallen = 0;
    if (this.rider) {
      this.rider.group.position.z = 0;
      this.rider.group.rotation.set(0, 0, ride.a);
      this.rider.body.rotation.set(0, 0, 0);
      this.rider.body.position.set(0.32, 0.6, 0);
    }
  }
  starTaken(i) {
    const s = this.stars[i];
    if (!s) return;
    s.taken = true;
    this.joyAt = this.time;
    this.burst(s.mesh.position, 26, ["#ffe066", "#ffffff", "#ff9fd0", "#7fe8ff"], 3);
    this.tween(0.4, (p) => {
      s.mesh.scale.setScalar(1 + p * 1.2);
      s.mesh.position.y = s.base + p * 1.2;
      s.halo.material.opacity = 0.6 * (1 - p);
    }).then(() => {
      s.mesh.visible = false;
      s.halo.visible = false;
    });
  }
  resetStars() {
    for (const s of this.stars || []) {
      s.taken = false;
      s.mesh.visible = s.halo.visible = true;
      s.mesh.scale.setScalar(1);
      s.mesh.position.y = s.base;
      s.halo.material.opacity = 0.6;
    }
  }
  showRecord(x) {
    if (!(x > CONFIG.gate + 1) || !this.g) return (this.recordFlag.visible = false);
    this.recordFlag.visible = true;
    this.recordFlag.position.set(x, this.g(x), -0.9);
  }
  // Неудача: нос клюнул вниз или опрокинулся назад — панда мягко падает в траву
  fall(kind) {
    const rd = this.rider;
    if (!rd) return;
    this.fallen = 1;
    const p0 = rd.group.position.clone(),
      a0 = rd.group.rotation.z;
    const g = this.g;
    if (kind === "back") {
      this.tween(0.7, (p) => {
        rd.group.rotation.z = a0 + p * 0.9;
        rd.group.position.set(p0.x - p * 0.6, Math.max(g(p0.x - p * 0.6) + 0.3, p0.y + Math.sin(p * pie) * 0.2), p * 0.3);
      });
    } else {
      this.tween(0.5, (p) => {
        rd.group.rotation.z = a0 * (1 - p) - Math.sin(p * pie) * 0.15;
      });
    }
    // Панда соскакивает и садится рядом, над головой кружатся звёздочки
    const b0 = rd.body.position.clone();
    this.tween(0.8, (p) => {
      rd.body.position.set(b0.x + (kind === "back" ? -p * 0.6 : p * 0.5), b0.y + Math.sin(p * pie) * 0.5 - p * 0.35, p * 0.5);
      rd.body.rotation.z = (kind === "back" ? 1 : -1) * p * 0.6;
    });
    this.puff([p0.x, g(p0.x) + 0.1, 0.3], 10, "#ffffff", 1.2);
    this.burst(new T.Vector3(p0.x, p0.y + 1.2, 0.3), 12, ["#ffe066", "#ffffff"], 1.5);
  }
  finish() {
    const x = this.track.length;
    this.confetti([x + 1, this.g(x) + 2.5, 0]);
    this.burst(new T.Vector3(x + 2.2, this.g(x) + 1.6, -1), 40, ["#ffe066", "#ff4f6d", "#3fb4ff", "#3fdc7a"], 4);
    this.cheer = this.time;
  }
  // ---------- Частицы ----------
  makeParticles() {
    const n = 500;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.06, 0), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    this.puffs = new T.InstancedMesh(new T.SphereGeometry(0.14, 10, 8), new T.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.8 }), 120);
    this.puffs.frustumCulled = false;
    this.puffPool = Array.from({ length: 120 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1 }));
    this.puffNext = 0;
    for (let i = 0; i < 120; i++) this.puffs.setColorAt(i, new T.Color("#ffffff"));
    const c = 260;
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
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, new T.Color(colors[k % colors.length]));
      this.next = (this.next + 1) % this.pool.length;
      s.p.set(at.x ?? at[0], at.y ?? at[1], at.z ?? at[2] ?? 0);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, (Math.random() - 0.5) * 0.6).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      s.max = s.life = 0.45 + Math.random() * 0.5;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  puff(at, count, color, speed) {
    for (let k = 0; k < count; k++) {
      const s = this.puffPool[this.puffNext];
      this.puffs.setColorAt(this.puffNext, new T.Color(color));
      this.puffNext = (this.puffNext + 1) % this.puffPool.length;
      s.p.set(at[0], at[1], at[2]);
      s.v.set(-Math.random() * speed, Math.random() * speed * 0.6, (Math.random() - 0.5) * speed);
      s.max = s.life = 0.4 + Math.random() * 0.4;
    }
    this.puffs.instanceColor.needsUpdate = true;
  }
  confetti(at) {
    for (let k = 0; k < 130; k++) {
      const s = this.confPool[this.confNext];
      this.confNext = (this.confNext + 1) % this.confPool.length;
      s.p.set(at[0] + (Math.random() - 0.5) * 2, at[1], at[2] + (Math.random() - 0.5));
      s.v.set((Math.random() - 0.5) * 7, 4 + Math.random() * 5, (Math.random() - 0.5) * 3);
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
    for(const {rotor,phase} of this.deliveryMills||[]) rotor.rotation.z=phase+(this.motion.matches?0:t*.39);
    for (const c of this.clouds || []) c.position.x += dt * 0.4;
    // Птички в небе: летят стайкой мимо, машут крыльями и возвращаются с другой стороны
    if (!this.birds) {
      const wingGeo = new T.BufferGeometry();
      wingGeo.setAttribute("position", new T.Float32BufferAttribute([0, 0.05, 0, 0.75, 0.1, 0, 0.7, -0.02, 0, 0, -0.12, 0], 3));
      wingGeo.setIndex([0, 1, 2, 0, 2, 3]);
      const mat = new T.MeshBasicMaterial({ color: "#3b4a6b", side: T.DoubleSide, fog: false });
      this.birds = [0, 1, 2, 3, 4].map((i) => {
        const b = new T.Group();
        const wings = [1, -1].map((sd) => {
          const w = new T.Mesh(wingGeo, mat);
          w.scale.x = sd;
          b.add(w);
          return w;
        });
        b.userData = { wings, off: i * 1.7 - 3 + (i % 2) * 0.6, h: 5 + (i % 3) * 0.7, ph: i * 1.3 };
        b.scale.setScalar(0.55);
        this.scene.add(b);
        return b;
      });
    }
    for (const b of this.birds) {
      const u = b.userData;
      // Круг длиной 60 м вокруг камеры: птицы обгоняют панду
      const lap = ((t * 2.2 + u.off + 318) % 60) - 30;
      b.position.set((this.camX || 0) + lap, u.h + Math.sin(t * 0.8 + u.ph) * 0.4, -14 - u.ph);
      const flap = Math.sin(t * 9 + u.ph) * 0.7;
      u.wings[0].rotation.z = flap;
      u.wings[1].rotation.z = -flap;
    }
    if (this.friend) {
      const happy = this.cheer && t - this.cheer < 3;
      this.friend.position.y = (this.g ? this.g(this.friend.position.x) : 0) + (happy ? Math.abs(Math.sin((t - this.cheer) * 9)) * 0.5 : Math.abs(Math.sin(t * 2)) * 0.04);
    }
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
        s.p.addScaledVector(s.v, dt);
      }
      const f = s.life > 0 ? s.life / s.max : 0;
      d.position.copy(s.p);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(f > 0 ? 1.5 - f * 0.7 : 0);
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
  screen(v) {
    const p = new T.Vector3(...v).project(this.camera),
      r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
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
