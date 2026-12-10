export class SoundEngine {
  constructor(muted = false) {
    this.muted = muted;
    this.ctx = null;
    this.rollGain = null;
    this.rollFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this.driftGain = null;
    this.started = false;
  }

  unlock() {
    if (this.muted) return;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (!this.started) this.initContinuous();
    } catch {}
  }

  setMuted(flag) {
    this.muted = !!flag;
    if (this.muted) this.silenceContinuous();
  }

  initContinuous() {
    if (!this.ctx || this.started) return;
    this.started = true;
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const makeLoop = (filterType, freq, q) => {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      return { filter, gain };
    };

    const roll = makeLoop('bandpass', 180, 0.9);
    this.rollFilter = roll.filter;
    this.rollGain = roll.gain;

    const wind = makeLoop('highpass', 900, 0.6);
    this.windFilter = wind.filter;
    this.windGain = wind.gain;

    const drift = makeLoop('bandpass', 1400, 3.2);
    this.driftGain = drift.gain;
  }

  silenceContinuous() {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    this.rollGain?.gain.setTargetAtTime(0.0001, now, 0.05);
    this.windGain?.gain.setTargetAtTime(0.0001, now, 0.05);
    this.driftGain?.gain.setTargetAtTime(0.0001, now, 0.05);
  }

  updateRide(speedRatio, grounded, drifting, nitro) {
    if (this.muted || !this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1.5, speedRatio));

    const rollVol = grounded ? Math.min(0.08, s * 0.055) : 0.0001;
    this.rollGain.gain.setTargetAtTime(rollVol, now, 0.06);
    this.rollFilter.frequency.setTargetAtTime(110 + s * 240, now, 0.06);

    const windVol = Math.min(0.075, Math.max(0.0001, (s - 0.25) * 0.045 + (nitro ? 0.03 : 0)));
    this.windGain.gain.setTargetAtTime(windVol, now, 0.08);
    this.windFilter.frequency.setTargetAtTime(nitro ? 650 : 950 - s * 220, now, 0.08);

    const driftVol = grounded && drifting && s > 0.35 ? 0.045 : 0.0001;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.05);
  }

  tone(freq, dur, type = 'sine', vol = 0.08, endFreq = freq, delay = 0) {
    if (this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }

  playCoin(combo = 0) {
    const base = 740 + Math.min(10, combo) * 45;
    this.tone(base, 0.11, 'sine', 0.075, base * 1.25);
    this.tone(base * 1.5, 0.14, 'triangle', 0.05, base * 1.55, 0.055);
  }

  playJump() {
    this.tone(180, 0.16, 'triangle', 0.09, 520);
  }

  playTrick() {
    this.tone(520, 0.12, 'triangle', 0.08, 880);
    this.tone(880, 0.15, 'sine', 0.06, 1180, 0.06);
  }

  playLand(perfect = false) {
    this.tone(140, 0.12, 'sine', 0.09, 65);
    if (perfect) {
      this.tone(587, 0.14, 'triangle', 0.07, 880, 0.02);
      this.tone(880, 0.2, 'sine', 0.07, 1175, 0.09);
    }
  }

  playBoost() {
    this.tone(240, 0.28, 'sawtooth', 0.055, 760);
    this.tone(480, 0.3, 'triangle', 0.06, 980, 0.04);
  }

  playNearMiss() {
    this.tone(620, 0.14, 'sine', 0.06, 1120);
    this.tone(920, 0.12, 'triangle', 0.05, 1380, 0.05);
  }

  playSmash() {
    this.tone(190, 0.14, 'sawtooth', 0.085, 58);
    this.tone(420, 0.09, 'square', 0.045, 160, 0.01);
  }

  playBump() {
    this.tone(155, 0.13, 'triangle', 0.095, 72);
  }

  playCrash() {
    this.tone(130, 0.34, 'sawtooth', 0.11, 32);
    this.tone(240, 0.22, 'square', 0.07, 50, 0.02);
  }

  playCountdown(go = false) {
    if (go) {
      this.tone(660, 0.18, 'triangle', 0.09, 880);
      this.tone(880, 0.32, 'triangle', 0.09, 1046, 0.06);
    } else {
      this.tone(440, 0.16, 'triangle', 0.08, 440);
    }
  }

  playFinish(win = true) {
    const notes = win ? [523, 659, 784, 1046] : [440, 523, 659];
    notes.forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.08, f, i * 0.095));
  }

  playClick() {
    this.tone(620, 0.065, 'triangle', 0.05, 740);
  }
}
