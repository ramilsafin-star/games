import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';

import { portalYaw } from './courses.js?v=unified-1';

const STEP = 2.0;
const PRE_LEN = 40;
const POST_LEN = 120;

const TRACK_CURVES = {
  cityhill: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 4.4) * 0.56 +
      Math.sin(k * 9.6 + 0.6) * 0.28 +
      Math.cos(k * 2.3 - 0.4) * 0.38
    );
  },
  alpine: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 5.0) * 0.6 +
      Math.sin(k * 10.8 + 0.8) * 0.32 +
      Math.cos(k * 2.6 - 0.5) * 0.42
    );
  },
  canyon: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 5.8 + 0.4) * 0.68 +
      Math.sin(k * 12.6 - 1.1) * 0.35 +
      Math.cos(k * 3.1) * 0.48
    );
  },
  neon: (s) => {
    const k = s / 1000;
    return (
      Math.sin(k * 6.2) * 0.7 +
      Math.sin(k * 13.8 + 0.6) * 0.38 +
      Math.cos(k * 3.5 + 1.4) * 0.46
    );
  },
};

const TRACK_SLOPES = {
  cityhill: (s, base) => base + Math.sin(s * 0.012) * 0.062 + Math.cos(s * 0.024) * 0.028,
  alpine: (s, base) => base + Math.sin(s * 0.011 + 0.4) * 0.055 + Math.cos(s * 0.023) * 0.025,
  canyon: (s, base) => base + Math.sin(s * 0.013 + 0.7) * 0.062 + Math.sin(s * 0.028) * 0.028,
  neon: (s, base) => base + Math.sin(s * 0.014) * 0.058 + Math.cos(s * 0.03) * 0.03,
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

    const curveFn = trackConfig.portal ? s => portalYaw(trackConfig, s) : (TRACK_CURVES[trackConfig.id] || TRACK_CURVES.cityhill);
    const slopeFn = TRACK_SLOPES[trackConfig.variant || trackConfig.id] || TRACK_SLOPES.cityhill;

    this.points = new Array(this.count);
    const pos = new T.Vector3(0, 0, 0);
    const worldUp = new T.Vector3(0, 1, 0);

    const raw = new Array(this.count);
    let prevYaw = 0;
    for (let i = 0; i < this.count; i++) {
      const s = this.minS + i * STEP;
      const startBlend = Math.min(1, Math.max(0, (s - 18) / 55));
      const endBlend = Math.min(1, Math.max(0, (this.length - 40 - s) / 55));
      const blend = startBlend * endBlend;

      const yaw = curveFn(Math.max(0, s)) * blend;
      const dYaw = i === 0 ? 0 : (yaw - prevYaw) / STEP;
      prevYaw = yaw;

      const slope = Math.max(0.05, slopeFn(Math.max(0, s), trackConfig.slopeBase) * (0.5 + 0.5 * blend));
      const pitch = -Math.atan(slope);
      const bank = Math.max(-0.18, Math.min(0.18, -dYaw * 20));

      const cosP = Math.cos(pitch);
      const tangent = new T.Vector3(Math.sin(yaw) * cosP, Math.sin(pitch), -Math.cos(yaw) * cosP).normalize();
      const flatRight = new T.Vector3().crossVectors(tangent, worldUp).normalize();
      const flatUp = new T.Vector3().crossVectors(flatRight, tangent).normalize();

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

    this.tunnels =
      trackConfig.id === 'alpine'
        ? [{ start: 1020, end: 1180 }]
        : trackConfig.id === 'neon'
          ? [
              { start: 640, end: 800 },
              { start: 1680, end: 1850 },
            ]
          : [];

    this.bridges =
      trackConfig.portal ? (trackConfig.portal.bridges || []).map(start => ({ start, end: start + 176 })) :
      trackConfig.id === 'cityhill'
        ? [{ start: 1120, end: 1340 }]
        : trackConfig.id === 'alpine'
          ? [{ start: 480, end: 660 }]
          : trackConfig.id === 'canyon'
            ? [{ start: 1200, end: 1400 }]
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

  frameMatrix(s, outMat = new T.Matrix4()) {
    const fr = this.sample(s);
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
