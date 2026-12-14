import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { EffectComposer } from '../vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/three/postprocessing/OutputPass.js';

import {
  STAGES,
  TRACK_HALF_WIDTH,
  snowTrackWidth,
  laneBounds,
  PLAYER_START_MASS,
  clamp,
  trackCenterX,
  trackSlopeX,
  groundHeightAt,
  massToRadius,
  applyGateEffect,
  resolveObstacleImpact,
  resolveBossClash,
  comboMultiplier,
  computeStars,
  stepAvalanche,
  generateStageLayout,
  loadProgress,
  saveProgress,
} from './rules.js?v=course-variety-1';
import { sectionSurface } from './course-setpieces.js?v=course-variety-1';
import { paintLandmarks, disposeLandmarks } from './course-landmarks.js?v=course-variety-1';
import { createTextureLibrary } from './textures.js';
import {
  createHeroSnowball,
  createGateMesh,
  buildPineInstancedForest,
  buildAlpineScenery,
  createIceFortress,
  createObstacleMesh,
  createBoostPadMesh,
  createGoldenStarMesh,
  createPowerupMesh,
  createRampMesh,
  createAvalancheWall,
} from './models.js?v=course-variety-1';
import { createStageBoss } from './bosses.js';
import { createParticleSystem } from './particles.js';
import { createAudio } from './audio.js';

// Detect software WebGL strictly by GPU renderer string (never user-agent)
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

// Pre-allocated scratch math helpers (zero GC inside render loop)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();

// DOM references
const mount = document.getElementById('canvas-mount');
const dangerVignette = document.getElementById('danger-vignette');
const impactFlash = document.getElementById('impact-flash');
const hudMassEl = document.getElementById('hud-mass');
const hudScoreEl = document.getElementById('hud-score');
const hudComboWrapEl = document.getElementById('hud-combo-wrap');
const hudComboEl = document.getElementById('hud-combo');
const buffShieldEl = document.getElementById('buff-shield');
const buffMagnetEl = document.getElementById('buff-magnet');
const hudStageNameEl = document.getElementById('hud-stage-name');
const hudAvTextEl = document.getElementById('hud-avalanche-text');
const slopeBarEl = document.getElementById('slope-bar');
const slopeFillEl = document.getElementById('slope-fill');
const avMarkerEl = document.getElementById('av-marker');
const playerMarkerEl = document.getElementById('player-marker');
const bossHudEl = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossHpTextEl = document.getElementById('boss-hp-text');
const bossHpFillEl = document.getElementById('boss-hp-fill');
const bossHpGhostEl = document.getElementById('boss-hp-ghost');
const calloutEl = document.getElementById('callout');
const btnDash = document.getElementById('btn-dash');
const dashRingFill = document.getElementById('dash-ring-fill');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');

const stagePickerEl = document.getElementById('stage-picker');
const btnStart = document.getElementById('btn-start');
const titleBestEl = document.getElementById('title-best');

const modalPause = document.getElementById('modal-pause');
const pauseSubtitle = document.getElementById('pause-subtitle');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseTitle = document.getElementById('btn-pause-title');

const modalResult = document.getElementById('modal-result');
const resultStarsEl = document.getElementById('result-stars');
const resultTitleEl = document.getElementById('result-title');
const resultSubEl = document.getElementById('result-sub');
const resultStatsEl = document.getElementById('result-stats');
const btnResultPrimary = document.getElementById('btn-result-primary');
const btnResultRetry = document.getElementById('btn-result-retry');
const btnResultTitle = document.getElementById('btn-result-title');
const noGlEl = document.getElementById('nogl');

const audio = createAudio();
const gateMotion = matchMedia('(prefers-reduced-motion: reduce)');

// --- WebGL Renderer & Scene Bootstrap ---
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
} catch {
  noGlEl.hidden = false;
  throw new Error('WebGL unavailable');
}

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.89;
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x52b0ff);
scene.fog = new THREE.FogExp2(0x9cd8ff, 0.0044);

// Mandatory procedural RoomEnvironment PBR reflection map on all devices
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(
  56,
  (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
  0.2,
  520
);

// Use direct rendering on WebKit: some drivers report a valid float target
// yet return an all-black frame once bloom begins. Emissive gates work in both paths.
const isWebKit = /AppleWebKit/i.test(navigator.userAgent) &&
  !/(Chrome|Chromium|Edg|OPR)\//i.test(navigator.userAgent);
const floatColor = renderer.extensions.has('EXT_color_buffer_float');
let composer = null;
let bloomPass = null;
if (!isSoftwareGl && !isWebKit && floatColor) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.18,
    0.42,
    0.99
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

// --- Warm/Cool 3-Point Alpine Daylight Rig (matching covers/snezhok-v2.jpg!) ---
const hemiLight = new THREE.HemisphereLight(0x90d2ff, 0x4573b4, 0.91);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4d8, 1.90);
sunLight.position.set(34, 48, 24);
sunLight.castShadow = !isSoftwareGl;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 140;
sunLight.shadow.camera.left = -28;
sunLight.shadow.camera.right = 28;
sunLight.shadow.camera.top = 28;
sunLight.shadow.camera.bottom = -28;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x74d8ff, 0.65);
rimLight.position.set(-28, 18, -32);
scene.add(rimLight);

const tex = createTextureLibrary(renderer);

// Sky Dome + Radiant Golden Alpine Sun Sprite (upper-right sky like snezhok-v2.jpg)
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(420, 28, 18),
  new THREE.MeshBasicMaterial({ map: tex.skyMap, side: THREE.BackSide, fog: false, depthWrite: false })
);
scene.add(skyDome);

const sunSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: tex.sunGlowMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
);
sunSprite.scale.set(92, 92, 1);
scene.add(sunSprite);

const particles = createParticleSystem(scene, tex);
const hero = createHeroSnowball(tex, isSoftwareGl);
scene.add(hero.root);

const avalanche = createAvalancheWall(tex);
scene.add(avalanche.group);

// --- Game State & Stage Scene Container ---
let progress = loadProgress();
let selectedStageIdx = 0;
let gameState = 'title'; // 'title' | 'playing' | 'paused' | 'gameover'

let stageGroup = null;
let layout = null;
let gateMeshes = [];
let obstacleMeshes = [];
let clumpMeshes = [];
let boostMeshes = [];
let starMeshes = [];
let powerupMeshes = [];
let bossActor = null;
let bossProjectiles = [];

// Live simulation state
const sim = {
  time: 0,
  runTime: 0,
  x: 0,
  y: 0,
  z: 0,
  laneOffset: 0,
  targetLaneOffset: 0,
  steerVel: 0,
  vy: 0,
  airborne: false,
  speed: 30,
  speedBonus: 0,
  mass: PLAYER_START_MASS,
  radius: massToRadius(PLAYER_START_MASS),
  score: 0,
  combo: 0,
  starsCollected: 0,
  shieldActive: false,
  magnetTimer: 0,
  dashCharge: 60,
  dashTimer: 0,
  avalancheZ: 42,
  avalancheDanger: 0,
  hitstop: 0,
  trauma: 0,
  squashX: 1,
  squashY: 1,
  trailTimer: 0,
  sprayTimer: 0,
  fortressesSmashed: 0,
  gatesHit: 0,
  bossHp: 170,
  bossMaxHp: 170,
  bossTelegraphTimer: 0,
  bossThrowCooldown: 2.2,
  bossDefeated: false,
  bossDefeatT: 0,
  endingBeatTimer: 0,
  pendingOutcome: null,
  lastHudMass: -1,
  lastHudScore: -1,
  lastHudCombo: -1,
};

let calloutTimer = 0;

function showCallout(text, isBad = false) {
  calloutEl.textContent = text;
  calloutEl.classList.toggle('bad', isBad);
  calloutEl.classList.add('show');
  calloutTimer = 1.05;
}

function flashScreen(color = 'rgba(148, 238, 255, 0.55)') {
  impactFlash.style.background = color;
  impactFlash.style.opacity = '1';
  window.setTimeout(() => {
    impactFlash.style.opacity = '0';
  }, 90);
}

/**
 * Builds the continuous sculpted alpine valley floor + groomed carved-groove ski run ribbon.
 */
function buildTerrain(stageIdx, stageLength) {
  const group = new THREE.Group();
  const zStart = 55;
  const zEnd = -(stageLength + 95);
  const totalLen = zStart - zEnd;
  const width = 128;
  const segX = 60;
  const segZ = Math.min(710, Math.max(220, Math.round(totalLen / 4.5)));
  const trackReps = Math.round(totalLen / 16);
  tex.trackMap.repeat.set(1, trackReps);
  tex.trackBump.repeat.set(1, trackReps);

  const valleyGeo = new THREE.PlaneGeometry(width, totalLen, segX, segZ);
  valleyGeo.rotateX(-Math.PI / 2);

  const pos = valleyGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  // Preserve the plane winding: the sunlit snow faces up and the road texture is visible.
  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    const z = zEnd + pos.getZ(i) + totalLen * 0.5;
    const cx = trackCenterX(z, stageIdx);
    const worldX = cx + localX;
    const y = groundHeightAt(worldX, z, stageIdx);
    pos.setXYZ(i, worldX, y, z);

    // Subtle vertex shading: crisp bright sunlit snow on banks, slightly cool blue tint in deep valley flanks
    const dx = Math.abs(localX);
    const shade = dx < TRACK_HALF_WIDTH ? 0.99 : Math.max(0.86, 1.0 - (dx - TRACK_HALF_WIDTH) * 0.004);
    colors[i * 3] = shade * 0.96;
    colors[i * 3 + 1] = shade * 0.985;
    colors[i * 3 + 2] = Math.min(1, shade * 1.04);
  }
  valleyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  valleyGeo.computeVertexNormals();

  const valleyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex.snowMap,
    bumpMap: tex.snowBump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xc2e2ff),
  });
  const valleyMesh = new THREE.Mesh(valleyGeo, valleyMat);
  valleyMesh.receiveShadow = true;
  group.add(valleyMesh);

  // Groomed ski-slope carved-groove track ribbon sitting cleanly +0.03 above valley center
  const trackW = TRACK_HALF_WIDTH * 2.04;
  const trackGeo = new THREE.PlaneGeometry(trackW, totalLen, 22, segZ);
  trackGeo.rotateX(-Math.PI / 2);
  const tPos = trackGeo.attributes.position;
  const trackColor = new Float32Array(tPos.count * 3);
  for (let i = 0; i < tPos.count; i++) {
    const localX = tPos.getX(i);
    const z = zEnd + tPos.getZ(i) + totalLen * 0.5;
    const cx = trackCenterX(z, stageIdx);
    // Retain the texture density on the central piste; only fan out its shoulders.
    const n = localX / (trackW * 0.5);
    const side = Math.sign(n);
    const edge = snowTrackWidth(z, stageIdx, side) - TRACK_HALF_WIDTH;
    const expandedX = localX + side * edge * Math.max(0, (Math.abs(n) - 0.46) / 0.54);
    const worldX = cx + expandedX;
    const blend = Math.min(1, edge / 5) * Math.max(0, (Math.abs(expandedX) - 9.4) / 6);
    trackColor[i * 3] = 1 - blend * 0.14;
    trackColor[i * 3 + 1] = 1 - blend * 0.045;
    trackColor[i * 3 + 2] = 1;
    const y = groundHeightAt(worldX, z, stageIdx) + 0.09;
    tPos.setXYZ(i, worldX, y, z);
  }
  trackGeo.setAttribute('color', new THREE.BufferAttribute(trackColor, 3));
  trackGeo.computeVertexNormals();

  const trackMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.trackMap,
    vertexColors: true,
    bumpMap: tex.trackBump,
    bumpScale: 0.075,
    roughness: 0.58,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.receiveShadow = true;
  group.add(trackMesh);

  return group;
}

// Low powder-route markers guide the turn out and rejoin without obstructing the ball.
function powderMarkers(layout, stageIdx) {
  const starts = layout.boosts.filter(b => b.id.startsWith('powder-'));
  const specs = starts.flatMap(b => {
    const start = -b.z - 86;
    return [[start + 18, 9.2], [start + 34, 12.6], [start + 53, 17.5],
      [start + 80, 18.5], [start + 104, 15.6], [start + 119, 12.2]].map(
      ([s, x]) => ({ z: -s, lane: Math.sign(b.laneX) * x }));
  });
  const base = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.09, 1.65, 6),
    new THREE.MeshStandardMaterial({ color: 0x7abecc, roughness: 0.62 }), specs.length);
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0.72, 0, 0.72, 0.46, 0, 0, 0.22, 0,
  ], 3));
  flagGeo.computeVertexNormals();
  const flag = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({
    color: 0x31c8e8, emissive: 0x1d7f9b, emissiveIntensity: 0.32, side: THREE.DoubleSide,
  }), specs.length);
  const mount = new THREE.Object3D();
  for (const [i, { z, lane }] of specs.entries()) {
    const x = trackCenterX(z, stageIdx) + lane;
    mount.position.set(x, groundHeightAt(x, z, stageIdx) + 0.8, z);
    mount.rotation.y = Math.sign(lane) * -0.22;
    if (lane < 0) mount.rotation.y += Math.PI;
    mount.updateMatrix();
    base.setMatrixAt(i, mount.matrix);
    flag.setMatrixAt(i, mount.matrix);
  }
  const group = new THREE.Group();
  group.name = 'Powder route markers';
  group.add(base, flag);
  return group;
}

function applyStageTheme(stage) {
  const th = stage.theme;
  if (!th) return;
  scene.background.setHex(th.bgColor);
  scene.fog.color.setHex(th.fogColor);
  skyDome.material.map = tex.getSkyTexture(th);
  skyDome.material.needsUpdate = true;
  sunLight.color.setHex(th.sunColor);
  hemiLight.color.setHex(th.hemiSky);
  hemiLight.groundColor.setHex(th.hemiGround);
  rimLight.color.setHex(th.rimColor);
}

/**
 * Rebuilds the entire 3D alpine course for the selected stage.
 */
function buildStage(stageIdx) {
  if (stageGroup) {
    for (const gate of gateMeshes) gate.iceLight.shell.material.dispose();
    disposeLandmarks(stageGroup.getObjectByName('Authored snow course landmarks'));
    scene.remove(stageGroup);
    stageGroup.getObjectByName('Powder route markers')?.children.forEach(child => {
      child.material.dispose();
      child.dispose();
    });
    stageGroup.traverse((child) => {
      if (child.isMesh && child.geometry) child.geometry.dispose();
    });
  }

  stageGroup = new THREE.Group();
  scene.add(stageGroup);

  layout = generateStageLayout(stageIdx);
  const stage = layout.stage;
  applyStageTheme(stage);

  // Terrain, biome-tinted snow-laden alpine forest, boulders & mountain peaks
  stageGroup.add(buildTerrain(stageIdx, stage.length), powderMarkers(layout, stageIdx), paintLandmarks(layout, stageIdx));
  stageGroup.add(
    buildPineInstancedForest(stageIdx, stage.length, tex, isSoftwareGl, stage.theme?.foliageRgb)
  );
  stageGroup.add(buildAlpineScenery(stageIdx, stage.length, tex, isSoftwareGl));

  // Glowing Multiplier & Hazard Arch Gates (stationary & moving!)
  gateMeshes = layout.gates.map((gate) => {
    const built = createGateMesh(gate, tex, isSoftwareGl);
    const cx = trackCenterX(gate.z, stageIdx);
    const x = cx + gate.laneX;
    const y = groundHeightAt(x, gate.z, stageIdx);
    built.group.position.set(x, y, gate.z);
    built.group.rotation.y = Math.atan(-trackSlopeX(gate.z, stageIdx));
    stageGroup.add(built.group);
    return { data: gate, ...built };
  });

  // Destructible Ice Fortresses, Boulders, Logs & Rolling Cross-Slope Boulders
  obstacleMeshes = layout.obstacles.map((obs) => {
    const cx = trackCenterX(obs.z, stageIdx);
    const x = cx + obs.laneX;
    const y = groundHeightAt(x, obs.z, stageIdx);
    if (obs.kind === 'fortress') {
      const built = createIceFortress(obs, tex, isSoftwareGl);
      built.group.position.set(x, y, obs.z);
      built.group.rotation.y = Math.atan(-trackSlopeX(obs.z, stageIdx));
      stageGroup.add(built.group);
      return { data: obs, group: built.group, badge: built.badge, shattered: false };
    }
    const mesh = createObstacleMesh(obs, tex, isSoftwareGl);
    mesh.position.set(x, y, obs.z);
    stageGroup.add(mesh);
    return { data: obs, group: mesh, shattered: false };
  });

  // Ski-Jump Ramps
  layout.ramps.forEach((ramp) => {
    const rMesh = createRampMesh(ramp, tex, isSoftwareGl);
    const cx = trackCenterX(ramp.z, stageIdx);
    const x = cx + ramp.laneX;
    const y = groundHeightAt(x, ramp.z, stageIdx);
    rMesh.position.set(x, y - 0.05, ramp.z);
    rMesh.rotation.y = Math.atan(-trackSlopeX(ramp.z, stageIdx));
    stageGroup.add(rMesh);
  });

  // Golden Turbo Boost Pads flush on the ski run
  boostMeshes = layout.boosts.map((boost) => {
    const bMesh = createBoostPadMesh(boost, tex);
    const cx = trackCenterX(boost.z, stageIdx);
    const x = cx + boost.laneX;
    const y = groundHeightAt(x, boost.z, stageIdx);
    bMesh.position.set(x, y, boost.z);
    bMesh.rotation.y = Math.atan(-trackSlopeX(boost.z, stageIdx));
    bMesh.rotation.x = 0.11; // Match downhill slope grade
    stageGroup.add(bMesh);
    return { data: boost, mesh: bMesh };
  });

  // Spinning Golden Alpine Stars
  starMeshes = layout.stars.map((st) => {
    const sMesh = createGoldenStarMesh();
    const cx = trackCenterX(st.z, stageIdx);
    const x = cx + st.laneX;
    const y = groundHeightAt(x, st.z, stageIdx) + st.heightOffset;
    sMesh.position.set(x, y, st.z);
    stageGroup.add(sMesh);
    return { data: st, mesh: sMesh, baseY: y };
  });

  // Floating Power-Up Orbs (Ice Shield & Snow Magnet)
  powerupMeshes = layout.powerups.map((pw) => {
    const pMesh = createPowerupMesh(pw.kind);
    const cx = trackCenterX(pw.z, stageIdx);
    const x = cx + pw.laneX;
    const y = groundHeightAt(x, pw.z, stageIdx) + 1.9;
    pMesh.position.set(x, y, pw.z);
    stageGroup.add(pMesh);
    return { data: pw, mesh: pMesh, baseY: y };
  });

  // Collectible Sparkling Snow Clumps
  const clumpGeo = new THREE.IcosahedronGeometry(0.68, 1);
  const clumpMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.snowMap,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    clearcoat: 0.7,
  });
  clumpMeshes = layout.clumps.map((c) => {
    const m = new THREE.Mesh(clumpGeo, clumpMat);
    const cx = trackCenterX(c.z, stageIdx);
    const x = cx + c.laneX;
    const y = groundHeightAt(x, c.z, stageIdx) + 0.68;
    m.position.set(x, y, c.z);
    m.castShadow = !isSoftwareGl;
    stageGroup.add(m);
    return { data: c, mesh: m, baseY: y };
  });

  // Bespoke 3D Super Boss for this track!
  bossActor = createStageBoss(stage.bossType, tex, isSoftwareGl);
  placeBossForState(gameState === 'title');
  stageGroup.add(bossActor.root);

  // Clear old boss projectiles
  bossProjectiles = [];
}

/**
 * On Title Screen: positions the selected track's real 3D Super Boss behind the opening blue arches.
 * On Gameplay: moves them to their citadel at the foot of the mountain slope.
 */
function placeBossForState(isTitleVista) {
  if (!bossActor || !layout) return;
  const bz = isTitleVista ? -116 : layout.bossZ;
  const bx = isTitleVista ? trackCenterX(bz, selectedStageIdx) + 4.8 : trackCenterX(bz, selectedStageIdx);
  const by = groundHeightAt(bx, bz, selectedStageIdx) - 0.5;
  bossActor.root.position.set(bx, by, bz);
  bossActor.root.scale.setScalar(isTitleVista ? 1.16 : 1.08);
  bossActor.kingBody.scale.setScalar(1);
  bossActor.kingBody.rotation.set(0, 0, 0);
  bossActor.kingBody.position.y = 1.6;
}

// --- Stage Picker UI (all 5 tracks & unique super bosses immediately selectable!) ---
function renderStagePicker() {
  stagePickerEl.innerHTML = '';
  STAGES.forEach((st, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-btn' + (idx === selectedStageIdx ? ' active' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(idx === selectedStageIdx));
    const earned = progress.stars[idx] || 0;
    const starsStr = '★'.repeat(earned) + '☆'.repeat(3 - earned);
    const shortBoss = st.bossName.charAt(0) + st.bossName.slice(1).toLowerCase();
    btn.innerHTML = `<span class="st-num">ТРАССА ${idx + 1} · ${st.length}м</span><span class="st-name">${st.name}</span><span class="st-boss">${shortBoss}</span><span class="st-stars">${starsStr}</span>`;
    btn.addEventListener('click', () => {
      selectedStageIdx = idx;
      buildStage(selectedStageIdx);
      resetTitlePose();
      renderStagePicker();
    });
    stagePickerEl.appendChild(btn);
  });

  if (progress.bestScore > 0) {
    titleBestEl.hidden = false;
    titleBestEl.textContent = `Лучший счёт: ${progress.bestScore}`;
  } else {
    titleBestEl.hidden = true;
  }
}

function setState(next) {
  gameState = next;
  document.body.dataset.state = next;
  modalPause.hidden = next !== 'paused';
  modalResult.hidden = next !== 'gameover';
  if (next !== 'playing') {
    keys.clear();
    pointerSteerActive = false;
    audio.updateLoopBeds(false, 0, 1, 0, false);
  }
}

function resetTitlePose() {
  sim.x = -2.65;
  sim.z = -5.8;
  sim.y = groundHeightAt(sim.x, sim.z, selectedStageIdx);
  sim.radius = 1.36;
  hero.setRadius(sim.radius);
  hero.root.position.set(sim.x, sim.y, sim.z);
  hero.rig.rotation.set(-0.04, Math.PI + 0.34, 0.06);
  hero.bodyScale.scale.set(sim.radius, sim.radius, sim.radius);
  hero.shieldBubble.visible = false;
  hero.magnetRing.visible = false;
  avalanche.group.visible = false;
  placeBossForState(true);
  dangerVignette.style.opacity = '0';

  camera.fov = 53;
  camera.updateProjectionMatrix();
  camera.position.set(0.05, sim.y + 2.35, sim.z + 6.45);
  _camCurrentLook.set(0.65, sim.y + 1.45, sim.z - 28);
  camera.lookAt(_camCurrentLook);
}

function startRun(stageIdx = selectedStageIdx) {
  audio.unlock();
  selectedStageIdx = clamp(stageIdx, 0, STAGES.length - 1);
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }

  buildStage(selectedStageIdx);
  particles.reset();

  const stage = layout.stage;
  sim.runTime = 0;
  sim.z = -4;
  sim.laneOffset = 0;
  sim.targetLaneOffset = 0;
  sim.steerVel = 0;
  sim.x = trackCenterX(sim.z, selectedStageIdx);
  sim.y = groundHeightAt(sim.x, sim.z, selectedStageIdx);
  sim.vy = 0;
  sim.airborne = false;
  sim.speed = stage.baseSpeed;
  sim.speedBonus = 0;
  sim.mass = PLAYER_START_MASS;
  sim.radius = massToRadius(sim.mass);
  sim.score = 0;
  sim.combo = 0;
  sim.starsCollected = 0;
  sim.shieldActive = false;
  sim.magnetTimer = 0;
  sim.dashCharge = 60;
  sim.dashTimer = 0;
  sim.avalancheZ = sim.z + 44;
  sim.avalancheDanger = 0;
  sim.hitstop = 0;
  sim.trauma = 0;
  sim.squashX = 1.15;
  sim.squashY = 0.85;
  sim.fortressesSmashed = 0;
  sim.shownSection = null;
  sim.gatesHit = 0;
  sim.bossHp = stage.bossHp;
  sim.bossMaxHp = stage.bossHp;
  sim.bossTelegraphTimer = 0;
  sim.bossThrowCooldown = 1.6;
  sim.bossDefeated = false;
  sim.bossDefeatT = 0;
  sim.endingBeatTimer = 0;
  sim.pendingOutcome = null;
  sim.lastHudMass = -1;
  sim.lastHudScore = -1;
  sim.lastHudCombo = -1;

  placeBossForState(false);
  avalanche.group.visible = true;

  hero.setRadius(sim.radius);
  hero.root.position.set(sim.x, sim.y, sim.z);
  hero.rig.rotation.set(0, 0, 0);
  hero.shieldBubble.visible = false;
  hero.magnetRing.visible = false;

  // High elevated chase camera so snowball stays in the lower third & the whole track ahead is wide open!
  camera.fov = camera.aspect < 0.85 ? 64 : 58;
  camera.updateProjectionMatrix();
  camera.position.set(sim.x, sim.y + 7.6 + sim.radius * 2.55, sim.z + 11.4 + sim.radius * 3.8);
  const initLookZ = sim.z - 34;
  const initLookY = groundHeightAt(sim.x, initLookZ, selectedStageIdx) + 0.8;
  _camCurrentLook.set(sim.x, initLookY, initLookZ);
  camera.lookAt(_camCurrentLook);

  hudStageNameEl.textContent = stage.name;
  pauseSubtitle.textContent = `${stage.name} · ${stage.subtitle}`;
  bossNameEl.textContent = stage.bossName;
  slopeBarEl.hidden = false;
  bossHudEl.hidden = true;
  dangerVignette.style.opacity = '0';

  updateHud(true);
  setState('playing');
  showCallout('ВПЕРЁД!');
}

function triggerDash() {
  if (gameState !== 'playing') return;
  if (sim.dashCharge < 100 || sim.dashTimer > 0) return;
  sim.dashCharge = 0;
  sim.dashTimer = 2.1;
  sim.speedBonus = Math.max(sim.speedBonus, 14);
  sim.squashX = 0.86;
  sim.squashY = 1.16;
  sim.trauma = Math.max(sim.trauma, 0.25);
  audio.dash();
  flashScreen('rgba(110, 232, 255, 0.42)');
  showCallout('СНЕЖНЫЙ РЫВОК!');
}

function finishRun(outcome) {
  // Freeze immutable end-of-run snapshot
  const stage = layout.stage;
  const distPct = Math.round(clamp(-sim.z / stage.length, 0, 1) * 100);
  const finalScore = Math.round(sim.score + (outcome.victory ? sim.mass * 10 : 0));
  const stars = outcome.victory ? computeStars(sim.mass, selectedStageIdx) : 0;

  if (finalScore > progress.bestScore) {
    progress.bestScore = finalScore;
  }
  if (outcome.victory) {
    if (stars > (progress.stars[selectedStageIdx] || 0)) {
      progress.stars[selectedStageIdx] = stars;
    }
    if (selectedStageIdx + 1 < STAGES.length && progress.unlockedStage < selectedStageIdx + 1) {
      progress.unlockedStage = selectedStageIdx + 1;
    }
    audio.victory();
  } else {
    audio.defeat();
  }
  saveProgress(progress);
  renderStagePicker();

  // Populate focused Victory / Defeat modal
  resultStarsEl.hidden = !outcome.victory;
  if (outcome.victory) {
    const starSvgs = resultStarsEl.querySelectorAll('svg');
    starSvgs.forEach((svg, i) => svg.classList.toggle('lit', i < stars));
    resultTitleEl.textContent =
      selectedStageIdx === STAGES.length - 1 ? 'Король повержен!' : 'Спуск пройден!';
    resultSubEl.textContent = `Ледяная крепость и ${stage.bossName.toLowerCase()} разлетелись вдребезги!`;
    resultStatsEl.innerHTML = `
      <div class="stat-tile"><span>КОМ</span><strong>${Math.round(sim.mass)}</strong></div>
      <div class="stat-tile"><span>СЧЁТ</span><strong>${finalScore}</strong></div>
      <div class="stat-tile"><span>ВРЕМЯ</span><strong>${Math.round(sim.runTime)}с</strong></div>
    `;
    const hasNext = selectedStageIdx + 1 < STAGES.length;
    btnResultPrimary.textContent = hasNext ? 'Следующий спуск ▶' : 'Сыграть снова';
    btnResultPrimary.dataset.action = hasNext ? 'next' : 'retry';
  } else {
    resultTitleEl.textContent = outcome.reason === 'avalanche' ? 'Накрыла лавина!' : 'Крепость устояла!';
    resultSubEl.textContent =
      outcome.reason === 'avalanche'
        ? 'Синие ворота ×2 и рывок (Пробел) помогут оторваться от лавины.'
        : `У босса осталось ${outcome.bossRemainingHp} прочности — собери больше ворот ×2 и ×3!`;
    resultStatsEl.innerHTML = `
      <div class="stat-tile"><span>ПУТЬ</span><strong>${distPct}%</strong></div>
      <div class="stat-tile"><span>КОМ</span><strong>${Math.round(sim.mass)}</strong></div>
      <div class="stat-tile"><span>РЕКОРД</span><strong>${progress.bestScore}</strong></div>
    `;
    btnResultPrimary.textContent = 'Попробовать снова';
    btnResultPrimary.dataset.action = 'retry';
  }

  setState('gameover');
}

function updateHud(force = false) {
  const m = Math.round(sim.mass);
  const s = Math.round(sim.score);
  const cMult = comboMultiplier(sim.combo);
  if (force || m !== sim.lastHudMass) {
    hudMassEl.textContent = String(m);
    sim.lastHudMass = m;
  }
  if (force || s !== sim.lastHudScore) {
    hudScoreEl.textContent = String(s);
    sim.lastHudScore = s;
  }
  if (force || cMult !== sim.lastHudCombo) {
    hudComboWrapEl.hidden = cMult < 2;
    hudComboEl.textContent = `×${cMult}`;
    sim.lastHudCombo = cMult;
  }

  buffShieldEl.hidden = !sim.shieldActive;
  buffMagnetEl.hidden = sim.magnetTimer <= 0;
  if (sim.magnetTimer > 0) {
    buffMagnetEl.textContent = `МАГНИТ ${Math.ceil(sim.magnetTimer)}с`;
  }

  const stage = layout.stage;
  const prog = clamp(-sim.z / stage.length, 0, 1);
  const inBossZone = prog >= 0.88;

  slopeBarEl.hidden = inBossZone;
  bossHudEl.hidden = !inBossZone;

  if (!inBossZone) {
    slopeFillEl.style.transform = `scaleX(${prog.toFixed(4)})`;
    playerMarkerEl.style.left = `${(prog * 100).toFixed(1)}%`;

    const avProg = clamp(-sim.avalancheZ / stage.length, 0, 1);
    avMarkerEl.style.left = `${(avProg * 100).toFixed(1)}%`;
    avMarkerEl.style.opacity = sim.avalancheDanger > 0.15 ? '1' : '0.45';

    const gapMeters = Math.max(0, Math.round(sim.avalancheZ - sim.z));
    if (sim.avalancheDanger > 0.55) {
      hudAvTextEl.textContent = `Лавина! ${gapMeters} м`;
      hudAvTextEl.classList.add('danger');
    } else {
      hudAvTextEl.textContent = `Отрыв ${gapMeters} м`;
      hudAvTextEl.classList.remove('danger');
    }
  } else {
    const hpRatio = clamp(sim.bossHp / sim.bossMaxHp, 0, 1);
    bossHpTextEl.textContent = `${Math.round(sim.bossHp)} / ${sim.bossMaxHp}`;
    bossHpFillEl.style.transform = `scaleX(${hpRatio.toFixed(4)})`;
    bossHpGhostEl.style.transform = `scaleX(${hpRatio.toFixed(4)})`;
  }

  // Dash ring meter (circumference ~ 170)
  const charge01 = clamp(sim.dashCharge / 100, 0, 1);
  dashRingFill.style.strokeDashoffset = String((170 * (1 - charge01)).toFixed(1));
  btnDash.classList.toggle('ready', charge01 >= 1 && sim.dashTimer <= 0);
}

// --- Unified Keyboard + Pointer/Touch Input ---
const keys = new Set();
let pointerSteerActive = false;
let pointerStartX = 0;
let laneAtPointerStart = 0;

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (gameState === 'playing') {
      e.preventDefault();
      setState('paused');
    } else if (gameState === 'paused') {
      e.preventDefault();
      setState('playing');
    }
    return;
  }
  if (e.code === 'KeyM') {
    toggleMute();
    return;
  }
  if (gameState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    startRun(selectedStageIdx);
    return;
  }
  if (gameState === 'playing' && e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) triggerDash();
    return;
  }
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  pointerSteerActive = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.clear();
    pointerSteerActive = false;
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (gameState !== 'playing') return;
  audio.unlock();
  pointerSteerActive = true;
  pointerStartX = e.clientX;
  laneAtPointerStart = sim.targetLaneOffset;
  renderer.domElement.setPointerCapture?.(e.pointerId);
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!pointerSteerActive || gameState !== 'playing') return;
  const rect = renderer.domElement.getBoundingClientRect();
  const dxPx = e.clientX - pointerStartX;
  const norm = dxPx / Math.max(220, rect.width * 0.42);
  const [left, right] = laneBounds(sim.z, selectedStageIdx, sim.radius);
  const wanted = laneAtPointerStart + norm * TRACK_HALF_WIDTH * 1.85;
  sim.targetLaneOffset = clamp(wanted, left, right);
  if (wanted !== sim.targetLaneOffset) laneAtPointerStart += sim.targetLaneOffset - wanted;
});

const stopPointerSteer = () => {
  pointerSteerActive = false;
};
renderer.domElement.addEventListener('pointerup', stopPointerSteer);
renderer.domElement.addEventListener('pointercancel', stopPointerSteer);

// --- UI Button Wiring ---
function toggleMute() {
  const next = !audio.isMuted();
  audio.setMuted(next);
  btnMute.setAttribute('aria-pressed', String(next));
}

btnStart.addEventListener('click', () => startRun(selectedStageIdx));
btnDash.addEventListener('click', (e) => {
  e.currentTarget.blur();
  triggerDash();
});
btnMute.addEventListener('click', (e) => {
  e.currentTarget.blur();
  toggleMute();
});
btnPause.addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (gameState === 'playing') setState('paused');
});
btnResume.addEventListener('click', () => setState('playing'));
btnPauseRestart.addEventListener('click', () => startRun(selectedStageIdx));
btnPauseTitle.addEventListener('click', () => {
  setState('title');
  resetTitlePose();
});
btnResultPrimary.addEventListener('click', () => {
  if (btnResultPrimary.dataset.action === 'next' && selectedStageIdx + 1 < STAGES.length) {
    startRun(selectedStageIdx + 1);
  } else {
    startRun(selectedStageIdx);
  }
});
btnResultRetry.addEventListener('click', () => startRun(selectedStageIdx));
btnResultTitle.addEventListener('click', () => {
  setState('title');
  resetTitlePose();
});

// --- Boss-Specific Attacks (unique projectiles per Super Boss!) ---
const bossBoulderGeo = new THREE.DodecahedronGeometry(1.38, 1);
const bossCrystalGeo = new THREE.OctahedronGeometry(1.5, 0);
const bossOrbGeo = new THREE.SphereGeometry(1.15, 14, 12);

const bossIceMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  map: tex.iceMap,
  roughness: 0.16,
  clearcoat: 1.0,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.45,
});
const bossEmeraldMat = new THREE.MeshBasicMaterial({ color: 0x48ffc4 });
const bossPlasmaMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });

function spawnBossProjectile() {
  if (!stageGroup || !bossActor || !layout) return;
  const bType = layout.stage.bossType;
  const originX = bossActor.root.position.x;
  const originZ = bossActor.root.position.z + 5;

  const pushProj = (geo, mat, startX, vx, vz, hopAmp = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    const by = groundHeightAt(startX, originZ, selectedStageIdx) + 1.6;
    mesh.position.set(startX, by, originZ);
    stageGroup.add(mesh);
    bossProjectiles.push({ mesh, x: startX, z: originZ, vx, vz, hopAmp, age: 0, active: true });
  };

  if (bType === 'ice-golem') {
    // Twin sweeping glacier crystal shards!
    pushProj(bossCrystalGeo, bossIceMat, originX - 4.4, -1.8, 26);
    pushProj(bossCrystalGeo, bossIceMat, originX + 4.4, 1.8, 26);
  } else if (bType === 'yeti-titan') {
    // Huge bouncing snow-boulder hopping down the track!
    const bx = originX + (Math.random() > 0.5 ? 3.2 : -3.2);
    pushProj(bossBoulderGeo, bossIceMat, bx, clamp((sim.x - bx) * 0.46, -6.2, 6.2), 25, 2.8);
  } else if (bType === 'frost-dragon') {
    // 3-way fast emerald frost orb fan!
    [-4.2, 0, 4.2].forEach((vx) => {
      pushProj(bossOrbGeo, bossEmeraldMat, originX, vx, 30);
    });
  } else if (bType === 'frost-emperor') {
    // Triple-lane royal plasma ice barrage!
    [-5.5, 0, 5.5].forEach((offsetX) => {
      pushProj(bossCrystalGeo, bossPlasmaMat, originX + offsetX, (sim.x - (originX + offsetX)) * 0.14, 29);
    });
  } else {
    // Snowman King: classic heavy ice boulder
    const bx = originX + (Math.random() > 0.5 ? 3.5 : -3.5);
    pushProj(bossBoulderGeo, bossIceMat, bx, clamp((sim.x - bx) * 0.42, -5.5, 5.5), 24);
  }
}

// --- Simulation Step ---
function stepSimulation(rawDt) {
  const dt = Math.min(rawDt, 0.05);
  sim.time += dt;

  if (gameState === 'playing' || gameState === 'title') {
    for (const gate of gateMeshes) {
      const ahead = sim.z - gate.data.z;
      if (ahead > -60 && ahead < 145) gate.iceLight.update(sim.time, !gateMotion.matches);
    }
  }

  // Scroll glowing boost chevrons forward down the track
  tex.boostPadMap.offset.y = (sim.time * 1.8) % 1;

  // Callout fade timer
  if (calloutTimer > 0) {
    calloutTimer -= dt;
    if (calloutTimer <= 0) calloutEl.classList.remove('show');
  }

  // Camera shake trauma decay always runs in real dt
  sim.trauma = Math.max(0, sim.trauma - dt * 1.45);

  if (gameState === 'title') {
    // Live 3D Hero Showcase matching covers/snezhok-v2.jpg with selected track's biome & Super Boss!
    hero.animate(dt, sim.time, 26, -3.5, false, false, true);
    hero.root.position.y = sim.y + Math.sin(sim.time * 4.5) * 0.06;
    if (bossActor) bossActor.animate(sim.time, false, false, 0);

    sim.sprayTimer -= dt;
    if (sim.sprayTimer <= 0) {
      sim.sprayTimer = 0.055;
      particles.emitSnowSpray(sim.x, sim.y, sim.z, sim.radius, 22, -4.5, 2);
    }
    particles.update(dt, sim.x, sim.y, sim.z);

    // Subtle breathing showcase camera parallax
    camera.position.set(
      0.05 + Math.sin(sim.time * 0.42) * 0.34,
      sim.y + 2.35 + Math.cos(sim.time * 0.55) * 0.12,
      sim.z + 6.45
    );
    _camTargetLook.set(0.65, sim.y + 1.45, sim.z - 28);
    camera.lookAt(_camTargetLook);

    const sunOff = layout?.stage?.theme?.sunPosOffset || [86, 68, -185];
    skyDome.position.copy(camera.position);
    sunSprite.position.set(
      camera.position.x + sunOff[0] * 0.78,
      camera.position.y + sunOff[1] * 0.88,
      camera.position.z + sunOff[2]
    );
    sunLight.position.set(sim.x + 34, sim.y + 46, sim.z + 22);
    sunLight.target.position.set(sim.x, sim.y, sim.z - 14);
    return;
  }

  if (gameState !== 'playing') {
    particles.update(dt * 0.25, sim.x, sim.y, sim.z);
    return;
  }

  // Ending dramatic beat (victory shatter / defeat impact) before showing result modal
  if (sim.pendingOutcome) {
    sim.endingBeatTimer -= dt;
    if (sim.bossDefeated && bossActor) {
      sim.bossDefeatT = Math.min(1, sim.bossDefeatT + dt * 1.15);
      bossActor.animate(sim.time, false, true, sim.bossDefeatT);
    }
    particles.update(dt, sim.x, sim.y, sim.z);
    updateCamera(dt);
    if (sim.endingBeatTimer <= 0) {
      const out = sim.pendingOutcome;
      sim.pendingOutcome = null;
      finishRun(out);
    }
    return;
  }

  // Real hitstop freeze on heavy fortress & boss impacts (camera shake & particles still tick)
  if (sim.hitstop > 0) {
    sim.hitstop -= dt;
    particles.update(dt * 0.25, sim.x, sim.y, sim.z);
    updateCamera(dt);
    return;
  }

  const stage = layout.stage;
  sim.runTime += dt;

  // Dash & Magnet timers + diegetic hero aura visuals
  if (sim.dashTimer > 0) {
    sim.dashTimer = Math.max(0, sim.dashTimer - dt);
  }
  if (sim.magnetTimer > 0) {
    sim.magnetTimer = Math.max(0, sim.magnetTimer - dt);
  }
  hero.shieldBubble.visible = sim.shieldActive;
  if (sim.shieldActive) {
    hero.shieldBubble.rotation.y += 1.6 * dt;
    hero.shieldBubble.rotation.x += 0.9 * dt;
  }
  hero.magnetRing.visible = sim.magnetTimer > 0;
  if (sim.magnetTimer > 0) {
    hero.magnetRing.rotation.z += 3.8 * dt;
    const pulse = 1.0 + Math.sin(sim.time * 10) * 0.08;
    hero.magnetRing.scale.setScalar(pulse);
  }

  sim.speedBonus = THREE.MathUtils.damp(sim.speedBonus, 0, 2.3, dt);
  const isDashing = sim.dashTimer > 0;
  const cMult = comboMultiplier(sim.combo);

  // Steering input (keyboard + smooth pointer drag)
  const keyDir =
    (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
    (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const [left, right] = laneBounds(sim.z - sim.speed * dt, selectedStageIdx, sim.radius);
  sim.targetLaneOffset = clamp(sim.targetLaneOffset + keyDir * 23 * dt, left, right);
  const distance = -sim.z;
  const section = layout.sections.find(s => distance >= s.start && distance <= s.end);
  const surface = sectionSurface(section, distance, sim.laneOffset);
  const prevLane = sim.laneOffset;
  const gust = sim.airborne ? 0 : surface.impulse * dt;
  if (!pointerSteerActive && keyDir === 0 && gust) sim.targetLaneOffset = clamp(sim.targetLaneOffset + gust * .65, left, right);
  sim.laneOffset = clamp(THREE.MathUtils.damp(sim.laneOffset, sim.targetLaneOffset, surface.grip, dt) + gust, left, right);
  if (section && sim.shownSection !== section.id) {
    sim.shownSection = section.id;
    showCallout(section.label.toUpperCase());
  }
  sim.steerVel = (sim.laneOffset - prevLane) / Math.max(0.001, dt);

  // Forward velocity down the alpine slope
  const progress01 = clamp(-sim.z / stage.length, 0, 1);
  const cruiseSpeed = THREE.MathUtils.lerp(stage.baseSpeed, stage.maxSpeed, progress01);
  const targetSpeed = clamp(cruiseSpeed + sim.speedBonus + (isDashing ? 12 : 0), 16, 68);
  sim.speed = THREE.MathUtils.damp(sim.speed, targetSpeed, 4.8, dt);

  const prevZ = sim.z;
  sim.z -= sim.speed * dt;
  const cx = trackCenterX(sim.z, selectedStageIdx);
  sim.x = cx + sim.laneOffset;

  // Vertical physics (ground following + ski-jump ramps + gravity + landing squash)
  const floorY = groundHeightAt(sim.x, sim.z, selectedStageIdx);
  if (sim.airborne) {
    sim.vy -= 30 * dt;
    sim.y += sim.vy * dt;
    if (sim.y <= floorY) {
      sim.y = floorY;
      sim.vy = 0;
      sim.airborne = false;
      sim.squashX = 1.24;
      sim.squashY = 0.76;
      sim.trauma = Math.max(sim.trauma, 0.22);
      audio.land();
      particles.emitSnowSpray(sim.x, sim.y, sim.z, sim.radius, sim.speed, 0, 14);
    }
  } else {
    sim.y = floorY;
    sim.mass = clamp(sim.mass + 1.65 * dt, 5, 999);
    sim.dashCharge = Math.min(100, sim.dashCharge + 5.5 * dt);
    sim.score += sim.speed * 0.45 * cMult * dt;
  }

  // Smooth radius growth & squash-and-stretch recovery
  const targetRadius = massToRadius(sim.mass);
  sim.radius = THREE.MathUtils.damp(sim.radius, targetRadius, 7.5, dt);
  sim.squashX = THREE.MathUtils.damp(sim.squashX, 1, 9.0, dt);
  sim.squashY = THREE.MathUtils.damp(sim.squashY, 1, 9.0, dt);

  // Position hero snowball & dynamic turn banking
  hero.root.position.set(sim.x, sim.y, sim.z);
  hero.bodyScale.scale.set(sim.radius * sim.squashX, sim.radius * sim.squashY, sim.radius * sim.squashX);
  hero.contactShadow.scale.setScalar(sim.radius * (sim.airborne ? 0.72 : 1.15));
  hero.contactShadow.position.y = floorY - sim.y + 0.03;

  const bankAngle = clamp(-sim.steerVel * 0.025, -0.35, 0.35);
  hero.rig.rotation.z = THREE.MathUtils.damp(hero.rig.rotation.z, bankAngle, 10, dt);
  hero.rig.rotation.y = THREE.MathUtils.damp(hero.rig.rotation.y, clamp(-sim.steerVel * 0.02, -0.3, 0.3), 10, dt);
  hero.rig.rotation.x = THREE.MathUtils.damp(hero.rig.rotation.x, sim.airborne ? 0.18 : -0.05, 8, dt);
  hero.animate(dt, sim.time, sim.speed, sim.steerVel, isDashing, sim.airborne, false);

  // Snow spray & carved groove trail while grounded
  if (!sim.airborne) {
    sim.sprayTimer -= dt;
    if (sim.sprayTimer <= 0) {
      sim.sprayTimer = isDashing ? 0.025 : 0.045;
      particles.emitSnowSpray(sim.x, sim.y, sim.z, sim.radius, sim.speed, sim.steerVel, isDashing ? 5 : 3);
    }
    sim.trailTimer -= dt;
    if (sim.trailTimer <= 0) {
      sim.trailTimer = 0.05;
      particles.stampTrail(sim.x, sim.y, sim.z, sim.radius);
    }
  }

  // --- Collisions: Collectible Snow Clumps (with Magnet attraction!) ---
  for (let i = 0; i < clumpMeshes.length; i++) {
    const item = clumpMeshes[i];
    if (item.data.collected) continue;
    item.mesh.rotation.y += 2.2 * dt;

    const dz = Math.abs(item.data.z - sim.z);
    if (sim.magnetTimer > 0 && dz < 16) {
      item.mesh.position.x = THREE.MathUtils.damp(item.mesh.position.x, sim.x, 9.5, dt);
      item.mesh.position.z = THREE.MathUtils.damp(item.mesh.position.z, sim.z, 9.5, dt);
      item.data.z = item.mesh.position.z;
    }
    item.mesh.position.y = item.baseY + Math.sin(sim.time * 3.8 + i) * 0.16;

    if (Math.abs(item.mesh.position.z - sim.z) < sim.radius + 1.2) {
      if (Math.abs(item.mesh.position.x - sim.x) < sim.radius + 1.25) {
        item.data.collected = true;
        item.mesh.visible = false;
        sim.mass = clamp(sim.mass + item.data.value, 5, 999);
        sim.score += 35 * cMult;
        sim.dashCharge = Math.min(100, sim.dashCharge + 10);
        sim.squashX = 1.14;
        sim.squashY = 0.9;
        audio.pickup();
        particles.emitSnowSpray(item.mesh.position.x, item.mesh.position.y, item.mesh.position.z, sim.radius, 18, 0, 8);
      }
    }
  }

  // --- Collisions: Golden Alpine Stars (also pulled by Magnet!) ---
  for (let i = 0; i < starMeshes.length; i++) {
    const st = starMeshes[i];
    if (st.data.collected) continue;
    st.mesh.rotation.y += 2.8 * dt;
    st.mesh.position.y = st.baseY + Math.sin(sim.time * 4.2 + i) * 0.25;

    if (sim.magnetTimer > 0 && Math.abs(st.mesh.position.z - sim.z) < 18) {
      st.mesh.position.x = THREE.MathUtils.damp(st.mesh.position.x, sim.x, 10, dt);
      st.mesh.position.z = THREE.MathUtils.damp(st.mesh.position.z, sim.z, 10, dt);
      st.mesh.position.y = THREE.MathUtils.damp(st.mesh.position.y, sim.y + sim.radius, 10, dt);
    }

    const d3 = Math.hypot(
      st.mesh.position.x - sim.x,
      st.mesh.position.y - (sim.y + sim.radius),
      st.mesh.position.z - sim.z
    );
    if (d3 < sim.radius + 1.65) {
      st.data.collected = true;
      st.mesh.visible = false;
      sim.starsCollected++;
      sim.combo++;
      sim.score += 120 * comboMultiplier(sim.combo);
      sim.dashCharge = Math.min(100, sim.dashCharge + 16);
      audio.starPickup();
      particles.emitShatterBurst(st.mesh.position.x, st.mesh.position.y, st.mesh.position.z, 0xffd54a, 14, 1.8);
      showCallout(`★ +${120 * comboMultiplier(sim.combo)}`);
    }
  }

  // --- Collisions: Power-Up Orbs (Ice Shield & Magnet) ---
  for (let i = 0; i < powerupMeshes.length; i++) {
    const pw = powerupMeshes[i];
    if (pw.data.collected) continue;
    pw.mesh.position.y = pw.baseY + Math.sin(sim.time * 3.6 + i) * 0.3;
    if (pw.mesh.userData.halo) {
      pw.mesh.userData.halo.rotation.y += 2.4 * dt;
      pw.mesh.userData.halo.rotation.x += 1.4 * dt;
    }
    if (pw.mesh.userData.core) {
      pw.mesh.userData.core.rotation.y -= 2.0 * dt;
    }

    const dz = Math.abs(pw.data.z - sim.z);
    if (dz < sim.radius + 1.6) {
      const dx = Math.abs(pw.mesh.position.x - sim.x);
      if (dx < sim.radius + 1.6) {
        pw.data.collected = true;
        pw.mesh.visible = false;
        sim.combo++;
        sim.score += 150 * cMult;
        audio.powerup();
        if (pw.data.kind === 'shield') {
          sim.shieldActive = true;
          flashScreen('rgba(80, 238, 255, 0.45)');
          particles.emitShatterBurst(pw.mesh.position.x, pw.mesh.position.y, pw.data.z, 0x38f0ff, 18, 2.2);
          showCallout('ЛЕДЯНОЙ ЩИТ!');
        } else {
          sim.magnetTimer = 6.5;
          flashScreen('rgba(255, 200, 80, 0.4)');
          particles.emitShatterBurst(pw.mesh.position.x, pw.mesh.position.y, pw.data.z, 0xffd54a, 18, 2.2);
          showCallout('СНЕЖНЫЙ МАГНИТ!');
        }
      }
    }
  }

  // --- Collisions: Golden Turbo Boost Pads ---
  for (let i = 0; i < boostMeshes.length; i++) {
    const bm = boostMeshes[i];
    const b = bm.data;
    if (b.triggered) continue;
    if (Math.abs(b.z - sim.z) < b.length * 0.5 + sim.radius && !sim.airborne) {
      const bx = bm.mesh.position.x;
      if (Math.abs(sim.x - bx) < b.width * 0.55 + sim.radius * 0.55) {
        b.triggered = true;
        sim.speedBonus = Math.max(sim.speedBonus, 14.5);
        sim.dashCharge = Math.min(100, sim.dashCharge + 25);
        sim.combo++;
        sim.score += 90 * comboMultiplier(sim.combo);
        sim.squashX = 0.88;
        sim.squashY = 1.14;
        sim.trauma = Math.max(sim.trauma, 0.18);
        audio.boost();
        flashScreen('rgba(255, 224, 102, 0.35)');
        particles.emitShatterBurst(sim.x, sim.y + 0.8, sim.z, 0xffe066, 16, 2.0);
        showCallout('ТУРБО!');
      }
    }
  }

  // --- Collisions: Ski-Jump Ramps ---
  for (let i = 0; i < layout.ramps.length; i++) {
    const ramp = layout.ramps[i];
    if (ramp.triggered) continue;
    if (prevZ >= ramp.z - 1.5 && sim.z <= ramp.z + 2.5) {
      const rx = trackCenterX(ramp.z, selectedStageIdx) + ramp.laneX;
      if (Math.abs(sim.x - rx) < ramp.width * 0.55 + sim.radius * 0.5) {
        ramp.triggered = true;
        sim.airborne = true;
        sim.vy = ramp.isFinale ? 18.8 : (ramp.launch ?? 15.6);
        sim.speedBonus = Math.max(sim.speedBonus, ramp.isFinale ? 12 : 7.0);
        sim.squashX = 0.84;
        sim.squashY = 1.22;
        audio.jump();
        showCallout(ramp.isFinale ? 'СУПЕРПРЫЖОК!' : 'ПОЛЁТ!');
      }
    }
  }

  // --- Collisions: Glowing Multiplier & Hazard Arch Gates (including moving gates!) ---
  for (let i = 0; i < gateMeshes.length; i++) {
    const gm = gateMeshes[i];
    const g = gm.data;
    if (g.triggered) continue;

    // Oscillate moving gates smoothly across the slope
    if (g.moveAmp > 0) {
      const offsetX = Math.sin(sim.time * g.moveSpeed + g.movePhase) * g.moveAmp;
      const gxNew = trackCenterX(g.z, selectedStageIdx) + g.baseLaneX + offsetX;
      gm.group.position.x = gxNew;
      gm.group.position.y = groundHeightAt(gxNew, g.z, selectedStageIdx);
    }

    gm.curtain.material.opacity = (g.op === 'mul' || g.op === 'add' ? 0.16 : 0.22) + Math.sin(sim.time * 5 + i) * 0.04;

    if (prevZ >= g.z && sim.z <= g.z) {
      const gx = gm.group.position.x;
      if (Math.abs(sim.x - gx) <= g.width * 0.5 + sim.radius * 0.35) {
        g.triggered = true;
        gateMeshes.forEach((other) => {
          if (other.data.z === g.z && other !== gm) {
            other.data.triggered = true;
            other.curtain.visible = false;
          }
        });
        gm.curtain.visible = false;
        gm.iceLight.trigger(sim.time);

        const res = applyGateEffect(sim.mass, g, sim.shieldActive);
        sim.mass = res.mass;
        sim.speedBonus += res.speedBoost;
        sim.dashCharge = Math.min(100, sim.dashCharge + res.dashGain);
        sim.gatesHit++;

        if (res.shieldBlocked) {
          sim.shieldActive = false;
          sim.score += res.scoreGain * cMult;
          audio.shieldBlock();
          flashScreen('rgba(96, 238, 255, 0.5)');
          particles.emitShatterBurst(sim.x, sim.y + sim.radius, g.z, 0x38f0ff, 22, 2.4);
          showCallout('ЩИТ СПАС!');
        } else if (res.isPositive) {
          sim.combo++;
          sim.score += res.scoreGain * comboMultiplier(sim.combo);
          sim.squashX = 1.2;
          sim.squashY = 1.2;
          audio.gatePositive(g.op === 'mul');
          flashScreen('rgba(96, 232, 255, 0.45)');
          particles.emitShatterBurst(sim.x, sim.y + sim.radius, g.z, 0x72ecff, 18, 2.0);
          showCallout(`${g.label}!`);
        } else {
          sim.combo = 0;
          sim.squashX = 0.82;
          sim.squashY = 0.82;
          sim.trauma = Math.max(sim.trauma, 0.35);
          audio.gateNegative();
          flashScreen('rgba(255, 64, 96, 0.42)');
          showCallout(`${g.label}`, true);
        }
      }
    }
  }

  // --- Collisions: Destructible Ice Fortresses, Boulders, Logs & Cross-Slope Rolling Boulders ---
  for (let i = 0; i < obstacleMeshes.length; i++) {
    const om = obstacleMeshes[i];
    const obs = om.data;
    if (obs.hit) continue;

    // Animate cross-slope rolling boulders
    if (obs.kind === 'roller' && obs.rollAmp > 0) {
      const rxOff = Math.sin(sim.time * obs.rollSpeed + obs.rollPhase) * obs.rollAmp;
      const worldX = trackCenterX(obs.z, selectedStageIdx) + clamp(obs.baseLaneX * 0.35 + rxOff, -7.8, 7.8);
      om.group.position.x = worldX;
      om.group.position.y = groundHeightAt(worldX, obs.z, selectedStageIdx);
      if (om.group.userData.spinMesh) {
        om.group.userData.spinMesh.rotation.z -= Math.cos(sim.time * obs.rollSpeed + obs.rollPhase) * obs.rollSpeed * dt * 2.2;
      }
    }

    const dz = Math.abs(obs.z - sim.z);
    const hitZ = obs.kind === 'fortress' ? sim.radius + 1.5 : sim.radius + (obs.radius || 1.4);
    const clearedJump = obs.jumpable && sim.airborne && sim.y - groundHeightAt(sim.x, sim.z, selectedStageIdx) > 1.5;
    if (dz < hitZ && !clearedJump) {
      const dx = Math.abs(om.group.position.x - sim.x);
      const hitX = obs.kind === 'fortress' ? obs.width * 0.52 + sim.radius * 0.5 : (obs.radius || 1.5) + sim.radius * 0.72;
      if (dx < hitX) {
        obs.hit = true;
        const res = resolveObstacleImpact(sim.mass, obs, isDashing, sim.shieldActive);
        sim.mass = res.mass;
        sim.speed = Math.max(15, sim.speed - res.speedPenalty);
        sim.hitstop = res.hitstop;
        sim.trauma = Math.max(sim.trauma, res.trauma);

        if (res.shieldBlocked) {
          sim.shieldActive = false;
          sim.score += res.scoreGain * cMult;
          om.group.visible = false;
          audio.shieldBlock();
          flashScreen('rgba(80, 240, 255, 0.55)');
          particles.emitShatterBurst(om.group.position.x, sim.y + 1.6, obs.z, 0x38f0ff, 26, 3.0);
          showCallout('ЩИТ РАЗБИЛ!');
        } else if (res.smashed) {
          sim.combo++;
          sim.score += res.scoreGain * comboMultiplier(sim.combo);
          om.group.visible = false;
          if (obs.kind === 'fortress') {
            sim.fortressesSmashed++;
            audio.fortressSmash();
            flashScreen('rgba(140, 240, 255, 0.55)');
            particles.emitShatterBurst(om.group.position.x, sim.y + 2.2, obs.z, 0x7ceaff, 34, 4.2);
            showCallout('КРЕПОСТЬ РАЗБИТА!');
          } else {
            audio.fortressSmash();
            particles.emitShatterBurst(om.group.position.x, sim.y + 1.2, obs.z, 0x94a3b8, 16, 1.8);
            showCallout('ВДРЕБЕЗГИ!');
          }
        } else {
          sim.combo = 0;
          om.group.visible = false;
          sim.squashX = 1.28;
          sim.squashY = 0.72;
          audio.boulderHit();
          flashScreen('rgba(255, 72, 98, 0.45)');
          particles.emitShatterBurst(om.group.position.x, sim.y + 1.4, obs.z, 0xdff4ff, 18, 2.2);
          showCallout(obs.kind === 'fortress' ? 'МАЛО СНЕГА!' : 'УДАР!', true);
        }
      }
    }
  }

  // --- Avalanche Chase Behind Player ---
  const av = stepAvalanche(sim.avalancheZ, sim.z, sim.radius, selectedStageIdx, dt, progress01);
  sim.avalancheZ = av.avalancheZ;
  sim.avalancheDanger = av.danger;

  const avCx = trackCenterX(sim.avalancheZ, selectedStageIdx);
  const avY = groundHeightAt(avCx, sim.avalancheZ, selectedStageIdx);
  avalanche.group.position.set(avCx, avY - 0.5, sim.avalancheZ);
  avalanche.animate(sim.time, dt);
  dangerVignette.style.opacity = av.danger > 0.25 ? String(((av.danger - 0.25) * 1.25).toFixed(2)) : '0';

  if (av.caught) {
    sim.trauma = 0.85;
    audio.boulderHit();
    particles.emitSnowSpray(sim.x, sim.y + 1, sim.z, sim.radius * 2, 30, 0, 26);
    sim.pendingOutcome = { victory: false, reason: 'avalanche', bossRemainingHp: sim.bossHp };
    sim.endingBeatTimer = 0.65;
    showCallout('ЛАВИНА!', true);
    return;
  }

  // --- Super Boss Approach & Telegraphed Unique Attacks ---
  if (bossActor) {
    const distToBoss = sim.z - layout.bossZ;
    if (distToBoss < 165 && distToBoss > 22) {
      sim.bossThrowCooldown -= dt;
      if (sim.bossThrowCooldown <= 0.65 && sim.bossTelegraphTimer <= 0) {
        sim.bossTelegraphTimer = 0.65;
        audio.bossTelegraph();
      }
      if (sim.bossThrowCooldown <= 0) {
        spawnBossProjectile();
        sim.bossThrowCooldown = Math.max(1.25, 2.35 - selectedStageIdx * 0.24);
        sim.bossTelegraphTimer = 0;
      }
    }
    if (sim.bossTelegraphTimer > 0) sim.bossTelegraphTimer -= dt;
    bossActor.animate(sim.time, sim.bossTelegraphTimer > 0, false, 0);
  }

  // Step boss projectiles (including Yeti hopping boulders!)
  for (let i = bossProjectiles.length - 1; i >= 0; i--) {
    const bp = bossProjectiles[i];
    if (!bp.active) continue;
    bp.age += dt;
    bp.x += bp.vx * dt;
    bp.z += bp.vz * dt;
    const hopY = bp.hopAmp > 0 ? Math.abs(Math.sin(bp.age * 5.2)) * bp.hopAmp : 0;
    const by = groundHeightAt(bp.x, bp.z, selectedStageIdx) + 1.3 + hopY;
    bp.mesh.position.set(bp.x, by, bp.z);
    bp.mesh.rotation.x += 5.5 * dt;
    bp.mesh.rotation.y += 2.2 * dt;
    if (bp.z > sim.z + 18) {
      bp.active = false;
      bp.mesh.visible = false;
      continue;
    }
    const d = Math.hypot(bp.x - sim.x, bp.z - sim.z);
    if (d < sim.radius + 1.35 && !sim.airborne && hopY < 2.1) {
      bp.active = false;
      bp.mesh.visible = false;
      if (isDashing || sim.shieldActive) {
        if (!isDashing && sim.shieldActive) {
          sim.shieldActive = false;
          audio.shieldBlock();
          showCallout('ЩИТ ОТРАЗИЛ!');
        } else {
          audio.fortressSmash();
        }
        particles.emitShatterBurst(bp.x, by, bp.z, 0x72ecff, 18, 1.8);
      } else {
        sim.combo = 0;
        sim.mass = clamp(Math.round(sim.mass * 0.82), 5, 999);
        sim.speed = Math.max(16, sim.speed - 8);
        sim.trauma = Math.max(sim.trauma, 0.45);
        audio.boulderHit();
        flashScreen('rgba(255, 68, 96, 0.4)');
        particles.emitShatterBurst(bp.x, by, bp.z, 0x72ecff, 18, 1.8);
        showCallout('АТАКА БОССА!', true);
      }
    }
  }

  // --- Final Super Boss Citadel Clash! ---
  if (sim.z <= layout.bossZ + 7.5) {
    const clash = resolveBossClash(sim.mass, sim.bossHp, isDashing);
    sim.bossHp = clash.remainingHp;
    sim.hitstop = 0.08;
    sim.trauma = 0.95;
    audio.fortressSmash();
    flashScreen('rgba(165, 244, 255, 0.78)');
    particles.emitShatterBurst(bossActor.root.position.x, sim.y + 6, layout.bossZ, 0x7ceaff, 48, 7.5);
    particles.emitShatterBurst(bossActor.root.position.x, sim.y + 8, layout.bossZ, 0xffffff, 36, 6.5);
    updateHud(true);

    if (clash.victory) {
      sim.bossDefeated = true;
      sim.bossDefeatT = 0;
      sim.score += 600 + clash.overkill * 5;
      sim.pendingOutcome = { victory: true };
      sim.endingBeatTimer = 0.85;
      showCallout(`${stage.bossName} ПОВЕРЖЕН!`);
    } else {
      sim.pendingOutcome = { victory: false, reason: 'boss', bossRemainingHp: clash.remainingHp };
      sim.endingBeatTimer = 0.7;
      showCallout('НЕ ХВАТИЛО СИЛЫ!', true);
    }
    return;
  }

  // Update dynamic particles, audio beds, HUD, and elevated panoramic chase camera
  particles.update(dt, sim.x, sim.y, sim.z);
  audio.updateLoopBeds(true, sim.speed, sim.radius, sim.avalancheDanger, sim.airborne);
  updateHud(false);
  updateCamera(dt);
}

function updateCamera(dt) {
  const isDashing = sim.dashTimer > 0;
  // Elevated panoramic downhill chase camera: snowball stays cleanly in lower third so track ahead is 100% visible!
  const pullBack = 11.4 + sim.radius * 3.8 + (isDashing ? 2.0 : 0);
  const camHeight = 7.6 + sim.radius * 2.55 + (sim.airborne ? 1.4 : 0);
  const lookAheadZ = sim.z - (34 + sim.radius * 3.2);
  const lookCx = trackCenterX(lookAheadZ, selectedStageIdx);
  const lookFloorY = groundHeightAt(lookCx, lookAheadZ, selectedStageIdx);

  _camTargetPos.set(sim.x * 0.8 + lookCx * 0.2, sim.y + camHeight, sim.z + pullBack);
  _camTargetLook.set(sim.x * 0.55 + lookCx * 0.45, lookFloorY + 0.85, lookAheadZ);

  camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 7.5, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 7.0, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 11.0, dt);

  _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, 8.5, dt);
  _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, 8.0, dt);
  _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, 11.0, dt);

  // Subtle speed FOV kick (wider base FOV on narrow mobile portrait viewports for panoramic track view)
  const baseFov = camera.aspect < 0.85 ? 64 : 58;
  const targetFov = baseFov + (sim.speed - 30) * 0.32 + (isDashing ? 7.5 : 0) + (sim.airborne ? 3.5 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6.0, dt);
    camera.updateProjectionMatrix();
  }

  camera.lookAt(_camCurrentLook);
  camera.rotation.z += clamp(-sim.steerVel * 0.004, -0.05, 0.05);

  if (sim.trauma > 0.005) {
    const shake = sim.trauma * sim.trauma;
    camera.rotation.x += (Math.random() - 0.5) * 0.06 * shake;
    camera.rotation.y += (Math.random() - 0.5) * 0.06 * shake;
    camera.rotation.z += (Math.random() - 0.5) * 0.09 * shake;
  }

  const sunOff = layout?.stage?.theme?.sunPosOffset || [115, 78, -190];
  skyDome.position.copy(camera.position);
  sunSprite.position.set(
    camera.position.x + sunOff[0],
    camera.position.y + sunOff[1],
    camera.position.z + sunOff[2]
  );
  sunLight.position.set(sim.x + 32, sim.y + 44, sim.z + 18);
  sunLight.target.position.set(sim.x, sim.y, sim.z - 18);
}

// --- Responsive Resize ---
function handleResize() {
  const w = mount.clientWidth || window.innerWidth;
  const h = Math.max(1, mount.clientHeight || window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  if (bloomPass) bloomPass.resolution.set(w, h);
}
window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(handleResize).observe(mount);
}

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
});

// --- Boot & Render Loop (GPU rAF vs. Software-WebGL fence-synced afterDraw) ---
buildStage(selectedStageIdx);
renderStagePicker();
resetTitlePose();

if (!isSoftwareGl) {
  renderer.compile(scene, camera);
}

const params = new URLSearchParams(window.location.search);
if (params.get('autostart') === '1') {
  startRun(selectedStageIdx);
} else {
  setState('title');
}

let lastNow = performance.now();
let frameId = 0;

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (gl && typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (st === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  } else {
    frameId = window.setTimeout(cb, 80);
  }
}

function tick() {
  const now = performance.now();
  const rawDt = Math.max(0.001, (now - lastNow) / 1000);
  lastNow = now;

  stepSimulation(rawDt);

  if (composer && !isSoftwareGl) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }

  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }
}

tick();

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(frameId);
  clearTimeout(frameId);
  audio.dispose();
  particles.dispose();
  tex.dispose();
  renderer.dispose();
});
