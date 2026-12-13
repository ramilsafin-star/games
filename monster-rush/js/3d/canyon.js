// Левитирующие острова Кораллового каньона. Снаружи играемой дороги: только декорации.
import * as T from '../../vendor/three/three.module.min.js?v=77cf01fd';
import { BEND_GLSL, Kit, flat, place, rand } from './kit.js?v=77cf01fd';

const CORAL = 0xfe4f64;
const SIDE = 0xbf3b67;
const GOLD = 0xffb42e;
const GOLD_LIGHT = 0xffde77;

function path(k, points, width, thickness, color) {
  const vertices = [], indices = [];
  for (let n = 0; n < points.length; n++) {
    const p = points[n];
    const t = new T.Vector3().subVectors(points[Math.min(n + 1, points.length - 1)], points[Math.max(0, n - 1)]).normalize();
    const across = new T.Vector3(t.z, 0, -t.x).normalize();
    if (across.lengthSq() < 0.02) across.set(0, 0, 1);
    for (const [w, y] of [[-1, 0], [1, 0], [1, -thickness], [-1, -thickness]]) {
      vertices.push(p.x + across.x * w * width / 2, p.y + y, p.z + across.z * w * width / 2);
    }
    if (!n) continue;
    for (let e = 0; e < 4; e++) {
      const a = (n - 1) * 4 + e, b = (n - 1) * 4 + (e + 1) % 4;
      indices.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  k.add(flat(geo), color);
}

// Задний виадук поворачивает в сторону и проходит под декоративной петлёй.
function flyover(k) {
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(-120, 25, -124), new T.Vector3(-61, 17, -100), new T.Vector3(-31, 16, -87), new T.Vector3(1, 11, -80),
    new T.Vector3(19, 10, -70), new T.Vector3(42, 16, -77), new T.Vector3(73, 29, -106), new T.Vector3(130, 37, -130),
  ]);
  const pts = curve.getPoints(56);
  path(k, pts, 5.9, 1.0, SIDE);
  path(k, pts.map(p => p.clone().add(new T.Vector3(0, 0.15, 0))), 5.25, 0.15, CORAL);
  for (const s of [-1, 1]) {
    const rim = pts.map((p, i) => {
      const d = curve.getTangent(i / (pts.length - 1));
      return p.clone().add(new T.Vector3(s * d.z * 2.85, 0.64, -s * d.x * 2.85));
    });
    path(k, rim, 0.20, 0.18, GOLD_LIGHT);
    for (let i = 0; i < rim.length; i += 2) k.box(GOLD, rim[i].x, rim[i].y - 0.36, rim[i].z, 0.2, 0.75, 0.2);
  }
  for (let i = 5; i < pts.length; i += 10) {
    const p = pts[i];
    const supportH = p.y + 10;
    k.cyl(0xa06694, p.x, p.y - supportH / 2, p.z, 1.45, 1.28, supportH, 0, 0, 0, 9);
    k.box(0xd485a3, p.x, p.y - 1.05, p.z, 3.8, 0.68, 3.8, 0, 0.2, 0, 0.10);
  }
}

function loop(k, g) {
  const cx = 15, cy = 20, cz = -72;
  k.torus(SIDE, cx, cy, cz, 11.6, 1.28, 0.06, -0.24, 0, Math.PI * 2, 48);
  k.add(place(new T.RingGeometry(10.3, 12.86, 64), cx, cy, cz + 1.32, 1, 1, 1, 0.06, -0.24), CORAL);
  for (const r of [10.26, 12.87]) k.torus(GOLD, cx, cy, cz + 1.36, r, 0.105, 0.06, -0.24, 0, Math.PI * 2, 48);
  const stripe = new T.Shape();
  [[-0.8, -0.51], [0.08, -0.11], [0.80, -0.51], [0.80, -0.05], [0.08, 0.55], [-0.8, -0.05]].forEach(([x, y], i) => i ? stripe.lineTo(x, y) : stripe.moveTo(x, y));
  const arrow = new T.ShapeGeometry(stripe);
  const turn = new T.Euler(0.06, -0.24, 0), center = new T.Vector3(cx, cy, cz + 1.36);
  for (const deg of [29, 38, 124, 133, 216, 225, 304, 313]) {
    const a = deg * Math.PI / 180;
    const v = new T.Vector3(11.62 * Math.cos(a), 11.62 * Math.sin(a), 0.03).applyEuler(turn).add(center);
    g.add(place(arrow, v.x, v.y, v.z, 1, 1, 1, turn.x, turn.y, a), 0xffdd68, 1.24);
  }
}

function waterfall(g, x, y, z, s, h) {
  // Три 3D-ленты с общим материалом, попеременно то светлее, то прозрачнее.
  for (let n = 0; n < 3; n++) {
    const w = s * (0.50 - n * 0.09), X = x + s * (n - 1) * 0.27;
    const pos = [], ix = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      for (const side of [-1, 1]) pos.push(X + side * w * (1 + t * 0.32), y - t * h, z + n * 0.04 + Math.sin(t * Math.PI) * s * 0.31 + t * t * s * 0.2);
      if (i) {const q = i * 2; ix.push(q - 2, q, q - 1, q - 1, q, q + 1);}
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(ix);
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    g.add(geo, [0x6da9ff, 0x55e6ff, 0xbbfaff][n]);
    const col = geo.getAttribute('color');
    for (let i = 0; i < col.count; i++) {
      const a = i >= 16 ? 0 : i >= 14 ? 0.3 : i >= 12 ? 0.72 : 1;
      col.setXYZ(i, col.getX(i) * a, col.getY(i) * a, col.getZ(i) * a);
    }
  }
}

function island(k, f, x, y, z, s, h, seed) {
  const cuts = [[0.10, 0.6, -0.53, 0x706396], [0.57, 0.88, -0.33, 0x9c6f9c], [0.87, 0.97, -0.15, 0xc98b9d]];
  for (const [lo, hi, dy, color] of cuts) {
    k.add(flat(place(new T.CylinderGeometry(hi * s, lo * s, s * 0.28, 7), x, y + s * dy, z, 1, 1, 0.78, 0, seed, 0)), color);
  }
  k.blob(0x71aa2f, x, y + 0.65, z, s * 1.04, s * 0.24, s * 0.82);
  k.blob(0xa7d94b, x - s * 0.14, y + s * 0.19, z + s * 0.08, s * 0.80, s * 0.17, s * 0.65);
  for (let n = 0; n < 4; n++) {
    const a = seed + n * 2.3, r = s * (0.28 + rand(seed + n) * 0.32), size = s * (0.18 + rand(n + seed + 5) * 0.09);
    const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r * 0.7;
    k.cyl(0x8c6b4a, X, y + s * 0.26, Z, size * 0.19, size * 0.28, size * 1.35, 0, 0, 0, 6);
    k.blob(n % 2 ? 0x77c241 : 0x4ca93e, X, y + s * 0.38, Z, size * 1.05, size * 0.78, size * 0.87);
    k.blob(0x9bdb4f, X - size * 0.2, y + s * 0.435, Z + size * 0.12, size * 0.74, size * 0.49, size * 0.70);
  }
  waterfall(f, x + s * 0.36, y + s * 0.09, z + s * 0.66, s * 0.29, h);
}

export function canyonBackdrop() {
  const body = new Kit(), lights = new Kit(), falls = new Kit();
  flyover(body);
  loop(body, lights);
  const islands = [
    [-24, 15, -45, 5.8, 17], [30, 21, -54, 6.1, 20], [-48, 30, -101, 9, 34],
    [-9, 23, -110, 4.2, 17], [0, 14, -113, 4.7, 18], [39, 38, -111, 6.4, 25],
    [65, 32, -130, 9, 32], [-78, 36, -139, 10, 36], [88, 52, -218, 9, 30],
    [-30, 50, -218, 10, 28], [0, 47, -214, 7.5, 28],
  ];
  islands.forEach((v, i) => island(body, falls, ...v, i * 1.4));
  const dust = new T.BufferGeometry(), plume=[],puffs=[];
  islands.forEach(([x,y,z,s,h], i)=>{
    if(i>7)return;
    for(let j=0;j<12;j++){
      const n=i*12+j;
      plume.push(x+s*.36+(rand(n+133)-.5)*s*.58,y+s*.09-h+rand(n+373)*1.6,z+s*.72+(rand(n+423)-.5)*s*.39);
      puffs.push(rand(n+23),1+rand(n+72)*.75);
    }
  });
  dust.setAttribute('position',new T.Float32BufferAttribute(plume,3));
  dust.setAttribute('aDrift',new T.Float32BufferAttribute(puffs,2));
  return { body: body.build(), light: lights.build(), fall: falls.build(), dust };
}

export function waterfallMaterial() {
  return new T.ShaderMaterial({
    vertexColors: true, depthWrite: false, side: T.DoubleSide, transparent: true,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vWaterP; varying vec3 vWaterC;
      void main(){
        vWaterP = position; vWaterC = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        ${BEND_GLSL}
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `varying vec3 vWaterP; varying vec3 vWaterC; uniform float uTime;
      void main(){
        float vertical = 0.68 + 0.32 * sin(vWaterP.x * 19.0 + 1.8 * sin(vWaterP.x * 12.0));
        float stream = smoothstep(0.57, 1.0, sin(vWaterP.y * 1.8 + uTime * 9.0 + 2.0 * sin(vWaterP.x * 21.0)));
        float fade = smoothstep(0.0, 0.85, vWaterC.b);
        vec3 ice = vWaterC / max(0.28, vWaterC.b);
        gl_FragColor = vec4(ice * (0.82 + stream * 0.57) * vertical, fade * (0.73 + stream * 0.22));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Mist belongs to the stage backdrop. No sprite or prop enters the running lane.
export function sprayMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uTime:{value:0},uScreen:{value:1}},
    vertexShader:`attribute vec2 aDrift; uniform float uTime,uScreen; varying float opacity;
      void main(){
        float t=fract(uTime*.55+aDrift.x), a=aDrift.x*6.2831853;
        vec3 p=position+vec3(cos(a)*t*2.7,t*2.05,sin(a)*t*1.25);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        ${BEND_GLSL}
        gl_Position=projectionMatrix*mvPosition;
        gl_PointSize=clamp((16.+t*21.)*aDrift.y*53./max(18.,-mvPosition.z)*uScreen,3.,53.);
        opacity=sin(t*3.14159265)*.34;
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        vec2 d=(gl_PointCoord-.5)*vec2(1.,1.24);
        float mask=exp(-dot(d,d)*13.)*(1.-smoothstep(.26,.50,length(d)));
        gl_FragColor=vec4(vec3(.66,.93,1.),opacity*mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Непрерывное ограждение из двух повторно используемых секций.
export function canyonRails(k, g, L) {
  for (const s of [-1, 1]) {
    const x = s * 6.11;
    const center = Array.from({ length: 45 }, (_, i) => new T.Vector3(x, 0.21, -L * i / 44));
    const at = (X, y) => center.map(v => new T.Vector3(X, y, v.z));
    // Мелкая разбивка даёт ограждению тот же изгиб перспективы, что и у полотна.
    path(k, at(x, -0.04), 0.93, 0.64, 0xab416c);
    path(k, center, 0.74, 0.42, 0xf05769);
    path(k, at(x, 0.92), 0.23, 0.18, 0xfda128);
    path(g, at(x - s * 0.082, 0.925), 0.065, 0.038, 0xffcf5a);
    for (let z = -L / 44; z > -L; z -= L / 22) {
      k.box(0xe89939, x, 0.45, z, 0.15, 0.86, 0.18, 0, 0, 0, 0.018);
      k.box(GOLD_LIGHT, x, 0.75, z, 0.27, 0.24, 0.32, 0, 0, 0, 0.028);
    }
  }
}
