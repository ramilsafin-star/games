import * as T from '../vendor/three/three.module.min.js?v=264cde13';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=264cde13';

function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

function makeRoadTexture(theme) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Sunlit charcoal-slate asphalt base
  ctx.fillStyle = theme.roadColor;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle worn tire paths along the 5 lanes for realism
  ctx.fillStyle = theme.night ? 'rgba(0,245,255,0.04)' : 'rgba(255,255,255,0.035)';
  for (const cx of [148, 330, 512, 694, 876]) {
    ctx.fillRect(cx - 46, 0, 92, 512);
  }

  // Asphalt grain speckles
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 1200; i++) {
    ctx.fillRect((i * 107) % 1024, (i * 151) % 512, 2, 4);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.11)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect((i * 139 + 17) % 1024, (i * 83 + 9) % 512, 3, 5);
  }

  // Alternating racing curbs along both shoulders
  const curbW = 46;
  for (let y = 0; y < 512; y += 64) {
    const odd = (y / 64) % 2 === 0;
    ctx.fillStyle = odd ? theme.curbA : theme.curbB;
    ctx.fillRect(0, y, curbW, 64);
    ctx.fillRect(1024 - curbW, y, curbW, 64);
  }

  // Crisp bright shoulder edge lines
  ctx.fillStyle = theme.night ? '#00f5ff' : '#fff9e6';
  ctx.fillRect(curbW + 10, 0, 8, 512);
  ctx.fillRect(1024 - curbW - 18, 0, 8, 512);

  // Double center divider lines (gives real wide downhill avenue scale!)
  ctx.fillStyle = theme.stripeColor;
  ctx.fillRect(503, 0, 6, 512);
  ctx.fillRect(515, 0, 6, 512);

  // Dashed lane lines on left & right sides (4 lanes / 5 wide zones!)
  ctx.fillStyle = theme.night ? 'rgba(255,46,147,0.85)' : 'rgba(255,255,255,0.85)';
  for (const lx of [240, 376, 648, 784]) {
    for (let y = 18; y < 512; y += 128) {
      ctx.fillRect(lx - 4, y, 8, 62);
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeSidewalkTexture(theme) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = theme.sidewalkColor || '#dfd7c8';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = theme.night ? 'rgba(0,245,255,0.3)' : 'rgba(40,55,70,0.18)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 256);
  ctx.stroke();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeTerrainTexture(trackId, theme) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = theme.grassA;
  ctx.fillRect(0, 0, 256, 256);

  if (trackId === 'canyon') {
    // Layered terracotta desert strata
    const bands = ['#c85a32', '#e07b42', '#b44626', '#eb9654'];
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = bands[(y / 32) % bands.length];
      ctx.fillRect(0, y, 256, 20);
    }
  } else if (trackId === 'neon') {
    // Electric synthwave cyber grid
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else {
    // Sunlit organic meadow patches + subtle wildflower flecks
    ctx.fillStyle = theme.grassB;
    for (let i = 0; i < 36; i++) {
      ctx.beginPath();
      ctx.arc((i * 67) % 256, (i * 97) % 256, 16 + (i % 5) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 248, 175, 0.42)';
    for (let i = 0; i < 55; i++) {
      ctx.fillRect((i * 43) % 256, (i * 79) % 256, 3, 3);
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 95);
  return tex;
}

function makeBuildingFacadeTexture(wallColor, night) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle floor trim bands
  ctx.fillStyle = night ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.35)';
  for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y, 128, 6);

  // Crisp architectural windows with frames & sky reflections
  const winCols = night ? ['#00f5ff', '#ff2e93', '#ffe066', '#a855f7'] : ['#3b6b8c', '#4d82a6', '#ffe999'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 14 + col * 38;
      const wy = 16 + row * 62;
      ctx.fillStyle = night ? '#0f172a' : '#fff8e7';
      ctx.fillRect(wx - 3, wy - 3, 28, 36);
      ctx.fillStyle = winCols[(row * 3 + col) % winCols.length];
      ctx.fillRect(wx, wy, 22, 30);
      if (!night) {
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fillRect(wx + 2, wy + 2, 7, 26);
      }
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeSkyTexture(theme) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(0.45, theme.skyMid);
  g.addColorStop(0.76, theme.skyHorizon);
  g.addColorStop(1, theme.fogColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);

  if (theme.night) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 48; i++) {
      ctx.globalAlpha = 0.4 + (i % 5) * 0.14;
      ctx.fillRect((i * 19) % 64, (i * 23) % 230, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeBoostTexture(isNight) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isNight ? '#1b0f42' : '#0b2545';
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = isNight ? '#00f5ff' : '#38f9d7';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 48; y <= 228; y += 60) {
    ctx.beginPath();
    ctx.moveTo(22, y + 24);
    ctx.lineTo(64, y - 14);
    ctx.lineTo(106, y + 24);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeRampTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ff6200';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffe047';
  for (let y = -64; y < 192; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y + 24);
    ctx.lineTo(64, y - 6);
    ctx.lineTo(128, y + 24);
    ctx.lineTo(128, y + 40);
    ctx.lineTo(64, y + 10);
    ctx.lineTo(0, y + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 10, 128);
  ctx.fillRect(118, 0, 10, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeCrateTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#df8f3c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#8b4e1e';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(116, 116);
  ctx.moveTo(116, 12);
  ctx.lineTo(12, 116);
  ctx.stroke();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#111827' : '#ffffff';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeBillboardTexture(label, bgA, bgB) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0, bgA);
  g.addColorStop(1, bgB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeOceanTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#078cc4';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#22c1f1';
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    for (let x = 256; x >= 0; x -= 16) {
      const wy = y + 12 + Math.sin((x / 256) * Math.PI * 4) * 5;
      ctx.lineTo(x, wy);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.48)';
  for (let i = 0; i < 32; i++) ctx.fillRect((i * 71) % 256, (i * 47) % 256, 14, 3);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(16, 120);
  return tex;
}

function makeChevronSignTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffe033';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 12);
  ctx.lineTo(44, 32);
  ctx.lineTo(22, 52);
  ctx.stroke();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function buildRibbon(spline, sampleStep, leftX, rightX, yOffset, uvScale = 0.055) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const totalSteps = Math.floor((spline.maxS - spline.minS) / sampleStep);
  const v = new T.Vector3();

  for (let i = 0; i <= totalSteps; i++) {
    const s = spline.minS + i * sampleStep;
    const fr = spline.sample(s);

    v.copy(fr.pos).addScaledVector(fr.right, leftX).addScaledVector(fr.up, yOffset);
    positions.push(v.x, v.y, v.z);
    uvs.push(0, s * uvScale);

    v.copy(fr.pos).addScaledVector(fr.right, rightX).addScaledVector(fr.up, yOffset);
    positions.push(v.x, v.y, v.z);
    uvs.push(1, s * uvScale);

    if (i > 0) {
      const a = (i - 1) * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildVerticalWall(spline, side, xOff, yBot, yTop, step = 6) {
  const positions = [];
  const indices = [];
  const totalSteps = Math.floor((spline.maxS - spline.minS) / step);
  const v = new T.Vector3();
  for (let i = 0; i <= totalSteps; i++) {
    const s = spline.minS + i * step;
    const fr = spline.sample(s);
    v.copy(fr.pos).addScaledVector(fr.right, side * xOff).addScaledVector(fr.up, yBot);
    positions.push(v.x, v.y, v.z);
    v.copy(fr.pos).addScaledVector(fr.right, side * xOff).addScaledVector(fr.up, yTop);
    positions.push(v.x, v.y, v.z);
    if (i > 0) {
      const a = (i - 1) * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c, a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTexturedTerrainStrip(spline, side, innerX, outerX, innerY, outerY, jitter, rand) {
  const sampleStep = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  const totalSteps = Math.floor((spline.maxS - spline.minS) / sampleStep);
  const v = new T.Vector3();

  for (let i = 0; i <= totalSteps; i++) {
    const s = spline.minS + i * sampleStep;
    const fr = spline.sample(s);
    const bridgeDip = spline.isOnBridge(s) ? -16 : 0;

    const pts = [
      [innerX * side, innerY + bridgeDip * 0.4, 0],
      [
        (innerX + (outerX - innerX) * 0.36) * side,
        innerY + (outerY - innerY) * 0.34 + bridgeDip + (rand() - 0.5) * jitter * 0.4,
        0.36,
      ],
      [outerX * side, outerY + bridgeDip + Math.sin(s * 0.028 + side) * jitter, 1.0],
    ];

    for (let k = 0; k < 3; k++) {
      const [lx, ly, u] = pts[k];
      v.copy(fr.pos).addScaledVector(fr.right, lx).addScaledVector(fr.up, ly);
      positions.push(v.x, v.y, v.z);
      uvs.push(u, s / spline.length);
    }

    if (i > 0) {
      const base = (i - 1) * 3;
      const next = i * 3;
      if (side > 0) {
        indices.push(base, base + 1, next, base + 1, next + 1, next);
        indices.push(base + 1, base + 2, next + 1, base + 2, next + 2, next + 1);
      } else {
        indices.push(base, next, base + 1, base + 1, next, next + 1);
        indices.push(base + 1, next + 1, base + 2, base + 2, next + 1, next + 2);
      }
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTrafficVehicle(type, colorHex) {
  const g = new T.Group();
  const bodyMat = new T.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.16,
    clearcoat: 0.88,
    clearcoatRoughness: 0.16,
  });
  const darkMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
  const glassMat = new T.MeshStandardMaterial({ color: '#274c6b', roughness: 0.16, metalness: 0.5 });
  const headMat = new T.MeshStandardMaterial({ color: '#fff8c5', emissive: '#ffe066', emissiveIntensity: 1.4 });
  const tailMat = new T.MeshStandardMaterial({ color: '#ff3b5c', emissive: '#ff1f4b', emissiveIntensity: 1.6 });
  const wheelGeo = new T.CylinderGeometry(0.42, 0.42, 0.32, 14).rotateZ(Math.PI / 2);

  let length = 4.5;
  let width = 2.15;
  let height = 1.68;

  if (type === 'bus') {
    length = 7.8;
    width = 2.45;
    height = 2.95;
    const body = new T.Mesh(new RoundedBoxGeometry(width, 2.25, length, 2, 0.22), bodyMat);
    body.position.y = 1.54;
    body.castShadow = true;
    g.add(body);
    const stripe = new T.Mesh(new T.BoxGeometry(width + 0.04, 0.34, length - 0.1), new T.MeshStandardMaterial({ color: '#ffffff' }));
    stripe.position.y = 1.15;
    g.add(stripe);
    const win = new T.Mesh(new T.BoxGeometry(width + 0.05, 0.76, length - 0.6), glassMat);
    win.position.y = 1.92;
    g.add(win);
  } else if (type === 'truck') {
    length = 6.2;
    width = 2.3;
    height = 2.75;
    const cab = new T.Mesh(new RoundedBoxGeometry(width * 0.94, 1.85, 1.9, 2, 0.2), bodyMat);
    cab.position.set(0, 1.32, -1.9);
    cab.castShadow = true;
    g.add(cab);
    const win = new T.Mesh(new T.BoxGeometry(width * 0.88, 0.65, 1.0), glassMat);
    win.position.set(0, 1.68, -2.36);
    g.add(win);
    const box = new T.Mesh(new RoundedBoxGeometry(width, 2.2, 4.1, 2, 0.12), new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));
    box.position.set(0, 1.65, 1.0);
    box.castShadow = true;
    g.add(box);
  } else if (type === 'van') {
    length = 5.0;
    width = 2.2;
    height = 2.15;
    const body = new T.Mesh(new RoundedBoxGeometry(width, 1.58, length, 2, 0.24), bodyMat);
    body.position.y = 1.18;
    body.castShadow = true;
    g.add(body);
    const roof = new T.Mesh(new RoundedBoxGeometry(width - 0.16, 0.24, length - 0.4, 2, 0.1), new T.MeshStandardMaterial({ color: '#fff8e6' }));
    roof.position.y = 2.02;
    g.add(roof);
    const win = new T.Mesh(new T.BoxGeometry(width + 0.04, 0.58, length - 0.9), glassMat);
    win.position.y = 1.48;
    g.add(win);
  } else {
    // Sport sedan or City Taxi
    const chassis = new T.Mesh(new RoundedBoxGeometry(width, 0.78, length, 2, 0.18), bodyMat);
    chassis.position.y = 0.74;
    chassis.castShadow = true;
    g.add(chassis);
    const cabin = new T.Mesh(new RoundedBoxGeometry(width - 0.28, 0.66, length * 0.54, 2, 0.2), glassMat);
    cabin.position.set(0, 1.35, 0.14);
    cabin.castShadow = true;
    g.add(cabin);
    const roof = new T.Mesh(new RoundedBoxGeometry(width - 0.44, 0.14, length * 0.44, 2, 0.06), bodyMat);
    roof.position.set(0, 1.68, 0.18);
    g.add(roof);
    if (type === 'taxi') {
      const sign = new T.Mesh(new RoundedBoxGeometry(0.62, 0.22, 0.26, 2, 0.05), headMat);
      sign.position.set(0, 1.84, 0.1);
      g.add(sign);
    }
  }

  for (const sx of [-width * 0.34, width * 0.34]) {
    const hl = new T.Mesh(new T.BoxGeometry(0.38, 0.22, 0.08), headMat);
    hl.position.set(sx, 0.82, -length * 0.5 - 0.01);
    g.add(hl);
    const tl = new T.Mesh(new T.BoxGeometry(0.44, 0.22, 0.08), tailMat);
    tl.position.set(sx, 0.84, length * 0.5 + 0.01);
    g.add(tl);
  }

  const wheels = [];
  const wz = type === 'bus' ? [-2.4, 2.4] : [-length * 0.31, length * 0.31];
  for (const sx of [-width * 0.48, width * 0.48]) {
    for (const z of wz) {
      const w = new T.Mesh(wheelGeo, darkMat);
      w.position.set(sx, 0.42, z);
      g.add(w);
      wheels.push(w);
    }
  }

  return { mesh: g, wheels, halfW: width * 0.5, halfL: length * 0.5, height };
}

function buildArch(spline, s, titleType, theme, checkerTex) {
  const fr = spline.sample(s);
  const g = new T.Group();
  g.position.copy(fr.pos);
  g.quaternion.setFromRotationMatrix(spline.frameMatrix(s));

  const hw = spline.halfWidth + 1.2;
  const pillarCol = titleType === 'finish' ? '#ff9f1c' : titleType === 'start' ? '#06d6a0' : theme.accent;
  const pillarMat = new T.MeshStandardMaterial({
    color: pillarCol,
    roughness: 0.35,
    emissive: theme.night ? pillarCol : '#000000',
    emissiveIntensity: theme.night ? 0.65 : 0,
  });

  for (const sx of [-hw, hw]) {
    const p = new T.Mesh(new RoundedBoxGeometry(1.15, 9.0, 1.15, 2, 0.16), pillarMat);
    p.position.set(sx, 4.5, 0);
    p.castShadow = true;
    g.add(p);
  }

  const beamMat =
    titleType === 'finish'
      ? new T.MeshStandardMaterial({ map: checkerTex, roughness: 0.4 })
      : new T.MeshStandardMaterial({
          color: titleType === 'start' ? '#ff4757' : theme.curbA,
          roughness: 0.35,
          emissive: theme.night ? theme.curbB : '#000000',
          emissiveIntensity: theme.night ? 0.8 : 0,
        });

  const beam = new T.Mesh(new RoundedBoxGeometry(hw * 2 + 1.6, 1.8, 1.2, 2, 0.18), beamMat);
  beam.position.set(0, 8.6, 0);
  beam.castShadow = true;
  g.add(beam);

  if (titleType === 'start' || titleType === 'finish') {
    const line = new T.Mesh(
      new T.PlaneGeometry(spline.width - 1.4, 2.6).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: checkerTex }),
    );
    line.position.set(0, 0.055, 0);
    g.add(line);
  }

  return g;
}

export function buildWorld(scene, spline) {
  const track = spline.config;
  const theme = track.theme;
  const rand = makeRng(`world-v2:${track.id}`);
  const root = new T.Group();
  scene.add(root);

  // 1. Sky Dome + Glowing Sun / Moon + Volumetric Clouds
  const skyTex = makeSkyTexture(theme);
  const skyDome = new T.Mesh(
    new T.SphereGeometry(520, 24, 16),
    new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false }),
  );
  scene.add(skyDome);

  const sunOrb = new T.Mesh(
    new T.SphereGeometry(28, 18, 14),
    new T.MeshBasicMaterial({ color: theme.night ? '#f0abfc' : '#fff8d4', fog: false }),
  );
  sunOrb.position.set(-150, 175, -310);
  skyDome.add(sunOrb);

  if (!theme.night) {
    const cloudMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.86, fog: false });
    const cloudGeo = new T.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 24; i++) {
      const cg = new T.Group();
      const ang = (i / 24) * Math.PI * 2;
      const dist = 230 + rand() * 140;
      cg.position.set(Math.cos(ang) * dist, 105 + rand() * 90, Math.sin(ang) * dist);
      for (let p = 0; p < 3; p++) {
        const puff = new T.Mesh(cloudGeo, cloudMat);
        puff.position.set((p - 1) * 16, p === 1 ? 5 : 0, (rand() - 0.5) * 7);
        puff.scale.set(18 + rand() * 9, 10 + rand() * 4, 12 + rand() * 5);
        cg.add(puff);
      }
      skyDome.add(cg);
    }
  }

  // Lighting
  const hemi = new T.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.night ? 0.92 : 0.96);
  scene.add(hemi);

  const sun = new T.DirectionalLight(theme.sunColor, theme.night ? 0.95 : 1.42);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 5, far: 170 });
  scene.add(sun);
  scene.add(sun.target);

  const fill = new T.DirectionalLight(theme.night ? '#00f5ff' : '#a8e6ff', theme.night ? 0.72 : 0.45);
  fill.position.set(35, 22, 42);
  scene.add(fill);

  scene.fog = new T.Fog(theme.fogColor, 120, 420);

  // 2. GRAND WIDE 5-LANE BOULEVARD + RAISED SIDEWALKS + SOLID GUARDRAILS
  const hw = spline.halfWidth;
  const swW = 3.8; // Wide sunlit sidewalk on both edges!

  const roadTex = makeRoadTexture(theme);
  const roadMesh = new T.Mesh(
    buildRibbon(spline, 4, -hw, hw, 0.0, 0.052),
    new T.MeshStandardMaterial({ map: roadTex, roughness: 0.72, metalness: 0.06 }),
  );
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Raised tiled sidewalks on Left & Right
  const swTex = makeSidewalkTexture(theme);
  const swMat = new T.MeshStandardMaterial({ map: swTex, roughness: 0.78 });
  const swL = new T.Mesh(buildRibbon(spline, 6, -(hw + swW), -hw + 0.05, 0.24, 0.14), swMat);
  const swR = new T.Mesh(buildRibbon(spline, 6, hw - 0.05, hw + swW, 0.24, 0.14), swMat);
  swL.receiveShadow = true;
  swR.receiveShadow = true;
  root.add(swL, swR);

  // Curb drop face + Outer guardrail wall
  const curbFaceMat = new T.MeshStandardMaterial({ color: theme.night ? '#38bdf8' : '#b8c2cc', roughness: 0.65, side: T.DoubleSide });
  const railMat = new T.MeshStandardMaterial({
    color: theme.guardColor,
    roughness: 0.35,
    metalness: 0.25,
    emissive: theme.night ? theme.curbB : '#000000',
    emissiveIntensity: theme.night ? 0.75 : 0,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    root.add(new T.Mesh(buildVerticalWall(spline, side, hw, 0.0, 0.25, 6), curbFaceMat));
    root.add(new T.Mesh(buildVerticalWall(spline, side, hw + swW - 0.15, 0.5, 1.05, 6), railMat));
    // Solid road embankment wall down into terrain
    root.add(new T.Mesh(buildVerticalWall(spline, side, hw + swW, -6.5, 0.26, 8), curbFaceMat));
  }

  // 3. TEXTURED SWEEPING TERRAIN & OCEAN VALLEY
  const terrainTex = makeTerrainTexture(track.id, theme);
  const terrainMat = new T.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.86,
    metalness: 0.03,
  });

  let oceanTex = null;
  const edgeX = hw + swW;
  if (track.id === 'cityhill') {
    // Left side: gently rising sunlit hillside city; Right side: panoramic drop to sparkling blue bay & ocean!
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 95, -0.3, 18, 5, rand), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 55, -0.3, -12, 4, rand), terrainMat));

    oceanTex = makeOceanTexture();
    const bayMesh = new T.Mesh(
      buildRibbon(spline, 10, edgeX + 28, edgeX + 190, -14, 0.012),
      new T.MeshStandardMaterial({ map: oceanTex, roughness: 0.24, metalness: 0.12 }),
    );
    root.add(bayMesh);
  } else if (track.id === 'alpine') {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 100, -0.3, 30, 8, rand), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 100, -0.3, -16, 6, rand), terrainMat));
  } else if (track.id === 'canyon') {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 95, -0.4, 28, 10, rand), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 95, -0.4, 24, 9, rand), terrainMat));
  } else {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 110, -1.2, -10, 2, rand), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 110, -1.2, -10, 2, rand), terrainMat));
  }

  // 4. CONTINUOUS STREETLAMPS & CURVE CHEVRON SIGNS ALONG THE ENTIRE BOULEVARD
  const dummy = new T.Object3D();
  const poleMat = new T.MeshStandardMaterial({ color: theme.night ? '#334155' : '#475569', roughness: 0.45, metalness: 0.55 });
  const lampGlowMat = new T.MeshBasicMaterial({ color: theme.night ? '#00f5ff' : '#fff8c5' });

  const lampCount = Math.floor(spline.length / 32) * 2;
  const lampPoles = new T.InstancedMesh(new T.CylinderGeometry(0.11, 0.16, 6.2, 7), poleMat, lampCount);
  const lampArms = new T.InstancedMesh(new T.BoxGeometry(1.8, 0.14, 0.14), poleMat, lampCount);
  const lampBulbs = new T.InstancedMesh(new T.BoxGeometry(0.75, 0.18, 0.35), lampGlowMat, lampCount);
  let li = 0;
  for (let s = 20; s < spline.length - 20 && li + 1 < lampCount; s += 32) {
    if (spline.isInTunnel(s)) continue;
    const fr = spline.sample(s);
    for (const side of [-1, 1]) {
      const px = side * (hw + swW - 0.65);
      dummy.position.copy(fr.pos).addScaledVector(fr.right, px).addScaledVector(fr.up, 3.2);
      dummy.rotation.set(0, fr.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampPoles.setMatrixAt(li, dummy.matrix);

      dummy.position.copy(fr.pos).addScaledVector(fr.right, px - side * 0.85).addScaledVector(fr.up, 6.15);
      dummy.updateMatrix();
      lampArms.setMatrixAt(li, dummy.matrix);

      dummy.position.copy(fr.pos).addScaledVector(fr.right, px - side * 1.55).addScaledVector(fr.up, 6.02);
      dummy.updateMatrix();
      lampBulbs.setMatrixAt(li, dummy.matrix);
      li++;
    }
  }
  lampPoles.count = li;
  lampArms.count = li;
  lampBulbs.count = li;
  root.add(lampPoles, lampArms, lampBulbs);

  // Curve warning chevron signs
  const chevTex = makeChevronSignTexture();
  const chevMat = new T.MeshStandardMaterial({ map: chevTex, roughness: 0.4 });
  for (let s = 60; s < spline.length - 60; s += 28) {
    if (spline.isInTunnel(s)) continue;
    const fr = spline.sample(s);
    if (Math.abs(fr.curvature) < 0.004) continue;
    const outerSide = fr.curvature > 0 ? -1 : 1;
    const sg = new T.Group();
    sg.position.copy(fr.pos).addScaledVector(fr.right, outerSide * (hw + swW + 0.35));
    sg.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    const pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 2.6, 6), poleMat);
    pole.position.y = 1.3;
    const board = new T.Mesh(new T.BoxGeometry(1.3, 1.3, 0.14), chevMat);
    board.position.y = 2.55;
    if (outerSide > 0) board.rotation.y = Math.PI;
    sg.add(pole, board);
    root.add(sg);
  }

  // 5. SCENIC BRIDGES & TUNNELS
  const tunnelMat = new T.MeshStandardMaterial({ color: theme.night ? '#1a1440' : '#576270', roughness: 0.78, side: T.DoubleSide });
  const tunnelLightMat = new T.MeshBasicMaterial({ color: theme.night ? '#00f5ff' : '#ffe885' });
  for (const tun of spline.tunnels) {
    for (let s = tun.start; s < tun.end; s += 16) {
      const fr = spline.sample(s);
      const arch = new T.Group();
      arch.position.copy(fr.pos);
      arch.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      const shell = new T.Mesh(
        new T.CylinderGeometry(hw + swW + 0.5, hw + swW + 0.5, 16.6, 16, 1, true, 0, Math.PI),
        tunnelMat,
      );
      shell.rotation.z = Math.PI / 2;
      shell.rotation.y = Math.PI / 2;
      arch.add(shell);
      const stripL = new T.Mesh(new T.BoxGeometry(0.6, 0.3, 10), tunnelLightMat);
      stripL.position.set(0, hw + swW - 0.2, 0);
      arch.add(stripL);
      root.add(arch);
    }
  }

  const pierMat = new T.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 });
  const pylonMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.42 });
  for (const br of spline.bridges) {
    for (let s = br.start; s <= br.end; s += 44) {
      const fr = spline.sample(s);
      const g = new T.Group();
      g.position.copy(fr.pos);
      g.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      for (const sx of [-(hw + swW), hw + swW]) {
        const pier = new T.Mesh(new T.BoxGeometry(1.4, 24, 1.8), pierMat);
        pier.position.set(sx, -12, 0);
        g.add(pier);
        const tower = new T.Mesh(new T.BoxGeometry(0.9, 16, 1.0), pylonMat);
        tower.position.set(sx, 8, 0);
        g.add(tower);
      }
      const cross = new T.Mesh(new T.BoxGeometry((hw + swW) * 2 + 1.8, 1.0, 0.9), pylonMat);
      cross.position.set(0, 14.8, 0);
      g.add(cross);
      root.add(g);
    }
  }

  // 6. RICH BIOME ARCHITECTURE & ORGANIC LUSH TREES
  if (track.id === 'cityhill') {
    // Colorful San-Francisco / Mediterranean hillside townhouses, cafes, awnings, leafy trees & bay yachts!
    const wallPalette = ['#ffd97d', '#ff9b85', '#8ce0ff', '#a8f0b8', '#ffd1a3', '#f5b8da', '#fff3d6'];
    const roofPalette = ['#ef4444', '#2563eb', '#f97316', '#0d9488', '#7c3aed'];
    const wallMats = wallPalette.map((c) => new T.MeshStandardMaterial({ map: makeBuildingFacadeTexture(c, false), roughness: 0.7 }));
    const roofMats = roofPalette.map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.55 }));
    const awningMat = new T.MeshStandardMaterial({ color: '#ff4757', roughness: 0.5 });

    for (let s = 18; s < spline.length - 40; s += 20) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        // Right side leaves open scenic bay vistas on alternating stretches!
        if (side > 0 && Math.sin(s * 0.011) > 0.15) continue;
        const w = 9 + rand() * 5;
        const h = 11 + rand() * 14;
        const d = 10 + rand() * 4;
        const dist = edgeX + 1.5 + w * 0.5 + rand() * 4;
        const bg = new T.Group();
        bg.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, h * 0.42 - 3.5);
        bg.rotation.y = fr.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);

        const body = new T.Mesh(new T.BoxGeometry(d, h, w), wallMats[Math.floor(rand() * wallMats.length)]);
        body.castShadow = false;
        body.receiveShadow = true;
        bg.add(body);

        const rMat = roofMats[Math.floor(rand() * roofMats.length)];
        if (rand() < 0.65) {
          const roof = new T.Mesh(new T.ConeGeometry(Math.max(w, d) * 0.72, 4.4, 4), rMat);
          roof.position.y = h * 0.5 + 2.1;
          roof.rotation.y = Math.PI / 4;
          bg.add(roof);
        } else {
          const parapet = new T.Mesh(new T.BoxGeometry(d + 0.6, 0.9, w + 0.6), rMat);
          parapet.position.y = h * 0.5 + 0.4;
          bg.add(parapet);
        }

        // Shop awning facing the sidewalk
        const awning = new T.Mesh(new T.BoxGeometry(d * 0.7, 0.45, 1.8), awningMat);
        awning.position.set(0, -h * 0.42 + 6.4, w * 0.5 + 0.8);
        awning.rotation.x = 0.25;
        bg.add(awning);

        root.add(bg);
      }
    }

    // Lush organic multi-puff leafy street trees along both sidewalks!
    const tTrunkGeo = new T.CylinderGeometry(0.26, 0.36, 4.2, 7);
    const leafGeo = new T.SphereGeometry(1.9, 10, 8);
    const tCount = 190;
    const tTrunks = new T.InstancedMesh(tTrunkGeo, new T.MeshStandardMaterial({ color: '#7c4d2c', roughness: 0.85 }), tCount);
    const tLeafA = new T.InstancedMesh(leafGeo, new T.MeshStandardMaterial({ color: '#2eb84d', roughness: 0.72 }), tCount);
    const tLeafB = new T.InstancedMesh(leafGeo, new T.MeshStandardMaterial({ color: '#5be065', roughness: 0.68 }), tCount);
    let ti = 0;
    for (let s = 14; s < spline.length - 20 && ti + 1 < tCount; s += 22) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const dist = edgeX - 1.3;
        const sc = 0.85 + rand() * 0.4;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 1.8 * sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        tTrunks.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 2.5 * sc);
        dummy.scale.set(sc * 1.1, sc * 0.92, sc * 1.1);
        dummy.updateMatrix();
        tLeafA.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 1.15 * sc).addScaledVector(fr.right, side * 0.45 * sc);
        dummy.scale.set(sc * 0.78, sc * 0.72, sc * 0.78);
        dummy.updateMatrix();
        tLeafB.setMatrixAt(ti, dummy.matrix);
        ti++;
      }
    }
    tTrunks.count = ti;
    tLeafA.count = ti;
    tLeafB.count = ti;
    root.add(tTrunks, tLeafA, tLeafB);

    // Colorful street festival overhead billboards & bay sailboats
    const bbLabels = [
      ['TURBO', '#ff4757', '#ff9f1c'],
      ['SKATE', '#0ea5e9', '#38f9d7'],
      ['RUSH!', '#8b5cf6', '#ec4899'],
    ];
    for (let i = 0; i < 6; i++) {
      const s = 220 + i * 330;
      const fr = spline.sample(s);
      const [lbl, cA, cB] = bbLabels[i % bbLabels.length];
      const bb = new T.Group();
      const side = i % 2 === 0 ? -1 : 1;
      bb.position.copy(fr.pos).addScaledVector(fr.right, side * (edgeX + 2.6));
      bb.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      const p1 = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 9, 8), poleMat);
      p1.position.y = 4.5;
      const sign = new T.Mesh(
        new T.BoxGeometry(7.2, 3.6, 0.35),
        new T.MeshStandardMaterial({ map: makeBillboardTexture(lbl, cA, cB), roughness: 0.4 }),
      );
      sign.position.y = 9.0;
      bb.add(p1, sign);
      root.add(bb);
    }

    // Sailboats on right turquoise bay
    const hullMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
    const sailMat = new T.MeshStandardMaterial({ color: '#ff4757', roughness: 0.45 });
    for (let s = 140; s < spline.length; s += 180) {
      const fr = spline.sample(s);
      const boat = new T.Group();
      boat.position.copy(fr.pos).addScaledVector(fr.right, edgeX + 46 + rand() * 45).addScaledVector(fr.up, -13.2);
      boat.rotation.y = rand() * Math.PI * 2;
      boat.add(new T.Mesh(new RoundedBoxGeometry(3.2, 1.2, 6.8, 2, 0.3), hullMat));
      const sl = new T.Mesh(new T.ConeGeometry(2.5, 7.0, 3), sailMat);
      sl.position.y = 4.0;
      boat.add(sl);
      root.add(boat);
    }
  } else if (track.id === 'alpine') {
    // Deep-planted lush 2-tier alpine pines + snow peaks + wooden Swiss chalets
    const trunkGeo = new T.CylinderGeometry(0.32, 0.55, 11.5, 7);
    const crownBotGeo = new T.ConeGeometry(2.6, 5.6, 7);
    const crownTopGeo = new T.ConeGeometry(1.85, 4.6, 7);
    const count = 260;
    const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: '#784829', roughness: 0.85 }), count);
    const crownsA = new T.InstancedMesh(crownBotGeo, new T.MeshStandardMaterial({ color: '#197f43', roughness: 0.72, flatShading: true }), count);
    const crownsB = new T.InstancedMesh(crownTopGeo, new T.MeshStandardMaterial({ color: '#2eb85c', roughness: 0.7, flatShading: true }), count);
    let ti = 0;
    for (let s = 12; s < spline.length + 30 && ti < count; s += 9) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        if (ti >= count) break;
        const dist = edgeX + 3.5 + rand() * 26;
        const frac = (dist - edgeX) / (100 - edgeX);
        const baseY = side < 0 ? -0.3 + frac * 30.3 - 4.8 : -0.3 + frac * -15.7 - 4.0;
        const sc = 0.9 + rand() * 0.85;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, baseY + 1.0 * sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 5.4 * sc);
        dummy.updateMatrix();
        crownsA.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 2.7 * sc);
        dummy.updateMatrix();
        crownsB.setMatrixAt(ti, dummy.matrix);
        ti++;
      }
    }
    trunks.count = ti;
    crownsA.count = ti;
    crownsB.count = ti;
    root.add(trunks, crownsA, crownsB);

    // Towering snow-capped Alpine peaks along both horizons
    const peakGeo = new T.ConeGeometry(34, 74, 6);
    const snowGeo = new T.ConeGeometry(15.0, 32, 6);
    const peakMat = new T.MeshStandardMaterial({ color: '#64748b', roughness: 0.9, flatShading: true });
    const snowMat = new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, flatShading: true });
    for (let s = 60; s < spline.length + 60; s += 130) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const dist = 95 + rand() * 48;
        const sc = 0.85 + rand() * 0.95;
        const p = new T.Group();
        p.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 16 * sc);
        p.scale.setScalar(sc);
        p.rotation.y = rand() * Math.PI;
        p.add(new T.Mesh(peakGeo, peakMat));
        const cap = new T.Mesh(snowGeo, snowMat);
        cap.position.y = 21.5;
        p.add(cap);
        root.add(p);
      }
    }

    // Wooden Alpine Chalets along the hillside
    const chaletMat = new T.MeshStandardMaterial({ map: makeBuildingFacadeTexture('#f2d6ae', false), roughness: 0.78 });
    const chaletRoof = new T.MeshStandardMaterial({ color: '#dc2626', roughness: 0.58 });
    for (let s = 90; s < spline.length - 100; s += 140) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 140) % 2 < 1 ? 1 : -1;
      const dist = edgeX + 7.5;
      const frac = (dist - edgeX) / (100 - edgeX);
      const yOff = side < 0 ? -0.3 + frac * 30.3 - 1.5 : -0.3 + frac * -15.7 - 1.2;
      const h = new T.Group();
      h.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, yOff);
      h.rotation.y = fr.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const box = new T.Mesh(new T.BoxGeometry(8.2, 6.2, 6.4), chaletMat);
      box.position.y = 2.6;
      const roof = new T.Mesh(new T.ConeGeometry(6.6, 3.8, 4), chaletRoof);
      roof.position.y = 7.5;
      roof.rotation.y = Math.PI / 4;
      h.add(box, roof);
      root.add(h);
    }
  } else if (track.id === 'canyon') {
    const spireGeo = new T.ConeGeometry(6.8, 28, 6);
    const spireMat = new T.MeshStandardMaterial({ color: '#c4492b', roughness: 0.85, flatShading: true });
    const count = 120;
    const spires = new T.InstancedMesh(spireGeo, spireMat, count);
    let si = 0;
    for (let s = 25; s < spline.length && si < count; s += 20) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = si % 2 === 0 ? -1 : 1;
      const dist = edgeX + 8 + rand() * 26;
      const sc = 0.75 + rand() * 1.15;
      dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 9 * sc);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.6), sc);
      dummy.updateMatrix();
      spires.setMatrixAt(si++, dummy.matrix);
    }
    spires.count = si;
    root.add(spires);

    const cacMat = new T.MeshStandardMaterial({ color: '#2ea043', roughness: 0.7 });
    for (let s = 35; s < spline.length; s += 32) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 32) % 2 < 1 ? -1 : 1;
      const cg = new T.Group();
      cg.position.copy(fr.pos).addScaledVector(fr.right, side * (edgeX + 3.5 + rand() * 7)).addScaledVector(fr.up, 2.0);
      const stem = new T.Mesh(new T.CylinderGeometry(0.48, 0.54, 5.2, 8), cacMat);
      const armL = new T.Mesh(new T.CylinderGeometry(0.34, 0.36, 2.0, 7), cacMat);
      armL.position.set(-0.9, 0.7, 0);
      armL.rotation.z = 0.42;
      const armR = new T.Mesh(new T.CylinderGeometry(0.34, 0.36, 1.7, 7), cacMat);
      armR.position.set(0.9, 0.1, 0);
      armR.rotation.z = -0.42;
      cg.add(stem, armL, armR);
      root.add(cg);
    }

    const archMat = new T.MeshStandardMaterial({ color: '#b84227', roughness: 0.85, flatShading: true });
    for (const s of [360, 920, 1740]) {
      const fr = spline.sample(s);
      const arch = new T.Mesh(new T.TorusGeometry(edgeX + 4.5, 3.0, 7, 18, Math.PI), archMat);
      arch.position.copy(fr.pos);
      arch.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(arch);
    }
  } else {
    // Neon Metropolis: glowing speed rings + dense illuminated skyscrapers + holo billboards!
    const ringMatA = new T.MeshBasicMaterial({ color: '#00f5ff' });
    const ringMatB = new T.MeshBasicMaterial({ color: '#ff2e93' });
    for (let s = 90; s < spline.length - 80; s += 115) {
      if (spline.isInTunnel(s)) continue;
      const fr = spline.sample(s);
      const hoop = new T.Mesh(
        new T.TorusGeometry(edgeX + 0.6, 0.34, 8, 24, Math.PI),
        (s / 115) % 2 < 1 ? ringMatA : ringMatB,
      );
      hoop.position.copy(fr.pos);
      hoop.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(hoop);
    }

    const winTex = makeBuildingFacadeTexture('#141232', true);
    const bMat = new T.MeshStandardMaterial({
      map: winTex,
      emissiveMap: winTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      roughness: 0.35,
    });
    const count = 160;
    const towers = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bMat, count);
    let bi = 0;
    for (let s = 18; s < spline.length && bi < count; s += 17) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        if (bi >= count) break;
        const w = 9 + rand() * 8;
        const h = 24 + rand() * 44;
        const d = 9 + rand() * 8;
        const dist = edgeX + 6 + rand() * 22;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, h * 0.35 - 6);
        dummy.rotation.set(0, fr.yaw, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        towers.setMatrixAt(bi++, dummy.matrix);
      }
    }
    towers.count = bi;
    root.add(towers);

    const bbLabels = [
      ['NEON', '#ff2e93', '#7c3aed'],
      ['TURBO', '#00f5ff', '#2563eb'],
    ];
    for (let i = 0; i < 8; i++) {
      const s = 170 + i * 280;
      const fr = spline.sample(s);
      const [lbl, cA, cB] = bbLabels[i % 2];
      const side = i % 2 === 0 ? -1 : 1;
      const sign = new T.Mesh(
        new T.BoxGeometry(8.5, 4.2, 0.3),
        new T.MeshBasicMaterial({ map: makeBillboardTexture(lbl, cA, cB) }),
      );
      sign.position.copy(fr.pos).addScaledVector(fr.right, side * (edgeX + 4.5)).addScaledVector(fr.up, 11);
      sign.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(sign);
    }
  }

  // 7. START ARCH, FINISH ARCH & MID-TRACK SPONSOR GATES
  const checkerTex = makeCheckerTexture();
  root.add(buildArch(spline, 0, 'start', theme, checkerTex));
  root.add(buildArch(spline, spline.length, 'finish', theme, checkerTex));
  for (let s = 380; s < spline.length - 220; s += 380) {
    if (!spline.isInTunnel(s)) root.add(buildArch(spline, s, 'gate', theme, checkerTex));
  }

  // 8. WIDE MEGA-RAMPS (5.4m wide across our 5 generous lanes!)
  const lanes = [-7.8, -3.9, 0, 3.9, 7.8];
  const rampTex = makeRampTexture();
  rampTex.wrapS = T.ClampToEdgeWrapping;
  rampTex.wrapT = T.RepeatWrapping;
  const rampMat = new T.MeshStandardMaterial({ map: rampTex, roughness: 0.36 });
  const rampSideMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
  const rampShape = new T.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(8.4, 0);
  rampShape.lineTo(8.4, 2.05);
  rampShape.closePath();
  const rampGeo = new T.ExtrudeGeometry(rampShape, { depth: 5.4, bevelEnabled: false });
  rampGeo.translate(-4.2, 0, -2.7);
  rampGeo.rotateY(Math.PI / 2);
  // Crisp planar UVs so orange-and-yellow chevrons span the entire sloped ramp deck!
  const rPos = rampGeo.attributes.position;
  const rUv = rampGeo.attributes.uv;
  for (let i = 0; i < rPos.count; i++) {
    rUv.setXY(i, (rPos.getX(i) + 2.7) / 5.4, (rPos.getZ(i) + 4.2) / 4.2);
  }
  rUv.needsUpdate = true;

  const ramps = [];
  const rampGap = (spline.length - 240) / track.rampCount;
  for (let i = 0; i < track.rampCount; i++) {
    const s = 140 + i * rampGap + (rand() - 0.5) * 30;
    const x = lanes[Math.floor(rand() * lanes.length)];
    const fr = spline.sample(s);
    const mesh = new T.Mesh(rampGeo, [rampSideMat, rampMat]);
    mesh.position.copy(fr.pos).addScaledVector(fr.right, x);
    mesh.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    mesh.castShadow = true;
    root.add(mesh);
    ramps.push({ s, x, halfW: 2.75, halfL: 4.2, height: 2.05 });
  }

  // 9. WIDE TURBO BOOST PADS
  const boostTex = makeBoostTexture(theme.night);
  const boostMat = new T.MeshBasicMaterial({ map: boostTex, polygonOffset: true, polygonOffsetFactor: -2 });
  const boostGeo = new T.PlaneGeometry(4.0, 9.5).rotateX(-Math.PI / 2);
  const boosts = [];
  const boostGap = (spline.length - 220) / track.boostCount;
  for (let i = 0; i < track.boostCount; i++) {
    const s = 95 + i * boostGap + (rand() - 0.5) * 26;
    const x = lanes[Math.floor(rand() * lanes.length)];
    const fr = spline.sample(s);
    const m = new T.Mesh(boostGeo, boostMat);
    m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.06);
    m.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    root.add(m);
    boosts.push({ s, x, halfW: 2.1, halfL: 4.75, cooldown: 0 });
  }

  // 10. GOLDEN SPINNING COINS (sweeping racing arcs + soaring ramp arcs!)
  const coinGeo = new T.CylinderGeometry(0.6, 0.6, 0.16, 16).rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({
    color: '#ffd43b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.48,
    metalness: 0.65,
    roughness: 0.2,
  });
  const coins = [];
  const addCoin = (s, x, yOff) => {
    const fr = spline.sample(s);
    const m = new T.Mesh(coinGeo, coinMat);
    m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, yOff);
    root.add(m);
    coins.push({ mesh: m, s, x, yOff, collected: false });
  };

  for (const r of ramps) {
    for (let k = 0; k < 5; k++) {
      const ds = 4.2 + k * 4.8;
      const arcY = 2.6 + Math.sin(((k + 0.5) / 5) * Math.PI) * 3.5;
      addCoin(r.s + ds, r.x, arcY);
    }
  }
  for (let s = 70; s < spline.length - 80; s += 78) {
    const lane = lanes[Math.floor(rand() * lanes.length)];
    for (let k = 0; k < 5; k++) addCoin(s + k * 5.2, lane, 1.05);
  }

  // 11. DESTRUCTIBLE 3D PHYSICS PROPS (Cones, Stacked 3-Crate Pyramids, Barrels, Striped Roadblocks)
  const coneGeo = new T.ConeGeometry(0.45, 1.12, 10);
  const coneMat = new T.MeshStandardMaterial({ color: '#ff5e1a', roughness: 0.42 });
  const crateGeo = new T.BoxGeometry(1.25, 1.25, 1.25);
  const crateMat = new T.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.78 });
  const barrelGeo = new T.CylinderGeometry(0.5, 0.5, 1.32, 12);
  const barrelMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.38, metalness: 0.3 });
  const barrierGeo = new RoundedBoxGeometry(3.4, 1.15, 0.6, 2, 0.08);
  const barrierMat = new T.MeshStandardMaterial({ map: checkerTex, color: '#ffcf33', roughness: 0.5 });

  const props = [];
  const clusterGap = (spline.length - 200) / track.destructibleClusters;
  for (let i = 0; i < track.destructibleClusters; i++) {
    const baseS = 105 + i * clusterGap + (rand() - 0.5) * 18;
    if (ramps.some((r) => Math.abs(r.s - baseS) < 24)) continue;
    const lane = lanes[Math.floor(rand() * lanes.length)];
    const roll = rand();

    if (roll < 0.34) {
      for (let k = 0; k < 4; k++) {
        const s = baseS + k * 2.8;
        const x = lane + (k - 1.5) * 0.45;
        const fr = spline.sample(s);
        const m = new T.Mesh(coneGeo, coneMat);
        m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.56);
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s, x, type: 'cone', radius: 0.68, heavy: false, hit: false, color: '#ff5e1a' });
      }
    } else if (roll < 0.68) {
      // 3-Crate Pyramid Stack (smashes dramatically in 3 directions!)
      const fr = spline.sample(baseS);
      const q = new T.Quaternion().setFromRotationMatrix(spline.frameMatrix(baseS));
      for (const [dx, dy] of [
        [-0.7, 0.63],
        [0.7, 0.63],
        [0, 1.88],
      ]) {
        const m = new T.Mesh(crateGeo, crateMat);
        m.position.copy(fr.pos).addScaledVector(fr.right, lane + dx).addScaledVector(fr.up, dy);
        m.quaternion.copy(q);
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s: baseS, x: lane + dx, type: 'crate', radius: 0.9, heavy: false, hit: false, color: '#df8f3c' });
      }
    } else if (roll < 0.86) {
      const fr = spline.sample(baseS);
      for (const dx of [-0.65, 0.65, 0]) {
        const s = baseS + (dx === 0 ? 1.2 : 0);
        const f2 = spline.sample(s);
        const m = new T.Mesh(barrelGeo, barrelMat);
        m.position.copy(f2.pos).addScaledVector(f2.right, lane + dx).addScaledVector(f2.up, 0.66);
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s, x: lane + dx, type: 'barrel', radius: 0.78, heavy: false, hit: false, color: '#ef4444' });
      }
    } else {
      const fr = spline.sample(baseS);
      const m = new T.Mesh(barrierGeo, barrierMat);
      m.position.copy(fr.pos).addScaledVector(fr.right, lane).addScaledVector(fr.up, 0.58);
      m.quaternion.setFromRotationMatrix(spline.frameMatrix(baseS));
      m.castShadow = true;
      root.add(m);
      props.push({ mesh: m, s: baseS, x: lane, type: 'barrier', radius: 1.75, heavy: true, hit: false, color: '#ffcf33' });
    }
  }

  // 12. MOVING 3D TRAFFIC VEHICLES ACROSS THE 5 WIDE LANES
  const trafficColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#a855f7'];
  const traffic = [];
  const trafficGap = (spline.length - 300) / track.trafficCount;
  for (let i = 0; i < track.trafficCount; i++) {
    const s = 160 + i * trafficGap + rand() * 35;
    const lane = lanes[i % lanes.length];
    const type = i % 6 === 0 ? 'bus' : i % 5 === 0 ? 'truck' : i % 3 === 0 ? 'van' : i % 2 === 0 ? 'taxi' : 'sedan';
    const col = type === 'taxi' ? '#ffc821' : trafficColors[i % trafficColors.length];
    const veh = buildTrafficVehicle(type, col);
    root.add(veh.mesh);
    traffic.push({
      ...veh,
      type,
      s,
      x: lane,
      speed: type === 'bus' ? 19 : type === 'truck' ? 21 : 24 + rand() * 8,
      nearMissed: false,
      hitCooldown: 0,
    });
  }

  return {
    root,
    skyDome,
    sun,
    boostTex,
    oceanTex,
    ramps,
    boosts,
    coins,
    props,
    traffic,
  };
}
