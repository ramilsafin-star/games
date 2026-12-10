import * as T from '../vendor/three/three.module.min.js?v=38bfc491';

const STEP = 2.0;
const PRE_LEN = 40;
const POST_LEN = 120;

const TRACK_CURVES = {
  alpine: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 5.2) * 0.62 +
      Math.sin(k * 11.4 + 0.8) * 0.34 +
      Math.cos(k * 2.7 - 0.5) * 0.45
    );
  },
  canyon: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 6.1 + 0.4) * 0.72 +
      Math.sin(k * 13.8 - 1.1) * 0.38 +
      Math.cos(k * 3.4) * 0.52
    );
  },
  coast: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 4.6 + 1.2) * 0.58 +
      Math.sin(k * 9.8 + 0.3) * 0.36 +
      Math.sin(k * 2.2) * 0.42
    );
  },
  neon: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 6.8) * 0.74 +
      Math.sin(k * 15.2 + 0.6) * 0.42 +
      Math.cos(k * 3.9 + 1.4) * 0.5
    );
  },
};

const TRACK_SLOPES = {
  alpine: (s, base) => base + Math.sin(s * 0.011) * 0.042 + Math.cos(s * 0.023) * 0.022,
  canyon: (s, base) => base + Math.sin(s * 0.013 + 0.7) * 0.055 + Math.sin(s * 0.029) * 0.024,
  coast: (s, base) => base + Math.sin(s * 0.01 + 1.3) * 0.038 + Math.cos(s * 0.021) * 0.02,
  neon: (s, base) => base + Math.sin(s * 0.015) * 0.052 + Math.cos(s * 0.031) * 0.028,
};

export class TrackSpline {
  constructor(trackConfig) {
    this.config = trackConfig;
    this.length = trackConfig.length;
    this.width = trackConfig.width;
    this.halfWidth = trackConfig.width * 0.5;
    this.step = STEP;
    this.minS = -PRE_LEN;
    this.maxS = this.length + POST_LEN;
    this.count = Math.ceil((this.maxS - this.minS) / STEP) + 1;

    const curveFn = TRACK_CURVES[trackConfig.id] || TRACK_CURVES.alpine;
    const slopeFn = TRACK_SLOPES[trackConfig.id] || TRACK_SLOPES.alpine;

    this.points = new Array(this.count);
    const pos = new T.Vector3(0, 0, 0);
    const worldUp = new T.Vector3(0, 1, 0);

    // Integrate backward? Easier: start at minS and shift so s=0 sits at origin (0,0,0)
    const raw = new Array(this.count);
    let prevYaw = 0;
    for (let i = 0; i < this.count; i++) {
      const s = this.minS + i * STEP;
      // Keep starting chute and finish apron straight for clean camera & start grid
      const startBlend = Math.min(1, Math.max(0, (s - 18) / 55));
      const endBlend = Math.min(1, Math.max(0, (this.length - 35 - s) / 55));
      const blend = startBlend * endBlend;

      const yaw = curveFn(Math.max(0, s)) * blend;
      const dYaw = i === 0 ? 0 : (yaw - prevYaw) / STEP;
      prevYaw = yaw;

      const slope = Math.max(0.04, slopeFn(Math.max(0, s), trackConfig.slopeBase) * (0.45 + 0.55 * blend));
      const pitch = -Math.atan(slope);
      const bank = Math.max(-0.22, Math.min(0.22, -dYaw * 24));

      const cosP = Math.cos(pitch);
      const tangent = new T.Vector3(Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP).normalize();
      const flatRight = new T.Vector3().crossVectors(tangent, worldUp).normalize();
      const flatUp = new T.Vector3().crossVectors(flatRight, tangent).normalize();

      // Bank around tangent axis
      const cb = Math.cos(bank);
      const sb = Math.sin(bank);
      const right = flatRight.clone().multiplyScalar(cb).addScaledVector(flatUp, sb).normalize();
      const up = new T.Vector3().crossVectors(right, tangent).normalize();

      raw[i] = {
        s,
        pos: pos.clone(),
        tangent,
        right,
        up,
        bank,
        slope,
        curvature: dYaw,
        yaw,
        pitch,
      };
      pos.addScaledVector(tangent, STEP);
    }

    const zeroIdx = Math.round(PRE_LEN / STEP);
    const origin = raw[zeroIdx].pos.clone();
    for (let i = 0; i < this.count; i++) {
      raw[i].pos.sub(origin);
      this.points[i] = raw[i];
    }

    // Tunnel & bridge spans per track (deterministic scenic set-pieces)
    this.tunnels =
      trackConfig.id === 'alpine'
        ? [{ start: 960, end: 1120 }]
        : trackConfig.id === 'neon'
          ? [
              { start: 620, end: 780 },
              { start: 1620, end: 1800 },
            ]
          : [];

    this.bridges =
      trackConfig.id === 'alpine'
        ? [{ start: 460, end: 640 }]
        : trackConfig.id === 'canyon'
          ? [{ start: 1180, end: 1380 }]
          : trackConfig.id === 'coast'
            ? [{ start: 820, end: 1020 }]
            : [];
  }

  sample(s, out = null) {
    const clamped = Math.max(this.minS, Math.min(this.maxS - 0.001, s));
    const f = (clamped - this.minS) / STEP;
    const i0 = Math.min(this.count - 2, Math.max(0, Math.floor(f)));
    const t = f - i0;
    const a = this.points[i0];
    const b = this.points[i0 + 1];

    const res = out || {
      pos: new T.Vector3(),
      tangent: new T.Vector3(),
      right: new T.Vector3(),
      up: new T.Vector3(),
      bank: 0,
      slope: 0,
      curvature: 0,
      yaw: 0,
    };

    res.pos.lerpVectors(a.pos, b.pos, t);
    res.tangent.lerpVectors(a.tangent, b.tangent, t).normalize();
    res.right.lerpVectors(a.right, b.right, t).normalize();
    res.up.lerpVectors(a.up, b.up, t).normalize();
    res.bank = a.bank + (b.bank - a.bank) * t;
    res.slope = a.slope + (b.slope - a.slope) * t;
    res.curvature = a.curvature + (b.curvature - a.curvature) * t;
    res.yaw = a.yaw + (b.yaw - a.yaw) * t;
    return res;
  }

  toWorld(s, lateralX = 0, heightY = 0, target = new T.Vector3()) {
    const fr = this.sample(s);
    target.copy(fr.pos).addScaledVector(fr.right, lateralX).addScaledVector(fr.up, heightY);
    return target;
  }

  frameMatrix(s, outMat = new T.Matrix4()) {
    const fr = this.sample(s);
    // Local -Z points along tangent (forward), +X along right, +Y along up
    const back = fr.tangent.clone().negate();
    outMat.makeBasis(fr.right, fr.up, back);
    return outMat;
  }

  isInTunnel(s) {
    return this.tunnels.some((t) => s >= t.start && s <= t.end);
  }

  isOnBridge(s) {
    return this.bridges.some((b) => s >= b.start && s <= b.end);
  }
}
