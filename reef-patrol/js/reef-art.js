import * as T from "../vendor/three/three.module.min.js?v=f98bc4f8";

const TAU = Math.PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A single colored, smoothly tapered mesh per scenery band. The few dozen
// coral colonies do not add per-branch draw calls or need skeletons.
class Sculpture {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.sway = [];
    this.faces = [];
  }

  vertex(pos, normal, color, sway) {
    this.positions.push(pos.x, pos.y, pos.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r, color.g, color.b);
    this.sway.push(sway);
  }

  tube(points, start, end, deep, tip, sway = 0, flutes = 0) {
    const curve = new T.CatmullRomCurve3(points);
    const length = curve.getLength();
    const slices = Math.max(4, Math.min(20, Math.ceil(length * 7)));
    const sides = 8;
    const frame = curve.computeFrenetFrames(slices, false);
    const base = this.positions.length / 3;
    for (let s = 0; s <= slices; s++) {
      const t = s / slices;
      const p = curve.getPointAt(t);
      const n = frame.normals[s], b = frame.binormals[s];
      const color = deep.clone().lerp(tip, Math.pow(t, 0.63) * 0.9 + 0.1);
      const r = T.MathUtils.lerp(start, end, Math.pow(t, 0.86));
      for (let i = 0; i < sides; i++) {
        const a = i * TAU / sides;
        const rad = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        const texture = 1 + (i % 2 ? flutes : -flutes);
        const shade = 0.86 + 0.14 * Math.max(0, rad.y + 0.1);
        this.vertex(p.clone().addScaledVector(rad, r * texture), rad, color.clone().multiplyScalar(shade), sway * t);
      }
    }
    for (let s = 0; s < slices; s++) for (let i = 0; i < sides; i++) {
      const i2 = (i + 1) % sides;
      const a = base + s * sides + i, b = base + s * sides + i2;
      const c = a + sides, d = b + sides;
      this.faces.push(a, b, d, a, d, c);
    }
    // Radius tends to zero at coral tips; a softly rounded last ring seals it.
    const tipPoint = curve.getPointAt(1).addScaledVector(curve.getTangentAt(1), end * 0.68);
    const center = this.positions.length / 3;
    this.vertex(tipPoint, curve.getTangentAt(1), tip, sway);
    for (let i = 0; i < sides; i++) this.faces.push(base + slices * sides + i, base + slices * sides + (i + 1) % sides, center);
  }

  ribbon(base, angle, tall, bend, width, deep, light) {
    const start = this.positions.length / 3;
    const span = 15, columns = 5;
    const side = v(Math.cos(angle), 0, -Math.sin(angle));
    const forward = v(Math.sin(angle), 0, Math.cos(angle));
    for (let j = 0; j <= span; j++) {
      const t = j / span;
      const mid = base.clone().addScaledVector(forward, bend * t * t)
        .addScaledVector(side, Math.sin(t * 3.1) * width).add(v(0, t * tall * (1 - 0.17 * t), 0));
      for (let k = 0; k < columns; k++) {
        const u = k / (columns - 1) * 2 - 1;
        const spread = width * (0.10 + 0.9 * Math.sin(Math.PI * Math.pow(t, 0.74))) * (1 - 0.98 * Math.pow(t, 14));
        const leaf = mid.clone().addScaledVector(side, u * spread)
          .addScaledVector(forward, (0.42 - Math.abs(u) * 0.36) * width * Math.sin(t * 11 + u));
        const color = deep.clone().lerp(light, t * (1 - Math.abs(u) * 0.36) + 0.13);
        this.vertex(leaf, forward, color, t * tall * 0.43);
      }
    }
    for (let j = 0; j < span; j++) for (let k = 0; k < columns - 1; k++) {
      const a = start + j * columns + k, b = a + columns;
      this.faces.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }

  mesh(material, dynamic = false) {
    const geometry = new T.BufferGeometry();
    for (const [key, data] of Object.entries({ position: this.positions, normal: this.normals, color: this.colors })) {
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3));
    }
    if (dynamic) geometry.setAttribute("aSway", new T.Float32BufferAttribute(this.sway, 1));
    geometry.setIndex(this.faces);
    return new T.Mesh(geometry, material);
  }
}

const paint = ([deep, tip]) => [new T.Color(deep), new T.Color(tip)];
const living = [
  ["#cc3b09", "#ff7d16"], ["#8b2450", "#ff80b4"], ["#5331b0", "#b487ff"],
  ["#805328", "#ffd273"], ["#14766d", "#84dc8a"], ["#17536b", "#56b6ba"],
].map(paint);

function fork(sculpt, x, y, z, size, pair, random, fan = false) {
  const [deep, tip] = pair;
  const root = v(x, y, z);
  const number = fan ? 10 : 6;
  const angle0 = random() * TAU;
  for (let arm = 0; arm < number; arm++) {
    const a = fan ? angle0 + (arm - 4.5) * 0.23 : angle0 + arm * TAU / number;
    const dx = Math.cos(a), dz = Math.sin(a);
    const r = (0.37 + random() * 0.36) * size, h = (0.55 + random() * 0.59) * size;
    const shoulder = root.clone().add(v(dx * r * 0.46, h * 0.42, dz * r * 0.44));
    const elbow = root.clone().add(v(dx * r * 0.82, h * 0.69, dz * r * 0.86));
    const end = root.clone().add(v(dx * r, h, dz * r));
    const fat = (fan ? 0.067 : 0.12) * size;
    sculpt.tube([root, shoulder, elbow, end], fat, fat * 0.28, deep, tip, size * 0.36, 0.065);
    for (let j = 0; j < 2; j++) {
      const joint = shoulder.clone().lerp(elbow, j * 0.62);
      const direction = a + (j ? -0.95 : 0.8);
      const out = v(Math.cos(direction), 0, Math.sin(direction));
      const length = size * (0.20 + random() * 0.28);
      const turn = joint.clone().addScaledVector(out, length * 0.64).add(v(0, h * 0.16, 0));
      const tipPoint = turn.clone().addScaledVector(out, length * 0.40).add(v(0, h * (0.14 + random() * 0.18), 0));
      sculpt.tube([joint, turn, tipPoint], fat * 0.64, fat * 0.21, deep.clone().lerp(tip, 0.22), tip, size * 0.34);
    }
  }
}

function sponges(sculpt, x, y, z, size, pair, random) {
  const [deep, bright] = pair;
  const inside = deep.clone().multiplyScalar(0.31);
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5 + random() * 0.4;
    const root = v(x + Math.cos(angle) * size * 0.46, y, z + Math.sin(angle) * size * 0.46);
    const h = size * (0.45 + random() * 0.65);
    const r = size * (0.155 + random() * 0.09);
    const base = sculpt.positions.length / 3;
    const profile = [[0, .66], [.25, .79], [.61, .94], [.92, 1.30], [1, 1.27], [1.035, 1.03], [.93, .85], [.66, .65], [.42, .32]];
    const count = 12;
    const drift = v(Math.cos(angle), 0, Math.sin(angle));
    for (let j = 0; j < profile.length; j++) for (let k = 0; k < count; k++) {
      const a = k * TAU / count;
      const [t, rr] = profile[j];
      const out = v(Math.cos(a), j > 3 && j < 7 ? 0.62 : 0.05, Math.sin(a));
      const normal = j >= 6 ? v(-out.x, .50, -out.z) : out.clone();
      const p = root.clone().addScaledVector(drift, t * h * 0.30).add(new T.Vector3(out.x * rr * r, t * h, out.z * rr * r));
      const c = j > 5 ? (j === 6 ? deep : inside) : deep.clone().lerp(bright, Math.min(1, t * 1.05) * (k % 2 ? 0.92 : 1));
      sculpt.vertex(p, normal.normalize(), c, t * size * 0.15);
    }
    for (let j = 0; j < profile.length - 1; j++) for (let k = 0; k < count; k++) {
      const a = base + j * count + k, b = base + j * count + (k + 1) % count;
      sculpt.faces.push(a, a + count, b + count, a, b + count, b);
    }
  }
}

function rockGeometry() {
  const geometry = new T.IcosahedronGeometry(1, 3);
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + Math.sin(x * 9 + z * 3) * Math.cos(y * 6 - z * 4) * .14 + Math.cos(z * 9 + y * 5 + x * 7) * .06;
    p.setXYZ(i, x * f, y * f + 0.075 * Math.sin(8 * x + 7 * z), z * f);
    const cap = T.MathUtils.smoothstep(y + Math.sin(x * 10 + z * 9) * 0.25, 0.05, 0.80);
    const band = .82 + .18 * Math.sin(8.5 * y + x + Math.cos(z * 7));
    colors.set([(.44 + .45 * cap) * band, (.54 + .46 * cap) * band, (.71 + .22 * cap) * band], i * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function sculptReef(scene) {
  const time = { value: 0 };
  const organic = new T.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: .69, side: T.DoubleSide });
  organic.onBeforeCompile = shader => {
    shader.uniforms.uFlow = time;
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      totalEmissiveRadiance += vColor.rgb * .14;`);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aSway; uniform float uFlow;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.x += aSway * sin(uFlow * 1.08 + position.z * .57) * .12;
        transformed.z += aSway * cos(uFlow * .84 + position.x * .63) * .15;`);
  };
  const rockMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .87, metalness: 0.06, flatShading: true });
  const geo = rockGeometry();
  const floorReef = new Sculpture();
  const rockColors = ["#145061", "#1a4265", "#2c7677", "#347d6b", "#2a567e", "#518c6b"].map(c => new T.Color(c));
  const banks = [];
  const stamp = new T.Object3D();
  const random = rng(77921);
  const place = (mesh, i, x, y, z, sx, sy, sz, color, tilt = .25) => {
    stamp.position.set(x, y, z);
    stamp.scale.set(sx, sy, sz);
    stamp.rotation.set((random() - .5) * tilt, random() * TAU, (random() - .5) * tilt);
    stamp.updateMatrix();
    mesh.setMatrixAt(i, stamp.matrix);
    mesh.setColorAt(i, color);
  };
  for (const side of [-1, 1]) {
    const bank = new T.Group();
    const bankRocks = new T.InstancedMesh(geo, rockMat, 74);
    const sculpt = new Sculpture();
    let at = 0;
    for (let i = 0; i < 12; i++) {
      const z = -23.2 + i * 3.43 + (random() - .5) * 0.7;
      const lip = side * (0.9 + random() * .28);
      const x = lip + side * (.52 + random());
      const mass = .83 + random() * .43;
      place(bankRocks, at++, x, .01, z, mass * 2.4, mass * .88, mass * 2.15, rockColors[i % 6]);
      place(bankRocks, at++, x + side * 1.4, .45, z -.36, mass * 1.7, mass * 1.02, mass * 1.90, rockColors[(i + 1) % 6]);
      for (let j = 0; j < 4; j++) {
        const xx = lip + side * (random() * .78 - .58);
        place(bankRocks, at++, xx, -.29 + random() * .25, z + (random() - .5) * 3.3, .26 + random() * .98, .15 + random() * .34, .29 + random() * .75, rockColors[(i + j + 2) % 6], .12);
      }
      const col = [0, 3, 2, 1, 0, 4, 3, 2, 0, 1, 3, 0][(i + (side < 0 ? 2 : 0)) % 12];
      // The bank is outside the movement zone; colonies lean out toward the wall.
      if (i % 3 !== 2) fork(sculpt, x - side * .20, .84 * mass, z + .34, (1.04 + random() * .92) * mass, living[col], random, i % 4 === 1);
      else {
        for (let j = 0; j < 6; j++) sculpt.ribbon(v(x + (random() - .5) * .9, .76 * mass, z + (random() - .5) * .71), random() * TAU, 1.04 + random() * 1.12, .29 + random() * .86, .07 + random() * .19, ...living[4 + j % 2]);
      }
      sponges(sculpt, lip + side * .15, .31, z + .86, .48 + random() * .67, living[(col + 2) % 6], random);
      if (i >= 7 && (i + (side < 0 ? 1 : 0)) % 2 === 0) fork(sculpt, x + side * 1.63, 1.17 * mass, z + .59, 1.45 + random() * .87, living[0], random);
      if (i > 3 && i % 2) {
        const y = -.29, hz = z + 1.4, hx = side * (3.4 + random() * 2.5);
        for (let j = 0; j < 4; j++) floorReef.ribbon(v(hx + random() * .32, y, hz + (random() - .5) * .44), random() * TAU, .24 + random() * .39, .17 + random() * .21, .044 + random() * .05, ...living[5]);
      }
    }
    bankRocks.count = at;
    bank.add(bankRocks, sculpt.mesh(organic, true));
    scene.add(bank);
    banks.push(bank);
  }
  // Old reef bridge is behind the first spawn line. Its opening mirrors the
  // poster arch without closing any of the navigable foreground.
  const behind = new T.Group();
  const stacks = new T.InstancedMesh(geo, rockMat, 41);
  const backdrop = new Sculpture();
  let idx = 0;
  for (let i = 0; i < 13; i++) {
    const a = i / 12 * Math.PI;
    const x = Math.cos(a) * 5.2 + 0.5;
    const y = Math.sin(a) * 2.36 + .01;
    const z = -13.6 - Math.sin(a) * .72;
    place(stacks, idx++, x, y, z, 1.04 + random() * .45, .60 + random() * .62, 1.0 + random(), rockColors[(i + 2) % 6]);
    if (i % 2 === 0) fork(backdrop, x, y + .51, z, .56 + random() * .52, living[i % 6], random);
    if (i % 2) sponges(backdrop, x + .24, y + .48, z, .44, living[(i + 1) % 6], random);
  }
  for (let i = 0; i < 28; i++) {
    const x = (random() - .5) * 39, z = -22 - random() * 16;
    place(stacks, idx++, x, -.28, z, 1.5 + random() * 3.8, .70 + random() * 3, 1.23 + random() * 3.9, rockColors[i % 6]);
  }
  behind.add(stacks, backdrop.mesh(organic, true));
  // Bright anemones sway with the current on the outer shelves. The
  // player corridor and every collider stay intact.
  const pockets = [new Sculpture(),new Sculpture()];
  const polypRand = rng(938124);
  const anemonePaint = [["#9a2c2d","#ff9943"],["#592262","#f97ec4"],["#bb4b27","#ffc970"]].map(paint);
  for (const [x,y,z,scale,tone] of [[-2.37,1.30,11.3,.80,0],[-2.07,1.22,5.2,.64,1],[-2.60,.91,-1.7,.74,2],
     [2.41,1.24,10.4,.78,2],[2.12,1.35,3.8,.72,0],[2.54,.99,-2.5,.67,1]]) {
    const [deep,light] = anemonePaint[tone], anemones=pockets[x<0?0:1];
    anemones.tube([v(x,y-.05,z),v(x,y+.13*scale,z),v(x+.04,y+.23*scale,z)],.18*scale,.24*scale,deep,light,.04);
    for(let n=0;n<11;n++){
      const a=n*TAU/11+polypRand()*.37, dx=Math.cos(a),dz=Math.sin(a);
      const h=scale*(.48+polypRand()*.50), w=scale*(.23+polypRand()*.25),b=.10+polypRand()*.10;
      const from=v(x+dx*.16*scale,y+.12,z+dz*.16*scale);
      anemones.tube([from,v(x+dx*w*.7,y+h*.63,z+dz*w*.7),v(x+dx*w+dz*b,y+h,z+dz*w-dx*b),
        v(x+dx*w*.9+dz*b,y+h*1.04,z+dz*w*.9-dx*b)],.048*scale,.021*scale,deep,light,.63*scale);
    }
  }
  pockets.forEach((s,i)=>{
    const mesh=s.mesh(organic,true);
    mesh.name="reef-swaying-anemones";
    banks[i].add(mesh);
  });
  scene.add(behind, floorReef.mesh(organic, true));
  return { banks, time };
}

// A reef inhabitant, not an actor: it never enters rules, collision or input state.
export function makeReefTurtle(scene) {
  const group = new T.Group(); scene.add(group);
  const ball = new T.SphereGeometry(1,24,16);
  const shellGeo = new T.SphereGeometry(1,32,20);
  const skin = new T.MeshStandardMaterial({color:0x84a566,roughness:.68});
  const plastron = new T.MeshStandardMaterial({color:0xbdae72,roughness:.82});
  const eye = new T.MeshStandardMaterial({color:0x162822,roughness:.22});
  const canvas=document.createElement("canvas"); canvas.width=384; canvas.height=192;
  const g=canvas.getContext("2d"); g.fillStyle="#596436"; g.fillRect(0,0,384,192);
  const palette=["#5b6337","#747148","#697849","#80805a","#5b6d47"];
  for(let row=-1;row<8;row++)for(let col=-1;col<10;col++){
    const x=col*48+(row%2)*24,y=row*29;
    const points=Array.from({length:6},(_,i)=>[x+Math.sin(i*TAU/6)*28,y+Math.cos(i*TAU/6)*20]);
    g.beginPath();
    points.forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));
    g.closePath();
    g.fillStyle=palette[((row+2)*7+col+2)%palette.length];
    g.fill();
    g.lineWidth=2;g.strokeStyle="#c2ad60";g.stroke();
    g.save();g.clip();g.lineWidth=.6;g.strokeStyle="#94a470";
    for(let i=0;i<4;i++){g.beginPath();g.ellipse(x,y,4+i*4,2+i*2,.7,0,TAU);g.stroke();}
    g.restore();
  }
  const carapace=new T.CanvasTexture(canvas);carapace.colorSpace=T.SRGBColorSpace;
  carapace.wrapS=T.RepeatWrapping;carapace.anisotropy=4;
  const shell=new T.MeshStandardMaterial({map:carapace,color:0xc9bd8f,roughness:.57,metalness:.035});
  function oval(parent,geo,mat,x,y,z,w,h,depth) {
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,depth);parent.add(mesh);return mesh;
  }
  oval(group,shellGeo,shell,0,.13,0,.72,.344,.89);
  oval(group,ball,plastron,0,-.061,.012,.708,.125,.872);
  oval(group,ball,skin,0,-.065,-.800,.157,.122,.30);
  oval(group,ball,skin,0,-.038,-1.035,.199,.151,.22);
  oval(group,ball,skin,0,-.068,.829,.089,.073,.18);
  for (const side of [-1,1]) oval(group,ball,eye,side*.163,.012,-1.132,.045,.037,.034);
  const fins=[];
  for(const side of [-1,1])for(const rear of [false,true]){
    const f=new T.Group();f.position.set(side*(rear?.435:.562),-.091,rear?.550:-.385);group.add(f);
    const fin=oval(f,ball,skin,side*(rear?.23:.38),-.023,rear?.112:.06,rear?.34:.53,.058,rear?.153:.147);
    fin.rotation.y=side*(rear?-.73:-.34);
    fins.push({f,side,rear});
  }
  function swim(t, still, bounds) {
    const time=still?0:t, p=time*.28;
    group.position.set(-bounds*.75 + Math.sin(p)*1.32, .60+Math.sin(p*1.35)*.24,-4.75+Math.cos(p)*2.10);
    // Look along the little arc; a fixed view keeps the same pretty pose in reduced motion.
    group.rotation.set(Math.sin(p*.7)*.10,Math.atan2(-1.32*Math.cos(p),2.10*Math.sin(p)),Math.sin(p)*.075);
    for(const {f,side,rear} of fins){
      const kick=still?0:Math.sin(time*(rear?3.5:3.85)-(rear?.63:0));
      f.rotation.z=side*(rear?.17:.32)*kick;f.rotation.y=side*(rear?.14:.24)*kick;
    }
  }
  return {group,swim,pose:()=>[group.position.x,group.position.z,fins[0].f.rotation.z]};
}
