// «Шарокат»: шар катится по радужным горкам в небе. Здесь игровой цикл, физика шара, камера, меню.
import * as T from "../vendor/three/three.module.min.js?v=3ef88df3";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=3ef88df3";
import { Track, trackMesh, railLights, tubeMeshes, HALF } from "./track.js?v=sky-ribbon-1";
import { R, sky, scenery, supports, gates, boostPads, obstacles, trampolines, gemField, skins, skinMaterial, ballMesh, effects } from "./world.js?v=amber-dashes-1";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=3ef88df3";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=3ef88df3";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=3ef88df3";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=3ef88df3";
import { ShaderPass } from "../vendor/three/postprocessing/ShaderPass.js?v=3ef88df3";
import { themeFor } from "./themes.js?v=sky-ribbon-1";

// 20 уровней: каждая из 10 тем встречается дважды
const LEVELS = 20;
const el = (id) => document.getElementById(id);
const clamp = T.MathUtils.clamp;
const KEY = "sharokat-v1";
const STAR_REWARDS = [0, 25, 75, 180];
// gems — кошелёк кристаллов, owned — купленные шары
let save = { open: 1, stars: [], gems: 0, skin: "rainbow", sound: true, music: true };
try {
  Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {}
if (!Array.isArray(save.owned)) {
  // Раньше шары открывались сами по сумме кристаллов: открытые тогда остаются подарком
  const old = { rainbow: 0, melon: 60, beach: 150, planet: 280, disco: 450, candy: 650, lava: 900, stars: 1200 };
  save.owned = Object.keys(old).filter((id) => old[id] <= save.gems);
}
if (!save.owned.includes("rainbow")) save.owned.push("rainbow");
if (!save.owned.includes(save.skin)) save.skin = "rainbow";
function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
}

// ---------- Сцена ----------
const canvas = el("game");
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  el("nogl").hidden = false;
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.toneMapping = T.NeutralToneMapping;
// Чуть меньше света: раньше яркие цвета упирались в белый и выцветали
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
scene.fog = new T.Fog(0xd8eeff, 170, 680);
const pmrem = new T.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
room.dispose();
pmrem.dispose();
scene.environmentIntensity = 0.55;
const camera = new T.PerspectiveCamera(64, 1, 0.1, 900);
const hemi = new T.HemisphereLight(0xffffff, 0xffd6e6, 1.25);
scene.add(hemi);
// Солнце едет вместе с шаром, чтобы у шара всегда была тень на дорожке
const sun = new T.DirectionalLight(0xfff4dc, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 80 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const vistaSun = new T.Vector3(18, 22, -9);
const normalSun = new T.Vector3(-14, 30, 10);
const heaven = sky(scene);
const fx = effects(scene);
const ball = ballMesh(scene, save.skin);
const landingShadow = new T.Mesh(
  new T.CircleGeometry(R * 0.8, 24),
  new T.MeshBasicMaterial({ color: "#151835", transparent: true, opacity: 0.28, depthWrite: false }),
);
const shadowNormal = new T.Vector3(0, 0, 1);
const shadowMask = document.createElement("canvas");
shadowMask.width = shadowMask.height = 64;
const ctx = shadowMask.getContext("2d");
const shade = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
shade.addColorStop(0, "#272152ca");
shade.addColorStop(0.40, "#272152a4");
shade.addColorStop(0.73, "#2721523b");
shade.addColorStop(1, "#27215200");
ctx.fillStyle = shade;
ctx.fillRect(0, 0, 64, 64);
const contactMap = new T.CanvasTexture(shadowMask);
contactMap.colorSpace = T.SRGBColorSpace;
const contact = new T.Mesh(new T.PlaneGeometry(1.8, 1.56),
  new T.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, opacity: 0.74, toneMapped: false }));
contact.visible = false;
scene.add(contact);
const streakAt = new T.Vector3(), traceAt = new T.Vector3();
let streakTimer = 0;
const down = new T.Vector3(0, -1, 0);
const shadowRay = new T.Raycaster(undefined, down, 0, 20);
landingShadow.visible = false;
scene.add(landingShadow);

// ---------- Уровень ----------
let lvl = null,
  world = null;
function disposeWorld(target = world) {
  const g = target?.group || target;
  if (!g) return;
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (!o.material.userData?.keep) {
        if (Array.isArray(o.material)) o.material.forEach((m) => { m.map?.dispose(); m.dispose(); });
        else { o.material.map?.dispose(); o.material.dispose(); }
      }
    }
  });
  scene.remove(g);
  if (target === world || !target) world = null;
}
function loadLevel(n) {
  disposeWorld();
  world = new T.Group();
  scene.add(world);
  const track = new Track(n);
  const theme = themeFor(n);
  // Тема уровня: небо, туман, свет, дорожка, острова
  heaven.setTheme(theme);
  scene.fog.color.set(theme.fog);
  scene.fog.near = theme.vista ? 92 : 170;
  scene.fog.far = theme.vista ? 390 : 680;
  renderer.toneMappingExposure = theme.vista ? 0.91 : 0.92;
  vivid.uniforms.vibrance.value = theme.vista ? 0.12 : 0.65;
  vivid.uniforms.contrast.value = theme.vista ? 0.06 : 0.10;
  bloom.strength = theme.vista ? 0.31 : 0.5;
  bloom.threshold = theme.vista ? 1.75 : 1.6;
  hemi.groundColor.set(theme.vista ? "#a4b8ff" : "#ffd6e6");
  hemi.intensity = theme.light[0];
  sun.intensity = theme.light[1];
  sun.color.set(theme.light[2]);
  const road = trackMesh(track, theme);
  world.add(road, railLights(track, theme), tubeMeshes(track));
  const view = scenery(world, track, theme);
  const base = supports(world, track, theme);
  lvl = {
    n,
    theme,
    track,
    road,
    view,
    gates: gates(world, track),
    chevrons: boostPads(world, track),
    water: base.water,
    pads: trampolines(world, track),
    obstacles: obstacles(world, track),
    gems: gemField(world, track),
    total: track.gems.length,
  };
  resetBall(0);
  el("level-name").textContent = "Уровень " + (n + 1) + " · " + theme.name;
}
// ---------- Шар ----------
const b = {
  s: 0,
  u: 0,
  uTarget: 0,
  v: 0,
  h: 0,
  vh: 0,
  knock: 0,
  boost: 0,
  checkpoint: 0,
  gems: 0,
  state: "menu",
  fallT: 0,
  grace: 0,
  combo: 0,
  comboT: 0,
  hopCD: 0,
  air: false,
  get p() {
    return ball.position;
  },
};
const F = {},
  F2 = {},
  pos = new T.Vector3(),
  vel = new T.Vector3();
let hitCooldown = new Map();
// Крейсерская скорость: 15 м/с на первом уровне, до 21 на последних
function cruise() {
  return Math.min(15 + lvl.n * 0.5, 21);
}
function resetBall(s) {
  Object.assign(b, {
    s,
    u: 0,
    uTarget: 0,
    v: s ? cruise() * 0.7 : 0,
    h: 0,
    vh: 0,
    knock: 0,
    boost: 0,
    fallT: 0,
    grace: 0.8,
    flying: false,
    air: false,
    combo: 0,
    comboT: 0,
    hopCD: 0,
  });
  hitCooldown.clear();
  if (!s) {
    b.checkpoint = 0;
    b.gems = 0;
  }
  el("combo").hidden = true;
  fx?.clear();
  streakTimer = 0;
  ball.rotation.set(0.65, -0.75, -0.27);
  el("speed")?.classList.remove("on");
  ballPosition();
  snapCamera = true;
}
function ballPosition() {
  lvl.track.at(b.s, F);
  pos.copy(F.p).addScaledVector(F.r, b.u).addScaledVector(F.u, R + b.h);
  ball.position.copy(pos);
}
// through — шар провалился в дыру и падает прямо вниз, иначе скатился с края вбок
function startFall(through = false) {
  b.state = "fall";
  b.fallT = 0;
  b.fellAt = b.s;
  vel.copy(F.f).multiplyScalar(b.v * (through ? 0.6 : 1));
  if (through) vel.addScaledVector(F.u, -2);
  else vel.addScaledVector(F.r, Math.sign(b.u) * 5).addScaledVector(F.u, 2);
  Sound.fall();
}
// Шар возвращается в начало того куска трассы, где упал (но не раньше чекпойнта)
function respawn() {
  const tr = lvl.track;
  const from = Math.max(tr.checkpoints.filter((c) => c <= b.checkpoint).pop(), tr.starts.filter((s) => s <= b.fellAt - 1).pop() ?? 0);
  // Кристаллы этого куска возвращаются: они показывают безопасный путь
  const keep = b.gems;
  let back = 0;
  for (const g of tr.gems)
    if (g.taken && g.s >= from && g.s <= b.fellAt + 2) {
      g.taken = false;
      back++;
    }
  resetBall(from + 3);
  b.gems = keep - back;
  b.combo = 0;
  b.comboT = 0;
  b.hopCD = 0;
  el("combo").hidden = true;
  fx.clear();
  el("gems").textContent = b.gems;
  b.state = "play";
  Sound.poof();
  fx.burst(ball.position, 22, 6, 0.8, 1);
}
function collect(g) {
  g.taken = true;
  if (g.mesh && world) world.remove(g.mesh);
  b.combo++;
  b.comboT = 3.2; // 3.2 секунды на следующий кристалл
  const hot = b.combo >= 8;
  const comboEl = el("combo");
  if (comboEl) {
    comboEl.hidden = !hot;
    if (hot) {
      comboEl.classList.remove("pop");
      void comboEl.offsetWidth;
      comboEl.classList.add("pop");
      setTimeout(() => comboEl.classList.remove("pop"), 200);
    }
  }

  const gain = hot ? 2 : 1;
  b.gems += gain;
  Sound.gem(b.combo);
  fx.burst(ball.position, hot ? 18 : 10, hot ? 7 : 4, 0.6);
  el("gems").textContent = b.gems;
}
function hop() {
  if (b.state !== "play" || b.hopCD > 0) return;
  // Прыжок запрещён в свободном полёте и внутри трубы
  if (F.air || F.tube || b.flying) return;
  b.vh = 7.8;
  b.h = Math.max(b.h, 0.02);
  b.air = true;
  b.hopCD = 2.2; // 2.2 секунды кулдаун
  Sound.jump?.();
  fx.burst(ball.position, 8, 3, 0.4, 1);
}
function step(dt) {
  if (b.hopCD > 0) b.hopCD -= dt;
  if (b.comboT > 0) {
    b.comboT -= dt;
    if (b.comboT <= 0) {
      b.combo = 0;
      el("combo").hidden = true;
    }
  }
  const tr = lvl.track;
  const before = b.s;
  const left = keys.has("arrowleft") || keys.has("a") || keys.has("ф");
  const right = keys.has("arrowright") || keys.has("d") || keys.has("в");
  b.uTarget += (Number(right) - Number(left)) * 10 * dt;
  tr.at(b.s, F);
  // Скорость: держится у крейсерской, на спусках разгон, на подъёмах и в петлях замедление
  const goal = b.boost > 0 ? 28 : cruise();
  b.v += ((goal - b.v) * (b.boost > 0 ? 3 : 1.1) - 15 * F.f.y * 0.75) * dt;
  b.v = clamp(b.v, 8, 32);
  b.boost -= dt;
  b.grace -= dt;
  b.s += b.v * dt;
  // Руль: шар тянется к месту под пальцем, удар от препятствия сбивает его в сторону
  b.u += (b.uTarget - b.u) * Math.min(1, dt * 12) + b.knock * dt;
  b.uTarget += b.knock * dt * 0.8;
  b.knock *= Math.exp(-dt * 4);
  tr.at(b.s, F);
  const lim = F.half - R * 0.85;
  if (F.air || F.rails || F.tube) {
    // Бортики (и невидимые в полёте) держат шар на дорожке
    if (Math.abs(b.u) > lim) {
      b.u = Math.sign(b.u) * lim;
      b.knock *= -0.35;
    }
    b.uTarget = clamp(b.uTarget, -lim - 0.4, lim + 0.4);
  } else if (Math.abs(b.u) > F.half + 0.15) return startFall();
  // Дыра под шаром: если он катится по дорожке (не в прыжке), проваливается
  if (F.gaps && !F.air && b.h < 0.05 && F.gaps.some(([g0, g1]) => b.u > g0 + R * 0.5 && b.u < g1 - R * 0.5)) return startFall(true);
  else b.uTarget = clamp(b.uTarget, -F.half - 1.2, F.half + 1.2);
  // Подскок после удара / прыжка
  if (b.h > 0 || b.vh > 0) {
    b.vh -= 26 * dt;
    b.h += b.vh * dt;
    if (b.h <= 0) {
      if (b.vh < -4) Sound.land();
      b.h = 0;
      b.vh = 0;
      b.air = false;
    }
  }
  // Влетел в прыжок / приземлился
  if (F.air && !b.flying) {
    b.flying = true;
    Sound.whee();
  } else if (!F.air && b.flying) {
    b.flying = false;
    Sound.land();
    fx.burst(ball.position, 10, 4, 0.5, 0.5);
    shake = 0.25;
  }
  ballPosition();
  // Качение: поворот вокруг оси «вправо» на пройденный путь
  ball.rotateOnWorldAxis(F.r, -(b.v * dt) / R);
  ball.rotateOnWorldAxis(F.f, ((b.uTarget - b.u) * dt * 3) / R);
  // Кристаллы рядом: радиус притяжения увеличивается в комбо-режиме
  const pickupRadius = b.combo >= 8 ? 2.8 : 1.3;
  const pickupRadiusSq = pickupRadius * pickupRadius;
  for (const g of tr.gems)
    if (!g.taken && Math.abs(g.s - b.s) < 4 && g.pos.distanceToSquared(pos) < pickupRadiusSq) collect(g);
  // Батуты: подбрасывают шар, в воздухе дуга кристаллов
  for (const pad of tr.pads)
    if (before < pad.s && b.s >= pad.s && b.h <= 0.45 && b.vh <= 0) {
      b.vh = pad.power;
      b.h = Math.max(b.h, 0.01);
      // Скорость не ниже крейсерской, чтобы перелететь провал
      b.v = Math.max(b.v, cruise());
      pad.bounceAt = clock;
      Sound.boing();
      Sound.whee();
      fx.burst(pos, 14, 5, 0.6, 2);
      shake = 0.15;
    }
  // Ускорители
  for (const p of tr.boosts)
    if (before < p.s + 2 && b.s >= p.s + 2) {
      b.boost = 1.7;
      lvl.chevrons.hit(p);
      Sound.boost();
      fovKick = 1;
    }
  // Чекпойнты
  for (const c of tr.checkpoints)
    if (c > 0 && before < c && b.s >= c) {
      b.checkpoint = c;
      Sound.checkpoint();
      fx.burst(pos.clone().addScaledVector(F.u, 2.5), 26, 7, 0.9, 2);
      flash("Чекпойнт!");
    }
  // Препятствия
  const t = clock;
  for (const o of lvl.obstacles) {
    const a = b.s - o.s;
    if (Math.abs(a) > 4 || b.grace > 0 || (hitCooldown.get(o) || 0) > t) continue;
    const hit = o.hit(a, b.u, R + b.h, t);
    if (!hit) continue;
    hitCooldown.set(o, t + 0.45);
    b.knock = hit.push;
    b.v *= hit.slow;
    b.vh = Math.max(b.vh, hit.hop);
    b.combo = 0;
    b.comboT = 0;
    el("combo").hidden = true;
    shake = hit.boing ? 0.2 : 0.45;
    if (hit.boing) Sound.boing();
    else Sound.bump();
    fx.burst(pos, 10, 5, 0.5, 1);
  }
  // Финиш
  if (b.s >= tr.finishAt) finishLevel();
}

// ---------- Камера ----------
// «Уменьшить движение» в настройках: без тряски, рывков обзора и полос скорости
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let snapCamera = true,
  shake = 0,
  fovKick = 0,
  clock = 0;
const camPos = new T.Vector3(),
  camUp = new T.Vector3(0, 1, 0),
  look = new T.Vector3();
function aim(dt) {
  const tall = camera.aspect < 1;
  const back = tall ? 6.9 : 5.7,
    high = tall ? 3.3 : 2.55;
  const tr = lvl.track;
  if (b.state === "menu") {
    // В меню камера медленно облетает шар на старте
    const a = clock * 0.25;
    tr.at(6, F);
    const p = F.p.clone().addScaledVector(F.u, R);
    camera.position.copy(p).add(new T.Vector3(Math.sin(a) * 9, 4 + Math.sin(a * 0.7), Math.cos(a) * 9));
    camera.up.set(0, 1, 0);
    camera.lookAt(p);
    return;
  }
  if (b.state === "fall") {
    camera.lookAt(ball.position);
    return;
  }
  tr.at(Math.max(0, b.s - back), F2);
  const shoulder = tall || calm.matches ? 0 : -0.66;
  const want = F2.p.clone().addScaledVector(F2.u, high).addScaledVector(F2.r, b.u * 0.65 + shoulder);
  // at() clamps negative distances; extrapolate the first camera segment
  // so the ball is visible before the player makes their first move.
  if (b.s < back) want.addScaledVector(F2.f, b.s - back);
  tr.at(b.s + 8.5, F);
  // The lens follows the coming track, but the up vector stays tied to
  // the ridden segment, so the horizon doesn't jump as a loop approaches.
  const forward = F.p.clone().addScaledVector(F.u, R + 0.55);
  const lookWant = ball.position.clone().lerp(forward, tall ? 0.45 : 0.53);
  const k = snapCamera ? 1 : 1 - Math.exp(-dt * 10);
  camPos.lerp(want, k);
  look.lerp(lookWant, snapCamera ? 1 : 1 - Math.exp(-dt * 12));
  camUp.lerp(F2.u, snapCamera ? 1 : 1 - Math.exp(-dt * 8)).normalize();
  snapCamera = false;
  camera.position.copy(camPos);
  if (calm.matches) shake = 0;
  if (shake > 0) {
    camera.position.add(new T.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    shake = Math.max(0, shake - dt * 1.6);
  }
  camera.up.copy(camUp);
  camera.lookAt(look);
  // Чем быстрее шар, тем шире обзор: так скорость чувствуется сильнее
  const base = (tall ? 68 : 59) + clamp((b.v - 15) / 13, 0, 1) * 5;
  fovKick = Math.max(0, fovKick - dt * 0.6);
  const fov = calm.matches ? base : base + (b.boost > 0 ? 9 : 0) * Math.min(1, b.boost * 2) + fovKick * 3;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
  }
}
// ---------- Финиш ----------
let finishT = -1, finishTimer;
let pausedState = null;
let needsRender = false;
function pause() {
  if (!["ready", "play", "fall"].includes(b.state)) return;
  pausedState = b.state;
  b.state = "paused";
  keys.clear();
  drag = null;
  Sound.roll(0, false);
  Music.setPaused(true);
  needsRender = true;
  show("pause");
}
function resume() {
  if (!pausedState) return;
  b.state = pausedState;
  pausedState = null;
  Music.setPaused(false);
  show(b.state === "ready" ? "ready" : "play");
}
function finishLevel() {
  b.state = "finish";
  finishT = 0;
  Sound.fanfare();
  Music.duck(3);
  const share = lvl.total ? b.gems / lvl.total : 1;
  const stars = share >= 0.85 ? 3 : share >= 0.55 ? 2 : 1;
  const previousStars = save.stars[lvl.n] || 0;
  const earned = b.gems + Math.max(0, STAR_REWARDS[stars] - (STAR_REWARDS[previousStars] || 0));
  save.stars[lvl.n] = Math.max(previousStars, stars);
  save.gems += earned;
  save.open = Math.max(save.open, Math.min(LEVELS, lvl.n + 2));
  store();
  // Хватает ли теперь кристаллов на новый шар
  const fresh = skins.filter((s) => !save.owned.includes(s.id) && s.cost <= save.gems);
  finishTimer = setTimeout(() => {
    if (b.state !== "finish") return;
    el("result-stars").innerHTML = [1, 2, 3].map((k) => '<span class="' + (k <= stars ? "on" : "") + '">★</span>').join("");
    el("result-gems").textContent = "+" + earned;
    el("next").hidden = lvl.n + 1 >= LEVELS;
    const btn = el("unlocked");
    if (fresh.length) {
      btn.hidden = false;
      btn.textContent = `Разблокирован новый шар: ${fresh[0].name}! Нажми, чтобы примерить ✨`;
      btn.onclick = () => {
        toMenu();
        openShop(fresh[0].id);
      };
    } else {
      btn.hidden = true;
    }
    el("wallet-finish").textContent = save.gems;
    show("finish");
  }, 1600);
}
// ---------- Цикл ----------
let last = 0;
function frame(ms) {
  if (document.hidden) { last = 0; return; }
  const dt = last ? clamp((ms - last) / 1000, 0, 1 / 20) : 0;
  last = ms;
  if (b.state === "paused") {
    if (needsRender) {
      if (glow.on) composer.render();
      else renderer.render(scene, camera);
      needsRender = false;
    }
    return;
  }
  clock += dt;
  if (lvl) {
    if (b.state === "play") {
      // Три шага на кадр: на большой скорости столкновения не проскакивают
      for (let k = 0; k < 3 && b.state === "play"; k++) step(dt / 3);
    } else if (b.state === "fall") {
      vel.y -= 22 * dt;
      ball.position.addScaledVector(vel, dt);
      b.fallT += dt;
      if (b.fallT > 1.25) respawn();
    } else if (b.state === "finish") {
      // После финиша шар катится дальше и останавливается, вокруг салют
      finishT += dt;
      b.v = Math.max(0, b.v - dt * 6);
      b.s = Math.min(b.s + b.v * dt, lvl.track.length - 3);
      ballPosition();
      ball.rotateOnWorldAxis(F.r, -(b.v * dt) / R);
      if (finishT < 3.2 && Math.floor(finishT / 0.45) !== Math.floor((finishT - dt) / 0.45)) {
        lvl.track.at(lvl.track.finishAt + 12, F2);
        const burst = F2.p.clone().addScaledVector(F2.u, 9 + Math.random() * 6).addScaledVector(F2.r, (Math.random() - 0.5) * 14);
        fx.burst(burst, 40, 9, 1.2, 0);
        Sound.firework();
      }
    }
    for (const o of lvl.obstacles) o.update(clock);
    for (const pad of lvl.pads) pad.update(clock);
    lvl.water?.update(clock);
    lvl.view.update(clock, ball.position);
    lvl.gems.update(clock, b.s);
    lvl.chevrons.update(dt,clock,!calm.matches);
    Sound.roll(b.state === "play" ? b.v : 0, b.state === "play" && !b.flying);
    lvl.track.at(b.s, F);
    landingShadow.visible = false;
    contact.visible = (b.state === "play" || b.state === "ready" || b.state === "finish") &&
      !F.air && !F.gaps && !F.tube && b.h < 0.12;
    if (contact.visible) {
      contact.position.copy(F.p).addScaledVector(F.r, b.u).addScaledVector(F.u, 0.033);
      contact.quaternion.setFromUnitVectors(shadowNormal, F.u);
    }
    streakTimer -= dt;
    if (!calm.matches && b.state === "play" && contact.visible && streakTimer <= 0 && (b.boost > 0.1 || (lvl.theme.vista && Math.abs(b.uTarget - b.u) > 0.36))) {
      streakAt.copy(contact.position).addScaledVector(F.u, 0.08);
      fx.streak(streakAt, F.f, F.r, F.u);
      streakTimer = 0.045;
    }
    if (b.state === "play" && (b.h > 0.1 || F.air) && !F.tube) {
      shadowRay.ray.origin.copy(ball.position);
      const road = shadowRay.intersectObject(lvl.road, true).find((hit) => hit.normal?.y > 0.25);
      if (road) {
        landingShadow.visible = true;
        landingShadow.position.copy(road.point).addScaledVector(road.normal, 0.04);
        landingShadow.quaternion.setFromUnitVectors(shadowNormal, road.normal);
      }
    }
    traceAt.copy(ball.position).addScaledVector(F.u, -R * 0.6);
    aim(dt);
    heaven.follow(camera.position);
    sun.position.copy(ball.position).add(lvl.theme.vista ? vistaSun : normalSun);
    sun.target.position.copy(ball.position);
    const rainbowTrail = b.combo >= 8 || save.skin === "rainbow";
    fx.update(dt, traceAt, b.state === "play" || b.state === "finish", trailTint(), rainbowTrail);
    if (!calm.matches) el("speed").classList.toggle("on", b.boost > 0.3);
    else el("speed").classList.remove("on");
    // Полоска прогресса
    const share = clamp(b.s / lvl.track.finishAt, 0, 1);
    el("progress-fill").style.width = share * 100 + "%";
    el("progress-ball").style.left = share * 100 + "%";
  }
  if (glow.on) composer.render();
  else renderer.render(scene, camera);
  if (preview && !el("shop").hidden) {
    preview.ball.rotation.y += dt * 0.8;
    preview.renderer.render(preview.scene, preview.camera);
  }
  watchSpeed(dt);
}
// ---------- Свечение (bloom): сияют кристаллы, неон, лава и солнечные блики ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// Порог выше яркости неба и белых бортиков: светится только то, что ярче, — кристаллы, неон, лава, блики
const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.35, 1.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// Сочнее: насыщенность растёт там, где цвет бледный (пастель, дымка), яркое не пересвечивается; чуть больше контраста
const vivid = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vibrance: { value: 0.65 }, contrast: { value: 0.1 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vibrance; uniform float contrast; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = mix(vec3(l), c.rgb, 1.0 + vibrance * (1.0 - (mx - mn)));
      col = (col - 0.5) * (1.0 + contrast) + 0.5;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
});
composer.addPass(vivid);
// Если кадры медленные (старый iPad), свечение выключается само
const glow = { on: true, slow: 0, checked: 0 };
function watchSpeed(dt) {
  if (!glow.on || b.state !== "play" || !dt) return;
  glow.checked += dt;
  if (dt > 1 / 40) glow.slow += dt;
  // За 6 секунд игры больше 2 секунд медленных кадров — без свечения
  if (glow.checked > 6) {
    if (glow.slow > 2) glow.on = false;
    glow.checked = glow.slow = 0;
  }
}
function trailTint() {
  return { rainbow: "#ffd1f0", melon: "#c8ffc4", beach: "#fff2a6", planet: "#a8d8ff", disco: "#ffffff", candy: "#ffc2dc", lava: "#ffb35c", stars: "#fff07a", ladybug: "#ff6d79", soccer: "#e8f0ff", tiger: "#ffaa54", moon: "#c6d9ff", donut: "#ff9bd5", pearl: "#f6d9ff", gold: "#ffda65", neon: "#51faff" }[save.skin];
}
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  // Свечение считается в половинном разрешении: заметно дешевле, на вид так же
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  needsRender = true;
}
new ResizeObserver(resize).observe(canvas);

// ---------- Управление ----------
let drag = null;
let lastTap = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary) return;
  unlock();
  drag = { id: e.pointerId, x: e.clientX };
  canvas.setPointerCapture(e.pointerId);
  const now = performance.now();
  if (now - lastTap < 280) hop();
  lastTap = now;
  if (b.state === "ready") go();
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  // Провёл пальцем на всю ширину экрана — шар переехал примерно на две ширины дорожки
  const dx = e.clientX - drag.x;
  drag.x = e.clientX;
  if (b.state === "play") b.uTarget += (dx / canvas.clientWidth) * HALF * 4.2;
});
const endDrag = (e) => {
  if (drag && drag.id === e.pointerId) drag = null;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("lostpointercapture", endDrag);
const keys = new Set();
addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  if (e.repeat || e.target.closest?.("button")) return;
  if ((e.key === " " || e.key === "Enter") && b.state === "ready") {
    e.preventDefault();
    go();
    return;
  }
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === "ц" || e.key === "Ц") {
    if (b.state === "play") {
      e.preventDefault();
      hop();
    }
  }
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.repeat) return;
  if (!el("shop").hidden) el("shop-close").click();
  else if (b.state === "paused") resume();
  else if (b.state === "finish") toMenu();
  else pause();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

// ---------- Экраны ----------
function show(name) {
  for (const id of ["menu", "hud", "finish", "ready", "pause"]) el(id).hidden = true;
  if (name === "menu") el("menu").hidden = false;
  if (name === "ready" || name === "play") el("hud").hidden = false;
  if (name === "ready") el("ready").hidden = false;
  if (name === "finish") el("finish").hidden = false;
  if (name === "pause") el("pause").hidden = false;
}
function flash(text) {
  const n = el("flash");
  n.textContent = text;
  n.classList.remove("on");
  void n.offsetWidth;
  n.classList.add("on");
}
function startLevel(n) {
  clearTimeout(finishTimer);
  pausedState = null;
  Music.setPaused(false);
  unlock();
  loadLevel(n);
  b.state = "ready";
  document.activeElement?.blur?.();
  el("gems").textContent = "0";
  show("ready");
}
function go() {
  b.state = "play";
  b.v = cruise() * 0.6;
  el("ready").hidden = true;
  Sound.tick();
}
function toMenu() {
  clearTimeout(finishTimer);
  pausedState = null;
  Music.setPaused(false);
  b.state = "menu";
  if (!lvl || lvl.n !== Math.min(save.open, LEVELS) - 1) loadLevel(Math.min(save.open, LEVELS) - 1);
  b.state = "menu";
  menu();
  show("menu");
}
function menu() {
  el("total").textContent = save.gems;
  // Плитка уровня раскрашена под его тему
  el("levels").innerHTML = Array.from({ length: LEVELS }, (_, i) => {
    const open = i < save.open,
      stars = save.stars[i] || 0,
      theme = themeFor(i),
      isNow = (lvl ? lvl.n : Math.min(save.open, LEVELS) - 1) === i;
    return (
      '<button class="lvl' + (open ? "" : " locked") + (isNow ? " now" : "") + '" data-level="' + i + '"' + (open ? "" : " disabled") +
      ' style="--theme:' + theme.ui + '" aria-label="Уровень ' + (i + 1) + ", " + theme.name + '">' +
      "<b>" + (open ? i + 1 : "🔒") + "</b><small>" + (open ? "★".repeat(stars) + "☆".repeat(3 - stars) : "") + "</small></button>"
    );
  }).join("");
  el("shop-ball").className = "ball-" + save.skin;
  const affordable = skins.some((s) => !save.owned.includes(s.id) && s.cost <= save.gems);
  el("shop-open").classList.toggle("ping", affordable);
}
// ---------- Магазин шаров ----------
let preview, previewSkin;
function showSkin(id) {
  const skin = skins.find((item) => item.id === id);
  previewSkin = id;
  el("preview-name").textContent = skin.name;
  el("buy-skin").hidden = save.owned.includes(id);
  el("buy-skin").textContent = `Купить за 💎 ${skin.cost}`;
  if (!preview) {
    const canvas = el("skin-preview");
    try {
      const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(132, 105, false);
      renderer.toneMapping = T.NeutralToneMapping;
      const scene = new T.Scene();
      const pmrem = new T.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      scene.environment = pmrem.fromScene(room, 0.04).texture;
      room.dispose();
      pmrem.dispose();
      const camera = new T.PerspectiveCamera(36, 132 / 105, 0.1, 20);
      camera.position.set(0, 0.25, 3.5);
      camera.lookAt(0, 0, 0);
      const sun = new T.DirectionalLight("#fff6df", 3);
      sun.position.set(2, 3, 4);
      scene.add(sun);
      preview = { renderer, scene, camera, ball: ballMesh(scene, id) };
    } catch {
      canvas.hidden = true;
    }
  }
  if (preview) preview.ball.material = skinMaterial(id);
}
function shop() {
  el("wallet-shop").textContent = save.gems;
  el("skins").innerHTML = skins
    .map((s) => {
      const own = save.owned.includes(s.id),
        can = save.gems >= s.cost;
      return (
        '<button class="skin' + (s.id === save.skin ? " on" : "") + (own ? "" : can ? " can" : " locked") + '" data-skin="' + s.id + '" aria-label="' + s.name + (own ? "" : ", " + s.cost + " кристаллов") + '">' +
        '<i class="ball-' + s.id + '"></i><small>' + (own ? s.name : "💎 " + s.cost) + "</small></button>"
      );
    })
    .join("");
}
function openShop(skinId = save.skin) {
  unlock();
  Sound.tick();
  shop();
  showSkin(skinId);
  el("shop-note").textContent = "";
  el("shop").hidden = false;
}
el("shop-open").onclick = () => openShop(save.skin);
el("shop-close").onclick = () => {
  el("shop").hidden = true;
  menu();
};
el("skins").onclick = (e) => {
  const btn = e.target.closest("[data-skin]");
  if (!btn) return;
  showSkin(btn.dataset.skin);
  el("shop-note").textContent = "";
  if (save.owned.includes(previewSkin)) selectSkin(previewSkin);
  else Sound.tick();
};
el("buy-skin").onclick = () => {
  const skin = skins.find((item) => item.id === previewSkin);
  if (!skin || save.owned.includes(skin.id)) return;
  const btn = el("skins").querySelector(`[data-skin="${skin.id}"]`);
  if (save.gems < skin.cost) {
    btn.classList.remove("shake");
    void btn.offsetWidth;
    btn.classList.add("shake");
    el("shop-note").textContent = "Нужно ещё 💎 " + (skin.cost - save.gems);
    Sound.bump();
    return;
  }
  save.gems -= skin.cost;
  save.owned.push(skin.id);
  el("shop-note").textContent = "Новый шар: " + skin.name + "!";
  Sound.checkpoint();
  selectSkin(skin.id);
  showSkin(skin.id);
};
function selectSkin(id) {
  save.skin = id;
  store();
  ball.material = skinMaterial(save.skin);
  shop();
}
el("play").onclick = () => startLevel(Math.min(save.open, LEVELS) - 1);
el("levels").onclick = (event) => {
  const button = event.target.closest("[data-level]");
  if (button && !button.disabled) startLevel(Number(button.dataset.level));
};
el("home").onclick = () => b.state === "finish" ? toMenu() : pause();
el("resume").onclick = resume;
el("pause-again").onclick = () => startLevel(lvl.n);
el("pause-menu").onclick = toMenu;
el("again").onclick = () => startLevel(lvl.n);
el("next").onclick = () => startLevel(Math.min(lvl.n + 1, LEVELS - 1));
el("to-menu").onclick = toMenu;

// ---------- Звук ----------
function unlock() {
  if (!save.sound) return;
  Sound.unlock();
  if (save.music) Music.start();
}
function soundButtons() {
  Sound.setOn(save.sound);
  Music.on = save.music;
  el("sound").classList.toggle("off", !save.sound);
  el("music").classList.toggle("off", !save.music);
  el("sound").setAttribute("aria-label", save.sound ? "Выключить звук" : "Включить звук");
  el("music").setAttribute("aria-label", save.music ? "Выключить музыку" : "Включить музыку");
  el("sound").setAttribute("aria-pressed", String(save.sound));
  el("music").setAttribute("aria-pressed", String(save.music));
}
el("sound").onclick = () => {
  save.sound = !save.sound;
  store();
  soundButtons();
  if (save.sound) unlock();
  else Music.stop();
};
el("music").onclick = () => {
  save.music = !save.music;
  store();
  soundButtons();
  if (save.music) unlock();
  else Music.stop();
};
function handleVisibility() {
  if (document.hidden || window.vkGameHost?.hidden) {
    pause();
    Sound.ctx?.suspend().catch(() => {});
  } else if (save.sound && Sound.ctx) Sound.ctx.resume().catch(() => {});
}
document.addEventListener("visibilitychange", handleVisibility);
window.addEventListener("vk-game-visibility", handleVisibility);

// ---------- Запуск ----------
soundButtons();
resize();
loadLevel(Math.min(save.open, LEVELS) - 1);
toMenu();
renderer.setAnimationLoop(frame);
// Для проверок: адрес с ?debug открывает состояние из консоли
if (new URLSearchParams(location.search).has("debug"))
  Object.assign(window, { b, lvl: () => lvl, startLevel, go, camera, scene, glow });
