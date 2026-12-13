import * as THREE from '../vendor/three/three.module.min.js?v=40ce2712';

const MAX_PARTICLES = 260;

export class ParticlePool {
  constructor(scene) {
    this.geo = new THREE.OctahedronGeometry(0.14, 0);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this.items = [];
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.colorTmp = new THREE.Color();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.items.push({
        alive: false,
        life: 0,
        maxLife: 0.4,
        px: 0, py: -999, pz: 0,
        vx: 0, vy: 0, vz: 0,
        gravity: 9.8,
        scale: 1,
        spin: 4,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.set(0.0001, 0.0001, 0.0001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.colorTmp.setHex(0xffaa00));
    }
    scene.add(this.mesh);
  }

  emit({ x, y, z, vx, vy, vz, color = 0xff9500, scale = 1, life = 0.45, gravity = 11 }) {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.alive = true;
    p.life = life;
    p.maxLife = life;
    p.px = x;
    p.py = y;
    p.pz = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.scale = scale;
    this.mesh.setColorAt(this.cursor === 0 ? MAX_PARTICLES - 1 : this.cursor - 1, this.colorTmp.setHex(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  // Iconic orange-gold cover-art rear-wheel drift sparks!
  spawnDriftSparks(x, y, z, steerDir, count = 4) {
    const sparkColors = [0xffe047, 0xff9500, 0xff5400, 0xfff5b8];
    for (let i = 0; i < count; i++) {
      this.emit({
        x: x + (Math.random() - 0.5) * 0.25,
        y: y + 0.08 + Math.random() * 0.08,
        z: z + 0.42 + (Math.random() - 0.5) * 0.2,
        vx: -steerDir * (2.6 + Math.random() * 3.8) + (Math.random() - 0.5) * 1.6,
        vy: 1.5 + Math.random() * 3.2,
        vz: 4.5 + Math.random() * 5.0,
        color: sparkColors[Math.floor(Math.random() * sparkColors.length)],
        scale: 0.65 + Math.random() * 0.65,
        life: 0.26 + Math.random() * 0.22,
        gravity: 13.5,
      });
    }
  }

  // Soft dust/grass/sand clouds when riding off-road outside the asphalt!
  spawnOffroadDust(x, y, z, colorHex = 0xc9a678, count = 3) {
    for (let i = 0; i < count; i++) {
      this.emit({
        x: x + (Math.random() - 0.5) * 0.45,
        y: y + 0.14,
        z: z + 0.38,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 0.9 + Math.random() * 1.8,
        vz: 2.5 + Math.random() * 3.0,
        color: colorHex,
        scale: 1.45 + Math.random() * 0.95,
        life: 0.42 + Math.random() * 0.24,
        gravity: 3.0,
      });
    }
  }

  spawnTurboTrail(x, y, z, count = 3) {
    const colors = [0x00f5d4, 0x38bdf8, 0xff7b00];
    for (let i = 0; i < count; i++) {
      this.emit({
        x: x + (Math.random() - 0.5) * 0.35,
        y: y + 0.15 + Math.random() * 0.2,
        z: z + 0.58,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 0.4 + Math.random() * 1.0,
        vz: 8.0 + Math.random() * 5.0,
        color: colors[Math.floor(Math.random() * colors.length)],
        scale: 0.9 + Math.random() * 0.6,
        life: 0.24 + Math.random() * 0.16,
        gravity: 1.5,
      });
    }
  }

  spawnBurst(x, y, z, color = 0xffd12e, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.5 + Math.random() * 4.5;
      this.emit({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * 4.0,
        vz: Math.sin(ang) * spd,
        color,
        scale: 0.95 + Math.random() * 0.7,
        life: 0.42 + Math.random() * 0.25,
        gravity: 10.5,
      });
    }
  }

  update(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.items[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0.0001, 0.0001, 0.0001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      const t = Math.max(0.05, p.life / p.maxLife);
      this.dummy.position.set(p.px, p.py, p.pz);
      this.dummy.rotation.set(p.life * 8, p.life * 11, 0);
      this.dummy.scale.setScalar(p.scale * t);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
