// Procedural artwork and surrounding city for the playable observatory roof.
import * as T from "../vendor/three/three.module.min.js?v=4d105ea8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=4d105ea8";

const TAU = Math.PI * 2;
export function rng(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function haze(ctx, x, y, rx, ry, color, strength) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${color},${strength})`);
  g.addColorStop(0.47, `rgba(${color},${strength * 0.28})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
export function star(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + radius * 0.12, y - radius * 0.13, x + radius * 0.64, y);
  ctx.quadraticCurveTo(x + radius * 0.1, y + radius * 0.11, x, y + radius);
  ctx.quadraticCurveTo(x - radius * 0.11, y + radius * 0.12, x - radius * 0.64, y);
  ctx.quadraticCurveTo(x - radius * 0.1, y - radius * 0.12, x, y - radius);
  ctx.fill();
}
function galaxy(ctx, x, y, size, angle, seed, scaleY = 0.58) {
  const rand = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, scaleY);
  haze(ctx, 0, 0, size * 1.15, size * 1.02, "78,47,251", 0.58);
  haze(ctx, 0, 0, size * 0.56, size * 0.4, "246,116,227", 0.74);
  const palette = ["76,121,247", "114,176,255", "180,103,236", "255,161,219", "255,220,174", "221,224,255"];
  for (let i = 0; i < 8600; i++) {
    const r = Math.pow(rand(), 0.9) * size,
      a = (i % 3) * TAU / 3 + r / size * 5 + (rand() - 0.5) * (0.32 + r / size * 0.8),
      px = Math.cos(a) * r,
      py = Math.sin(a) * r,
      k = r / size;
    const c = palette[Math.min(5, Math.floor(rand() * 3 + (1 - k) * 3))];
    ctx.fillStyle = `rgba(${c},${0.04 + rand() * (1 - k) * 0.63})`;
    const s = 0.45 + rand() * size * 0.017;
    ctx.fillRect(px, py, s, s);
  }
  haze(ctx, 0, 0, size * 0.29, size * 0.23, "255,220,175", 0.9);
  ctx.restore();
}
export function lensArtwork() {
  return texture(192, 192, (ctx, w, h) => {
    const rand = rng(3297);
    ctx.fillStyle = "#030e35";
    ctx.fillRect(0, 0, w, h);
    galaxy(ctx, 105, 94, 89, -0.55, 62);
    for (let i = 0; i < 105; i++) {
      const px = rand() * w, py = rand() * h;
      ctx.fillStyle = i % 4 ? "#83b5ebb0" : "#f2ddf6";
      ctx.fillRect(px, py, i % 7 ? 1 : 2, i % 7 ? 1 : 2);
    }
    const rim = ctx.createRadialGradient(96, 96, 72, 96, 96, 98);
    rim.addColorStop(0, "#04174600");
    rim.addColorStop(1, "#031029bd");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);
  });
}
export function enamelArtwork() {
  return texture(256, 128, (ctx, w, h) => {
    const rand = rng(530);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    ["#253163", "#124884", "#1a216a", "#3b306c", "#253163"].forEach((v, i) => g.addColorStop(i / 4, v));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 3 ? "#91abf273" : "#dfc8ed9c";
      ctx.fillRect(rand() * w, rand() * h, 0.6 + rand() * 1.3, 0.6 + rand() * 1.3);
    }
    for (const x of [22, 105, 188]) {
      const pts = [[x, 84], [x + 12, 49], [x + 36, 31], [x + 58, 60], [x + 42, 87]];
      ctx.strokeStyle = "#e7bb67bf";
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.stroke();
      for (const [px, py] of pts) star(ctx, px, py, 5, "#ffdc87");
    }
  });
}
export function clayArtwork() {
  return texture(512, 512, (ctx) => {
    const rand = rng(130);
    ctx.fillStyle = "#332436";
    ctx.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128, y = j * 128;
      const tone = ["#9a5849", "#925253", "#a36152", "#8d5055", "#9d5452", "#995951"][(rand() * 6) | 0];
      const grad = ctx.createLinearGradient(x, y, x + 120, y + 120);
      grad.addColorStop(0, tone);
      grad.addColorStop(0.55, tone);
      grad.addColorStop(1, "#783f49");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, 124, 124, 9);
      ctx.fill();
      ctx.strokeStyle = "#f4a5805e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 118);
      ctx.lineTo(x + 8, y + 9);
      ctx.lineTo(x + 118, y + 9);
      ctx.stroke();
      for (let k = 0; k < 100; k++) {
        ctx.fillStyle = k % 2 ? "#dd9e792d" : "#441c3230";
        ctx.fillRect(x + 6 + rand() * 115, y + 6 + rand() * 115, 1 + rand() * 4, 0.6 + rand() * 1.5);
      }
      if ((i + j) % 3 === 0) star(ctx, x + 64, y + 64, 6, "#e5aa8260");
    }
  });
}
export function timberArtwork() {
  return texture(256, 256, (ctx) => {
    const rand = rng(41);
    const bands = ["#68403b", "#78443a", "#6f3a34", "#835042"];
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * 64, 0, 63, 256);
      ctx.fillStyle = "#392430";
      ctx.fillRect(i * 64 + 63, 0, 1, 256);
    });
    for (let i = 0; i < 360; i++) {
      ctx.strokeStyle = i % 2 ? "#c5866750" : "#301e2854";
      ctx.lineWidth = 0.3 + rand();
      const x = rand() * 256, y = rand() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + rand() * 4, y + 19, x - rand() * 3, y + 33, x + rand() * 2, y + 19 + rand() * 67);
      ctx.stroke();
    }
  });
}

function nightArtwork() {
  return texture(1440, 900, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    ["#081638", "#123467", "#1a456c", "#142a43"].forEach((v, i) => g.addColorStop(i / 3, v));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rand = rng(187);
    for (let i = 0; i < 104; i++) {
      const a = i / 103;
      const x = a * (w + 190) - 100, y = h * 0.28 - a * h * 0.27 + Math.sin(a * 2.3) * 39;
      haze(ctx, x, y + (rand() - 0.5) * 97, 30 + rand() * 104, 7 + rand() * 43, i % 3 ? "43,109,224" : "131,67,168", 0.05 + rand() * 0.16);
    }
    for (let i = 0; i < 950; i++) {
      const x = rand() * w, y = rand() * h, r = Math.pow(rand(), 3) * 1.55 + 0.35;
      ctx.fillStyle = i % 8 ? `rgba(182,218,255,${0.15 + rand() * 0.63})` : "#ffdbb0a3";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    galaxy(ctx, w * 0.76, h * 0.106, 154, -0.42, 236, 0.49);
    for (const [x, y, r] of [[.06,.08,4],[.27,.14,4],[.38,.038,5],[.55,.09,7],[.68,.22,6],[.86,.049,4],[.92,.17,6],[.12,.32,5]]) {
      haze(ctx, w * x, h * y, r * 2.3, r * 2.3, "140,202,255", 0.52);
      star(ctx, w * x, h * y, r, "#dcefff");
    }
    for (let i = 0; i < 30; i++) {
      const x = (i / 29) * (w + 190) - 95, y = h * 0.39 + 35 * Math.sin(i * 0.55) + rand() * 29;
      haze(ctx, x, y, 120 + rand() * 90, 17 + rand() * 31, "63,107,167", 0.13 + rand() * 0.14);
    }
  });
}

// Full-screen cel behind 3D geometry. Only moving features are composited on the GPU.
export function nightSky() {
  const material = new T.ShaderMaterial({
    uniforms: { map: { value: nightArtwork() }, t: { value: 0 }, aspect: { value: 1.5 }, motion: { value: 1 } },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv; gl_Position=vec4(position.xy,0.99999,1.);}`,
    fragmentShader: `uniform sampler2D map; uniform float t,aspect,motion; varying vec2 vUv;
      float starDistance(vec2 pt, vec2 center){return length((pt-center)*vec2(aspect,1.));}
      void main(){
        vec3 c=texture2D(map,vUv).rgb;
        float phase=fract((t+1.6)/13.);
        float fly=clamp((phase-.17)/.12,0.,1.);
        vec2 trailPos=vec2(.7-.26*fly,.965-.12*fly);
        vec2 d=(vUv-trailPos)*vec2(aspect,1.);
        vec2 along=normalize(vec2(.26*aspect,.12));
        float a=dot(d,along);
        float b=abs(dot(d,vec2(-along.y,along.x)));
        float tail=exp(-b*860.-abs(a)*24.)*smoothstep(-.003,0.,a)*(1.-smoothstep(.05,.20,a));
        c+=vec3(.39,.66,1.)*motion*sin(3.14159*fly)*(tail*.66+exp(-length(d)*300.)*.9);
        float f=exp(-starDistance(vUv,vec2(.55,.91))*148.)*(.25+.22*sin(t*2.6));
        f+=exp(-starDistance(vUv,vec2(.92,.83))*180.)*(.21+.18*sin(t*1.6+.7));
        c+=vec3(.34,.58,1.)*f*motion;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
  });
  const result = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  result.renderOrder = -100;
  result.frustumCulled = false;
  return result;
}

function box(size, at, mat, r = 0.045) {
  const shape = new T.Mesh(new RoundedBoxGeometry(...size, 1, r), mat);
  shape.position.set(...at);
  return shape;
}
const clay = (color) => new T.MeshStandardMaterial({ color, roughness: 0.84, flatShading: true });
function gabledRoof(w, d, h) {
  const geom = new T.BufferGeometry();
  const x = w / 2, z = d / 2;
  geom.setAttribute("position", new T.Float32BufferAttribute([
    -x,0,-z, 0,h,-z, x,0,-z, -x,0,z, 0,h,z, x,0,z,
  ], 3));
  geom.setIndex([0,3,4,0,4,1,1,4,5,1,5,2,0,1,2,3,5,4]);
  geom.computeVertexNormals();
  return geom;
}

export function distantVillage(w, h, side) {
  const G = new T.Group();
  G.position.set(w / 2, 0, h / 2);
  G.rotation.y = side ? -Math.PI / 2 : 0;
  const depth = side ? w : h, across = side ? h : w;
  const rand = rng(7105), dummy = new T.Object3D();
  const builds = [], roofs = [], glass = [], frames = [], horns = [], trees = [];
  const tones = ["#263859", "#293655", "#2b3d60", "#354260", "#414668", "#384e68"];
  const shingles = ["#263351", "#2c3256", "#383959", "#3f3c5a", "#4b3959"];
  const warm = ["#df9455", "#ffd197", "#ffba6c", "#f7b487", "#be7091"];
  const add = (a, x,y,z,sx,sy,sz,color,r=0) => a.push([x,y,z,sx,sy,sz,color,r]);
  for (let row = 2; row >= 0; row--) {
    const z0 = -depth / 2 - 4.1 - row * 4.0;
    for (let i = 0; i < 20; i++) {
      const x = (i - 9.5) * (across / 7.6) + (rand() - .5) * .8;
      const z = z0 + (rand() - .5) * 2.6;
      const height = 1.7 + rand() * 1.9 + (i % 7 === 0 ? .65 : 0),
        width = 0.8 + rand() * 1.32,
        d = 0.8 + rand() * 1.35,
        floor = -6.62 - row * 2.37 + Math.sin(i * .83 + row) * .66;
      const mist = new T.Color("#254b77");
      const wall = new T.Color(tones[(rand() * tones.length) | 0]).lerp(mist, .12 + row*.22);
      const roof = new T.Color(shingles[(rand() * shingles.length) | 0]).lerp(mist, row*.1);
      add(builds, x, floor + height * .5, z, width, height, d, wall);
      add(roofs, x, floor + height, z, width * 1.17, .58 + rand() * .82, d * 1.24, roof);
      if (i % 2 === 0) add(horns, x + width * .25, floor + height + .6, z - d * .23, .27, .73, .3, wall);
      for (let k = 0; k < (height > 2.6 ? 2 : 1); k++) for (let m = 0; m < (width > 1.36 ? 2 : 1); m++) {
        const px = x + (width > 1.36 ? (m - .5) * width * .55 : 0), py = floor + height - .62 - k * .73;
        const col = new T.Color(warm[(rand() * warm.length) | 0]).lerp(new T.Color("#bb93a9"), row*.16);
        add(glass, px, py, z + d / 2 + .009, .3, .46, .022, col);
        add(frames, px, py, z + d / 2 + .025, .04, .47, .024, wall);
        add(frames, px, py - .028, z + d / 2 + .027, .31, .035, .024, wall);
      }
      if (i % 3 !== 2) {
        const tx = x + width * .63, tz = z + .55, th = .76 + rand() * 1.25;
        add(trees, tx, floor + th * .67, tz, .38, th * 1.2, .38, row ? "#21435c" : "#244558");
        add(trees, tx, floor + th * .38, tz, .47, th * .86, .47, "#284b59");
      }
    }
  }
  function batch(g, mat, set) {
    const mesh = new T.InstancedMesh(g, mat, set.length);
    set.forEach(([x,y,z,sx,sy,sz,color,rot], i) => {
      dummy.position.set(x,y,z);
      dummy.rotation.y = rot;
      dummy.scale.set(sx,sy,sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    G.add(mesh);
  }
  const building = () => clay("#ffffff");
  batch(new T.BoxGeometry(1,1,1), building(), builds.concat(frames, horns));
  batch(gabledRoof(1,1,1), building(), roofs);
  batch(new T.BoxGeometry(1,1,1), new T.MeshBasicMaterial({ color: "#ffffff" }), glass);
  batch(new T.ConeGeometry(1,1,7), building(), trees);
  const darkSlope = new T.Mesh(new T.BoxGeometry(Math.max(100,across*6),.2,17),clay("#1d344c"));
  darkSlope.position.set(0,-13.1,-depth/2-9.3);
  G.add(darkSlope);
  return G;
}

export function lantern() {
  const g = new T.Group(), metal = new T.MeshStandardMaterial({color:"#65412a",metalness:.43,roughness:.36});
  const gold = new T.MeshStandardMaterial({color:"#ae7741",metalness:.42,roughness:.44});
  g.add(box([.48,.10,.46], [0,.03,0], metal), box([.4,.073,.38], [0,.12,0], gold));
  const glass = new T.Mesh(new T.CylinderGeometry(.19,.22,.33,4), new T.MeshStandardMaterial({color:"#ffd18a",emissive:"#ff9a4f",emissiveIntensity:1.55,roughness:.4}));
  glass.rotation.y = Math.PI / 4;
  glass.position.y = .3;
  g.add(glass);
  for (const x of [-.16,.16]) for (const z of [-.16,.16]) {
    const strut = box([.03,.43,.031], [x,.32,z], metal, .01);
    strut.rotation.z = Math.sign(x) * .06;
    g.add(strut);
  }
  const roof = new T.Mesh(new T.CylinderGeometry(.087,.3,.14,4), metal);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = .54;
  const handle = new T.Mesh(new T.TorusGeometry(.065,.015,7,18), gold);
  handle.position.y = .66;
  g.add(roof, handle);
  return { g, glass };
}

export function ivy(seed, length = 1.65) {
  const r = rng(seed);
  const g = new T.Group(), dummy = new T.Object3D();
  const shape = new T.Shape();
  shape.moveTo(0,.15);
  shape.quadraticCurveTo(-.035,.10,-.084,.122);
  shape.quadraticCurveTo(-.11,.062,-.14,.056);
  shape.quadraticCurveTo(-.15,.011,-.081,-.04);
  shape.lineTo(0,-.17);
  shape.lineTo(.091,-.04);
  shape.quadraticCurveTo(.152,.01,.14,.056);
  shape.quadraticCurveTo(.095,.065,.09,.122);
  shape.quadraticCurveTo(.039,.10,0,.15);
  const geo = new T.ShapeGeometry(shape, 4);
  const mat = new T.MeshStandardMaterial({color:"#ffffff",roughness:.8,side:T.DoubleSide});
  const n = Math.round(length * 14), leaves = new T.InstancedMesh(geo, mat, n);
  for (let i = 0; i < n; i++) {
    const q = i / n, side = i % 2 ? 1 : -1;
    dummy.position.set(side*(.10+r()*.13) + Math.sin(q*7)*.12, -q*length, (r()-.5)*.11);
    dummy.rotation.set((r()-.5)*1.3, (r()-.5)*.9, side*(.5+r()*.9));
    dummy.scale.setScalar(.68 + r()*.65);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leaves.setColorAt(i, new T.Color(["#67823d","#879941","#526d36","#a1a34b","#4d703c"][(r()*5)|0]));
  }
  g.add(leaves);
  return g;
}

export function observatory() {
  const g = new T.Group();
  const stone = clay("#756077"), frame = clay("#b98763"), seam = clay("#4d394b"), roof = clay("#9e4e53");
  const rear = box([2.25,2.25,.25], [0,1.07,0], stone, .1);
  g.add(rear);
  const glass = texture(192, 224, (ctx,w,h)=>{
    ctx.beginPath();
    ctx.moveTo(5,h-2);
    ctx.lineTo(5,94);
    ctx.arc(96,94,91,Math.PI,0,false);
    ctx.lineTo(w-5,h-2);
    ctx.closePath();
    ctx.clip();
    const lin=ctx.createLinearGradient(0,0,w,h);
    ["#f3bb6c","#ffe0a2","#b56b4a","#f6ad60"].forEach((v,i)=>lin.addColorStop(i/3,v));
    ctx.fillStyle=lin;
    ctx.fillRect(0,0,w,h);
    haze(ctx,110,135,80,89,"255,234,157",.91);
    const rand = rng(414);
    for(let i=0;i<120;i++){
      ctx.fillStyle=i%3?"#8b4e3735":"#eecb8575";
      ctx.fillRect(rand()*w,rand()*h,1+rand()*1.7,1+rand()*2.2);
    }
    const marks = [[29,76],[58,48],[86,69],[124,41],[144,65],[174,51]];
    ctx.lineWidth=1.6;
    ctx.strokeStyle="#956341a5";
    ctx.beginPath();
    marks.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.stroke();
    marks.forEach(([x,y])=>star(ctx,x,y,6,"#986742"));
  });
  const window = new T.Mesh(new T.PlaneGeometry(1.34,1.66), new T.MeshStandardMaterial({
    map:glass,color:"#ffffff",emissive:"#ef8846",emissiveIntensity:.31,roughness:.65,alphaTest:.5
  }));
  window.position.set(0,1.05,.212);
  g.add(window);
  const arc = new T.Mesh(new T.TorusGeometry(.68,.075,8,22,Math.PI), frame);
  arc.position.set(0,1.22,.229);
  g.add(arc);
  for (const x of [-.65,.65]) g.add(box([.14,1.01,.14],[x,.73,.25],frame,.04));
  g.add(box([1.54,.12,.33],[0,.24,.27],frame,.045),box([1.35,.073,.083],[0,1.14,.269],seam,.02),box([.075,1.59,.08],[0,1.08,.269],seam,.02));
  const eave = box([2.53,.14,.83],[0,2.29,.018],roof,.065);
  eave.rotation.x = .18;
  g.add(eave);
  for (let j=0;j<3;j++) for(let i=0;i<8;i++){
    const tile=box([.31,.1,.4],[(i-3.5)*.307+(j%2)*.07,2.36+j*.09,.36-j*.22],roof,.045);
    tile.rotation.x=.37;
    g.add(tile);
  }
  const leaves = ivy(418, 1.57);
  leaves.position.set(-1.102,2.29,.26);
  g.add(leaves);
  const orbit = new T.Group(), brass = new T.MeshStandardMaterial({color:"#e5b159",metalness:.66,roughness:.23,emissive:"#9b5626",emissiveIntensity:.14});
  orbit.position.set(.415,.69,.38);
  for (let i=0;i<3;i++) {
    const ring = new T.Mesh(new T.TorusGeometry(.235,.012,6,24),brass);
    ring.rotation.set(i*.65,i*.95,.19);
    orbit.add(ring);
  }
  const sphere = new T.Mesh(new T.SphereGeometry(.083,12,8),brass);
  orbit.add(sphere);
  g.add(orbit);
  const planter=flowerpot();
  planter.position.set(-1.04,.02,.37);
  g.add(planter);
  const support=box([2.35,.17,.9],[0,-.055,.16],stone,.06);
  g.add(support);
  return { g, orbit };
}

export function flowerpot() {
  const g = new T.Group(), rand = rng(551);
  const terracotta = clay("#aa6548");
  const base=new T.Mesh(new T.CylinderGeometry(.24,.17,.26,16),terracotta);
  base.position.y=.12;
  const rim=new T.Mesh(new T.TorusGeometry(.23,.041,8,18),clay("#c77750"));
  rim.rotation.x=Math.PI/2;
  rim.position.y=.26;
  g.add(base,rim);
  const blossoms=new T.InstancedMesh(new T.IcosahedronGeometry(.098,1),clay("#ffffff"),40);
  const dots=new T.InstancedMesh(new T.SphereGeometry(.027,8,6),clay("#f9bb70"),8);
  const d=new T.Object3D();
  for(let i=0;i<8;i++){
    const a=rand()*TAU,r=.07+rand()*.16,y=.36+rand()*.19,x=Math.cos(a)*r,z=Math.sin(a)*r;
    d.position.set(x,y+.045,z+.035);
    d.scale.setScalar(1);
    d.updateMatrix();
    dots.setMatrixAt(i,d.matrix);
    for(let j=0;j<5;j++){
      const b=j/5*TAU;
      d.position.set(x+Math.cos(b)*.073,y+Math.sin(b)*.071,z+Math.sin(b)*.035);
      d.scale.set(.74,.57,.53);
      d.rotation.set(.51,0,b);
      d.updateMatrix();
      blossoms.setMatrixAt(i*5+j,d.matrix);
      blossoms.setColorAt(i*5+j,new T.Color(["#9261c5","#ab75cf","#b784e0","#7f65ba"][(i+j)%4]));
    }
  }
  g.add(blossoms,dots);
  return g;
}

export function eaves(w,h) {
  const g=new T.Group();
  g.add(box([w+.48,2.4,h+.48],[w*.5,-2.16,h*.5],clay("#4b4057"),.14));
  const frame=clay("#59434c");
  const glass=new T.MeshStandardMaterial({color:"#f0a962",emissive:"#ffad68",emissiveIntensity:.57});
  for(let i=1.5;i<w-.5;i+=2.4){
    g.add(box([.55,.76,.06],[i,-1.69,h+.26],glass,.07));
    g.add(box([.065,.81,.065],[i,-1.68,h+.295],frame,.023));
    g.add(box([.68,.083,.15],[i,-2.06,h+.28],frame,.023));
  }
  for(let z=1.4;z<h-.4;z+=2.65){
    g.add(box([.06,.76,.55],[-.26,-1.69,z],glass,.07));
    g.add(box([.065,.81,.065],[-.295,-1.68,z],frame,.023));
  }
  return g;
}
