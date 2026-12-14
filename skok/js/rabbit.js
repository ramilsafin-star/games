// Скок: настоящее шарнирное 3D-тело. Ось x направлена вдоль движения.
// Визуальный скелет не участвует в расчёте столкновений.
import * as T from "../vendor/three/three.module.min.js?v=97fb4cb8";

const PI = Math.PI;
const woodTex = (() => {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const x = c.getContext("2d");
  const wash = x.createLinearGradient(0, 0, 0, c.height);
  wash.addColorStop(0, "#fff3d8");
  wash.addColorStop(0.55, "#f5d6a5");
  wash.addColorStop(1, "#e0b980");
  x.fillStyle = wash; x.fillRect(0, 0, c.width, c.height);
  let seed = 937;
  const r = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < 206; k++) {
    const y = r() * 260, phase = r() * 7, amp = 0.3 + r() * 2.1, from = r() * 300 - 80;
    x.strokeStyle = `rgba(123,63,29,${r() * 0.18})`;
    x.lineWidth = 0.25 + r() * 1.0; x.beginPath();
    for (let i = 0; i <= 576; i += 9) {
      const px = from + i, py = y + Math.sin(px / 100 + phase) * amp + Math.sin(px / 31 + phase) * 0.55;
      if (i) x.lineTo(px, py); else x.moveTo(px, py);
    }
    x.stroke();
  }
  for (let k = 0; k < 1000; k++) {
    x.fillStyle = k % 5 ? "#aa623322" : "#7f3e2d55";
    x.fillRect(r() * c.width, r() * c.height, 0.3 + r() * 3, 0.3 + r() * 1.1);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
})();
const lacquer = (color, roughness = 0.4) => new T.MeshPhysicalMaterial({
  color, roughness, clearcoat: 0.65, clearcoatRoughness: 0.26,
});
const M = {
  wood: new T.MeshPhysicalMaterial({color: "#ffffff", map: woodTex, clearcoat: 0.25, roughness: 0.54}),
  cream: lacquer("#fff2db", 0.55), coral: lacquer("#ec6d5f"), rose: lacquer("#ed8d82", 0.64),
  orange: new T.MeshPhysicalMaterial({color: "#ff7d18", map: woodTex, clearcoat: 0.78, roughness: 0.34}),
  cheek: lacquer("#f79328", 0.65), blue: lacquer("#087abe", 0.3), seam: lacquer("#bd5218", 0.55),
  teeth: lacquer("#fffdf2", 0.5), black: lacquer("#211720", 0.16), brow: lacquer("#553121", 0.67),
  mouth: new T.MeshStandardMaterial({color:"#421a16", roughness:0.87}),
  iris: lacquer("#1594d2", 0.25), irisRim: lacquer("#145779", 0.46),
  glint: new T.MeshBasicMaterial({color: "#ffffff"}), whisker: lacquer("#d09961", 0.65),
  gold: new T.MeshStandardMaterial({color: "#e5a627", metalness: 0.71, roughness: 0.25}),
  steel: new T.MeshStandardMaterial({color: "#c5a581", metalness: 0.64, roughness: 0.32}),
};
// Carved wooden rim and recessed pink bowl share one continuous surface.
const earMaterial = new T.MeshPhysicalMaterial({
  map: woodTex, vertexColors: true, roughness: 0.56,
  clearcoat: 0.22, clearcoatRoughness: 0.38,
});
function carvedEar(side) {
  const geo = new T.BufferGeometry(), xyz = [], uv = [], rgb = [], curl = [], ix = [];
  const rings = 20, segments = 28;
  const wood = new T.Color("#fff3df"), blush = new T.Color("#f6947e"), depth = new T.Color("#e26552");
  const color = new T.Color();
  for (let i=0;i<=rings;i++) {
    const t=i/rings, lobe=Math.pow(Math.sin(Math.PI*t)*0.999+0.001,0.64);
    for(let j=0;j<=segments;j++) {
      const a=j/segments*2*PI, front=Math.sin(a);
      const well=T.MathUtils.smoothstep(front,0.39,0.79) *
        T.MathUtils.smoothstep(t,0.09,0.22) * (1-T.MathUtils.smoothstep(t,0.86,0.96));
      xyz.push(-0.035*t-0.18*t*t+Math.cos(a)*lobe*(0.133+0.02*t),
        0.67*t+0.026*Math.sin(PI*t)*Math.cos(a),
        side*(0.052*t*t+front*0.084*lobe-well*0.037*lobe));
      color.copy(wood).lerp(blush,well).lerp(depth,well*well*0.56);
      rgb.push(color.r,color.g,color.b);
      uv.push(t*0.92,0.5+0.41*Math.cos(a)*lobe);
      curl.push(-0.235*t*t, -0.084*t*t*t, side*0.066*t*t);
      if(i<rings && j<segments) {
        const base=i*(segments+1)+j, next=base+segments+1;
        if(side>0) ix.push(base,next,base+1,next,next+1,base+1);
        else ix.push(base,base+1,next,next,base+1,next+1);
      }
    }
  }
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  // Smooth the wrap seam and compute deformed surface normals as well as positions.
  const blendSeam = normals => {
    const v=new T.Vector3(), b=new T.Vector3();
    for(let i=0;i<=rings;i++) {
      const a=i*(segments+1), z=a+segments;
      v.fromBufferAttribute(normals,a).add(b.fromBufferAttribute(normals,z)).normalize();
      normals.setXYZ(a,v.x,v.y,v.z);normals.setXYZ(z,v.x,v.y,v.z);
    }
  };
  const n=geo.getAttribute("normal"); blendSeam(n);
  const bent=new T.BufferGeometry();
  bent.setIndex(geo.index);
  bent.setAttribute("position",new T.Float32BufferAttribute(xyz.map((v,i)=>v+curl[i]),3));
  bent.computeVertexNormals();
  const bn=bent.getAttribute("normal"); blendSeam(bn);
  geo.morphAttributes.position=[new T.Float32BufferAttribute(curl,3)];
  geo.morphAttributes.normal=[new T.Float32BufferAttribute(bn.array.map((v,i)=>v-n.array[i]),3)];
  geo.morphTargetsRelative=true;
  const mesh=new T.Mesh(geo,earMaterial);
  mesh.name="carved wooden ear with inset pink cup";
  mesh.castShadow=true;
  return mesh;
}

const orb = new T.SphereGeometry(1, 24, 16);
const tinyOrb = new T.SphereGeometry(1, 14, 10);
const part = (at, x, y, z) => {
  const g = new T.Group(); g.position.set(x,y,z); at.add(g); return g;
};
function ell(at, mat, x, y, z, sx, sy, sz, angle = 0, geo = orb) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x,y,z); o.scale.set(sx,sy,sz); o.rotation.z = angle;
  o.castShadow = true; at.add(o); return o;
}
function curve(at, mat, pts, r = 0.008, n = 12) {
  const path = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
  const o = new T.Mesh(new T.TubeGeometry(path, n, r, 5), mat);
  at.add(o); return o;
}
const torus = new T.TorusGeometry(1,0.22,10,26);
const insert = new T.CylinderGeometry(1,1,1,12);
function screw(at, x, y, z, s, r = 0.058) {
  const o = new T.Mesh(insert, M.steel);
  o.position.set(x,y,z); o.rotation.x = s * PI / 2; o.scale.set(r,r * 0.38,r);
  at.add(o);
  const slit = new T.Mesh(new T.BoxGeometry(r * 1.09,r * 0.16,r * 0.08), M.brow);
  slit.position.set(x,y,z + s*r*0.21); slit.rotation.z = 0.52; at.add(slit);
}
function pawPads(at, x, y, z, s) {
  const p = part(at,x,y,z);
  p.rotation.y = s * 0.45;
  ell(p,M.rose,-0.032,-0.019,0,0.049,0.041,0.009,0,tinyOrb);
  for (const [px,py] of [[0.003,0.035],[0.062,0.028],[0.072,-0.027]]) {
    ell(p,M.rose,px,py,-0.007,0.023,0.022,0.008,0,tinyOrb);
  }
}
function brassKey(g) {
  const key = part(g,-0.43,0.277,0.01);
  key.rotation.z = 0.44;
  const stem = new T.Mesh(insert,M.gold);
  stem.scale.set(0.048,0.34,0.048); stem.position.y = 0.18; key.add(stem);
  for (const [y,r,h] of [[0.019,0.105,0.051],[0.074,0.074,0.03],[0.30,0.064,0.037]]) {
    const collar = new T.Mesh(insert,M.gold);
    collar.position.y = y; collar.scale.set(r,h,r); key.add(collar);
  }
  const crank = part(key,0,0.365,0);
  ell(crank,M.gold,0,0,0,0.13,0.10,0.062,0,tinyOrb);
  for (const s of [-1,1]) {
    const loop = new T.Mesh(torus,M.gold);
    loop.position.set(s*0.155,0.032,0);
    loop.scale.set(0.122,0.109,0.19); loop.castShadow = true; crank.add(loop);
  }
  return crank;
}
export function makeRabbit() {
  const group = new T.Group(), turn = part(group,0,0,0);
  turn.rotation.y = -0.26;
  const body = part(turn,0,0.53,0);
  const shell = ell(body,M.orange,-0.21,0,0,0.57,0.32,0.33);
  shell.rotation.z = 0.13;
  ell(body,M.wood,-0.16,-0.13,0,0.49,0.218,0.295,0.13);
  for (const off of [-0.46,0.13]) {
    const seam = ell(body,M.blue,off,0.016,0,0.104,0.317,0.338,0.12);
    seam.castShadow = false;
  }
  for (const s of [-1,1]) for (let j = 0; j < 5; j++) {
    const x = -0.33+j*0.084;
    ell(body,M.seam,x,0.119+0.026*Math.cos(j),s*(0.317-0.007*Math.abs(j-2)),0.024,0.008,0.006,0,tinyOrb);
  }
  const tail = part(body,-0.79,0.11,0);
  ell(tail,M.cream,-0.031,0.05,0,0.16,0.146,0.14,0.3);
  for(let k=0;k<8;k++) {
    const a=k*2.39, y=0.052+(k/7-0.5)*0.20;
    ell(tail,M.wood,-0.049+Math.cos(a)*0.098,y,Math.sin(a)*0.092,0.07,0.075,0.065,a,tinyOrb);
  }
  const key = brassKey(body), limbs = [];
  for (const s of [-1,1]) {
    const rear = part(body,-0.465,-0.078,s*0.267);
    ell(rear,M.blue,0,0,s*0.026,0.237,0.215,0.079,0.3);
    ell(rear,M.wood,-0.04,-0.045,s*0.089,0.234,0.156,0.094,0.5);
    screw(rear,0.054,0.025,s*0.178,s,0.064);
    const rearFoot = part(rear,-0.204,-0.102,s*0.043);
    ell(rearFoot,M.wood,-0.134,0,s*0.006,0.207,0.106,0.087,0.12);
    screw(rearFoot,0.004,0.021,s*0.092,s,0.034);
    pawPads(rearFoot,-0.218,-0.049,s*0.080,s);
    const fore = part(body,0.165,-0.077,s*0.239);
    ell(fore,M.blue,0,0,s*0.024,0.144,0.144,0.058);
    ell(fore,M.wood,0.11,-0.03,s*0.035,0.217,0.106,0.084,0.10);
    screw(fore,0.022,0.023,s*0.095,s,0.04);
    const foreFoot = part(fore,0.216,-0.029,s*0.013);
    ell(foreFoot,M.wood,0.103,-0.012,0,0.166,0.111,0.106,-0.16);
    pawPads(foreFoot,0.149,-0.041,s*0.085,s);
    limbs.push({s,rear,rearFoot,fore,foreFoot});
  }
  const head = part(body,0.414,0.254,0);
  ell(head,M.wood,0.022,0.012,0,0.347,0.305,0.325,-0.14);
  ell(head,M.wood,0.124,-0.112,0,0.259,0.172,0.274,0.1);
  const smile = part(head,0.29,-0.135,0);
  ell(smile,M.mouth,0,0,0,0.105,0.106,0.142,0.15);
  ell(smile,M.coral,0.044,-0.044,0,0.052,0.039,0.097,0.15,tinyOrb);
  for(const s of [-1,1]) {
    ell(head,M.cream,0.302,-0.053,s*0.099,0.124,0.087,0.105,-0.16);
    ell(head,M.teeth,0.366,-0.131,s*0.034,0.026,0.041,0.029,-0.13,tinyOrb);
    ell(head,M.cheek,0.117,-0.083,s*0.279,0.099,0.075,0.023,0.16);
    for(let k=0;k<3;k++){
      const dz=s*(0.118+k*0.026);
      ell(head,M.brow,0.383-k*0.014,-0.048-k*0.026,dz,0.006,0.006,0.006,0,tinyOrb);
      curve(head,M.whisker,[[0.365-k*.015,-0.049-k*.026,dz],[0.421,-0.05-k*.042,s*.256],[0.448-k*.032,-0.047-k*.055,s*.366]],0.0035,6);
    }
  }
  const nose = ell(head,M.coral,0.409,-0.028,0,0.047,0.046,0.083,-0.12,tinyOrb);
  nose.scale.y *= 0.76;
  ell(head,M.glint,0.442,-0.019,0.007,0.006,0.007,0.022,0,tinyOrb);
  const eyes = [], ears = [];
  for (const s of [-1,1]) {
    const socket = part(head,0.193,0.079,s*0.206);
    socket.rotation.y = -s * 0.93;
    ell(socket,M.brow,0.01,0,0,0.098,0.132,0.106,-0.13);
    const eye = part(socket,0.020,0,0);
    ell(eye,M.teeth,0.027,-0.004,0,0.084,0.118,0.099,-0.11);
    ell(eye,M.irisRim,0.087,-0.004,s*0.01,0.045,0.093,0.076);
    ell(eye,M.iris,0.103,-0.007,s*0.01,0.042,0.081,0.066);
    ell(eye,M.black,0.126,0.003,s*0.008,0.026,0.060,0.049);
    ell(eye,M.glint,0.148,0.035,s*0.023,0.012,0.023,0.017,0,tinyOrb);
    ell(eye,M.glint,0.151,-0.021,s*-0.012,0.006,0.009,0.009,0,tinyOrb);
    curve(socket,M.brow,[[0.032,0.160,-0.086],[0.069,0.185,0],[0.025,0.161,0.083]],0.017,8);
    eyes.push(eye);
    const ear = part(head,-0.137,0.195,s*0.131);
    ear.add(carvedEar(s));
    ears.push(ear);
  }
  const h = {group,turn,body,head,tail,key,ears,eyes,smile,limbs,stride:0,kick:0,land:0,blinkAt:1.55};
  poseRabbit(h,{time:0,dt:0,vy:0,running:false,air:false,calm:true,joy:0});
  return h;
}

export function poseRabbit(h, {time:t,dt,vy,running,air,calm,joy}) {
  if (!calm && running && !air) h.stride += dt * 13.5;
  h.land = Math.max(0, h.land - dt * 5.2);
  h.kick = Math.max(0, h.kick - dt * 3.8);
  const land = calm ? 0 : h.land * h.land;
  const kick = calm ? 0 : h.kick * h.kick;
  const pace = running && !calm ? 1 : 0;
  const cycle = h.stride, stretch = air ? 1 + kick * 0.06 : 1 + land * 0.06;
  h.body.position.y = 0.51 + (air ? 0.12 + kick * 0.085 : pace * (0.025 + 0.062*Math.abs(Math.sin(cycle)))-land*0.12);
  h.body.scale.set(stretch, 1 - land*0.13, 1 + land*0.045);
  h.body.rotation.z = calm ? 0 : air ? T.MathUtils.clamp(vy*0.035,-0.27,0.27) : Math.sin(cycle*2)*0.046*pace-land*0.11;
  h.head.rotation.z = calm ? 0 : air ? -h.body.rotation.z*0.44+0.05 : -h.body.rotation.z*0.8 + Math.sin(t*5)*0.035*joy;
  h.head.rotation.y = calm ? 0 : Math.sin(t*3)*0.013 + joy*0.12;
  const grin = calm ? 0 : Math.max(joy,air ? 0.22 + kick*0.36 : 0);
  h.smile.scale.set(1 + grin*0.10, 0.83 + grin*0.38, 1 + grin*0.10);
  h.smile.position.y = -0.129-grin*0.012;
  h.tail.rotation.z = calm ? 0 : Math.sin(cycle*2)*0.13*pace+kick*0.15;
  if (!calm) h.key.rotation.y += dt*(running ? 7.0 : air ? 6.0 : 1.3);
  if (t > h.blinkAt + 0.15) h.blinkAt = t + 2.0 + (Math.sin(t*3.1)+1)*0.79;
  const blink = !calm && t >= h.blinkAt ? 1-0.91*Math.sin(PI*(t-h.blinkAt)/0.15) : 1;
  for (const eye of h.eyes) eye.scale.y = blink;
  h.ears.forEach((ear,k) => {
    const flex = air ? 0.5 + kick*0.29 + Math.sin(t*11-k*1.35)*0.13 :
      0.16 + pace*(Math.sin(cycle*2-k*1.35)*0.14+0.14) - land*0.09;
    ear.children[0].morphTargetInfluences[0] = calm ? 0.14 : T.MathUtils.clamp(flex,0,1);
    ear.rotation.z = 0.54+k*0.13 + (calm ? 0 : air ? 0.26+kick*0.15+Math.sin(t*13+k)*0.085 : Math.sin(cycle*2+k*1.1)*0.18*pace-land*0.32);
    ear.rotation.x = (k ? 1 : -1)*0.28 + (calm ? 0 : Math.sin(t*8+k)*0.057);
  });
  for (const {s,rear,rearFoot,fore,foreFoot} of h.limbs) {
    const phase = cycle + (s === 1 ? 0 : 1.65), stride = Math.sin(phase)*pace;
    // Land and launch from the same world pose; each foot can articulate separately.
    rear.rotation.z = air ? -0.14+kick*0.19+s*0.07 : 0.71+stride*0.47-land*0.18;
    rearFoot.rotation.z = air ? 0.25+s*0.11 : 0.46 + 0.31*Math.cos(phase)*pace;
    fore.rotation.z = air ? -0.19-s*0.10+kick*0.14 : -0.73-stride*0.55+land*0.13;
    foreFoot.rotation.z = air ? 0.06+kick*0.12 : -0.29 + Math.cos(phase+0.9)*0.36*pace;
  }
}
