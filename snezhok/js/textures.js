import * as THREE from '../vendor/three/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, { srgb = true, repeat = [1, 1], maxAniso = 4, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * High-craft procedural PBR textures calibrated for ACESFilmicToneMapping
 * to match the vibrant sunlit alpine realism of covers/snezhok-v2.jpg.
 */
export function createTextureLibrary(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);

  // 1. Crystalline packed snow albedo + fine granular bump map
  const snowC = makeCanvas(512, 512);
  const snowCtx = snowC.getContext('2d');
  const snowBumpC = makeCanvas(512, 512);
  const snowBumpCtx = snowBumpC.getContext('2d');

  snowCtx.fillStyle = '#f8fbff';
  snowCtx.fillRect(0, 0, 512, 512);
  snowBumpCtx.fillStyle = '#808080';
  snowBumpCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 460; i++) {
    const x = hash2(i, 1.3) * 512;
    const y = hash2(i, 7.9) * 512;
    const r = 8 + hash2(i, 3.7) * 32;
    const bright = hash2(i, 9.1) > 0.42;
    const g = snowCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.58)' : 'rgba(170,204,244,0.26)');
    g.addColorStop(1, 'rgba(248,251,255,0)');
    snowCtx.fillStyle = g;
    snowCtx.beginPath();
    snowCtx.arc(x, y, r, 0, Math.PI * 2);
    snowCtx.fill();

    const bg = snowBumpCtx.createRadialGradient(x, y, 0, x, y, r);
    bg.addColorStop(0, bright ? 'rgba(235,235,235,0.45)' : 'rgba(45,45,45,0.42)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    snowBumpCtx.fillStyle = bg;
    snowBumpCtx.beginPath();
    snowBumpCtx.arc(x, y, r, 0, Math.PI * 2);
    snowBumpCtx.fill();
  }

  for (let i = 0; i < 2800; i++) {
    const x = hash2(i * 1.7, 2.1) * 512;
    const y = hash2(i * 2.3, 5.4) * 512;
    const s = 1 + hash2(i, 8.8) * 1.6;
    const sparkle = hash2(i, 4.2) > 0.68;
    snowCtx.fillStyle = sparkle ? 'rgba(255,255,255,0.96)' : 'rgba(160,198,242,0.3)';
    snowCtx.fillRect(x, y, s, s);
    snowBumpCtx.fillStyle = sparkle ? 'rgba(255,255,255,0.85)' : 'rgba(60,60,60,0.55)';
    snowBumpCtx.fillRect(x, y, s, s);
  }

  const snowMap = finalizeTex(snowC, { srgb: true, repeat: [2, 2], maxAniso });
  const snowBump = finalizeTex(snowBumpC, { srgb: false, repeat: [2, 2], maxAniso });

  // 2. Groomed alpine ski-run track with crisp sunlit ridges & cobalt carved ski grooves!
  const trackC = makeCanvas(512, 512);
  const tCtx = trackC.getContext('2d');
  const trackBumpC = makeCanvas(512, 512);
  const tbCtx = trackBumpC.getContext('2d');

  const baseGrad = tCtx.createLinearGradient(0, 0, 512, 0);
  baseGrad.addColorStop(0, '#c6e0fc');
  baseGrad.addColorStop(0.14, '#e8f4ff');
  baseGrad.addColorStop(0.5, '#ffffff');
  baseGrad.addColorStop(0.86, '#e8f4ff');
  baseGrad.addColorStop(1, '#c6e0fc');
  tCtx.fillStyle = baseGrad;
  tCtx.fillRect(0, 0, 512, 512);

  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 512, 512);

  // Deep carved ski & snowball tracks down the groomed snow run
  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * 512;
    const distNorm = Math.abs(x - 256) / 256;
    const w = 2.5 + hash2(i, 4.1) * 6.5;
    const strength = (1 - distNorm * 0.55) * (0.28 + hash2(i, 8.3) * 0.24);
    const isGroove = i % 2 === 0;
    tCtx.fillStyle = isGroove
      ? `rgba(116, 166, 228, ${strength})`
      : `rgba(255, 255, 255, ${Math.min(0.9, strength * 1.8)})`;
    tCtx.fillRect(x, 0, w, 512);

    tbCtx.fillStyle = isGroove ? 'rgba(35,35,35,0.62)' : 'rgba(240,240,240,0.62)';
    tbCtx.fillRect(x, 0, w, 512);
  }
  // Longitudinal carved snow streaks & crystal sparkles
  for (let i = 0; i < 1800; i++) {
    const x = hash2(i, 11.3) * 512;
    const y = hash2(i, 17.7) * 512;
    const w = 1 + hash2(i, 2.9) * 2.2;
    const h = 4 + hash2(i, 6.4) * 14;
    tCtx.fillStyle = hash2(i, 5.5) > 0.62 ? 'rgba(255,255,255,0.92)' : 'rgba(130,178,236,0.28)';
    tCtx.fillRect(x, y, w, h);
    tbCtx.fillStyle = hash2(i, 5.5) > 0.5 ? 'rgba(230,230,230,0.5)' : 'rgba(55,55,55,0.5)';
    tbCtx.fillRect(x, y, w, h);
  }

  const trackMap = finalizeTex(trackC, { srgb: true, repeat: [1, 36], maxAniso });
  const trackBump = finalizeTex(trackBumpC, { srgb: false, repeat: [1, 36], maxAniso });

  // 3. Rich saturated Chunky Knit Wool textures (calibrated for ACES Filmic so crimson & gold stay vivid!)
  function buildKnitTexture(primaryHex, shadowHex, highlightHex, withWhiteStripe) {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = shadowHex;
    ctx.fillRect(0, 0, 512, 512);

    const cols = 30;
    const rows = 24;
    const cw = 512 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      const isStripe = withWhiteStripe && r >= 14 && r <= 16;
      const baseCol = isStripe ? '#eef5fc' : primaryHex;
      const darkCol = isStripe ? '#9eb6d4' : shadowHex;
      const lightCol = isStripe ? '#ffffff' : highlightHex;

      for (let col = 0; col < cols; col++) {
        const cx = col * cw + cw * 0.5;
        const cy = r * rh + rh * 0.5;

        ctx.fillStyle = darkCol;
        ctx.fillRect(col * cw, r * rh, 3.0, rh);

        ctx.strokeStyle = baseCol;
        ctx.lineWidth = cw * 0.38;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.28, cy - rh * 0.34);
        ctx.lineTo(cx - cw * 0.04, cy + rh * 0.33);
        ctx.moveTo(cx + cw * 0.28, cy - rh * 0.34);
        ctx.lineTo(cx + cw * 0.04, cy + rh * 0.33);
        ctx.stroke();

        ctx.strokeStyle = lightCol;
        ctx.lineWidth = cw * 0.12;
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.25, cy - rh * 0.26);
        ctx.lineTo(cx - cw * 0.08, cy + rh * 0.14);
        ctx.moveTo(cx + cw * 0.25, cy - rh * 0.26);
        ctx.lineTo(cx + cw * 0.08, cy + rh * 0.14);
        ctx.stroke();
      }
    }
    return c;
  }

  // Deep saturated crimson beanie & warm golden-amber scarf (resists ACES desaturation!)
  const redKnitC = buildKnitTexture('#b80d1a', '#520208', '#e8303d', true);
  const yellowKnitC = buildKnitTexture('#e69506', '#7d4100', '#ffc938', false);
  const knitBumpC = buildKnitTexture('#c4c4c4', '#181818', '#ffffff', false);

  const redKnitMap = finalizeTex(redKnitC, { srgb: true, repeat: [2, 1], maxAniso });
  const yellowKnitMap = finalizeTex(yellowKnitC, { srgb: true, repeat: [4, 1], maxAniso });
  const knitBump = finalizeTex(knitBumpC, { srgb: false, repeat: [2, 1], maxAniso });
  const scarfBump = finalizeTex(knitBumpC, { srgb: false, repeat: [4, 1], maxAniso });

  // 4. Faceted Glacial Ice Crystal texture + fracture bump
  const iceC = makeCanvas(256, 256);
  const iCtx = iceC.getContext('2d');
  const iceBumpC = makeCanvas(256, 256);
  const ibCtx = iceBumpC.getContext('2d');

  const ig = iCtx.createLinearGradient(0, 0, 256, 256);
  ig.addColorStop(0, '#7ce8ff');
  ig.addColorStop(0.5, '#1cb8ff');
  ig.addColorStop(1, '#0872d4');
  iCtx.fillStyle = ig;
  iCtx.fillRect(0, 0, 256, 256);
  ibCtx.fillStyle = '#808080';
  ibCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 44; i++) {
    const x1 = hash2(i, 1.1) * 256;
    const y1 = hash2(i, 2.2) * 256;
    const x2 = x1 + (hash2(i, 3.3) - 0.5) * 95;
    const y2 = y1 + (hash2(i, 4.4) - 0.5) * 95;
    iCtx.strokeStyle = i % 3 === 0 ? 'rgba(235,252,255,0.7)' : 'rgba(6,58,136,0.35)';
    iCtx.lineWidth = 1.5 + hash2(i, 5.5) * 2;
    iCtx.beginPath();
    iCtx.moveTo(x1, y1);
    iCtx.lineTo(x2, y2);
    iCtx.stroke();

    ibCtx.strokeStyle = i % 2 === 0 ? '#eaeaea' : '#2c2c2c';
    ibCtx.lineWidth = 2;
    ibCtx.beginPath();
    ibCtx.moveTo(x1, y1);
    ibCtx.lineTo(x2, y2);
    ibCtx.stroke();
  }
  const iceMap = finalizeTex(iceC, { srgb: true, repeat: [1, 1], maxAniso });
  const iceBump = finalizeTex(iceBumpC, { srgb: false, repeat: [1, 1], maxAniso });

  // 5. Smooth organic Alpine Granite Rock (no blocky camo rectangles!)
  const rockC = makeCanvas(256, 256);
  const rCtx = rockC.getContext('2d');
  const rockBumpC = makeCanvas(256, 256);
  const rbCtx = rockBumpC.getContext('2d');
  const rkGrad = rCtx.createLinearGradient(0, 0, 0, 256);
  rkGrad.addColorStop(0, '#5a606b');
  rkGrad.addColorStop(0.5, '#464b55');
  rkGrad.addColorStop(1, '#343842');
  rCtx.fillStyle = rkGrad;
  rCtx.fillRect(0, 0, 256, 256);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 256, 256);

  // Soft mineral mottling + crisp natural granite strata veins
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 2.4) * 256;
    const y = hash2(i, 6.8) * 256;
    const rad = 10 + hash2(i, 8.1) * 28;
    const v = hash2(i, 9.5);
    const rg = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, v > 0.55 ? 'rgba(104,112,126,0.34)' : 'rgba(32,36,44,0.36)');
    rg.addColorStop(1, 'rgba(70,75,85,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();

    const bg = rbCtx.createRadialGradient(x, y, 0, x, y, rad);
    bg.addColorStop(0, v > 0.5 ? 'rgba(205,205,205,0.4)' : 'rgba(50,50,50,0.4)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    rbCtx.fillStyle = bg;
    rbCtx.beginPath();
    rbCtx.arc(x, y, rad, 0, Math.PI * 2);
    rbCtx.fill();
  }
  for (let i = 0; i < 34; i++) {
    const y = hash2(i, 4.7) * 256;
    rCtx.strokeStyle = 'rgba(28,31,38,0.45)';
    rCtx.lineWidth = 1.5;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.quadraticCurveTo(128, y + (hash2(i, 1.9) - 0.5) * 32, 256, y + (hash2(i, 7.2) - 0.5) * 18);
    rCtx.stroke();
  }
  const rockMap = finalizeTex(rockC, { srgb: true, repeat: [1, 1], maxAniso });
  const rockBump = finalizeTex(rockBumpC, { srgb: false, repeat: [1, 1], maxAniso });

  // 6. Soft Cobalt Alpine Contact Shadow Disc
  const shadC = makeCanvas(128, 128);
  const shCtx = shadC.getContext('2d');
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(20, 56, 124, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(34, 82, 158, 0.30)');
  shGrad.addColorStop(1, 'rgba(34, 82, 158, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = finalizeTex(shadC, { srgb: true, clamp: true, maxAniso: 1 });

  // 7. Radiant Golden Alpine Sun Glow Sprite with bold diagonal sunbeams (like snezhok-v2.jpg!)
  const sunC = makeCanvas(512, 512);
  const suCtx = sunC.getContext('2d');
  const cx = 256;
  const cy = 256;
  suCtx.save();
  suCtx.translate(cx, cy);
  for (let i = 0; i < 18; i++) {
    suCtx.rotate((Math.PI * 2) / 18);
    const rg = suCtx.createLinearGradient(0, 0, 252, 0);
    rg.addColorStop(0, 'rgba(255, 250, 224, 0.62)');
    rg.addColorStop(0.45, 'rgba(255, 234, 162, 0.24)');
    rg.addColorStop(1, 'rgba(255, 224, 140, 0)');
    suCtx.fillStyle = rg;
    suCtx.beginPath();
    suCtx.moveTo(0, -6);
    suCtx.lineTo(252, -22);
    suCtx.lineTo(252, 22);
    suCtx.lineTo(0, 6);
    suCtx.closePath();
    suCtx.fill();
  }
  suCtx.restore();
  const sg = suCtx.createRadialGradient(cx, cy, 8, cx, cy, 240);
  sg.addColorStop(0, 'rgba(255, 255, 250, 1.0)');
  sg.addColorStop(0.18, 'rgba(255, 246, 198, 0.96)');
  sg.addColorStop(0.42, 'rgba(255, 224, 140, 0.48)');
  sg.addColorStop(0.75, 'rgba(180, 224, 255, 0.14)');
  sg.addColorStop(1, 'rgba(180, 224, 255, 0)');
  suCtx.fillStyle = sg;
  suCtx.fillRect(0, 0, 512, 512);
  const sunGlowMap = finalizeTex(sunC, { srgb: true, clamp: true, maxAniso: 1 });

  // 8. Luminous Electric-Cyan Ground Glow Pool beneath Multiplier Gates
  const glowC = makeCanvas(256, 256);
  const glCtx = glowC.getContext('2d');
  const gg = glCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  gg.addColorStop(0, 'rgba(56, 232, 255, 0.82)');
  gg.addColorStop(0.55, 'rgba(0, 168, 255, 0.34)');
  gg.addColorStop(1, 'rgba(0, 168, 255, 0)');
  glCtx.fillStyle = gg;
  glCtx.fillRect(0, 0, 256, 256);
  const gateGlowMap = finalizeTex(glowC, { srgb: true, clamp: true, maxAniso: 1 });

  // 9. Crisp Cobalt-Azure Alpine Sky Dome with high-altitude sunlit cirrus clouds
  const skyC = makeCanvas(1024, 512);
  const skCtx = skyC.getContext('2d');
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#0742b8');
  skyGrad.addColorStop(0.32, '#136ae6');
  skyGrad.addColorStop(0.56, '#48abff');
  skyGrad.addColorStop(0.76, '#b4e4ff');
  skyGrad.addColorStop(1.0, '#e6f5ff');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 44; i++) {
    const x = hash2(i, 3.1) * 1024;
    const y = 78 + hash2(i, 7.2) * 190;
    const rx = 45 + hash2(i, 1.9) * 110;
    const ry = 10 + hash2(i, 8.4) * 24;
    const cg = skCtx.createRadialGradient(x, y, 2, x, y, rx);
    cg.addColorStop(0, 'rgba(255,255,255,0.72)');
    cg.addColorStop(0.55, 'rgba(230,244,255,0.28)');
    cg.addColorStop(1, 'rgba(230,244,255,0)');
    skCtx.save();
    skCtx.translate(x, y);
    skCtx.scale(1, ry / rx);
    skCtx.fillStyle = cg;
    skCtx.beginPath();
    skCtx.arc(0, 0, rx, 0, Math.PI * 2);
    skCtx.fill();
    skCtx.restore();
  }
  const skyMap = finalizeTex(skyC, { srgb: true, clamp: true, maxAniso: 1 });

  const signCache = new Map();

  function getGateSignTexture(label, isPositive) {
    const key = `${label}_${isPositive ? 'p' : 'n'}`;
    if (signCache.has(key)) return signCache.get(key);

    const c = makeCanvas(512, 256);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);

    const x = 36;
    const y = 32;
    const w = 440;
    const h = 192;
    const r = 46;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    if (isPositive) {
      grad.addColorStop(0, 'rgba(0, 178, 255, 0.90)');
      grad.addColorStop(1, 'rgba(6, 78, 198, 0.94)');
    } else {
      grad.addColorStop(0, 'rgba(245, 42, 72, 0.94)');
      grad.addColorStop(1, 'rgba(148, 12, 34, 0.96)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = isPositive ? 'rgba(182, 248, 255, 0.98)' : 'rgba(255, 188, 200, 0.98)';
    ctx.stroke();

    ctx.font = '900 132px Rubik, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = isPositive ? '#042a6b' : '#5e0618';
    ctx.strokeText(label, 256, 134);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 256, 132);

    const tex = finalizeTex(c, { srgb: true, clamp: true, maxAniso });
    signCache.set(key, tex);
    return tex;
  }

  function getFortressBadgeTexture(strength) {
    const key = `fort_${strength}`;
    if (signCache.has(key)) return signCache.get(key);

    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    ctx.beginPath();
    ctx.moveTo(128, 20);
    ctx.lineTo(222, 62);
    ctx.lineTo(208, 178);
    ctx.lineTo(128, 236);
    ctx.lineTo(48, 178);
    ctx.lineTo(34, 62);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, 20, 0, 236);
    g.addColorStop(0, '#0f3c80');
    g.addColorStop(1, '#06193b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#62e4ff';
    ctx.stroke();

    ctx.font = '800 30px Rubik, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#96ebff';
    ctx.fillText('КРЕПОСТЬ', 128, 86);

    ctx.font = '900 84px Rubik, system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(strength), 128, 166);

    const tex = finalizeTex(c, { srgb: true, clamp: true, maxAniso });
    signCache.set(key, tex);
    return tex;
  }

  // 10. Glowing Golden-Amber Turbo Boost Pad Chevron Texture
  const boostC = makeCanvas(256, 512);
  const bCtx = boostC.getContext('2d');
  const bBg = bCtx.createLinearGradient(0, 0, 256, 0);
  bBg.addColorStop(0, 'rgba(255, 160, 0, 0.15)');
  bBg.addColorStop(0.15, 'rgba(255, 198, 28, 0.72)');
  bBg.addColorStop(0.5, 'rgba(255, 244, 156, 0.92)');
  bBg.addColorStop(0.85, 'rgba(255, 198, 28, 0.72)');
  bBg.addColorStop(1, 'rgba(255, 160, 0, 0.15)');
  bCtx.fillStyle = bBg;
  bCtx.fillRect(0, 0, 256, 512);

  // Crisp glowing forward chevrons
  for (let row = 0; row < 4; row++) {
    const cy = 76 + row * 124;
    bCtx.strokeStyle = '#ffffff';
    bCtx.lineWidth = 22;
    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';
    bCtx.beginPath();
    bCtx.moveTo(42, cy + 44);
    bCtx.lineTo(128, cy - 28);
    bCtx.lineTo(214, cy + 44);
    bCtx.stroke();

    bCtx.strokeStyle = '#00e5ff';
    bCtx.lineWidth = 8;
    bCtx.beginPath();
    bCtx.moveTo(42, cy + 44);
    bCtx.lineTo(128, cy - 28);
    bCtx.lineTo(214, cy + 44);
    bCtx.stroke();
  }
  const boostPadMap = finalizeTex(boostC, { srgb: true, repeat: [1, 1], maxAniso });

  const skyCache = new Map();
  function getSkyTexture(theme) {
    if (!theme) return skyMap;
    const key = `${theme.skyTop}_${theme.skyMid}_${theme.skyHorizon}`;
    if (skyCache.has(key)) return skyCache.get(key);

    const c = makeCanvas(1024, 512);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, theme.skyTop);
    g.addColorStop(0.38, theme.skyMid);
    g.addColorStop(0.74, theme.skyHorizon);
    g.addColorStop(1.0, '#eef8ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Aurora ribbons for Northern Lights sky
    if (theme.skyTop === '#0d1b4c') {
      for (let r = 0; r < 5; r++) {
        const yBase = 88 + r * 34;
        const ag = ctx.createLinearGradient(0, yBase - 26, 0, yBase + 38);
        ag.addColorStop(0, 'rgba(66, 255, 184, 0)');
        ag.addColorStop(0.45, r % 2 === 0 ? 'rgba(66, 255, 198, 0.48)' : 'rgba(120, 140, 255, 0.4)');
        ag.addColorStop(1, 'rgba(66, 255, 184, 0)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.moveTo(0, yBase + 28);
        for (let x = 0; x <= 1024; x += 64) {
          ctx.lineTo(x, yBase + Math.sin(x * 0.012 + r * 1.3) * 26);
        }
        ctx.lineTo(1024, yBase + 46);
        ctx.lineTo(0, yBase + 46);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Soft sunlit alpine clouds
    for (let i = 0; i < 40; i++) {
      const x = hash2(i, 3.1) * 1024;
      const y = 84 + hash2(i, 7.2) * 185;
      const rx = 44 + hash2(i, 1.9) * 108;
      const ry = 10 + hash2(i, 8.4) * 24;
      const cg = ctx.createRadialGradient(x, y, 2, x, y, rx);
      cg.addColorStop(0, 'rgba(255,255,255,0.62)');
      cg.addColorStop(0.55, 'rgba(235,246,255,0.22)');
      cg.addColorStop(1, 'rgba(235,246,255,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const t = finalizeTex(c, { srgb: true, clamp: true, maxAniso: 1 });
    skyCache.set(key, t);
    return t;
  }

  return {
    snowMap,
    snowBump,
    trackMap,
    trackBump,
    redKnitMap,
    yellowKnitMap,
    knitBump,
    scarfBump,
    iceMap,
    iceBump,
    rockMap,
    rockBump,
    contactShadowMap,
    sunGlowMap,
    gateGlowMap,
    skyMap,
    boostPadMap,
    getSkyTexture,
    getGateSignTexture,
    getFortressBadgeTexture,
    dispose() {
      [
        snowMap,
        snowBump,
        trackMap,
        trackBump,
        redKnitMap,
        yellowKnitMap,
        knitBump,
        scarfBump,
        iceMap,
        iceBump,
        rockMap,
        rockBump,
        contactShadowMap,
        sunGlowMap,
        gateGlowMap,
        skyMap,
        boostPadMap,
      ].forEach((t) => t.dispose());
      signCache.forEach((t) => t.dispose());
      signCache.clear();
      skyCache.forEach((t) => t.dispose());
      skyCache.clear();
    },
  };
}
