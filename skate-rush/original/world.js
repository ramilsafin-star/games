import { courseSectors, sectorFeatures } from './course-sectors.js?v=distinct-1';
import {openRoutes, routeOpening} from './open-routes.js?v=long-course-1';
import { addHorizon, buildScenery } from '../js/scenery.js?v=unified-1';
import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=40ce2712';
import { cloneProp } from './assets.js?v=owned261214a';
import { keep } from './render-resources.js?v=owned261214a';
import { coastalDistrict } from './coastal-district.js?v=owned261214a';
import { batchCoastalPalms } from './coastal-palms.js?v=owned261214a';

const texLoader = new T.TextureLoader();
const assetTexCache = new Map();
const envMapCache = new Map();
let cachedMicroBump = null;

function loadAssetTexture(url, repeatX = 1, repeatY = 1, clampS = false, maxAniso = 12) {
  const key = `${url}|${repeatX}|${repeatY}|${clampS ? 1 : 0}`;
  if (assetTexCache.has(key)) return assetTexCache.get(key);
  const tex = texLoader.load(url);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = clampS ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  assetTexCache.set(key, keep(tex));
  return tex;
}

// High-frequency asphalt/stone micro-grain bump map so roads stay razor-sharp right under the wheels!
function getMicroBumpTexture(maxAniso = 12) {
  if (cachedMicroBump) return cachedMicroBump;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(512, 512);
  let seed = 1337;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = 105 + ((seed >>> 24) % 95);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAniso;
  cachedMicroBump = keep(tex);
  return tex;
}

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

let coastalCloudMaps;
// Cache a few softly lit cumulus silhouettes. Density builds from overlapping
// volumes, giving the cloud a shaded underside and bright sun-facing ridges.
function cloudMaps() {
  if(coastalCloudMaps)return coastalCloudMaps;
  const smooth=T.MathUtils.smoothstep;
  return coastalCloudMaps=Array.from({length:3},(_,k)=>{
    const random=makeRng('bay-cumulus-map-'+k),c=document.createElement('canvas');
    const W=c.width=384,H=c.height=160,ctx=c.getContext('2d');
    const pixels=ctx.createImageData(W,H), puff=[];
    for(let i=0;i<13;i++){
      const x=-.77+i*.128+(random()-.5)*.084;
      puff.push({x,y:.34-Math.max(0,1-Math.abs(x)*1.25)*(.24+random()*.38),
        rx:.115+random()*.18,ry:.20+random()*.22});
    }
    const density=(x,y)=>{
      let sum=0;
      for(const q of puff){
        const dx=(x-q.x)/q.rx,dy=(y-q.y)/q.ry;
        const t=Math.max(0,1-dx*dx-dy*dy);
        sum+=t*t;
      }
      return Math.min(1,sum);
    };
    for(let gy=0;gy<H;gy++)for(let gx=0;gx<W;gx++){
      const x=(gx+.5)/W*2-1,y=(gy+.5)/H*2-1;
      const wind=.028*Math.sin(x*17+y*11)+.017*Math.sin(x*39-y*22)+.009*Math.cos(x*89+y*37);
      const n=density(x+wind,y-wind);
      const top=density(x-.027,y-.092);
      const edge=smooth(n,.005,.23)*(1-smooth(Math.abs(x),.87,.998));
      const lit=Math.max(0,Math.min(1,.50+(top-n)*1.15-y*.37+wind*.55));
      const skyFade=smooth(y,.39,.78);
      const j=(gy*W+gx)*4;
      pixels.data[j]=Math.round(174+lit*79+skyFade*7);
      pixels.data[j+1]=Math.round(194+lit*57+skyFade*6);
      pixels.data[j+2]=Math.round(216+lit*37);
      pixels.data[j+3]=Math.round(edge*(236+lit*14)*(1-skyFade*.53));
    }
    ctx.putImageData(pixels,0,0);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return t;
  });
}

// Vibrant stylized atmospheric sky dome + glowing sun disc + balanced PMREM reflections (never blows out bloom!)
function buildSkyAndEnvironment(scene, renderer, trackId, theme, cacheKey = trackId) {
  const skyGroup = new T.Group();
  const sunDir =
    trackId === 'canyon'
      ? new T.Vector3(-0.46, 0.24, -0.85).normalize()
      : new T.Vector3(-0.36, 0.56, -0.74).normalize();

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(0.42, theme.skyMid);
  g.addColorStop(0.74, theme.skyHorizon);
  g.addColorStop(1, theme.fogColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  if (theme.night) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 160; i++) {
      ctx.globalAlpha = 0.35 + (i % 5) * 0.14;
      ctx.fillRect((i * 59) % 256, (i * 37) % 240, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  } else {
    // Subtle sunlit horizon glow band
    const hg = ctx.createLinearGradient(0, 260, 0, 420);
    hg.addColorStop(0, 'rgba(255,255,255,0)');
    hg.addColorStop(0.55, trackId === 'canyon' ? 'rgba(255,190,95,0.38)' : 'rgba(255,250,230,0.28)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 260, 256, 160);
  }

  const skyTex = new T.CanvasTexture(c);
  skyTex.colorSpace = T.SRGBColorSpace;
  const dome = new T.Mesh(
    new T.SphereGeometry(560, 28, 18),
    new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, depthWrite: false, fog: false }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  skyGroup.add(dome);

  const sunOrb = new T.Mesh(
    new T.SphereGeometry(28, 18, 14),
    new T.MeshBasicMaterial({
      color: theme.night ? '#f0abfc' : trackId === 'canyon' ? '#ffe082' : '#fff8d4',
      fog: false,
    }),
  );
  sunOrb.position.copy(sunDir).multiplyScalar(380);
  skyGroup.add(sunOrb);

  const coastClouds=[];
  if (!theme.night && trackId==='cityhill') {
    const range=cloudMaps(),rand=makeRng('low-bay-cumulus-v1');
    const group=new T.Group();group.name='Bay cumulus banks';skyGroup.add(group);
    // Two heights keep some cloud above the ridge in the lower chase camera.
    for(let i=0;i<24;i++){
      const far=i%2===0,angle=(i/24)*Math.PI*2+(rand()-.5)*.10;
      const radius=far?418+rand()*42:306+rand()*54;
      const altitude=far?30+rand()*51:56+rand()*42;
      const span=(far?130:96)+rand()*55;
      const cloud=new T.Sprite(new T.SpriteMaterial({
        map:keep(range[i%range.length]),opacity:far?.71:.88,transparent:true,depthWrite:false,
        fog:false,toneMapped:false,
      }));
      cloud.position.set(Math.sin(angle)*radius,altitude,-Math.cos(angle)*radius);
      cloud.scale.set(span,span*(far?.35:.42),1);cloud.renderOrder=-39;
      group.add(cloud);
      coastClouds.push({cloud,x:cloud.position.x,z:cloud.position.z,p:rand()*Math.PI*2,far});
    }
  } else if (!theme.night) {
    const rand = makeRng('clouds-' + trackId);
    const cloudMat = new T.MeshBasicMaterial({
      color: trackId === 'canyon' ? '#ffe4b5' : '#ffffff',
      transparent: true,
      opacity: trackId === 'canyon' ? 0.72 : 0.88,
      fog: false,
    });
    const cloudGeo = new T.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 22; i++) {
      const cg = new T.Group();
      const ang = (i / 22) * Math.PI * 2;
      const dist = 250 + rand() * 150;
      cg.position.set(Math.cos(ang) * dist, 115 + rand() * 88, Math.sin(ang) * dist);
      for (let p = 0; p < 3; p++) {
        const puff = new T.Mesh(cloudGeo, cloudMat);
        puff.position.set((p - 1) * 18, p === 1 ? 5 : 0, (rand() - 0.5) * 8);
        puff.scale.set(20 + rand() * 10, 10 + rand() * 4, 13 + rand() * 6);
        cg.add(puff);
      }
      skyGroup.add(cg);
    }
  }

  if (renderer) {
    try {
      if (!envMapCache.has(cacheKey)) {
        const pmrem = new T.PMREMGenerator(renderer);
        const envTex = skyTex.clone();
        envTex.mapping = T.EquirectangularReflectionMapping;
        envTex.needsUpdate = true;
        const rt = pmrem.fromEquirectangular(envTex);
        envTex.dispose();
        pmrem.dispose();
        envMapCache.set(cacheKey, rt.texture);
      }
      scene.environment = envMapCache.get(cacheKey);
    } catch (err) {
      console.warn('[world] PMREM envMap skipped:', err);
    }
  }

  scene.add(skyGroup);
  return { skyGroup, sunDir, coastClouds };
}

function makeNeonRoadTexture(theme, maxAniso = 12) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#151830';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle wet sheen bands along lanes
  ctx.fillStyle = 'rgba(0, 245, 255, 0.05)';
  for (const cx of [148, 330, 512, 694, 876]) ctx.fillRect(cx - 48, 0, 96, 1024);

  // Crisp glowing curbs
  const curbW = 46;
  for (let y = 0; y < 1024; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? theme.curbA : theme.curbB;
    ctx.fillRect(0, y, curbW, 64);
    ctx.fillRect(1024 - curbW, y, curbW, 64);
  }
  ctx.fillStyle = '#00f5ff';
  ctx.fillRect(curbW + 10, 0, 9, 1024);
  ctx.fillRect(1024 - curbW - 19, 0, 9, 1024);
  ctx.fillRect(502, 0, 7, 1024);
  ctx.fillRect(515, 0, 7, 1024);

  ctx.fillStyle = 'rgba(255, 46, 147, 0.92)';
  for (const lx of [240, 376, 648, 784]) {
    for (let y = 24; y < 1024; y += 128) ctx.fillRect(lx - 4, y, 8, 64);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeNeonGridTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141030';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 110);
  return tex;
}

function makeCrosswalkTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  for (let x = 22; x < 490; x += 48) {
    ctx.fillRect(x, 16, 26, 96);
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
  ctx.fillText(label, 128, 66, 227);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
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

function buildRibbon(spline, sampleStep, leftX, rightX, yOffset, uvScale = 0.055, sStart = null, sEnd = null) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const startS = sStart !== null ? sStart : spline.minS;
  const endS = sEnd !== null ? sEnd : spline.maxS;
  const totalSteps = Math.max(1, Math.floor((endS - startS) / sampleStep));
  const v = new T.Vector3();

  for (let i = 0; i <= totalSteps; i++) {
    const s = startS + (i / totalSteps) * (endS - startS);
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

// Vertical guardrail wall that automatically OPENS UP cleanly at open plazas & intersections!
function buildVerticalWall(spline, side, xOff, yBot, yTop, step = 6, isOpenFn = null) {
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
      const midS = s - step * 0.5;
      if (isOpenFn && isOpenFn(midS)) continue;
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

function buildTexturedTerrainStrip(spline, side, innerX, outerX, innerY, outerY, jitter, rand, openZones = []) {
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

    // Push terrain start smoothly outward behind open plazas so hills never clip into plazas!
    let extraPush = 0;
    for (const z of openZones) {
      if (z.side === side && s >= z.start - 14 && s <= z.end + 14) {
        extraPush = Math.max(extraPush, z.extraW + 2.5);
      }
    }
    const startX = innerX + extraPush;
    const endX = Math.max(startX + 40, outerX);

    const pts = [
      [startX * side, innerY + bridgeDip * 0.4, 0],
      [
        (startX + (endX - startX) * 0.36) * side,
        innerY + (outerY - innerY) * 0.34 + bridgeDip + (rand() - 0.5) * jitter * 0.4,
        0.36,
      ],
      [endX * side, outerY + bridgeDip + Math.sin(s * 0.028 + side) * jitter, 1.0],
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

// Detailed Kenney CC0 3D Traffic Vehicle wrapper!
const CAR_KEYS = ['car_taxi', 'car_sedan', 'car_sports', 'car_suv', 'car_van', 'car_police', 'car_delivery', 'car_firetruck'];

function buildTrafficVehicle(carKey) {
  const mesh = cloneProp(carKey);
  if (mesh) {
    const sz = mesh.userData.size || new T.Vector3(2.1, 1.7, 4.3);
    const wheels = [];
    mesh.traverse((o) => {
      if (o.isMesh && /wheel/i.test(o.name || '')) wheels.push(o);
    });
    return {
      mesh,
      wheels,
      halfW: Math.max(0.95, sz.x * 0.48),
      halfL: Math.max(1.8, sz.z * 0.48),
      height: Math.max(1.4, sz.y),
    };
  }
  // Safe fallback if GLB ever unavailable
  const g = new T.Group();
  const box = new T.Mesh(
    new RoundedBoxGeometry(2.1, 1.4, 4.3, 2, 0.2),
    new T.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 }),
  );
  box.position.y = 0.75;
  g.add(box);
  return { mesh: g, wheels: [], halfW: 1.05, halfL: 2.15, height: 1.5 };
}

function buildArch(spline, s, titleType, theme, checkerTex) {
  const fr = spline.sample(s);
  const g = new T.Group();
  g.position.copy(fr.pos);
  g.quaternion.setFromRotationMatrix(spline.frameMatrix(s));

  const hw = spline.halfWidth + 1.4;
  const pillarCol = titleType === 'finish' ? '#ff9f1c' : titleType === 'start' ? '#06d6a0' : theme.accent;
  const pillarMat = new T.MeshStandardMaterial({
    color: pillarCol,
    roughness: 0.35,
    emissive: theme.night ? pillarCol : '#000000',
    emissiveIntensity: theme.night ? 0.75 : 0,
  });

  for (const sx of [-hw, hw]) {
    const p = new T.Mesh(new RoundedBoxGeometry(1.15, 9.2, 1.15, 2, 0.16), pillarMat);
    p.position.set(sx, 4.6, 0);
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
          emissiveIntensity: theme.night ? 0.85 : 0,
        });

  const beam = new T.Mesh(new RoundedBoxGeometry(hw * 2 + 1.6, 1.85, 1.2, 2, 0.18), beamMat);
  beam.position.set(0, 8.8, 0);
  beam.castShadow = true;
  g.add(beam);

  if (titleType === 'start' || titleType === 'finish') {
    const line = new T.Mesh(
      new T.PlaneGeometry(spline.width - 1.2, 2.8).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ map: checkerTex }),
    );
    line.position.set(0, 0.055, 0);
    g.add(line);
  }

  return g;
}

export function buildWorld(scene, spline, renderer = null) {
  const track = spline.config;
  const theme = track.theme;
  const variant = track.variant || track.id;
  const rand = makeRng(`world-v4:${track.id}`);
  const root = new T.Group();
  scene.add(root);

  const maxAniso = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 8;
  const microBump = getMicroBumpTexture(maxAniso);

  // 1. REAL PHYSICAL ATMOSPHERIC SKY + PMREM ENVIRONMENT REFLECTIONS
  const { skyGroup: skyDome, sunDir, coastClouds } = buildSkyAndEnvironment(scene, renderer, variant, theme, track.id);

  // Rich balanced sunlit lighting (crisp contrast without blowing out bright textures!)
  if (track.portal) addHorizon(skyDome, track.portal, makeRng("horizon:" + track.id), .47);
  const hemi = new T.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.night ? 0.72 : 0.78);
  scene.add(hemi);

  const sun = new T.DirectionalLight(theme.sunColor, theme.night ? 0.82 : 1.28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 5, far: 195 });
  scene.add(sun);
  scene.add(sun.target);

  const fill = new T.DirectionalLight(theme.night ? '#00f5ff' : '#a8e6ff', theme.night ? 0.78 : 0.42);
  fill.position.set(35, 22, 42);
  scene.add(fill);

  scene.fog = new T.Fog(theme.fogColor, track.portal?.fogNear ?? 145, track.portal?.fogFar ?? 480);

  // --- OPEN CITY ZONES: Wide sunny plazas, side-street shortcuts & coastal boardwalks! ---
  const hw = spline.halfWidth;
  const swW = 4.4;
  const edgeX = hw + swW;

  const openZones = openRoutes(spline);
  const sectors = courseSectors(spline, openZones);
  const dressing = sectors.map(section => ({ section, ...sectorFeatures(section, hw, swW) }));
  const inAuthoredSection = (s, margin=0) => sectors.some(section => s >= section.start-margin && s <= section.end+margin);

  // Real 2D oriented box colliders (buildings, parked cars, outer plaza blocks) for free-roam collisions!
  const colliders = [];
  function addCollider(worldPos, yaw, hx, hz, kind = 'building') {
    colliders.push({
      cx: worldPos.x,
      cz: worldPos.z,
      hx,
      hz,
      cosY: Math.cos(-yaw),
      sinY: Math.sin(-yaw),
      kind,
    });
  }

  // Helper queried by free-world physics at any (s, lateralX)
  function getGroundInfo(s, lateralX) {
    let maxLeft = edgeX - 0.85;
    let maxRight = edgeX - 0.85;
    let inPlaza = false;
    let inShortcut = false;
    for (const z of openZones) {
      if (s >= z.start && s <= z.end) {
        if (z.side < 0) {
          maxLeft += (z.extraW - 0.35) * routeOpening(z, s);
          if (lateralX < -hw) {
            inPlaza = true;
            inShortcut = z.shortcut;
          }
        } else {
          maxRight += (z.extraW - 0.35) * routeOpening(z, s);
          if (lateralX > hw) {
            inPlaza = true;
            inShortcut = z.shortcut;
          }
        }
      }
    }
    const floorY = Math.abs(lateralX) > hw ? 0.22 : 0;
    return { floorY, maxLeft, maxRight, inPlaza, inShortcut };
  }

  // 2. SHARP TEXTURED 5-LANE AVENUE + WIDE COBBLESTONE SIDEWALKS + OPEN PLAZA DECKS
  const roadTex = theme.night
    ? makeNeonRoadTexture(theme, maxAniso)
    : loadAssetTexture('./assets/road-albedo.jpg', 1, 1, true, maxAniso);
  const roadTint =
    variant === 'canyon' ? '#f5e4d2' : variant === 'alpine' ? '#f2f6fb' : '#ffffff';
  const roadMesh = new T.Mesh(
    buildRibbon(spline, 4, -hw, hw, 0.0, theme.night ? 0.05 : 0.046),
    new T.MeshStandardMaterial({
      map: roadTex,
      bumpMap: microBump,
      bumpScale: theme.night ? 0.015 : 0.045,
      color: theme.night ? '#ffffff' : roadTint,
      roughness: theme.night ? 0.28 : 0.74, // Wet reflective sheen on Neon night avenue!
      metalness: theme.night ? 0.22 : 0.06,
      envMapIntensity: theme.night ? 0.92 : 0.22,
    }),
  );
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Raised tiled Nano Banana cobblestone sidewalks on Left & Right
  const swTex = loadAssetTexture('./assets/sidewalk-paving.jpg', 1, 1, false, maxAniso);
  const swTint =
    theme.night ? '#3d4f7a' : variant === 'canyon' ? '#f0cfb2' : variant === 'alpine' ? '#e8ecef' : '#fffaf2';
  const swMat = new T.MeshStandardMaterial({
    map: swTex,
    bumpMap: microBump,
    bumpScale: 0.035,
    color: swTint,
    roughness: 0.8,
    envMapIntensity: 0.18,
  });
  const swL = new T.Mesh(buildRibbon(spline, 6, -edgeX, -hw + 0.05, 0.22, 0.21), swMat);
  const swR = new T.Mesh(buildRibbon(spline, 6, hw - 0.05, edgeX, 0.22, 0.21), swMat);
  swL.receiveShadow = true;
  swR.receiveShadow = true;
  root.add(swL, swR);

  // Build WIDE OPEN URBAN PLAZAS, CROSS-STREET INTERSECTIONS & COASTAL BOARDWALKS!
  const plazaTex = loadAssetTexture('./assets/sidewalk-paving.jpg', 3.5, 1, false, maxAniso);
  const plazaMat = new T.MeshStandardMaterial({
    map: plazaTex,
    bumpMap: microBump,
    bumpScale: 0.03,
    color: theme.night ? '#3b4a7a' : '#fff4e0',
    roughness: 0.76,
    envMapIntensity: 0.22,
  });
  const crossTex = makeCrosswalkTexture();
  const crossMat = new T.MeshBasicMaterial({ map: crossTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const crossRoadMat = new T.MeshStandardMaterial({
    color: theme.night ? '#1c2042' : '#3d4654',
    bumpMap: microBump,
    bumpScale: 0.04,
    roughness: theme.night ? 0.32 : 0.78,
    envMapIntensity: theme.night ? 0.85 : 0.2,
  });

  const rails = [];
  const spectators = [];

  for (const z of openZones) {
    {
      const meter = z.start - 14;
      const frame = spline.sample(meter);
      const sign = new T.Mesh(
        new T.PlaneGeometry(5.4, 1.65),
        new T.MeshBasicMaterial({ map: makeBillboardTexture(z.shortcut ? (z.side < 0 ? '← СРЕЗКА' : 'СРЕЗКА →') : (z.side < 0 ? '← СЪЕЗД' : 'СЪЕЗД →'), '#064e3b', '#047857'), side: T.DoubleSide }),
      );
      sign.position.copy(frame.pos).addScaledVector(frame.right, z.side * (hw + 1.5)).addScaledVector(frame.up, 2.8);
      sign.quaternion.setFromRotationMatrix(spline.frameMatrix(meter));
      root.add(sign);
    }
    const inner = z.side < 0 ? -(edgeX + z.extraW) : edgeX - 0.1;
    const outer = z.side < 0 ? -edgeX + 0.1 : edgeX + z.extraW;
    const deck = new T.Mesh(buildRibbon(spline, 6, inner, outer, 0.22, 0.08, z.start - 6, z.end + 6), plazaMat);
    deck.receiveShadow = true;
    root.add(deck);

    // Cross-street asphalt branches + zebra crosswalks at start & end of each open plaza!
    if (variant === 'cityhill' || variant === 'neon') {
      for (const sCross of [z.start + 6, z.end - 6]) {
        const fr = spline.sample(sCross);
        const cg = new T.Group();
        cg.position.copy(fr.pos);
        cg.quaternion.setFromRotationMatrix(spline.frameMatrix(sCross));
        // Painted white crosswalk across the main boulevard
        const zebra = new T.Mesh(new T.PlaneGeometry(hw * 1.9, 4.2).rotateX(-Math.PI / 2), crossMat);
        zebra.position.set(0, 0.06, 0);
        cg.add(zebra);
        // Side cross-street extending deep into the city!
        const sideSt = new T.Mesh(new T.PlaneGeometry(55, 13.5).rotateX(-Math.PI / 2), crossRoadMat);
        sideSt.position.set(z.side * (edgeX + 24), 0.235, 0);
        sideSt.receiveShadow = true;
        cg.add(sideSt);

        // Real Quaternius CC0 Traffic Light & Stop Sign at the intersection corner!
        const tl = cloneProp('traffic_light');
        if (tl) {
          tl.position.set(z.side * (edgeX - 0.5), 0.22, 7.5);
          tl.rotation.y = z.side > 0 ? Math.PI : 0;
          cg.add(tl);
        }
        const stop = cloneProp('sign_stop');
        if (stop) {
          stop.position.set(-z.side * (edgeX - 0.6), 0.22, -7.2);
          cg.add(stop);
        }
        root.add(cg);
      }
    }

    // Place grindable Kenney CC0 Skate Rails inside the open plaza shortcut!
    const railS = (z.start + z.end) * 0.5;
    const railX = z.side * (edgeX + z.extraW * 0.42);
    const frR = spline.sample(railS);
    const railGroup = new T.Group();
    railGroup.position.copy(frR.pos).addScaledVector(frR.right, railX).addScaledVector(frR.up, 0.22);
    railGroup.quaternion.setFromRotationMatrix(spline.frameMatrix(railS));
    const railLen = 22;
    const railSegs = 6;
    for (let k = 0; k < railSegs; k++) {
      const seg = cloneProp('rail_high');
      if (seg) {
        seg.scale.set(1.2, 1.0, 2.0);
        seg.position.set(0, 0, -railLen * 0.5 + (k + 0.5) * (railLen / railSegs));
        railGroup.add(seg);
      }
    }
    root.add(railGroup);
    rails.push({
      sStart: railS - railLen * 0.5,
      sEnd: railS + railLen * 0.5,
      x: railX,
      y: 1.05,
      halfW: 1.45,
    });

    // Cozy sidewalk cafe parasols along the plaza outer edge (with colliders!)
    if (variant === 'cityhill') {
      for (let k = 0; k < 3; k++) {
        const ps = z.start + 26 + k * 34;
        const px = z.side * (edgeX + z.extraW - 3.6);
        const frP = spline.sample(ps);
        const par = cloneProp(k % 2 === 0 ? 'parasol_a' : 'parasol_b');
        if (par) {
          par.position.copy(frP.pos).addScaledVector(frP.right, px).addScaledVector(frP.up, 0.22);
          par.rotation.y = rand() * Math.PI * 2;
          root.add(par);
          addCollider(par.position, frP.yaw, 1.35, 1.35, 'prop');
        }
      }
    }
  }

  // Curb drop face + Outer guardrails (OPEN cleanly at every plaza/intersection!)
  const curbFaceMat = new T.MeshStandardMaterial({
    color: theme.night ? '#38bdf8' : '#b8c2cc',
    roughness: 0.65,
    envMapIntensity: 0.2,
    side: T.DoubleSide,
  });
  const railMat = new T.MeshStandardMaterial({
    color: theme.guardColor,
    roughness: 0.35,
    metalness: 0.28,
    emissive: theme.night ? theme.curbB : '#000000',
    emissiveIntensity: theme.night ? 0.78 : 0,
    envMapIntensity: 0.5,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const isOpen = (s) => openZones.some((z) => z.side === side && s >= z.start && s <= z.end);
    root.add(new T.Mesh(buildVerticalWall(spline, side, hw, 0.0, 0.23, 6), curbFaceMat));
    root.add(new T.Mesh(buildVerticalWall(spline, side, edgeX - 0.12, 0.45, 1.02, 6, isOpen), railMat));
    root.add(new T.Mesh(buildVerticalWall(spline, side, edgeX, -6.5, 0.24, 8, isOpen), curbFaceMat));
  }

  // 3. NANO BANANA TEXTURED SWEEPING TERRAIN & TURQUOISE OCEAN BAY
  let terrainTex;
  if (variant === 'canyon') {
    terrainTex = loadAssetTexture('./assets/canyon-rock.jpg', 5, 110, false, maxAniso);
  } else if (variant === 'neon') {
    terrainTex = makeNeonGridTexture();
  } else {
    terrainTex = loadAssetTexture('./assets/grass-terrain.jpg', 8, 175, false, maxAniso);
  }
  const terrainMat = new T.MeshStandardMaterial({
    map: terrainTex,
    color: track.portal?.groundColor ?? (variant === 'alpine' ? '#e7f7e4' : '#ffffff'),
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.14,
  });

  let oceanTex = null;
  const bayBoats = [];
  if (variant === 'cityhill') {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 110, -0.3, 18, 5, rand, openZones), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 65, -0.3, -12, 4, rand, openZones), terrainMat));

    oceanTex = loadAssetTexture('./assets/ocean-water.jpg', 7, 1.4, false, maxAniso);
    const bayMesh = new T.Mesh(
      buildRibbon(spline, 10, edgeX + 34, edgeX + 235, -14, 0.036),
      new T.MeshStandardMaterial({
        map: oceanTex,
        roughness: 0.15,
        metalness: 0.18,
        envMapIntensity: 1.1,
      }),
    );
    root.add(bayMesh);

    // Distant coastal headland ridge & bright white waterfront skyline across the bay
    const farRidgeMat = new T.MeshStandardMaterial({ color: '#5fa8b8', roughness: 0.92, flatShading: true, envMapIntensity: 0.15 });
    const skylineMat = new T.MeshStandardMaterial({ color: '#eaf6ff', roughness: 0.55, envMapIntensity: 0.3 });
    const farPeakGeo = new T.ConeGeometry(44, 52, 6);
    for (let s = 80; s < spline.length + 120; s += 165) {
      const fr = spline.sample(s);
      const ridge = new T.Mesh(farPeakGeo, farRidgeMat);
      const sc = 0.9 + rand() * 1.15;
      ridge.position.copy(fr.pos).addScaledVector(fr.right, edgeX + 220 + rand() * 35).addScaledVector(fr.up, 4 * sc - 10);
      ridge.scale.set(sc * 1.4, sc * 0.85, sc * 1.6);
      ridge.rotation.y = rand() * Math.PI;
      root.add(ridge);

      for (let t = 0; t < 3; t++) {
        const th = 14 + rand() * 28;
        const tw = 6 + rand() * 6;
        const tower = new T.Mesh(new T.BoxGeometry(tw, th, tw), skylineMat);
        tower.position
          .copy(fr.pos)
          .addScaledVector(fr.right, edgeX + 178 + rand() * 24)
          .addScaledVector(fr.tangent, (t - 1) * 18)
          .addScaledVector(fr.up, th * 0.5 - 14);
        root.add(tower);
      }
    }
  } else if (variant === 'alpine') {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 115, -0.3, 30, 8, rand, openZones), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 115, -0.3, -16, 6, rand, openZones), terrainMat));
  } else if (variant === 'canyon') {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 110, -0.4, 28, 10, rand, openZones), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 110, -0.4, 24, 9, rand, openZones), terrainMat));
  } else {
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, -1, edgeX, 120, -1.2, -10, 2, rand, openZones), terrainMat));
    root.add(new T.Mesh(buildTexturedTerrainStrip(spline, 1, edgeX, 120, -1.2, -10, 2, rand, openZones), terrainMat));
  }

  // 4. REAL QUATERNIUS CC0 STREETLIGHTS & CURVE CHEVRON SIGNS
  const poleMat = new T.MeshStandardMaterial({ color: theme.night ? '#334155' : '#475569', roughness: 0.42, metalness: 0.55 });
  for (let s = 26; s < spline.length - 30; s += 44) {
    if (spline.isInTunnel(s)) continue;
    const fr = spline.sample(s);
    for (const side of [-1, 1]) {
      const z = openZones.find((oz) => oz.side === side && s >= oz.start - 6 && s <= oz.end + 6);
      const px = side * (z ? edgeX + z.extraW - 0.8 : edgeX - 0.25);
      const lamp = cloneProp('streetlight');
      if (lamp) {
        lamp.position.copy(fr.pos).addScaledVector(fr.right, px).addScaledVector(fr.up, 0.2);
        lamp.rotation.y = Math.atan2(-side * fr.right.x, -side * fr.right.z);
        root.add(lamp);
      }
    }
  }

  const chevTex = makeChevronSignTexture();
  const chevMat = new T.MeshStandardMaterial({ map: chevTex, roughness: 0.4 });
  for (let s = 60; s < spline.length - 60; s += 32) {
    if (spline.isInTunnel(s)) continue;
    const fr = spline.sample(s);
    if (Math.abs(fr.curvature) < 0.0042) continue;
    const outerSide = fr.curvature > 0 ? -1 : 1;
    if (openZones.some((z) => z.side === outerSide && s >= z.start && s <= z.end)) continue;
    const sg = new T.Group();
    sg.position.copy(fr.pos).addScaledVector(fr.right, outerSide * (edgeX + 0.35));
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
        new T.CylinderGeometry(edgeX + 0.5, edgeX + 0.5, 16.6, 16, 1, true, 0, Math.PI),
        tunnelMat,
      );
      shell.rotation.z = Math.PI / 2;
      shell.rotation.y = Math.PI / 2;
      arch.add(shell);
      const stripL = new T.Mesh(new T.BoxGeometry(0.6, 0.3, 10), tunnelLightMat);
      stripL.position.set(0, edgeX - 0.2, 0);
      arch.add(stripL);
      root.add(arch);
    }
  }

  const pierMat = new T.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.7 });
  const pylonMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.42 });
  for (const br of (track.portal ? [] : spline.bridges)) {
    for (let s = br.start; s <= br.end; s += 44) {
      const fr = spline.sample(s);
      const g = new T.Group();
      g.position.copy(fr.pos);
      g.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      for (const sx of [-edgeX, edgeX]) {
        const pier = new T.Mesh(new T.BoxGeometry(1.4, 24, 1.8), pierMat);
        pier.position.set(sx, -12, 0);
        g.add(pier);
        const tower = new T.Mesh(new T.BoxGeometry(0.9, 16, 1.0), pylonMat);
        tower.position.set(sx, 8, 0);
        g.add(tower);
      }
      const cross = new T.Mesh(new T.BoxGeometry(edgeX * 2 + 1.8, 1.0, 0.9), pylonMat);
      cross.position.set(0, 14.8, 0);
      g.add(cross);
      root.add(g);
    }
  }

  // 6. REAL CC0 ARCHITECTURAL CITY BUILDINGS, TREES, PARKED CARS & BIOME SCENERY!
  if (variant === 'cityhill') {
    const district=coastalDistrict(root);
    const cityBldgKeys = [
      'bldg_balcony_3f',
      'bldg_balcony_2f',
      'bldg_sign_2f',
      'bldg_wide_4f',
      'bldg_cafe_1f',
      'bldg_tall_6f',
    ];
    const cityWallColors = ['#ffd98e', '#ffb199', '#9be2ff', '#b2f2bb', '#ffe3b3', '#f8c8dc', '#fff1cc'];
    for (let s = 20; s < spline.length - 40; s += 26) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        // Right side opens dramatic turquoise bay panoramas on alternating stretches!
        const z = openZones.find((oz) => oz.side === side && s >= oz.start - 10 && s <= oz.end + 10);
        if (side > 0 && !z && Math.sin(s * 0.011) > 0.05) continue;
        // Leave openings for cross-streets at start/end of open zones!
        if (z && (Math.abs(s - (z.start + 6)) < 14 || Math.abs(s - (z.end - 6)) < 14)) continue;

        const key = cityBldgKeys[Math.floor(rand() * cityBldgKeys.length)];
        const bldg = cloneProp(key);
        if (!bldg) continue;
        // Give each sunlit coastal townhouse a cheerful Mediterranean/San Francisco stucco wall color!
        const wallHex = cityWallColors[Math.floor(rand() * cityWallColors.length)];


        const sz = bldg.userData.size || new T.Vector3(11, 12, 11);
        const baseEdge = z ? edgeX + z.extraW : edgeX;
        const dist = baseEdge + sz.z * 0.5 + 1.8;
        // Exact inward facing normal so front doors, windows & balconies ALWAYS face the avenue on curves!
        const bYaw = Math.atan2(-side * fr.right.x, -side * fr.right.z);

        bldg.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, -0.1);
        bldg.rotation.y = bYaw;
        const style=cityBldgKeys.indexOf(key);
        if (style!==4 && (s<390 || (Math.floor(s/26)+style)%3!==1)) {
          district.house(bldg.position,bYaw,sz,s,style,side);
        } else {
          bldg.traverse((o) => {
            if (!o.isMesh || !o.material) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            const out = mats.map((m) => {
              if (!m) return m;
              if (/^Main$|^Bricks$/i.test(m.name || '')) {
                const cm = m.clone();
                cm.color.set(wallHex);
                cm.roughness = 0.78;
                return cm;
              }
              return m;
            });
            o.material = Array.isArray(o.material) ? out : out[0];
          });
          root.add(bldg);
        }
        // Real 3D building collider!
        addCollider(bldg.position, bYaw, sz.x * 0.48, sz.z * 0.48, 'building');
      }
    }

    district.finish();

    // Real Kenney CC0 California Palms, Leafy Oaks & Bushes (ZERO lollipop spheres!)
    const bayPalms=batchCoastalPalms(root);
    for (let s = 16; s < spline.length - 24; s += 20) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const z = openZones.find((oz) => oz.side === side && s >= oz.start - 4 && s <= oz.end + 4);
        if (z && (Math.abs(s - (z.start + 6)) < 12 || Math.abs(s - (z.end - 6)) < 12)) continue;
        const treeKey =
          (Math.floor(s / 20) + (side > 0 ? 1 : 0)) % 2 === 0
            ? rand() < 0.55
              ? 'palm_tall'
              : 'palm_bend'
            : rand() < 0.5
              ? 'oak'
              : 'tree_detailed';
        const tree = cloneProp(treeKey);
        if (!tree) continue;
        const dist = z ? edgeX + z.extraW - 1.5 : edgeX + 1.1;
        const sc = 0.88 + rand() * 0.35;
        tree.scale.multiplyScalar(sc);
        tree.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, -0.15);
        tree.rotation.y = rand() * Math.PI * 2;
        if(treeKey.startsWith('palm_'))bayPalms.add(tree,s,treeKey==='palm_bend');
        else root.add(tree);

        if (rand() < 0.45) {
          const bush = cloneProp('bush');
          if (bush) {
            bush.position.copy(fr.pos).addScaledVector(fr.right, side * (dist + 1.3)).addScaledVector(fr.up, -0.1);
            bush.rotation.y = rand() * Math.PI * 2;
            root.add(bush);
          }
        }
      }
    }

    bayPalms.finish();

    // Sculpted café umbrellas give the seafront a human scale, beyond the rideable plazas.
    const awningGeo = new T.ConeGeometry(1.43, .64, 10);
    const mastGeo = new T.CylinderGeometry(.051,.067,2.38,7);
    const shadeColors = [0xff6645,0x39a5a9,0xffca73,0xffebce];
    const masts = new T.InstancedMesh(mastGeo,new T.MeshStandardMaterial({color:0xe6d7bd,roughness:.71}),openZones.length*2);
    const awnings = new T.InstancedMesh(awningGeo,new T.MeshStandardMaterial({color:0xffffff,roughness:.8}),openZones.length*2);
    const decor = new T.Object3D(), tint=new T.Color();
    let parasols=0;
    for(const z of openZones) {
      if(z.extraW<6) continue;
      for(const inset of [15,23]) {
        const s=(z.start+z.end)*.5+(inset-19)*1.13;
        if(spline.isOnBridge(s)||spline.isInTunnel(s))continue;
        const fr=spline.sample(s);
        decor.position.copy(fr.pos).addScaledVector(fr.right,z.side*(edgeX+z.extraW+1.4));
        decor.position.y += 1.12;
        decor.rotation.y=fr.yaw;
        decor.updateMatrix();
        masts.setMatrixAt(parasols,decor.matrix);
        decor.position.y+=1.17;
        decor.updateMatrix();
        awnings.setMatrixAt(parasols,decor.matrix);
        awnings.setColorAt(parasols,tint.setHex(shadeColors[parasols%4]));
        parasols++;
      }
    }
    if(parasols){masts.count=awnings.count=parasols;root.add(masts,awnings);}
    else {masts.dispose();awnings.dispose();mastGeo.dispose();awningGeo.dispose();masts.material.dispose();awnings.material.dispose();}
    // Real Parked Kenney CC0 Cars tucked along curb pockets & open plazas (with colliders!)
    for (let s = 140; s < spline.length - 140; s += 195) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (Math.floor(s / 195) % 2 === 0 ? -1 : 1);
      const carKey = CAR_KEYS[Math.floor(rand() * 5)];
      const parked = cloneProp(carKey);
      if (parked) {
        const sz = parked.userData.size || new T.Vector3(2.1, 1.7, 4.3);
        parked.position.copy(fr.pos).addScaledVector(fr.right, side * (hw - 1.35)).addScaledVector(fr.up, 0.02);
        parked.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
        root.add(parked);
        addCollider(parked.position, fr.yaw, sz.x * 0.48, sz.z * 0.48, 'car');
      }
    }

    // Festive overhead street pennants across the sunny coastal avenue!
    const flagColors = ['#ff4757', '#fde047', '#38bdf8', '#4ade80', '#f97316', '#e879f9'];
    const flagMats = flagColors.map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.48, side: T.DoubleSide }));
    const flagGeo = new T.ConeGeometry(0.45, 0.95, 3);
    flagGeo.rotateX(Math.PI);
    const wireMat = new T.MeshBasicMaterial({ color: '#334155' });
    for (let s = 110; s < spline.length - 120; s += 175) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const fg = new T.Group();
      fg.position.copy(fr.pos);
      fg.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      const span = edgeX * 2 + 1.2;
      const wire = new T.Mesh(new T.BoxGeometry(span, 0.08, 0.08), wireMat);
      wire.position.set(0, 8.8, 0);
      fg.add(wire);
      for (let k = 0; k < 14; k++) {
        const t = (k + 0.5) / 14;
        const fx = (t - 0.5) * (span - 2);
        const sag = Math.sin(t * Math.PI) * 1.1;
        const fl = new T.Mesh(flagGeo, flagMats[k % flagMats.length]);
        fl.position.set(fx, 8.3 - sag, 0);
        fg.add(fl);
      }
      root.add(fg);
    }

    // Tapered hull, cabin and curved cloth sails read as a sailboat from the high road.
    const hullShape = new T.Shape();
    hullShape.moveTo(0, -4.1);
    hullShape.bezierCurveTo(1.7,-2.2,1.9,1.1,1.38,2.95);
    hullShape.quadraticCurveTo(0,3.55,-1.38,2.95);
    hullShape.bezierCurveTo(-1.9,1.1,-1.7,-2.2,0,-4.1);
    const hullGeo = new T.ExtrudeGeometry(hullShape,{depth:.53,bevelThickness:.14,bevelSize:.14,bevelSegments:1,curveSegments:5});
    hullGeo.rotateX(Math.PI/2);
    const deckGeo = new T.ShapeGeometry(hullShape,5).rotateX(-Math.PI/2).rotateY(Math.PI);
    const cabinGeo = new RoundedBoxGeometry(1.37,.57,1.9,1,.13);
    const cabinWindow = new T.BoxGeometry(1.38,.22,.85);
    const sailMastGeo = new T.CylinderGeometry(.056,.085,6.65,7);
    function cloth(rows, origin, width, height, camber) {
      const positions=[], indices=[];
      for(let j=0;j<=rows;j++){
        const t=j/rows, chord=width*(1-t)*(1+.23*t);
        for(let i=0;i<=4;i++){
          const u=i/4;
          positions.push(Math.sin(Math.PI*u)*camber*(1-.5*t)*Math.sin(Math.PI*(.18+.74*t)),.75+t*height,origin+.1*t+u*chord);
          if(i&&j){const k=j*5+i;indices.push(k-6,k-5,k,k-6,k,k-1);}
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setIndex(indices);g.computeVertexNormals();return g;
    }
    const mainSail=cloth(8,0,3.25,5.63,.69);
    const jib=cloth(7,-3.15,2.8,4.76,.47);
    // Raise the leading edge of the jib progressively so it meets the mast.
    const jibPos=jib.getAttribute('position');
    for(let i=0;i<jibPos.count;i++)jibPos.setZ(i,jibPos.getZ(i)+3.13*Math.floor(i/5)/7);
    jib.computeVertexNormals();jib.computeBoundingSphere();
    const wakes = new T.BufferGeometry();
    wakes.setAttribute('position', new T.Float32BufferAttribute([-.17,0,2.7,-1.05,0,7.8,-1.37,0,7.8, .17,0,2.7,1.05,0,7.8,1.37,0,7.8],3));
    const wakeMat=new T.MeshBasicMaterial({color:0xc2f8f2,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide});
    const mastMat=new T.MeshStandardMaterial({color:0x514b43,roughness:.56});
    const cabinMat=new T.MeshStandardMaterial({color:0xfff9e8,roughness:.56});
    const deckMat=new T.MeshStandardMaterial({color:0xd9a66c,roughness:.76,side:T.DoubleSide});
    const glassMat=new T.MeshStandardMaterial({color:0x234359,roughness:.34});
    const palettes=[[0xf6f2dc,0xf69063,0x0b819a],[0xffe6a3,0xfffcf4,0x364985],[0xd8f5f2,0xe56458,0xb53539]];
    const paints=palettes.map(p=>p.map((color,i)=>new T.MeshStandardMaterial({color,roughness:i===2?.43:.88,side:i===2?T.FrontSide:T.DoubleSide})));
    for (let s = 140; s < spline.length; s += 180) {
      const fr = spline.sample(s);
      const boat = new T.Group();
      const berth=boat.position.copy(fr.pos).addScaledVector(fr.right, edgeX+52+rand()*45).addScaledVector(fr.up,-13.85);
      const yaw=rand()*Math.PI*2;
      boat.rotation.y=yaw;
      const paint=paints[bayBoats.length%paints.length];
      const hull=new T.Mesh(hullGeo,paint[2]);hull.position.y=.56;
      const deck=new T.Mesh(deckGeo,deckMat);deck.position.y=.575;
      const cabin=new T.Mesh(cabinGeo,cabinMat);cabin.position.set(0,.69,1.18);
      const windowStrip=new T.Mesh(cabinWindow,glassMat);windowStrip.position.set(0,.82,1.22);
      const mast=new T.Mesh(sailMastGeo,mastMat);mast.position.y=3.64;
      boat.add(hull,deck,cabin,windowStrip,mast,new T.Mesh(mainSail,paint[0]),new T.Mesh(jib,paint[1]));
      const wake=new T.Mesh(wakes,wakeMat);
      wake.position.copy(berth).addScaledVector(fr.up,-.10);
      wake.rotation.y=yaw;
      root.add(boat,wake);
      bayBoats.push({boat,wake,y:berth.y,wx:berth.x,wz:berth.z,heading:yaw,phase:s*.031,s});
    }
  } else if (variant === 'alpine') {
    // Real Kenney CC0 detailed Alpine Pines rooted deeply into slopes!
    for (let s = 14; s < spline.length + 20; s += 14) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const z = openZones.find((oz) => oz.side === side && s >= oz.start - 6 && s <= oz.end + 6);
        const startDist = z ? edgeX + z.extraW + 2.5 : edgeX + 3.0;
        const dist = startDist + rand() * 24;
        const frac = Math.max(0, (dist - startDist) / (115 - startDist));
        const baseY = side < 0 ? -0.3 + frac * 30.3 - 1.8 : -0.3 + frac * -15.7 - 1.5;
        const pine = cloneProp(rand() < 0.5 ? 'pine_a' : 'pine_b');
        if (!pine) continue;
        const sc = 0.85 + rand() * 0.65;
        pine.scale.multiplyScalar(sc);
        pine.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, baseY);
        pine.rotation.y = rand() * Math.PI * 2;
        root.add(pine);
      }
    }

    // Towering snow-capped Alpine peaks along both horizons
    const peakGeo = new T.ConeGeometry(34, 74, 6);
    const snowGeo = new T.ConeGeometry(15.0, 32, 6);
    const peakMat = new T.MeshStandardMaterial({ color: '#64748b', roughness: 0.9, flatShading: true });
    const snowMat = new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, flatShading: true });
    for (let s = 60; s < spline.length + 60; s += 130) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        const dist = 100 + rand() * 48;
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

    // Real Quaternius CC0 Alpine Chalets along scenic meadows & open overlooks
    for (let s = 90; s < spline.length - 100; s += 120) {
      if (spline.isInTunnel(s) || spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 120) % 2 < 1 ? 1 : -1;
      const z = openZones.find((oz) => oz.side === side && s >= oz.start - 6 && s <= oz.end + 6);
      const ch = cloneProp(rand() < 0.5 ? 'bldg_cafe_1f' : 'bldg_balcony_2f');
      if (!ch) continue;
      const sz = ch.userData.size || new T.Vector3(10, 9, 10);
      const baseEdge = z ? edgeX + z.extraW : edgeX;
      const dist = baseEdge + sz.z * 0.5 + 2.5;
      const bYaw = Math.atan2(-side * fr.right.x, -side * fr.right.z);
      ch.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, -0.2);
      ch.rotation.y = bYaw;
      root.add(ch);
      addCollider(ch.position, bYaw, sz.x * 0.48, sz.z * 0.48, 'building');
    }
  } else if (variant === 'canyon') {
    const rockTex = loadAssetTexture('./assets/canyon-rock.jpg', 2, 2, false, maxAniso);
    const spireGeo = new T.ConeGeometry(6.8, 28, 7);
    const spireMat = new T.MeshStandardMaterial({ map: rockTex, color: '#f5ccb0', roughness: 0.85, envMapIntensity: 0.15 });
    const dummy = new T.Object3D();
    const count = 110;
    const spires = new T.InstancedMesh(spireGeo, spireMat, count);
    let si = 0;
    for (let s = 25; s < spline.length && si < count; s += 22) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = si % 2 === 0 ? -1 : 1;
      const z = openZones.find((oz) => oz.side === side && s >= oz.start - 8 && s <= oz.end + 8);
      const baseEdge = z ? edgeX + z.extraW : edgeX;
      const dist = baseEdge + 9 + rand() * 26;
      const sc = 0.75 + rand() * 1.15;
      dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, 9 * sc);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.6), sc);
      dummy.updateMatrix();
      spires.setMatrixAt(si++, dummy.matrix);
    }
    spires.count = si;
    root.add(spires);

    // Real Kenney CC0 Cacti & Canyon Boulders!
    for (let s = 32; s < spline.length; s += 30) {
      if (spline.isOnBridge(s)) continue;
      const fr = spline.sample(s);
      const side = (s / 30) % 2 < 1 ? -1 : 1;
      const z = openZones.find((oz) => oz.side === side && s >= oz.start - 6 && s <= oz.end + 6);
      const baseEdge = z ? edgeX + z.extraW : edgeX;
      const cac = cloneProp('cactus');
      if (cac) {
        cac.position.copy(fr.pos).addScaledVector(fr.right, side * (baseEdge + 3.0 + rand() * 8)).addScaledVector(fr.up, -0.1);
        cac.rotation.y = rand() * Math.PI * 2;
        root.add(cac);
      }
      if (rand() < 0.6) {
        const rock = cloneProp('rock_large');
        if (rock) {
          rock.scale.multiplyScalar(1.2 + rand() * 0.9);
          rock.position.copy(fr.pos).addScaledVector(fr.right, -side * (baseEdge + 5 + rand() * 10)).addScaledVector(fr.up, -0.3);
          rock.rotation.y = rand() * Math.PI * 2;
          root.add(rock);
        }
      }
    }

    const archMat = new T.MeshStandardMaterial({ map: rockTex, color: '#e6b89c', roughness: 0.84, envMapIntensity: 0.16 });
    for (const s of [360, 920, 1740]) {
      const fr = spline.sample(s);
      const arch = new T.Mesh(new T.TorusGeometry(edgeX + 5.0, 3.0, 8, 20, Math.PI), archMat);
      arch.position.copy(fr.pos);
      arch.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(arch);
    }
  } else {
    // Neon Metropolis: glowing neon rings + Nano Banana illuminated towers + Kenney CC0 skyscrapers!
    const ringMatA = new T.MeshBasicMaterial({ color: '#00f5ff' });
    const ringMatB = new T.MeshBasicMaterial({ color: '#ff2e93' });
    for (let s = 90; s < spline.length - 80; s += 115) {
      if (spline.isInTunnel(s)) continue;
      const fr = spline.sample(s);
      const hoop = new T.Mesh(
        new T.TorusGeometry(edgeX + 0.8, 0.34, 8, 24, Math.PI),
        (s / 115) % 2 < 1 ? ringMatA : ringMatB,
      );
      hoop.position.copy(fr.pos);
      hoop.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(hoop);
    }

    const neonTex = loadAssetTexture('./assets/neon-facade.jpg', 1, 2, false, maxAniso);
    const bMat = new T.MeshStandardMaterial({
      map: neonTex,
      emissiveMap: neonTex,
      emissive: '#ffffff',
      emissiveIntensity: 1.28,
      roughness: 0.25,
      metalness: 0.35,
      envMapIntensity: 0.85,
    });
    const dummy = new T.Object3D();
    const count = 150;
    const towers = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bMat, count);
    let bi = 0;
    for (let s = 22; s < spline.length && bi < count; s += 20) {
      const fr = spline.sample(s);
      for (const side of [-1, 1]) {
        if (bi >= count) break;
        const z = openZones.find((oz) => oz.side === side && s >= oz.start - 10 && s <= oz.end + 10);
        if (z && (Math.abs(s - (z.start + 6)) < 14 || Math.abs(s - (z.end - 6)) < 14)) continue;
        const baseEdge = z ? edgeX + z.extraW : edgeX;

        if (bi > 3 && (bi % 6) === 0) {
          const sk = cloneProp(bi % 12 === 0 ? 'skyscraper_a' : 'skyscraper_b');
          if (sk) {
            sk.traverse((o) => {
              if (o.isMesh && o.material) {
                o.material = bMat;
              }
            });
            const sz = sk.userData.size || new T.Vector3(14, 34, 14);
            const dist = baseEdge + sz.z * 0.5 + 4.0;
            const bYaw = Math.atan2(-side * fr.right.x, -side * fr.right.z);
            sk.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, -1.0);
            sk.rotation.y = bYaw;
            root.add(sk);
            addCollider(sk.position, bYaw, sz.x * 0.48, sz.z * 0.48, 'building');
            continue;
          }
        }
        const w = 9 + rand() * 8;
        const h = 24 + rand() * 44;
        const d = 9 + rand() * 8;
        const dist = baseEdge + 6.5 + rand() * 22;
        dummy.position.copy(fr.pos).addScaledVector(fr.right, side * dist).addScaledVector(fr.up, h * 0.35 - 6);
        dummy.rotation.set(0, -fr.yaw, 0);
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
      sign.position.copy(fr.pos).addScaledVector(fr.right, side * (edgeX + 5.5)).addScaledVector(fr.up, 11.5);
      sign.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      root.add(sign);
    }
  }

  // 7. START ARCH, FINISH ARCH & CHECKPOINT GATES
  const checkerTex = makeCheckerTexture();
  root.add(buildArch(spline, 0, 'start', theme, checkerTex));
  root.add(buildArch(spline, spline.length, 'finish', theme, checkerTex));
  for (let s = 380; s < spline.length - 220; s += 380) {
    if (!spline.isInTunnel(s) && !inAuthoredSection(s, 36)) root.add(buildArch(spline, s, 'gate', theme, checkerTex));
  }

  // Named landmarks and painted guidance. No colliders are added by the sign frames.
  const postGeo = new T.CylinderGeometry(.13,.25,1,6);
  const beamGeo = new T.BoxGeometry(1,.26,.45);
  const titleGeo = new T.PlaneGeometry(12,3);
  const arrowGeo = new T.PlaneGeometry(2.4,2.4).rotateX(-Math.PI/2);
  const paint=document.createElement('canvas');
  paint.width=64;paint.height=64;
  const brush=paint.getContext('2d');
  brush.lineWidth=7;
  brush.lineCap='round';
  brush.lineJoin='round';
  brush.strokeStyle='#ffffff';
  brush.beginPath();
  brush.moveTo(12,33);brush.lineTo(32,12);brush.lineTo(52,33);
  brush.moveTo(16,54);brush.lineTo(32,39);brush.lineTo(48,54);
  brush.stroke();
  const routeMarkerTex=new T.CanvasTexture(paint);
  routeMarkerTex.colorSpace=T.SRGBColorSpace;
  for (const data of dressing) {
    const {section} = data;
    const g = new T.Group();
    g.name = 'Course sector: ' + section.name;
    const matte = new T.MeshStandardMaterial({color:section.dark,metalness:.25,roughness:.45});
    const trim = new T.MeshBasicMaterial({color:section.color});
    const markMat = new T.MeshBasicMaterial({ color:section.color, map:routeMarkerTex, transparent:true,
      depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3 });
    const signS=section.start+6;
    const f=spline.sample(signS);
    g.position.copy(f.pos);
    g.quaternion.setFromRotationMatrix(spline.frameMatrix(signS));
    for (const side of [-1,1]) {
      const col = new T.Mesh(postGeo,matte);
      col.scale.y=8.6;
      col.position.set(side*(hw+.85),4.3,0);
      g.add(col);
      for (let j=0;j<3;j++) {
        const tag=new T.Mesh(beamGeo,trim);
        tag.position.set(col.position.x,2+j*1.38,0);
        tag.scale.x=.55;
        g.add(tag);
      }
    }
    const bar=new T.Mesh(beamGeo,matte);
    bar.scale.x=hw*2+2;
    bar.position.y=8.55;
    g.add(bar);
    const title=new T.Mesh(titleGeo,new T.MeshBasicMaterial({
      map:makeBillboardTexture(section.name.toUpperCase(),section.dark,section.color),side:T.DoubleSide,
    }));
    title.position.set(0,8.5,.28);
    g.add(title);
    root.add(g);
    for(const [i,[s,x]] of data.markers.entries()) {
      const fr=spline.sample(s);
      const mark=new T.Mesh(arrowGeo,markMat);
      mark.position.copy(fr.pos).addScaledVector(fr.right,x).addScaledVector(fr.up,Math.abs(x)>hw?.276:.056);
      mark.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
      const [nextS,nextX]=data.markers[i+1]||[section.end,0];
      mark.rotateY(-Math.atan2(nextX-x,Math.max(1,nextS-s)));
      root.add(mark);
    }
  }

  // 8. WIDE MEGA-RAMPS (5.4m wide across our 5 generous lanes!)
  const lanes = [-8.6, -4.3, 0, 4.3, 8.6];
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
  const rPos = rampGeo.attributes.position;
  const rUv = rampGeo.attributes.uv;
  for (let i = 0; i < rPos.count; i++) {
    rUv.setXY(i, (rPos.getX(i) + 2.7) / 5.4, (rPos.getZ(i) + 4.2) / 4.2);
  }
  rUv.needsUpdate = true;

  const ramps = [];
  const addRamp = (s, x, scale=1) => {
    const fr=spline.sample(s);
    const mesh=new T.Mesh(rampGeo,[rampSideMat,rampMat]);
    mesh.scale.y=scale;
    mesh.position.copy(fr.pos).addScaledVector(fr.right,x);
    mesh.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    mesh.castShadow=true;
    root.add(mesh);
    ramps.push({ s,x,halfW:2.75,halfL:4.2,height:2.05*scale });
  };
  const rampGap = (spline.length - 240) / track.rampCount;
  for (let i=0;i<track.rampCount;i++){
    const s=140+i*rampGap+(rand()-.5)*30;
    const x=lanes[Math.floor(rand()*lanes.length)];
    if (!inAuthoredSection(s, 35)) addRamp(s,x);
  }
  for(const item of dressing) for(const r of item.ramps) addRamp(r.s,r.x,r.scale);

  // 9. WIDE TURBO BOOST PADS
  const boostTex = makeBoostTexture(theme.night);
  const boostMat = new T.MeshBasicMaterial({ map: boostTex, polygonOffset: true, polygonOffsetFactor: -2 });
  const boostGeo = new T.PlaneGeometry(4.0, 9.5).rotateX(-Math.PI / 2);
  const boosts = [];
  const addBoost = (s,x,raised=false) => {
    const fr=spline.sample(s);
    const m=new T.Mesh(boostGeo,boostMat);
    m.position.copy(fr.pos).addScaledVector(fr.right,x).addScaledVector(fr.up,raised?.282:.06);
    m.quaternion.setFromRotationMatrix(spline.frameMatrix(s));
    root.add(m);
    boosts.push({ s,x,halfW:2.1,halfL:4.75,cooldown:0 });
  };
  const boostGap=(spline.length-220)/track.boostCount;
  for(let i=0;i<track.boostCount;i++){
    const s=95+i*boostGap+(rand()-.5)*26;
    const x=lanes[Math.floor(rand()*lanes.length)];
    if(!inAuthoredSection(s,10))addBoost(s,x);
  }
  for(const item of dressing)for(const pad of item.boosts)addBoost(pad.s,pad.x,pad.raised);

  // 10. GOLDEN SPINNING COINS (Main avenue, soaring ramp arcs AND bonus plaza shortcut arcs!)
  const coinGeo = new T.CylinderGeometry(0.6, 0.6, 0.16, 16).rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({
    color: '#ffd43b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.62,
    metalness: 0.68,
    roughness: 0.18,
    envMapIntensity: 1.2,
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
  for (const z of openZones) {
    // Rich golden coin trail inviting players to carve freely into every open plaza & boardwalk!
    const px = z.side * (edgeX + z.extraW * 0.42);
    for (let k = 0; k < 7; k++) {
      addCoin(z.start + 18 + k * 14, px, 1.35);
    }
  }
  for(const item of dressing)for(const c of item.coins)addCoin(c.s,c.x,c.y);
  for (let s = 70; s < spline.length - 80; s += 78) {
    const lane = lanes[Math.floor(rand() * lanes.length)];
    if(inAuthoredSection(s,27))continue;
    for (let k = 0; k < 5; k++) addCoin(s + k * 5.2, lane, 1.05);
  }

  // 11. DESTRUCTIBLE 3D PHYSICS PROPS
  const coneGeo = new T.ConeGeometry(0.45, 1.12, 10);
  const coneMat = new T.MeshStandardMaterial({ color: '#ff5e1a', roughness: 0.42 });
  const crateGeo = new T.BoxGeometry(1.25, 1.25, 1.25);
  const crateMat = new T.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.78 });
  const barrelGeo = new T.CylinderGeometry(0.5, 0.5, 1.32, 12);
  const barrelMat = new T.MeshStandardMaterial({ color: '#ef4444', roughness: 0.38, metalness: 0.3 });
  const barrierGeo = new RoundedBoxGeometry(3.4, 1.15, 0.6, 2, 0.08);
  const barrierMat = new T.MeshStandardMaterial({ map: checkerTex, color: '#ffcf33', roughness: 0.5 });

  const props = [];
  for(const item of dressing)for(const p of item.cones){
    const fr=spline.sample(p.s);
    const m=new T.Mesh(coneGeo,coneMat);
    m.position.copy(fr.pos).addScaledVector(fr.right,p.x).addScaledVector(fr.up,.56);
    m.castShadow=true;
    root.add(m);
    props.push({mesh:m,s:p.s,x:p.x,type:'cone',radius:.68,heavy:false,hit:false,color:'#ff5e1a'});
  }
  const corner = s => inAuthoredSection(s,14);
  const clusterGap = (spline.length - 200) / track.destructibleClusters;
  for (let i = 0; i < track.destructibleClusters; i++) {
    const baseS = 105 + i * clusterGap + (rand() - 0.5) * 18;
    if (corner(baseS) || ramps.some((r) => Math.abs(r.s - baseS) < 24)) continue;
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

  // 12. REAL KENNEY CC0 3D MOVING TRAFFIC VEHICLES ACROSS THE 5 WIDE LANES
  const traffic = [];
  const trafficGap = (spline.length - 300) / track.trafficCount;
  for (let i = 0; i < track.trafficCount; i++) {
    const s = 160 + i * trafficGap + rand() * 35;
    const lane = lanes[i % lanes.length];
    const carKey = CAR_KEYS[i % CAR_KEYS.length];
    const veh = buildTrafficVehicle(carKey);
    root.add(veh.mesh);
    traffic.push({
      ...veh,
      type: carKey,
      s,
      x: lane,
      speed: carKey === 'car_firetruck' || carKey === 'car_delivery' ? 20 : 24 + rand() * 8,
      nearMissed: false,
      hitCooldown: 0,
    });
  }

  const scenic = track.portal ? buildScenery(root, { track: track.portal, ramps: [] }, makeRng("landmarks:" + track.id), {
    spline, edge: edgeX + 1,
    clearance: (s, side) => {
      const zone = openZones.find(z => z.side === side && s >= z.start - 10 && s <= z.end + 10);
      return zone ? edgeX + zone.extraW + 2 : edgeX;
    },
  }) : null;

  let bayTime=0;
  function animateBay(distance, dt, reducedMotion) {
    if(dt<=0 || reducedMotion) return;
    bayTime+=dt;
    for(const {cloud,x,z,p,far} of coastClouds){
      const drift=Math.sin(bayTime*(far?.041:.059)+p)*9.4;
      cloud.position.x=x+drift;cloud.position.z=z+drift*.23;
    }
    for(const entry of bayBoats){
      if(Math.abs(entry.s-distance)>470) continue;
      const t=bayTime+entry.phase;
      const drift=Math.sin(t*.16)*3.25;
      const x=entry.wx+Math.sin(entry.heading)*drift,z=entry.wz+Math.cos(entry.heading)*drift;
      entry.boat.position.set(x,entry.y+Math.sin(t*1.14)*.19,z);
      entry.boat.rotation.x=Math.sin(t*.87)*.018;
      entry.boat.rotation.z=Math.sin(t*.94+.5)*.045;
      entry.wake.position.x=x;entry.wake.position.z=z;
    }
  }

  return {
    root,
    scenic,
    animateBay,
    skyDome,
    sun,
    sunDir,
    boostTex,
    oceanTex,
    ramps,
    boosts,
    sectors,
    coins,
    props,
    traffic,
    rails,
    openZones,
    colliders,
    spectators,
    getGroundInfo,
  };
}
