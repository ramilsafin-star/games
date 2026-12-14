import * as T from "../vendor/three/three.module.min.js?v=2bf19ea2";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=2bf19ea2";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js?v=2bf19ea2";

const materials = new Map(),
  boxes = new Map();
const ball = new T.SphereGeometry(1, 20, 14);
const bead = new T.SphereGeometry(1, 12, 8);
const tube = new T.CylinderGeometry(1, 1, 1, 32);
const pie = Math.PI;
const cream = "#ffebc7",
  teal = "#22aaa3",
  berry = "#f36475",
  cocoa = "#422b40";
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
// Покупатели. Модели те же, что в «Пломбирчике»: порядок pals совпадает с customers в game.js.
const foxCloth = "#285638", brimCloth = "#174631", foxCream = "#ffe6b7";
export const pals = [
  { kind: "bear", fur: "#be7a4e", muzzle: "#f4ca90", shirt: "#6fb9be", ear: "#de9e75", brow: "#945b42", lick: true },
  { kind: "fox", fur: "#da681e", muzzle: foxCream, shirt: foxCloth, ear: "#d38970", brow: "#77371e" },
  { kind: "bunny", fur: "#a69993", muzzle: "#ffeed7", shirt: "#d9a83b", ear: "#cd8f87", brow: "#79675e", hop: true },
  { kind: "cat", fur: "#aab4c9", muzzle: "#fff6ea", shirt: "#ff9fae", ear: "#f6b3c0", brow: "#727c98", nose: "#e9798d", lick: true },
  { kind: "pig", fur: "#f7b0bf", muzzle: "#ffc9d4", shirt: "#7dc3e6", ear: "#e7869d", brow: "#c46a82", hop: true },
  { kind: "panda", fur: "#fbf7ef", muzzle: "#fffaf2", shirt: "#ffcf5c", ear: "#4a3c45", brow: "#4a3c45", limb: "#4a3c45", lick: true },
];
const furLooks = new Map();
function brushFur(color) {
  if (!furLooks.has(color)) {
    const random = randSource(67);
    const strands = Array.from({length: 9600}, (_, i) => {
      const x = random() * 512, y = random() * 256, t = x / 512 * Math.PI * 2;
      return [x, y, 2.2 + random() * 6.7, Math.sin(t * 3 + y / 131) * 0.65,
        0.37 + random() * 0.68, i % 4];
    });
    const trace = (ctx, x, y, len, lean) => {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + lean * 2, y + len * 0.52, x + lean * 4.8, y + len);
      ctx.stroke();
    };
    const draw = (ctx, w, h, relief) => {
      ctx.fillStyle = relief ? "#777777" : color;
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (const [x, y, len, lean, width, tint] of strands) {
        ctx.lineWidth = relief ? width + 0.3 : width;
        ctx.strokeStyle = relief
          ? (tint ? "rgba(220,220,220,.38)" : "rgba(32,32,32,.31)")
          : (tint ? "rgba(255,230,191,.18)" : "rgba(53,26,22,.20)");
        trace(ctx, x, y, len, lean);
        if (x < 6) trace(ctx, x + w, y, len, lean);
        if (x > w - 6) trace(ctx, x - w, y, len, lean);
      }
    };
    const map = texture(512, 256, (ctx, w, h) => draw(ctx, w, h, false));
    const bumpMap = texture(512, 256, (ctx, w, h) => draw(ctx, w, h, true));
    bumpMap.colorSpace = T.NoColorSpace;
    furLooks.set(color, new T.MeshPhysicalMaterial({
      map, bumpMap, bumpScale: 0.038, roughness: 0.87, sheen: 0.39,
      sheenColor: new T.Color(color).lerp(new T.Color("#ffe1bc"), 0.45), sheenRoughness: 0.79,
    }));
  }
  return furLooks.get(color);
}
function foxEye(p, side, shift = 0) {
  const pupil = group(p, side * 0.302, 0.098, 0.474);
  pupil.rotation.y = side * 0.25;
  pupil.rotation.z = side * 0.09;
  orb(pupil, 0, 0, 0, 0.150, 0.179, 0.082, "#863e27");
  orb(pupil, 0, 0, 0.047, 0.124, 0.150, 0.071, "#fff3de");
  orb(pupil, shift, -0.015, 0.109, 0.086, 0.106, 0.040, "#753817");
  glossy(() => orb(pupil, shift + 0.007, -0.016, 0.136, 0.056, 0.080, 0.029, "#241923"));
  orb(pupil, shift - 0.017, 0.022, 0.160, 0.025, 0.029, 0.011, "#fff6e3");
  orb(pupil, shift + 0.035, -0.050, 0.155, 0.011, 0.012, 0.007, "#fff6e3");
}
export function woodlandGuest(p, kind, x, z, size) {
  const root = group(p, x, 0, z);
  root.scale.setScalar(size);
  if (kind === "rabbit") {
    const guest = animal(root, 2);
    root.rotation.y = 0.22;
    return { ...guest, root };
  }
  root.rotation.y = -0.28;
  const body = group(root);
  orb(body, 0, 1.24, -0.19, 0.59, 0.86, 0.48, "#603d2e");
  orb(body, 0, 0.63, 0.08, 0.41, 0.57, 0.36, "#ad743e");
  orb(body, 0, 0.63, 0.22, 0.43, 0.43, 0.28, "#2c6973");
  const random = randSource(59);
  for (let i = 0; i < 107; i++) {
    const theta = (i * 2.4) % (2 * pie), dy = 1 - (i + 0.5) * 2 / 107;
    const spread = Math.sqrt(1 - dy * dy), dx = Math.cos(theta) * spread, dz = Math.sin(theta) * spread;
    if (dz > 0.39 && Math.abs(dx) < 0.78) continue;
    const quill = cone(body, dx * 0.66, 1.25 + dy * 0.77, -0.18 + dz * 0.47, 0.040 + random()*0.02, 0.18 + random()*0.2, ["#67402c","#86563a","#b78757","#4d3025","#c79b6a"][i % 5]);
    quill.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy * 0.75 + 0.15, dz).normalize());
  }
  for (let i = 0; i < 24; i++) {
    const a = i * 0.16 - 0.31, x = Math.cos(a) * 0.59, y = 1.62 + Math.sin(a) * 0.45;
    const tuft = cone(body, x, y, 0.12 + Math.sin(i * 1.6) * 0.10, 0.045 + random() * 0.021, 0.20 + random() * 0.19,
      ["#603828", "#926446", "#b48758", "#5a3727"][i % 4]);
    tuft.rotation.z = -(a < 0 ? 0 : (pie / 2 - a) * 0.8);
    tuft.rotation.x = -0.29 - random() * 0.29;
  }
  bake(body);
  const head = group(root, 0, 1.44, 0.12), mask = group(head);
  orb(mask, 0, 0, 0, 0.48, 0.43, 0.39, "#bd824a");
  orb(mask, 0, -0.09, 0.28, 0.41, 0.27, 0.24, "#f2c487");
  orb(mask, 0, -0.045, 0.54, 0.090, 0.057, 0.054, "#38241f");
  line(mask, [[-0.123,-0.13,0.50],[-0.06,-0.168,0.516],[0,-0.18,0.521],[0.067,-0.16,0.516],[0.113,-0.12,0.50]], 0.014, "#592825");
  const eyes = group(head);
  for (const side of [-1, 1]) {
    const ear = orb(mask, side * 0.41, 0.21, 0.08, 0.13, 0.16, 0.078, "#c98d5b"); ear.rotation.z = side * -0.3;
    orb(mask, side * 0.415, 0.22, 0.131, 0.084, 0.105, 0.034, "#e5aa83");
    orb(mask, side * 0.28, -0.095, 0.416, 0.062, 0.047, 0.023, "#d78e72");
    orb(eyes, side * 0.199, 0.11, 0.365, 0.061, 0.073, 0.034, "#38241f");
    orb(eyes, side * 0.199 - 0.014, 0.134, 0.396, 0.018, 0.021, 0.009, "#fff3dd");
    orb(mask, side * 0.42, -0.54, 0.19, 0.14, 0.25, 0.16, "#c99258").rotation.z = side * 0.46;
  }
  bake(mask); bake(eyes);
  return { root, head, eyes };
}
export function animal(p, index) {
  const { kind, fur, muzzle, shirt, ear, brow, nose = cocoa } = pals[index],
    limb = pals[index].limb || fur,
    root = group(p),
    body = group(root);
  const fox = kind === "fox";
  const velvet = fox || kind === "bunny" ? brushFur(fur) : fur;
  orb(body, 0, 0.94, 0, 0.58, 0.77, 0.48, velvet);
  orb(body, 0, 0.84, 0.05, 0.6, 0.54, 0.48, shirt);
  orb(body, -0.29, 0.21, 0.13, 0.28, 0.21, 0.33, limb);
  orb(body, 0.29, 0.21, 0.13, 0.28, 0.21, 0.33, limb);
  for (const s of [-1, 1]) {
    box(body, s * 0.28, 1.2, 0.35, 0.11, 0.4, 0.08, shirt, 0.03).rotation.z =
      s * 0.24;
    orb(body, s * 0.23, 1.21, 0.416, 0.048, 0.05, 0.035, "#ffe897");
    orb(body, s * 0.56, 1.1, 0.19, 0.2, 0.34, 0.2, limb).rotation.z = s * 0.48;
  }
  if (fox) {
    orb(body, 0, 1.26, 0.25, 0.44, 0.25, 0.25, "#dab67e");
    box(body, 0, 0.96, 0.46, 0.64, 0.62, 0.16, foxCloth, 0.077);
    box(body, 0, 0.85, 0.553, 0.34, 0.24, 0.037, brimCloth, 0.027);
    for (const side of [-1, 1]) {
      box(body, side * 0.21, 1.25, 0.46, 0.105, 0.40, 0.07, foxCloth, 0.027).rotation.z = side * 0.12;
      orb(body, side * 0.224, 1.18, 0.509, 0.036, 0.036, 0.017, "#ddac55");
      orb(body, side * 0.56, 1.22, 0.2, 0.17, 0.145, 0.17, "#e6c497").rotation.z = side * 0.5;
    }
  } else if (kind === "bunny") {
    const scarf = orb(body, 0, 1.277, 0.22, 0.46, 0.133, 0.40, "#dcac3d");
    scarf.rotation.z = -0.09;
    orb(body, -0.27, 1.243, 0.54, 0.112, 0.101, 0.063, "#e4b54a");
    const frill = box(body, -0.31, 1.09, 0.56, 0.14, 0.29, 0.047, "#d4a348", 0.027);
    frill.rotation.z = -0.31;
  }
  bake(body);
  const tail = group(root, 0.4, 0.63, -0.22);
  if (kind === "fox") {
    orb(tail, 0.45, 0.29, 0, 0.32, 0.65, 0.30, "#bf571e").rotation.z = -0.75;
    orb(tail, 0.55, 0.395, 0.05, 0.28, 0.50, 0.26, velvet).rotation.z = -0.71;
    orb(tail, 0.76, 0.625, 0.032, 0.225, 0.31, 0.21, brushFur(muzzle)).rotation.z = -0.57;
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
  orb(mask, 0, 0, 0, 0.76, 0.68, 0.6, velvet);
  for (const s of [-1, 1]) {
    if (fox) {
      // Thick sculpted ears, cream cheek ruffs and a small canvas cap.
      const shape = new T.Shape();
      shape.moveTo(-0.25, -0.11); shape.quadraticCurveTo(-0.32, 0.13, -0.04, 0.74);
      shape.quadraticCurveTo(0.018, 0.88, 0.087, 0.70); shape.quadraticCurveTo(0.31, 0.16, 0.25, -0.05);
      shape.quadraticCurveTo(0, -0.16, -0.25, -0.11);
      const shell = new T.ExtrudeGeometry(shape, { curveSegments: 8, depth: 0.12, bevelEnabled: true, bevelSize: 0.040, bevelThickness: 0.055, bevelSegments: 2 });
      const e = group(mask, s * 0.49, 0.35, -0.08); e.rotation.set(-0.10, s * 0.32, -s * 0.41);
      mesh(e, shell, "#70351f", 0, 0, 0);
      const outside = mesh(e, shell, velvet, 0, 0.018, 0.045); outside.scale.set(0.89, 0.91, 0.78);
      const buff = mesh(e, shell, "#f6d4ad", 0, 0.06, 0.13); buff.scale.set(0.71, 0.75, 0.46);
      const inside = mesh(e, shell, ear, 0, 0.10, 0.176); inside.scale.set(0.52, 0.56, 0.21);
      const cheek = orb(mask, s * 0.367, -0.231, 0.347, 0.390, 0.182, 0.238, brushFur(muzzle));
      cheek.rotation.set(0.06, s * -0.11, s * 0.31);
      for (let i = 0; i < 3; i++)
        orb(mask, s * (0.50 + i * 0.037), -0.25 + i * 0.073, 0.38, 0.211 - i * 0.025, 0.044, 0.094, brushFur(muzzle))
          .rotation.z = s * (0.26 + 0.06 * i);
      orb(mask, s * 0.15, -0.156, 0.585, 0.265, 0.157, 0.178, brushFur(muzzle));
      for (let i = 0; i < 3; i++)
        orb(mask, s * (0.285 + 0.065 * i), -0.151 - (i % 2) * 0.044, 0.727 - i * 0.044, 0.010, 0.010, 0.008, "#99694b");
    } else if (kind === "cat") {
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
    if (!fox) orb(mask, s * 0.42, -0.11, 0.45, 0.125, 0.068, 0.058, "#ef9a8f");
    if (!fox && kind !== "pig")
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
  // У поросёнка рот ниже пятачка и прямо на щеках, без белой мордочки
  const my = kind === "pig" ? -0.05 : 0,
    mz = kind === "pig" ? -0.1 : 0;
  if (!fox) line(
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
        [s * 0.18, fox ? 0.309 : 0.245, 0.528],
        [s * 0.252, fox ? 0.335 : 0.264, 0.53],
        [s * 0.352, fox ? 0.289 : 0.23, 0.5],
      ],
      fox ? 0.034 : 0.024,
      brow,
    );
  if (fox) {
    orb(mask, 0, -0.298, 0.626, 0.237, 0.124, 0.076, "#592b26");
    orb(mask, 0.038, -0.345, 0.683, 0.137, 0.059, 0.023, "#d47764").rotation.z = 0.14;
    orb(mask, -0.009, -0.196, 0.671, 0.22, 0.09, 0.101, muzzle);
    orb(mask, 0, -0.09, 0.744, 0.122, 0.070, 0.069, "#312124");
    orb(mask, -0.030, -0.064, 0.802, 0.039, 0.016, 0.010, "#9a7766");
    const cap = group(mask, -0.075, 0.495, 0.20);
    cap.rotation.set(-0.11, -0.19, 0.13);
    orb(cap, 0, 0.06, -0.06, 0.45, 0.25, 0.37, foxCloth);
    orb(cap, 0.019, -0.068, 0.12, 0.485, 0.067, 0.37, brimCloth);
    orb(cap, 0.02, 0.005, -0.003, 0.45, 0.054, 0.35, "#346742");
    orb(cap, 0.011, 0.298, -0.07, 0.04, 0.026, 0.04, "#4c7f46");
    const logo = orb(cap, -0.01, 0.108, 0.270, 0.11, 0.061, 0.019, "#9ba657"); logo.rotation.z = 0.41;
    line(cap, [[-0.079, 0.077, 0.282], [0.072, 0.132, 0.284]], 0.006, "#638447");
  } else if (kind === "pig") {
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
    if (fox) foxEye(eyes, s, 0.009);
    else {
      orb(eyes, s * 0.276, 0.09, 0.538, 0.086, 0.11, 0.047, cocoa);
      orb(eyes, s * 0.276 - 0.017, 0.122, 0.578, 0.024, 0.029, 0.013, "#fffaf0");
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

// =====================================================
// ТОВАРЫ. У каждого: название, цена в рублях и модель высотой около 0,4.
// Начало координат модели — середина дна, чтобы товар ровно стоял на ленте.
// =====================================================
const coneGeo = new T.ConeGeometry(1, 1, 18);
function cone(p, x, y, z, r, h, c) {
  const m = mesh(p, coneGeo, c, x, y, z);
  m.scale.set(r, h, r);
  return m;
}
// Клетчатая крышка у варенья
const gingham = painted(
  64,
  64,
  (ctx) => {
    ctx.fillStyle = "#fff6ee";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "rgba(226,58,84,.75)";
    for (let i = 0; i < 64; i += 16) {
      ctx.fillRect(i, 0, 8, 64);
      ctx.fillRect(0, i, 64, 8);
    }
  },
  true,
);
const build = {
  apple(g) {
    glossy(() => {
      orb(g, 0, 0.185, 0, 0.194, 0.178, 0.183, "#b72526");
      orb(g, 0.01, 0.223, 0, 0.205, 0.161, 0.192, "#c62d28");
    });
    for (let i = 0; i < 13; i++) {
      const t = i * 2.4;
      orb(g, Math.sin(t) * 0.158, 0.215 + Math.cos(i * 3.3) * 0.073, Math.cos(t) * 0.175, 0.007, 0.007, 0.007, "#e29059");
    }
    line(g, [[0, 0.36, 0], [0.01, 0.43, 0], [0.04, 0.47, 0]], 0.014, "#7a4b2e");
    orb(g, 0.07, 0.44, 0, 0.07, 0.022, 0.04, "#4fb05a").rotation.z = 0.5;
  },
  pear(g) {
    glossy(() => {
      orb(g, 0, 0.16, 0, 0.17, 0.16, 0.17, "#c9dc4f");
      orb(g, 0, 0.32, 0, 0.11, 0.14, 0.11, "#c9dc4f");
    });
    line(g, [[0, 0.44, 0], [0.02, 0.51, 0]], 0.013, "#7a4b2e");
    orb(g, 0.06, 0.5, 0, 0.06, 0.02, 0.035, "#4fb05a").rotation.z = 0.6;
  },
  carrot(g) {
    const body = cone(g, 0, 0.1, 0, 0.1, 0.48, "#ff8a1f");
    body.rotation.z = pie / 2;
    for (const a of [-0.5, 0, 0.5])
      orb(g, -0.28, 0.12 + a * 0.06, a * 0.05, 0.1, 0.03, 0.03, "#45b35a").rotation.z = a;
  },
  milk(g) {
    const shape = [[0.08, 0], [0.132, 0.03], [0.138, 0.28], [0.118, 0.36], [0.063, 0.43], [0.061, 0.51]]
      .map(([r, h]) => new T.Vector2(r, h));
    glossy(() => mesh(g, new T.LatheGeometry(shape, 24), "#f4ead1", 0, 0, 0));
    disk(g, 0, 0.52, 0, 0.073, 0.054, "#447ca5");
    disk(g, 0, 0.194, 0, 0.140, 0.14, "#77a4b9");
    orb(g, 0, 0.19, 0.141, 0.038, 0.048, 0.015, "#f5ead0");
  },
  bread(g) {
    orb(g, 0, 0.13, 0, 0.36, 0.13, 0.15, "#e8a24f");
    for (const x of [-0.16, 0, 0.16]) {
      line(g, [[x - 0.046, 0.231, 0.095], [x, 0.258 - Math.abs(x) * 0.06, 0], [x + 0.064, 0.231 - Math.abs(x) * 0.07, -0.077]], 0.013, "#f0ca83");
    }
  },
  cheese(g) {
    const wedge = new T.CylinderGeometry(0.26, 0.26, 0.17, 24, 1, false, 0, pie / 3);
    mesh(g, wedge, "#ffd23f", 0, 0.085, -0.1);
    for (const [x, y, z, r] of [
      [0.04, 0.09, 0.05, 0.03],
      [0.11, 0.06, 0.02, 0.022],
      [0.07, 0.13, 0.1, 0.02],
    ])
      orb(g, x, y, z + 0.05, r, r, 0.01, "#e5a91f");
  },
  honey(g) {
    const jarShape = [[.104,0],[.137,.025],[.146,.079],[.147,.212],[.132,.275],[.100,.291],[.097,.315]]
      .map(v=>new T.Vector2(...v));
    glossy(() => {
      mesh(g,new T.LatheGeometry(jarShape,30),"#dc8c26",0,0,0);
      disk(g,0,.261,0,.129,.026,"#f1ae43");
    });
    const cloth = mesh(g,new T.CylinderGeometry(.131,.153,.063,20,1), "#e8d0a5",0,.329,0);
    const cp=cloth.geometry.getAttribute("position");
    for(let i=0;i<cp.count;i++){
      const x=cp.getX(i),z=cp.getZ(i),a=Math.atan2(z,x);
      if(cp.getY(i)<0) cp.setXYZ(i,x*(1+.07*Math.cos(a*10)),cp.getY(i)+.0045*Math.sin(a*10),z*(1+.07*Math.cos(a*10)));
    }
    cloth.geometry.computeVertexNormals();
    const neck=mesh(g,new T.TorusGeometry(.146,.008,7,30),"#ab8052",0,.312,0);
    neck.rotation.x=pie/2;
    for(const sign of [-1,1]){
      line(g,[[0,.312,.156],[.038*sign,.342,.166],[.065*sign,.32,.178],[.037*sign,.30,.168],[0,.312,.155]],.0048,"#9f744b");
      line(g,[[0,.31,.158],[.03*sign,.287,.159],[.049*sign,.266,.15]],.0043,"#a67b51");
    }
    orb(g,0,.309,.160,.012,.011,.009,"#ac8055");
    const medallion=orb(g,0,.151,.145,.084,.057,.006,"#f4d18c");
    medallion.rotation.z=.12;
    orb(g,0,.152,.151,.025,.023,.005,"#d08228");
  },
  jam(g) {
    glossy(() => disk(g, 0, 0.14, 0, 0.13, 0.26, "#d62d4f"));
    disk(g, 0, 0.14, 0, 0.135, 0.1, "#fff3e6");
    orb(g, -0.02, 0.14, 0.135, 0.028, 0.028, 0.01, "#d62d4f");
    orb(g, 0.025, 0.145, 0.135, 0.028, 0.028, 0.01, "#d62d4f");
    disk(g, 0, 0.3, 0, 0.15, 0.05, gingham);
  },
  banana(g) {
    glossy(() =>
      line(
        g,
        [
          [-0.22, 0.2, 0],
          [-0.12, 0.08, 0],
          [0.05, 0.06, 0],
          [0.2, 0.14, 0],
          [0.25, 0.22, 0],
        ],
        0.055,
        "#ffd629",
      ),
    );
    orb(g, -0.22, 0.21, 0, 0.03, 0.03, 0.03, "#6b4a2b");
    orb(g, 0.255, 0.235, 0, 0.025, 0.025, 0.025, "#6b4a2b");
  },
  fish(g) {
    glossy(() => {
      orb(g, 0, 0.12, 0, 0.27, 0.12, 0.08, "#6fb4e8");
      const tail = cone(g, -0.31, 0.12, 0, 0.1, 0.14, "#4f95d6");
      tail.rotation.z = -pie / 2;
      tail.scale.z = 0.03;
    });
    orb(g, 0.02, 0.07, 0.01, 0.2, 0.05, 0.07, "#e9f4ff");
    orb(g, 0.17, 0.15, 0.07, 0.025, 0.025, 0.012, "#2b2240");
  },
  cabbage(g) {
    orb(g, 0, 0.2, 0, 0.2, 0.19, 0.2, "#b8e67a");
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * pie * 2;
      orb(g, Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1, 0.16, 0.15, 0.06, "#8ccf55").rotation.y = -a;
    }
  },
  mushroom(g) {
    disk(g, 0, 0.12, 0, 0.07, 0.24, "#fff4e0");
    glossy(() => orb(g, 0, 0.27, 0, 0.2, 0.13, 0.2, "#ef3b3b"));
    for (const [x, z] of [
      [0, 0.12],
      [0.11, 0.06],
      [-0.1, 0.07],
      [0.05, -0.05],
      [-0.06, -0.08],
    ])
      orb(g, x, 0.34 - Math.hypot(x, z) * 0.45, z + 0.04, 0.03, 0.02, 0.03, "#ffffff");
  },
  eggs(g) {
    box(g, 0, 0.05, 0, 0.36, 0.1, 0.22, "#c9b79c", 0.03);
    for (const x of [-0.11, 0, 0.11])
      for (const z of [-0.05, 0.05]) orb(g, x, 0.13, z, 0.05, 0.065, 0.05, "#fff8ef");
  },
  juice(g) {
    glossy(() => {
      disk(g, 0, 0.16, 0, 0.09, 0.32, "#ff8c1a");
      disk(g, 0, 0.36, 0, 0.045, 0.08, "#ff8c1a");
      disk(g, 0, 0.41, 0, 0.05, 0.04, "#3fbf6a");
    });
    disk(g, 0, 0.16, 0, 0.093, 0.12, "#fff4d6");
    orb(g, 0, 0.16, 0.09, 0.035, 0.035, 0.01, "#ff8c1a");
  },
};
export const goods = {
  carrot: { name: "Морковка", price: 1 },
  apple: { name: "Яблоко", price: 2 },
  pear: { name: "Груша", price: 2 },
  banana: { name: "Банан", price: 2 },
  cabbage: { name: "Капуста", price: 2 },
  mushroom: { name: "Грибок", price: 2 },
  bread: { name: "Батон", price: 3 },
  eggs: { name: "Яйца", price: 3 },
  juice: { name: "Сок", price: 3 },
  milk: { name: "Молоко", price: 4 },
  cheese: { name: "Сыр", price: 4 },
  fish: { name: "Рыбка", price: 4 },
  honey: { name: "Мёд", price: 5 },
  jam: { name: "Варенье", price: 5 },
};
export function product(p, id, bakeIt = true) {
  const g = group(p);
  build[id](g);
  return bakeIt ? bake(g) : g;
}

// =====================================================
// МАГАЗИН. Прилавок вдоль оси x, покупатель за ним (z < 0), камера у кассира.
// =====================================================
export const spots = {
  belt: { from: -3.35, to: -1.05, z: 1.1, y: 1.12 },
  scanner: new T.Vector3(-0.45, 1.12, 1.1),
  tray: [
    [0.2, 0.9],
    [0.7, 0.9],
    [1.2, 0.9],
    [0.45, 1.38],
    [0.95, 1.38],
  ],
  bag: new T.Vector3(1.95, 1.06, 1.05),
  terminal: new T.Vector3(0.95, 1.06, 0.48),
  dish: new T.Vector3(2.65, 1.06, 0.5),
  register: new T.Vector3(3.15, 1.06, 0.95),
  customer: new T.Vector3(0.45, 0, -0.6),
};
function texture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Лента транспортёра: полоски, park двигает текстуру
export const beltTexture = texture(128, 32, (ctx) => {
  ctx.fillStyle = "#3a4650";
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = "#4b5a66";
  for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 6, 32);
});
beltTexture.wrapS = T.RepeatWrapping;
beltTexture.repeat.set(6, 1);
const leafGreens = ["#375b24", "#62963b", "#294820", "#87a93c", "#b0be49", "#527f34"];
function leaf(p, x, y, z, s, c, a = 0) {
  const shape = new T.Shape();
  shape.moveTo(-0.2, 0);
  shape.bezierCurveTo(-0.09, 0.13, 0.08, 0.105, 0.2, 0);
  shape.bezierCurveTo(0.08, -0.105, -0.09, -0.08, -0.2, 0);
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  g.rotation.set(0.27 * Math.sin(x + y), 0.36 * Math.sin(z + y), a);
  const blade = mesh(g, new T.ExtrudeGeometry(shape, { curveSegments: 4, depth: 0.012, bevelEnabled: false }), c, 0, 0, 0);
  blade.rotation.x = 0.08;
  line(g, [[-0.18, 0, 0.014], [-0.06, 0.018, 0.015], [0.15, 0, 0.014]], 0.0045, "#a2a756");
  return g;
}
function randSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function woodTexture(seed, tone, gap, planks) {
  const random = randSource(seed);
  return texture(1024, 192, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i < tone.length; i++) base.addColorStop(i / (tone.length - 1), tone[i]);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const y = random() * h, start = random() * 1200 - 120, len = 75 + random() * 520, k = random() * 4 - 2;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,215,145,.23)' : 'rgba(60,22,10,.17)';
      ctx.lineWidth = 0.28 + random() * 1.4;
      ctx.beginPath(); ctx.moveTo(start, y);
      ctx.bezierCurveTo(start + len * 0.27, y + k + 1.8, start + len * 0.66, y - k + 1.8, start + len, y + k);
      ctx.stroke();
    }
    for (const [x, y, scale] of [[225, 58, 1], [739, 154, 0.65], [925, 77, 0.9]]) {
      for (let i = 12; i >= 1; i--) {
        ctx.strokeStyle = i % 3 ? 'rgba(91,37,19,.25)' : 'rgba(255,190,108,.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, y, i * 6 * scale, i * 1.22 * scale, 0.02, 0, pie * 2);
        ctx.stroke();
      }
    }
    if (planks) for (let y = gap; y < h; y += gap) {
      ctx.fillStyle = 'rgba(53,20,7,.6)';
      ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgba(255,211,137,.35)';
      ctx.fillRect(0, y + 2, w, 1);
    }
  });
}
const plankMap = woodTexture(27, ["#674023", "#9f5d33", "#885132", "#b27747", "#834928"], 47, true);
const oakMap = woodTexture(12, ["#b9804c", "#d4a266", "#aa6e41", "#c48d55"], 64, true);
const barkMap = woodTexture(83, ["#5e341f", "#936041", "#5b2b18", "#9c6542"], 30, false);
const plank = new T.MeshStandardMaterial({ map: plankMap, roughness: 0.82 });
const oak = new T.MeshStandardMaterial({ map: oakMap, roughness: 0.64 });
const bark = new T.MeshStandardMaterial({ map: barkMap, roughness: 0.88 });
const weave = new T.MeshStandardMaterial({
  map: texture(256, 96, (ctx, w, h) => {
    ctx.fillStyle = "#795021"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) {
      for (let x = -24; x < w; x += 24) {
        const shift = (y / 12 % 2) * 12;
        const g = ctx.createLinearGradient(0, y, 0, y + 11);
        g.addColorStop(0, "#85521f"); g.addColorStop(0.41, "#d6a559"); g.addColorStop(0.65, "#b98446"); g.addColorStop(1, "#8a5527");
        ctx.fillStyle = g; ctx.fillRect(x + shift, y, 23, 11);
        ctx.strokeStyle = "rgba(251,218,156,.22)";
        ctx.beginPath(); ctx.moveTo(x + shift + 2, y + 4); ctx.lineTo(x + shift + 20, y + 4); ctx.stroke();
      }
    }
  }),
  roughness: 0.91,
});
weave.map.wrapS = T.RepeatWrapping;
weave.map.repeat.x = 2;
function basket(p, x, y, z, scale, ids) {
  const g = group(p, x, y, z);
  g.scale.setScalar(scale);
  const hull = [[0.10, 0], [0.34, 0.02], [0.40, 0.10], [0.48, 0.25], [0.49, 0.31], [0.46, 0.31], [0.34, 0.06]]
    .map(([r, h]) => new T.Vector2(r, h));
  mesh(g, new T.LatheGeometry(hull, 24), weave, 0, 0, 0).scale.z = 0.76;
  disk(g, 0, 0.215, 0, 0.41, 0.05, "#4e321b").scale.z = 0.30;
  const rim = mesh(g, new T.TorusGeometry(0.48, 0.033, 6, 32), "#aa713b", 0, 0.305, 0);
  rim.rotation.x = pie / 2;
  rim.scale.y = 0.77;
  ids.forEach((id, i) => {
    const item = product(g, id, false);
    const a = i * 2.4;
    item.position.set(Math.sin(a) * (i ? 0.28 : 0), 0.20 + (i ? 0 : 0.07), Math.cos(a) * (i ? 0.20 : 0));
    item.rotation.y = a;
    item.rotation.z = Math.sin(i * 3) * 0.18;
    item.scale.setScalar(id === "bread" ? 0.76 : 0.86);
  });
  return g;
}
// Decorative produce boxes are baked with the shop, never placed on the input belt.
function berryPunnet(parent, x,y,z, red) {
  const g=group(parent,x,y,z), cardboard=red?"#277b68":"#597891";
  box(g,0,.05,0,.62,.09,.38,cardboard,.043);
  for(const sign of [-1,1]){
    box(g,sign*.285,.114,0,.043,.15,.37,cardboard,.017).rotation.z=sign*-.09;
    box(g,0,.12,sign*.18,.58,.128,.041,cardboard,.018).rotation.x=sign*.12;
    for(let i=0;i<4;i++) box(g,(i-1.5)*.126,.134,sign*.201,.045,.026,.008,red?"#215f54":"#3f5b73",.009);
  }
  for(let i=0;i<12;i++){
    const col=i%4,row=Math.floor(i/4);
    const px=(col-1.5)*.131+(row%2)*.012, pz=(row-1)*.112, py=.157+.049*Math.sin(i*2.7)**2;
    if(red){
      orb(g,px,py+.058,pz,.072,.077,.068,i%2?"#cf3335":"#a7232c");
      for(let j=0;j<5;j++) orb(g,px+(j-2)*.018,py+.037+(j%2)*.028,pz+.056,.005,.006,.003,"#f7cf91");
      for(let j=0;j<3;j++){
        const a=j*2.094+i;
        const leaf=orb(g,px+Math.cos(a)*.024,py+.123,pz+Math.sin(a)*.022,.031,.009,.017,"#538433");
        leaf.rotation.y=-a;
      }
    } else{
      orb(g,px,py+.034,pz,.064,.061,.061,i%3?"#536987":"#3d4c77");
      orb(g,px+.012,py+.089,pz+.006,.019,.005,.017,"#2b385b");
    }
  }
  g.rotation.y=red?.19:-.16;
  return g;
}
const forestMap = texture(1024, 768, (ctx, w, h) => {
  const random = randSource(82139);
  const ray = ctx.createRadialGradient(w * 0.38, h * 0.23, 6, w * 0.53, h * 0.39, h * 0.76);
  ray.addColorStop(0, "#fff3ba"); ray.addColorStop(0.28, "#d9e7a1"); ray.addColorStop(0.55, "#79a47e"); ray.addColorStop(1, "#234d37");
  ctx.fillStyle = ray; ctx.fillRect(0, 0, w, h);
  for (let layer = 0; layer < 4; layer++) {
    const bark = ["#b1b580", "#899069", "#777354", "#695844"][layer];
    const trees = 13 - layer * 2;
    ctx.globalAlpha = 0.38 + layer * 0.18;
    for (let i = 0; i < trees; i++) {
      const x = (i + random()) * w / trees, dx = (random() - 0.5) * 160, offset = 8 + random() * (10 + 13 * layer);
      if (layer >= 2 && x > w * 0.33 && x < w * 0.59) continue;
      ctx.strokeStyle = bark; ctx.lineWidth = offset; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x, h * (0.73 + layer * 0.085)); ctx.bezierCurveTo(x + dx * 0.18, h * 0.61, x + dx * 0.71, h * 0.32, x + dx, -50); ctx.stroke();
      ctx.strokeStyle = ["#d0c493", "#adb27d", "#aa9a63", "#a38d63"][layer]; ctx.lineWidth = offset * 0.23;
      ctx.beginPath(); ctx.moveTo(x - offset * 0.28, h * (0.73 + layer * 0.085)); ctx.quadraticCurveTo(x + dx * 0.38, h * 0.39, x + dx - offset * 0.21, -25); ctx.stroke();
      ctx.strokeStyle = bark; ctx.lineWidth = offset * 0.34;
      ctx.beginPath(); ctx.moveTo(x + dx * 0.37, h * 0.48); ctx.quadraticCurveTo(x + dx * 0.52 - 27, h * 0.31, x + dx * 0.12 - 75, h * 0.2); ctx.stroke();
    }
    const colors = [["#d6db86", "#d5e59e", "#8db57a"], ["#96b65b", "#b7ca79", "#689261"], ["#638c45", "#97a848", "#477c51"], ["#486d38", "#779149", "#365b37"]][layer];
    for (let i = 0; i < 810; i++) {
      const x = random() * w;
      const y = i % 4 ? random() ** (1.5 + layer * 0.35) * h * (0.57 - 0.085 * layer) : h * (0.59 + random() * 0.47);
      if (layer > 1 && x > w * 0.32 && x < w * 0.65 && y > h * 0.1 && y < h * 0.78) continue;
      const s = 2 + random() * (10 + layer * 1.9);
      ctx.fillStyle = colors[i % 3]; ctx.globalAlpha = 0.2 + random() * 0.44;
      ctx.beginPath(); ctx.ellipse(x, y, s * 1.45, s, (random() - 0.5) * 2, 0, pie * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const glimmer = ctx.createRadialGradient(w * 0.39, h * 0.23, 5, w * 0.39, h * 0.23, h * 0.45);
  glimmer.addColorStop(0, "rgba(255,249,180,.52)"); glimmer.addColorStop(1, "rgba(255,247,170,0)");
  ctx.fillStyle = glimmer;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 105; i++) {
    const x = random() * w, y = random() * h, r = 1 + random() ** 3 * 12;
    const bokeh = ctx.createRadialGradient(x, y, r * 0.13, x, y, r);
    bokeh.addColorStop(0, "rgba(255,243,167,.62)"); bokeh.addColorStop(1, "rgba(255,240,153,0)");
    ctx.fillStyle = bokeh; ctx.fillRect(x-r, y-r, r*2, r*2);
  }
});
function vine(p, make, count, seed, s = 1) {
  const random = randSource(seed);
  line(p, Array.from({ length: 14 }, (_, i) => make(i / 13)), 0.025 * s, "#405022");
  for (let i = 0; i < count; i++) {
    const [x, y, z] = make(i / Math.max(1, count - 1));
    const dx = (random() - 0.5) * 0.48 * s, dy = (i % 2 ? -1 : 1) * (0.12 + random() * 0.16) * s;
    leaf(p, x + dx, y + dy, z + 0.04, s * (0.78 + random() * 0.92), leafGreens[i % 6], random() * 5);
    if (i % 9 === 4) {
      const bud = group(p, x + dx * 1.2, y + dy * 1.1, z + 0.20);
      for (let j = 0; j < 5; j++) {
        const a = j * pie * 0.4;
        orb(bud, Math.cos(a) * 0.070, Math.sin(a) * 0.07, 0, 0.071, 0.053, 0.024, "#fff6cf").rotation.z = a;
      }
      orb(bud, 0, 0, 0.018, 0.05, 0.045, 0.026, "#f7bd4c");
    }
  }
}
function lamp(p, x, y, z, size, powered = false) {
  const g = group(p, x, y, z);
  g.name = "Woodland lantern mount";
  g.scale.setScalar(size);
  const iron = "#4d3323", trim = "#a77039";
  line(g, [[0, 0.53, 0], [0.03, 0.88, 0], [0.28, 1.07, 0.03]], 0.028, iron);
  const hook = new T.Mesh(new T.TorusGeometry(.065, .018, 6, 12), mat(trim));
  hook.position.y = .48;
  g.add(hook);

  // The support is fixed, but the glass lantern hangs from its own pivot.
  const swing = group(g, 0, .48, 0);
  swing.name = "Hanging amber lantern";
  const body = group(swing, 0, -.48, 0);
  disk(body, 0, -.373, 0, .255, .09, iron);
  disk(body, 0, -.423, 0, .155, .066, trim);
  orb(body, 0, -.465, 0, .068, .069, .067, iron);
  cone(body, 0, .285, 0, .316, .195, iron);
  disk(body, 0, .204, 0, .27, .046, trim);

  const pane = painted(96, 128, (ctx) => {
    const shade = ctx.createLinearGradient(0, 0, 96, 128);
    shade.addColorStop(0, "#c77a34");
    shade.addColorStop(.24, "#ffd687");
    shade.addColorStop(.50, "#fff3c0");
    shade.addColorStop(.77, "#ffc65e");
    shade.addColorStop(1, "#b46729");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 96, 128);
    ctx.strokeStyle = "rgba(255,244,198,.56)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, 7); ctx.quadraticCurveTo(10, 52, 23, 116); ctx.stroke();
    ctx.strokeStyle = "rgba(163,88,24,.24)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(71, 5); ctx.quadraticCurveTo(86, 56, 71, 119); ctx.stroke();
  }, true);
  pane.emissive = new T.Color("#ffb85b");
  pane.emissiveMap = pane.map;
  pane.emissiveIntensity = .85;
  pane.roughness = .29;
  const glass = new T.CylinderGeometry(.235, .179, .51, 6, 1, true);
  const tex = glass.attributes.uv;
  for (let i = 0; i < tex.count; i++) tex.setX(i, (Math.round(tex.getX(i) * 6) % 2));
  mesh(body, glass, pane, 0, -.061, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * pie / 3, sn = Math.sin(a), cs = Math.cos(a);
    line(body, [[sn * .181, -.32, cs * .181], [sn * .235, .193, cs * .235]], .021, iron);
    orb(body, sn * .240, .192, cs * .240, .025, .026, .024, trim);
  }
  bake(body);
  const aura = painted(128, 128, (ctx) => {
    const r = ctx.createRadialGradient(64, 64, 5, 64, 64, 63);
    r.addColorStop(0, "rgba(255,193,78,.32)");
    r.addColorStop(.42, "rgba(255,167,48,.10)");
    r.addColorStop(1, "rgba(255,162,20,0)");
    ctx.fillStyle = r; ctx.fillRect(0, 0, 128, 128);
  });
  const halo = new T.Sprite(new T.SpriteMaterial({
    map: aura.map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .43,
  }));
  aura.dispose();
  halo.scale.set(1.7, 1.7, 1);
  halo.position.set(0, -.08, .10);
  body.add(halo);
  const light = powered ? new T.PointLight("#ffb759", 3.0, 3.5, 1.8) : null;
  if (light) {
    light.position.set(0, -.19, .37);
    body.add(light);
  }
  return { swing, pane, halo, light };
}
export function shop(p) {
  const g = group(p);
  const floorMap = plankMap.clone();
  floorMap.wrapS = floorMap.wrapT = T.RepeatWrapping;
  floorMap.repeat.set(3.2, 4.5);
  const floor = mesh(g, new T.PlaneGeometry(26, 16), new T.MeshStandardMaterial({ map: floorMap, roughness: 0.88 }), 0, 0, 2.5);
  floor.rotation.x = -pie / 2;
  // A deep, sunlit view framed by solid timber rather than an indoor wall decal.
  mesh(g, new T.PlaneGeometry(17, 9.5), new T.MeshBasicMaterial({ map: forestMap }), 0, 4.10, -5.9);
  box(g, 0, 0.38, -3.72, 7.8, 0.72, 0.22, plank, 0.09);
  box(g, 0, 0.78, -3.69, 7.75, 0.14, 0.43, oak, 0.04);
  const beam = (r, lift) => Array.from({ length: 19 }, (_, i) => {
    const a = Math.PI * i / 18;
    return [Math.cos(a) * r, lift + Math.sin(a) * r * 0.85, -3.1];
  });
  line(g, beam(3.22, 1.95), 0.28, bark);
  line(g, beam(3.38, 2.04), 0.09, oak);
  for (const side of [-1, 1]) {
    const x = side * 3.28;
    box(g, x, 1.22, -3.10, 0.46, 2.55, 0.49, bark, 0.15);
    box(g, x, 0.35, -3.10, 0.62, 0.55, 0.63, plank, 0.08);
    box(g, x + side * 0.15, 2.06, -2.86, 0.15, 0.73, 0.20, oak, 0.04);
    vine(g, (t) => [x - side * (0.12 + 0.09 * Math.sin(t * 15)), 1.2 + t * 3.12, -2.82 + Math.sin(t * 8) * 0.03], 23, 15 + side, 1.02);
  }
  vine(g, (t) => {
    const a = 0.13 + (pie - 0.26) * t;
    return [Math.cos(a) * 3.40, 2.11 + Math.sin(a) * 2.88, -2.75];
  }, 39, 4, 1.35);
  // Shelves, actual baskets and a cloth awning frame the live transaction.
  for (const side of [-1, 1]) {
    const x = side * 5.05, z = -3.04;
    box(g, x, 2.10, z - 0.20, 3.1, 4.2, 0.33, plank, 0.05);
    for (const dx of [-1.46, 1.46]) box(g, x + dx, 2.12, z + 0.05, 0.18, 4.24, 0.52, bark, 0.038);
    for (const [row, y] of [0.56, 1.54, 2.57, 3.47].entries()) {
      box(g, x, y, z + 0.14, 3.05, 0.14, 0.87, oak, 0.045);
      box(g, x, y - 0.11, z + 0.47, 3.02, 0.08, 0.11, bark, 0.02);
      const arrays = side === 1
        ? [["carrot","cabbage","carrot"],["bread","bread","bread"],["jam","honey","jam"],["cheese","bread","cheese"]]
        : [["cabbage","carrot","cabbage"],["apple","apple","pear"],["pear","banana","pear"],["jam","milk","jam"]];
      const b = basket(g, x - 0.75, y + 0.075, z + 0.17, 1.07, arrays[row]); b.rotation.y = 0.14 * side;
      if (row === 2 || row === 3) for (let i = 0; i < 4; i++) {
        const item = product(g, arrays[row][i % 3], false);
        item.position.set(x + 0.04 + i * 0.32, y + 0.07, z + 0.16 + (i % 2) * 0.06);
        item.rotation.y = -0.23 * side;
        item.scale.setScalar(1.12);
      } else {
        const b2 = basket(g, x + 0.56, y + 0.075, z + 0.17, 1, [...arrays[row]].reverse());
        b2.rotation.y = -0.13 * side;
      }
    }
    if (side === -1) for (let i = 0; i < 9; i++) {
      const strip = box(g, x - 1.4 + i * 0.349, 3.66, z + 0.45, 0.351, 0.055, 0.87, i % 2 ? "#f5d495" : "#b24532", 0.021);
      strip.rotation.x = 0.36;
      box(g, strip.position.x, 3.47, z + 0.855, 0.35, 0.31, 0.045, i % 2 ? "#f5d495" : "#b24532", 0.05);
    }
  }
  basket(g, -4.54, 0.08, 0.68, 1.77, ["carrot", "carrot", "cabbage", "carrot", "cabbage"]);
  basket(g, 4.77, 0.04, 0.37, 1.67, ["apple", "pear", "apple", "pear", "apple"]);
  // Small side stands keep the berries at eye level without touching the belt.
  for(const [x,z,red] of [[-4.07,1.58,true],[4.30,1.50,false]]){
    box(g,x,.315,z,.61,.63,.50,plank,.040);
    box(g,x,.647,z,.69,.083,.58,oak,.037);
    berryPunnet(g,x,.687,z,red).scale.setScalar(1.08);
  }
  vine(g, (t) => [-4.54 + 0.35 * Math.sin(t * 5), 0.18 + t * 0.94, 1.13 + t * 0.06], 10, 91, 1.2);
  vine(g, (t) => [4.57 + 0.38 * Math.sin(t * 5), 0.18 + t * 0.86, 0.82 + t * 0.04], 9, 44, 1.16);
  // Small jar stands and tied bouquet frame the checkout without masking the belt.
  for(const [s,id] of [[-1,"honey"],[1,"jam"]]){
    const x=s*2.83, z=-2.63;
    box(g,x,.395,z,.56,.11,.48,oak,.049);
    const jar=product(g,id,false);jar.position.set(x,.45,z);jar.scale.setScalar(.81);
    disk(g,x+.35*s,.43,z+.10,.16,.12,"#977b46");
    for(let i=0;i<4;i++){
      const end=[x+(.30+i*.03)*s,.82+(i%2)*.08,z+.13+i*.032];
      line(g,[[x+.35*s,.46,z+.10],end],.009,"#466c32");
      for(let j=0;j<5;j++){
        const a=j*pie*.4;
        orb(g,end[0]+Math.cos(a)*.040,end[1]+Math.sin(a)*.042,end[2],.040,.033,.020,
          i%2?"#fbeac2":"#eea1a1").rotation.z=a;
      }
      orb(g,...end,.031,.029,.024,"#f6b543");
    }
  }
  // A small carved brand plate leaves the forest arch and actors readable.
  const sign = group(g, 0.00, 4.27, -2.78);
  box(sign, 0, 0, 0, 2.38, 0.43, 0.12, "#315831", 0.07);
  mesh(sign, new T.PlaneGeometry(2.26, 0.37), painted(640, 105, (ctx) => {
    ctx.fillStyle = "#f3de9d"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = '800 59px "Avenir Next", system-ui'; ctx.fillText("ЛАВКА ЛИСТИК", 322, 55, 615);
  }), 0, 0, 0.065);
  bake(g);
  return [
    lamp(g, 2.19, 3.83, -2.15, 1, true),
    lamp(g, -3.86, 4.28, -2.39, .73),
  ];
}
// Прилавок кассы: лента, сканер, лоток для покупок
export function counter(p) {
  const g = group(p);
  box(g, 0.1, 0.51, 1.1, 7.6, 1.02, 1.30, plank, 0.09);
  box(g, 0.1, 1.04, 1.1, 7.7, 0.082, 1.41, oak, 0.043);
  box(g, 0.1, 0.938, 1.77, 7.66, 0.13, 0.075, bark, 0.016);
  box(g, 0.1, 0.15, 1.78, 7.57, 0.12, 0.085, bark, 0.023);
  for (const x of [-3.57, -1.11, 1.24, 3.76]) {
    box(g, x, 0.52, 1.78, 0.12, 0.76, 0.07, bark, 0.018);
    for (const y of [0.23, 0.79]) orb(g, x, y, 1.819, 0.025, 0.025, 0.012, "#c89953");
  }
  for (const x of [-2.4, 0.07, 2.45]) {
    const plaque = group(g, x, 0.55, 1.777);
    box(plaque, 0, 0, 0, 0.51, 0.31, 0.065, "#4e6432", 0.063);
    leaf(plaque, 0, 0, 0.038, 0.86, "#b8aa57", 0.42);
  }
  // Корпус транспортёра и ролики
  box(g, -2.2, 1.09, 1.1, 2.6, 0.06, 0.86, "#7b776e", 0.02);
  for (const x of [-3.45, -0.95]) {
    const roller = disk(g, x, 1.11, 1.1, 0.05, 0.78, "#9aa7b1");
    roller.rotation.x = pie / 2;
  }
  // Сканер: стекло в столешнице и стойка со стеклом за ним
  box(g, -0.45, 1.075, 1.1, 0.72, 0.03, 0.62, "#26343c", 0.02);
  glossy(() => {
    box(g, -0.45, 1.16, 0.65, 0.59, 0.20, 0.24, "#3b3e40", 0.045);
    const grip = box(g, -0.45, 1.28, 0.63, 0.225, 0.33, 0.26, "#35353a", 0.075);
    grip.rotation.x = -0.36;
    box(g, -0.45, 1.49, 0.66, 0.64, 0.24, 0.30, "#565458", 0.065);
  });
  box(g, -0.45, 1.475, 0.816, 0.48, 0.119, 0.024, "#221b23", 0.033);
  // Лоток для пробитых покупок
  box(g, 0.7, 1.08, 1.12, 1.55, 0.026, 1.05, "#c5a065", 0.019);
  for (const z of [0.61, 1.63]) box(g, 0.7, 1.099, z, 1.54, 0.036, 0.04, "#935e36", 0.009);
  bake(g);
  // Бегущая лента — отдельно, её текстура движется
  const belt = mesh(p, new T.PlaneGeometry(2.4, 0.74), new T.MeshStandardMaterial({ map: beltTexture, roughness: 0.7 }), -2.2, 1.125, 1.1);
  belt.rotation.x = -pie / 2;
  // Красный луч сканера
  const laser = new T.MeshBasicMaterial({ color: "#ff2b4a", transparent: true, opacity: 0.85 });
  const beams = group(p, -0.45, 1.095, 1.1);
  for (const r of [0.5, -0.5]) {
    const b = mesh(beams, new T.PlaneGeometry(0.62, 0.025), laser, 0, 0, 0);
    b.rotation.set(-pie / 2, 0, r);
  }
  const face = mesh(p, new T.PlaneGeometry(0.44, 0.025), laser, -0.45, 1.475, 0.829);
  return { belt, laser, beams, face };
}
// Касса: экран с суммой, принтер чеков и ящик с монетами
export function register(p) {
  const g = group(p, spots.register.x, spots.register.y, spots.register.z);
  glossy(() => {
    box(g, 0, 0.18, 0, 0.95, 0.36, 0.8, "#2f8a5f", 0.08);
    box(g, 0, 0.66, -0.2, 0.12, 0.62, 0.12, "#2f8a5f", 0.04);
    // Большой экран с суммой, повёрнут к кассиру
    box(g, 0, 1.12, -0.14, 1.2, 0.74, 0.12, "#246f4c", 0.08);
    // Принтер справа сверху
    box(g, 0.3, 0.42, 0.12, 0.34, 0.14, 0.4, "#f4efe6", 0.05);
  });
  box(g, 0.3, 0.495, 0.12, 0.26, 0.012, 0.03, "#2a2a2a", 0.004);
  // Кнопки
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) box(g, -0.3 + i * 0.13, 0.37, 0.05 + j * 0.11, 0.1, 0.03, 0.08, ["#fff3e2", "#ffd84d", "#ff8f6a"][(i + j) % 3], 0.02);
  bake(g);
  // Экран: на нём рисует park.js
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 512;
  screenCanvas.height = 300;
  const screenTex = new T.CanvasTexture(screenCanvas);
  screenTex.colorSpace = T.SRGBColorSpace;
  const screen = mesh(g, new T.PlaneGeometry(1.08, 0.63), new T.MeshBasicMaterial({ map: screenTex }), 0, 1.12, -0.075);
  // Ящик для денег выезжает к кассиру
  const drawer = group(g, -0.05, 0.02, 0.2);
  box(drawer, 0, 0, 0, 0.82, 0.14, 0.6, "#246f4c", 0.03);
  box(drawer, 0, 0.06, 0, 0.74, 0.04, 0.52, "#1d1d22", 0.01);
  for (let i = 0; i < 4; i++) {
    const coins = group(drawer, -0.27 + i * 0.18, 0.08, 0.02);
    for (let c = 0; c < 4; c++) coin(coins).position.y = c * 0.025;
  }
  bake(drawer);
  return { group: g, screenCanvas, screenTex, drawer };
}
const coinLook = new T.MeshPhysicalMaterial({ color: "#f5c33b", roughness: 0.25, metalness: 0.75, clearcoat: 0.6 });
export function coin(p) {
  const c = disk(p, 0, 0, 0, 0.07, 0.022, coinLook);
  return c;
}
// Купюра с номиналом
const noteMaterials = new Map();
export function banknote(p, value) {
  if (!noteMaterials.has(value)) {
    const color = { 5: "#7fc8ff", 10: "#7fdc8f", 20: "#ffb36b" }[value];
    noteMaterials.set(value, new T.MeshStandardMaterial({
      roughness: 0.6,
      map: texture(256, 132, (ctx) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 256, 132);
        ctx.strokeStyle = "rgba(255,255,255,.7)";
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 10, 236, 112);
        ctx.fillStyle = "#24453a";
        ctx.font = '900 76px "Avenir Next", system-ui';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(value + " ₽", 128, 70);
      }),
    }));
  }
  return mesh(p, new T.BoxGeometry(0.5, 0.012, 0.26), noteMaterials.get(value), 0, 0, 0);
}
// Терминал для карты: экран рисует park.js
export function terminal(p) {
  const g = group(p, spots.terminal.x, spots.terminal.y, spots.terminal.z);
  g.rotation.y = 0.15;
  g.scale.setScalar(1.35);
  const body = group(g);
  glossy(() => box(body, 0, 0.16, 0, 0.32, 0.12, 0.5, "#37414a", 0.05));
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) box(body, -0.08 + i * 0.08, 0.225, 0.08 + j * 0.06, 0.055, 0.015, 0.04, "#d8dee3", 0.01);
  body.rotation.x = -0.35;
  bake(body);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const screen = mesh(body, new T.PlaneGeometry(0.26, 0.16), new T.MeshBasicMaterial({ map: tex }), 0, 0.225, -0.11);
  screen.rotation.x = -pie / 2;
  return { group: g, canvas, tex };
}
// Карта покупателя
let cardMaterial;
export function card(p) {
  cardMaterial ??= new T.MeshPhysicalMaterial({
    roughness: 0.3,
    clearcoat: 1,
    map: texture(256, 166, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 256, 166);
      grad.addColorStop(0, "#3fbf7f");
      grad.addColorStop(1, "#2a7fd4");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 166);
      ctx.fillStyle = "#ffd84d";
      ctx.fillRect(26, 60, 46, 36);
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.font = '800 26px "Avenir Next", system-ui';
      ctx.fillText("ЛЕСБАНК", 26, 40);
      ctx.beginPath();
      ctx.ellipse(205, 120, 30, 14, -0.7, 0, pie * 2);
      ctx.fillStyle = "#9be06a";
      ctx.fill();
    }),
  });
  return mesh(p, new T.BoxGeometry(0.34, 0.012, 0.22), cardMaterial, 0, 0, 0);
}
const bagFiber = texture(192,192,(c)=>{
  c.fillStyle="#b9b9b9";c.fillRect(0,0,192,192);
  let seed=3847;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<3200;i++){
    const x=rand()*192,y=rand()*192;
    c.strokeStyle=i%3?"#eeeeee36":"#66666648";c.lineWidth=.3+rand()*.84;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+1.6*rand(),y+2.8+2.8*rand());c.stroke();
  }
  for(const [x,y,a,l] of [[37,12,-.46,65],[156,42,.35,69],[46,123,.4,70],[136,124,-.43,54]]){
    c.save();c.translate(x,y);c.rotate(a);
    const g=c.createLinearGradient(-5,0,5,0);
    g.addColorStop(0,"#b9b9b900");g.addColorStop(.42,"#84848473");g.addColorStop(.54,"#e3e3e391");g.addColorStop(1,"#b9b9b900");
    c.fillStyle=g;c.fillRect(-5,0,10,l);c.restore();
  }
});
bagFiber.colorSpace=T.NoColorSpace;
const kraft = ["#d9b178","#bd9160","#bc8b52"].map(color=>new T.MeshStandardMaterial({color,bumpMap:bagFiber,bumpScale:.013,roughness:.92}));
const handleCord = ["#b58b51","#d7b77d"];
function twistedHandle(shell, side) {
  const anchors=[[-.18,.49,side*.227],[-.145,.72,side*.239],[0,.795,side*.248],[.145,.72,side*.239],[.18,.49,side*.227]];
  const path=new T.CatmullRomCurve3(anchors.map(p=>new T.Vector3(...p)));
  const frames=path.computeFrenetFrames(56,false);
  handleCord.forEach((color,band)=>{
    const points=Array.from({length:57},(_,i)=>{
      const u=i/56,angle=u*pie*26+band*pie;
      return path.getPointAt(u).addScaledVector(frames.normals[i],Math.cos(angle)*.008).addScaledVector(frames.binormals[i],Math.sin(angle)*.008);
    });
    const twisted=new T.CatmullRomCurve3(points);
    mesh(shell,new T.TubeGeometry(twisted,62,.011,5,false),color,0,0,0);
  });
}
// Бумажный пакет с листиком; покупки складываются внутрь
export function bag(p) {
  const g = group(p, spots.bag.x, spots.bag.y, spots.bag.z);
  const shell = group(g);
  box(shell, 0, 0.04, 0, 0.59, 0.08, 0.44, "#a47340", 0.018);
  for (const s of [-1, 1]) {
    const side = box(shell, s * 0.305, 0.293, 0, 0.030, 0.575, 0.42, kraft[2], 0.011);
    side.rotation.z = s * -0.038;
    const face = box(shell, 0, 0.313, s * 0.206, 0.64, 0.6, 0.027, kraft[s > 0 ? 0 : 1], 0.010);
    face.rotation.x = s * 0.04;
    box(shell, 0, 0.598, s * 0.22, 0.64, 0.029, 0.033, "#c5975c", 0.008);
    twistedHandle(shell,s);
    for (const x of [-0.18, 0.18]) orb(shell, x, 0.49, s * 0.228, 0.026, 0.026, 0.011, "#936438");
  }
  leaf(shell, 0, 0.31, 0.235, 0.83, "#556636", 0.74);
  bake(shell);
  const inside = group(g, 0, 0.3, 0);
  return { group: g, inside };
}
// Чек: полоска бумаги, которая выползает из принтера
export function receipt(p, lines, total) {
  const tex = texture(256, 512, (ctx) => {
    ctx.fillStyle = "#fffdf6";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#2f8a5f";
    ctx.font = '900 30px "Avenir Next", system-ui';
    ctx.textAlign = "center";
    ctx.fillText("ЛАВКА ЛИСТИК", 128, 52);
    ctx.strokeStyle = "#c9c2b4";
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(16, 74);
    ctx.lineTo(240, 74);
    ctx.stroke();
    ctx.font = '700 24px "Avenir Next", system-ui';
    ctx.fillStyle = "#3b3a36";
    lines.slice(0, 6).forEach(([name, price], i) => {
      ctx.textAlign = "left";
      ctx.fillText(name, 18, 112 + i * 40);
      ctx.textAlign = "right";
      ctx.fillText(price + " ₽", 238, 112 + i * 40);
    });
    ctx.beginPath();
    ctx.moveTo(16, 372);
    ctx.lineTo(240, 372);
    ctx.stroke();
    ctx.font = '900 34px "Avenir Next", system-ui';
    ctx.textAlign = "left";
    ctx.fillText("Итого", 18, 418);
    ctx.textAlign = "right";
    ctx.fillText(total + " ₽", 238, 418);
    ctx.textAlign = "center";
    ctx.font = '700 22px "Avenir Next", system-ui';
    ctx.fillStyle = "#2f8a5f";
    ctx.fillText("Спасибо за покупку!", 128, 470);
  });
  tex.repeat.y = 0;
  const geo = new T.PlaneGeometry(0.33, 0.62, 16, 14);
  geo.translate(0, 0.31, 0);
  const pts = geo.attributes.position;
  for (let i = 0; i < pts.count; i++) {
    const y = pts.getY(i), x = pts.getX(i);
    pts.setZ(i, 0.12 * (y / 0.62) ** 2 + 0.011 * Math.sin(x * 13 + y * 11));
    if (y > 0.616 && i % 2) pts.setY(i, y - 0.009);
  }
  geo.computeVertexNormals();
  const paper = mesh(p, geo, new T.MeshStandardMaterial({ map: tex, roughness: 0.8, side: T.DoubleSide }), 0, 0, 0);
  return { paper, tex };
}
// Светящееся кольцо-подсказка под тем, чего нужно коснуться
export function glow(p) {
  const ring = new T.Mesh(
    new T.RingGeometry(0.28, 0.36, 40),
    new T.MeshBasicMaterial({ color: "#ffe14d", transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }),
  );
  ring.rotation.x = -pie / 2;
  ring.renderOrder = 5;
  p.add(ring);
  return ring;
}
