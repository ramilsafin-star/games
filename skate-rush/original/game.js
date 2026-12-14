import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import {
  TRACKS,
  BOARDS,
  OUTFITS,
  UPGRADES,
  LEAGUES,
  RIVAL_ROSTER,
  upgradeCost,
  getLeague,
  getNextLeague,
  loadProfile,
  saveProfile,
  computePlayerStats,
} from './data.js?v=long-course-1';
import { SoundEngine } from './audio.js';
import { TrackSpline } from './track.js?v=unified-1';
import { preloadAllAssets } from './assets.js?v=owned261214a';
import { disposeCourseScene, keep } from './render-resources.js?v=owned261214a';
import { buildWorld } from './world.js?v=distinct-1';
import { createSkaterModel } from './skater.js?v=owned261214a';

const $ = (id) => document.getElementById(id);

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

const profile = loadProfile();
const audio = new SoundEngine(profile.muted);
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
let rideMode = profile.rideMode === 'free' ? 'free' : 'race';
let checkpoint = 0;

// --- THREE.JS RENDERER & SCENE ---
const canvas = $('scene');
const speedCanvas = $('speedlines');
const speedCtx = speedCanvas.getContext('2d');

const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.setClearColor('#68d2ff', 1);

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
});

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(62, 1, 0.25, 950);

// Direct hardware-MSAA WebGL rendering (no HalfFloatType EffectComposer/UnrealBloomPass,
// which can poison the entire framebuffer to black on macOS Metal / Safari / iPad GPUs).
function renderFrame() {
  renderer.render(scene, camera);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Fast local projection from real 3D world (wx, wz) onto nearest track coordinate (s, lateralX)
function projectToSpline(wx, wz, hintS) {
  const minS = Math.max(spline.minS + 1, hintS - 28);
  const maxS = Math.min(spline.maxS - 1, hintS + 44);
  let bestS = hintS;
  let bestD2 = Infinity;
  for (let s = minS; s <= maxS; s += 2.0) {
    const fr = spline.sample(s);
    const dx = wx - fr.pos.x;
    const dz = wz - fr.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestS = s;
    }
  }
  const refMin = Math.max(spline.minS + 1, bestS - 2.2);
  const refMax = Math.min(spline.maxS - 1, bestS + 2.2);
  for (let s = refMin; s <= refMax; s += 0.25) {
    const fr = spline.sample(s);
    const dx = wx - fr.pos.x;
    const dz = wz - fr.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestS = s;
    }
  }
  const fr = spline.sample(bestS);
  const rx = wx - fr.pos.x;
  const rz = wz - fr.pos.z;
  const lateralX = rx * fr.right.x + rz * fr.right.z;
  return { s: bestS, x: lateralX, fr };
}

// Forgiving 2D OBB collision resolution against real buildings, cafe patios & parked cars!
function resolveWorldColliders(p) {
  if (!world?.colliders) return false;
  const radius = 0.65;
  let hitAny = false;
  for (const c of world.colliders) {
    const dx = p.wx - c.cx;
    const dz = p.wz - c.cz;
    const maxR = c.hx + c.hz + 2.5;
    if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;

    // Transform into collider local box coordinates
    const lx = dx * c.cosY - dz * c.sinY;
    const lz = dx * c.sinY + dz * c.cosY;
    const clx = Math.max(-c.hx, Math.min(c.hx, lx));
    const clz = Math.max(-c.hz, Math.min(c.hz, lz));
    const ex = lx - clx;
    const ez = lz - clz;
    const d2 = ex * ex + ez * ez;
    if (d2 < radius * radius) {
      let nxL = 0;
      let nzL = 0;
      let pen = 0;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        nxL = ex / d;
        nzL = ez / d;
        pen = radius - d;
      } else {
        const px = c.hx - Math.abs(lx);
        const pz = c.hz - Math.abs(lz);
        if (px < pz) {
          nxL = lx >= 0 ? 1 : -1;
          pen = px + radius;
        } else {
          nzL = lz >= 0 ? 1 : -1;
          pen = pz + radius;
        }
      }
      // Rotate normal back into world space (+yaw)
      const nxW = nxL * c.cosY + nzL * c.sinY;
      const nzW = -nxL * c.sinY + nzL * c.cosY;
      p.wx += nxW * (pen + 0.08);
      p.wz += nzW * (pen + 0.08);

      // Smoothly slide worldYaw along wall tangent so kids never get stuck facing a building!
      const fx = Math.sin(p.worldYaw);
      const fz = -Math.cos(p.worldYaw);
      const dot = fx * nxW + fz * nzW;
      if (dot < 0) {
        const sx = fx - nxW * dot * 1.25;
        const sz = fz - nzW * dot * 1.25;
        if (sx * sx + sz * sz > 0.01) {
          p.worldYaw = Math.atan2(sx, -sz);
        }
      }
      p.speed *= 0.88;
      hitAny = true;
    }
  }
  return hitAny;
}

// --- STATE ---
let state = 'menu'; // menu | countdown | racing | paused | finished
let spline = null;
let world = null;
let player = null;
let rivals = [];
let fxGroup = null;
let particles = [];
let flyingDebris = [];
let raceTime = 0;
let countdownVal = 0;
let countdownStep = 0;
let hitStop = 0;
let camShake = 0;
let calloutTimer = 0;
let activeGarageTab = 'upgrades';

// Reusable vectors/matrices to stay GC-light at 60 FPS
const tmpV1 = new T.Vector3();
const tmpV2 = new T.Vector3();
const tmpV3 = new T.Vector3();
const UP_AXIS = new T.Vector3(0, 1, 0);
const tmpMat = new T.Matrix4();
const tmpQuat = new T.Quaternion();
const camPos = new T.Vector3();
const camLook = new T.Vector3();
let camSmoothYaw = 0;
let camSmoothY = 4;

// Input state (Keyboard + Wide Kid-Friendly Steering Slider + Canvas Drag + Multi-Touch Buttons)
const keys = {};
const touch = {
  dragging: false,
  pointerId: null,
  lastX: 0,
  steerInput: 0,
  sliderActive: false,
  sliderPointerId: null,
  sliderVal: 0,
  drift: false,
  nitro: false,
  nitroBurst: 0,
  jump: false,
  jumpJustPressed: false,
};

const TRICK_NAMES = ['СУПЕР-ПРЫЖОК!', 'КРУТОЙ ТРЮК!', 'МЕГА-ФЛИП!', 'УРА! ТРЮК!'];

function showCallout(text, kind = '', duration = 1.15) {
  const el = $('callout');
  el.textContent = text;
  el.className = 'show' + (kind ? ' ' + kind : '');
  calloutTimer = duration;
}

// --- PARTICLES & FLYING PHYSICS DEBRIS ---
const sparkGeo = keep(new T.BoxGeometry(0.16, 0.16, 0.16));
const dustGeo = keep(new T.SphereGeometry(0.14, 6, 6));
const particleMatCache = new Map();

function getParticleMat(color) {
  const key = String(color);
  let mat = particleMatCache.get(key);
  if (!mat) {
    mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false });
    particleMatCache.set(key, keep(mat));
  }
  return mat;
}

function spawnBurst(pos, color, count = 12, speed = 8, isSpark = true) {
  if (!fxGroup) return;
  const mat = getParticleMat(color);
  for (let i = 0; i < count; i++) {
    if (particles.length > 140) break;
    const m = new T.Mesh(isSpark ? sparkGeo : dustGeo, mat);
    m.position.copy(pos);
    fxGroup.add(m);
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.4 + Math.random() * 0.9);
    particles.push({
      mesh: m,
      vx: Math.cos(ang) * spd,
      vy: 1.5 + Math.random() * (speed * 0.55),
      vz: Math.sin(ang) * spd,
      life: 0.34 + Math.random() * 0.28,
      age: 0,
      gravity: isSpark ? 18 : 8,
    });
  }
}

function launchDebris(prop, skaterVelVec, sideKick) {
  prop.hit = true;
  const v = skaterVelVec.clone().multiplyScalar(0.85);
  v.y += 6.5 + Math.random() * 5.5;
  v.x += sideKick.x * (5 + Math.random() * 6);
  v.z += sideKick.z * (5 + Math.random() * 6);
  flyingDebris.push({
    mesh: prop.mesh,
    vx: v.x,
    vy: v.y,
    vz: v.z,
    vrx: (Math.random() - 0.5) * 14,
    vry: (Math.random() - 0.5) * 14,
    vrz: (Math.random() - 0.5) * 14,
    life: 2.2,
    age: 0,
  });
}

// --- SCENE SETUP & REBUILD ---
function clearScene() {
  disposeCourseScene(scene, renderer);
  particles = [];
  flyingDebris = [];
  rivals = [];
  player = null;
  world = null;
}

function setupTrackScene(trackId) {
  clearScene();
  const trackCfg = TRACKS.find((t) => t.id === trackId) || TRACKS[0];
  renderer.setClearColor(trackCfg.theme.fogColor || '#68d2ff', 1);
  spline = new TrackSpline(trackCfg);
  world = buildWorld(scene, spline, renderer);
  fxGroup = new T.Group();
  scene.add(fxGroup);

  const boardSpec = BOARDS.find((b) => b.id === profile.selectedBoard) || BOARDS[0];
  const outfitSpec = OUTFITS.find((o) => o.id === profile.selectedOutfit) || OUTFITS[0];
  const stats = computePlayerStats(profile);

  const model = createSkaterModel(boardSpec, outfitSpec, { isPlayer: true });
  scene.add(model.root);

  const startFr = spline.sample(4);
  player = {
    model,
    boardSpec,
    stats,
    useWorldPos: true,
    s: 4,
    x: 0,
    wx: startFr.pos.x,
    wz: startFr.pos.z,
    worldYaw: startFr.yaw,
    vx: 0,
    heading: 0,
    y: 0,
    vy: 0,
    speed: 0,
    lean: 0,
    tuck: 0,
    drift: 0,
    grinding: false,
    grindTimer: 0,
    pushAmt: 0,
    nitro: 0.4,
    nitroActive: false,
    grounded: true,
    trickCount: 0,
    trickTimer: 0,
    airSpin: 0,
    kickflip: 0,
    invuln: 0,
    wipeout: 0,
    wipeoutSpin: 0,
    coins: 0,
    visitedSectors: new Set(),
    nearMisses: 0,
    smashes: 0,
    tricksLanded: 0,
    coinCombo: 0,
    coinComboTimer: 0,
    slipstream: 0,
    finished: false,
    finishTime: 0,
    worldPos: new T.Vector3(startFr.pos.x, startFr.pos.y, startFr.pos.z),
  };

  // Spawn 7 diverse rigged human AI rivals across the wide 5-lane starting grid!
  const gridSlots = [
    [-6.2, 10],
    [6.2, 10],
    [-3.4, 16],
    [3.4, 16],
    [-8.0, 22],
    [0, 22],
    [8.0, 22],
  ];
  const rivalModels = ['skater_casual_boy', 'skater_punk_boy', 'skater_casual_girl', 'skater_beach_boy'];
  const rivalPants = ['#1e293b', '#334155', '#1d3557', '#27272a', '#263850'];
  const rivalShoes = ['#111827', '#ef4444', '#0284c7', '#16a34a', '#7c3aed'];
  const startIdx = Math.floor(Math.random() * RIVAL_ROSTER.length);
  rivals = (rideMode === "free" ? [] : gridSlots).map(([gx, gs], idx) => {
    const rSpec = RIVAL_ROSTER[(startIdx + idx) % RIVAL_ROSTER.length];
    const rBoard = {
      id: 'rival_' + idx,
      primary: rSpec.board,
      secondary: '#ffffff',
      wheelColor: rSpec.helmet,
      trailColor: rSpec.board,
      pattern: 'stripes',
    };
    const rOutfit = {
      modelKey: rivalModels[idx % rivalModels.length],
      hoodie: rSpec.hoodie,
      pants: rivalPants[idx % rivalPants.length],
      helmet: rSpec.helmet,
      visor: '#0f172a',
      accent: '#ffffff',
      hair: rSpec.hair || '#261b16',
      shoeColor: rivalShoes[idx % rivalShoes.length],
    };
    const m = createSkaterModel(rBoard, rOutfit);
    scene.add(m.root);
    const skill = 0.87 + idx * 0.036;
    return {
      name: rSpec.name,
      model: m,
      s: gs,
      x: gx,
      vx: 0,
      heading: 0,
      y: 0,
      vy: 0,
      speed: 0,
      pushAmt: 0,
      targetX: gx,
      laneTimer: 1 + Math.random() * 2,
      lean: 0,
      baseTop: (52 + trackCfg.difficulty * 7.5) * skill,
      wipeout: 0,
      bumpCd: 0,
      finished: false,
      finishTime: 0,
      worldPos: new T.Vector3(),
    };
  });

  syncActorTransform(player, 0.016, 0);
  for (const r of rivals) syncActorTransform(r, 0.016, 0);
  updateTrafficPositions(0);
}

function syncActorTransform(actor, dt, timeSec) {
  const fr = spline.sample(actor.s);
  if (actor.useWorldPos) {
    tmpV1.set(actor.wx, fr.pos.y + fr.right.y * actor.x + fr.up.y * actor.y, actor.wz);
  } else {
    tmpV1.copy(fr.pos).addScaledVector(fr.right, actor.x).addScaledVector(fr.up, actor.y);
  }
  actor.worldPos.copy(tmpV1);
  actor.model.root.position.copy(tmpV1);
  tmpMat.copy(spline.frameMatrix(actor.s));
  actor.model.root.quaternion.setFromRotationMatrix(tmpMat);
  const relHeading = actor.useWorldPos ? wrapAngle(actor.worldYaw - fr.yaw) : actor.heading || 0;
  if (relHeading) {
    tmpQuat.setFromAxisAngle(UP_AXIS, -relHeading);
    actor.model.root.quaternion.multiply(tmpQuat);
  }

  if (actor.wipeout > 0) {
    actor.model.setRagdoll(actor.wipeout);
  } else {
    actor.model.rider.rotation.x = 0;
    actor.model.boardGroup.position.set(0, 0, 0);
    actor.model.setPose({
      lean: actor.lean || 0,
      tuck: actor.tuck || 0,
      drift: actor.drift || 0,
      nitro: !!actor.nitroActive,
      grinding: !!actor.grinding,
      airSpin: actor.airSpin || 0,
      kickflip: actor.kickflip || 0,
      speed: actor.speed || 0,
      height: actor.y || 0,
      pushAmt: actor.pushAmt || 0,
      time: timeSec,
      dt,
    });
  }

  // Blink gently during brief post-respawn invulnerability
  if (actor.invuln > 0) {
    actor.model.root.visible = Math.floor(actor.invuln * 14) % 2 === 0;
  } else {
    actor.model.root.visible = true;
  }
}

function updateTrafficPositions(dt) {
  if (!world) return;
  for (const car of world.traffic) {
    if (state === 'racing') {
      car.s += car.speed * dt;
      if (car.s > spline.length - 45) car.s = 90;
    }
    if (car.hitCooldown > 0) car.hitCooldown = Math.max(0, car.hitCooldown - dt);
    const fr = spline.sample(car.s);
    car.mesh.position.copy(fr.pos).addScaledVector(fr.right, car.x);
    car.mesh.quaternion.setFromRotationMatrix(spline.frameMatrix(car.s));
    if (state === 'racing') {
      for (const w of car.wheels) w.rotation.x -= car.speed * dt * 2.1;
    }
  }
}

function updateSliderVisual(val) {
  const slider = $('steer-slider');
  const thumb = $('steer-thumb');
  const fill = $('steer-fill');
  if (!slider || !thumb || !fill) return;
  const v = Math.max(-1, Math.min(1, val));
  const span = 38;
  thumb.style.left = `${(50 + v * span).toFixed(1)}%`;
  if (v >= 0) {
    fill.style.left = '50%';
    fill.style.width = `${(v * span).toFixed(1)}%`;
  } else {
    fill.style.left = `${(50 + v * span).toFixed(1)}%`;
    fill.style.width = `${(-v * span).toFixed(1)}%`;
  }
  slider.classList.toggle('active', touch.sliderActive);
  slider.classList.toggle('steer-left', v < -0.1);
  slider.classList.toggle('steer-right', v > 0.1);
  slider.setAttribute('aria-valuenow', String(Math.round(v * 100)));
}

function resetTouchInputs() {
  touch.dragging = false;
  touch.pointerId = null;
  touch.steerInput = 0;
  touch.sliderActive = false;
  touch.sliderPointerId = null;
  touch.sliderVal = 0;
  touch.drift = false;
  touch.nitro = false;
  touch.nitroBurst = 0;
  touch.jump = false;
  touch.jumpJustPressed = false;
  updateSliderVisual(0);
  for (const id of ['btn-drift', 'btn-jump', 'btn-nitro']) {
    $(id)?.classList.remove('pressed');
  }
}

// --- RACE FLOW ---
function startRace() {
  audio.unlock();
  resetTouchInputs();
  hideDialogs();
  setupTrackScene(profile.selectedTrack);
  state = 'countdown';
  raceTime = 0;
  checkpoint = 0;
  countdownVal = 2.2;
  countdownStep = 4;
  hitStop = 0;
  camShake = 0;

  $('menu-screen').classList.add('hidden');
  $('race-hud').classList.remove('hidden');
  $('race-bottom').classList.remove('hidden');
  $('hud-coins').textContent = '0';
  $('hud-combo').textContent = '';
  $('hud-progress-fill').style.width = '0%';
  if ($('hud-skater-pin')) $('hud-skater-pin').style.left = '0%';

  // Clear any leftover speedlines overlay on race start
  speedCtx.clearRect(0, 0, speedCanvas.width, speedCanvas.height);

  // Initialize elevated chase camera smoothly behind player
  const fr = spline.sample(player.s);
  camSmoothYaw = fr.yaw;
  camSmoothY = fr.pos.y + 4.15;
  camPos.copy(fr.pos).addScaledVector(fr.tangent, -5.4).addScaledVector(fr.up, 4.15);
  camLook.copy(fr.pos).addScaledVector(fr.tangent, 16).addScaledVector(fr.up, 1.15);
}

function triggerWipeout(actor, isPlayer = false) {
  if (actor.wipeout > 0 || actor.invuln > 0) return;
  actor.wipeout = isPlayer ? 0.72 : 0.95;
  actor.speed = Math.max(12, actor.speed * 0.35);
  actor.y = Math.max(actor.y, 0.3);
  actor.vy = 5.2;
  spawnBurst(actor.worldPos, '#ff5c7c', 16, 11, true);
  spawnBurst(actor.worldPos, '#ffffff', 8, 7, false);
  if (isPlayer) {
    hitStop = 0.08;
    camShake = 0.75;
    player.nitroActive = false;
    touch.nitroBurst = 0;
    player.trickCount = 0;
    audio.playCrash();
    showCallout('💥 ОЙ! ВПЕРЁД!', 'danger');
  }
}

function updatePlayer(dt, timeSec) {
  const p = player;
  const st = p.stats;
  const fr = spline.sample(p.s);

  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.coinComboTimer > 0) {
    p.coinComboTimer -= dt;
    if (p.coinComboTimer <= 0) p.coinCombo = 0;
  }

  // Handle active wipeout recovery (quick, forgiving bounce-back for 4-5yo kids!)
  if (p.wipeout > 0) {
    p.wipeout -= dt;
    p.wx += Math.sin(p.worldYaw) * p.speed * dt;
    p.wz += -Math.cos(p.worldYaw) * p.speed * dt;
    const projW = projectToSpline(p.wx, p.wz, p.s);
    p.s = projW.s;
    p.x = projW.x;
    p.y = Math.max(0, p.y + p.vy * dt);
    p.vy -= 26 * dt;
    if (p.wipeout <= 0) {
      p.wipeout = 0;
      p.invuln = 2.0;
      p.y = 0;
      p.vy = 0;
      p.grinding = false;
      p.heading = 0;
      p.vx = 0;
      p.speed = Math.max(26, st.maxSpeed * 0.6);
      const safeX = Math.max(-spline.halfWidth + 2.5, Math.min(spline.halfWidth - 2.5, p.x));
      const fRec = spline.sample(p.s);
      p.wx = fRec.pos.x + fRec.right.x * safeX;
      p.wz = fRec.pos.z + fRec.right.z * safeX;
      p.x = safeX;
      p.worldYaw = fRec.yaw;
    }
    syncActorTransform(p, dt, timeSec);
    return;
  }

  // Smooth spring-return of center slider when released
  if (!touch.sliderActive && touch.sliderVal !== 0) {
    touch.sliderVal *= Math.max(0, 1 - dt * 12);
    if (Math.abs(touch.sliderVal) < 0.015) touch.sliderVal = 0;
  }

  // Gather steer input from smooth center slider + keyboard + canvas drag
  let steer = touch.sliderVal;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (touch.dragging) {
    steer += Math.max(-1.25, Math.min(1.25, touch.steerInput));
    touch.steerInput *= Math.pow(0.75, dt * 60);
  }
  steer = Math.max(-1.25, Math.min(1.25, steer));
  updateSliderVisual(touch.sliderActive ? touch.sliderVal : Math.max(-1, Math.min(1, steer)));

  const wantDrift = !!(keys.ArrowDown || keys.KeyS || touch.drift);
  if (touch.nitroBurst > 0) touch.nitroBurst = Math.max(0, touch.nitroBurst - dt);
  const wantNitro = !!(keys.ArrowUp || keys.KeyW || keys.ShiftLeft || keys.ShiftRight || touch.nitro || touch.nitroBurst > 0);
  const wantJump = !!(keys.Space || touch.jump);

  // Nitro activation & aero tuck (works with both 1-tap auto-burst AND hold!)
  if (wantNitro && p.nitro > 0.05 && !p.finished) {
    if (!p.nitroActive) audio.playBoost();
    p.nitroActive = true;
    p.nitro = Math.max(0, p.nitro - st.nitroDrain * dt);
    if (p.nitro <= 0.01) touch.nitroBurst = 0;
  } else {
    p.nitroActive = false;
  }
  const targetTuck = wantNitro || p.nitroActive ? 1 : 0;
  p.tuck += (targetTuck - p.tuck) * Math.min(1, dt * 10);

  // Slipstream check (riding right behind a rival!)
  let inSlipstream = false;
  for (const r of rivals) {
    const ds = r.s - p.s;
    if (ds > 3 && ds < 17 && Math.abs(r.x - p.x) < 2.2) {
      inSlipstream = true;
      break;
    }
  }
  p.slipstream = inSlipstream ? Math.min(1, p.slipstream + dt * 2.5) : Math.max(0, p.slipstream - dt * 3);
  if (inSlipstream) p.nitro = Math.min(1, p.nitro + dt * 0.14);

  // Downhill gravity acceleration + target speed
  const slopeFactor = 1 + (fr.slope - 0.1) * 2.8;
  let targetSpeed = st.maxSpeed * slopeFactor + p.tuck * st.tuckBonus + p.slipstream * 9;
  if (p.nitroActive) targetSpeed += st.nitroBoost;
  if (wantDrift && p.grounded && Math.abs(steer) > 0.25) targetSpeed *= 0.94;
  if (p.finished) targetSpeed = 14;

  const accel = p.nitroActive ? 42 : p.grounded ? 19 : 4;
  if (p.speed < targetSpeed) {
    p.speed = Math.min(targetSpeed, p.speed + accel * dt);
  } else {
    p.speed = Math.max(targetSpeed, p.speed - 14 * dt);
  }

  // Kick-push animation at race launch & low-speed acceleration!
  const targetPush = p.grounded && !p.finished && p.speed < 27 ? Math.max(0, 1 - p.speed / 27) : 0;
  p.pushAmt += (targetPush - p.pushAmt) * Math.min(1, dt * 8);

  // --- TRUE FREE 3D WORLD MOVEMENT (wx, wz, worldYaw) + OPEN CITY PLAZAS & COLLISIONS! ---
  const groundInfo = world.getGroundInfo(p.s, p.x);
  const isDrifting = p.grounded && !p.grinding && wantDrift && Math.abs(steer) > 0.18 && p.speed > 18;
  // Wide roaming turn cone: up to ±60° inside open urban plazas/cross-streets, ±42° on main boulevard!
  const maxRelYaw = groundInfo.inPlaza ? 1.05 : isDrifting ? 0.78 : 0.68;
  const steerAgility = 0.76 + st.steerPower / 72;

  let relYaw = wrapAngle(p.worldYaw - fr.yaw);
  if (Math.abs(steer) > 0.04) {
    // Free responsive yaw turn rate (feels natural & momentum-based, never on rails!)
    const turnVel = (p.grounded ? 2.55 : 1.15) * steerAgility * (isDrifting ? 1.25 : 1.0);
    relYaw += steer * turnVel * dt;
    relYaw = Math.max(-maxRelYaw, Math.min(maxRelYaw, relYaw));
  } else {
    // Gentle downhill gravity alignment when hands are off the slider
    const relax = p.grounded ? 1.55 : 0.45;
    relYaw *= Math.max(0, 1 - relax * dt);
  }
  p.worldYaw = fr.yaw + relYaw;
  p.heading = relYaw;

  // Integrate true 3D world position (wx, wz) in the skater's heading direction!
  const prevS = p.s;
  const moveSpd = Math.max(4, p.speed);
  p.wx += Math.sin(p.worldYaw) * moveSpd * dt;
  p.wz += -Math.cos(p.worldYaw) * moveSpd * dt;

  // Resolve real 3D building, cafe parasol & parked-car collisions with forgiving smooth wall-slide!
  if (resolveWorldColliders(p)) {
    if (Math.random() < 0.7) {
      spawnBurst(p.worldPos, '#ffd43b', 5, 7, true);
      audio.playBump();
    }
  }

  // Project true world (wx, wz) onto nearest track coordinate (s, x) for elevation, open-zone bounds & ranking!
  const proj = projectToSpline(p.wx, p.wz, p.s);
  p.s = proj.s;
  p.x = proj.x;
  const frNow = proj.fr;
  const gInfo = world.getGroundInfo(p.s, p.x);

  // Soft outer city district boundary (wide ±16.6m on avenues, opening up to ±34m in plazas & boardwalks!)
  if (p.x < -gInfo.maxLeft) {
    p.x = -gInfo.maxLeft;
    p.wx = frNow.pos.x + frNow.right.x * p.x;
    p.wz = frNow.pos.z + frNow.right.z * p.x;
    p.worldYaw = frNow.yaw + Math.max(0.14, Math.abs(relYaw) * 0.4);
    p.speed *= 0.94;
    if (Math.random() < 0.55) {
      spawnBurst(p.worldPos, '#ffd43b', 4, 6, true);
      audio.playBump();
    }
  } else if (p.x > gInfo.maxRight) {
    p.x = gInfo.maxRight;
    p.wx = frNow.pos.x + frNow.right.x * p.x;
    p.wz = frNow.pos.z + frNow.right.z * p.x;
    p.worldYaw = frNow.yaw - Math.max(0.14, Math.abs(relYaw) * 0.4);
    p.speed *= 0.94;
    if (Math.random() < 0.55) {
      spawnBurst(p.worldPos, '#ffd43b', 4, 6, true);
      audio.playBump();
    }
  }

  p.vx = Math.sin(relYaw) * p.speed;

  // Smooth lean & drift visuals + wheel sparks!
  const visualLean = Math.max(-1.25, Math.min(1.25, steer * 0.65 + (relYaw / maxRelYaw) * 0.6));
  p.lean += (visualLean - p.lean) * Math.min(1, dt * 11);
  const targetDrift = isDrifting ? Math.sign(steer) : 0;
  p.drift += (targetDrift - p.drift) * Math.min(1, dt * 10);
  if (isDrifting) {
    p.nitro = Math.min(1, p.nitro + st.driftCharge * dt);
    if (Math.random() < 0.55) {
      spawnBurst(p.worldPos, p.boardSpec.trailColor, 1, 5, true);
    }
  }

  // --- RIDEABLE SIDEWALKS/PLAZAS, GRIND RAILS, LAUNCH RAMPS & JUMP / AIR TRICKS ---
  let floorH = gInfo.floorY;

  // Spark-showering Skatepark Rail Grind check!
  let onRail = false;
  if (world.rails && p.vy <= 2.5) {
    for (const rail of world.rails) {
      if (p.s >= rail.sStart && p.s <= rail.sEnd && Math.abs(p.x - rail.x) <= rail.halfW && p.y >= rail.y - 0.65 && p.y <= rail.y + 0.9) {
        onRail = true;
        floorH = Math.max(floorH, rail.y);
        if (!p.grinding) {
          p.grinding = true;
          p.grindTimer = 0;
          audio.playTrick();
          showCallout('⚡ ГРАЙНД ПО ПЕРИЛАМ!', 'good');
        }
        p.grindTimer += dt;
        p.nitro = Math.min(1, p.nitro + dt * 0.25);
        if (Math.random() < 0.75) spawnBurst(p.worldPos, '#fde047', 2, 6, true);
        if (p.grindTimer > 0.45) {
          p.grindTimer = 0;
          p.coins += 10;
          audio.playCoin(3);
        }
        break;
      }
    }
  }
  if (!onRail) p.grinding = false;
  for (const ramp of world.ramps) {
    if (Math.abs(p.x - ramp.x) <= ramp.halfW && Math.abs(p.s - ramp.s) <= ramp.halfL) {
      const progress = Math.max(0, Math.min(1, (p.s - (ramp.s - ramp.halfL)) / (ramp.halfL * 2)));
      const rampH = progress * ramp.height;
      if (p.y <= rampH + 0.5) {
        floorH = Math.max(floorH, rampH);
        // Launch off the high lip of the ramp!
        if (progress > 0.78 && p.vy < st.jumpPower * 0.85) {
          p.vy = st.jumpPower * (1.05 + p.speed / 120);
          p.grounded = false;
          audio.playJump();
          spawnBurst(p.worldPos, '#ffe047', 10, 8, true);
          showCallout('🚀 МЕГА-ПРЫЖОК!', 'good');
        }
      }
    }
  }

  // Manual Ollie Jump on ground (dust spawned cleanly at wheel height so it never flies into the lens)
  if (p.grounded && (wantJump || touch.jumpJustPressed) && !p.finished) {
    p.vy = st.jumpPower * 0.72;
    p.grounded = false;
    touch.jumpJustPressed = false;
    audio.playJump();
    tmpV3.copy(p.worldPos).addScaledVector(frNow.tangent, -0.45);
    spawnBurst(tmpV3, '#e2e8f0', 4, 3.2, false);
  }
  touch.jumpJustPressed = false;

  // Vertical integration + Air Tricks!
  if (!p.grounded || p.y > floorH) {
    p.vy -= 28 * dt;
    p.y += p.vy * dt;

    if (p.y > 1.1 && wantJump) {
      p.trickTimer += dt;
      p.airSpin += dt * 7.5;
      p.kickflip += dt * 11.5;
      if (p.trickTimer > 0.38) {
        p.trickTimer = 0;
        p.trickCount++;
        audio.playTrick();
        const label = TRICK_NAMES[(p.trickCount - 1) % TRICK_NAMES.length];
        showCallout(`✨ ${label} ×${p.trickCount}`, 'good');
        spawnBurst(p.worldPos, '#38f9d7', 8, 7, true);
      }
    }

    if (p.y <= floorH) {
      p.y = floorH;
      p.vy = 0;
      p.grounded = true;
      if (p.trickCount > 0) {
        const bonusCoins = p.trickCount * 20;
        p.coins += bonusCoins;
        p.tricksLanded += p.trickCount;
        p.nitro = Math.min(1, p.nitro + p.trickCount * st.trickReward);
        p.speed = Math.min(st.maxSpeed + st.nitroBoost + 10, p.speed + 8 + p.trickCount * 3);
        audio.playLand(true);
        spawnBurst(p.worldPos, '#4ade80', 14, 9, true);
        showCallout(`🔥 ЧИСТОЕ ПРИЗЕМЛЕНИЕ! +${bonusCoins} 🪙`, 'good');
      } else {
        audio.playLand(false);
      }
      p.trickCount = 0;
      p.trickTimer = 0;
      p.airSpin = 0;
      p.kickflip = 0;
    }
  } else {
    p.y = floorH;
  }

  // --- TURBO BOOST PADS ---
  for (const pad of world.boosts) {
    if (pad.cooldown > 0) pad.cooldown -= dt;
    if (pad.cooldown <= 0 && p.y < 0.8 && Math.abs(p.x - pad.x) < pad.halfW + 0.5 && Math.abs(p.s - pad.s) < pad.halfL) {
      pad.cooldown = 1.0;
      p.speed = Math.max(p.speed + 16, st.maxSpeed + st.nitroBoost * 0.75);
      p.nitro = Math.min(1, p.nitro + 0.28);
      camShake = Math.max(camShake, 0.25);
      audio.playBoost();
      spawnBurst(p.worldPos, '#00f5ff', 12, 10, true);
      showCallout('⚡ ТУРБО-УСКОРЕНИЕ!', 'good');
    }
  }

  // --- COINS ---
  for (const c of world.coins) {
    if (c.collected) continue;
    if (Math.abs(c.s - p.s) < 2.2 && Math.abs(c.x - p.x) < 1.8 && Math.abs(c.yOff - (p.y + 0.85)) < 1.8) {
      c.collected = true;
      c.mesh.visible = false;
      p.coins += 5;
      p.coinCombo++;
      p.coinComboTimer = 1.6;
      p.nitro = Math.min(1, p.nitro + 0.035);
      audio.playCoin(p.coinCombo);
      spawnBurst(c.mesh.position, '#fde047', 5, 5, true);
    }
  }

  // --- DESTRUCTIBLE 3D PHYSICS PROPS ---
  const velVec = fr.tangent.clone().multiplyScalar(p.speed);
  for (const prop of world.props) {
    if (prop.hit) continue;
    if (p.y > 1.35) continue;
    if (Math.abs(prop.s - p.s) < 1.8 && Math.abs(prop.x - p.x) < prop.radius + 0.65) {
      const sideSign = prop.x >= p.x ? 1 : -1;
      launchDebris(prop, velVec, fr.right.clone().multiplyScalar(sideSign));
      spawnBurst(prop.mesh.position, prop.color, 12, 10, true);
      audio.playSmash();
      p.smashes++;

      if (prop.heavy && !p.nitroActive && p.invuln <= 0) {
        p.speed *= 0.68;
        camShake = Math.max(camShake, 0.55);
        showCallout('🚧 ПРОБИЛ БАРЬЕР!', 'danger');
      } else {
        p.coins += 10;
        p.nitro = Math.min(1, p.nitro + 0.07);
        camShake = Math.max(camShake, 0.22);
        if (p.smashes % 3 === 0) showCallout('💥 РАЗНОС! +10 🪙');
      }
    }
  }

  // --- MOVING 3D TRAFFIC COLLISIONS & NEAR MISSES ---
  for (const car of world.traffic) {
    const ds = car.s - p.s;
    const dx = Math.abs(car.x - p.x);

    // Check airborne clearance over sedans!
    if (p.y > car.height + 0.25) {
      if (!car.nearMissed && Math.abs(ds) < 2.5 && dx < car.halfW + 1.1) {
        car.nearMissed = true;
        p.coins += 35;
        p.nearMisses++;
        p.nitro = Math.min(1, p.nitro + 0.22);
        audio.playNearMiss();
        showCallout('🦅 ПЕРЕПРЫГНУЛ МАШИНУ! +35 🪙', 'good');
      }
      continue;
    }

    // Physical collision check
    if (car.hitCooldown <= 0 && Math.abs(ds) < car.halfL + 1.05 && dx < car.halfW + 0.52) {
      car.hitCooldown = 0.7;
      // Side graze vs full square impact!
      if (dx > car.halfW - 0.15 || p.invuln > 0) {
        const pushDir = p.x >= car.x ? 1 : -1;
        p.x = car.x + pushDir * (car.halfW + 0.78);
        p.wx = frNow.pos.x + frNow.right.x * p.x;
        p.wz = frNow.pos.z + frNow.right.z * p.x;
        p.worldYaw = frNow.yaw + pushDir * 0.24;
        p.speed *= 0.85;
        camShake = Math.max(camShake, 0.45);
        audio.playBump();
        spawnBurst(p.worldPos, '#ffd43b', 10, 9, true);
        showCallout('⚡ ЧИРКНУЛ БОРТОМ!');
      } else {
        triggerWipeout(p, true);
      }
    } else if (!car.nearMissed && prevS < car.s && p.s >= car.s && dx < car.halfW + 2.2 && dx >= car.halfW + 0.5) {
      // Thrilling Near Miss!
      car.nearMissed = true;
      p.coins += 25;
      p.nearMisses++;
      p.nitro = Math.min(1, p.nitro + 0.18);
      audio.playNearMiss();
      showCallout('💨 ОПАСНЫЙ ОБГОН! +25 🪙', 'good');
    }
  }

  // --- RIVAL CONTACT BUMP COLLISIONS ---
  for (const r of rivals) {
    if (r.wipeout > 0 || p.wipeout > 0 || r.bumpCd > 0) continue;
    if (Math.abs(r.s - p.s) < 1.8 && Math.abs(r.x - p.x) < 1.05 && Math.abs(r.y - p.y) < 1.2) {
      r.bumpCd = 0.45;
      const pushDir = r.x >= p.x ? 1 : -1;
      r.vx += pushDir * 15;
      p.wx -= frNow.right.x * pushDir * 0.45;
      p.wz -= frNow.right.z * pushDir * 0.45;
      p.worldYaw -= pushDir * 0.12;
      audio.playBump();
      camShake = Math.max(camShake, 0.3);
      spawnBurst(p.worldPos, '#38bdf8', 10, 8, true);
      if (p.nitroActive || p.speed > r.speed + 8) {
        r.speed *= 0.78;
        p.coins += 15;
        showCallout('💪 ТАРАН СОПЕРНИКА! +15 🪙');
      }
    }
  }

  if (state==='racing') {
    const entry=world.sectors.find(section=>p.s>=section.start-33 && p.s<section.start+14);
    if(entry && !p.visitedSectors.has(entry.name)){
      p.visitedSectors.add(entry.name);
      showCallout(entry.name.toUpperCase()+' · '+entry.hint, 'good', 2.45);
    }
  }

  if (state === 'racing' && rideMode === 'race') {
    const split = Math.floor(p.s / (spline.length / 4));
    if (split > checkpoint && split < 4) {
      checkpoint = split;
      showCallout(`⏱ ${split}/4 · ${fmtTime(raceTime)}`);
    }
  }

  // Free ride loops without changing race records or awarding coins.
  if (rideMode === 'free' && p.s >= spline.length) {
    const start = spline.sample(4);
    Object.assign(p, { s: 4, x: 0, wx: start.pos.x, wz: start.pos.z,
      y: 0, vy: 0, worldYaw: start.yaw, grounded: true, speed: 12, nitro: .4, nitroActive: false,
      wipeout: 0, trickCount: 0, trickTimer: 0, airSpin: 0, kickflip: 0, grinding: false });
    p.visitedSectors.clear();
    camSmoothYaw = start.yaw;
    camSmoothY = start.pos.y + 5;
    camLook.copy(start.pos).addScaledVector(start.tangent, 12);
    resetTouchInputs();
    syncActorTransform(p, dt, timeSec);
    showCallout('↻ НОВЫЙ СПУСК', 'good');
    return;
  }
  if (!p.finished && p.s >= spline.length) {
    p.finished = true;
    p.finishTime = raceTime;
    onPlayerFinish();
  }

  syncActorTransform(p, dt, timeSec);
}

function updateRivals(dt, timeSec) {
  const halfSafe = spline.halfWidth - 1.7;
  for (const r of rivals) {
    if (r.bumpCd > 0) r.bumpCd = Math.max(0, r.bumpCd - dt);
    if (r.wipeout > 0) {
      r.wipeout -= dt;
      r.s += r.speed * dt;
      r.y = Math.max(0, r.y + r.vy * dt);
      r.vy -= 26 * dt;
      if (r.wipeout <= 0) {
        r.wipeout = 0;
        r.y = 0;
        r.vy = 0;
        r.speed = r.baseTop * 0.65;
      }
      syncActorTransform(r, dt, timeSec);
      continue;
    }

    // Gentle rubber-banding so races stay competitive & thrilling without feeling unfair
    const gap = player.s - r.s;
    const rubber = Math.max(-7, Math.min(9, gap * 0.08));
    const targetSpd = r.finished ? 14 : r.baseTop + rubber;
    r.speed += (targetSpd - r.speed) * Math.min(1, dt * 2.2);
    r.s += r.speed * dt;

    // Obstacle / traffic avoidance steering
    r.laneTimer -= dt;
    if (r.laneTimer <= 0) {
      r.laneTimer = 1.4 + Math.random() * 2.2;
      r.targetX = (Math.random() - 0.5) * (spline.width - 4.4);
    }
    for (const car of world.traffic) {
      const ds = car.s - r.s;
      if (ds > 2 && ds < 26 && Math.abs(car.x - r.x) < car.halfW + 1.3) {
        r.targetX = car.x > 0 ? Math.max(-halfSafe, car.x - 4.2) : Math.min(halfSafe, car.x + 4.2);
      }
      if (Math.abs(ds) < car.halfL + 0.9 && Math.abs(car.x - r.x) < car.halfW + 0.4 && r.y < car.height) {
        triggerWipeout(r, false);
      }
    }

    const dx = r.targetX - r.x;
    r.vx += (Math.max(-14, Math.min(14, dx * 3.5)) - r.vx * 4.5) * dt;
    r.x = Math.max(-halfSafe, Math.min(halfSafe, r.x + r.vx * dt));
    const rHeading = Math.atan2(r.vx, Math.max(16, r.speed));
    r.heading += (rHeading - r.heading) * Math.min(1, dt * 8);
    r.lean += (Math.max(-1, Math.min(1, r.vx * 0.12)) - r.lean) * Math.min(1, dt * 8);
    r.pushAmt = r.y < 0.15 && !r.finished && r.speed < 25 ? Math.max(0, 1 - r.speed / 25) : 0;

    // Rivals also launch off ramps!
    let floorH = 0;
    for (const ramp of world.ramps) {
      if (Math.abs(r.x - ramp.x) <= ramp.halfW && Math.abs(r.s - ramp.s) <= ramp.halfL) {
        const prog = Math.max(0, Math.min(1, (r.s - (ramp.s - ramp.halfL)) / (ramp.halfL * 2)));
        floorH = Math.max(floorH, prog * ramp.height);
        if (prog > 0.78 && r.vy < 8) r.vy = 13.5;
      }
    }
    if (r.y > floorH || r.vy > 0) {
      r.vy -= 28 * dt;
      r.y = Math.max(floorH, r.y + r.vy * dt);
      if (r.y <= floorH) r.vy = 0;
    }

    // Rivals can also smash light cones/crates!
    for (const prop of world.props) {
      if (prop.hit || prop.heavy) continue;
      if (Math.abs(prop.s - r.s) < 1.6 && Math.abs(prop.x - r.x) < prop.radius + 0.5) {
        const fr = spline.sample(r.s);
        launchDebris(prop, fr.tangent.clone().multiplyScalar(r.speed), fr.right.clone().multiplyScalar(prop.x >= r.x ? 1 : -1));
      }
    }

    if (!r.finished && r.s >= spline.length) {
      r.finished = true;
      r.finishTime = raceTime;
    }
    syncActorTransform(r, dt, timeSec);
  }
}

function getPlayerPlace() {
  let place = 1;
  for (const r of rivals) {
    if (player.finished) {
      if (r.finished && r.finishTime < player.finishTime) place++;
    } else if (r.s > player.s) {
      place++;
    }
  }
  return place;
}

function onPlayerFinish() {
  state = 'finished';
  audio.silenceContinuous();
  const place = getPlayerPlace();
  const track = spline.config;
  const win = place === 1;
  audio.playFinish(win);

  // Confetti fireworks burst around player at finish arch!
  const colors = ['#ff4757', '#fde047', '#4ade80', '#38bdf8', '#e879f9'];
  for (const col of colors) spawnBurst(player.worldPos.clone().add(new T.Vector3(0, 2, 0)), col, 14, 14, true);

  const placePrizes = [1.0, 0.75, 0.55, 0.4, 0.3, 0.22, 0.18, 0.15];
  const cupAwards = [100, 70, 50, 35, 20, 12, 8, 5];
  const prizeCoins = Math.round(track.rewardBase * (placePrizes[place - 1] || 0.15));
  const totalCoins = prizeCoins + player.coins;
  const cupsEarned = cupAwards[place - 1] || 5;

  const prevBest = profile.bestTimes[track.id];
  const isNewBest = !prevBest || player.finishTime < prevBest;
  if (isNewBest) profile.bestTimes[track.id] = Number(player.finishTime.toFixed(2));
  const prevMedal = profile.medals[track.id] || 99;
  if (place < prevMedal) profile.medals[track.id] = place;

  profile.coins += totalCoins;
  profile.cups += cupsEarned;
  profile.races++;
  if (place === 1) profile.wins++;
  saveProfile(profile);

  const medals = ['🥇', '🥈', '🥉', '🏁', '🏁', '🏁'];
  $('finish-medal').textContent = medals[place - 1] || '🏁';
  $('finish-title').textContent = `${place} МЕСТО!`;
  $('finish-subtitle').textContent = `${track.name} · ${fmtTime(player.finishTime)}${isNewBest ? ' · НОВЫЙ РЕКОРД!' : ''}`;
  $('finish-stats').innerHTML = `
    <div class="f-stat"><span>Награда + трасса</span><strong>+${totalCoins} 🪙</strong></div>
    <div class="f-stat"><span>Кубки лиги</span><strong>+${cupsEarned} 🏆</strong></div>
    <div class="f-stat"><span>Опасные обгоны</span><strong>${player.nearMisses}</strong></div>
    <div class="f-stat"><span>Трюки / Разносы</span><strong>${player.tricksLanded} / ${player.smashes}</strong></div>
  `;

  setTimeout(() => {
    if (state === 'finished') $('finish-dialog').showModal();
  }, 950);
}

// --- SPEED LINES OVERLAY ---
function drawSpeedLines(intensity) {
  const w = speedCanvas.width;
  const h = speedCanvas.height;
  speedCtx.clearRect(0, 0, w, h);
  if (intensity <= 0.04 || state !== 'racing') return;
  const cx = w * 0.5;
  const cy = h * 0.48;
  const count = Math.floor(14 + intensity * 26);
  speedCtx.strokeStyle = player?.nitroActive ? `rgba(56, 249, 215, ${intensity * 0.45})` : `rgba(255, 255, 255, ${intensity * 0.3})`;
  speedCtx.lineWidth = 2.2;
  const t = performance.now() * 0.008;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(t + i) * 0.04;
    const r0 = Math.min(w, h) * (0.32 + ((i * 37 + t * 14) % 18) * 0.014);
    const r1 = r0 + 55 + intensity * 95;
    speedCtx.beginPath();
    speedCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    speedCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    speedCtx.stroke();
  }
}

// --- UI RENDERERS (MENU / GARAGE / LEAGUES) ---
function hideDialogs() {
  for (const id of ['garage-dialog', 'league-dialog', 'pause-dialog', 'finish-dialog']) {
    const d = $(id);
    if (d?.open) d.close();
  }
}

function updateMenuUI() {
  const league = getLeague(profile.cups);
  $('menu-coins').textContent = String(profile.coins);
  $('menu-league-tag').textContent = `${league.icon} ${profile.cups} 🏆`;

  const selected = TRACKS.find(t => t.id === profile.selectedTrack) || TRACKS[0];
  const idx = TRACKS.indexOf(selected);
  $('course-summary').textContent = `${idx + 1} / ${TRACKS.length} · ${selected.name} · ${selected.subtitle}`;
  for (const button of document.querySelectorAll('[data-ride]')) {
    button.setAttribute('aria-pressed', String(button.dataset.ride === rideMode));
  }
  $('btn-play').textContent = rideMode === 'free' ? '▶ НА СПУСК' : '▶ В ГОНКУ';
  const strip = $('track-strip');
  strip.replaceChildren(
    ...TRACKS.map((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(t.id === profile.selectedTrack));
      btn.dataset.course = t.id;
      btn.className = 'track-card' + (t.id === profile.selectedTrack ? ' selected' : '');
      const medalIdx = profile.medals[t.id];
      const medal = medalIdx === 1 ? '🥇' : medalIdx === 2 ? '🥈' : medalIdx === 3 ? '🥉' : '';
      btn.innerHTML = `
        ${medal ? `<span class="track-medal-badge">${medal}</span>` : ''}
        <span class="track-emoji" aria-hidden="true">${t.icon || '🏁'}</span>
        <strong>${t.shortName || t.name}</strong>
        <small class="track-distance">${(t.length / 1000).toFixed(2).replace('.', ',')} км</small>
      `;
      btn.onclick = () => {
        if (t.id !== profile.selectedTrack) selectCourse(t);
        $('track-strip').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      };
      return btn;
    }),
  );
  const target = strip.querySelector('[aria-pressed="true"]');
  if (target) {
    strip.scrollLeft = target.offsetLeft - (strip.clientWidth - target.offsetWidth) / 2;
  }
}

function selectCourse(course) {
  audio.unlock();
  audio.playClick();
  profile.selectedTrack = course.id;
  saveProfile(profile);
  setupTrackScene(course.id);
  updateMenuUI();
}
function stepCourse(step) {
  const idx = TRACKS.findIndex(t => t.id === profile.selectedTrack);
  selectCourse(TRACKS[(idx + step + TRACKS.length) % TRACKS.length]);
}
$('course-prev').onclick = () => stepCourse(-1);
$('course-next').onclick = () => stepCourse(1);
for (const button of document.querySelectorAll('[data-ride]')) {
  button.onclick = () => {
    if (rideMode === button.dataset.ride) return;
    rideMode = button.dataset.ride;
    profile.rideMode = rideMode;
    saveProfile(profile);
    setupTrackScene(profile.selectedTrack);
    updateMenuUI();
  };
}

function openMenu() {
  resetTouchInputs();
  hideDialogs();
  state = 'menu';
  audio.silenceContinuous();
  $('race-hud').classList.add('hidden');
  $('race-bottom').classList.add('hidden');
  $('countdown').classList.add('hidden');
  $('menu-screen').classList.remove('hidden');
  speedCtx.clearRect(0, 0, speedCanvas.width, speedCanvas.height);
  setupTrackScene(profile.selectedTrack);
  updateMenuUI();
}

function renderGarage() {
  $('garage-coins').textContent = String(profile.coins);
  const grid = $('garage-content');
  grid.replaceChildren();

  if (activeGarageTab === 'upgrades') {
    for (const u of UPGRADES) {
      const lv = profile.upgrades[u.key] || 1;
      const maxed = lv >= u.max;
      const cost = upgradeCost(u, lv);
      const card = document.createElement('div');
      card.className = 'shop-card';
      const pips = Array.from({ length: u.max }, (_, i) => `<span class="pip${i < lv ? ' on' : ''}"></span>`).join('');
      card.innerHTML = `
        <div class="shop-head"><strong>${u.icon} ${u.name}</strong><span>Ур. ${lv}/${u.max}</span></div>
        <p class="shop-desc">${u.desc}</p>
        <div class="pips">${pips}</div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn' + (maxed ? ' done' : '');
      btn.textContent = maxed ? 'МАКСИМУМ ✓' : `Улучшить · 🪙 ${cost}`;
      btn.disabled = maxed || profile.coins < cost;
      btn.onclick = () => {
        if (maxed || profile.coins < cost) return;
        audio.unlock();
        audio.playTrick();
        profile.coins -= cost;
        profile.upgrades[u.key] = lv + 1;
        saveProfile(profile);
        renderGarage();
        updateMenuUI();
      };
      card.append(btn);
      grid.append(card);
    }
  } else if (activeGarageTab === 'boards') {
    for (const b of BOARDS) {
      const owned = profile.ownedBoards.includes(b.id);
      const equipped = profile.selectedBoard === b.id;
      const card = document.createElement('div');
      card.className = 'shop-card' + (equipped ? ' equipped' : '');
      card.innerHTML = `
        <div class="shop-head">
          <strong>${b.name}</strong>
          <span class="swatch" style="background:linear-gradient(135deg,${b.primary},${b.secondary})"></span>
        </div>
        <p class="shop-desc">${b.desc}</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (equipped) {
        btn.className = 'shop-btn done';
        btn.textContent = 'ВЫБРАН ✓';
      } else if (owned) {
        btn.className = 'shop-btn equip';
        btn.textContent = 'Выбрать';
      } else {
        btn.className = 'shop-btn';
        btn.textContent = `Купить · 🪙 ${b.price}`;
        btn.disabled = profile.coins < b.price;
      }
      btn.onclick = () => {
        audio.unlock();
        if (!owned) {
          if (profile.coins < b.price) return;
          profile.coins -= b.price;
          profile.ownedBoards.push(b.id);
          audio.playTrick();
        } else {
          audio.playClick();
        }
        profile.selectedBoard = b.id;
        saveProfile(profile);
        setupTrackScene(profile.selectedTrack);
        renderGarage();
        updateMenuUI();
      };
      card.append(btn);
      grid.append(card);
    }
  } else {
    for (const o of OUTFITS) {
      const owned = profile.ownedOutfits.includes(o.id);
      const equipped = profile.selectedOutfit === o.id;
      const card = document.createElement('div');
      card.className = 'shop-card' + (equipped ? ' equipped' : '');
      card.innerHTML = `
        <div class="shop-head">
          <strong>${o.name}</strong>
          <span class="swatch" style="background:linear-gradient(135deg,${o.hoodie},${o.helmet})"></span>
        </div>
        <p class="shop-desc">Стиль райдера и аэродинамический шлем</p>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (equipped) {
        btn.className = 'shop-btn done';
        btn.textContent = 'НАДЕТО ✓';
      } else if (owned) {
        btn.className = 'shop-btn equip';
        btn.textContent = 'Надеть';
      } else {
        btn.className = 'shop-btn';
        btn.textContent = `Купить · 🪙 ${o.price}`;
        btn.disabled = profile.coins < o.price;
      }
      btn.onclick = () => {
        audio.unlock();
        if (!owned) {
          if (profile.coins < o.price) return;
          profile.coins -= o.price;
          profile.ownedOutfits.push(o.id);
          audio.playTrick();
        } else {
          audio.playClick();
        }
        profile.selectedOutfit = o.id;
        saveProfile(profile);
        setupTrackScene(profile.selectedTrack);
        renderGarage();
        updateMenuUI();
      };
      card.append(btn);
      grid.append(card);
    }
  }
}

function renderLeagues() {
  const curLeague = getLeague(profile.cups);
  const nextLeague = getNextLeague(profile.cups);
  $('league-progress-text').textContent = nextLeague
    ? `${curLeague.icon} ${curLeague.name} · ${profile.cups} 🏆 (до «${nextLeague.name}» ещё ${nextLeague.minCups - profile.cups} 🏆)`
    : `${curLeague.icon} ${curLeague.name} · ${profile.cups} 🏆 — вершина рейтинга!`;

  $('league-tiers').replaceChildren(
    ...LEAGUES.map((l) => {
      const el = document.createElement('div');
      el.className = 'tier-chip' + (l.id === curLeague.id ? ' active' : '');
      el.innerHTML = `<div style="font-size:20px">${l.icon}</div><div>${l.short || l.name}</div><small style="color:#94a3b8">${l.minCups}+ 🏆</small>`;
      return el;
    }),
  );

  const entries = [
    ...RIVAL_ROSTER.map((r) => ({ name: r.name, cups: r.cups, me: false })),
    { name: `⭐ ${profile.playerName}`, cups: profile.cups, me: true },
  ].sort((a, b) => b.cups - a.cups);

  $('lb-list').replaceChildren(
    ...entries.map((row, idx) => {
      const el = document.createElement('div');
      el.className = 'lb-row' + (row.me ? ' me' : '');
      const rank = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      el.innerHTML = `<span>${rank} ${row.name}</span><span>${row.cups} 🏆</span>`;
      return el;
    }),
  );

  $('records-grid').replaceChildren(
    ...TRACKS.map((t) => {
      const el = document.createElement('div');
      el.className = 'rec-item';
      const best = profile.bestTimes[t.id] ? fmtTime(profile.bestTimes[t.id]) : 'Нет рекорда';
      el.innerHTML = `<span>${t.name}</span><strong>${best}</strong>`;
      return el;
    }),
  );
}

// --- EVENT WIRING ---
function syncMuteButtons() {
  const ico = profile.muted ? '🔇' : '🔊';
  $('btn-mute-menu').textContent = ico;
  $('btn-mute-hud').textContent = ico;
}

function toggleMute() {
  profile.muted = !profile.muted;
  audio.setMuted(profile.muted);
  if (!profile.muted) audio.unlock();
  saveProfile(profile);
  syncMuteButtons();
}

$('btn-mute-menu').onclick = toggleMute;
$('btn-mute-hud').onclick = toggleMute;
$('btn-play').onclick = startRace;
$('btn-home-hud').onclick = () => {
  audio.playClick();
  openMenu();
};
$('btn-garage').onclick = () => {
  audio.unlock();
  audio.playClick();
  renderGarage();
  $('garage-dialog').showModal();
};
$('btn-close-garage').onclick = () => $('garage-dialog').close();
$('btn-home-garage').onclick = () => {
  audio.playClick();
  openMenu();
};

for (const tab of document.querySelectorAll('.tab')) {
  tab.onclick = () => {
    audio.playClick();
    activeGarageTab = tab.dataset.tab;
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('active', t === tab);
    renderGarage();
  };
}

$('btn-leaderboard').onclick = () => {
  audio.unlock();
  audio.playClick();
  renderLeagues();
  $('league-dialog').showModal();
};
$('btn-close-league').onclick = () => $('league-dialog').close();
$('btn-home-league').onclick = () => {
  audio.playClick();
  openMenu();
};

function pauseRace() {
  if (state !== 'racing') return;
  resetTouchInputs();
  state = 'paused';
  audio.silenceContinuous();
  $('pause-dialog').showModal();
}

$('btn-pause').onclick = pauseRace;
$('btn-resume').onclick = () => {
  $('pause-dialog').close();
  if (state === 'paused') state = 'racing';
};
$('btn-restart-pause').onclick = startRace;
$('btn-menu-pause').onclick = openMenu;

$('btn-race-again').onclick = startRace;
$('btn-finish-garage').onclick = () => {
  openMenu();
  renderGarage();
  $('garage-dialog').showModal();
};
$('btn-finish-menu').onclick = openMenu;

// Keyboard input
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' && state === 'racing') e.preventDefault();
  if ((e.code === 'Escape' || e.code === 'KeyP') && (state === 'racing' || state === 'paused')) {
    if (state === 'racing') pauseRace();
    else {
      $('pause-dialog').close();
      state = 'racing';
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Smooth iPad / Mobile one-finger drag steering anywhere on canvas
canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'racing' && state !== 'countdown') return;
  audio.unlock();
  touch.dragging = true;
  touch.pointerId = e.pointerId;
  touch.lastX = e.clientX;
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch.dragging || e.pointerId !== touch.pointerId) return;
  const dx = e.clientX - touch.lastX;
  touch.lastX = e.clientX;
  touch.steerInput = Math.max(-1.4, Math.min(1.4, touch.steerInput + dx * 0.032));
});
const endDrag = (e) => {
  if (e.pointerId === touch.pointerId) {
    touch.dragging = false;
    touch.pointerId = null;
  }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// Wide Kid-Friendly Center Steering Slider (touch anywhere & drag smoothly left/right; auto-centers on release!)
const steerSlider = $('steer-slider');

function updateSliderFromClientX(clientX) {
  const rect = steerSlider.getBoundingClientRect();
  const halfUsable = Math.max(24, rect.width * 0.42);
  let val = (clientX - (rect.left + rect.width * 0.5)) / halfUsable;
  val = Math.max(-1, Math.min(1, val));
  if (Math.abs(val) < 0.05) val = 0;
  touch.sliderVal = val;
  updateSliderVisual(val);
}

steerSlider.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  touch.sliderActive = true;
  touch.sliderPointerId = e.pointerId;
  steerSlider.setPointerCapture?.(e.pointerId);
  updateSliderFromClientX(e.clientX);
});
steerSlider.addEventListener('pointermove', (e) => {
  if (!touch.sliderActive || e.pointerId !== touch.sliderPointerId) return;
  e.preventDefault();
  updateSliderFromClientX(e.clientX);
});
const endSliderPtr = (e) => {
  if (!touch.sliderActive || e.pointerId !== touch.sliderPointerId) return;
  touch.sliderActive = false;
  touch.sliderPointerId = null;
  updateSliderVisual(touch.sliderVal);
};
steerSlider.addEventListener('pointerup', endSliderPtr);
steerSlider.addEventListener('pointercancel', endSliderPtr);
steerSlider.addEventListener('lostpointercapture', endSliderPtr);

// Tactile multi-touch thumb buttons (Drift, Jump/Trick, One-Tap Auto-Turbo)
function bindHoldBtn(id, prop, onDown = null) {
  const el = $(id);
  const active = new Set();
  const start = (e) => {
    e.preventDefault();
    audio.unlock();
    el.setPointerCapture?.(e.pointerId);
    active.add(e.pointerId);
    touch[prop] = true;
    el.classList.add('pressed');
    onDown?.();
  };
  const stop = (e) => {
    if (!active.has(e.pointerId)) return;
    active.delete(e.pointerId);
    if (active.size === 0) {
      touch[prop] = false;
      el.classList.remove('pressed');
    }
  };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('lostpointercapture', stop);
}

bindHoldBtn('btn-drift', 'drift');
bindHoldBtn('btn-nitro', 'nitro', () => {
  if (player && player.nitro >= 0.12 && !player.finished) {
    touch.nitroBurst = 2.6;
  }
});
bindHoldBtn('btn-jump', 'jump', () => {
  touch.jumpJustPressed = true;
});

// Resize handler
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  speedCanvas.width = w;
  speedCanvas.height = h;
}
window.addEventListener('resize', resize);

// --- MAIN ANIMATION LOOP ---
let lastNow = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const timeSec = now / 1000;

  if (!spline || !world || !player) return;

  // Hit-stop slow-mo on heavy impacts
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - rawDt);
    renderFrame();
    return;
  }
  const dt = state === 'paused' ? 0 : rawDt;

  // Scroll boost chevrons & coastal ocean waves
  if (world.boostTex) world.boostTex.offset.y -= dt * 2.4;
  if (world.oceanTex && !lowMotion.matches) {
    world.oceanTex.offset.y -= dt * 0.25;
    world.oceanTex.offset.x += dt * 0.08;
  }

  world.animateBay(player.s, dt, lowMotion.matches);

  // Rotate coins
  for (const c of world.coins) {
    if (!c.collected) c.mesh.rotation.y += dt * 3.2;
  }

  // Update flying physics debris (cones, crates, barrels, barriers)
  for (let i = flyingDebris.length - 1; i >= 0; i--) {
    const d = flyingDebris[i];
    d.age += dt;
    d.vy -= 24 * dt;
    d.mesh.position.x += d.vx * dt;
    d.mesh.position.y += d.vy * dt;
    d.mesh.position.z += d.vz * dt;
    d.mesh.rotation.x += d.vrx * dt;
    d.mesh.rotation.y += d.vry * dt;
    d.mesh.rotation.z += d.vrz * dt;
    if (d.age >= d.life) {
      d.mesh.visible = false;
      flyingDebris.splice(i, 1);
    }
  }

  // Update spark/dust/confetti particles (materials are pooled — never disposed mid-flight!)
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.age += dt;
    if (pt.age >= pt.life) {
      fxGroup.remove(pt.mesh);
      particles.splice(i, 1);
      continue;
    }
    pt.vy -= pt.gravity * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y += pt.vy * dt;
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.rotation.x += dt * 8;
    pt.mesh.rotation.y += dt * 6;
    const scale = 1 - pt.age / pt.life;
    pt.mesh.scale.setScalar(Math.max(0.01, scale));
  }

  // Callout fade
  if (calloutTimer > 0) {
    calloutTimer -= rawDt;
    if (calloutTimer <= 0) $('callout').classList.remove('show');
  }

  // State updates
  if (state === 'menu') {
    // Hero close-up showcase orbit framing our FULL rigged human skater + authentic skateboard cleanly above menu cards!
    const fr = spline.sample(player.s);
    const orbit = Math.sin(timeSec * 0.45) * 0.48;
    tmpV1
      .copy(fr.pos)
      .addScaledVector(fr.tangent, -5.8 * Math.cos(orbit))
      .addScaledVector(fr.right, 4.2 * Math.sin(orbit))
      .addScaledVector(fr.up, 2.55);
    camera.position.copy(tmpV1);
    camera.up.set(0, 1, 0);
    tmpV2.copy(fr.pos).addScaledVector(fr.tangent, 10).addScaledVector(fr.up, 0.48);
    camera.lookAt(tmpV2);
    camera.fov = 52;
    camera.updateProjectionMatrix();
    player.model.setPose({ lean: Math.sin(timeSec * 1.4) * 0.16, time: timeSec, dt });
    for (let i = 0; i < rivals.length; i++) {
      rivals[i].model.setPose({ lean: Math.sin(timeSec * 1.3 + i) * 0.14, time: timeSec + i, dt });
    }
  } else if (state === 'countdown') {
    countdownVal -= dt;
    const step = Math.ceil(countdownVal);
    if (step !== countdownStep && step >= 0) {
      countdownStep = step;
      const cdEl = $('countdown');
      cdEl.classList.remove('hidden');
      cdEl.style.animation = 'none';
      void cdEl.offsetWidth;
      cdEl.style.animation = '';
      if (step > 0) {
        cdEl.textContent = String(step);
        audio.playCountdown(false);
      } else {
        cdEl.textContent = 'ПОЕХАЛИ!';
        audio.playCountdown(true);
      }
    }
    if (countdownVal <= -0.35) {
      $('countdown').classList.add('hidden');
      state = 'racing';
    }
    updateChaseCamera(dt);
  } else if (state === 'racing' || state === 'finished') {
    if (state === 'racing') raceTime += dt;
    updateTrafficPositions(dt);
    updatePlayer(dt, timeSec);
    updateRivals(dt, timeSec);
    updateChaseCamera(dt);

    // Continuous Web Audio wheel roll + wind
    const speedRatio = player.speed / Math.max(1, player.stats.maxSpeed);
    audio.updateRide(speedRatio, player.grounded && player.wipeout <= 0, Math.abs(player.drift) > 0.3, player.nitroActive);

    // HUD updates (kid-friendly icons, live 🛹 progress pin toward 🏁)
    const kmh = Math.round(player.speed * 2.15);
    const place = getPlayerPlace();
    const placeIcon = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : '🛹';
    const pct = Math.min(100, Math.max(0, (player.s / spline.length) * 100));
    $('hud-speed').innerHTML = `${kmh} <small>км/ч</small>`;
    $('hud-pos').innerHTML = rideMode === 'free' ? '🌎 <small>СВОБОДНО</small>' :
      `${placeIcon} ${place}<small>/${rivals.length + 1}</small>`;
    $('hud-coins').textContent = String(player.coins);
    $('hud-progress-fill').style.width = `${pct.toFixed(1)}%`;
    if ($('hud-skater-pin')) $('hud-skater-pin').style.left = `${Math.min(94, pct).toFixed(1)}%`;
    $('hud-nitro-fill').style.width = `${Math.round(player.nitro * 100)}%`;
    $('btn-nitro').classList.toggle('ready', player.nitro >= 0.22);
    $('btn-jump-lbl').textContent = player.grounded ? 'ПРЫГ' : 'ТРЮК!';
    const surface = world.getGroundInfo(player.s, player.x);
    const offRoadHint = surface.inShortcut ? '✂ СРЕЗКА' : surface.inPlaza ? '↗ БОКОВОЙ МАРШРУТ' :
      player.x < -(spline.halfWidth + 5.5)
        ? '➡️ НА ТРАССУ'
        : player.x > spline.halfWidth + 5.5
          ? '⬅️ НА ТРАССУ'
          : '';
    $('hud-combo').textContent = player.grinding
      ? '⚡ ГРАЙНД!'
      : player.nitroActive
        ? '🔥 ТУРБО!'
        : offRoadHint || (player.slipstream > 0.35 ? '💨 БЫСТРЕЕ!' : '');

    drawSpeedLines(lowMotion.matches ? 0 : Math.max(0, (speedRatio - 0.72) * 1.45 + (player.nitroActive ? 0.55 : 0)));
  }

  // Keep sky dome and shadow light synced to player & physical sun direction
  world.scenic?.(player.s, dt, camera.position, lowMotion.matches);
  world.skyDome.position.copy(camera.position);
  if (world.sunDir) {
    world.sun.position.copy(player.worldPos).addScaledVector(world.sunDir, 68);
  } else {
    world.sun.position.copy(player.worldPos).add(new T.Vector3(-24, 48, -18));
  }
  world.sun.target.position.copy(player.worldPos);
  world.sun.target.updateMatrixWorld();

  renderFrame();
}

function updateChaseCamera(dt) {
  const p = player;
  const fr = spline.sample(p.s);
  const speedRatio = Math.min(1.4, p.speed / Math.max(1, p.stats.maxSpeed));

  // Lower road-level composition leaves the skyline readable and shows the rider's posture.
  // Give ramps extra clearance and open the field of view on landing approaches.
  const targetYaw = fr.yaw + wrapAngle(p.worldYaw - fr.yaw) * 0.52;
  if (!Number.isFinite(camSmoothYaw)) camSmoothYaw = targetYaw;
  camSmoothYaw += wrapAngle(targetYaw - camSmoothYaw) * Math.min(1, dt * 8.5);
  const fwdX = Math.sin(camSmoothYaw);
  const fwdZ = -Math.cos(camSmoothYaw);

  const safePy = Number.isFinite(p.y) ? Math.max(0, Math.min(28, p.y)) : 0;
  const narrow=T.MathUtils.clamp((1.22-camera.aspect)/.67,0,1);
  const airEase=T.MathUtils.smoothstep(safePy,0,1.8);
  const close=lowMotion.matches ? 0 : (1-airEase)*(1-narrow*.5);
  const backDist = 6.1 - close*.62 + speedRatio * 0.72 + (p.nitroActive ? 0.55 : 0) + Math.min(2.4, safePy * 0.24);
  const groundY = fr.pos.y + fr.right.y * p.x;
  const targetCamY = groundY + 5.05 - close*.84 + safePy * 0.88 - p.tuck * 0.18;
  if (!Number.isFinite(camSmoothY)) camSmoothY = targetCamY;
  camSmoothY += (targetCamY - camSmoothY) * Math.min(1, dt * 11);

  const shoulder=(.42+T.MathUtils.clamp(p.lean*1.6,-.26,.26))*close*(1-narrow*.7);
  tmpV1.set(
    p.wx - fwdX * backDist + fr.right.x*shoulder,
    camSmoothY,
    p.wz - fwdZ * backDist + fr.right.z*shoulder,
  );

  // Keep camera cleanly inside the playable corridor/plaza so it NEVER clips behind a building wall!
  const camProj = projectToSpline(tmpV1.x, tmpV1.z, Math.max(spline.minS + 2, p.s - backDist));
  const camG = world.getGroundInfo(camProj.s, camProj.x);
  const clampedCamX = Math.max(-(camG.maxLeft - 1.2), Math.min(camG.maxRight - 1.2, camProj.x));
  if (Math.abs(clampedCamX - camProj.x) > 0.05) {
    tmpV1.x = camProj.fr.pos.x + camProj.fr.right.x * clampedCamX;
    tmpV1.z = camProj.fr.pos.z + camProj.fr.right.z * clampedCamX;
  }

  // Never let camera dip below the road behind the skater on steep crests/ramps!
  const roadAtCamY = camProj.fr.pos.y + camProj.fr.right.y * clampedCamX;
  if (tmpV1.y < roadAtCamY + 2.4) tmpV1.y = roadAtCamY + 2.4;

  // Tight follow horizontally so skater stays prominent & dead-center even at 220 km/h!
  camPos.copy(tmpV1);

  // Camera shake on collisions & boost
  if (camShake > 0 && !lowMotion.matches) {
    camShake = Math.max(0, camShake - dt * 2.8);
    tmpV3.set((Math.random() - 0.5) * camShake * 0.6, (Math.random() - 0.5) * camShake * 0.6, 0);
    camera.position.copy(camPos).add(tmpV3);
  } else {
    camera.position.copy(camPos);
  }

  // Subtle dynamic horizon tilt into sweeping carves & road banking
  const roll = lowMotion.matches ? 0 : Math.max(-0.12, Math.min(0.12, -p.lean * 0.065 + fr.bank * 0.4));
  camera.up.set(Math.sin(roll), Math.cos(roll), 0).normalize();

  // Elevated look-ahead angled downward from above so FULL hero skater, skateboard & golden ring sit cleanly ABOVE the bottom slider!
  tmpV2.set(
    p.wx + fwdX * 12.5,
    groundY - 1.15 + close*.33 + safePy * 0.85 - fr.slope * 7.8,
    p.wz + fwdZ * 12.5,
  );
  if (Number.isFinite(tmpV2.x) && Number.isFinite(tmpV2.y) && Number.isFinite(tmpV2.z)) {
    camLook.lerp(tmpV2, Math.min(1, dt * 16));
  }
  camera.lookAt(camLook);

  // Clean punchy FOV (never stretches so wide that the hero skater looks tiny!)
  const targetFov = lowMotion.matches ? 58 : 58 - close*2.7 + speedRatio * 5.5 + (p.nitroActive ? 5.5 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
  camera.updateProjectionMatrix();
}

// --- ASYNC BOOT (Preload CC0 3D GLBs then reveal live 3D menu!) ---
if (location.search.includes('nohud=1')) document.body.classList.add('nohud');
resize();
syncMuteButtons();

preloadAllAssets((frac) => {
  const fill = $('loader-fill');
  if (fill) fill.style.width = `${Math.max(10, Math.round(frac * 100))}%`;
}).then(() => {
  openMenu();
  const veil = $('loader-overlay');
  if (veil) {
    veil.classList.add('done');
    setTimeout(() => veil.remove(), 320);
  }
  requestAnimationFrame(tick);
});
