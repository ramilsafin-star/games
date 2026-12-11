// Procedural Web Audio API sound engine for «Снежный ком» (zero external audio files).

export function createAudio() {
  let ctx = null;
  let muted = false;
  let rollNode = null;
  let rollGain = null;
  let rollFilter = null;
  let avalancheGain = null;
  let avalancheFilter = null;
  let noiseBuf = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // Pre-generate 2s white noise buffer for snow swoosh, shatters, and avalanche roar
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      startAmbientBeds();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function startAmbientBeds() {
    if (!ctx || !noiseBuf) return;

    // Snow rolling whoosh bed
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    rollFilter = ctx.createBiquadFilter();
    rollFilter.type = 'bandpass';
    rollFilter.frequency.value = 420;
    rollFilter.Q.value = 1.1;
    rollGain = ctx.createGain();
    rollGain.gain.value = 0;
    src.connect(rollFilter).connect(rollGain).connect(ctx.destination);
    src.start();
    rollNode = src;

    // Low avalanche rumble bed
    const avSrc = ctx.createBufferSource();
    avSrc.buffer = noiseBuf;
    avSrc.loop = true;
    avalancheFilter = ctx.createBiquadFilter();
    avalancheFilter.type = 'lowpass';
    avalancheFilter.frequency.value = 130;
    avalancheGain = ctx.createGain();
    avalancheGain.gain.value = 0;
    avSrc.connect(avalancheFilter).connect(avalancheGain).connect(ctx.destination);
    avSrc.start();
  }

  function updateLoopBeds(active, speed, radius, avalancheDanger, airborne) {
    if (!ctx || !rollGain || !avalancheGain) return;
    const now = ctx.currentTime;
    if (!active || muted) {
      rollGain.gain.setTargetAtTime(0, now, 0.08);
      avalancheGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const targetRoll = airborne ? 0.015 : Math.min(0.11, (speed / 45) * 0.085);
    const freq = airborne ? 820 : Math.max(240, 560 - radius * 58 + speed * 4.5);
    rollGain.gain.setTargetAtTime(targetRoll, now, 0.07);
    rollFilter.frequency.setTargetAtTime(freq, now, 0.08);

    const avVol = avalancheDanger > 0.08 ? avalancheDanger * 0.16 : 0;
    avalancheGain.gain.setTargetAtTime(avVol, now, 0.12);
    avalancheFilter.frequency.setTargetAtTime(95 + avalancheDanger * 145, now, 0.12);
  }

  function playTone(freq, endFreq, duration, type = 'sine', volume = 0.14, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, freq, q, volume) {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, now);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(f).connect(g).connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(val) {
      muted = Boolean(val);
      if (muted && ctx && rollGain && avalancheGain) {
        rollGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        avalancheGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      }
    },
    isMuted() {
      return muted;
    },
    updateLoopBeds,
    pickup() {
      const jitter = 0.92 + Math.random() * 0.16;
      playTone(540 * jitter, 820 * jitter, 0.09, 'triangle', 0.09);
      playNoiseBurst(0.055, 1600 * jitter, 2.2, 0.05);
    },
    gatePositive(isMul) {
      const base = isMul ? 523.25 : 440;
      playTone(base, base * 1.02, 0.16, 'triangle', 0.14, 0);
      playTone(base * 1.25, base * 1.27, 0.18, 'triangle', 0.13, 0.055);
      playTone(base * 1.5, base * 1.55, 0.28, 'sine', 0.15, 0.11);
      if (isMul) {
        playTone(base * 2.0, base * 2.04, 0.34, 'sine', 0.12, 0.16);
      }
    },
    gateNegative() {
      playTone(260, 140, 0.22, 'sawtooth', 0.11, 0);
      playTone(190, 95, 0.26, 'triangle', 0.12, 0.06);
    },
    dash() {
      playNoiseBurst(0.32, 950, 0.8, 0.16);
      playTone(320, 760, 0.24, 'sawtooth', 0.08, 0);
    },
    jump() {
      playTone(260, 620, 0.2, 'sine', 0.13, 0);
      playNoiseBurst(0.14, 1200, 1.4, 0.07);
    },
    land() {
      playTone(135, 52, 0.18, 'sine', 0.16, 0);
      playNoiseBurst(0.16, 480, 1.0, 0.12);
    },
    fortressSmash() {
      playTone(120, 42, 0.32, 'triangle', 0.22, 0);
      playNoiseBurst(0.35, 2200, 0.7, 0.22);
      playTone(1180, 1720, 0.18, 'sine', 0.1, 0.03);
      playTone(1480, 2100, 0.22, 'sine', 0.08, 0.07);
    },
    boulderHit() {
      playTone(145, 58, 0.22, 'sawtooth', 0.14, 0);
      playNoiseBurst(0.18, 620, 1.2, 0.15);
    },
    bossTelegraph() {
      playTone(180, 310, 0.35, 'sawtooth', 0.09, 0);
      playTone(110, 88, 0.4, 'triangle', 0.12, 0.05);
    },
    boost() {
      playNoiseBurst(0.26, 1300, 0.9, 0.14);
      playTone(390, 920, 0.22, 'triangle', 0.14, 0);
      playTone(580, 1180, 0.22, 'sine', 0.1, 0.04);
    },
    starPickup() {
      playTone(880, 1320, 0.12, 'sine', 0.11, 0);
      playTone(1320, 1760, 0.18, 'triangle', 0.12, 0.05);
    },
    powerup() {
      playTone(440, 660, 0.14, 'triangle', 0.13, 0);
      playTone(660, 990, 0.18, 'sine', 0.13, 0.07);
      playTone(880, 1320, 0.26, 'sine', 0.12, 0.14);
    },
    shieldBlock() {
      playTone(740, 320, 0.2, 'triangle', 0.15, 0);
      playNoiseBurst(0.18, 2400, 1.4, 0.12);
    },
    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone(n, n * 1.01, 0.32, 'triangle', 0.14, idx * 0.095);
      });
    },
    defeat() {
      playTone(310, 230, 0.28, 'triangle', 0.13, 0);
      playTone(220, 130, 0.42, 'sawtooth', 0.1, 0.16);
    },
    dispose() {
      try {
        if (rollNode) rollNode.stop();
        if (ctx) ctx.close();
      } catch {
        // Ignore teardown errors
      }
      ctx = null;
    },
  };
}
