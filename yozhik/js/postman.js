// The postman is modelled in real 3D: local +x is travel, +z faces the drawing camera.
import * as T from "../vendor/three/three.module.min.js?v=f915e1e0";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=f915e1e0";

const pi = Math.PI;
const color = (value, roughness = 0.7, extra = {}) => new T.MeshStandardMaterial({ color: value, roughness, ...extra });
const brown = (value) => color(value, 0.9);
function put(g, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}
function lump(g, geometry, material, p, s, tilt = 0) {
  const o = put(g, geometry, material, ...p);
  o.scale.set(...s);
  o.rotation.z = tilt;
  return o;
}
function bar(g, a, b, radius, material) {
  const av = new T.Vector3(...a), bv = new T.Vector3(...b), axis = bv.clone().sub(av);
  const mid = av.clone().lerp(bv, 0.5);
  const m = put(g, new T.CylinderGeometry(radius, radius, axis.length(), 8), material, ...mid);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  return m;
}
function tubing(g, pts, radius, mat, n = 16) {
  return put(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))), n, radius, 6), mat, 0, 0, 0);
}
function ribbon(g, material, points) {
  const span = 15, p = new Float32Array((span + 1) * 6), index = [];
  for (let i = 0; i < span; i++) index.push(2*i, 2*i+1, 2*i+2, 2*i+2, 2*i+1, 2*i+3);
  const geo = new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute("position", new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
  const mesh = put(g, geo, material, 0, 0, 0);
  mesh.frustumCulled = false;
  function pose(t, wind, motion) {
    for (let i = 0; i <= span; i++) {
      const u = i / span;
      for (let s = 0; s < 2; s++) {
        const [x,y,z] = points(u, s ? 1 : -1, t, wind, motion);
        mesh.geometry.attributes.position.setXYZ(i * 2 + s, x, y, z);
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }
  pose(0, 0, 0);
  return pose;
}

function envelope(cream, butter, wax) {
  const g = new T.Group();
  put(g, new RoundedBoxGeometry(0.31, 0.217, 0.025, 2, 0.01), cream, 0, 0, 0);
  tubing(g, [[-0.15,0.101,0.016],[0,-0.032,0.017],[0.15,0.101,0.016]], 0.005, butter, 8);
  put(g, new T.CylinderGeometry(0.032, 0.036, 0.012, 12).rotateX(pi/2), wax, 0, -0.024, 0.023);
  return g;
}

// Modelled seams, a raised lacquer seal and its embossed leaf, readable in the actual delivery.
export function buildSealedLetter() {
  const cream = color("#ffe7b7", .86), seam = color("#c88e54", .94);
  const wax = color("#9c2228", .37), mark = color("#efac55", .49);
  const g = envelope(cream, seam, wax);
  g.name = "Sealed delivery letter";
  tubing(g, [[-.14,-.095,.015],[0,-.013,.018],[.14,-.095,.015]], .0033, seam, 9);
  put(g,new T.TorusGeometry(.026,.0023,6,26),mark,0,-.024,.031);
  const leaf = new T.Mesh(new T.SphereGeometry(1,12,8),mark);
  leaf.position.set(.002,-.022,.032);
  leaf.rotation.z = -.48;
  leaf.scale.set(.008,.015,.0016);
  g.add(leaf);
  tubing(g, [[-.008,-.038,.033],[0,-.025,.035],[.007,-.011,.033]], .0011, seam, 8);
  return g;
}

export function buildPostman() {
  const g = new T.Group();
  const ell = new T.SphereGeometry(1, 20, 14), detail = new T.SphereGeometry(1, 12, 8);
  const fur = brown("#99603a"), roots = brown("#623322"), cream = brown("#ffd9a1"), butter = brown("#efac76");
  const blush = brown("#e58e71"), innerEar = brown("#c77657"), navy = color("#16396c", 0.5);
  const blue = color("#255ea3", 0.63), blueLight = color("#4184bf", 0.58);
  const gold = color("#eab358", 0.35, { metalness: 0.36 }), rimGold = color("#9b5b28", 0.45, { metalness: 0.2 });
  const black = color("#26151b", 0.22), mouthMat = color("#5f1c27", 0.94), tongue = brown("#f47d82");
  const white = color("#fff0d4", 0.48), iris = color("#a24a24", 0.35);
  const shine = new T.MeshBasicMaterial({ color: "#fff8de" });
  const scarfMat = color("#b82428", 0.7, { side: T.DoubleSide }), hem = color("#ef6b39", 0.72, { side: T.DoubleSide });

  lump(g, ell, fur, [-0.11, 0.073, 0], [0.35, 0.35, 0.286], -0.2);
  lump(g, ell, cream, [0.065, 0.017, 0.139], [0.205, 0.205, 0.15], -0.2);
  const head = new T.Group();
  head.position.set(0.015, 0.302, 0.01);
  g.add(head);
  lump(head, ell, roots, [-0.076, 0.035, -0.049], [0.280, 0.295, 0.205], -0.2);
  // Individual tapering quills: a richer silhouette without hundreds of draw calls.
  const spine = new T.ConeGeometry(1, 1, 6, 3);
  const data = spine.attributes.position, rgb = [];
  const root = new T.Color("#a15f37"), tip = new T.Color("#f7bc70"), shade = new T.Color();
  for (let i = 0; i < data.count; i++) {
    const y = data.getY(i);
    shade.copy(root).lerp(tip, T.MathUtils.smoothstep(y, -0.37, 0.44));
    rgb.push(shade.r, shade.g, shade.b);
    data.setX(i, data.getX(i) * (1 - 0.24 * (y + 0.5)));
    data.setZ(i, data.getZ(i) + (y + 0.5) ** 2 * 0.34);
  }
  spine.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  spine.computeVertexNormals();
  const quills = new T.InstancedMesh(spine, color("#ffffff", 0.73, { vertexColors: true }), 96);
  const d = new T.Object3D(), axis = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  const tone = ["#9f775e", "#c89e75", "#e7b279", "#ba9369", "#674733", "#efcaa1"].map((x) => new T.Color(x));
  for (let i = 0; i < quills.count; i++) {
    const a = i * 2.39996, z = -0.92 + i / quills.count * 1.66;
    const r = Math.sqrt(1 - z*z);
    const x = Math.cos(a)*r, y = Math.sin(a)*r;
    d.position.set(-0.115 + x*0.267, 0.022 + y*0.267, -0.066 + z*0.23);
    axis.set(x - 0.49, y + 0.16, z - 0.25).normalize();
    d.quaternion.setFromUnitVectors(up, axis);
    const l = 0.72 + (Math.sin(i * 16.7) * 0.5 + 0.5) * 0.42;
    d.scale.set(0.041*l, (0.223 + Math.max(0, -x)*0.133)*l, 0.038*l);
    d.updateMatrix();
    quills.setMatrixAt(i, d.matrix);
    quills.setColorAt(i, tone[i % tone.length]);
  }
  head.add(quills);
  const coat = new T.InstancedMesh(spine, quills.material, 45);
  for (let i=0;i<coat.count;i++) {
    const u=i/(coat.count-1), a=i*2.39996, side=0.34+0.65*Math.sin(a);
    const x=-0.115-0.31*Math.sin(u*pi/2), y=-0.09+0.38*u, z=side*0.22;
    d.position.set(x,y,z);
    axis.set(-0.74,0.27+u*0.39,side*0.55).normalize();
    d.quaternion.setFromUnitVectors(up,axis);
    d.scale.set(0.038,0.123+0.053*Math.abs(Math.sin(i*3.5)),0.052);
    d.updateMatrix();
    coat.setMatrixAt(i,d.matrix);
    coat.setColorAt(i,tone[(i+2)%tone.length]);
  }
  g.add(coat);
  const face = new T.Group();
  face.position.z = 0.055;
  head.add(face);
  lump(face, ell, cream, [0.028, -0.01, 0.03], [0.265, 0.252, 0.192], -0.12);
  for (const s of [-1, 1]) {
    const ex = 0.012 + s*0.217;
    lump(face, ell, butter, [ex, 0.106, 0.048], [0.075, 0.097, 0.039], -s*0.35);
    lump(face, detail, innerEar, [ex, 0.111, 0.081], [0.047, 0.063, 0.012], -s*0.35);
    lump(face, ell, cream, [s*0.137 + 0.043, -0.068, 0.118], [0.118, 0.082, 0.101], s*0.19);
    lump(face, detail, blush, [s*0.148 + 0.045, -0.047, 0.194], [0.052, 0.027, 0.021], s*0.24);
    for (let i = 0; i < 3; i++)
      lump(face, detail, innerEar, [s*(0.133+i*0.019)+0.048, -0.039 + Math.sin(i*2)*0.011, 0.212-i*0.004], [0.005, 0.006, 0.004]);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group();
    eye.position.set(0.043+s*0.103, 0.052, 0.173);
    eye.rotation.y = s*0.37;
    eye.rotation.z = -s*0.125;
    face.add(eye);
    lump(eye, ell, roots, [0,0,0], [0.065,0.078,0.031]);
    lump(eye, ell, white, [0,-0.007,0.014], [0.058,0.067,0.026]);
    lump(eye, ell, iris, [0.011,0.002,0.035], [0.040,0.052,0.019]);
    lump(eye, detail, black, [0.014,0.003,0.048], [0.027,0.041,0.012]);
    lump(eye, detail, shine, [-0.001,0.022,0.058], [0.013,0.014,0.004]);
    lump(eye, detail, shine, [0.026,-0.013,0.057], [0.005,0.006,0.003]);
    eyes.push(eye);
    tubing(face, [[0.043+s*0.147,0.14,0.155],[0.043+s*0.107,0.164,0.163],[0.043+s*0.072,0.151,0.173]], 0.014, roots, 10);
  }
  const smirk = lump(face, ell, mouthMat, [0.058,-0.121,0.192], [0.079,0.05,0.031], 0.085);
  lump(face, detail, tongue, [0.064,-0.144,0.218], [0.041,0.016,0.008], 0.07);
  lump(face, ell, butter, [0.068,-0.052,0.203], [0.102,0.046,0.067], 0.03);
  lump(face, ell, cream, [0.07,-0.048,0.221], [0.09,0.043,0.064], 0.03);
  lump(face, ell, black, [0.088,-0.004,0.281], [0.052,0.033,0.038], -0.07);
  lump(face, detail, shine, [0.075,0.011,0.312], [0.018,0.011,0.003]);
  // The cap has a broad curved visor, dark band and raised gold post mark.
  const cap = new T.Group();
  cap.position.set(0.001, 0.198, 0.053);
  cap.rotation.z = 0.21;
  face.add(cap);
  lump(cap, ell, navy, [0,0.018,-0.003], [0.268,0.087,0.212]);
  lump(cap, ell, blue, [-0.007,0.076,-0.026], [0.259,0.107,0.202], -0.085);
  lump(cap, ell, blueLight, [-0.01,0.111,-0.059], [0.232,0.074,0.17], -0.085);
  lump(cap, ell, navy, [0,-0.009,0.159], [0.225,0.028,0.145], -0.02);
  tubing(cap, [[-0.218,0.039,0.133],[-0.13,0.035,0.183],[0,0.034,0.211],[0.13,0.035,0.184],[0.218,0.039,0.133]], 0.013, gold);
  const coin = new T.CylinderGeometry(0.067,0.067,0.019,22).rotateX(pi/2);
  put(cap, coin, rimGold, 0,0.101,0.188);
  lump(cap, detail, gold, [0,0.101,0.2], [0.054,0.053,0.012]);
  const badge = envelope(white, butter, rimGold);
  badge.scale.setScalar(0.231);
  badge.position.set(0,0.101,0.214);
  cap.add(badge);

  const collar = put(g, new T.TorusGeometry(0.178,0.052,12,30).rotateX(pi/2), scarfMat, 0.021,0.175,0.023);
  collar.scale.set(1.3,1,1);
  collar.rotation.z = -0.19;
  tubing(g,[[-0.179,0.183,0.188],[-0.076,0.128,0.252],[0.064,0.117,0.284],[0.189,0.152,0.209]],0.039,scarfMat,18);
  tubing(g,[[-0.163,0.191,0.203],[-0.066,0.157,0.276],[0.070,0.150,0.296],[0.151,0.160,0.258]],0.007,hem,14);
  lump(g, ell, scarfMat, [-0.147,0.137,0.189], [0.103,0.066,0.06], 0.2);
  const tail = (long, offset) => (u, edge, t, wind, motion) => [
    -0.167-long*u*(0.57+0.43*wind),
    0.15 + offset + u*(-0.15 + wind*0.24) + (0.050+wind*0.052)*Math.sin(t*(5+wind*3)-u*5.2)*u*motion + edge*(0.058-0.029*u),
    0.188+0.045*u + 0.058*Math.sin(t*5-u*4)*u*motion - edge*u*0.032,
  ];
  const fabric = tail(0.65, 0.015), second = tail(0.47,-0.039);
  const scarfA = ribbon(g, scarfMat, fabric), scarfB = ribbon(g, scarfMat, second);
  const edge = ribbon(g, hem, (u,s,t,w,m) => {
    const p = fabric(u, s < 0 ? 0.76 : 0.93, t,w,m);
    p[2] += 0.005;
    return p;
  });
  // The mail bag is separate from the scarf and sways with the cart's bank.
  const bag=new T.Group();
  bag.name="Leather post satchel";
  bag.position.set(-.237,.043,.318);
  g.add(bag);
  const leather=brown("#814a29"), flap=brown("#ac6e3f"), saddle=brown("#604021"), stitch=brown("#dbaf73");
  put(bag,new RoundedBoxGeometry(.284,.211,.103,3,.038),leather,0,0,0);
  put(bag,new RoundedBoxGeometry(.277,.105,.045,2,.024),flap,0,.055,.055);
  put(bag,new RoundedBoxGeometry(.061,.142,.021,2,.008),saddle,.011,.018,.083);
  const buckle=put(bag,new T.TorusGeometry(.026,.006,6,4).rotateZ(pi/4),gold,.011,-.028,.100);
  buckle.scale.y=.86;
  bar(bag,[.010,-.018,.105],[.010,-.041,.105],.0037,rimGold);
  for(let i=0;i<7;i++){
    const x=-.107+i*.036;
    bar(bag,[x-.008,-.074,.048],[x+.006,-.071,.050],.0026,stitch);
  }
  tubing(g,[[-.22,.143,.298],[-.217,.201,.241],[-.166,.192,.197],[-.097,.137,.247]],.012,saddle,12);
  const arm = new T.Group();
  arm.position.set(0.154,0.044,0.202);
  g.add(arm);
  lump(arm, ell, cream, [0.108,-0.032,0.017], [0.137,0.064,0.056], -0.33);
  for (let i = 0; i < 3; i++) lump(arm,detail,butter,[0.201+i*0.012,-0.059+i*0.019,0.049],[0.032,0.021,0.022], -0.25);
  const letter = envelope(cream, butter, scarfMat);
  letter.position.set(0.257,-0.007,0.066);
  letter.rotation.z = -0.2;
  letter.visible = false;
  arm.add(letter);
  lump(g, ell, cream, [0.257,0.013,-0.13], [0.136,0.065,0.054], -0.31);
  const uniformPose = (t, wind, motion, gesture, bank) => {
    const bounce = Math.sin(t*19)*wind*0.019*motion;
    g.position.y = g.userData.seat + bounce;
    head.rotation.z = (-bank*0.2+Math.sin(t*2.7)*0.033+gesture*0.12)*motion;
    face.rotation.y = (g.userData.back ? pi-0.26 : 0.24) + wind*0.20 + Math.sin(t*1.6)*0.07*motion;
    arm.rotation.z = gesture*(0.8+Math.sin(t*8)*0.13*motion);
    letter.visible = gesture > 0.23;
    smirk.scale.y = 0.05*(0.94+0.25*wind+0.22*gesture);
    bag.rotation.z=-.24+motion*(bank*.12+Math.sin(t*12)*wind*.11);
    scarfA(t,wind,motion);
    scarfB(t,wind,motion);
    edge(t,wind,motion);
  };
  return { group:g, head, eyes, pose:uniformPose };
}

export function buildMailCart(body) {
  const wood = ["#9c5129","#bc753d","#8c4526","#a95e30","#bd7847"].map((c) => brown(c));
  const steel = color("#493b35", 0.45, { metalness: 0.38 }), rim = color("#9a7354", 0.4, { metalness: 0.41 });
  const brass = color("#dca447", 0.33, { metalness: 0.49 });
  const amber = color("#ffd66d", 0.47, { emissive: "#ff9c27", emissiveIntensity: 1.22 });
  const casing = new RoundedBoxGeometry(1.08,0.355,0.60,2,0.055);
  put(body,casing,wood[2],0,-0.008,0);
  const planks = [new RoundedBoxGeometry(1.013,0.075,0.033,1,0.013),new RoundedBoxGeometry(0.032,0.075,0.549,1,0.013)];
  for (const y of [-0.163,0.147]) put(body,new RoundedBoxGeometry(1.105,0.056,0.655,2,0.022),y>0?rim:steel,0,y,0);
  for (const s of [-1, 1]) {
    for (let i=0; i<4; i++) {
      const y = -0.135+i*0.084;
      put(body,planks[0],wood[(i+s+2)%wood.length],0,y,s*0.293);
      put(body,planks[1],wood[(i+s+3)%wood.length],s*0.529,y,0);
    }
    for (const x of [-0.415,0.406]) {
      const strap = put(body,new RoundedBoxGeometry(0.085,0.32,0.031,2,0.009),steel,x,-0.004,s*0.319);
      strap.rotation.z = x*0.22;
      const rivet = new T.SphereGeometry(0.021,8,6);
      for (const y of [-0.128,0.014,0.117]) put(body,rivet,brass,x-y*x*0.22,y,s*0.338);
    }
    const sign = envelope(color("#f3c678",0.57), color("#a65c31",0.52), steel);
    sign.scale.setScalar(0.64);
    sign.position.set(0,-0.012,s*0.323);
    sign.rotation.set(0,s < 0 ? pi : 0,-0.13);
    body.add(sign);
  }
  tubing(body,[[-0.403,0.15,0.26],[-0.399,0.242,0.239],[-0.383,0.27,0.179],[-0.383,0.27,-0.179],[-0.399,0.242,-0.239],[-0.403,0.15,-0.26]],0.025,steel,20);
  tubing(body,[[0.442,0.15,0.263],[0.445,0.226,0.22],[0.45,0.257,0.16],[0.45,0.257,-0.16],[0.445,0.226,-0.22],[0.442,0.15,-0.263]],0.028,steel,20);
  const lamps = [];
  for (const s of [-1,1]) {
    const lantern = new T.Group();
    lantern.position.set(0.514,0.049,s*0.298);
    lantern.rotation.z = -0.06;
    body.add(lantern);
    put(lantern,new T.CylinderGeometry(0.084,0.077,0.155,12),amber,0,0,0);
    for (const y of [-0.084,0.082]) {
      const cap = put(lantern,new T.CylinderGeometry(0.101,0.093,0.043,12),steel,0,y,0);
      if (y>0) cap.rotation.x=pi;
      put(lantern,new T.TorusGeometry(0.086,0.009,6,16).rotateX(pi/2),brass,0,y*0.85,0);
    }
    for (let i=0;i<5;i++) {
      const a=i/5*pi*2, x=Math.cos(a)*0.09, z=Math.sin(a)*0.09;
      bar(lantern,[x,-0.077,z],[x,0.082,z],0.009,steel);
    }
    lamps.push(lantern);
  }
  return lamps;
}
