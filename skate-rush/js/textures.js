import * as THREE from '../vendor/three/three.module.min.js?v=40ce2712';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function makeAsphaltTextures(track) {
  const w = 512;
  const h = 512;
  const col = makeCanvas(w, h);
  const ctx = col.getContext('2d');

  // Base California sunlit asphalt tone
  ctx.fillStyle = track.asphaltTint || '#48505a';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * w;
    const py = Math.abs(y) * h;
    const bright = (i % 3 === 0) ? 255 : 20;
    const alpha = (i % 3 === 0) ? 0.055 : 0.08;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},${alpha})`;
    ctx.fillRect(px, py, 2, 2);
  }

  // Subtle dark tire wear tracks in each of the 4 lanes
  const laneXs = [w * 0.14, w * 0.37, w * 0.63, w * 0.86];
  for (const lx of laneXs) {
    const grad = ctx.createLinearGradient(lx - 32, 0, lx + 32, 0);
    grad.addColorStop(0, 'rgba(15,20,28,0)');
    grad.addColorStop(0.3, 'rgba(15,20,28,0.14)');
    grad.addColorStop(0.5, 'rgba(15,20,28,0.06)');
    grad.addColorStop(0.7, 'rgba(15,20,28,0.14)');
    grad.addColorStop(1, 'rgba(15,20,28,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(lx - 32, 0, 64, h);
  }

  // Crisp solid white shoulder stripes
  ctx.fillStyle = 'rgba(248,250,252,0.88)';
  ctx.fillRect(14, 0, 8, h);
  ctx.fillRect(w - 22, 0, 8, h);

  // Double-yellow San Francisco centerline
  ctx.fillStyle = '#facc15';
  ctx.fillRect(w / 2 - 11, 0, 7, h);
  ctx.fillRect(w / 2 + 4, 0, 7, h);

  // White dashed lane dividers (between lane 0/1 and lane 2/3)
  ctx.fillStyle = 'rgba(248,250,252,0.84)';
  const dashPositions = [w * 0.255, w * 0.745];
  for (const dx of dashPositions) {
    for (let y = 18; y < h; y += 128) {
      ctx.fillRect(dx - 4, y, 8, 66);
    }
  }

  // Subtle diagonal dark skate/car skid streaks
  ctx.strokeStyle = 'rgba(18,22,28,0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, 40);
  ctx.bezierCurveTo(w * 0.38, 190, w * 0.32, 340, w * 0.36, 480);
  ctx.moveTo(w * 0.66, 0);
  ctx.bezierCurveTo(w * 0.62, 160, w * 0.68, 320, w * 0.64, 512);
  ctx.stroke();

  const map = new THREE.CanvasTexture(col);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // Bump map for asphalt roughness feel
  const bumpCanvas = makeCanvas(256, 256);
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const px = Math.abs((Math.sin(i * 41.123) * 9123.4) % 1) * 256;
    const py = Math.abs((Math.sin(i * 93.711) * 6123.7) % 1) * 256;
    const v = 95 + (i % 70);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(px, py, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function makeRampTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  // Vibrant cover-art orange & bright yellow launch ramp stripes
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ff6b00');
  grad.addColorStop(1, '#ff9900');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Bold yellow chevrons pointing uphill/launch direction
  ctx.fillStyle = '#ffe03b';
  for (let y = -40; y < 300; y += 68) {
    ctx.beginPath();
    ctx.moveTo(0, y + 36);
    ctx.lineTo(128, y);
    ctx.lineTo(256, y + 36);
    ctx.lineTo(256, y + 60);
    ctx.lineTo(128, y + 24);
    ctx.lineTo(0, y + 60);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp metallic side borders
  ctx.fillStyle = '#ff4500';
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(238, 0, 18, 256);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(18, 0, 6, 256);
  ctx.fillRect(232, 0, 6, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeTurboPadTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#00f5d4';
  for (let y = -20; y < 280; y += 64) {
    ctx.beginPath();
    ctx.moveTo(22, y + 40);
    ctx.lineTo(128, y + 8);
    ctx.lineTo(234, y + 40);
    ctx.lineTo(234, y + 58);
    ctx.lineTo(128, y + 26);
    ctx.lineTo(22, y + 58);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#ff8800';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeTerrainTexture(track) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = track.groundColor;
  ctx.fillRect(0, 0, 512, 512);

  // Soft natural patches for coastal grass, beach sand, or canyon dirt
  for (let i = 0; i < 240; i++) {
    const x = Math.abs((Math.sin(i * 19.7) * 8913.3) % 1) * 512;
    const y = Math.abs((Math.sin(i * 47.3) * 4129.9) % 1) * 512;
    const r = 14 + (i % 34);
    ctx.fillStyle = i % 3 === 0 ? track.groundAltColor : track.dirtColor;
    ctx.globalAlpha = i % 3 === 0 ? 0.28 : 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine organic grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.abs((Math.sin(i * 11.3) * 4211.7) % 1) * 512;
    const y = Math.abs((Math.sin(i * 61.9) * 7319.1) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSidewalkTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d8dce0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#aeb6bf';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#bfc6ce';
  ctx.fillRect(0, 0, 18, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeVictorianFacadeTexture(wallColor, trimColor, isNight = false) {
  const c = makeCanvas(256, 384);
  const ctx = c.getContext('2d');

  // Painted clapboard siding
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 384);

  ctx.strokeStyle = isNight ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  for (let y = 10; y < 384; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Decorative Victorian cornice & floor divider molding
  ctx.fillStyle = trimColor;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 134, 256, 12);
  ctx.fillRect(0, 258, 256, 12);

  // Bay windows (3 floors x 2 columns)
  const rows = [40, 162, 286];
  const cols = [32, 146];
  for (let r = 0; r < rows.length; r++) {
    for (let col = 0; col < cols.length; col++) {
      // Bottom-left is paneled Victorian front door
      if (r === 2 && col === 0) {
        ctx.fillStyle = trimColor;
        ctx.fillRect(cols[col] - 4, rows[r] - 6, 76, 102);
        ctx.fillStyle = isNight ? '#1e293b' : '#5e3c2c';
        ctx.fillRect(cols[col] + 4, rows[r] + 2, 60, 94);
        ctx.fillStyle = isNight ? '#fef08a' : '#8ec5e8';
        ctx.fillRect(cols[col] + 14, rows[r] + 12, 40, 32);
        continue;
      }

      const wx = cols[col];
      const wy = rows[r];
      // White wooden frame
      ctx.fillStyle = trimColor;
      ctx.fillRect(wx - 6, wy - 6, 84, 82);

      // Window glass
      const lit = isNight && ((r + col) % 2 === 0 || r === 1);
      if (isNight) {
        ctx.fillStyle = lit ? (col === 0 ? '#ffe58f' : '#67e8f9') : '#182238';
      } else {
        const g = ctx.createLinearGradient(wx, wy, wx, wy + 70);
        g.addColorStop(0, '#5a94c2');
        g.addColorStop(0.55, '#8ecae6');
        g.addColorStop(1, '#3b5875');
        ctx.fillStyle = g;
      }
      ctx.fillRect(wx, wy, 72, 70);

      // Window muntins (classic cross-bars)
      ctx.fillStyle = trimColor;
      ctx.fillRect(wx + 34, wy, 4, 70);
      ctx.fillRect(wx, wy + 33, 72, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeTaxiCheckerTexture() {
  const c = makeCanvas(256, 32);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffc41a';
  ctx.fillRect(0, 0, 256, 32);
  const sq = 16;
  for (let x = 0; x < 256; x += sq) {
    for (let y = 0; y < 32; y += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#111827' : '#ffffff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeTaxiSignTexture() {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#111827';
  ctx.font = '900 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeDeckTexture(primary = '#c6894b', accent = '#e63946') {
  const c = makeCanvas(128, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 512);

  // Subtle maple wood grain lines
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let x = 8; x < 128; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 4, 170, x - 4, 340, x, 512);
    ctx.stroke();
  }

  // Bold racing center stripe
  ctx.fillStyle = accent;
  ctx.fillRect(50, 26, 28, 460);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 26, 5, 460);
  ctx.fillRect(81, 26, 5, 460);

  // Grip-tape dark pads near nose and tail
  ctx.fillStyle = 'rgba(18,22,28,0.62)';
  ctx.fillRect(14, 70, 100, 140);
  ctx.fillRect(14, 300, 100, 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWaterTexture(track) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = track.waterColor;
  ctx.fillRect(0, 0, 512, 512);

  // Soft seamless turquoise depth patches (no hard seam bands when tiled!)
  for (let i = 0; i < 90; i++) {
    const x = Math.abs((Math.sin(i * 19.1) * 4823.7) % 1) * 512;
    const y = Math.abs((Math.sin(i * 53.3) * 7193.1) % 1) * 512;
    const rx = 45 + (i % 55);
    const ry = 18 + (i % 24);
    ctx.fillStyle = track.waterShoreColor;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sparkling sunlit wave crests
  for (let i = 0; i < 240; i++) {
    const x = Math.abs((Math.sin(i * 31.7) * 5123.1) % 1) * 512;
    const y = Math.abs((Math.sin(i * 67.1) * 9123.7) % 1) * 512;
    const w = 14 + (i % 34);
    ctx.fillStyle = track.isNight ? 'rgba(103,232,249,0.22)' : 'rgba(255,255,255,0.32)';
    ctx.fillRect(x, y, w, 2.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSkyTexture(track) {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, track.skyTop);
  grad.addColorStop(0.42, track.skyMid);
  grad.addColorStop(0.56, track.skyHorizon);
  grad.addColorStop(1, track.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (track.isNight) {
    for (let i = 0; i < 320; i++) {
      const x = Math.abs((Math.sin(i * 19.3) * 9812.3) % 1) * 1024;
      const y = Math.abs((Math.sin(i * 43.1) * 4111.7) % 1) * 245;
      const r = 0.8 + (i % 3) * 0.65;
      ctx.fillStyle = `rgba(255,255,255,${0.45 + (i % 6) * 0.1})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (track.id === 'aurora') {
      for (let band = 0; band < 3; band++) {
        for (let x = 0; x < c.width; x++) {
          const a = x * Math.PI * 2 / c.width;
          const y = 195 + Math.sin(4*a+band)*22 + Math.sin(9*a+band)*8 + band*13;
          const curtain = ctx.createLinearGradient(0,y-68,0,y+3);
          curtain.addColorStop(0,'rgba(96,168,255,0)');
          curtain.addColorStop(.7,band===1?'rgba(130,113,250,.37)':'rgba(57,254,214,.42)');
          curtain.addColorStop(.93,'rgba(93,255,204,.68)');
          curtain.addColorStop(1,'rgba(56,219,207,0)');
          ctx.globalAlpha = .7 + .25*Math.sin(a*98+Math.sin(a*37));
          ctx.fillStyle = curtain;
          ctx.fillRect(x,y-68,1,71);
        }
      }
    }
    ctx.globalAlpha = 1;
    // Subtle city horizon neon glow band
    const neonGlow = ctx.createLinearGradient(0, 210, 0, 290);
    neonGlow.addColorStop(0, 'rgba(99,102,241,0)');
    neonGlow.addColorStop(0.5, 'rgba(139,92,246,0.34)');
    neonGlow.addColorStop(1, 'rgba(56,189,248,0.18)');
    ctx.fillStyle = neonGlow;
    ctx.fillRect(0, 210, 1024, 80);
  } else {
    // Crisp, soft horizontal California cumulus clouds well above the horizon (y = 95..205 on equirectangular UV)
    const cloudTop = ['sunset', 'cape'].includes(track.biome) ? 'rgba(255,230,198,0.88)' : 'rgba(255,255,255,0.92)';
    const cloudBase = ['sunset', 'cape'].includes(track.biome) ? 'rgba(230,136,105,0.45)' : 'rgba(190,224,248,0.52)';
    for (let i = 0; i < 18; i++) {
      const cx = (i * 62 + 28) % 1024;
      const cy = 128 + Math.sin(i * 1.9) * 38;
      const widthScale = 1.65 + (i % 3) * 0.35;
      for (let p = 0; p < 6; p++) {
        const t = (p - 2.5) / 2.5; // -1..1
        const px = cx + t * 28 * widthScale;
        const py = cy + Math.abs(t) * 6;
        const rx = (18 - Math.abs(t) * 7) * widthScale * 0.65;
        const ry = 10 - Math.abs(t) * 3.5;

        ctx.fillStyle = cloudBase;
        ctx.beginPath();
        ctx.ellipse(px, py + 4, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = cloudTop;
        ctx.beginPath();
        ctx.ellipse(px, py, rx * 0.94, ry * 0.88, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeShadowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(10,18,30,0.55)');
  g.addColorStop(0.55, 'rgba(10,18,30,0.26)');
  g.addColorStop(1, 'rgba(10,18,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function makeSunSpriteTexture(colorHex = '#fff5cc') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, colorHex);
  g.addColorStop(0.55, 'rgba(255,232,165,0.28)');
  g.addColorStop(1, 'rgba(255,232,165,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFinishBannerTexture() {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let x = 0; x < 512; x += sq) {
    for (let y = 0; y < 128; y += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#111827' : '#ffffff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  ctx.fillStyle = 'rgba(255,107,0,0.92)';
  ctx.fillRect(104, 22, 304, 84);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(104, 22, 304, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ФИНИШ', 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
