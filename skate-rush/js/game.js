import * as T from '../vendor/three/three.module.min.js?v=38bfc491';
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
} from './data.js?v=38bfc491';
import { SoundEngine } from './audio.js?v=38bfc491';
import { TrackSpline } from './track.js?v=38bfc491';
import { buildWorld } from './world.js?v=38bfc491';
import { createSkaterModel } from './skater.js?v=38bfc491';

const $ = (id) => document.getElementById(id);

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

const profile = loadProfile();
const audio = new SoundEngine(profile.muted);

// --- THREE.JS RENDERER & SCENE ---
const canvas = $('scene');
const speedCanvas = $('speedlines');
const speedCtx = speedCanvas.getContext('2d');

const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(62, 1, 0.25, 650);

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
const tmpMat = new T.Matrix4();
const tmpQuat = new T.Quaternion();
const camPos = new T.Vector3();
const camLook = new T.Vector3();

// Input state (Keyboard + iPad Touch Drag + Touch Buttons)
const keys = {};
const touch = {
  dragging: false,
  pointerId: null,
  lastX: 0,
  steerInput: 0,
  drift: false,
  nitro: false,
  jump: false,
  jumpJustPressed: false,
};

const TRICK_NAMES = ['КИКФЛИП 360°!', 'ТУРБО-СПИН!', 'СУПЕР-ГРЭБ!', 'МЕГА-ФЛИП!'];

function showCallout(text, kind = '') {
  const el = $('callout');
  el.textContent = text;
  el.className = 'show' + (kind ? ' ' + kind : '');
  calloutTimer = 1.15;
}

// --- PARTICLES & FLYING PHYSICS DEBRIS ---
const sparkGeo = new T.BoxGeometry(0.18, 0.18, 0.18);
const dustGeo = new T.SphereGeometry(0.22, 6, 6);

function spawnBurst(pos, color, count = 12, speed = 8, isSpark = true) {
  if (!fxGroup) return;
  const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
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
      vy: 2.2 + Math.random() * (speed * 0.7),
      vz: Math.sin(ang) * spd,
      life: 0.38 + Math.random() * 0.35,
      age: 0,
      gravity: isSpark ? 18 : 6,
      sharedMat: i > 0,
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
  while (scene.children.length > 0) scene.remove(scene.children[0]);
  particles = [];
  flyingDebris = [];
  rivals = [];
  player = null;
  world = null;
}

function setupTrackScene(trackId) {
  clearScene();
  const trackCfg = TRACKS.find((t) => t.id === trackId) || TRACKS[0];
  spline = new TrackSpline(trackCfg);
  world = buildWorld(scene, spline);
  fxGroup = new T.Group();
  scene.add(fxGroup);

  const boardSpec = BOARDS.find((b) => b.id === profile.selectedBoard) || BOARDS[0];
  const outfitSpec = OUTFITS.find((o) => o.id === profile.selectedOutfit) || OUTFITS[0];
  const stats = computePlayerStats(profile);

  const model = createSkaterModel(boardSpec, outfitSpec);
  scene.add(model.root);

  player = {
    model,
    boardSpec,
    stats,
    s: 4,
    x: 0,
    vx: 0,
    y: 0,
    vy: 0,
    speed: 0,
    lean: 0,
    tuck: 0,
    drift: 0,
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
    nearMisses: 0,
    smashes: 0,
    tricksLanded: 0,
    coinCombo: 0,
    coinComboTimer: 0,
    slipstream: 0,
    finished: false,
    finishTime: 0,
    worldPos: new T.Vector3(),
  };

  // Spawn 5 competitive AI rivals on the starting grid!
  const gridSlots = [
    [-3.6, 10],
    [3.6, 10],
    [-2.4, 16],
    [2.4, 16],
    [0, 21],
  ];
  const startIdx = Math.floor(Math.random() * RIVAL_ROSTER.length);
  rivals = gridSlots.map(([gx, gs], idx) => {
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
      hoodie: rSpec.hoodie,
      pants: '#1e293b',
      helmet: rSpec.helmet,
      visor: '#0f172a',
      accent: '#ffffff',
    };
    const m = createSkaterModel(rBoard, rOutfit);
    scene.add(m.root);
    const skill = 0.88 + idx * 0.048;
    return {
      name: rSpec.name,
      model: m,
      s: gs,
      x: gx,
      vx: 0,
      y: 0,
      vy: 0,
      speed: 0,
      targetX: gx,
      laneTimer: 1 + Math.random() * 2,
      lean: 0,
      baseTop: (48 + trackCfg.difficulty * 7.5) * skill,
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
  tmpV1.copy(fr.pos).addScaledVector(fr.right, actor.x).addScaledVector(fr.up, actor.y);
  actor.worldPos.copy(tmpV1);
  actor.model.root.position.copy(tmpV1);
  tmpMat.copy(spline.frameMatrix(actor.s));
  actor.model.root.quaternion.setFromRotationMatrix(tmpMat);

  if (actor.wipeout > 0) {
    // Tumbling wipeout animation: rider spins, board flips off slightly!
    actor.model.rider.rotation.x = actor.wipeout * 9.5;
    actor.model.rider.rotation.z = actor.wipeout * 5.2;
    actor.model.rider.position.y = 0.4 + Math.abs(Math.sin(actor.wipeout * 6)) * 0.6;
    actor.model.boardGroup.position.set(Math.sin(actor.wipeout * 5) * 0.9, 0.35 + Math.abs(Math.cos(actor.wipeout * 7)) * 0.5, -0.7);
    actor.model.boardGroup.rotation.set(actor.wipeout * 11, actor.wipeout * 8, 0);
    actor.model.nitroFlames.visible = false;
  } else {
    actor.model.rider.rotation.x = 0;
    actor.model.boardGroup.position.set(0, 0, 0);
    actor.model.setPose({
      lean: actor.lean || 0,
      tuck: actor.tuck || 0,
      drift: actor.drift || 0,
      nitro: !!actor.nitroActive,
      airSpin: actor.airSpin || 0,
      kickflip: actor.kickflip || 0,
      speed: actor.speed || 0,
      height: actor.y || 0,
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

// --- RACE FLOW ---
function startRace() {
  audio.unlock();
  hideDialogs();
  setupTrackScene(profile.selectedTrack);
  state = 'countdown';
  raceTime = 0;
  countdownVal = 2.6;
  countdownStep = 4;
  hitStop = 0;
  camShake = 0;

  $('menu-screen').classList.add('hidden');
  $('race-hud').classList.remove('hidden');
  $('race-bottom').classList.remove('hidden');
  $('hud-track-name').textContent = spline.config.name;
  $('hud-coins').textContent = '0';
  $('hud-time').textContent = '00:00.0';
  $('hud-combo').textContent = '';

  // Initialize camera smoothly behind player
  const fr = spline.sample(player.s);
  camPos.copy(fr.pos).addScaledVector(fr.tangent, -8.5).addScaledVector(fr.up, 4.2);
  camLook.copy(fr.pos).addScaledVector(fr.tangent, 14).addScaledVector(fr.up, 1.5);
}

function triggerWipeout(actor, isPlayer = false) {
  if (actor.wipeout > 0 || actor.invuln > 0) return;
  actor.wipeout = 1.05;
  actor.speed = Math.max(10, actor.speed * 0.25);
  actor.y = Math.max(actor.y, 0.3);
  actor.vy = 5.5;
  spawnBurst(actor.worldPos, '#ff5c7c', 18, 12, true);
  spawnBurst(actor.worldPos, '#ffffff', 8, 7, false);
  if (isPlayer) {
    hitStop = 0.11;
    camShake = 0.95;
    player.nitroActive = false;
    player.trickCount = 0;
    audio.playCrash();
    showCallout('💥 ВАЙПАУТ!', 'danger');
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

  // Handle active wipeout recovery
  if (p.wipeout > 0) {
    p.wipeout -= dt;
    p.s += p.speed * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    p.vy -= 26 * dt;
    if (p.wipeout <= 0) {
      p.wipeout = 0;
      p.invuln = 1.6;
      p.y = 0;
      p.vy = 0;
      p.speed = Math.max(24, st.maxSpeed * 0.55);
      p.x = Math.max(-spline.halfWidth + 2, Math.min(spline.halfWidth - 2, p.x));
    }
    syncActorTransform(p, dt, timeSec);
    return;
  }

  // Gather steer input from keyboard + iPad touch drag
  let steer = 0;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (touch.dragging) {
    steer += Math.max(-1.35, Math.min(1.35, touch.steerInput));
    touch.steerInput *= Math.pow(0.75, dt * 60);
  }
  steer = Math.max(-1.25, Math.min(1.25, steer));

  const wantDrift = !!(keys.ArrowDown || keys.KeyS || touch.drift);
  const wantNitro = !!(keys.ArrowUp || keys.KeyW || keys.ShiftLeft || keys.ShiftRight || touch.nitro);
  const wantJump = !!(keys.Space || touch.jump);

  // Nitro activation & aero tuck
  if (wantNitro && p.nitro > 0.08 && !p.finished) {
    if (!p.nitroActive) audio.playBoost();
    p.nitroActive = true;
    p.nitro = Math.max(0, p.nitro - st.nitroDrain * dt);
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

  // Lateral steering + centrifugal force in sweeping turns
  const centrifugal = fr.curvature * p.speed * p.speed * 0.032;
  const isDrifting = p.grounded && wantDrift && Math.abs(steer) > 0.18 && p.speed > 20;
  const lateralForce = steer * st.steerPower * (isDrifting ? 1.25 : 1.0) * (p.grounded ? 1 : 0.45);
  p.vx += (lateralForce - centrifugal - p.vx * (p.grounded ? 4.4 : 1.8)) * dt;
  p.x += p.vx * dt;

  // Guardrail bounce & spark scrape
  const maxX = spline.halfWidth - 1.05;
  if (Math.abs(p.x) > maxX) {
    p.x = Math.sign(p.x) * maxX;
    p.vx = -Math.sign(p.x) * Math.max(3, Math.abs(p.vx) * 0.35);
    p.speed *= 0.94;
    if (Math.random() < 0.6) {
      spawnBurst(p.worldPos, '#ffd43b', 4, 6, true);
      audio.playBump();
    }
  }

  // Smooth lean & drift visuals + wheel sparks!
  p.lean += (steer - p.lean) * Math.min(1, dt * 11);
  const targetDrift = isDrifting ? Math.sign(steer) : 0;
  p.drift += (targetDrift - p.drift) * Math.min(1, dt * 10);
  if (isDrifting) {
    p.nitro = Math.min(1, p.nitro + st.driftCharge * dt);
    if (Math.random() < 0.55) {
      spawnBurst(p.worldPos, p.boardSpec.trailColor, 1, 5, true);
    }
  }

  // Advance distance down the mountain
  const prevS = p.s;
  p.s += p.speed * dt;

  // --- LAUNCH RAMPS & JUMP / AIR TRICKS ---
  let floorH = 0;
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

  // Manual Ollie Jump on ground
  if (p.grounded && (wantJump || touch.jumpJustPressed) && !p.finished) {
    p.vy = st.jumpPower * 0.72;
    p.grounded = false;
    touch.jumpJustPressed = false;
    audio.playJump();
    spawnBurst(p.worldPos, '#ffffff', 5, 4, false);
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
        p.vx = pushDir * 14;
        p.x = car.x + pushDir * (car.halfW + 0.75);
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
      p.vx -= pushDir * 7;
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

  // Finish Line check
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
    r.lean += (Math.max(-1, Math.min(1, r.vx * 0.12)) - r.lean) * Math.min(1, dt * 8);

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

  const placePrizes = [1.0, 0.7, 0.45, 0.3, 0.2, 0.15];
  const cupAwards = [100, 65, 40, 20, 10, 5];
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
  $('menu-league-tag').textContent = `${league.icon} ${league.name} · ${profile.cups} 🏆`;

  const strip = $('track-strip');
  strip.replaceChildren(
    ...TRACKS.map((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-card' + (t.id === profile.selectedTrack ? ' selected' : '');
      const medalIdx = profile.medals[t.id];
      const medal = medalIdx === 1 ? '🥇' : medalIdx === 2 ? '🥈' : medalIdx === 3 ? '🥉' : '🏁';
      const best = profile.bestTimes[t.id] ? fmtTime(profile.bestTimes[t.id]) : '—';
      btn.innerHTML = `
        <span class="track-badge" style="color:${t.theme.accent}">${t.badge}</span>
        <strong>${t.name}</strong>
        <div class="track-meta"><span>${medal} ${best}</span><span>🪙 ${t.rewardBase}</span></div>
      `;
      btn.onclick = () => {
        audio.unlock();
        audio.playClick();
        profile.selectedTrack = t.id;
        saveProfile(profile);
        setupTrackScene(t.id);
        updateMenuUI();
      };
      return btn;
    }),
  );

  const cur = TRACKS.find((t) => t.id === profile.selectedTrack) || TRACKS[0];
  $('selected-track-title').textContent = cur.name;
  $('selected-track-desc').textContent = cur.subtitle;
}

function openMenu() {
  hideDialogs();
  state = 'menu';
  audio.silenceContinuous();
  $('race-hud').classList.add('hidden');
  $('race-bottom').classList.add('hidden');
  $('countdown').classList.add('hidden');
  $('menu-screen').classList.remove('hidden');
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
$('btn-garage').onclick = () => {
  audio.unlock();
  audio.playClick();
  renderGarage();
  $('garage-dialog').showModal();
};
$('btn-close-garage').onclick = () => $('garage-dialog').close();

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

function pauseRace() {
  if (state !== 'racing') return;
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

// Tactile thumb buttons (Drift, Jump/Trick, Nitro)
function bindHoldBtn(id, prop, onDown = null) {
  const el = $(id);
  const start = (e) => {
    e.preventDefault();
    audio.unlock();
    touch[prop] = true;
    el.classList.add('pressed');
    onDown?.();
  };
  const stop = (e) => {
    e.preventDefault();
    touch[prop] = false;
    el.classList.remove('pressed');
  };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('pointerleave', stop);
}

bindHoldBtn('btn-drift', 'drift');
bindHoldBtn('btn-nitro', 'nitro');
bindHoldBtn('btn-jump', 'jump', () => {
  touch.jumpJustPressed = true;
});

// Resize handler
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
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
    renderer.render(scene, camera);
    return;
  }
  const dt = state === 'paused' ? 0 : rawDt;

  // Scroll boost chevrons & coastal ocean waves
  if (world.boostTex) world.boostTex.offset.y -= dt * 2.4;
  if (world.oceanTex) {
    world.oceanTex.offset.y -= dt * 0.25;
    world.oceanTex.offset.x += dt * 0.08;
  }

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

  // Update spark/dust/confetti particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.age += dt;
    if (pt.age >= pt.life) {
      fxGroup.remove(pt.mesh);
      if (!pt.sharedMat) pt.mesh.material.dispose();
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
    // Showcase orbit camera overlooking player & sweeping downhill mountain highway
    const fr = spline.sample(player.s);
    const orbit = Math.sin(timeSec * 0.45) * 0.42;
    tmpV1
      .copy(fr.pos)
      .addScaledVector(fr.tangent, -5.8 * Math.cos(orbit))
      .addScaledVector(fr.right, 5.2 * Math.sin(orbit))
      .addScaledVector(fr.up, 2.75);
    camera.position.copy(tmpV1);
    tmpV2.copy(fr.pos).addScaledVector(fr.tangent, 12).addScaledVector(fr.up, 1.0);
    camera.lookAt(tmpV2);
    camera.fov = 56;
    camera.updateProjectionMatrix();
    player.model.setPose({ lean: Math.sin(timeSec * 1.4) * 0.14, time: timeSec, dt });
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

    // HUD updates
    const kmh = Math.round(player.speed * 2.15);
    $('hud-speed').innerHTML = `${kmh} <small>км/ч</small>`;
    $('hud-pos').innerHTML = `${getPlayerPlace()}<small>/${rivals.length + 1}</small>`;
    $('hud-coins').textContent = String(player.coins);
    $('hud-time').textContent = fmtTime(raceTime);
    $('hud-progress-fill').style.width = `${Math.min(100, (player.s / spline.length) * 100).toFixed(1)}%`;
    $('hud-nitro-fill').style.width = `${Math.round(player.nitro * 100)}%`;
    $('btn-nitro').classList.toggle('ready', player.nitro >= 0.25);
    $('btn-jump-lbl').textContent = player.grounded ? 'ПРЫЖОК' : 'ТРЮК!';
    $('hud-combo').textContent = player.slipstream > 0.35 ? '💨 СЛИПСТРИМ!' : player.nitroActive ? '🔥 ТУРБО!' : '';

    drawSpeedLines(Math.max(0, (speedRatio - 0.72) * 1.45 + (player.nitroActive ? 0.55 : 0)));
  }

  // Keep sky dome and shadow light centered on player
  world.skyDome.position.copy(camera.position);
  world.sun.position.copy(player.worldPos).add(new T.Vector3(-24, 48, -18));
  world.sun.target.position.copy(player.worldPos);
  world.sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

function updateChaseCamera(dt) {
  const p = player;
  const fr = spline.sample(p.s);
  const speedRatio = Math.min(1.5, p.speed / Math.max(1, p.stats.maxSpeed));

  const backDist = 5.4 + speedRatio * 1.45 + (p.nitroActive ? 1.0 : 0);
  const upDist = 2.85 + p.y * 0.42 - p.tuck * 0.22;

  tmpV1
    .copy(fr.pos)
    .addScaledVector(fr.right, p.x * 0.84)
    .addScaledVector(fr.tangent, -backDist)
    .addScaledVector(fr.up, upDist);

  camPos.lerp(tmpV1, Math.min(1, dt * 10));

  // Camera shake on collisions & boost
  if (camShake > 0) {
    camShake = Math.max(0, camShake - dt * 2.8);
    tmpV3.set((Math.random() - 0.5) * camShake * 0.7, (Math.random() - 0.5) * camShake * 0.7, 0);
    camera.position.copy(camPos).add(tmpV3);
  } else {
    camera.position.copy(camPos);
  }

  tmpV2
    .copy(fr.pos)
    .addScaledVector(fr.right, p.x * 0.55)
    .addScaledVector(fr.tangent, 18)
    .addScaledVector(fr.up, 1.4 + p.y * 0.35);
  camLook.lerp(tmpV2, Math.min(1, dt * 12));
  camera.lookAt(camLook);

  // Dynamic FOV surge on high speed & Nitro!
  const targetFov = 60 + speedRatio * 10 + (p.nitroActive ? 9 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
  camera.updateProjectionMatrix();
}

// --- BOOT ---
if (location.search.includes('nohud=1')) document.body.classList.add('nohud');
resize();
syncMuteButtons();
openMenu();
requestAnimationFrame(tick);
