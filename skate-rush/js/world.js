import * as T from '../vendor/three/three.module.min.js?v=38bfc491';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=38bfc491';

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
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich asphalt base
  ctx.fillStyle = theme.roadColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  ctx.fillStyle = theme.night ? 'rgba(140,180,255,0.06)' : 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 650; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    ctx.fillRect(x, y, 2, 4);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 450; i++) {
    const x = (i * 131 + 23) % 512;
    const y = (i * 79 + 11) % 512;
    ctx.fillRect(x, y, 3, 5);
  }

  // Alternating racing rumble-strip curbs on both edges
  const curbW = 36;
  for (let y = 0; y < 512; y += 64) {
    const odd = (y / 64) % 2 === 0;
    ctx.fillStyle = odd ? theme.curbA : theme.curbB;
    ctx.fillRect(0, y, curbW, 64);
    ctx.fillRect(512 - curbW, y, curbW, 64);
  }

  // Crisp inner shoulder lines
  ctx.fillStyle = theme.night ? '#00f5ff' : '#fff8dc';
  ctx.fillRect(curbW + 8, 0, 7, 512);
  ctx.fillRect(512 - curbW - 15, 0, 7, 512);

  // 3-lane dashed dividers
  ctx.fillStyle = theme.stripeColor;
  for (const lx of [182, 330]) {
    for (let y = 16; y < 512; y += 128) {
      ctx.fillRect(lx - 4, y, 8, 66);
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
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
    for (let i = 0; i < 42; i++) {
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
  ctx.fillStyle = '#ff6b00';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffe047';
  for (let y = -64; y < 192; y += 36) {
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
  ctx.fillStyle = '#d98a3c';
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

function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141232';
  ctx.fillRect(0, 0, 128, 256);
  const cols = ['#00f5ff', '#ff2e93', '#ffe066', '#a855f7'];
  for (let y = 10; y < 248; y += 22) {
    for (let x = 10; x < 118; x += 22) {
      if ((x * 7 + y * 13) % 5 === 0) continue;
      ctx.fillStyle = cols[(x + y) % cols.length];
      ctx.fillRect(x, y, 13, 12);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeOceanTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0891c7';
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
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 30; i++) {
    ctx.fillRect((i * 71) % 256, (i * 47) % 256, 14, 3);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(16, 120);
  return tex;
}

function buildRibbon(spline, sampleStep, halfWLeft, halfWRight, yOffset, uvScale = 0.08) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const totalSteps = Math.floor((spline.maxS - spline.minS) / sampleStep);
  const v = new T.Vector3();

  for (let i = 0; i <= totalSteps; i++) {
    const s = spline.minS + i * sampleStep;
    const fr = spline.sample(s);

    v.copy(fr.pos).addScaledVector(fr.right, -halfWLeft).addScaledVector(fr.up, yOffset);
    positions.push(v.x, v.y, v.z);
    uvs.push(0, s * uvScale);

    v.copy(fr.pos).addScaledVector(fr.right, halfWRight).addScaledVector(fr.up, yOffset);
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

function buildTerrainStrip(spline, side, innerX, outerX, innerY, outerY, jitter, rand) {
  const sampleStep = 10;
  const positions = [];
  const colors = [];
  const indices = [];
  const totalSteps = Math.floor((spline.maxS - spline.minS) / sampleStep);
  const v = new T.Vector3();
  const cInner = new T.Color(spline.config.theme.grassA);
  const cOuter = new T.Color(spline.config.theme.rockColor);
  const cSnow = new T.Color(spline.config.theme.snowColor);
  const cMix = new T.Color();

  for (let i = 0; i <= totalSteps; i++) {
    const s = spline.minS + i * sampleStep;
    const fr = spline.sample(s);
    const onBridge = spline.isOnBridge(s);
    const bridgeDip = onBridge ? -12 : 0;

    // 3 cross-section vertices: road shoulder -> mid ridge -> far peak/valley
    const pts = [
      [innerX * side, innerY + bridgeDip * 0.4, cInner],
      [(innerX + (outerX - innerX) * 0.36) * side, innerY + (outerY - innerY) * 0.35 + bridgeDip + (rand() - 0.5) * jitter * 0.5, cInner],
      [outerX * side, outerY + bridgeDip + Math.sin(s * 0.032 + side) * jitter, outerY > 14 ? cSnow : cOuter],
    ];

    for (let k = 0; k < 3; k++) {
      const [lx, ly, col] = pts[k];
      v.copy(fr.pos).addScaledVector(fr.right, lx).addScaledVector(fr.up, ly);
      positions.push(v.x, v.y, v.z);
      cMix.copy(col);
      colors.push(cMix.r, cMix.g, cMix.b);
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
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTrafficVehicle(type, colorHex) {
  const g = new T.Group();
  const bodyMat = new T.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const darkMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
  const glassMat = new T.MeshStandardMaterial({ color: '#274c6b', roughness: 0.18, metalness: 0.45 });
  const headMat = new T.MeshStandardMaterial({ color: '#fff8c5', emissive: '#ffe066', emissiveIntensity: 1.4 });
  const tailMat = new T.MeshStandardMaterial({ color: '#ff3b5c', emissive: '#ff1f4b', emissiveIntensity: 1.6 });
  const wheelGeo = new T.CylinderGeometry(0.4, 0.4, 0.3, 14).rotateZ(Math.PI / 2);

  let length = 4.4;
  let width = 2.05;
  let height = 1.65;

  if (type === 'bus') {
    length = 7.4;
    width = 2.35;
    height = 2.85;
    const body = new T.Mesh(new RoundedBoxGeometry(width, 2.2, length, 2, 0.2), bodyMat);
    body.position.y = 1.5;
    body.castShadow = true;
    g.add(body);
    const stripe = new T.Mesh(new T.BoxGeometry(width + 0.04, 0.34, length - 0.1), new T.MeshStandardMaterial({ color: '#ffffff' }));
    stripe.position.y = 1.15;
    g.add(stripe);
    const win = new T.Mesh(new T.BoxGeometry(width + 0.05, 0.72, length - 0.6), glassMat);
    win.position.y = 1.88;
    g.add(win);
  } else if (type === 'van') {
    length = 4.9;
    width = 2.15;
    height = 2.1;
    const body = new T.Mesh(new RoundedBoxGeometry(width, 1.55, length, 2, 0.24), bodyMat);
    body.position.y = 1.16;
    body.castShadow = true;
    g.add(body);
    const roof = new T.Mesh(new RoundedBoxGeometry(width - 0.16, 0.24, length - 0.4, 2, 0.1), new T.MeshStandardMaterial({ color: '#fff8e6' }));
    roof.position.y = 1.98;
    g.add(roof);
    const win = new T.Mesh(new T.BoxGeometry(width + 0.04, 0.56, length - 0.9), glassMat);
    win.position.y = 1.45;
    g.add(win);
  } else {
    // Sport sedan / coupe
    const chassis = new T.Mesh(new RoundedBoxGeometry(width, 0.76, length, 2, 0.18), bodyMat);
    chassis.position.y = 0.72;
    chassis.castShadow = true;
    g.add(chassis);
    const cabin = new T.Mesh(new RoundedBoxGeometry(width - 0.28, 0.64, length * 0.52, 2, 0.2), glassMat);
    cabin.position.set(0, 1.32, 0.15);
    cabin.castShadow = true;
    g.add(cabin);
    const roof = new T.Mesh(new RoundedBoxGeometry(width - 0.44, 0.14, length * 0.42, 2, 0.06), bodyMat);
    roof.position.set(0, 1.65, 0.18);
    g.add(roof);
  }

  // Headlights (-Z forward) & taillights (+Z rear)
  for (const sx of [-width * 0.34, width * 0.34]) {
    const hl = new T.Mesh(new T.BoxGeometry(0.36, 0.2, 0.08), headMat);
    hl.position.set(sx, 0.8, -length * 0.5 - 0.01);
    g.add(hl);
    const tl = new T.Mesh(new T.BoxGeometry(0.42, 0.2, 0.08), tailMat);
    tl.position.set(sx, 0.82, length * 0.5 + 0.01);
    g.add(tl);
  }

  const wheels = [];
  const wz = type === 'bus' ? [-2.3, 2.3] : [-length * 0.31, length * 0.31];
  for (const sx of [-width * 0.48, width * 0.48]) {
    for (const z of wz) {
      const w = new T.Mesh(wheelGeo, darkMat);
      w.position.set(sx, 0.4, z);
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
  const mat = spline.frameMatrix(s);
  g.quaternion.setFromRotationMatrix(mat);

  const hw = spline.halfWidth + 0.85;
  const pillarCol = titleType === 'finish' ? '#ff9f1c' : titleType === 'start' ? '#06d6a0' : theme.accent;
  const pillarMat = new T.MeshStandardMaterial({
    color: pillarCol,
    roughness: 0.35,
    emissive: theme.night ? pillarCol : '#000000',
    emissiveIntensity: theme.night ? 0.6 : 0,
  });

  for (const sx of [-hw, hw]) {
    const p = new T.Mesh(new RoundedBoxGeometry(0.95, 7.6, 0.95, 2, 0.14), pillarMat);
    p.position.set(sx, 3.8, 0);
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

  const beam = new T.Mesh(new RoundedBoxGeometry(hw * 2 + 1.3, 1.55, 1.05, 2, 0.15), beamMat);
  beam.position.set(0, 7.2, 0);
  beam.castShadow = true;
  g.add(beam);

  if (titleType === 'start' || titleType === 'finish') {
    // Checkered line painted onto road right below arch
    const line = new T.Mesh(
      new T.PlaneGeometry(spline.width - 1.2, 2.2).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: checkerTex }),
    );
    line.position.set(0, 0.05, 0);
    g.add(line);
  }

  return g;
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

export function buildWorld(scene, spline) {
  const track = spline.config;
  const theme = track.theme;
  const rand = makeRng(`world:${track.id}`);
  const root = new T.Group();
  scene.add(root);

  // Sky dome that follows camera
  const skyTex = makeSkyTexture(theme);
  const skyDome = new T.Mesh(
    new T.SphereGeometry(480, 24, 16),
    new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false }),
  );
  scene.add(skyDome);

  // Bright stylized Sun / Neon Moon inside sky
  const sunOrb = new T.Mesh(
    new T.SphereGeometry(24, 18, 14),
    new T.MeshBasicMaterial({ color: theme.night ? '#f0abfc' : '#fff7cc', fog: false }),
  );
  skyDome.add(sunOrb);
  sunOrb.position.set(-140, 170, -280);

  // Volumetric fluffy 3D clouds (for daytime biomes)
  if (!theme.night) {
    const cloudMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.82, fog: false });
    const cloudGeo = new T.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 22; i++) {
      const cg = new T.Group();
      const ang = (i / 22) * Math.PI * 2;
      const dist = 210 + rand() * 140;
      cg.position.set(Math.cos(ang) * dist, 95 + rand() * 90, Math.sin(ang) * dist);
      for (let p = 0; p < 3; p++) {
        const puff = new T.Mesh(cloudGeo, cloudMat);
        puff.position.set((p - 1) * 14, (p === 1 ? 4 : 0), (rand() - 0.5) * 6);
        puff.scale.set(16 + rand() * 8, 9 + rand() * 4, 11 + rand() * 5);
        cg.add(puff);
      }
      skyDome.add(cg);
    }
  }

  // Lighting tuned for rich, saturated 3D diorama colors
  const hemi = new T.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.night ? 0.85 : 0.92);
  scene.add(hemi);

  const sun = new T.DirectionalLight(theme.sunColor, theme.night ? 0.9 : 1.38);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 5, far: 160 });
  scene.add(sun);
  scene.add(sun.target);

  const fill = new T.DirectionalLight(theme.night ? '#00f5ff' : '#93e2ff', theme.night ? 0.65 : 0.42);
  fill.position.set(30, 20, 40);
  scene.add(fill);

  scene.fog = new T.Fog(theme.fogColor, 95, 360);

  // 1. Continuous 3D Road Surface + Thick Deck Underside
  const roadTex = makeRoadTexture(theme);
  const roadGeo = buildRibbon(spline, 4, spline.halfWidth, spline.halfWidth, 0.0, 0.06);
  const roadMesh = new T.Mesh(
    roadGeo,
    new T.MeshStandardMaterial({ map: roadTex, roughness: 0.72, metalness: 0.05 }),
  );
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Thick roadside skirt / barrier curb on both edges
  const curbGeoL = buildRibbon(spline, 6, spline.halfWidth + 0.9, -spline.halfWidth + 0.05, -0.35, 0.04);
  const curbGeoR = buildRibbon(spline, 6, -spline.halfWidth + 0.05, spline.halfWidth + 0.9, -0.35, 0.04);
  const curbMat = new T.MeshStandardMaterial({ color: theme.guardColor, roughness: 0.65 });
  root.add(new T.Mesh(curbGeoL, curbMat));
  root.add(new T.Mesh(curbGeoR, curbMat));

  // Solid vertical highway guardrails along both sides
  const railMat = new T.MeshStandardMaterial({
    color: theme.guardColor,
    roughness: 0.35,
    metalness: 0.2,
    emissive: theme.night ? theme.curbB : '#000000',
    emissiveIntensity: theme.night ? 0.75 : 0,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const wallGeo = buildVerticalWall(spline, side, spline.halfWidth + 0.32, 0.56, 0.96, 6);
    root.add(new T.Mesh(wallGeo, railMat));
  }

  // 2. Sweeping 3D Terrain Cliffs / Ocean Valley on Left & Right
  const terrainMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    flatShading: true,
  });

  let oceanTex = null;
  if (track.id === 'coast') {
    // Left side: sparkling animated turquoise ocean! Right side: sunny sandy cliffs!
    oceanTex = makeOceanTexture();
    const oceanGeo = buildRibbon(spline, 10, 120, -spline.halfWidth - 1, -6.5, 0.012);
    const oceanMesh = new T.Mesh(
      oceanGeo,
      new T.MeshStandardMaterial({ map: oceanTex, roughness: 0.25, metalness: 0.12 }),
    );
    root.add(oceanMesh);

    const cliffR = buildTerrainStrip(spline, 1, spline.halfWidth + 0.8, 72, -0.4, 24, 9, rand);
    root.add(new T.Mesh(cliffR, terrainMat));
  } else if (track.id === 'canyon') {
    const cliffL = buildTerrainStrip(spline, -1, spline.halfWidth + 0.8, 78, -0.5, 28, 12, rand);
    const cliffR = buildTerrainStrip(spline, 1, spline.halfWidth + 0.8, 78, -0.5, 22, 11, rand);
    root.add(new T.Mesh(cliffL, terrainMat));
    root.add(new T.Mesh(cliffR, terrainMat));
  } else if (track.id === 'neon') {
    const floorL = buildTerrainStrip(spline, -1, spline.halfWidth + 0.8, 90, -1.0, -8, 2, rand);
    const floorR = buildTerrainStrip(spline, 1, spline.halfWidth + 0.8, 90, -1.0, -8, 2, rand);
    root.add(new T.Mesh(floorL, terrainMat));
    root.add(new T.Mesh(floorR, terrainMat));
  } else {
    // Alpine peaks & green valley slopes
    const slopeL = buildTerrainStrip(spline, -1, spline.halfWidth + 0.8, 86, -0.4, 30, 10, rand);
    const slopeR = buildTerrainStrip(spline, 1, spline.halfWidth + 0.8, 86, -0.4, -14, 7, rand);
    root.add(new T.Mesh(slopeL, terrainMat));
    root.add(new T.Mesh(slopeR, terrainMat));
  }

  // 3. Scenic Bridges & Tunnels
  const tunnelMat = new T.MeshStandardMaterial({
    color: theme.night ? '#1a1440' : '#576270',
    roughness: 0.78,
    side: T.DoubleSide,
  });
  const tunnelLightMat = new T.MeshBasicMaterial({ color: theme.night ? '#00f5ff' : '#ffe885' });
  for (const tun of spline.tunnels) {
    for (let s = tun.start; s < tun.end; s += 16) {
      const fr = spline.sample(s);
      const arch = new T.Group();
      arch.position.copy(fr.pos);
      arch.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      const shell = new T.Mesh(
        new T.CylinderGeometry(spline.halfWidth + 1.2, spline.halfWidth + 1.2, 16.6, 14, 1, true, 0, Math.PI),
        tunnelMat,
      );
      shell.rotation.z = Math.PI / 2;
      shell.rotation.y = Math.PI / 2;
      arch.add(shell);

      const stripL = new T.Mesh(new T.BoxGeometry(0.4, 0.25, 10), tunnelLightMat);
      stripL.position.set(0, spline.halfWidth + 0.55, 0);
      arch.add(stripL);
      root.add(arch);
    }
  }

  // Bridge piers & red suspension pylons
  const pierMat = new T.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 });
  const pylonMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 });
  for (const br of spline.bridges) {
    for (let s = br.start; s <= br.end; s += 36) {
      const fr = spline.sample(s);
      const g = new T.Group();
      g.position.copy(fr.pos);
      g.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      for (const sx of [-spline.halfWidth - 0.8, spline.halfWidth + 0.8]) {
        const pier = new T.Mesh(new T.BoxGeometry(1.1, 18, 1.4), pierMat);
        pier.position.set(sx, -9, 0);
        g.add(pier);
        const tower = new T.Mesh(new T.BoxGeometry(0.65, 10.5, 0.75), pylonMat);
        tower.position.set(sx, 5.2, 0);
        g.add(tower);
      }
      const cross = new T.Mesh(new T.BoxGeometry(spline.width + 2.4, 0.7, 0.65), pylonMat);
      cross.position.set(0, 9.8, 0);
      g.add(cross);
      root.add(g);
    }
  }

  // 4. Instanced Biome Scenery (Trees, Peaks, Skyscrapers, Palms, Cacti, Guard Posts)
  const dummy = new T.Object3D();
  const postMat = new T.MeshStandardMaterial({ color: theme.curbA, roughness: 0.5 });
  const postCount = Math.floor(spline.length / 18) * 2;
  const postInst = new T.InstancedMesh(new T.BoxGeometry(0.28, 1.15, 0.28), postMat, postCount);
  let pi = 0;
  for (let s = 0; s < spline.length && pi + 1 < postCount; s += 18) {
    const fr = spline.sample(s);
    for (const side of [-1, 1]) {
      dummy.position.copy(fr.pos).addScaledVector(fr.right, side * (spline.halfWidth + 0.35)).addScaledVector(fr.up, 0.55);
      dummy.rotation.set(0, fr.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(pi++, dummy.matrix);
    }
  }
  postInst.count = pi;
  root.add(postInst);

  // Curve warning chevron signs along sharp turns!
  const chevTex = makeChevronSignTexture();
  const chevMat = new T.MeshStandardMaterial({ map: chevTex, roughness: 0.4 });
  const chevPoleMat = new T.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
  for (let s = 55; s < spline.length - 60; s += 26) {
    if (spline.isInTunnel(s)) continue;
    const fr = spline.sample(s);
    if (Math.abs(fr.curvature) < 0.0045) continue;
    const outerSide = fr.curvature > 0 ? -1 : 1;
    const signG = new T.Group();
    signG.position.copy(fr.pos).addScaledVector(fr.right, outerSide * (spline.halfWidth + 1.15));
    signG.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 2.3, 6), chevPoleMat);
    pole.position.y = 1.15;
    const board = new T.Mesh(new T.BoxGeometry(1.15, 1.15, 0.12), chevMat);
    board.position.y = 2.25;
    if (outerSide > 0) board.rotation.y = Math.PI;
    signG.add(pole, board);
    root.add(signG);
  }

  if (track.id === 'alpine') {
    // Multi-tiered lush alpine pines planted deeply into the slopes (never floating!)
    const trunkGeo = new T.CylinderGeometry(0.32, 0.52, 10.5, 7);
    const crownBotGeo = new T.ConeGeometry(2.45, 5.2, 7);
    const crownTopGeo = new T.ConeGeometry(1.75, 4.4, 7);
    const count = 240;
    const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: '#784829', roughness: 0.85 }), count);
    const crownsA = new T.InstancedMesh(crownBotGeo, new T.MeshStandardMaterial({ color: '#197f43', roughness: 0.72, flatShading: true }), count);
    const crownsB = new T.InstancedMesh(crownTopGeo, new T.MeshStandardMaterial({ color: '#27a859', roughness: 0.7, flatShading: true }), count);
    let ti = 0;
    for (let s = 12; s < spline.length + 30 && ti < count; s += 9) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        if (ti >= count) break;
        const dist = spline.halfWidth + 4.2 + rand() * 24;
        const frac = (dist - (spline.halfWidth + 0.8)) / (86 - (spline.halfWidth + 0.8));
        const baseY = side < 0 ? -0.4 + frac * 30.4 - 4.4 : -0.4 + frac * -13.6 - 3.6;
        const sc = 0.85 + rand() * 0.85;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, baseY + 1.0 * sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 5.2 * sc);
        dummy.updateMatrix();
        crownsA.setMatrixAt(ti, dummy.matrix);

        dummy.position.addScaledVector(fr.up, 2.5 * sc);
        dummy.updateMatrix();
        crownsB.setMatrixAt(ti, dummy.matrix);
        ti++;
      }
    }
    trunks.count = ti;
    crownsA.count = ti;
    crownsB.count = ti;
    root.add(trunks, crownsA, crownsB);

    // Towering snow-capped Alpine peaks along the horizon
    const peakGeo = new T.ConeGeometry(28, 62, 6);
    const snowGeo = new T.ConeGeometry(12.2, 26, 6);
    const peakMat = new T.MeshStandardMaterial({ color: '#64748b', roughness: 0.9, flatShading: true });
    const snowMat = new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, flatShading: true });
    for (let s = 60; s < spline.length + 60; s += 140) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const dist = 85 + rand() * 45;
        const sc = 0.85 + rand() * 0.9;
        const p = new T.Group();
        p.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 12 * sc);
        p.scale.setScalar(sc);
        p.rotation.y = rand() * Math.PI;
        p.add(new T.Mesh(peakGeo, peakMat));
        const cap = new T.Mesh(snowGeo, snowMat);
        cap.position.y = 18.2;
        p.add(cap);
        root.add(p);
      }
    }

    // Cozy colorful Alpine chalets beside the road
    const chaletWall = new T.MeshStandardMaterial({ color: '#f5e1c0', roughness: 0.75 });
    const chaletRoof = new T.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 });
    const chaletWin = new T.MeshBasicMaterial({ color: '#ffe885' });
    for (let s = 130; s < spline.length - 120; s += 190) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 190) % 2 < 1 ? 1 : -1;
      const dist = spline.halfWidth + 8.5;
      const frac = (dist - (spline.halfWidth + 0.8)) / (86 - (spline.halfWidth + 0.8));
      const yOff = side < 0 ? -0.4 + frac * 30.4 - 1.2 : -0.4 + frac * -13.6 - 1.0;
      const h = new T.Group();
      h.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, yOff);
      h.rotation.y = fr.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const box = new T.Mesh(new T.BoxGeometry(5.5, 4.2, 4.4), chaletWall);
      box.position.y = 1.6;
      const roof = new T.Mesh(new T.ConeGeometry(4.6, 2.8, 4), chaletRoof);
      roof.position.y = 5.0;
      roof.rotation.y = Math.PI / 4;
      const w1 = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 0.2), chaletWin);
      w1.position.set(-1.3, 2.1, 2.2);
      const w2 = w1.clone();
      w2.position.x = 1.3;
      h.add(box, roof, w1, w2);
      root.add(h);
    }
  } else if (track.id === 'canyon') {
    // Giant red-rock spires + natural stone arches + saguaro cacti
    const spireGeo = new T.ConeGeometry(5.5, 22, 6);
    const spireMat = new T.MeshStandardMaterial({ color: '#c4492b', roughness: 0.85, flatShading: true });
    const count = 110;
    const spires = new T.InstancedMesh(spireGeo, spireMat, count);
    let si = 0;
    for (let s = 30; s < spline.length && si < count; s += 22) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = si % 2 === 0 ? -1 : 1;
      const dist = spline.halfWidth + 8 + rand() * 24;
      const sc = 0.7 + rand() * 1.1;
      dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 7 * sc);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.6), sc);
      dummy.updateMatrix();
      spires.setMatrixAt(si++, dummy.matrix);
    }
    spires.count = si;
    root.add(spires);

    // Bright green desert cacti along the canyon road shoulders
    const cacMat = new T.MeshStandardMaterial({ color: '#2ea043', roughness: 0.7 });
    for (let s = 40; s < spline.length; s += 38) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 38) % 2 < 1 ? -1 : 1;
      const cg = new T.Group();
      cg.position.copy(fr.pos).addScaledVector(fr.right, side * (spline.halfWidth + 4 + rand() * 6)).addScaledVector(fr.up, 1.5);
      const stem = new T.Mesh(new T.CylinderGeometry(0.45, 0.5, 4.6, 8), cacMat);
      const armL = new T.Mesh(new T.CylinderGeometry(0.32, 0.35, 1.8, 7), cacMat);
      armL.position.set(-0.85, 0.6, 0);
      armL.rotation.z = 0.4;
      const armR = new T.Mesh(new T.CylinderGeometry(0.32, 0.35, 1.6, 7), cacMat);
      armR.position.set(0.85, 0.1, 0);
      armR.rotation.z = -0.4;
      cg.add(stem, armL, armR);
      root.add(cg);
    }

    // Scenic natural red-rock canyon arches over the road!
    const archMat = new T.MeshStandardMaterial({ color: '#b84227', roughness: 0.85, flatShading: true });
    for (const s of [360, 880, 1680]) {
      const fr = spline.sample(s);
      const arch = new T.Mesh(new T.TorusGeometry(spline.halfWidth + 4.5, 2.5, 7, 16, Math.PI), archMat);
      arch.position.copy(fr.pos);
      arch.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(arch);
    }
  } else if (track.id === 'coast') {
    // Palms on right cliff & sailboats floating on left ocean!
    const trunkGeo = new T.CylinderGeometry(0.22, 0.38, 7.6, 7);
    const crownGeo = new T.ConeGeometry(2.9, 1.5, 7);
    const count = 130;
    const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: '#8f5b34', roughness: 0.85 }), count);
    const crowns = new T.InstancedMesh(crownGeo, new T.MeshStandardMaterial({ color: '#28b856', roughness: 0.7, flatShading: true }), count);
    let pi2 = 0;
    for (let s = 15; s < spline.length && pi2 < count; s += 18) {
      const fr = spline.sample(s);
      const dist = spline.halfWidth + 3.4 + rand() * 14;
      const frac = (dist - (spline.halfWidth + 0.8)) / (72 - (spline.halfWidth + 0.8));
      const baseY = -0.4 + frac * 24.4 - 1.6;
      const sc = 0.85 + rand() * 0.65;
      dummy.position.copy(fr.pos).addScaledVector(fr.right, dist).addScaledVector(fr.up, baseY + 2.6 * sc);
      dummy.rotation.set(0, rand() * Math.PI * 2, -0.15);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(pi2, dummy.matrix);
      dummy.position.addScaledVector(fr.up, 3.6 * sc);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.updateMatrix();
      crowns.setMatrixAt(pi2, dummy.matrix);
      pi2++;
    }
    trunks.count = pi2;
    crowns.count = pi2;
    root.add(trunks, crowns);

    // Sailboats along left turquoise bay
    const hullMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
    const sailMat = new T.MeshStandardMaterial({ color: '#ff5c7c', roughness: 0.5 });
    for (let s = 120; s < spline.length; s += 160) {
      const fr = spline.sample(s);
      const boat = new T.Group();
      boat.position.copy(fr.pos).addScaledVector(fr.right, -(spline.halfWidth + 18 + rand() * 28)).addScaledVector(fr.up, -5.8);
      boat.rotation.y = rand() * Math.PI * 2;
      const h = new T.Mesh(new RoundedBoxGeometry(2.6, 1.0, 5.6, 2, 0.3), hullMat);
      const sl = new T.Mesh(new T.ConeGeometry(2.0, 5.8, 3), sailMat);
      sl.position.y = 3.4;
      boat.add(h, sl);
      root.add(boat);
    }
  } else if (track.id === 'neon') {
    // Glowing overhead neon speed hoops spanning the night highway
    const ringMatA = new T.MeshBasicMaterial({ color: '#00f5ff' });
    const ringMatB = new T.MeshBasicMaterial({ color: '#ff2e93' });
    for (let s = 90; s < spline.length - 80; s += 110) {
      if (spline.isInTunnel(s)) continue;
      const fr = spline.sample(s);
      const hoop = new T.Mesh(new T.TorusGeometry(spline.halfWidth + 1.2, 0.28, 8, 22, Math.PI), (s / 110) % 2 < 1 ? ringMatA : ringMatB);
      hoop.position.copy(fr.pos);
      hoop.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(hoop);
    }

    // Towering glowing neon skyscrapers lining both sides of the downhill highway
    const winTex = makeWindowTexture();
    const bMat = new T.MeshStandardMaterial({
      map: winTex,
      emissiveMap: winTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.85,
      roughness: 0.35,
    });
    const count = 140;
    const towers = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bMat, count);
    let bi = 0;
    for (let s = 20; s < spline.length && bi < count; s += 19) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        if (bi >= count) break;
        const w = 7 + rand() * 7;
        const h = 18 + rand() * 34;
        const d = 7 + rand() * 7;
        const dist = spline.halfWidth + 8 + rand() * 20;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, h * 0.35 - 5);
        dummy.rotation.set(0, fr.yaw, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        towers.setMatrixAt(bi++, dummy.matrix);
      }
    }
    towers.count = bi;
    root.add(towers);
  }

  // 5. Start Arch, Finish Arch, and Scenic Mid-Track Sponsor Arches
  const checkerTex = makeCheckerTexture();
  root.add(buildArch(spline, 0, 'start', theme, checkerTex));
  root.add(buildArch(spline, spline.length, 'finish', theme, checkerTex));
  for (let s = 320; s < spline.length - 200; s += 340) {
    if (!spline.isInTunnel(s)) root.add(buildArch(spline, s, 'gate', theme, checkerTex));
  }

  // 6. Launch Ramps (Wedge geometry aligned to road)
  const rampTex = makeRampTexture();
  const rampMat = new T.MeshStandardMaterial({ map: rampTex, roughness: 0.4 });
  const rampSideMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
  const rampShape = new T.Shape();
  rampShape.moveTo(0, 0);
  rampShape.lineTo(7.4, 0);
  rampShape.lineTo(7.4, 1.75);
  rampShape.closePath();
  const rampGeo = new T.ExtrudeGeometry(rampShape, { depth: 4.2, bevelEnabled: false });
  rampGeo.translate(-3.7, 0, -2.1);
  rampGeo.rotateY(Math.PI / 2);

  const ramps = [];
  const lanes = [-3.9, 0, 3.9];
  const rampGap = (spline.length - 240) / track.rampCount;
  for (let i = 0; i < track.rampCount; i++) {
    const s = 140 + i * rampGap + (rand() - 0.5) * 35;
    const x = lanes[Math.floor(rand() * 3)];
    const fr = spline.sample(s);
    const mesh = new T.Mesh(rampGeo, [rampSideMat, rampMat]);
    mesh.position.copy(fr.pos).addScaledVector(fr.right, x);
    mesh.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    mesh.castShadow = true;
    root.add(mesh);
    ramps.push({ s, x, halfW: 2.15, halfL: 3.7, height: 1.75 });
  }

  // 7. Turbo Boost Pads
  const boostTex = makeBoostTexture(theme.night);
  const boostMat = new T.MeshBasicMaterial({ map: boostTex, polygonOffset: true, polygonOffsetFactor: -2 });
  const boostGeo = new T.PlaneGeometry(3.3, 8.6).rotateX(-Math.PI / 2);
  const boosts = [];
  const boostGap = (spline.length - 220) / track.boostCount;
  for (let i = 0; i < track.boostCount; i++) {
    const s = 95 + i * boostGap + (rand() - 0.5) * 28;
    const x = lanes[Math.floor(rand() * 3)];
    const fr = spline.sample(s);
    const m = new T.Mesh(boostGeo, boostMat);
    m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.06);
    m.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    root.add(m);
    boosts.push({ s, x, halfW: 1.75, halfL: 4.3, cooldown: 0 });
  }

  // 8. Spinning Golden Coins (on lines + soaring arcs over ramps!)
  const coinGeo = new T.CylinderGeometry(0.55, 0.55, 0.14, 16).rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({
    color: '#ffd43b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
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

  // Coin arcs over every ramp!
  for (const r of ramps) {
    for (let k = 0; k < 5; k++) {
      const ds = 3.5 + k * 4.5;
      const arcY = 2.4 + Math.sin(((k + 0.5) / 5) * Math.PI) * 3.1;
      addCoin(r.s + ds, r.x, arcY);
    }
  }
  // Road coin ribbons along racing lines
  for (let s = 70; s < spline.length - 80; s += 88) {
    const lane = lanes[Math.floor(rand() * 3)];
    for (let k = 0; k < 4; k++) {
      addCoin(s + k * 5.2, lane, 1.0);
    }
  }

  // 9. Destructible 3D Physics Props (Cones, Crates, Barrels, Road Barriers)
  const coneGeo = new T.ConeGeometry(0.42, 1.05, 10);
  const coneMat = new T.MeshStandardMaterial({ color: '#ff5e1a', roughness: 0.45 });
  const crateGeo = new T.BoxGeometry(1.15, 1.15, 1.15);
  const crateMat = new T.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.78 });
  const barrelGeo = new T.CylinderGeometry(0.48, 0.48, 1.25, 12);
  const barrelMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4, metalness: 0.3 });
  const barrierGeo = new RoundedBoxGeometry(2.8, 1.1, 0.55, 2, 0.08);
  const barrierMat = new T.MeshStandardMaterial({ map: checkerTex, color: '#ffcf33', roughness: 0.5 });

  const props = [];
  const clusterGap = (spline.length - 200) / track.destructibleClusters;
  for (let i = 0; i < track.destructibleClusters; i++) {
    const baseS = 110 + i * clusterGap + (rand() - 0.5) * 20;
    // Skip right on top of a ramp
    if (ramps.some((r) => Math.abs(r.s - baseS) < 22)) continue;
    const lane = lanes[Math.floor(rand() * 3)];
    const roll = rand();

    if (roll < 0.38) {
      // Line of 3 orange cones (fun to smash through!)
      for (let k = 0; k < 3; k++) {
        const s = baseS + k * 2.6;
        const x = lane + (k - 1) * 0.45;
        const fr = spline.sample(s);
        const m = new T.Mesh(coneGeo, coneMat);
        m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.52);
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s, x, type: 'cone', radius: 0.65, heavy: false, hit: false, color: '#ff5e1a' });
      }
    } else if (roll < 0.7) {
      // Cluster of 2 wooden crates
      for (const dx of [-0.65, 0.65]) {
        const x = lane + dx;
        const fr = spline.sample(baseS);
        const m = new T.Mesh(crateGeo, crateMat);
        m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.58);
        m.quaternion.setFromRotationMatrix(spline.frameMatrix(baseS));
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s: baseS, x, type: 'crate', radius: 0.82, heavy: false, hit: false, color: '#d98a3c' });
      }
    } else if (roll < 0.88) {
      // Pair of red hazard barrels
      for (const dx of [-0.6, 0.6]) {
        const x = lane + dx;
        const fr = spline.sample(baseS);
        const m = new T.Mesh(barrelGeo, barrelMat);
        m.position.copy(fr.pos).addScaledVector(fr.right, x).addScaledVector(fr.up, 0.62);
        m.castShadow = true;
        root.add(m);
        props.push({ mesh: m, s: baseS, x, type: 'barrel', radius: 0.72, heavy: false, hit: false, color: '#ef4444' });
      }
    } else {
      // Heavy striped road barrier (slows/knocks back harder!)
      const fr = spline.sample(baseS);
      const m = new T.Mesh(barrierGeo, barrierMat);
      m.position.copy(fr.pos).addScaledVector(fr.right, lane).addScaledVector(fr.up, 0.55);
      m.quaternion.setFromRotationMatrix(spline.frameMatrix(baseS));
      m.castShadow = true;
      root.add(m);
      props.push({ mesh: m, s: baseS, x: lane, type: 'barrier', radius: 1.5, heavy: true, hit: false, color: '#ffcf33' });
    }
  }

  // 10. Moving 3D Traffic Vehicles (Sedans, Surf Vans, City Buses)
  const trafficColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#a855f7'];
  const traffic = [];
  const trafficGap = (spline.length - 320) / track.trafficCount;
  for (let i = 0; i < track.trafficCount; i++) {
    const s = 180 + i * trafficGap + rand() * 35;
    const lane = lanes[i % 3];
    const type = i % 5 === 0 ? 'bus' : i % 3 === 0 ? 'van' : 'sedan';
    const col = trafficColors[i % trafficColors.length];
    const veh = buildTrafficVehicle(type, col);
    root.add(veh.mesh);
    traffic.push({
      ...veh,
      type,
      s,
      x: lane,
      speed: type === 'bus' ? 18 : 22 + rand() * 8,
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
