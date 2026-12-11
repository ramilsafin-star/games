// Procedural Web Audio sound engine for Skate Rush (zero external MP3 dependencies)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rollGain = null;
    this.rollFilter = null;
    this.driftGain = null;
    this.ready = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._initContinuousLoops();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ready = true;
  }

  _initContinuousLoops() {
    const ctx = this.ctx;
    // White noise buffer for rolling wheels & asphalt drift scrape
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const rollFilter = ctx.createBiquadFilter();
    rollFilter.type = 'bandpass';
    rollFilter.frequency.value = 180;
    rollFilter.Q.value = 1.6;

    const rollGain = ctx.createGain();
    rollGain.gain.value = 0;

    src.connect(rollFilter);
    rollFilter.connect(rollGain);
    rollGain.connect(ctx.destination);
    src.start();

    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'highpass';
    driftFilter.frequency.value = 1800;

    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;

    src.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(ctx.destination);

    this.rollFilter = rollFilter;
    this.rollGain = rollGain;
    this.driftGain = driftGain;
  }

  setMuted(flag) {
    this.muted = flag;
    if (this.rollGain && this.ctx) {
      this.rollGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.driftGain && this.ctx) {
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  updateContinuous(speed, isAirborne, isDrifting, isOffroad) {
    if (!this.ready || this.muted || !this.ctx || !this.rollGain) return;
    const now = this.ctx.currentTime;
    const targetRoll = isAirborne ? 0 : Math.min(0.085, (speed / 55) * 0.075);
    const freq = isOffroad ? 95 + speed * 2.1 : 170 + speed * 5.2;
    this.rollGain.gain.setTargetAtTime(targetRoll, now, 0.05);
    this.rollFilter.frequency.setTargetAtTime(freq, now, 0.06);

    const targetDrift = (!isAirborne && isDrifting && speed > 14) ? 0.065 : 0;
    this.driftGain.gain.setTargetAtTime(targetDrift, now, 0.04);
  }

  _tone(freqStart, freqEnd, duration, type = 'triangle', gainVal = 0.14) {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCoin(combo = 1) {
    const base = 760 + Math.min(8, combo) * 65;
    this._tone(base, base * 1.45, 0.14, 'sine', 0.11);
  }

  playJump() {
    this._tone(190, 460, 0.16, 'triangle', 0.14);
  }

  playRampLaunch() {
    this._tone(240, 720, 0.28, 'sawtooth', 0.10);
  }

  playTrick() {
    this._tone(520, 1040, 0.18, 'triangle', 0.12);
    setTimeout(() => this._tone(780, 1320, 0.16, 'sine', 0.10), 70);
  }

  playNearMiss() {
    this._tone(420, 220, 0.16, 'sawtooth', 0.08);
    // Friendly brief California double-horn honk!
    this._tone(440, 440, 0.11, 'square', 0.04);
    this._tone(554, 554, 0.11, 'square', 0.04);
  }

  playTurbo() {
    this._tone(180, 620, 0.32, 'sawtooth', 0.11);
  }

  playCrash() {
    this._tone(155, 48, 0.30, 'sawtooth', 0.22);
  }

  playFinish() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone(n, n * 1.02, 0.22, 'triangle', 0.13), i * 90);
    });
  }
}
