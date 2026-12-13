import * as THREE from '../vendor/three/three.module.min.js?v=40ce2712';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js?v=dbfe8211';
import { EffectComposer } from '../vendor/three/postprocessing/EffectComposer.js?v=dbfe8211';
import { RenderPass } from '../vendor/three/postprocessing/RenderPass.js?v=dbfe8211';
import { UnrealBloomPass } from '../vendor/three/postprocessing/UnrealBloomPass.js?v=dbfe8211';
import { OutputPass } from '../vendor/three/postprocessing/OutputPass.js?v=dbfe8211';

import {
  SKATER_DIMS,
  VEHICLE_BY_ID,
  TRACKS,
  BOARDS,
  UPGRADE_DEFS,
  TRICK_MOVES,
  EXPLORE_HALF_WIDTH,
  ROAD_HALF_WIDTH,
  SIDEWALK_WIDTH,
  getTrack,
  roadCenterX,
  roadTangentX,
  roadElevationY,
  groundHeightAt,
  surfaceTypeAt,
  hasGuardrailAt,
  generateTrackLayout,
  getBoardStats,
  getUpgradeCost,
  getLeagueForScore,
  computeTrickReward,
  checkVehicleInteraction,
  computeRaceStars,
  createDefaultProfile,
} from './rules.js?v=dbfe8211';
import { makeShadowTexture } from './textures.js?v=dbfe8211';
import { createVehicleMesh, disposeVehicles } from './vehicles.js?v=dbfe8211';
import { createSkaterRig, buildTrackWorld } from './models.js?v=dbfe8211';
import { ParticlePool } from './particles.js?v=dbfe8211';
import { SoundEngine } from './audio.js?v=dbfe8211';

const STORAGE_KEY = 'skate_rush_profile_v2';

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw);
    return {
      ...createDefaultProfile(),
      ...parsed,
      upgrades: { ...createDefaultProfile().upgrades, ...(parsed.upgrades || {}) },
      ownedBoards: Array.isArray(parsed.ownedBoards) ? parsed.ownedBoards : ['classic'],
      trackStars: parsed.trackStars || {},
      bestTimes: parsed.bestTimes || {},
      bestScores: parsed.bestScores || {},
    };
  } catch {
    return createDefaultProfile();
  }
}

function saveProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore private-mode storage quota errors
  }
}

function detectSoftwareGl() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    );
    return /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
  } catch {
    return true;
  }
}

class SkateRushGame {
  constructor() {
    this.isSoftwareGl = detectSoftwareGl();
    this.profile = loadProfile();
    this.sound = new SoundEngine();

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'finished'
    this.playStyle = 'race'; // 'race' | 'freeroam'
    this.trackIdx = 0;

    // Input state
    this.keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      turbo: false,
    };
    this.pointerSteer = 0;
    this.pointerActive = false;
    this.pointerStartX = 0;

    // Player physics state
    this.player = {
      s: 16,
      x: 0,
      offset: -3.2,
      y: 0,
      vy: 0,
      vx: 0,
      speed: 24,
      nitro: 65,
      airborne: false,
      heightAboveGround: 0,
      lean: 0,
      trickTimer: 0,
      trickType: null,
      trickSpin: 0,
      trickFlip: 0,
      trickCombo: 0,
      trickBankPoints: 0,
      coinCombo: 0,
      coinComboTimer: 0,
      crashTimer: 0,
      invulnTimer: 0,
      surface: 'asphalt',
      score: 0,
      runCoins: 0,
      time: 0,
      nearMissCount: 0,
      tricksLanded: 0,
      lastRampId: null,
      lastPadId: null,
      trickCycleIdx: 0,
    };

    // World objects
    this.layout = null;
    this.world = null;
    this.vehicleMeshes = [];
    this.rivalMeshes = [];
    this.shadowTex = makeShadowTexture();
    this.coinDummy = new THREE.Object3D();

    this._initRenderer();
    this._initScene();
    this._bindDom();
    this._loadTrack(0);
    this._renderUiAll();
    this._startLoop();
  }

  _initRenderer() {
    const container = document.getElementById('canvas-wrap');
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.appendChild(this.renderer.domElement);

    // RoomEnvironment PBR reflections for glossy car paint & chrome!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.46;

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.4, 2400);

    // Lighting rig (updated per biome)
    this.hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x627c4a, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 2.8);
    this.sunLight.position.set(120, 160, -180);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 260;
      const d = 55;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Hero Skater (Red hoodie, blue jeans, backwards black cap, wood-grain longboard!)
    const board = BOARDS.find((b) => b.id === this.profile.equippedBoard) || BOARDS[0];
    this.hero = createSkaterRig({
      hoodieColor: 0xe12626,
      accentColor: 0xffffff,
      pantsColor: 0x26548a,
      capColor: 0x161920,
      deckPrimary: board.deckPrimary,
      deckAccent: board.deckAccent,
      wheelColor: board.wheelColor,
      shadowTex: this.shadowTex,
    });
    this.scene.add(this.hero.root);

    this.particles = new ParticlePool(this.scene);

    // Post-processing bloom on real GPUs only
    this.composer = null;
    if (!this.isSoftwareGl && !matchMedia('(pointer: coarse)').matches &&
        this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.24,
        0.45,
        0.88
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    window.addEventListener('resize', () => this._onResize());
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.world) this._renderFrame();
  }

  _clearTrackObjects() {
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    disposeVehicles(this.vehicleMeshes);
    for (const vm of this.vehicleMeshes) this.scene.remove(vm.mesh);
    this.vehicleMeshes = [];
    for (const rm of this.rivalMeshes) {
      this.scene.remove(rm.rig.root);
      rm.rig.root.traverse(o => {
        o.geometry?.dispose();
        if (o.material?.map && o.material.map !== this.shadowTex) o.material.map.dispose();
        o.material?.dispose();
      });
    }
    this.rivalMeshes = [];
  }

  _loadTrack(trackIdx) {
    this._clearTrackObjects();
    this.trackIdx = ((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    this.layout = generateTrackLayout(this.trackIdx);
    const track = this.layout.track;

    // Biome lighting & atmospheric fog
    this.scene.fog = new THREE.Fog(track.fogColor, track.fogNear, track.fogFar);
    this.scene.background = new THREE.Color(track.skyMid);
    this.scene.environmentIntensity = track.isNight ? 0.29 : 0.46;
    this.hemiLight.color.set(track.ambientColor);
    this.hemiLight.groundColor.set(track.groundColor);
    this.hemiLight.intensity = track.ambientIntensity;
    this.sunLight.color.set(track.sunColor);
    this.sunLight.intensity = track.sunIntensity;

    // Build 3D world scenery
    this.world = buildTrackWorld(this.layout, { isSoftwareGl: this.isSoftwareGl });
    this.scene.add(this.world.group);

    // Spawn all realistic, oversized diverse traffic vehicles
    for (const vData of this.layout.vehicles) {
      const mesh = createVehicleMesh(vData.typeId, vData.color, {
        isNight: track.isNight,
        shadowTex: this.shadowTex,
      });
      this.scene.add(mesh);
      this.vehicleMeshes.push({ data: vData, mesh });
    }

    // Spawn Rival Longboarders
    for (const rData of this.layout.rivals) {
      const rig = createSkaterRig({
        hoodieColor: rData.hoodie,
        accentColor: rData.accent,
        pantsColor: rData.pants,
        capColor: rData.cap,
        deckPrimary: '#1e293b',
        deckAccent: '#' + rData.board.toString(16).padStart(6, '0'),
        wheelColor: '#' + rData.accent.toString(16).padStart(6, '0'),
        shadowTex: this.shadowTex,
      });
      this.scene.add(rig.root);
      this.rivalMeshes.push({ data: rData, rig });
    }

    this._resetRunState();
    this._syncEntitiesTo3D(0.016);
    this._updateTrackCards();
    this._renderFrame();
  }

  _resetRunState() {
    // Reset coin collection & vehicle states cleanly
    for (const c of this.layout.coins) c.collected = false;
    const freshLayout = generateTrackLayout(this.trackIdx);
    this.layout.vehicles.forEach((v, i) => {
      v.s = freshLayout.vehicles[i].s;
      v.offset = freshLayout.vehicles[i].offset;
      v.nearMissed = false;
    });
    this.layout.rivals.forEach((r, i) => {
      r.s = freshLayout.rivals[i].s;
      r.offset = freshLayout.rivals[i].offset;
      r.speed = freshLayout.rivals[i].speed;
    });

    const p = this.player;
    p.s = 14;
    p.offset = -3.1;
    p.x = roadCenterX(p.s, this.trackIdx) + p.offset;
    p.y = groundHeightAt(p.x, p.s, this.trackIdx);
    p.vy = 0;
    p.vx = 0;
    p.speed = 23;
    p.nitro = 70;
    p.airborne = false;
    p.heightAboveGround = 0;
    p.lean = 0;
    p.trickTimer = 0;
    p.trickType = null;
    p.trickSpin = 0;
    p.trickFlip = 0;
    p.trickCombo = 0;
    p.trickBankPoints = 0;
    p.coinCombo = 0;
    p.coinComboTimer = 0;
    p.crashTimer = 0;
    p.invulnTimer = 0;
    p.surface = 'asphalt';
    p.score = 0;
    p.runCoins = 0;
    p.time = 0;
    p.nearMissCount = 0;
    p.tricksLanded = 0;
    p.lastRampId = null;
    p.lastPadId = null;
    p.trickCycleIdx = 0;
  }

  _bindDom() {
    this.el = {
      titleOverlay: document.getElementById('title-overlay'),
      hud: document.getElementById('hud'),
      pauseOverlay: document.getElementById('pause-overlay'),
      finishOverlay: document.getElementById('finish-overlay'),
      garageModal: document.getElementById('garage-modal'),
      trackList: document.getElementById('track-list'),
      btnPlay: document.getElementById('btn-play'),
      btnModeRace: document.getElementById('btn-mode-race'),
      btnModeFree: document.getElementById('btn-mode-free'),
      btnGarage: document.getElementById('btn-garage'),
      btnGarageClose: document.getElementById('btn-garage-close'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnResume: document.getElementById('btn-resume'),
      btnRestartPause: document.getElementById('btn-restart-pause'),
      btnMenuPause: document.getElementById('btn-menu-pause'),
      btnNextTrack: document.getElementById('btn-next-track'),
      btnRetry: document.getElementById('btn-retry'),
      btnMenuFinish: document.getElementById('btn-menu-finish'),
      hudPlace: document.getElementById('hud-place'),
      hudSpeed: document.getElementById('hud-speed'),
      hudCoins: document.getElementById('hud-coins'),
      hudScore: document.getElementById('hud-score'),
      hudNitroFill: document.getElementById('hud-nitro-fill'),
      hudProgressFill: document.getElementById('hud-progress-fill'),
      hudTrackName: document.getElementById('hud-track-name'),
      hudSurfaceBadge: document.getElementById('hud-surface-badge'),
      hudCompass: document.getElementById('hud-compass'),
      hudFeed: document.getElementById('hud-feed'),
      titleCoins: document.getElementById('title-coins'),
      titleLeague: document.getElementById('title-league'),
      garageCoins: document.getElementById('garage-coins'),
      garageBoards: document.getElementById('garage-boards'),
      garageUpgrades: document.getElementById('garage-upgrades'),
      finishTitle: document.getElementById('finish-title'),
      finishStars: document.getElementById('finish-stars'),
      finishStats: document.getElementById('finish-stats'),
      touchJump: document.getElementById('touch-jump'),
      touchTurbo: document.getElementById('touch-turbo'),
    };

    // Mode toggle (Гонка vs Свободный мир)
    this.el.btnModeRace.addEventListener('click', () => {
      this.playStyle = 'race';
      this.el.btnModeRace.classList.add('active');
      this.el.btnModeFree.classList.remove('active');
    });
    this.el.btnModeFree.addEventListener('click', () => {
      this.playStyle = 'freeroam';
      this.el.btnModeFree.classList.add('active');
      this.el.btnModeRace.classList.remove('active');
    });

    this.el.btnPlay.addEventListener('click', () => this.startGame());
    this.el.btnGarage.addEventListener('click', () => this._openGarage(true));
    this.el.btnGarageClose.addEventListener('click', () => this._openGarage(false));

    this.el.btnPause.addEventListener('click', () => this.togglePause());
    this.el.btnResume.addEventListener('click', () => this.togglePause());
    this.el.btnRestartPause.addEventListener('click', () => {
      this.el.pauseOverlay.hidden = true;
      this.startGame();
    });
    this.el.btnMenuPause.addEventListener('click', () => this.returnToTitle());

    this.el.btnMute.addEventListener('click', () => {
      const next = !this.sound.muted;
      this.sound.setMuted(next);
      this.el.btnMute.textContent = next ? '🔇' : '🔊';
    });

    this.el.btnNextTrack.addEventListener('click', () => {
      this._loadTrack((this.trackIdx + 1) % TRACKS.length);
      this.startGame();
    });
    this.el.btnRetry.addEventListener('click', () => this.startGame());
    this.el.btnMenuFinish.addEventListener('click', () => this.returnToTitle());

    // Track selection
    this.el.trackList.innerHTML = '';
    TRACKS.forEach((t, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-card';
      btn.dataset.track = String(idx);
      btn.title = t.subtitle;
      btn.innerHTML = `
        <span class="track-dot" style="background:${t.accentHex}"></span>
        <span class="track-info">
          <span class="track-name">${t.name}</span>
          <span class="track-meta">${t.length} м · <span class="track-stars" data-stars="${t.id}">☆☆☆</span></span>
        </span>
      `;
      btn.addEventListener('click', () => {
        if (idx !== this.trackIdx) this._loadTrack(idx);
      });
      this.el.trackList.appendChild(btn);
    });

    // Keyboard listeners
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.sound.unlock();

      if (this.mode === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          if (this.el.garageModal.hidden) this.startGame();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this._loadTrack((this.trackIdx + 1) % TRACKS.length);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this._loadTrack((this.trackIdx - 1 + TRACKS.length) % TRACKS.length);
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.mode === 'playing' || this.mode === 'paused') this.togglePause();
        return;
      }
      if (e.code === 'KeyM') {
        const next = !this.sound.muted;
        this.sound.setMuted(next);
        this.el.btnMute.textContent = next ? '🔇' : '🔊';
        return;
      }
      if (e.code === 'KeyR' && this.mode === 'playing') {
        this.startGame();
        return;
      }
      if (this.mode === 'finished' && (e.code === 'Enter' || e.code === 'Space')) {
        this.startGame();
        return;
      }

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.turbo = true;

      if (e.code === 'Space') this._triggerJumpOrTrick();
      if (e.code === 'KeyQ') this._triggerAirTrick('kickflip');
      if (e.code === 'KeyE') this._triggerAirTrick('spin360');
      if (e.code === 'KeyZ') this._triggerAirTrick('indy');
      if (e.code === 'KeyX') this._triggerAirTrick('superman');
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keys.down = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.turbo = false;
    });

    // Touch / pointer steering on canvas
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing') return;
      this.sound.unlock();
      this.pointerActive = true;
      this.pointerStartX = e.clientX;
      this.pointerSteer = 0;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.pointerActive) return;
      const dx = e.clientX - this.pointerStartX;
      this.pointerSteer = Math.max(-1, Math.min(1, dx / 75));
    });
    window.addEventListener('pointerup', () => {
      this.pointerActive = false;
      this.pointerSteer = 0;
    });

    this.el.touchJump.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this._triggerJumpOrTrick();
    });
    this.el.touchTurbo.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.keys.turbo = true;
    });
    this.el.touchTurbo.addEventListener('pointerup', () => { this.keys.turbo = false; });
    this.el.touchTurbo.addEventListener('pointerleave', () => { this.keys.turbo = false; });
  }

  _showFeed(text, kind = 'gold') {
    const item = document.createElement('div');
    item.className = `feed-pill feed-${kind}`;
    item.textContent = text;
    this.el.hudFeed.prepend(item);
    while (this.el.hudFeed.children.length > 3) {
      this.el.hudFeed.lastElementChild.remove();
    }
    setTimeout(() => {
      item.classList.add('fade');
      setTimeout(() => item.remove(), 350);
    }, 1350);
  }

  _updateTrackCards() {
    const cards = this.el.trackList.querySelectorAll('.track-card');
    cards.forEach((c) => {
      const idx = Number(c.dataset.track);
      c.classList.toggle('active', idx === this.trackIdx);
      c.setAttribute('aria-pressed', String(idx === this.trackIdx));
      const t = TRACKS[idx];
      const stars = this.profile.trackStars[t.id] || 0;
      const starEl = c.querySelector(`[data-stars="${t.id}"]`);
      if (starEl) starEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    });
  }

  _renderUiAll() {
    this._updateTrackCards();
    this.el.titleCoins.textContent = String(this.profile.coins);
    const league = getLeagueForScore(this.profile.totalScore);
    this.el.titleLeague.textContent = league.name;
    this.el.titleLeague.style.borderColor = league.color;
    this._renderGarage();
  }

  _openGarage(open) {
    this.el.garageModal.hidden = !open;
    if (open) this._renderGarage();
  }

  _renderGarage() {
    this.el.garageCoins.textContent = String(this.profile.coins);
    this.el.garageBoards.innerHTML = '';
    for (const b of BOARDS) {
      const owned = this.profile.ownedBoards.includes(b.id);
      const equipped = this.profile.equippedBoard === b.id;
      const canBuy = !owned && this.profile.coins >= b.price;
      const card = document.createElement('div');
      card.className = `garage-item ${equipped ? 'equipped' : ''}`;
      card.innerHTML = `
        <div class="board-swatch" style="background:linear-gradient(135deg, ${b.deckPrimary} 55%, ${b.deckAccent} 55%)"></div>
        <div class="garage-meta">
          <div class="garage-title">${b.name}</div>
          <div class="garage-sub">${b.subtitle}</div>
          <div class="garage-stats">+${b.speedBonus} скорость · ×${b.trickBonus.toFixed(2)} трюки</div>
        </div>
        <button type="button" class="garage-btn ${equipped ? 'is-equipped' : ''}" ${!owned && !canBuy ? 'disabled' : ''}>
          ${equipped ? 'Выбрана' : owned ? 'Выбрать' : `🪙 ${b.price}`}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (owned) {
          this.profile.equippedBoard = b.id;
        } else if (this.profile.coins >= b.price) {
          this.profile.coins -= b.price;
          this.profile.ownedBoards.push(b.id);
          this.profile.equippedBoard = b.id;
          this.sound.playCoin(4);
        }
        this.hero.updateBoardColors(b.deckPrimary, b.deckAccent, b.wheelColor);
        saveProfile(this.profile);
        this._renderUiAll();
      });
      this.el.garageBoards.appendChild(card);
    }

    this.el.garageUpgrades.innerHTML = '';
    for (const def of Object.values(UPGRADE_DEFS)) {
      const lv = this.profile.upgrades[def.id] || 1;
      const cost = getUpgradeCost(def.id, lv);
      const canBuy = cost !== null && this.profile.coins >= cost;
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div class="upgrade-info">
          <div class="garage-title">${def.name} <span class="lv-tag">Ур. ${lv}/${def.maxLevel}</span></div>
          <div class="lv-bars">${Array.from({ length: def.maxLevel }, (_, i) => `<span class="lv-seg ${i < lv ? 'on' : ''}"></span>`).join('')}</div>
        </div>
        <button type="button" class="garage-btn" ${!canBuy ? 'disabled' : ''}>
          ${cost === null ? 'МАКС' : `🪙 ${cost}`}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (cost !== null && this.profile.coins >= cost) {
          this.profile.coins -= cost;
          this.profile.upgrades[def.id] = lv + 1;
          this.sound.playTrick();
          saveProfile(this.profile);
          this._renderUiAll();
        }
      });
      this.el.garageUpgrades.appendChild(row);
    }
  }

  startGame() {
    this.sound.unlock();
    this._resetRunState();
    this.mode = 'playing';
    this.el.titleOverlay.hidden = true;
    this.el.garageModal.hidden = true;
    this.el.pauseOverlay.hidden = true;
    this.el.finishOverlay.hidden = true;
    this.el.hud.hidden = false;
    this.el.hudTrackName.textContent =
      this.playStyle === 'freeroam'
        ? `${this.layout.track.name} · Свободный мир`
        : this.layout.track.name;
    this.el.hudFeed.innerHTML = '';
    this._showFeed(
      this.playStyle === 'freeroam'
        ? 'СВОБОДНЫЙ ЗАЕЗД — съезжай с трассы куда хочешь!'
        : matchMedia('(pointer: coarse)').matches
          ? 'Веди пальцем по экрану, чтобы повернуть!'
          : 'ТУРБО СТАРТ! Трюки в воздухе — Пробел / Q E Z X',
      'cyan'
    );
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.el.pauseOverlay.hidden = false;
      this.sound.updateContinuous(0, true, false, false);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.el.pauseOverlay.hidden = true;
    }
  }

  returnToTitle() {
    this.mode = 'title';
    this.el.pauseOverlay.hidden = true;
    this.el.finishOverlay.hidden = true;
    this.el.hud.hidden = true;
    this.el.titleOverlay.hidden = false;
    this.sound.updateContinuous(0, true, false, false);
    this._resetRunState();
    this._renderUiAll();
  }

  _triggerJumpOrTrick() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    const stats = getBoardStats(this.profile);
    if (!p.airborne) {
      p.airborne = true;
      p.vy = stats.jumpImpulse;
      p.trickCombo = 0;
      p.trickBankPoints = 0;
      this.sound.playJump();
    } else {
      const move = TRICK_MOVES[p.trickCycleIdx % TRICK_MOVES.length];
      p.trickCycleIdx++;
      this._triggerAirTrick(move.id);
    }
  }

  _triggerAirTrick(trickId) {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (!p.airborne || p.trickTimer > 0.14) return;
    const move = TRICK_MOVES.find((m) => m.id === trickId) || TRICK_MOVES[0];
    const stats = getBoardStats(this.profile);
    p.trickType = move.id;
    p.trickTimer = move.duration;
    p.trickCombo++;
    const reward = computeTrickReward(move.id, p.trickCombo, stats.trickMultiplier);
    p.trickBankPoints += reward.points;
    p.runCoins += reward.coins;
    p.nitro = Math.min(100, p.nitro + reward.nitro);
    p.tricksLanded++;
    this.sound.playTrick();
    this.particles.spawnBurst(p.x, p.y + 0.9, -p.s, 0xffe047, 10);
    this._showFeed(`${reward.name}! +${reward.points}`, 'orange');
  }

  _finishRace() {
    this.mode = 'finished';
    this.sound.updateContinuous(0, true, false, false);
    this.sound.playFinish();

    const place = this._computePlace();
    const track = this.layout.track;
    const stars = computeRaceStars(place, this.player.time, track.parTime);
    const placeBonus = place === 1 ? track.rewardCoins : place === 2 ? Math.round(track.rewardCoins * 0.65) : Math.round(track.rewardCoins * 0.4);
    const totalCoinsEarned = this.player.runCoins + placeBonus;
    const finalScore = Math.round(this.player.score + (6 - place) * 500 + stars * 350);

    this.profile.coins += totalCoinsEarned;
    this.profile.totalScore += finalScore;
    this.profile.trackStars[track.id] = Math.max(this.profile.trackStars[track.id] || 0, stars);
    if (!this.profile.bestTimes[track.id] || this.player.time < this.profile.bestTimes[track.id]) {
      this.profile.bestTimes[track.id] = Number(this.player.time.toFixed(1));
    }
    this.profile.bestScores[track.id] = Math.max(this.profile.bestScores[track.id] || 0, finalScore);
    saveProfile(this.profile);

    this.el.hud.hidden = true;
    this.el.finishOverlay.hidden = false;
    this.el.finishTitle.textContent = place === 1 ? 'ПОБЕДА НА СПУСКЕ!' : `ФИНИШ — ${place} МЕСТО`;
    this.el.finishStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.el.finishStats.innerHTML = `
      <div><span>Время</span><strong>${this.player.time.toFixed(1)} с</strong></div>
      <div><span>Очки</span><strong>${finalScore}</strong></div>
      <div><span>Монеты</span><strong>+${totalCoinsEarned} 🪙</strong></div>
      <div><span>Трюки / Обгоны</span><strong>${this.player.tricksLanded} / ${this.player.nearMissCount}</strong></div>
    `;
  }

  _computePlace() {
    let place = 1;
    for (const r of this.layout.rivals) {
      if (r.s > this.player.s) place++;
    }
    return place;
  }

  _updateGameplay(dt) {
    const p = this.player;
    const track = this.layout.track;
    const stats = getBoardStats(this.profile);

    p.time += dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.crashTimer > 0) p.crashTimer -= dt;
    if (p.coinComboTimer > 0) {
      p.coinComboTimer -= dt;
      if (p.coinComboTimer <= 0) p.coinCombo = 0;
    }

    // Steering input
    const steerInput =
      (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0) + (this.pointerActive ? this.pointerSteer : 0);
    const steer = Math.max(-1, Math.min(1, steerInput));

    // Turbo boost active?
    const boosting = this.keys.turbo && p.nitro > 4 && p.crashTimer <= 0;
    if (boosting) {
      p.nitro = Math.max(0, p.nitro - 30 * dt);
      if (Math.random() < 0.7) {
        this.particles.spawnTurboTrail(p.x, p.y, -p.s, 2);
      }
    } else {
      p.nitro = Math.min(100, p.nitro + 6.5 * stats.nitroRechargeRate * dt);
    }

    // Determine terrain surface (asphalt, sidewalk, offroad, shortcut)
    p.surface = surfaceTypeAt(p.x, p.s, this.trackIdx);
    const isOffroad = p.surface === 'offroad';
    const isShortcut = p.surface === 'shortcut';

    // Target speed adapts organically to surface, tuck, brake, and turbo
    let targetSpeed = stats.maxSpeed;
    if (this.keys.up) targetSpeed += 5.5;
    if (this.keys.down) targetSpeed *= 0.54;
    if (isOffroad && !boosting) targetSpeed *= 0.86; // Still fast & super fun off-road!
    if (isShortcut) targetSpeed += 4.0;              // Dirt shortcuts reward exploration!
    if (boosting) targetSpeed += stats.turboSpeedBonus;
    if (p.crashTimer > 0) targetSpeed = 12;

    const accel = boosting ? 28 : this.keys.down ? 24 : 13.5;
    p.speed += (targetSpeed - p.speed) * Math.min(1, accel * dt * 0.16 + 0.03);
    p.speed = Math.max(8, Math.min(68, p.speed));

    // Advance downhill longitudinal coordinate s
    const prevOffset = p.offset;
    p.s += p.speed * dt;
    p.score += p.speed * dt * (isOffroad || isShortcut ? 1.45 : 1.0);

    // Lateral carving velocity (crisp carving that lets player effortlessly steer off-road!)
    const steerSpeed = (p.airborne ? 16.0 : 25.5) * (0.82 + p.speed / 58);
    const desiredVx = steer * steerSpeed;
    p.vx += (desiredVx - p.vx) * Math.min(1, 13.5 * dt);

    let nextOffset = p.offset + p.vx * dt;

    // Guardrail check: if crossing the road edge where a rail stands and NOT jumping over it,
    // gently deflect OR let high Ollie clear right over! Open gaps let you carve straight off-road!
    const railEdge = ROAD_HALF_WIDTH + 0.32;
    const prevSide = Math.sign(prevOffset);
    const crossingOut = Math.abs(prevOffset) < railEdge && Math.abs(nextOffset) >= railEdge;
    const crossingIn = Math.abs(prevOffset) > railEdge && Math.abs(nextOffset) <= railEdge;
    if ((crossingOut || crossingIn) && p.heightAboveGround < 0.72) {
      const checkSide = Math.sign(nextOffset) || prevSide || 1;
      if (hasGuardrailAt(p.s, checkSide, this.trackIdx)) {
        nextOffset = crossingOut ? checkSide * (railEdge - 0.18) : checkSide * (railEdge + 0.25);
        p.vx *= -0.25;
        this.particles.spawnDriftSparks(p.x, p.y + 0.4, -p.s, checkSide, 4);
      }
    }

    // Wide open-world outer horizon clamp (±96m from road centerline — 192m total rideable world!)
    p.offset = Math.max(-EXPLORE_HALF_WIDTH, Math.min(EXPLORE_HALF_WIDTH, nextOffset));
    p.x = roadCenterX(p.s, this.trackIdx) + p.offset;

    // Soft slide around off-road houses so you can weave between buildings without getting stuck
    for (const hb of this.world.houseBoxes) {
      if (Math.abs(p.s - hb.s) < hb.halfD + 0.9 && Math.abs(p.x - hb.x) < hb.halfW + 0.9) {
        const pushDir = p.x >= hb.x ? 1 : -1;
        p.x = hb.x + pushDir * (hb.halfW + 0.95);
        p.offset = p.x - roadCenterX(p.s, this.trackIdx);
        p.vx = pushDir * 4;
      }
    }

    // Vertical physics: Ramps + Gravity + Ground following
    const groundY = groundHeightAt(p.x, p.s, this.trackIdx);
    let rampSurfaceY = -Infinity;
    let launchingRamp = null;

    for (const ramp of this.layout.ramps) {
      const ds = p.s - ramp.s;
      const halfL = ramp.length * 0.5;
      if (ds >= -halfL && ds <= halfL + 1.2 && Math.abs(p.offset - ramp.offset) <= ramp.width * 0.55) {
        const frac = Math.max(0, Math.min(1, (ds + halfL) / ramp.length));
        const rBaseY = groundHeightAt(roadCenterX(ramp.s, this.trackIdx) + ramp.offset, ramp.s, this.trackIdx);
        rampSurfaceY = Math.max(rampSurfaceY, rBaseY + frac * ramp.height);
        if (frac > 0.78 && p.lastRampId !== ramp.id) {
          launchingRamp = ramp;
        }
      }
    }

    if (launchingRamp) {
      p.lastRampId = launchingRamp.id;
      p.airborne = true;
      p.vy = Math.max(p.vy, 14.2 + launchingRamp.height * 2.1 + p.speed * 0.14);
      p.nitro = Math.min(100, p.nitro + 18);
      p.trickCombo = 0;
      p.trickBankPoints = 0;
      this.sound.playRampLaunch();
      this.particles.spawnBurst(p.x, p.y + 0.4, -p.s, 0xff7b00, 12);
      this._showFeed(launchingRamp.isOffroad ? 'СЕКРЕТНЫЙ ТРАМПЛИН! +200' : 'МЕГА ПРЫЖОК!', 'orange');
      if (launchingRamp.isOffroad) p.score += 200;
    }

    const supportY = Math.max(groundY, rampSurfaceY);
    if (p.airborne || p.y > supportY + 0.18) {
      p.airborne = true;
      p.vy -= 26.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= supportY) {
        p.y = supportY;
        p.vy = 0;
        p.airborne = false;
        p.lastRampId = null;
        if (p.trickBankPoints > 0) {
          p.score += p.trickBankPoints;
          this._showFeed(`КОМБО ×${p.trickCombo}! +${p.trickBankPoints}`, 'gold');
          p.trickBankPoints = 0;
          p.trickCombo = 0;
        }
        p.trickTimer = 0;
        p.trickType = null;
        p.trickSpin = 0;
        p.trickFlip = 0;
      }
    } else {
      p.y = supportY;
      p.vy = 0;
    }
    p.heightAboveGround = Math.max(0, p.y - groundY);

    // Midair trick animation
    if (p.trickTimer > 0) {
      p.trickTimer = Math.max(0, p.trickTimer - dt);
      if (p.trickType === 'spin360') p.trickSpin += Math.PI * 3.4 * dt;
      else if (p.trickType === 'kickflip') p.trickFlip += Math.PI * 5.2 * dt;
      else if (p.trickType === 'superman') p.trickSpin += Math.PI * 2.1 * dt;
    } else {
      p.trickSpin *= Math.max(0, 1 - 10 * dt);
      p.trickFlip *= Math.max(0, 1 - 10 * dt);
    }

    // Carving lean + iconic rear-wheel orange drift sparks OR off-road dust!
    const targetLean = -steer * 0.42;
    p.lean += (targetLean - p.lean) * Math.min(1, 10 * dt);
    const isHardCarve = !p.airborne && (Math.abs(steer) > 0.42 || this.keys.down) && p.speed > 15;
    if (isHardCarve) {
      if (p.surface === 'asphalt' || p.surface === 'sidewalk') {
        this.particles.spawnDriftSparks(p.x, p.y, -p.s, steer || 1, 3);
        p.nitro = Math.min(100, p.nitro + 8 * dt);
      } else {
        const dustCol = new THREE.Color(track.dirtColor).getHex();
        this.particles.spawnOffroadDust(p.x, p.y, -p.s, dustCol, 2);
      }
    } else if (!p.airborne && (isOffroad || isShortcut) && p.speed > 12 && Math.random() < 0.45) {
      const dustCol = new THREE.Color(track.dirtColor).getHex();
      this.particles.spawnOffroadDust(p.x, p.y, -p.s, dustCol, 1);
    }

    // Turbo boost pads
    for (const pad of this.layout.turboPads) {
      if (Math.abs(p.s - pad.s) < pad.length * 0.55 && Math.abs(p.offset - pad.offset) < pad.width * 0.65 && p.heightAboveGround < 1.2) {
        if (p.lastPadId !== pad.id) {
          p.lastPadId = pad.id;
          p.speed = Math.min(68, p.speed + 15);
          p.nitro = Math.min(100, p.nitro + 30);
          p.score += 120;
          this.sound.playTurbo();
          this.particles.spawnBurst(p.x, p.y + 0.3, -p.s, 0x00f5d4, 10);
          this._showFeed('ТУРБО УСКОРЕНИЕ! +120', 'cyan');
        }
      }
    }

    // Golden Coin Collection
    for (let i = 0; i < this.layout.coins.length; i++) {
      const c = this.layout.coins[i];
      if (c.collected) continue;
      const cp = this.world.coinPositions[i];
      const dx = p.x - cp.x;
      const dy = (p.y + 0.95) - cp.y;
      const dz = (-p.s) - cp.z;
      if (dx * dx + dy * dy + dz * dz < 4.6) {
        c.collected = true;
        p.runCoins += c.value;
        p.coinCombo++;
        p.coinComboTimer = 2.0;
        p.score += c.value * 12;
        p.nitro = Math.min(100, p.nitro + 3.5);
        this.sound.playCoin(p.coinCombo);
        this.particles.spawnBurst(cp.x, cp.y, cp.z, 0xffd12e, 7);
      }
    }

    // Move Traffic Vehicles + Check Realistic Collisions / Roof Jumps / Near-Misses
    for (const vm of this.vehicleMeshes) {
      const v = vm.data;
      v.s += v.direction * v.speed * dt;
      // Wrap traffic seamlessly so road stays bustling in Free Roam & Race!
      if (v.s > track.length + 70) v.s = 25;
      if (v.s < 15) v.s = track.length + 20;

      const inter = checkVehicleInteraction(p, v);
      if (inter.roofJump && !v.nearMissed) {
        v.nearMissed = true;
        p.score += 220;
        p.runCoins += 10;
        p.nitro = Math.min(100, p.nitro + 22);
        this.sound.playTrick();
        this._showFeed('ПРЫЖОК НАД МАШИНОЙ! +220', 'orange');
      } else if (inter.hit && p.invulnTimer <= 0) {
        p.crashTimer = 0.65;
        p.invulnTimer = 1.45;
        p.speed = Math.max(10, p.speed * 0.42);
        const sidePush = p.offset >= v.offset ? 1 : -1;
        p.vx = sidePush * 13;
        p.offset += sidePush * 1.4;
        this.sound.playCrash();
        this.particles.spawnBurst(p.x, p.y + 0.8, -p.s, 0xff4500, 14);
        this._showFeed('СТОЛКНОВЕНИЕ!', 'red');
      } else if (inter.nearMiss && !v.nearMissed) {
        v.nearMissed = true;
        p.nearMissCount++;
        p.score += 90;
        p.runCoins += 5;
        p.nitro = Math.min(100, p.nitro + 12);
        this.sound.playNearMiss();
        this._showFeed('БЛИЗКИЙ ПРОЕЗД! +90', 'gold');
      }
    }

    // Move Rival Longboarders (rubber-banding gently so races stay exciting!)
    for (const rm of this.rivalMeshes) {
      const r = rm.data;
      const distAhead = r.s - p.s;
      let targetRivalSpd = (track.rivalSpeed ?? (33 + track.index * 1.5)) * r.baseSkill;
      if (distAhead > 55) targetRivalSpd *= 0.86;
      if (distAhead < -38) targetRivalSpd *= 1.15;
      r.speed += (targetRivalSpd - r.speed) * Math.min(1, 2.5 * dt);
      r.s += r.speed * dt;
      if (this.playStyle === 'freeroam' && r.s > track.length) r.s = 12;

      r.aiTimer -= dt;
      if (r.aiTimer <= 0) {
        r.aiTimer = 1.4 + Math.random() * 1.6;
        const lanes = [-5.8, -2.1, 2.1, 5.8];
        r.laneTarget = lanes[Math.floor(Math.random() * lanes.length)];
      }
      r.offset += (r.laneTarget - r.offset) * Math.min(1, 2.6 * dt);
    }

    // Update sound loops
    this.sound.updateContinuous(p.speed, p.airborne, isHardCarve, isOffroad);

    // Check Finish Line (in Race mode) OR seamless infinite loop (in Free Roam mode!)
    if (p.s >= track.length) {
      if (this.playStyle === 'freeroam') {
        // Bank coins & seamlessly loop back to the summit for endless open-world exploring!
        this.profile.coins += p.runCoins;
        p.runCoins = 0;
        saveProfile(this.profile);
        p.s = 18;
        p.x = roadCenterX(p.s, this.trackIdx) + p.offset;
        p.y = groundHeightAt(p.x, p.s, this.trackIdx);
        p.vy = p.heightAboveGround = 0;
        p.airborne = false;
        this.camera.position.set(p.x, p.y + 3.25, -p.s + 6.4);
        for (const c of this.layout.coins) c.collected = false;
        this._showFeed('НОВЫЙ КРУГ СВОБОДНОГО СПУСКА!', 'cyan');
      } else {
        this._finishRace();
      }
    }
  }

  _updateTitleShowcase(dt) {
    // Live animated cover-art showcase on Title screen!
    // Hero carves smoothly down the sunlit opening San Francisco street throwing lively orange drift sparks,
    // with the iconic Yellow Taxi, Teal Retro Sedan, rivals, orange mega ramp, and golden coin arc visible ahead!
    const t = performance.now() * 0.001;
    const p = this.player;
    p.s = 20 + Math.sin(t * 0.55) * 2.2;
    p.offset = -3.4 + Math.sin(t * 1.35) * 0.85;
    p.x = roadCenterX(p.s, this.trackIdx) + p.offset;
    p.y = groundHeightAt(p.x, p.s, this.trackIdx);
    p.lean = -0.32 - Math.cos(t * 1.35) * 0.12;
    p.speed = 28;
    p.airborne = false;

    if (Math.random() < 0.65) {
      this.particles.spawnDriftSparks(p.x, p.y, -p.s, 1, 2);
    }
  }

  _syncEntitiesTo3D(dt) {
    const p = this.player;
    const track = this.layout.track;
    const t = performance.now() * 0.001;

    // 1. Sync Hero Longboarder
    const tangent = roadTangentX(p.s, this.trackIdx);
    const roadYaw = -Math.atan(tangent);
    const groundY = groundHeightAt(p.x, p.s, this.trackIdx);
    this.hero.root.position.set(p.x, groundY, -p.s);
    this.hero.root.rotation.y = roadYaw;

    this.hero.rig.position.y = Math.max(0, p.y - groundY);
    this.hero.rig.rotation.z = p.lean;
    this.hero.rig.rotation.y = p.trickSpin;
    this.hero.boardGroup.rotation.z = p.trickFlip;

    // Subtle tuck / grab arm poses
    const isTuck = this.keys.up && !p.airborne;
    this.hero.torsoGroup.rotation.x = isTuck ? -0.52 : p.trickType === 'indy' ? -0.68 : -0.24;
    this.hero.leftArm.rotation.z = p.airborne ? 0.55 : -p.lean * 0.7;
    this.hero.rightArm.rotation.z = p.airborne ? -0.55 : -p.lean * 0.7;
    if (this.hero.shadowMesh) {
      const shScale = Math.max(0.45, 1 - p.heightAboveGround * 0.09);
      this.hero.shadowMesh.scale.setScalar(shScale);
    }

    // Spin longboard urethane wheels
    for (const w of this.hero.wheels) {
      w.rotation.x -= p.speed * dt * 1.4;
    }

    // 2. Sync Realistic Diverse Vehicles
    for (const vm of this.vehicleMeshes) {
      const v = vm.data;
      const behindCamera = v.s < p.s - 11;
      const blocksView = v.s < p.s - 1 && Math.abs(v.offset - p.offset) < vm.mesh.userData.spec.width * .6;
      vm.mesh.visible = !behindCamera && !blocksView && v.s < p.s + (this.isSoftwareGl ? 215 : 370);
      if (!vm.mesh.visible) continue;
      const vx = roadCenterX(v.s, this.trackIdx) + v.offset;
      const vy = groundHeightAt(vx, v.s, this.trackIdx);
      const vyaw = -Math.atan(roadTangentX(v.s, this.trackIdx)) + (v.direction < 0 ? Math.PI : 0);
      const nextY = groundHeightAt(roadCenterX(v.s + 3, this.trackIdx) + v.offset, v.s + 3, this.trackIdx);
      const pitch = Math.atan2(nextY - vy, 3) * v.direction;

      vm.mesh.position.set(vx, vy, -v.s);
      vm.mesh.rotation.set(pitch, vyaw, 0);
      for (const w of vm.mesh.userData.wheels) {
        w.rotation.x -= v.speed * dt * 0.5;
      }
    }

    // 3. Sync Rival Longboarders
    for (const rm of this.rivalMeshes) {
      const r = rm.data;
      const behindRider = r.s < p.s && Math.abs(p.offset - r.offset) < 1.45;
      rm.rig.root.visible = this.mode === 'title'
        ? r.s > p.s + 4
        : !behindRider && r.s > p.s - 4 && r.s < p.s + 305;
      if (!rm.rig.root.visible) continue;
      const rx = roadCenterX(r.s, this.trackIdx) + r.offset;
      const ry = groundHeightAt(rx, r.s, this.trackIdx);
      const ryaw = -Math.atan(roadTangentX(r.s, this.trackIdx));
      rm.rig.root.position.set(rx, ry, -r.s);
      rm.rig.root.rotation.y = ryaw;
      rm.rig.rig.rotation.z = Math.sin(t * 2.5 + r.s * 0.1) * 0.18;
      for (const w of rm.rig.wheels) w.rotation.x -= r.speed * dt * 1.3;
    }

    // 4. Spin & Bob Golden Coins (hide collected ones)
    for (let i = 0; i < this.layout.coins.length; i++) {
      const c = this.layout.coins[i];
      if (c.collected) {
        this.coinDummy.position.set(0, -999, 0);
        this.coinDummy.scale.set(0.0001, 0.0001, 0.0001);
      } else {
        const cp = this.world.coinPositions[i];
        this.coinDummy.position.set(cp.x, cp.y + Math.sin(t * 3.4 + i) * 0.18, cp.z);
        this.coinDummy.rotation.set(0, t * 2.8 + i * 0.4, 0);
        this.coinDummy.scale.set(1, 1, 1);
      }
      this.coinDummy.updateMatrix();
      this.world.coinInst.setMatrixAt(i, this.coinDummy.matrix);
    }
    this.world.coinInst.instanceMatrix.needsUpdate = true;

    // Move directional light target with player for crisp shadows
    this.sunLight.position.set(p.x + 48, p.y + 72, -p.s + 26);
    this.sunLight.target.position.set(p.x, p.y, -p.s - 20);

    // 6. Camera Framing
    if (this.mode === 'title') {
      // Frame the rider in the space between the title and the course selector.
      const phone = this.camera.aspect < 0.9;
      const d = phone ? 6.7 : 5.9;
      const side = phone ? 0.46 : 1.6;
      this.camera.position.set(p.x + side - tangent*d, p.y + 2.15, -p.s + d);
      this.camera.lookAt(p.x + side + tangent*24, p.y - 24*track.slope, -p.s - 24);
      this.camera.fov = 60;
      const w = window.innerWidth, h = window.innerHeight;
      const bottom = this.el.trackList.parentElement.getBoundingClientRect().top;
      this.camera.setViewOffset(w, h, 0, Math.max(0, h*.76 - bottom + 12), w, h);
      this.camera.updateProjectionMatrix();
    } else {
      if (this.camera.view?.enabled) this.camera.clearViewOffset();
      // Elevated panoramic downhill chase camera — skater cleanly in lower third, full view of road, cars & off-road hills!
      const boosting = this.keys.turbo && p.nitro > 4;
      const targetFov = boosting ? 72 : 62 + Math.min(6, (p.speed - 25) * 0.18);
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
      this.camera.updateProjectionMatrix();

      const camDist = boosting ? 7.2 : 6.4;
      const camHeight = (this.camera.aspect < .85 ? 2.85 : 3.25) + p.heightAboveGround * 0.35;
      const desiredCamX = p.x - tangent * 2.2;
      const desiredCamY = p.y + camHeight;
      const desiredCamZ = -p.s + camDist;

      this.camera.position.x += (desiredCamX - this.camera.position.x) * Math.min(1, 7.5 * dt);
      this.camera.position.y += (desiredCamY - this.camera.position.y) * Math.min(1, 6.5 * dt);
      this.camera.position.z += (desiredCamZ - this.camera.position.z) * Math.min(1, 10 * dt);

      const lookAheadS = p.s + 32;
      const lookX = p.x * 0.65 + (roadCenterX(lookAheadS, this.trackIdx) + p.offset) * 0.35;
      const lookY = groundHeightAt(lookX, lookAheadS, this.trackIdx) + 1.8;
      this.camera.lookAt(lookX, lookY, -lookAheadS);
    }

    // Animate Ocean Shimmer + Keep Sky Dome, Bay Horizon & Sun Anchored to Camera

    this.world.waterTex.offset.y = (t * 0.015) % 1;
    this.world.skyDome.position.copy(this.camera.position);
    if (this.world.horizonGroup) {
      this.world.horizonGroup.position.set(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z
      );
    }
    this.world.sunSprite.position.set(
      this.camera.position.x + track.sunPos[0] * 3.2,
      this.camera.position.y + track.sunPos[1] * 2.2,
      this.camera.position.z + track.sunPos[2] * 3.5
    );

    this.world.updateScenery(p.s, dt, this.camera.position);
    this.particles.update(dt);
  }

  _updateHud() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    const track = this.layout.track;
    const kmh = Math.round(p.speed * 3.2);

    this.el.hudPlace.textContent = this.playStyle === 'freeroam' ? '∞' : `${this._computePlace()} / ${this.layout.rivals.length + 1}`;
    this.el.hudSpeed.textContent = String(kmh);
    this.el.hudCoins.textContent = String(p.runCoins);
    this.el.hudScore.textContent = String(Math.round(p.score));
    this.el.hudNitroFill.style.width = `${Math.round(p.nitro)}%`;
    this.el.hudProgressFill.style.width = `${Math.min(100, Math.max(0, (p.s / track.length) * 100)).toFixed(1)}%`;

    // Off-road exploration badge & directional return compass!
    const distFromRoad = Math.max(0, Math.round(Math.abs(p.offset) - (ROAD_HALF_WIDTH + SIDEWALK_WIDTH)));
    if (p.surface === 'shortcut') {
      this.el.hudSurfaceBadge.hidden = false;
      this.el.hudSurfaceBadge.className = 'surface-badge shortcut';
      this.el.hudSurfaceBadge.textContent = 'СРЕЗКА · БОНУС СКОРОСТИ!';
      this.el.hudCompass.hidden = true;
    } else if (p.surface === 'offroad') {
      this.el.hudSurfaceBadge.hidden = false;
      this.el.hudSurfaceBadge.className = 'surface-badge offroad';
      this.el.hudSurfaceBadge.textContent = `ВНЕ ТРАССЫ · ${distFromRoad} м`;
      this.el.hudCompass.hidden = false;
      this.el.hudCompass.textContent = p.offset > 0 ? '← Трасса слева' : 'Трасса справа →';
    } else if (p.surface === 'sidewalk') {
      this.el.hudSurfaceBadge.hidden = false;
      this.el.hudSurfaceBadge.className = 'surface-badge sidewalk';
      this.el.hudSurfaceBadge.textContent = 'ТРОТУАР · СЪЕЗД ОТКРЫТ';
      this.el.hudCompass.hidden = true;
    } else {
      this.el.hudSurfaceBadge.hidden = true;
      this.el.hudCompass.hidden = true;
    }
  }

  _exposeDebugState() {
    window.__SKATE_RUSH__ = {
      mode: this.mode,
      playStyle: this.playStyle,
      trackIdx: this.trackIdx,
      trackId: this.layout.track.id,
      s: Number(this.player.s.toFixed(1)),
      offset: Number(this.player.offset.toFixed(1)),
      surface: this.player.surface,
      speedKmh: Math.round(this.player.speed * 3.2),
      coins: this.player.runCoins,
      score: Math.round(this.player.score),
      vehicleCount: this.vehicleMeshes.length,
      skaterHeight: SKATER_DIMS.crouchHeight,
      taxiDims: VEHICLE_BY_ID.taxi,
      busDims: VEHICLE_BY_ID.bus,
      isSoftwareGl: this.isSoftwareGl,
    };
  }

  _renderFrame() {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _startLoop() {
    let last = performance.now();

    const afterDraw = (next) => {
      if (!this.isSoftwareGl) {
        requestAnimationFrame(next);
        return;
      }
      const gl = this.renderer.getContext();
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const wait = () => {
        if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
          setTimeout(wait, 16);
        } else {
          gl.deleteSync(sync);
          setTimeout(() => requestAnimationFrame(next), 80);
        }
      };
      setTimeout(wait, 16);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - last) * 0.001));
      last = now;

      if (this.mode === 'title') {
        this._updateTitleShowcase(dt);
        this._syncEntitiesTo3D(dt);
      } else if (this.mode === 'playing') {
        this._updateGameplay(dt);
        this._syncEntitiesTo3D(dt);
        this._updateHud();
      }

      this._exposeDebugState();
      this._renderFrame();
      afterDraw(tick);
    };

    requestAnimationFrame(tick);
  }
}

new SkateRushGame();
