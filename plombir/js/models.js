import * as T from "../vendor/three/three.module.min.js?v=9a8ed783";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=9a8ed783";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js?v=9a8ed783";

const materials = new Map(),
  boxes = new Map();
const ball = new T.SphereGeometry(1, 20, 14);
const bead = new T.SphereGeometry(1, 12, 8);
const tube = new T.CylinderGeometry(1, 1, 1, 32);
const pie = Math.PI;
const cream = "#ffebc7",
  berry = "#f36475",
  cocoa = "#422b40";
export const flavors = [
  {
    id: "berry",
    name: "Клубника",
    color: "#ff879e",
    tile: "#ffdce1",
    rim: "#c58b99",
    fleck: "#b74161",
  },
  {
    id: "vanilla",
    name: "Ваниль",
    color: "#ffe4a4",
    tile: "#fff0bd",
    rim: "#d3ae62",
    fleck: "#ba8b55",
  },
  {
    id: "choco",
    name: "Шоколад",
    color: "#aa6a50",
    tile: "#eed6c1",
    rim: "#ba937b",
    fleck: "#613c38",
  },
  {
    id: "mint",
    name: "Мята",
    color: "#8bddb2",
    tile: "#cef0db",
    rim: "#88b39c",
    fleck: "#3e9e83",
  },
  { id: "blueberry", name: "Черника", color: "#a896ff", tile: "#e7ddff", rim: "#a894d7", fleck: "#6852b2", unlock: 5 },
  { id: "banana", name: "Банан", color: "#ffe66d", tile: "#fff5bd", rim: "#c7a84e", fleck: "#bd8945", unlock: 12 },
];
// Отделка: soft — бархатистые зверята и парк, gloss — лакированный фургон и леденцы
let finish = "soft";
function mat(color) {
  if (typeof color !== "string") return color;
  const key = color + finish;
  if (!materials.has(key))
    materials.set(
      key,
      finish === "gloss"
        ? new T.MeshPhysicalMaterial({
            color,
            roughness: 0.3,
            clearcoat: 1,
            clearcoatRoughness: 0.1,
          })
        : new T.MeshStandardMaterial({ color, roughness: 0.44 }),
    );
  return materials.get(key);
}
// Всё, что построено внутри, блестит как леденец
function glossy(build) {
  const was = finish;
  finish = "gloss";
  try {
    return build();
  } finally {
    finish = was;
  }
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mesh(p, geo, color, x, y, z) {
  const m = new T.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
function box(p, x, y, z, w, h, d, c, r = 0.08) {
  const key = [w, h, d, r].join(",");
  if (!boxes.has(key))
    boxes.set(
      key,
      new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)),
    );
  return mesh(p, boxes.get(key), c, x, y, z);
}
export function orb(p, x, y, z, w, h, d, c) {
  const geometry = Math.max(w, h, d) < 0.19 ? bead : ball;
  const m = mesh(p, geometry, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function disk(p, x, y, z, r, h, c) {
  const m = mesh(p, tube, c, x, y, z);
  m.scale.set(r, h, r);
  return m;
}
function line(p, points, r, c) {
  const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  return mesh(
    p,
    new T.TubeGeometry(path, Math.max(6, points.length * 3), r, 7, false),
    c,
    0,
    0,
    0,
  );
}
// Bake fixed parts relative to their moving parent so a whole toy needs only a few draws.
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert(),
    batches = new Map();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
    if (!batches.has(m.material)) batches.set(m.material, []);
    batches.get(m.material).push(g);
  });
  root.clear();
  for (const [material, parts] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = !material.transparent;
    root.add(mesh);
    for (const part of parts) part.dispose();
  }
  return root;
}
function painted(w, h, draw, lit = false) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"));
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return lit
    ? new T.MeshStandardMaterial({ map: texture, roughness: 0.72 })
    : new T.MeshBasicMaterial({ map: texture, transparent: true });
}
const waffle = painted(
  256,
  256,
  (ctx) => {
    const toast=ctx.createLinearGradient(0,0,0,256);
    toast.addColorStop(0,"#bb783d");toast.addColorStop(.14,"#eead63");
    toast.addColorStop(.48,"#efb977");toast.addColorStop(.86,"#cf8d51");toast.addColorStop(1,"#a76d3b");
    ctx.fillStyle=toast;ctx.fillRect(0,0,256,256);
    let seed=105239;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<4200;i++){
      const x=rand()*256,y=rand()*256;
      ctx.fillStyle=i%4?"rgba(136,70,24,.13)":"rgba(255,230,167,.3)";
      ctx.fillRect(x,y,1+rand()*2,.65+rand()*1.9);
    }
    for(const [dy,color,width] of [[0,"#9d532acc",5.5],[-3,"#ffe3a0",4.4],[-5.6,"#fff1c1af",1.3]]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      for(let x=-256;x<=512;x+=32) for(const slope of [-1,1]){
        ctx.moveTo(x,dy);ctx.lineTo(x+slope*256,256+dy);
      }
      ctx.stroke();
    }
  },
  true,
);
waffle.bumpMap=waffle.map;
waffle.bumpScale=.028;
waffle.roughness=.84;
const waferEdgeGeo=new T.TorusGeometry(.435,.026,8,42).rotateX(-pie/2);
const waferEdge=mat("#d49958");
const waferTop=mat("#efb674");
// Subtle churn marks follow the scoop surface and catch the sidelight.
const creams = flavors.map((flavor, index) => {
  const material = painted(
    256,
    128,
    (ctx) => {
      ctx.fillStyle = flavor.color;
      ctx.fillRect(0, 0, 256, 128);
      let seed = 1729 + index;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 2200; i++) {
        const x = random() * 256,
          y = random() * 128;
        ctx.fillStyle =
          i % 3 ? "rgba(255,246,216,.13)" : "rgba(106,52,50,.065)";
        ctx.fillRect(x, y, 1 + 2 * random(), 1 + random());
      }
      for (let i = 0; i < 75; i++) {
        const x = random() * 256,
          y = random() * 128,
          w = 5 + random() * 22;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w * 0.55, y + 3, x + w, y - 2);
        ctx.lineWidth = 0.45 + random() * 1.1;
        ctx.strokeStyle =
          i % 3 ? "rgba(255,243,216,.24)" : "rgba(116,59,55,.10)";
        ctx.stroke();
      }
    },
    true,
  );
  // Сливочный бархат по краям шарика и тонкий влажный блеск сверху
  return new T.MeshPhysicalMaterial({
    map: material.map,
    bumpMap: material.map,
    bumpScale: 0.029,
    roughness: 0.6,
    sheen: 0.8,
    sheenRoughness: 0.45,
    sheenColor: new T.Color("#fff4e4"),
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
  });
});
const scoopShell=new T.SphereGeometry(1,38,26);
{
  const v=scoopShell.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i), y=v.getY(i), z=v.getZ(i);
    const p=1+0.013*Math.sin(13*x+5*y)*Math.cos(14*z-3*y)
      +0.018*Math.sin((x*1.1+y*.8-z)*9)*Math.cos((y-z*.7)*11)
      +0.012*Math.cos(x*31+z*13)*Math.sin(y*18-z*11);
    v.setXYZ(i,x*p,y*p,z*p);
  }
  v.needsUpdate=true;scoopShell.computeVertexNormals();
}
const creamLipMats = flavors.map((f) => new T.MeshPhysicalMaterial({
  color: new T.Color(f.color).lerp(new T.Color("#ffe6bb"), .16),
  roughness: .36, clearcoat: .52, clearcoatRoughness: .29,
  sheen: .36, sheenColor: new T.Color("#ffeccf"), side: T.DoubleSide,
}));

function creamLip(parent, flavor, index) {
  // A soft overhang folded back at the rim, with uneven lower drips.
  const g = group(parent, 0, -.177, 0);
  g.name = "Soft ice cream rim";
  const slices = 72, rows = 7, phi = index * .69;
  const pos = [], faces = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let k = 0; k <= slices; k++) {
      const a = k / slices * pie * 2;
      const ripple = .54 + .25 * Math.sin(a * 5 + phi) + .21 * Math.cos(a * 8 - .9);
      const heavy = Math.max(0, Math.cos(a * 4 + phi + 1.12)) ** 5;
      const arc = Math.sin(t * pie);
      const rad = .432 + (.091 + ripple * .035) * arc - .035 * t
        + .010 * Math.sin(a * 11 + phi * .7);
      const y = .043 - t * (.108 + ripple * .054 + .105 * heavy);
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
      if (j < rows && k < slices) {
        const h = j * (slices + 1) + k;
        faces.push(h, h + 1, h + slices + 1, h + 1, h + slices + 2, h + slices + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  // Smooth the joined edge, which appears on a rotating cone during handoff.
  const normals = geo.attributes.normal, smooth = new T.Vector3(), other = new T.Vector3();
  for (let j = 0; j <= rows; j++) {
    const k = j * (slices + 1);
    smooth.fromBufferAttribute(normals, k).add(other.fromBufferAttribute(normals, k + slices)).normalize();
    normals.setXYZ(k, smooth.x, smooth.y, smooth.z);
    normals.setXYZ(k + slices, smooth.x, smooth.y, smooth.z);
  }
  mesh(g, geo, creamLipMats[flavor], 0, 0, 0);
  return g;
}

const coneGeo = new T.CylinderGeometry(0.43, 0.028, 0.92, 50, 1);
export function cone(p, cup = false) {
  const g = group(p);
  if (cup) {
    disk(g, 0, 0.62, 0, 0.40, 0.53, "#f18ca5");
    disk(g, 0, 0.88, 0, 0.445, 0.08, "#fff1c8");
  } else {
    mesh(g, coneGeo, waffle, 0, 0.46, 0);
    mesh(g, waferEdgeGeo, waferEdge, 0, .919, 0);
    mesh(g, waferEdgeGeo, waferTop, 0, .941, 0).scale.set(.966,.84,.966);
  }
  return g;
}
export function scoop(p, flavor, index = 0) {
  const f = flavors[flavor],
    g = group(p, 0, 1.11 + index * 0.51, 0);
  mesh(g, scoopShell, creams[flavor], 0, 0.045, 0).scale.set(.55,.49,.55);
  for (let i = 0; i < 10; i++) {
    const a = (i * pie) / 5;
    orb(
      g,
      0.402 * Math.cos(a),
      -0.195 + Math.sin(i * 3) * 0.015,
      0.402 * Math.sin(a),
      0.188,
      0.095 + .012*Math.sin(2*i),
      0.17,
      creams[flavor],
    );
  }
  for (let i = 0; i < 13; i++) {
    const y = 0.05 + (i % 4) * 0.1,
      a = i * 2.4 + index,
      radius = 0.52 * Math.sqrt(1 - (y / 0.47) ** 2);
    const bit = orb(
      g,
      Math.cos(a) * radius,
      y + 0.04,
      Math.sin(a) * radius,
      0.029,
      0.013,
      0.034,
      f.fleck,
    );
    bit.rotation.z = a;
  }
  bake(g);
  g.userData.softRim = creamLip(g, flavor, index);
  return g;
}
export function topping(p, kind, height) {
  return glossy(() => toppingParts(p, kind, height));
}
const chocolateSyrup = "#632919";
function chocolateGlaze() {
  const pos=[], uv=[], indices=[], rings=14, wedges=84;
  const drips=[[.32,.42,.113],[1.14,.58,.21],[2.12,.33,.13],[2.86,.52,.15],[3.91,.37,.11],[5.3,.47,.135]];
  for(let j=0;j<=rings;j++)for(let i=0;i<=wedges;i++){
    const a=2*pie*i/wedges;
    const end=1.02+.078*Math.sin(5*a+.3)+drips.reduce((v,[center,length,width])=>{
      const d=Math.atan2(Math.sin(a-center),Math.cos(a-center));
      return v+length*Math.exp(-.5*(d/width)**2);
    },0);
    const v=j/rings, phi=.002+v*end, r=Math.sin(phi)*(.592-.008*v**8);
    pos.push(Math.cos(a)*r,.045+Math.cos(phi)*(.552-.008*v**9),Math.sin(a)*r);
    uv.push(i/wedges,v);
    if(i>0&&j>0){ const b=j*(wedges+1)+i, c=b-wedges-1; indices.push(c-1,c,b-1,b-1,c,b); }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Winding follows the outside of the scoop, including the scalloped lower edge.
  return geo;
}
const chocolateShell = chocolateGlaze();

function toppingParts(p, kind, height) {
  const g = group(p, 0, height, 0);
  if (kind === "wafer") {
    const tube = disk(g, 0.25, 0.35, 0.04, 0.08, 0.82, "#e6ad6f");
    tube.rotation.z = -0.42;
    for (let i = 0; i < 4; i++) {
      const band = disk(g, 0.25 + (i - 1) * 0.075, 0.19 + i * 0.17, 0.04, 0.085, 0.035, "#b97a4e");
      band.rotation.z = -0.42;
    }
  } else if (kind === "syrup") {
    const glaze=mesh(g,chocolateShell,chocolateSyrup,0,0,0);
    glaze.name="Glossy chocolate syrup with six drips";
  } else if (kind === "stars") {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = 0.12 + (i % 5) * 0.08;
      const s = box(
        g,
        Math.cos(a) * r,
        0.06 + Math.sqrt(1 - (r / 0.52) ** 2) * 0.47,
        Math.sin(a) * r,
        0.09,
        0.042,
        0.04,
        [cream, berry, "#49bfc6", "#ffc82d"][i % 4],
        0.019,
      );
      s.rotation.y = a;
    }
  } else {
    orb(g, 0.08, 0.55, 0, 0.17, 0.16, 0.17, "#e74753");
    line(
      g,
      [
        [0.09, 0.65, 0],
        [0.13, 0.79, -0.01],
        [0.23, 0.82, -0.03],
      ],
      0.017,
      "#597b50",
    );
    orb(g, 0.19, 0.76, -0.02, 0.09, 0.028, 0.04, "#65b878").rotation.z = 0.5;
  }
  return bake(g);
}
export function syrupStroke(p, points) {
  if (points.length > 1)
    return glossy(() => line(p, points, 0.036, chocolateSyrup));
}
function label(p, x, y, z, w, h, draw) {
  return mesh(p, new T.PlaneGeometry(w, h), painted(768, 192, draw), x, y, z);
}
function wheel(p, x) {
  for (const [z, r, h, c] of [
    [0.87, 0.49, 0.36, cocoa],
    [1.08, 0.34, 0.07, cream],
    [1.125, 0.236, 0.06, "#ff8e91"],
    [1.165, 0.1, 0.045, "#ffd263"],
  ]) {
    disk(p, x, 0.55, z, r, h, c).rotation.x = pie / 2;
  }
}
// Лампочки гирлянды: у каждого цвета свой материал, park.js заставляет их перемигиваться
export const bulbs = ["#ff4f7b", "#ffcc33", "#3fc8ff", "#6eea8e", "#c27dff"].map(
  (color) =>
    new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.8,
      roughness: 0.25,
    }),
);
export function truck(p) {
  const g = glossy(() => truckBody(p));
  // Рожок-вывеска на крыше крутится отдельно от фургона
  const sign = group(g, -1.4, 2.78, 0.24);
  sign.scale.setScalar(0.82);
  const spin = group(sign);
  cone(spin);
  scoop(spin, 0);
  topping(spin, "cherry", 1.11);
  bake(spin);
  return { body: g, spin, awning: addValance(g) };
}
function addValance(parent){
  const g=group(parent, .62,2.60,1.626);
  g.name="Soft stitched awning fringe";
  const geo=new T.PlaneGeometry(3.21,.32,66,5), pos=geo.getAttribute("position");
  const map=painted(704,80,ctx=>{
    for(let i=0;i<11;i++){
      const x=i*64;
      ctx.fillStyle=i%2?"#fff1d2":"#ee6d84";ctx.fillRect(x,0,64,80);
      const fold=ctx.createLinearGradient(x,0,x+64,0);
      fold.addColorStop(0,"#88465d45");fold.addColorStop(.16,"#ffffff24");
      fold.addColorStop(.72,"#ffffff00");fold.addColorStop(1,"#7f465138");
      ctx.fillStyle=fold;ctx.fillRect(x,0,64,80);
      ctx.strokeStyle=i%2?"#c99d78":"#a64363";ctx.lineWidth=1.25;
      ctx.setLineDash([2.5,2.5]);ctx.beginPath();ctx.moveTo(x+2,71);ctx.lineTo(x+61,71);ctx.stroke();
    }
  },true);
  map.side=T.DoubleSide;map.roughness=.91;
  const cloth=new T.Mesh(geo,map);g.add(cloth);cloth.castShadow=true;
  const original=pos.array.slice();
  return (time,calm,rock)=>{
    for(let i=0;i<pos.count;i++){
      const x=original[3*i],v=(.16-original[3*i+1])/.32;
      const stripe=((x+1.605)/3.21*11)%1, scallop=Math.max(0,Math.sin(stripe*Math.PI));
      pos.setY(i,.16-v*(.22+.105*scallop));
      pos.setZ(i,v*(.02+.025*scallop+calm*.037*Math.sin(time*4+x*4)+.024*rock*Math.sin(time*13+x*3)));
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  };
}
function truckBody(p) {
  const g = group(p, -2.05, 0, -0.25);
  g.name = "Cream and mint ice cream van";
  g.rotation.y = 0.18;
  box(g, 0, 0.73, 0, 4.85, 0.34, 1.8, "#176f77", 0.14);
  box(g, 0.43, 1.64, 0, 3.97, 2.14, 1.9, "#fae7df", 0.29);
  box(g, -1.84, 1.15, 0, 1.64, 0.99, 1.77, "#23b09e", 0.28);
  box(g, -1.68, 1.98, 0, 1.32, 1.39, 1.68, "#fff0df", 0.25);
  // Door gasket, handle, and the lacquered rain rail above the side window.
  box(g,-1.76,1.43,.912,.78,.43,.037,"#138389",.089);
  box(g,-1.76,1.44,.935,.725,.39,.026,"#34c3b2",.073);
  box(g,-1.51,1.555,.961,.182,.051,.040,"#ecdfb8",.023);
  box(g,-1.70,2.525,.865,1.12,.091,.085,"#a5e3cc",.032);
  box(g, -1.71, 2.16, 0.82, 1.02, 0.67, 0.11, "#2a6878", 0.13);
  box(g, -1.72, 2.19, 0.885, 0.82, 0.49, 0.035, "#9cdee7", 0.09);
  box(g, -2.32, 2.13, 0.06, 0.07, 0.56, 1.18, "#82cbd8", 0.03);
  box(g, -1.49, 1.68, 0.91, 0.23, 0.057, 0.05, cream, 0.02);
  box(g, -2.53, 0.98, 0.61, 0.13, 0.21, 0.32, "#ffdf87", 0.06);
  box(g, -2.63, 0.74, 0, 0.21, 0.2, 1.65, cream);
  box(g,.55,.91,.954,3.69,.41,.08,"#27c0ac",.07);
  box(g, 0.34, 1.12, 0.986, 4.04, 0.18, 0.08, "#ffdba1", 0.035);
  box(g, 0.61, 1.91, 0.96, 2.87, 1.25, 0.12, cream, 0.16);
  box(g, 0.6, 1.98, 1.029, 2.64, 0.94, 0.07, "#356773", 0.09);
  box(g, 0.64, 2.03, 1.067, 2.48, 0.76, 0.035, "#5d9296", 0.06);
  box(g, 0.6, 1.48, 1.16, 3.05, 0.15, 0.68, "#ffda96", 0.07);
  for (let i = 0; i < 6; i++) {
    const x = -0.44 + i * 0.39;
    disk(g, x, 1.63, 1.14, 0.17, 0.15, "#fff4d7");
    orb(g, x, 1.73, 1.14, 0.17, 0.14, 0.16, flavors[i % 4].color);
  }
  box(g, 0.34, 2.82, 0.02, 4.2, 0.24, 2.04, "#ff9b9e", 0.12);
  for (let i = 0; i < 11; i++) {
    const x = -0.83 + i * 0.29,
      col = i % 2 ? "#fff3d8" : "#f46d80";
    const strip = box(g, x, 2.67, 1.24, 0.305, 0.1, 0.81, col, 0.04);
    strip.rotation.x = 0.22;
    box(g, x, 2.676, 1.623, .293, .043, .048, col, .011);
  }
  // Candy-shell fascia and pearls catch the park lights below the counter.
  box(g, 0.54, 1.30, 0.99, 3.64, 0.13, 0.065, "#fff6e2", 0.035);
  for (let i = 0; i < 10; i++)
    orb(g, -1.02 + i * 0.35, 1.29, 1.027, 0.046, 0.046, 0.025, ["#af688f", "#ffcb79", "#fe7498"][i % 3]);
  // Painted coachwork, headlamps and glints in the driver’s window.
  for (const z of [-0.56, 0.56]) {
    box(g, -2.65, 1.21, z, 0.1, 0.19, 0.26, "#fff1ac", 0.045);
  }
  for (let i = 0; i < 4; i++)
    box(g, -2.666, 0.96, -0.2 + i * 0.14, 0.036, 0.1, 0.043, "#236c72", 0.016);
  box(g, -1.76, 2.21, 0.93, 0.07, 0.33, 0.018, "#d9f6eb", 0.015).rotation.z =
    -0.48;
  box(g, -1.62, 2.2, 0.93, 0.035, 0.26, 0.018, "#d9f6eb", 0.012).rotation.z =
    -0.48;
  label(g, -0.46, 0.96, 1.012, 1.1, 0.3, (ctx) => {
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff1c7";
    ctx.font = "900 134px system-ui";
    ctx.fillText("★  01  ★", 384, 147);
  });
  for (let i = 0; i < 5; i++)
    orb(
      g,
      0.5 + i * 0.16,
      0.98,
      1.0,
      0.042,
      0.042,
      0.017,
      [berry, cream, "#ffbd50"][i % 3],
    );
  wheel(g, -1.79);
  wheel(g, 1.62);
  const badge = group(g, 0.61, 3.3, 0.15);
  box(badge, 0, 0, 0, 2.46, 0.78, 0.18, "#ad485d", 0.26);
  box(badge, 0, 0.027, 0.085, 2.39, 0.69, 0.15, cream, 0.25);
  box(badge, 0, 0.025, 0.155, 2.26, 0.56, 0.09, "#ea687b", 0.22);
  label(badge, 0, 0.04, 0.207, 2.21, 0.54, (ctx) => {
    ctx.fillStyle = "#fff9dd";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'italic 900 145px "Avenir Next", system-ui';
    ctx.fillText("Пломбир", 384, 89, 710);
  });
  // Гирлянда по переднему краю крыши
  for (let i = 0; i < 14; i++)
    mesh(g, bead, bulbs[i % bulbs.length], -1.62 + i * 0.3, 2.83, 1.07).scale.setScalar(0.075);
  return bake(g);
}
// Гости по кругу. Порядок совпадает со списком гостей в shop.js.
// hop — радостно прыгает с рожком, lick — облизывает мороженое.
export const pals = [
  { kind: "bear", fur: "#be7a4e", muzzle: "#f4ca90", shirt: "#6fb9be", ear: "#de9e75", brow: "#945b42", lick: true },
  { kind: "fox", fur: "#ef8f38", muzzle: "#fff0d4", shirt: "#f6bc36", ear: "#bd6448", brow: "#613627" },
  { kind: "bunny", fur: "#f0ddd8", muzzle: "#fff0df", shirt: "#ec8bab", ear: "#eb9cae", brow: "#a290b5", hop: true },
  { kind: "cat", fur: "#aab4c9", muzzle: "#fff6ea", shirt: "#ff9fae", ear: "#f6b3c0", brow: "#727c98", nose: "#e9798d", lick: true },
  { kind: "pig", fur: "#f7b0bf", muzzle: "#ffc9d4", shirt: "#7dc3e6", ear: "#e7869d", brow: "#c46a82", hop: true },
  { kind: "panda", fur: "#fbf7ef", muzzle: "#fffaf2", shirt: "#ffcf5c", ear: "#4a3c45", brow: "#4a3c45", limb: "#4a3c45", lick: true },
];
const nap=painted(192,96,ctx=>{
  ctx.fillStyle="#a5a5a5";ctx.fillRect(0,0,192,96);
  let seed=823;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1650;i++){
    const x=r()*192,y=r()*96,shade=100+Math.floor(r()*150);
    ctx.strokeStyle=`rgb(${shade},${shade},${shade})`;
    ctx.lineWidth=.36+r()*.68;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.58,y+1.9,x+2.7,y+3.4);ctx.stroke();
  }
},true).map;
const furMaterials=new Map();
function plush(color) {
  if(!furMaterials.has(color))furMaterials.set(color,new T.MeshPhysicalMaterial({
    color,roughness:.80,bumpMap:nap,bumpScale:.036,sheen:.68,sheenRoughness:.65,
    sheenColor:new T.Color(color).lerp(new T.Color("#ffe6cf"),.6)
  }));
  return furMaterials.get(color);
}
// Rounded tapered tuft; one shared mesh shape for the fox's cheek silhouette.
const foxTuft = new T.SphereGeometry(1, 16, 10);
const tuftPosition = foxTuft.getAttribute("position");
for (let i=0;i<tuftPosition.count;i++){
  const x=tuftPosition.getX(i), y=tuftPosition.getY(i), z=tuftPosition.getZ(i);
  const t=(x+1)*.5, taper=.98-.72*t*t;
  tuftPosition.setXYZ(i,x,y*taper-.24*t*t,z*taper+.17*t*t);
}
foxTuft.computeVertexNormals();
function cheekTuft(parent, side, x, y, z, width, height, depth, angle, material){
  const m=mesh(parent,foxTuft,material,side*x,y,z);
  // Mirror the placement and tangent without a negative mesh determinant.
  m.rotation.set(0,side===1 ? 0 : pie,side*angle);
  m.scale.set(width,height,depth);
}
export function animal(p, index) {
  const { kind, fur: color, muzzle: faceColor, shirt, ear, brow, nose = cocoa } = pals[index],
    fur = plush(color), muzzle=plush(faceColor), limb = plush(pals[index].limb || color),
    root = group(p),
    body = group(root);
  orb(body, 0, 0.94, 0, 0.58, 0.77, 0.48, fur);
  orb(body, 0, 0.84, 0.05, 0.6, 0.54, 0.48, shirt);
  orb(body, -0.29, 0.21, 0.13, 0.28, 0.21, 0.33, limb);
  orb(body, 0.29, 0.21, 0.13, 0.28, 0.21, 0.33, limb);
  for (const s of [-1, 1]) {
    box(body, s * 0.28, 1.2, 0.35, 0.11, 0.4, 0.08, shirt, 0.03).rotation.z =
      s * 0.24;
    orb(body, s * 0.23, 1.21, 0.416, 0.048, 0.05, 0.035, "#ffe897");
    orb(body, s * 0.56, 1.1, 0.19, 0.2, 0.34, 0.2, limb).rotation.z = s * 0.48;
  }
  if(kind==="fox"){
    box(body,0,.91,-.38,.54,.66,.31,"#397ec5",.11);
    for(const side of [-1,1]){
      const strap=box(body,side*.26,1.15,.425,.087,.44,.062,"#4c8bd1",.027);
      strap.rotation.z=side*.19;
      box(body,side*.235,1.08,.468,.092,.062,.047,"#e9bd57",.018);
      orb(body,side*.35,1.32,-.19,.25,.16,.17,shirt);
      const cuff=orb(body,side*.53,1.11,.22,.209,.191,.179,"#fbd265");
      cuff.rotation.z=side*.51;
      const paw=orb(body,side*.63,.97,.29,.135,.158,.146,plush("#9b4e2e"));
      paw.rotation.z=side*.40;
    }
    const collar=mesh(body,new T.TorusGeometry(.35,.063,8,24),shirt,0,1.4,.11);
    collar.rotation.x=pie/2-.17;
  }
  bake(body);
  const tail = group(root, 0.4, 0.63, -0.22);
  if (kind === "fox") {
    orb(tail, 0.29, 0.24, 0, 0.30, 0.53, 0.30, fur).rotation.z = -0.78;
    orb(tail, 0.61, 0.52, 0, 0.191, 0.28, 0.187, muzzle).rotation.z = -0.72;
  } else if (kind === "cat") {
    // Длинный хвост загибается вверх сбоку от туловища
    line(
      tail,
      [
        [0, 0, 0],
        [0.3, -0.04, -0.02],
        [0.52, 0.22, 0],
        [0.58, 0.6, 0.02],
        [0.47, 0.86, 0.04],
      ],
      0.06,
      fur,
    );
    orb(tail, 0.47, 0.88, 0.04, 0.075, 0.08, 0.075, "#7d87a2");
  } else if (kind === "pig") {
    const curl = [];
    for (let i = 0; i <= 18; i++) {
      const a = i * 0.62;
      curl.push([0.1 + i * 0.012 + Math.cos(a) * 0.07, 0.1 + Math.sin(a) * 0.07, -0.02 * i]);
    }
    line(tail, curl, 0.026, ear);
  } else if (kind === "panda") {
    orb(tail, 0.02, 0.02, -0.12, 0.12, 0.11, 0.1, fur);
  }
  if (tail.children.length) bake(tail);
  const head = group(root, 0, 1.9, 0.04),
    mask = group(head);
  orb(mask, 0, 0, 0, 0.76, 0.68, 0.6, fur);
  for (const s of [-1, 1]) {
    if (kind === "fox" || kind === "cat") {
      // Треугольные ушки: у кошки поменьше и ближе к макушке
      const cat = kind === "cat",
        shape = new T.ConeGeometry(cat ? 0.25 : 0.31, cat ? 0.46 : 0.65, 3);
      shape.rotateY(pie / 2);
      const outer = mesh(mask, shape, fur, s * (cat ? 0.42 : 0.48), cat ? 0.53 : 0.54, 0);
      outer.rotation.z = -s * (cat ? 0.3 : 0.24);
      const inside = mesh(mask, shape, ear, s * (cat ? 0.43 : 0.49), cat ? 0.55 : 0.57, 0.095);
      inside.rotation.z = outer.rotation.z;
      inside.scale.set(0.65, 0.65, 0.66);
    } else if (kind === "pig") {
      // Мягкие ушки торчат в стороны и свисают кончиком вперёд
      const flap = orb(mask, s * 0.4, 0.5, 0.12, 0.17, 0.25, 0.07, ear);
      flap.rotation.set(0.85, 0, -s * 0.75);
    } else {
      const h = kind === "bunny" ? 0.56 : 0.26,
        y = kind === "bunny" ? 0.73 : 0.5,
        outer = kind === "panda" ? ear : fur,
        inner = kind === "panda" ? "#5d4d57" : ear;
      orb(mask, s * 0.45, y, -0.01, 0.242, h, 0.18, outer).rotation.z = -s * 0.21;
      orb(
        mask,
        s * 0.46,
        y + 0.02,
        0.125,
        0.145,
        h * 0.7,
        0.08,
        inner,
      ).rotation.z = -s * 0.21;
    }
    if (kind === "panda") {
      // Тёмные пятна вокруг глаз, слегка опущены наружу
      orb(mask, s * 0.27, 0.07, 0.49, 0.15, 0.18, 0.085, "#5a4a54").rotation.z =
        s * 0.5;
    }
    if (kind==="fox") {
      const orangeTip=plush("#d66d27");
      cheekTuft(mask,s,.51,-.15,.369,.30,.145,.154,.02,fur);
      cheekTuft(mask,s,.60,-.04,.300,.22,.087,.113,.19,orangeTip);
      cheekTuft(mask,s,.39,-.226,.459,.37,.163,.161,-.12,muzzle);
      cheekTuft(mask,s,.48,-.305,.437,.24,.084,.085,-.25,muzzle);
      cheekTuft(mask,s,.33,-.36,.370,.20,.101,.092,-.30,muzzle);
    } else orb(mask, s * 0.42, -0.11, 0.45, 0.125, 0.068, 0.058, "#ef9a8f");
    if (kind !== "pig")
      orb(mask, s * 0.13, -0.14, 0.53, 0.23, 0.16, 0.16, muzzle);
    if (kind === "cat")
      for (const dy of [-0.06, 0.03])
        line(
          mask,
          [
            [s * 0.27, -0.1, 0.6],
            [s * 0.45, -0.1 + dy, 0.56],
            [s * 0.62, -0.12 + dy * 1.6, 0.47],
          ],
          0.009,
          "#8b8399",
        );
  }
  if(kind==="fox"){
    const cap=group(mask,-.04,.49,.06);cap.rotation.z=.24;cap.rotation.x=.15;
    mesh(cap,new T.SphereGeometry(.55,28,14,0,pie*2,0,pie*.49),"#f9c342",0,-.055,0).scale.set(1,.70,1);
    const brim=orb(cap,-.29,-.035,.373,.40,.041,.32,"#e7a93a");brim.rotation.y=-.32;
    box(cap,.13,-.031,.446,.27,.078,.073,"#eaae3a",.031);
    for(let i=0;i<5;i++)orb(cap,.034+i*.043,-.021,.491,.010,.010,.009,"#ac6b25");
    // Уголки головы и рубчик на ткани видны при повороте к покупателю.
    const rib=mesh(cap,new T.TorusGeometry(.528,.013,6,36),"#ffe18a",0,-.03,0);
    rib.rotation.x=pie/2;
    for(const yaw of [-.7,.73]){
      const seams=[];
      for(let j=0;j<=8;j++){
        const a=.23+j*.147;
        seams.push([.551*Math.sin(a)*Math.sin(yaw),-.055+.393*Math.cos(a),.551*Math.sin(a)*Math.cos(yaw)]);
      }
      line(cap,seams,.007,"#df9f37");
    }
    orb(mask,0,-.23,.661,.235,.146,.069,"#492030");
    orb(mask,0,-.29,.715,.123,.068,.025,"#ff8b96");
    for(const s of [-1,1]){
      orb(mask,s*.115,-.204,.726,.033,.039,.023,"#fff9e4");
      for(let j=0;j<3;j++)
        line(mask,[[s*.21,-.087+j*.019,.65],[s*.39,-.08+j*.025,.64],[s*.53,-.093+j*.032,.60]],.005,"#fff1dc");
    }
  } else if(kind==="bunny"){
    const bow=group(mask,-.38,.52,.33);bow.rotation.z=-.42;
    for(const s of [-1,1])orb(bow,s*.14,0,0,.16,.079,.065,"#df507f").rotation.z=s*.31;
    orb(bow,0,0,.027,.063,.071,.047,"#f67ca3");
    for(const [x,y] of [[-.27,.84],[.23,1.02],[.13,.69],[-.16,1.13]])
      orb(body,x,y,.468,.055,.051,.035,"#ffe7ee");
  }
  // У поросёнка рот ниже пятачка и прямо на щеках, без белой мордочки
  const my = kind === "pig" ? -0.05 : 0,
    mz = kind === "pig" ? -0.1 : 0;
  if(kind!=="fox")line(
    mask,
    [
      [-0.12, -0.2 + my, 0.661 + mz],
      [-0.064, -0.249 + my, 0.675 + mz],
      [0, -0.202 + my, 0.68 + mz],
      [0.064, -0.249 + my, 0.675 + mz],
      [0.12, -0.2 + my, 0.661 + mz],
    ],
    0.013,
    cocoa,
  );
  for (const s of [-1, 1])
    line(
      mask,
      [
        [s * 0.18, 0.245, 0.528],
        [s * 0.252, 0.264, 0.53],
        [s * 0.332, 0.23, 0.5],
      ],
      0.024,
      brow,
    );
  if (kind === "pig") {
    // Пятачок с двумя дырочками
    const snout = disk(mask, 0, -0.09, 0.6, 0.17, 0.14, muzzle);
    snout.rotation.x = pie / 2;
    snout.scale.set(0.2, 0.14, 0.15);
    for (const s of [-1, 1])
      orb(mask, s * 0.06, -0.09, 0.672, 0.036, 0.052, 0.016, "#a8445f");
  } else orb(mask, 0, -0.06, 0.68, 0.102, 0.073, 0.061, nose);
  bake(mask);
  const eyes = group(head);
  for (const s of [-1, 1]) {
    if(kind==="fox"){
      orb(eyes,s*.294,.10,.55,.148,.165,.062,"#80402a");
      orb(eyes,s*.294,.096,.579,.133,.151,.060,"#fff8e4");
      orb(eyes,s*.294+.020,.097,.625,.091,.111,.036,"#a16a38");
      orb(eyes,s*.294+.022,.098,.651,.058,.081,.017,cocoa);
      orb(eyes,s*.294-.012,.136,.66,.024,.027,.01,"#fffaf0");
    }else{
      orb(eyes, s * 0.276, 0.09, 0.538, 0.069, 0.094, 0.043, cocoa);
      orb(eyes, s * 0.276 - 0.017, 0.122, 0.578, 0.022, 0.027, 0.013, "#fffaf0");
    }
  }
  bake(eyes);
  const dab = orb(head, 0.048, -0.047, 0.732, 0.065, 0.044, 0.022, "#ff9bb0");
  // Своя краска: капля на носу берёт цвет последнего шарика
  dab.material = dab.material.clone();
  const tongue = orb(head, 0.015, -0.22, 0.7, 0.048, 0.071, 0.019, "#e88b92");
  tongue.visible = dab.visible = false;
  return { root, head, eyes, dab, tongue, tail, ...pals[index] };
}
// Сердечко для гостя, которому принесли именно то, что он просил
const heartShape = new T.Shape();
heartShape.moveTo(0, 0.25);
heartShape.bezierCurveTo(0, 0.3, -0.05, 0.45, -0.25, 0.45);
heartShape.bezierCurveTo(-0.55, 0.45, -0.55, 0.1, -0.55, 0.1);
heartShape.bezierCurveTo(-0.55, -0.1, -0.35, -0.32, 0, -0.5);
heartShape.bezierCurveTo(0.35, -0.32, 0.55, -0.1, 0.55, 0.1);
heartShape.bezierCurveTo(0.55, 0.1, 0.55, 0.45, 0.25, 0.45);
heartShape.bezierCurveTo(0.1, 0.45, 0, 0.3, 0, 0.25);
const heartGeo = new T.ExtrudeGeometry(heartShape, {
  depth: 0.16,
  bevelEnabled: true,
  bevelSize: 0.07,
  bevelThickness: 0.07,
  bevelSegments: 3,
  curveSegments: 10,
});
heartGeo.center();
export function heart(p, color) {
  return mesh(p, heartGeo, color, 0, 0, 0);
}
export function puppy(p) {
  const g = group(p);
  orb(g, 0, 0.28, 0, 0.3, 0.31, 0.28, "#ffdeb1");
  orb(g, 0, 0.63, 0.03, 0.38, 0.31, 0.33, "#ffe3ba");
  for (const s of [-1, 1]) {
    orb(g, s * 0.32, 0.62, 0.035, 0.116, 0.255, 0.16, "#aa694e").rotation.z =
      s * 0.16;
    orb(g, s * 0.13, 0.69, 0.318, 0.039, 0.054, 0.029, cocoa);
    orb(g, s * 0.19, 0.09, 0.16, 0.13, 0.086, 0.14, "#ffe3ba");
  }
  orb(g, 0, 0.58, 0.37, 0.073, 0.055, 0.037, cocoa);
  orb(g, 0.32, 0.38, -0.13, 0.1, 0.22, 0.089, "#c48663").rotation.z = -0.65;
  return bake(g);
}
function tree(p, x, z, s, color) {
  const g = group(p, x, 0, z);
  g.scale.setScalar(s);
  disk(g, 0, 0.72, 0, 0.15, 1.44, "#b48b65");
  orb(g, 0, 1.98, 0, 0.85, 1.01, 0.76, color);
  orb(g, -0.52, 1.67, 0, 0.53, 0.59, 0.5, color);
  orb(g, 0.51, 1.78, 0, 0.53, 0.64, 0.5, color);
}
function flower(p, x, z, c) {
  const g = group(p, x, 0, z);
  disk(g, 0, 0.17, 0, 0.018, 0.34, "#54a477");
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * pie) / 5;
    orb(
      g,
      Math.cos(a) * 0.09,
      0.34 + Math.sin(a) * 0.09,
      0,
      0.068,
      0.069,
      0.04,
      c,
    );
  }
  orb(g, 0, 0.34, 0.042, 0.048, 0.047, 0.036, "#f9bd49");
}
const shade = painted(128, 128, (ctx) => {
  const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 63);
  grad.addColorStop(0, "rgba(87,59,56,.39)");
  grad.addColorStop(0.55, "rgba(87,59,56,.22)");
  grad.addColorStop(1, "rgba(87,59,56,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
});
shade.depthWrite = false;
export function shadow(p, x, z, w, d, y = 0.012) {
  const m = mesh(p, new T.PlaneGeometry(w, d), shade, x, y, z);
  m.rotation.x = -pie / 2;
  return m;
}
// Конфетные цвета парка: из них плитка, клумбы, флажки и шары
const candy = ["#ff6f96", "#ffc93c", "#38cfa9", "#5aa8ff", "#b47cff", "#ff8f4a"];
const pastel = ["#ffc4d6", "#ffe7a1", "#bdf0de", "#c6dcff", "#e3cdff", "#ffd2b5"];
// Леденец на палочке: спираль нарисована на круглой крышке диска
function swirl(a, b, c) {
  const material = painted(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = a;
      ctx.fillRect(0, 0, 256, 256);
      ctx.lineWidth = 17;
      ctx.lineCap = "round";
      for (const [color, shift] of [
        [b, 0],
        [c, pie],
      ]) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) {
          const k = i / 160,
            ang = shift + k * pie * 7,
            r = 6 + k * 120;
          const x = 128 + Math.cos(ang) * r,
            y = 128 + Math.sin(ang) * r;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    },
    true,
  );
  return new T.MeshPhysicalMaterial({
    map: material.map,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
}
function lollipop(p, x, z, h, look) {
  const g = group(p, x, 0, z);
  disk(g, 0, h / 2, 0, 0.06, h, "#fff7ec");
  const head = mesh(g, tube, look, 0, h + 0.55, 0);
  head.scale.set(0.62, 0.16, 0.62);
  head.rotation.x = pie / 2;
  return g;
}
export function scenery(p) {
  const g = group(p);
  box(g, 0, -0.19, -4, 100, 0.35, 29, "#a6df7c", 0.02);
  box(g, 0, -0.075, 0.2, 100, 0.15, 4.8, "#f7d8a6", 0.02);
  box(g, 0, -0.077, 5.1, 100, 0.15, 5.0, "#fff4e6", 0.02);
  // Мозаика всех цветов радуги у переднего края сцены
  for (let i = -8; i <= 8; i++)
    for (let j = 0; j < 4; j++)
      box(
        g,
        i * 1.3 + (j % 2) * 0.65,
        0.004,
        3.2 + j * 1.25,
        1.18,
        0.012,
        1.12,
        ["#d2ac8c","#dfbda5","#e8c9a8","#c7a69a","#d9c4a4","#bda3a0"][(i + j * 2 + 24) % 6],
        0.03,
      );
  // Дальние холмы разных конфетных цветов, туман делает их нежнее
  const hills = ["#88bb7a", "#91cda0", "#9fd4ac", "#73ae96", "#9cc583", "#84c59d"];
  for (let i = -8; i < 9; i++) {
    const x = i * 2.1;
    orb(
      g,
      x,
      0,
      -12 - (i % 3),
      3.1,
      1.8 + Math.cos(i * 4) * 0.7,
      2.1,
      hills[(i + 16) % hills.length],
    );
    if (i % 2 === 0)
      tree(
        g,
        x + 0.45,
        -6 + Math.sin(i * 3) * 0.7,
        1 + Math.cos(i) * 0.27,
        ["#55c78f", "#ff9cc6", "#9bdc5f", "#6fd2c0"][(i + 8) % 4],
      );
  }
  for (const [x, z, s, c] of [
    [-6.3, -1.9, 1.22, "#5cc48a"],
    [5.9, -2.4, 1.29, "#81c759"],
    [8, -0.7, 1.02, "#8fd65f"],
    [-8, 0.1, 0.9, "#ffb3d4"],
  ])
    tree(g, x, z, s, c);
  // Забор в цветную полоску
  for (let i = -14; i <= 14; i++)
    box(g, i * 0.65, 0.49, -3.45, 0.16, 0.94, 0.12, i % 3 ? "#fff3d4" : pastel[(i + 15) % 6], 0.075);
  for (const y of [0.3, 0.65])
    box(g, 0, y, -3.5, 20, 0.1, 0.1, "#f8dcb0", 0.035);
  for (let i = -13; i <= 14; i++)
    if (i < -6 || i > 6)
      flower(g, i * 0.64, -0.56 + Math.sin(i) * 0.74, candy[(i + 13) % candy.length]);
  // Клумбы у забора
  for (let i = -15; i <= 15; i++)
    flower(g, i * 0.6 + 0.3, -3.05 + Math.sin(i * 1.7) * 0.12, candy[(i + 30) % candy.length]);
  // Карамельная радуга над деревьями
  for (const [i, c] of [
    "#ff6f8e",
    "#ffa35c",
    "#ffd84d",
    "#5fd6a0",
    "#5bb8f5",
    "#a98bff",
  ].entries()) {
    const band = mesh(
      g,
      new T.TorusGeometry(3.75 - i * 0.15, 0.094, 8, 66, pie),
      c,
      5.2,
      -0.12,
      -9,
    );
    band.rotation.y = -0.1;
  }
  // Гирлянда флажков над окошком на двух полосатых столбиках
  for (const x of [-5.3, 5.6]) {
    disk(g, x, 1.76, -2.6, 0.057, 3.52, "#ffe2b8");
    for (let k = 0; k < 6; k++)
      disk(g, x, 0.3 + k * 0.58, -2.6, 0.062, 0.22, candy[k]);
    orb(g, x, 3.57, -2.6, 0.12, 0.12, 0.12, "#ffd23f");
  }
  const rope = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22,
      x = -5.3 + 10.9 * t,
      y = 3.55 - 0.85 * Math.sin(pie * t);
    rope.push([x, y, -2.6]);
    if (i % 2) {
      const flag = mesh(
        g,
        new T.ConeGeometry(0.19, 0.37, 3),
        candy[(i >> 1) % candy.length],
        x,
        y - 0.17,
        -2.6,
      );
      flag.rotation.set(0, pie / 2, pie);
    }
  }
  line(g, rope, 0.018, "#b88e66");
  // Огромные леденцы за забором
  for (const [x, z, h, look] of [
    [-4.4, -4.6, 2.3, swirl("#fff4f7", "#ff5f8a", "#ffb3c8")],
    [5.3, -5.2, 2.7, swirl("#fffbea", "#5aa8ff", "#ffc93c")],
    [7.9, -4.3, 2.0, swirl("#f4fff9", "#38cfa9", "#b47cff")],
    [-8.6, -4.4, 2.6, swirl("#fff7ef", "#ff8f4a", "#ffd84d")],
  ])
    lollipop(g, x, z, h, look);
  bake(g);
  shadow(p, -1.9, -0.13, 6.3, 2.8);
  shadow(p, 2.65, 0.68, 2.7, 1.7);
}
// Облака плывут по небу, park.js двигает их по кругу
export function clouds(p) {
  return [
    [-6, 3.3, -10, 1.2],
    [1, 3.1, -11, 0.85],
    [7.8, 3, -10, 0.8],
    [-11, 2.9, -9, 0.6],
    [12, 3.4, -11, 1],
  ].map(([x, y, z, s]) => {
    const cloud = group(p, x, y, z);
    cloud.scale.setScalar(s);
    orb(cloud, 0, 0, 0, 0.99, 0.22, 0.34, "#ffffff");
    orb(cloud, -0.21, 0.15, 0, 0.4, 0.3, 0.32, "#ffffff");
    orb(cloud, 0.23, 0.12, 0, 0.36, 0.24, 0.29, "#ffffff");
    bake(cloud);
    cloud.traverse((m) => (m.castShadow = false));
    return cloud;
  });
}
// Связка воздушных шаров, привязанная к заднему углу крыши фургона
export function balloons(p) {
  const root = group(p, 0.17, 2.95, -1.47);
  glossy(() => {
    const tops = [
      [-0.55, 1.35, 0.1],
      [0.1, 1.65, -0.15],
      [0.65, 1.3, 0.05],
      [-0.2, 1.05, 0.35],
      [0.35, 0.95, 0.4],
      [-0.75, 0.85, -0.2],
    ];
    tops.forEach(([x, y, z], i) => {
      orb(root, x, y, z, 0.3, 0.37, 0.3, candy[i]);
      // Узелок внизу шарика
      orb(root, x, y - 0.38, z, 0.05, 0.05, 0.05, candy[i]);
      line(root, [[0, 0, 0], [x * 0.4, y * 0.45, z * 0.4], [x, y - 0.4, z]], 0.007, "#fffaf2");
    });
  });
  bake(root);
  return root;
}
// Бабочка: тельце и два крылышка, park.js машет крыльями и водит её над цветами
const wingShape = new T.Shape();
wingShape.moveTo(0, 0);
wingShape.bezierCurveTo(0.08, 0.32, 0.42, 0.36, 0.4, 0.1);
wingShape.bezierCurveTo(0.42, -0.08, 0.3, -0.12, 0.22, -0.06);
wingShape.bezierCurveTo(0.3, -0.3, 0.06, -0.34, 0, -0.05);
const wingGeo = new T.ShapeGeometry(wingShape, 10);
export function butterfly(p, color) {
  const root = group(p);
  const look = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.35,
    side: T.DoubleSide,
    iridescence: 0.6,
    sheen: 0.5,
  });
  orb(root, 0, 0, 0, 0.026, 0.026, 0.075, "#5b3f5e");
  const wings = [-1, 1].map((s) => {
    const hinge = group(root);
    const w = new T.Mesh(wingGeo, look);
    w.rotation.x = -pie / 2;
    w.scale.set(s * 0.55, 0.55, 0.55);
    hinge.add(w);
    return hinge;
  });
  root.traverse((m) => (m.castShadow = false));
  return { root, wings };
}
export function stand(p, x, z) {
  return glossy(() => standParts(p, x, z));
}
function standParts(p, x, z) {
  const g = group(p, x, 0, z);
  disk(g, 0, 0.1, 0, 0.95, 0.2, "#dc8794");
  disk(g, 0, 0.215, 0, 0.91, 0.1, "#fff1cf");
  disk(g, 0, 0.29, 0, 0.84, 0.073, "#79d0c1");
  disk(g, 0, 0.4, 0, 0.36, 0.19, "#f4ba62");
  disk(g, 0, 0.51, 0, 0.31, 0.1, "#ffd895");
  shadow(p, x, z, 2.4, 2.05);
  return bake(g);
}
