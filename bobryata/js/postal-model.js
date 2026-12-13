// The same props belong to the scene and the playable couriers; no cover art is drawn on the canvas.
import * as T from "../vendor/three/three.module.min.js?v=6ce5cfe1";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=6ce5cfe1";

const pi = Math.PI;
const tau = 2 * pi;
const standard = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.81, ...opts });
const sphere = new T.SphereGeometry(1, 20, 14);
const ball = (p, m, x, y, z, sx, sy, sz) => mesh(p, sphere, m, x, y, z, sx, sy, sz);
function mesh(p, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  p.add(o);
  return o;
}
function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p?.add(g);
  return g;
}
function texture(w, h, draw) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function grainRng(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

const furCanvas = texture(192, 160, (c, w, h) => {
  const r = grainRng(161);
  c.fillStyle = "#dcc3a2";
  c.fillRect(0, 0, w, h);
  for (let k = 0; k < 5200; k++) {
    const x = r() * w, y = r() * h, b = 115 + r() * 140;
    c.strokeStyle = `rgba(${b},${b * .93},${b * .81},${.12 + r() * .28})`;
    c.lineWidth = .5 + r() * .9;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y + 3, x + 1 + r() * 3, y + 4 + r() * 5); c.stroke();
  }
});
const tailCanvas = texture(112, 112, (c, w, h) => {
  c.fillStyle = "#bb8b6a"; c.fillRect(0, 0, w, h);
  c.lineWidth = 2;
  for (const dir of [-1, 1]) for (let x = -w; x < w * 2; x += 16) {
    c.strokeStyle = "#82573e";
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + dir * h, h); c.stroke();
    c.strokeStyle = "#d4a47f";
    c.beginPath(); c.moveTo(x + 2, 0); c.lineTo(x + dir * h + 2, h); c.stroke();
  }
});
const bark = texture(256, 96, (c, w, h) => {
  const r = grainRng(870);
  c.fillStyle = "#dac3a8"; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k++) {
    let x = r() * w, y = r() * h;
    c.strokeStyle = r() > .38 ? "#79503555" : "#f4d0a275";
    c.lineWidth = .5 + r() * 2.5;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r() * 7 - 3, y + 13, x + r() * 16 - 8, y + 8 + r() * 38); c.stroke();
  }
});
const rings = texture(128, 128, (c) => {
  c.fillStyle = "#e3a966"; c.fillRect(0, 0, 128, 128);
  const r = grainRng(625);
  for (let k = 4; k < 74; k += 4.7 + r() * 3) {
    c.strokeStyle = r() > .5 ? "#976136a8" : "#f7d8a5ba";
    c.lineWidth = 1.1 + r() * 1.9;
    c.beginPath(); c.ellipse(61, 68, k, k * (1 + r() * .11), .4, 0, tau);
    c.stroke();
  }
  c.strokeStyle = "#7a4538aa"; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(37, 5); c.lineTo(45, 28); c.lineTo(41, 36); c.stroke();
});
const ropeMap = texture(64, 32, (c, w, h) => {
  c.fillStyle = "#d5b286"; c.fillRect(0, 0, w, h);
  for (let x = -12; x < 76; x += 7) {
    c.strokeStyle = "#9e774f"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 8, h); c.stroke();
    c.strokeStyle = "#f4dbac"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 2, 0); c.lineTo(x + 10, h); c.stroke();
  }
});

// Bark and cut ends are separate draw ranges of one reusable geometry. These meshes
// are instanced for bridges and scenic dock parts.
const beam = new T.CylinderGeometry(.13, .122, 1, 12, 1, false).rotateZ(pi / 2);
function reliefMap(source) {
  const map=source.clone();
  map.colorSpace=T.NoColorSpace;
  map.needsUpdate=true;
  return map;
}
const barkRelief=reliefMap(bark), ringRelief=reliefMap(rings);
const endgrain=standard("#fff3d4",{map:rings,bumpMap:ringRelief,bumpScale:.013});
const beamMats=[standard("#b77c52",{map:bark,bumpMap:barkRelief,bumpScale:.026}),endgrain,endgrain];
const rope = new T.TorusGeometry(.137, .018, 6, 12).rotateY(pi / 2);
const ropeMaterial = standard("#fff1cc", { map: ropeMap });
const kit = { beam, beamMats, rope, ropeMaterial };
export function timberAssets() { return kit; }
export function timber(p, x = 0, y = 0, z = 0, length = 1, thickness = 1) {
  const o = mesh(p, beam, beamMats, x, y, z, length, thickness, thickness);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}

const rounded = new RoundedBoxGeometry(1, 1, 1, 2, .15);
const brim = new T.SphereGeometry(1, 20, 12);
const gogglesGeo = new T.TorusGeometry(1, .16, 8, 24);
const wicker = texture(192, 112, (c, w, h) => {
  const r = grainRng(5907);
  c.fillStyle = "#ba8250"; c.fillRect(0, 0, w, h);
  for (let j = -1; j < 17; j++) for (let i = -1; i < 17; i++) {
    const x = i * 12 + (j % 2) * 6, y = j * 7;
    c.fillStyle = j % 3 === 0 ? "#684425" : "#805232";
    c.fillRect(x, y, 11.6, 6.7);
    c.fillStyle = r() > .5 ? "#e5ba79" : "#d4a266";
    c.beginPath(); c.roundRect(x, y + .5, 11.4, 5.2, 1.8); c.fill();
    c.strokeStyle = "#93613795";
    c.beginPath(); c.moveTo(x + 1, y + 3.03); c.lineTo(x + 10.1, y + 3.33); c.stroke();
  }
});
function streamingFabric(length) {
  const s = new T.PlaneGeometry(1, 1, 16, 5).rotateX(-pi / 2);
  const a = s.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const t = a.getZ(i) + .5, x = a.getX(i);
    a.setXYZ(i, x * (.117 - t * .052) - t * t * .105,
      (Math.sin(t * pi * 2.45 + x * 2.) * .040 - .05 * t) * t + x * t * .085,
      t * length);
  }
  s.computeVertexNormals();
  return s;
}
const scarfFabric = [streamingFabric(.63), streamingFabric(.51)];
const charcoal = standard("#25171a", { roughness: .48 });
// The light grazes the muzzle fibres and the woven-looking tail, not just their color.
const coatRelief=reliefMap(furCanvas), paddleRelief=reliefMap(tailCanvas);
const nap={map:furCanvas,bumpMap:coatRelief,bumpScale:.018,roughness:.83};
const cocoa=standard("#713822",nap);
const fur=standard("#cb7331",nap);
fur.name="Courier raised fur fibres";
const muzzle=standard("#f3b76d",{...nap,bumpScale:.013,roughness:.88});
const ear=standard("#c98567");
const tailMaterial=standard("#945937",{map:tailCanvas,bumpMap:paddleRelief,bumpScale:.021,roughness:.79});
const white = standard("#fff6e6", { roughness: .42 });
const eyes = standard("#653216", { roughness: .29 });
const tooth = standard("#fff8df", { roughness: .43 });
const glint = new T.MeshBasicMaterial({ color: "#fffcee" });
const gold = standard("#f9b350", { metalness: .35, roughness: .38 });
const cream = standard("#f4e3bf");
const mouthMaterial = standard("#451723");
const tongue = standard("#e57c7b");
const leather = standard("#7c492c");
const canvasBag = standard("#be873f", { map: wicker });
const paper = standard("#ddad68");
const lightPaper = standard("#f6c67a");
const twine = standard("#f6d2aa", { map: ropeMap });
const whisker = standard("#e7ad70");
const gogglesGlass = new T.MeshPhysicalMaterial({ color: "#477db1", roughness: .19, metalness: .31, clearcoat: .94, emissive: "#274365", emissiveIntensity: .28 });
const caps = new Map();

function materialFor(color) {
  if (!caps.has(color)) caps.set(color, {
    cloth: standard(color, { roughness: .77, side: T.DoubleSide }),
    seam: standard(new T.Color(color).multiplyScalar(.56)),
  });
  return caps.get(color);
}
function tube(p, points, radius, mat, segments = 10) {
  const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  return mesh(p, new T.TubeGeometry(curve, segments, radius, 4), mat, 0, 0, 0);
}
function strap(p, a, b, width, material = leather) {
  const begin = new T.Vector3(...a), end = new T.Vector3(...b);
  const center = begin.clone().lerp(end, .5);
  const o = mesh(p, rounded, material, center.x, center.y, center.z, width, begin.distanceTo(end), .045);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(begin).normalize());
  return o;
}
function parcel(p, x, y, z, width, mat, ribbon) {
  const box = group(p, x, y, z);
  mesh(box, rounded, mat, 0, 0, 0, width, width * .81, .39);
  mesh(box, rounded, ribbon, 0, 0, 0, .045, width * .84, .405);
  mesh(box, rounded, ribbon, 0, 0, 0, width * 1.015, .048, .408);
  ball(box, ribbon, 0, width * .43, .04, .065, .04, .045);
  return box;
}

export function beaver(cap, { fan = false } = {}) {
  const col = materialFor(cap);
  const g = group(), body = group(g);
  const torso = ball(body, fur, 0, .51, .01, .345, .43, .33);
  torso.castShadow = true;
  ball(body, cream, 0, .61, -.13, .318, .311, .245);
  ball(body, muzzle, 0, .40, -.23, .257, .22, .13);
  ball(body, leather, 0, .43, .012, .35, .074, .338);
  mesh(body, rounded, gold, .087, .435, -.345, .115, .1, .045);
  mesh(body, rounded, leather, .087, .438, -.373, .060, .05, .025);

  const head = group(body, 0, 1.00, -.06);
  const skull = ball(head, fur, 0, 0, 0, .365, .327, .319);
  skull.castShadow = true;
  const ears = [], eyesOpen = [];
  for (const s of [-1, 1]) {
    const outer = group(head, s * .32, .157, .025);
    outer.rotation.z = s * .27;
    ball(outer, cocoa, 0, 0, 0, .119, .108, .072);
    ball(outer, ear, 0, -.006, -.049, .075, .067, .038);
    ears.push(outer);
    const eye = group(head, s * .139, .069, -.261);
    eye.rotation.y = -s * .18;
    ball(eye, white, 0, 0, 0, .107, .125, .071);
    ball(eye, eyes, -s * .006, -.003, -.057, .065, .084, .036);
    ball(eye, charcoal, -s * .003, -.006, -.077, .040, .056, .025);
    ball(eye, glint, -.023, .030, -.091, .022, .023, .011);
    ball(eye, glint, .023, -.022, -.096, .008, .008, .005);
    eyesOpen.push(eye);
    const brow = ball(head, cocoa, s * .143, .208, -.289, .105, .030, .029);
    brow.rotation.z = s * .16;
  }

  // Distinct beaver silhouette: paired incisors, broad muzzle and a crosshatched paddle tail.
  ball(head, mouthMaterial, 0, -.159, -.299, .163, .145, .078);
  ball(head, tongue, .009, -.237, -.365, .089, .052, .017);
  for (const s of [-1, 1]) {
    ball(head, muzzle, s * .113, -.102, -.287, .157, .117, .122);
    const t = mesh(head, rounded, tooth, s * .046, -.173, -.392, .079, .098, .036);
    t.rotation.z = s * .09;
    if (!fan) for (let k = 0; k < 3; k++) {
      const h = -.078 - k * .031;
      tube(head, [[s * .194, h, -.369], [s * .286, h + .022 - k * .011, -.389], [s * (.43 - k * .018), h + .025 - k * .028, -.343]], .005, whisker, 6);
    }
  }
  ball(head, charcoal, 0, -.038, -.401, .125, .077, .071);
  ball(head, glint, -.044, -.015, -.459, .027, .011, .005);

  const hat = group(head, 0, .241, .027);
  const dome = ball(hat, col.cloth, 0, .038, .008, .355, .153, .31);
  dome.castShadow = true;
  ball(hat, col.seam, 0, -.014, .01, .350, .046, .312);
  const visor = mesh(hat, brim, col.cloth, 0, -.02, -.224, .335, .031, .202);
  visor.rotation.x = -.105;
  const band = ball(hat, leather, 0, .067, .024, .361, .062, .303);
  if (!fan) {
    for (const s of [-1, 1]) {
      const cup = group(hat, s * .152, .131, -.199);
      cup.rotation.set(-.34, -s * .34, s * .11);
      ball(cup, leather, 0, 0, 0, .145, .105, .045);
      mesh(cup, gogglesGeo, gold, 0, 0, -.047, .119, .086, .142);
      ball(cup, gogglesGlass, 0, 0, -.046, .113, .078, .033);
      const streak = ball(cup, white, -.026, .035, -.073, .051, .009, .004);
      streak.rotation.z = -.37;
    }
    mesh(hat, rounded, leather, 0, .131, -.224, .084, .046, .038);
  } else band.visible = false;

  ball(body, col.seam, 0, .788, -.035, .359, .093, .289);
  ball(body, col.cloth, 0, .826, -.071, .351, .086, .307);
  ball(body, col.cloth, -.28, .824, .004, .096, .097, .082);
  const scarves = [];
  for (let k = 0; k < 2; k++) {
    const p = group(body, -.295 - k * .033, .82 - k * .07, .052);
    const end = mesh(p, scarfFabric[k], col.cloth, -.026 - k * .02, .014, .014);
    end.rotation.y = -.37 - k * .18;
    scarves.push(p);
  }

  const tail = group(body, 0, .206, .275);
  ball(tail, tailMaterial, 0, 0, .30, .208, .055, .378);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = group(body, s * .162, .30, -.01);
    ball(leg, fur, 0, -.14, .035, .126, .168, .143);
    ball(leg, cocoa, 0, -.235, -.060, .116, .073, .158);
    for (let k = 0; k < 3; k++) ball(leg, cocoa, (k - 1) * .056, -.239, -.163 - (k === 1 ? .014 : 0), .037, .046, .052);
    legs.push(leg);
    const arm = group(body, s * .305, .688, -.055);
    arm.rotation.z = s * .33;
    ball(arm, cream, 0, -.05, 0, .113, .133, .118);
    ball(arm, fur, 0, -.172, -.026, .103, .142, .114);
    ball(arm, cocoa, 0, -.263, -.053, .106, .09, .101);
    arms.push(arm);
  }

  const pack = group(body, 0, .67, .273);
  if (!fan) {
    const basket = mesh(pack, rounded, canvasBag, 0, -.02, .108, .587, .462, .33);
    basket.castShadow = true;
    mesh(pack, rounded, leather, 0, .195, .118, .61, .060, .365);
    mesh(pack, rounded, leather, 0, -.224, .118, .54, .045, .317);
    for (const s of [-1, 1]) {
      mesh(pack, rounded, twine, 0, s * .805 * .143, .28, .54, .033, .024);
      strap(body, [s * .195, .765, -.246], [s * .192, .456, -.298], .058);
      mesh(body, rounded, gold, s * .195, .510, -.337, .077, .072, .029);
      mesh(body, rounded, leather, s * .195, .512, -.354, .041, .042, .016);
    }
    const p = parcel(pack, -.104, .268, .16, .37, paper, col.cloth);
    p.rotation.z = .16;
    const q = parcel(pack, .166, .222, .205, .25, lightPaper, twine);
    q.rotation.z = -.13;
    mesh(pack, rounded, cream, .014, -.001, .289, .111, .078, .023);
    mesh(pack, rounded, col.seam, .012, -.012, .304, .061, .016, .009);
  }
  const stack = group(body, 0, .382, .43);
  const logs = [];
  if (!fan) for (let k = 0; k < 12; k++) {
    const row = Math.floor(k / 3), col = k % 3;
    const o = timber(stack, 0, row * .094, (col - 1) * .109 + .141, .43 + (k % 3) * .02, .37);
    o.visible = false;
    logs.push(o);
  }
  return { group: g, body, head, legs, arms, logs, stack, tail, ears, eyesOpen, scarves, pack };
}
