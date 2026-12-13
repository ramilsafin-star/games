import * as T from "../../vendor/three/three.module.min.js";

const H = 10.1;
const W = 4.65;
const rim = "#d1fbef";
const still = new T.MeshStandardMaterial({ color: "#378f99", roughness: 0.26, metalness: 0.08 });
const foam = new T.MeshBasicMaterial({ color: rim, transparent: true, opacity: 0.70, depthWrite: false });
const sprayMat = new T.MeshBasicMaterial({ color: "#e6fff6", transparent: true, opacity: 0.63, depthWrite: false });
let texture, curtainMat;

function paintFlow() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d");
  const base = g.createLinearGradient(0, 0, c.width, 0);
  base.addColorStop(0, "#83d7e5");
  base.addColorStop(.21, "#e1fbff");
  base.addColorStop(.44, "#64b9d1");
  base.addColorStop(.61, "#def9ff");
  base.addColorStop(.82, "#7ad0e0");
  base.addColorStop(1, "#ade7ec");
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < 95; k++) {
    const x = (k * 73.47) % 128;
    const y = (k * 107.27) % 256;
    const h = 16 + (k * 13.9) % 66;
    for (const repeat of [-256, 0]) {
      const row = y + repeat;
      const grad = g.createLinearGradient(0, row, 0, row + h);
      grad.addColorStop(0, "rgba(246,255,255,0)");
      grad.addColorStop(.54, "rgba(246,255,255,.55)");
      grad.addColorStop(1, "rgba(246,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(x, row, 0.8 + (k % 4) * .68, h);
    }
  }
  texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  curtainMat = new T.MeshStandardMaterial({
    map: texture, color: "#e5f9ff", emissive: "#c5f6ff", emissiveMap: texture,
    emissiveIntensity: .34, roughness: .36, side: T.DoubleSide,
  });
}

function cascadeSheet() {
  const g = new T.PlaneGeometry(1, 1, 13, 16);
  const a = g.attributes.position;
  const uv = g.attributes.uv;
  for (let k = 0; k < a.count; k++) {
    const u = uv.getX(k), t = 1 - uv.getY(k);
    const wide = .68 + .48 * t * t;
    a.setXYZ(k, (u - .5) * W * wide + .18 * Math.sin(t * 3.2),
      .19 + H * (1 - t), 2 + 1.65 * t * t + .18 * Math.cos(u * 18) * t);
  }
  g.computeVertexNormals();
  return new T.Mesh(g, curtainMat);
}

// The animated water is scenery only, outside the driveable shoulder.
export function makeCascade() {
  if (!texture) paintFlow();
  const group = new T.Group();
  group.name = "alpine-roadside-cascade";
  const sheet = cascadeSheet();
  sheet.name = "water-sheet";
  const pool = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), still);
  pool.scale.set(6.7, 1, 5.3);
  pool.position.set(.13, .12, 4.8);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(new T.RingGeometry(.92, 1, 40).rotateX(-Math.PI / 2), foam);
    ring.position.set(.18, .14 + i * .006, 3.95 + i * .32);
    group.add(ring);
    rings.push(ring);
  }
  const mist = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), sprayMat, 22);
  mist.frustumCulled = false;
  mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(pool, sheet, mist);
  const d = new T.Object3D();
  return {
    group,
    update(seconds, animate) {
      const t = animate ? seconds : 1.7;
      texture.offset.y = (t * .83) % 1;
      for (let i = 0; i < rings.length; i++) {
        const u = (t * .52 + i / 3) % 1;
        const s = 1.22 + u * 3.1;
        rings[i].scale.set(s, 1, s * .64);
      }
      for (let i = 0; i < mist.count; i++) {
        const u = (t * (.57 + (i % 7) * .05) + i * .23) % 1;
        const side = i % 2 ? 1 : -1;
        const s = (.145 + (i % 4) * .035) * Math.sin(Math.PI * u);
        d.position.set(side * (.55 + (.85 + (i % 5) * .22) * u),
          .22 + Math.sin(Math.PI * u) * (.43 + (i % 6) * .24), 3.45 + .91 * u + (i % 3) * .23);
        d.scale.set(s, s, s);
        d.updateMatrix();
        mist.setMatrixAt(i, d.matrix);
      }
      mist.instanceMatrix.needsUpdate = true;
    },
  };
}
