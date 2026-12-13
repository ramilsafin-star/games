import * as T from "../vendor/three/three.module.min.js?v=b03c5ace";

const colors = ["#6eae36", "#9ec34a", "#407727", "#c5ca5f", "#815837", "#b68755"].map((c) => new T.Color(c));
const capacity = 104;

function bladeGeometry() {
  const geo = new T.BufferGeometry();
  // A folded blade with a broad foot, a raised spine and a bent tip.
  geo.setAttribute("position", new T.Float32BufferAttribute([
    -.035, 0, 0, .035, 0, 0, 0, .025, .02,
    -.032, .10, .025, .029, .104, .03, 0, .106, .052,
    .008, .22, .095,
  ], 3));
  geo.setIndex([0,2,5,0,5,3,2,1,4,2,4,5,3,5,6,5,4,6]);
  geo.computeVertexNormals();
  // Pivot around the blade's center so fragments tumble instead of orbiting.
  geo.translate(0, -.09, -.019);
  return geo;
}

export class TurfImpact {
  constructor(scene) {
    this.mesh = new T.InstancedMesh(bladeGeometry(), new T.MeshStandardMaterial({
      color: 0xffffff, roughness: .88, side: T.DoubleSide,
    }), capacity);
    this.mesh.name = "turf kicked up by the ball";
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.setColorAt(0, colors[0]);
    scene.add(this.mesh);
    this.pool = Array.from({ length: capacity }, () => ({
      p: new T.Vector3(), v: new T.Vector3(), life: 0, phase: 0, rate: 0, size: 0, soil: false, shade: colors[0],
    }));
    this.next = 0;
    this.pose = new T.Object3D();
  }

  kick(x, vx, strength, density = 1) {
    const dir = -Math.sign(vx || 1);
    const count = Math.max(5, Math.round(19 * strength * density));
    for (let i = 0; i < count; i++) {
      const bit = this.pool[this.next];
      this.next = (this.next + 1) % capacity;
      const r = Math.random(), drift = Math.random() - .5;
      bit.soil = i % 4 === 3;
      bit.shade = colors[bit.soil ? 4 + (i % 3 === 0 ? 1 : 0) : i % 4];
      bit.p.set(x + drift * .55, .12 + r * .05, .13 + (Math.random() - .5) * .46);
      bit.v.set((dir * (.9 + r * 2.45) + drift * 2.8) * strength,
        (1.75 + Math.random() * 2.45) * strength, (Math.random() - .48) * 2.1);
      bit.life = .53 + r * .32;
      bit.phase = r * 6.28;
      bit.rate = 7 + r * 9;
      bit.size = .73 + r * .85;
    }
  }

  frame(dt, quiet) {
    const mesh = this.mesh;
    const d = this.pose;
    let n = 0;
    for (const bit of this.pool) {
      if (bit.life <= 0) continue;
      bit.life = quiet ? 0 : bit.life - dt;
      if (bit.life <= 0) continue;
      bit.v.y -= 10.2 * dt;
      bit.p.addScaledVector(bit.v, dt);
      if (bit.p.y < .10 && bit.v.y < 0) {
        bit.p.y = .10;
        bit.v.multiplyScalar(.32);
        bit.v.y = Math.abs(bit.v.y);
        bit.life = Math.min(bit.life, .135);
      }
      bit.phase += dt * bit.rate;
      const s = bit.size * Math.min(1, bit.life * 8);
      d.position.copy(bit.p);
      d.rotation.set(bit.phase, bit.phase * .47, -bit.phase * .68);
      d.scale.set(s * (bit.soil ? 1.65 : 1), s * (bit.soil ? .48 : 1), s);
      d.updateMatrix();
      mesh.setMatrixAt(n, d.matrix);
      mesh.setColorAt(n++, bit.shade);
    }
    mesh.count = n;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
