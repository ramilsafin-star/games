// 3D «Гонки бобрят»: острова с мягкими берегами, вода с бликами, дорога, кучи брёвнышек, мостики,
// бобрята в кепках с брёвнышками на спине, ворота, финиш с почтовым ящиком, утки и лодочки.
// Клетка гонки (x, y) — это мир (x, 0, −y).
import * as T from "../vendor/three/three.module.min.js?v=6ce5cfe1";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=6ce5cfe1";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=6ce5cfe1";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=6ce5cfe1";
import { polish } from "./gfx.js?v=6ce5cfe1";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=6ce5cfe1";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=6ce5cfe1";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=6ce5cfe1";
import { shoreField, landHeight } from "./race.js?v=6ce5cfe1";
import { beaver, timber, timberAssets } from "./postal-model.js?v=courier-relief-1";
import { riverScenery, animateScenery } from "./river-scenery.js?v=postal261212";

const pie = Math.PI;
const clamp = T.MathUtils.clamp;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const W3 = (x, y, h = 0) => new T.Vector3(x, h, -y);

export const THEMES = {
  meadow: { sky: ["#5fc8ff", "#d6f4ff"], water: ["#0a6c85", "#22c8bd"], grass: "#65952f", grass2: "#84b944", sand: "#c5a672", road: "#be8752", trees: ["#347947", "#4e9846", "#68ae48"], flowers: ["#ff6fa8", "#ffd23f", "#ffffff", "#b47cff"] },
  lake: { sky: ["#7fb8ff", "#e8f4ff"], water: ["#2f7fe0", "#6fc8ff"], grass: "#5fc86a", grass2: "#8fdc7a", sand: "#f6dca0", road: "#d4a266", trees: ["#2fa04c", "#3fbf5a", "#1f8a4c"], flowers: ["#ffffff", "#ffd23f", "#7fb8ff"] },
  sunset: { sky: ["#ff9f7a", "#ffe0c0"], water: ["#4f6fd8", "#ff9fb0"], grass: "#9fd05a", grass2: "#c8e06a", sand: "#ffd8a0", road: "#d8965e", trees: ["#ff8f3f", "#ffb02e", "#e8452f"], flowers: ["#ff5f5f", "#ffd23f", "#ff9f3f"] },
  lilies: { sky: ["#8fd8ff", "#f0fff4"], water: ["#1fa08a", "#5fe0c0"], grass: "#7fdc6a", grass2: "#a8e88a", sand: "#f0e6b0", road: "#d9b070", trees: ["#5bd46d", "#7fdc6a", "#3fbf5a"], flowers: ["#ff8fd0", "#ffffff", "#ffd23f"] },
  islands: { sky: ["#3fb4ff", "#e0f8ff"], water: ["#1f8fe8", "#4fe0f0"], grass: "#5fd06a", grass2: "#8fe07a", sand: "#fff0c0", road: "#e0b878", trees: ["#2fa04c", "#3fbf5a", "#5bd46d"], flowers: ["#ff6fa8", "#ffd23f", "#ffffff"], palms: true },
};
export const CAPS = ["#c93531", "#3f8cff", "#ff5fa8", "#3fdc7a"];

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const glowTex = canvasTexture(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
});
const glowSprite = (color, size, opacity = 0.9) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
};
const bridgeShadow = canvasTexture(64, 64, (ctx) => {
  const edge = ctx.createRadialGradient(32, 32, 10, 32, 32, 31);
  edge.addColorStop(0, "rgba(10,48,55,.52)");
  edge.addColorStop(.63, "rgba(12,65,57,.31)");
  edge.addColorStop(1, "rgba(23,87,73,0)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 64, 64);
});
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const label = (text, bg, fg, w = 256, h = 64) => {
  // Ширина по длине текста — длинные подписи не обрезаются
  const m = document.createElement("canvas").getContext("2d");
  m.font = `900 ${Math.round(h * 0.55)}px system-ui, sans-serif`;
  w = Math.max(w, Math.ceil(m.measureText(text).width + h * 0.9));
  const tex = canvasTexture(w, h, (x) => {
    x.fillStyle = bg;
    x.beginPath();
    x.roundRect(4, 4, w - 8, h - 8, 20);
    x.fill();
    x.fillStyle = fg;
    x.font = `900 ${Math.round(h * 0.55)}px system-ui, sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(text, w / 2, h / 2 + 2);
  });
  tex.userData.aspect = w / h;
  return tex;
};

const { beam, beamMats, rope, ropeMaterial } = timberAssets();
const log = () => {
  const g = new T.Group();
  timber(g);
  return g;
};

function resources(root) {
  const found = new Set();
  root.traverse((o) => {
    if (o.geometry) found.add(o.geometry);
    if (o.isInstancedMesh) found.add(o);
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) if (mat) {
      found.add(mat);
      if (mat.map) found.add(mat.map);
    }
  });
  return found;
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();
    this.scene.fog = new T.Fog(0xd6f4ff, 22, 111);
    this.camera = new T.PerspectiveCamera(56, 1, 0.1, 190);
    this.hemi = new T.HemisphereLight(0xe4f6ff, 0xb0875a, 1.08);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffdca9, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
    this.sun.shadow.bias = -0.00045;
    this.sun.shadow.normalBias = 0.033;
    const rim = new T.DirectionalLight(0xa6eaff, 0.55);
    rim.position.set(7, 5, -12);
    this.scene.add(rim);
    this.scene.add(this.sun, this.sun.target);
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.30, 0.45, 1.12);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer, { vibrance: 0.20, contrast: 0.07, vignette: 0.13, sharpen: 0.14 });
    this.glow = { on: true, slow: 0, seen: 0 };
    this.trackGroup = new T.Group();
    this.scene.add(this.trackGroup);
    this.makeParticles();
    this.cam = { p: new T.Vector3(11, 8, 6), look: new T.Vector3(11, 0, -4), init: false };
    this.resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    new ResizeObserver(this.resize).observe(canvas);
    this.resize();
    this.onFrame = null;
    this.last = 0;
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }
  tween(seconds, update) {
    return new Promise((done) => this.tweens.push({ at: this.time, dur: this.motion.matches ? seconds * 0.5 : seconds, update, done }));
  }
  // ---------- Трасса ----------
  setRace(race, caps) {
    const G = this.trackGroup;
    const previous = resources(G);
    this.coast?.dispose();
    this.scene.background?.dispose();
    G.clear();
    this.buoys = [];
    this.fans = [];
    this.cheer = 0;
    this.tweens.length = 0;
    this.race = race;
    const def = race.def,
      M = race.map;
    const th = THEMES[def.theme] || THEMES.meadow;
    this.theme = th;
    const R = rng(def.h * 31 + def.w);
    this.scene.background = canvasTexture(4, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, th.sky[0]);
      g.addColorStop(0.55, th.sky[0]);
      g.addColorStop(1, th.sky[1]);
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
    this.scene.fog.color.set(th.sky[1]);
    const shore = shoreField(def, M);
    this.shoreAt=shore;
    this.printPool.forEach(p=>{p.life=0;});
    this.prints.visible=false;
    const res = 4, pad = 2;
    const GW = (def.w + pad * 2) * res + 1, GH = (def.h + pad * 2) * res + 1;
    const mask = new Uint8Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      mask[j * GW + i] = Math.round(shore(i / res - pad, j / res - pad) * 255);
    }
    const coast = new T.DataTexture(mask, GW, GH, T.RedFormat);
    coast.minFilter = coast.magFilter = T.LinearFilter;
    coast.unpackAlignment = 1;
    coast.needsUpdate = true;
    this.coast = coast;
    // The bathymetry is derived from the exact same shore field as the land mesh.
    // Narrow, moving foam follows the waterline instead of being painted on the track.
    const water = new T.Mesh(
      new T.PlaneGeometry(330, 330),
      new T.ShaderMaterial({
        uniforms: {
          time: { value: 0 }, coast: { value: coast },
          extent: { value: new T.Vector2(def.w + pad * 2, def.h + pad * 2) },
          deep: { value: new T.Color(th.water[0]) }, shallow: { value: new T.Color(th.water[1]) },
          fogColor: { value: new T.Color(th.sky[1]) },
        },
        vertexShader: `varying vec3 wp; void main(){
          vec4 w = modelMatrix * vec4(position,1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
        fragmentShader: `uniform float time; uniform sampler2D coast; uniform vec2 extent;
          uniform vec3 deep, shallow, fogColor; varying vec3 wp;
          void main(){
            vec2 p = wp.xz, uv = (vec2(p.x,-p.y)+2.)/extent;
            float land = texture2D(coast, clamp(uv, 0., 1.)).r;
            land *= step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
            float a = sin(p.x*1.22+p.y*.63+time*1.47);
            float b = sin(p.x*.96-p.y*1.41+time*1.57);
            float ripple = sin(p.y*6.2 + p.x*.91 + a*1.45 + time*2.7);
            float drift = sin(p.x*6.9 - p.y*2.7 + b*3.1 + sin(p.y*2.1)*.52 - time*.9);
            float caustic = smoothstep(.58,.93, a*b*.80+ripple*.29) * .19;
            vec3 c = mix(deep, shallow, .18 + .19*a + .16*b + .51*smoothstep(.03,.51,land) + caustic);
            vec3 V = normalize(cameraPosition - wp);
            vec3 N = normalize(vec3(.084*(a+b), 1., .053*(b+ripple)));
            float fresnel = pow(1.0-max(dot(V,N),0.),4.);
            c = mix(c,fogColor,fresnel*.47);
            vec3 L = normalize(vec3(-.69,.55,.72));
            float gleam = pow(max(dot(normalize(V+L),N),0.),32.);
            float seams = smoothstep(.72,.99,ripple)*smoothstep(.06,.9,drift);
            float gloss = (seams*.12 + gleam*.12) * (.37 + .63*smoothstep(.09,.45,abs(a*b)));
            float edge = 1.0-smoothstep(.020,.062,abs(land-.508+(ripple+b)*.010));
            float broken = smoothstep(-.75,.48, .70*sin(p.x*14.+b*2.1)+.46*sin(p.y*17.-time*2.9));
            float foam = edge * broken * .67;
            c += vec3(.38, .72, .76)*gloss;
            c = mix(c,vec3(.70,.97,1.),foam);
            c = mix(c, vec3(.12,.67,.67), smoothstep(.16,.38,land) * (1.-smoothstep(.42,.53,land))*.29);
            c = mix(c, fogColor, smoothstep(25.,112.,length(cameraPosition-wp))*.73);
            gl_FragColor = vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    water.rotation.x = -pie / 2;
    water.position.set(def.w / 2, -0.02, -def.h / 2);
    G.add(water);
    this.water = water;
    const pos = [],
      col = [],
      idx = [];
    const c = new T.Color(),
      cg = new T.Color(th.grass),
      cg2 = new T.Color(th.grass2),
      cs = new T.Color(th.sand),
      stone = new T.Color("#7a7569"),
      cr = new T.Color(th.road),
      cr2 = new T.Color();
    for (let gy = 0; gy < GH; gy++)
      for (let gx = 0; gx < GW; gx++) {
        const x = gx / res - pad,
          y = gy / res - pad;
        const v = shore(x, y),
          h = landHeight(v) + (v > 0.97 ? Math.sin(x * 1.3) * Math.cos(y * 1.1) * 0.05 : 0);
        pos.push(x, h, -y);
        const rd = M.road.nearest(x, y).d;
        // Трава, по середине — утоптанная дорожка, у воды — песок; переходы мягкие
        c.copy(cg).lerp(cg2, 0.45 + 0.24 * Math.sin(x * 0.8 + y * 1.3) + 0.12 * Math.cos(x * 4.1 - y * 3.2));
        c.lerp(cr2.copy(cr).multiplyScalar(0.94 + 0.06 * Math.sin(x * 5 + y * 3)), 1 - T.MathUtils.smoothstep(rd, 0.51, 1.12));
        c.lerp(cs, 1 - T.MathUtils.smoothstep(v, 0.66, 0.85));
        c.lerp(stone, (1 - T.MathUtils.smoothstep(v, 0.58, 0.68)) * (0.50 + 0.31 * Math.sin(x * 16.2 - y * 8.3)));
        col.push(c.r, c.g, c.b);
      }
    for (let gy = 0; gy < GH - 1; gy++)
      for (let gx = 0; gx < GW - 1; gx++) {
        const a = gy * GW + gx;
        idx.push(a, a + 1, a + GW, a + 1, a + GW + 1, a + GW); // против часовой сверху — лицом к небу
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const groundMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
    groundMat.onBeforeCompile = (shader) => {
      shader.vertexShader = "varying vec3 turfPosition;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n turfPosition = position;");
      shader.fragmentShader = "varying vec3 turfPosition;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        vec2 st = turfPosition.xz;
        float speck = fract(sin(dot(floor(st * 121.), vec2(127.1,311.7))) * 43758.5453);
        float grove = sin(st.x*14.2 + st.y*31.7) * cos(st.y*13.9-st.x*17.4);
        diffuseColor.rgb *= (.93 + .14*speck + .055*grove);
        diffuseColor.rgb += max(0., speck - .96) * .16;
      `);
    };
    const ground = new T.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    G.add(ground);
    this.scenery = riverScenery(G, def, M, th, shore, R);
    this.decorate(def, M, th, R);
    // Ворота: арка на дороге и буйки поперёк воды
    for (const gy of def.gates) G.add(this.gate(def, M, gy, "#ffc533"));
    G.add(this.gate(def, M, def.finish, "#ff4f6d", true));
    // Кучи брёвнышек
    this.piles = race.piles.map((p) => {
      const g = new T.Group();
      for (let k = 0; k < 3; k++) {
        const l = log();
        l.position.set(0, 0.11 + Math.floor(k / 2) * 0.2, (k % 2) * 0.22 - 0.11 + (k === 2 ? 0.11 : 0));
        l.rotation.y = 0.3;
        g.add(l);
      }
      const halo = glowSprite("#ffe066", 1.4, 0.45);
      halo.position.y = 0.3;
      g.add(halo);
      g.position.copy(W3(p.x, p.y, 0.3));
      g.traverse((o) => o.isMesh && (o.castShadow = true));
      G.add(g);
      return { g, p, shown: true };
    });
    // One instanced bridge kit serves every playable cell, including shared shortcuts.
    this.bridgeKeys = new Set();
    const capacity = M.W * M.H;
    this.bridgeMesh = new T.InstancedMesh(beam, beamMats, capacity * 3);
    this.bridgeRope = new T.InstancedMesh(rope, ropeMaterial, capacity * 6);
    this.bridgePosts = new T.InstancedMesh(beam, beamMats, capacity * 2);
    // Faint contact shadows under the timber show the gap between the bridge and water.
    // The entire race uses one transparent instanced batch and no new collision geometry.
    this.bridgeShade = new T.InstancedMesh(new T.PlaneGeometry(1.48, 1.24).rotateX(-pie / 2),
      new T.MeshBasicMaterial({ map: bridgeShadow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), capacity);
    this.bridgeShade.name = "Soft water contact under log bridges";
    this.bridgeShade.count = 0;
    this.bridgeShade.frustumCulled = false;
    this.bridgeShade.renderOrder = 1;
    G.add(this.bridgeShade);
    this.bridgeTimbers = ["#dbb387", "#ffe4be", "#c89f80", "#eac293"].map((c) => new T.Color(c));
    for (const m of [this.bridgeMesh, this.bridgeRope, this.bridgePosts]) {
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      G.add(m);
    }
    this.bridgeAnim = [];
    // Призрачные мостики
    this.ghost = new T.InstancedMesh(new RoundedBoxGeometry(0.92, 0.08, 0.92, 2, 0.04), new T.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false }), 16);
    this.ghost.count = 0;
    this.ghost.frustumCulled = false;
    for (let i = 0; i < 16; i++) this.ghost.setColorAt(i, new T.Color("#7dff9a"));
    G.add(this.ghost);
    this.ghostLabel = new T.Sprite(new T.SpriteMaterial({ map: label("", "#fff", "#000"), transparent: true, depthTest: false }));
    this.ghostLabel.scale.set(2.4, 0.6, 1);
    this.ghostLabel.renderOrder = 20;
    this.ghostLabel.visible = false;
    G.add(this.ghostLabel);
    this.ghostText = "";
    // Бобрята
    this.racers = race.racers.map((r, i) => {
      const b = beaver(caps[i]);
      b.group.position.copy(W3(r.x, r.y));
      G.add(b.group);
      if (!r.bot) {
        const badge = new T.Mesh(new T.TorusGeometry(.35, .033, 8, 32),
          new T.MeshBasicMaterial({ color: "#ffe09c", transparent: true, opacity: 0.78, depthWrite: false }));
        badge.rotation.x = -pie / 2;
        badge.position.y = .022;
        b.group.add(badge);
        b.badge = badge;
      } else {
        const name = new T.Sprite(new T.SpriteMaterial({ map: label(r.name, caps[i], "#ffffff", 192, 56), depthTest: false, transparent: true }));
        name.scale.set(0.3 * name.material.map.userData.aspect, 0.3, 1);
        name.position.y = 1.78 + (i % 3) * 0.25; // таблички на разной высоте — не слипаются
        name.renderOrder = 10;
        b.group.add(name);
        b.name = name;
      }
      return { ...b, run: i * 1.97, shown: -1 };
    });
    const current = resources(G);
    for (const asset of previous) if (!current.has(asset)) asset.dispose();
    this.cam.init = false;
    this.cam.bridgeView = 0;
  }
  gate(def, M, gy, color, finish) {
    const g = new T.Group();
    const [rx] = this.roadXAt(gy);
    // Арка над дорогой
    const white = glossy("#ffffff");
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 2.6, 10), white);
      post.position.copy(W3(rx + s * 1.9, gy, 1.3));
      g.add(post);
    }
    const bar = new T.Mesh(new RoundedBoxGeometry(4.2, 0.5, 0.2, 2, 0.08), new T.MeshStandardMaterial({ color, roughness: 0.5 }));
    bar.position.copy(W3(rx, gy, 2.6));
    g.add(bar);
    const plate = new T.Mesh(new T.PlaneGeometry(3.6, 0.42), new T.MeshBasicMaterial({ map: label(finish ? "ФИНИШ" : "ВОРОТА", color, "#ffffff", 256, 40), transparent: true }));
    plate.position.copy(W3(rx, gy, 2.6)).add(new T.Vector3(0, 0, 0.11));
    g.add(plate);
    // Буйки поперёк всей реки — эти ворота не обойти
    const buoyCols = finish ? ["#ff4f6d", "#ffffff"] : ["#ffc533", "#ff8f3f"];
    for (let x = 0.5; x < def.w; x += 1.4) {
      if (M.isLand(Math.floor(x), Math.floor(gy))) continue;
      const b = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), glossy(buoyCols[Math.round(x) % 2]));
      b.position.copy(W3(x, gy, 0.05));
      b.userData.bob = x;
      g.add(b);
      this.buoys = this.buoys || [];
      this.buoys.push(b);
    }
    if (finish) {
      const chk = new T.Mesh(
        new T.PlaneGeometry(3.8, 0.6),
        new T.MeshBasicMaterial({
          map: canvasTexture(64, 10, (c) => {
            for (let i = 0; i < 13; i++)
              for (let j = 0; j < 2; j++) {
                c.fillStyle = (i + j) % 2 ? "#222" : "#fff";
                c.fillRect(i * 5, j * 5, 5, 5);
              }
          }),
        }),
      );
      chk.rotation.x = -pie / 2;
      chk.position.copy(W3(rx, gy, 0.38));
      g.add(chk);
      // Почтовый ящик и друзья-получатели
      const box = new T.Group();
      const bx = new T.Mesh(new RoundedBoxGeometry(0.6, 0.7, 0.5, 2, 0.12), glossy("#3f6bff"));
      bx.position.y = 1.3;
      box.add(bx);
      const leg = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 1, 8), matte("#555"));
      leg.position.y = 0.5;
      box.add(leg);
      box.position.copy(W3(rx + 3.2, gy + 2.5, 0.3));
      g.add(box);
      this.fans = [];
      for (let k = 0; k < 3; k++) {
        const f = beaver(["#ffd23f", "#b47cff", "#7fe8ff"][k], { fan: true });
        f.logs.forEach((l) => (l.visible = false));
        f.group.position.copy(W3(rx - 3 + k * 1.2 + (k > 1 ? 4.6 : 0), gy + 2.2 + (k % 2) * 0.6, 0.3));
        f.group.rotation.y = pie;
        g.add(f.group);
        this.fans.push(f);
      }
    }
    return g;
  }
  roadXAt(y) {
    // Точка дороги на высоте y (первая по ходу)
    const road = this.race.map.road;
    let best = null;
    for (let s = 0; s <= road.len; s += 0.25) {
      const p = road.at(s);
      if (Math.abs(p[1] - y) < 0.2 && (!best || Math.abs(p[1] - y) < Math.abs(best[1] - y))) best = p;
    }
    return best || [11, y];
  }
  decorate(def, M, th, R) {
    const G = this.trackGroup;
    // Камыши у берега
    const reed = new T.ConeGeometry(0.04, 0.9, 5);
    reed.translate(0, 0.45, 0);
    const reeds = new T.InstancedMesh(reed, matte("#5fa84a"), 500);
    const d = new T.Object3D();
    let n = 0;
    for (let k = 0; k < 2500 && n < 500; k++) {
      const x = R() * def.w,
        y = R() * def.h;
      const i = Math.floor(x),
        j = Math.floor(y);
      if (M.isLand(i, j) || !(M.isLand(i + 1, j) || M.isLand(i - 1, j) || M.isLand(i, j + 1) || M.isLand(i, j - 1))) continue;
      if (M.road.nearest(x, y).d < 2.2) continue;
      d.position.copy(W3(x, y, -0.2));
      d.rotation.set((R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4);
      d.scale.setScalar(0.7 + R() * 0.6);
      d.updateMatrix();
      reeds.setMatrixAt(n++, d.matrix);
    }
    reeds.count = n;
    G.add(reeds);
    // Кувшинки на воде
    const lilyCount = def.theme === "lilies" ? 160 : 50;
    const lilies = new T.InstancedMesh(new T.CircleGeometry(0.35, 14, 0.3, pie * 2 - 0.6), matte("#3fbf5a", { side: T.DoubleSide }), lilyCount);
    n = 0;
    for (let k = 0; k < 3000 && n < lilyCount; k++) {
      const x = R() * def.w,
        y = R() * def.h;
      if (M.isLand(Math.floor(x), Math.floor(y)) || M.road.nearest(x, y).d < 2.4) continue;
      d.position.copy(W3(x, y, 0.01));
      d.rotation.set(-pie / 2, 0, R() * 6);
      d.scale.setScalar(0.7 + R() * 0.7);
      d.updateMatrix();
      lilies.setMatrixAt(n++, d.matrix);
    }
    lilies.count = n;
    G.add(lilies);
    // Цветки на кувшинках
    for (let k = 0; k < (def.theme === "lilies" ? 30 : 8); k++) {
      const x = R() * def.w,
        y = R() * def.h;
      if (M.isLand(Math.floor(x), Math.floor(y))) continue;
      const fl = new T.Mesh(new T.ConeGeometry(0.16, 0.2, 8), matte("#ff9fd0"));
      fl.position.copy(W3(x, y, 0.1));
      G.add(fl);
    }
    // Утки плавают кругами
    this.ducks = [];
    for (let k = 0; k < 6; k++) {
      let x, y, tries = 0;
      do {
        x = 2 + R() * (def.w - 4);
        y = 4 + R() * (def.h - 8);
      } while ((M.isLand(Math.floor(x), Math.floor(y)) || M.road.nearest(x, y).d < 3) && tries++ < 40);
      const duck = new T.Group();
      const body = new T.Mesh(new T.SphereGeometry(0.22, 14, 10), matte("#ffd23f"));
      body.scale.set(1, 0.8, 1.3);
      duck.add(body);
      const head = new T.Mesh(new T.SphereGeometry(0.13, 12, 8), matte("#ffd23f"));
      head.position.set(0, 0.22, -0.22);
      duck.add(head);
      const beak = new T.Mesh(new T.ConeGeometry(0.05, 0.12, 8), matte("#ff8f1f"));
      beak.rotation.x = -pie / 2;
      beak.position.set(0, 0.2, -0.38);
      duck.add(beak);
      duck.userData = { cx: x, cy: y, r: 0.8 + R(), ph: R() * 6 };
      G.add(duck);
      this.ducks.push(duck);
    }
    // Puffy cloud banks with enough height for the low chase camera to see the skyline.
    this.clouds = [];
    const cloudGeo = new T.SphereGeometry(1, 15, 11);
    const cloudMat = new T.MeshStandardMaterial({ color: "#fff7e6", roughness: 1, emissive: "#a9c5e1", emissiveIntensity: .34 });
    for (let k = 0; k < 15; k++) {
      const c = new T.Group();
      for (let p = 0; p < 5; p++) {
        const s = new T.Mesh(cloudGeo, cloudMat);
        s.position.set(p * 1.49 - 2.88, Math.sin(p * 1.35) * .62, (R() - .5) * 1.4);
        const size = .94 + R();
        s.scale.set(size * 1.51, size * .82, size * 1.05);
        c.add(s);
      }
      c.position.copy(W3(-32 + R() * 85, 22 + R() * (def.h + 77), 10 + R() * 14));
      G.add(c);
      this.clouds.push(c);
    }
  }
  // ---------- События ----------
  placePlank(i, j, a) {
    const k = i + "," + j;
    if (this.bridgeKeys.has(k)) return;
    this.bridgeKeys.add(k);
    const center = W3(i + 0.5, j + 0.5, 0.055);
    // Cardinal alignment keeps every corner of the actual solid cell readable.
    const angle = Math.round(a / (pie / 2)) * (pie / 2);
    const along = new T.Vector3(Math.sin(angle), 0, -Math.cos(angle));
    const across = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    for (let q = 0; q < 3; q++) {
      const idx = this.bridgeMesh.count++;
      const color = this.bridgeTimbers[T.MathUtils.euclideanModulo(q + i + j, this.bridgeTimbers.length)];
      this.bridgeMesh.setColorAt(idx, color);
      const pos = center.clone().addScaledVector(along, (q - 1) * 0.325);
      const ties = [];
      for (const side of [-1, 1]) ties.push({ idx: this.bridgeRope.count++, side });
      this.bridgeAnim.push({ idx, pos, across, ties, rot: -angle, t: -.07 * q, kicked: false });
    }
    if ((i + j) % 2 === 0) for (const side of [-1, 1]) {
      const d = this.dummy;
      d.position.copy(center).addScaledVector(across, side * .505);
      d.position.y -= .107;
      d.rotation.set(0, 0, pie / 2);
      d.scale.set(.74, .66, .66);
      d.updateMatrix();
      this.bridgePosts.setMatrixAt(this.bridgePosts.count++, d.matrix);
      this.bridgePosts.instanceMatrix.needsUpdate = true;
    }
    const shade = this.dummy;
    shade.position.copy(center);
    shade.position.y = .022;
    shade.rotation.set(0, -angle, 0);
    shade.scale.set(1, 1, 1);
    shade.updateMatrix();
    this.bridgeShade.setMatrixAt(this.bridgeShade.count++, shade.matrix);
    this.bridgeShade.instanceMatrix.needsUpdate = true;
    this.bridgeMesh.instanceColor.needsUpdate = true;
    this.waterRing(center, .67);
    this.splash([i + 0.5, j + 0.5], this.motion.matches ? 3 : 10, "#e1fbfa");
  }
  pick(r) {
    const v = this.racers[r.i];
    v.pop = 1;
    this.burst(v.group.position.clone().add(new T.Vector3(0, 1, 0)), 12, ["#ffe066", "#ffffff", "#c98b55"], 2.5);
  }
  splash(at, count, color = this.theme.water[1]) {
    this.puff(W3(at[0], at[1], 0.1), count, color);
  }
  fall(r) {
    this.splash([r.x, r.y], 18);
    this.puff(W3(r.x, r.y, 0.1), 10, "#ffffff");
    this.waterRing(W3(r.x, r.y), 1.02);
  }
  celebrate(r) {
    const p = this.racers[r.i].group.position;
    this.confetti(p.clone().add(new T.Vector3(0, 1.5, 0)));
    this.cheer = this.time;
  }
  // Призрачные мостики перед игроком
  showPreview(pv) {
    const g = this.ghost;
    if (!pv || !pv.cells.length) {
      g.count = 0;
      this.ghostLabel.visible = false;
      return;
    }
    const d = new T.Object3D();
    pv.cells.forEach(([i, j], k) => {
      d.position.copy(W3(i + 0.5, j + 0.5, 0.05 + Math.sin(this.time * 4 + k) * 0.02));
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(1);
      d.updateMatrix();
      g.setMatrixAt(k, d.matrix);
      g.setColorAt(k, new T.Color(k < pv.have ? "#7dff9a" : "#ff6f8f"));
    });
    g.count = pv.cells.length;
    g.instanceMatrix.needsUpdate = true;
    g.instanceColor.needsUpdate = true;
    g.material.opacity = 0.45 + Math.sin(this.time * 6) * 0.15;
    const enough = pv.have >= pv.need && pv.reach;
    const text = enough ? `✔ хватит! останется ${pv.have - pv.need}` : `нужно ${pv.need}, есть ${pv.have}`;
    if (text !== this.ghostText) {
      this.ghostText = text;
      this.ghostLabel.material.map?.dispose();
      this.ghostLabel.material.map = label(text, enough ? "#3fdc7a" : "#ff6f8f", "#ffffff", 128, 64);
      this.ghostLabel.material.needsUpdate = true;
      this.ghostLabel.scale.set(0.39 * this.ghostLabel.material.map.userData.aspect, 0.39, 1);
    }
    const last = pv.cells[Math.min(pv.cells.length - 1, 2)];
    this.ghostLabel.position.copy(W3(last[0] + 0.5, last[1] + 0.5, .76));
    this.ghostLabel.visible = true;
  }
  // ---------- Кадр ----------
  sync(race, dt, mode) {
    const t = this.time, reduced = this.motion.matches, calm = reduced ? 0.32 : 1;
    const title = mode === "title";
    const me = race.racers.find((r) => !r.bot) || race.racers[0];
    const walk = this.walkVector ||= new T.Vector3();
    race.racers.forEach((r, i) => {
      const v = this.racers[i];
      if (!v) return;
      const [ci, cj] = race.map.cell(r.x, r.y);
      const onBridge = race.bridged(ci, cj) && !race.map.isLand(ci, cj);
      let h = onBridge ? 0.185 : 0.30;
      if (r.state === "fall") h = 0.16 - Math.sin(Math.min(1, (1.1 - r.fall) * 1.5) * pie / 2) * 0.79;
      const titleX = me.x + (i === 0 ? 1.14 : i === 1 ? -.23 : 2.32 + (i - 2) * 1.02);
      const titleY = me.y + (i === 0 ? .08 : i === 1 ? .69 : .52 + (i - 2) * 1.06);
      walk.set(title ? titleX : r.x, h, -(title ? titleY : r.y));
      if (!this.cam.init) v.group.position.copy(walk);
      else v.group.position.lerp(walk, 1 - Math.exp(-dt * 22));
      v.group.scale.setScalar(title && i === 0 ? 1.29 : 1);
      const a = title ? 3.03 + i * .19 : r.done ? -2.60 : -r.a;
      if (this.cam.init) v.group.rotation.y += Math.atan2(Math.sin(a - v.group.rotation.y), Math.cos(a - v.group.rotation.y)) * (1 - Math.exp(-dt * 14));
      else v.group.rotation.y = a;
      const moving = race.state === "run" && r.state === "run" && !r.done;
      v.run += moving ? dt * (10.2 + r.speed * .95) : 0;
      const step = v.run;
      const load = Math.min(1, r.planks / 9);
      const steer = r.steer || 0;
      v.body.position.y = moving ? Math.max(0, Math.abs(Math.sin(step)) - .18) * (onBridge ? .27 : .17) * calm : Math.sin(t * 3 + i) * .024 * calm;
      v.body.rotation.x = moving ? -.115 - load * .04 + Math.cos(step * 2) * .072 * calm : .015;
      v.body.rotation.z = moving ? (Math.sin(step) * .09 + steer * .17) * calm : Math.sin(t * 1.85 + i) * .036 * calm;
      v.legs.forEach((leg, k) => {
        const wave = Math.sin(step + k * pie);
        leg.rotation.x = moving ? wave * .83 * calm : .05 + k * .08;
        leg.position.y = .30 + (moving ? Math.max(0, -wave) * .134 * calm : 0);
      });
      v.arms.forEach((arm, k) => {
        arm.rotation.x = r.done ? Math.sin(t * 9 + k) * .58 - 1.18
          : moving ? -Math.sin(step + k * pie) * .76 * calm - .19 : -.16 + Math.sin(t * 2.1 + i + k) * .07 * calm;
      });
      v.tail.rotation.x = -.35 + (moving ? Math.cos(step + .45) * .38 : Math.sin(t * 2 + i) * .09) * calm;
      v.tail.rotation.y = Math.sin(moving ? step - .5 : t * 2 + i) * .24 * calm;
      v.ears.forEach((ear, k) => { ear.rotation.x = Math.sin(t * 12 + k * 2 + i) * (moving ? .15 : .045) * calm; });
      const cycle = ((t + .71 * i) % 3.2);
      const blink = cycle > 3.035 ? 1 - .89 * Math.sin((cycle - 3.035) / .165 * pie) : 1;
      v.eyesOpen.forEach((eye) => { eye.scale.y = blink; });
      v.scarves.forEach((scarf, k) => {
        scarf.rotation.x = (moving ? Math.sin(step * .78 + k * .7) * .36 - .24 : -.01 + Math.sin(t * 3.6 + k) * .08) * calm;
        scarf.rotation.y = (moving ? steer * .24 + Math.sin(step * .55 + k * .55) * .19 : 0) * calm;
      });
      v.pack.rotation.x = (moving ? Math.cos(step * 2 + .4) * .105 : 0) * calm;
      v.stack.rotation.z = (moving ? Math.sin(step) * .12 : 0) * calm;
      v.pop = (v.pop || 0) * Math.pow(.025, dt);
      const pop = Math.sin(v.pop * pie) * v.pop;
      v.body.scale.set(1 - pop * .12, 1 + pop * .22, 1 - pop * .12);
      v.head.rotation.x = -pop * .4 + (moving ? -.08 + Math.sin(step * 2) * .06 * calm : .012);
      const look = title ? .12 : r.done ? .29 : moving ? (onBridge ? -.70 : -.31) + steer * .23 : -.17;
      v.head.rotation.y = this.cam.init ? T.MathUtils.lerp(v.head.rotation.y, look, 1 - Math.exp(-dt * 13)) : look;
      v.body.rotation.y = r.done ? Math.sin(t * 5 + i) * .19 * calm : (moving ? -.08 + steer * .058 : 0);
      if (v.shown !== r.planks) {
        v.shown = r.planks;
        v.logs.forEach((l, k) => (l.visible = k < r.planks));
      }
      if (v.badge) v.badge.visible = !title && r.state !== "fall" && !r.done;
      if (v.name) {
        const hero = this.racers[me.i];
        const near = hero ? v.group.position.distanceTo(hero.group.position) : 9;
        v.name.visible = !title;
        const ahead = clamp((r.y - me.y + .40) / .95, 0, 1);
        v.name.material.opacity = ahead * Math.min(clamp((v.group.position.distanceTo(this.camera.position) - 3.0) / 2.2, 0, 1), clamp((near - 1.4) / 2.5, 0, .92));
      }
      if (r.done) v.body.position.y = Math.abs(Math.sin(t * 8 + i)) * .24 * calm;
      if (moving) {
        const previous = Math.floor((step - dt * (10.2 + r.speed * .95)) / pie);
        if (previous !== Math.floor(step / pie)) {
          if (onBridge) {
            this.puff(W3(r.x + (previous % 2 ? -.19 : .19), r.y + .15, .06), reduced ? 1 : 3, "#e0f9f4");
            if (!reduced) {
              // Paws displace water on each side of the log, not through its middle.
              const side = previous % 2 ? -1 : 1, angle = r.a;
              this.waterRing(W3(r.x + side * .56 * Math.cos(angle), r.y - side * .56 * Math.sin(angle)), .49);
            }
          } else if (r===me && !reduced) this.pawPrint(r.x,r.y,r.a,previous%2?-1:1);
        }
      }
    });
    // Рыбка иногда выпрыгивает из воды рядом с игроком: всплеск, дуга, всплеск
    if (!this.fish) {
      const fg = new T.Group();
      const fb = new T.Mesh(new T.SphereGeometry(0.16, 14, 10), glossy("#ff9a3c"));
      fb.scale.set(0.55, 0.7, 1.5);
      const ft = new T.Mesh(new T.ConeGeometry(0.12, 0.2, 4), glossy("#ffc46b"));
      ft.rotation.x = -pie / 2;
      ft.position.z = 0.3;
      ft.scale.x = 0.3;
      fg.add(fb, ft);
      fg.visible = false;
      this.scene.add(fg);
      this.fish = { g: fg, at: -9, next: t + 2, from: new T.Vector3(), to: new T.Vector3() };
    }
    const fi = this.fish;
    if (race.state === "run" && t > fi.next && calm === 1) {
      fi.next = t + 2.5 + Math.random() * 3;
      const pl = race.racers.find((r) => !r.bot) || race.racers[0];
      for (let n = 0; n < 12; n++) {
        const fx = pl.x + (Math.random() - 0.5) * 7,
          fy = pl.y + (Math.random() - 0.5) * 9;
        const [ci, cj] = race.map.cell(fx, fy),
          [ci2, cj2] = race.map.cell(fx + 0.8, fy);
        const wet = (a, b) => race.map.inside(a, b) && !race.map.isLand(a, b) && !race.bridged(a, b);
        if (wet(ci, cj) && wet(ci2, cj2)) {
          fi.from.copy(W3(fx, fy, 0));
          fi.to.copy(W3(fx + 0.8, fy, 0));
          fi.at = t;
          this.splash([fx, fy], 6);
          break;
        }
      }
    }
    const fl = (t - fi.at) / 0.8;
    fi.g.visible = fl >= 0 && fl < 1;
    if (fi.g.visible) {
      fi.g.position.lerpVectors(fi.from, fi.to, fl);
      fi.g.position.y += Math.sin(fl * pie) * 0.9;
      const dir = fi.to.clone().sub(fi.from).normalize();
      fi.g.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
      fi.g.rotateX((0.5 - fl) * 2.2);
      fi.wasUp = true;
    } else if (fi.wasUp) {
      fi.wasUp = false;
      this.puff(fi.to.clone().setY(0.1), 6, "#ffffff");
    }
    // Кучи
    this.piles.forEach((pv) => {
      const shown = pv.p.n > 0;
      if (shown !== pv.shown) {
        pv.shown = shown;
        if (shown) {
          pv.g.visible = true;
          pv.g.scale.setScalar(0.001);
          this.tween(0.3, (p) => pv.g.scale.setScalar(Math.max(0.001, p)));
        } else pv.g.visible = false;
      }
      if (shown) pv.g.rotation.y = Math.sin(t * 1.5 + pv.p.x) * 0.2;
    });
    // Новые мостики
    for (const k of race.bridges) {
      const i = k % race.map.W,
        j = Math.floor(k / race.map.W);
      if (!this.bridgeKeys.has(i + "," + j)) {
        const r = race.racers.find((q) => Math.floor(q.x) === i && Math.floor(q.y) === j) || race.racers[0];
        this.placePlank(i, j, r.a);
      }
    }
    // The camera is offset over one shoulder, but its forward axis still matches steering.
    // Roll is kept upright on turns. The finish camera swings gently into a front three-quarter view.
    const v = this.racers[me.i], aspect = this.camera.aspect;
    const portrait = aspect < 0.92;
    const fwd = this.cam.fwd ||= new T.Vector3();
    fwd.set(Math.sin(me.a), 0, -Math.cos(me.a));
    const wantP = this.cam.wantP ||= new T.Vector3(), wantL = this.cam.wantL ||= new T.Vector3();
    const anchor = this.cam.anchor ||= new T.Vector3();
    anchor.copy(v.group.position).setY(.28);
    if (title) {
      wantP.set(me.x + (portrait ? .38 : -.16), portrait ? 2.39 : 2.26, -(me.y - (portrait ? 5.85 : 4.40)));
      wantL.set(me.x + (portrait ? .83 : 1.46), .77, -(me.y + (portrait ? .9 : 1.39)));
    } else if (me.done) {
      wantP.copy(anchor).add(new T.Vector3(3.66, 1.88, -3.95));
      wantL.copy(anchor).add(new T.Vector3(0, .70, .31));
    } else {
      const turning = clamp(Math.abs(me.a) * .7 + Math.abs(me.steer || 0) * .25, 0, 1);
      const bridge = race.bridged(...race.map.cell(me.x, me.y)) && !race.map.isLand(...race.map.cell(me.x, me.y)) && me.state === "run";
      this.cam.bridgeView = T.MathUtils.lerp(this.cam.bridgeView || 0, bridge ? calm : 0, 1 - Math.exp(-dt * 4.9));
      const shoulder = (portrait ? 1.18 : 2.48) + (portrait ? .38 : 1.24) * this.cam.bridgeView;
      const behind = (portrait ? 5.12 : 4.27) + turning * .34 - this.cam.bridgeView * .38;
      const rise = (portrait ? 4.62 : 3.92) + turning * .69 - this.cam.bridgeView * .53;
      wantP.copy(anchor).addScaledVector(fwd, -behind);
      wantP.x += Math.cos(me.a) * shoulder;
      wantP.z += Math.sin(me.a) * shoulder;
      wantP.y += rise;
      wantL.copy(anchor).addScaledVector(fwd, portrait ? 3.1 : 3.50);
      wantL.y += .10;
    }
    if (!this.cam.init) {
      this.cam.p.copy(wantP);
      this.cam.look.copy(wantL);
      this.cam.init = true;
    }
    const follow = 1 - Math.exp(-dt * (reduced ? 11 : me.done ? 3.7 : 6.4));
    this.cam.p.lerp(wantP, follow);
    this.cam.look.lerp(wantL, 1 - Math.exp(-dt * (reduced ? 13 : 7.5)));
    this.camera.position.copy(this.cam.p);
    this.camera.lookAt(this.cam.look);
    this.sun.position.copy(anchor).add(new T.Vector3(-8, 14, 8));
    this.sun.target.position.copy(anchor);
  }
  // ---------- Частицы ----------
  makeParticles() {
    const n = 400;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.06, 0), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    this.puffs = new T.InstancedMesh(new T.SphereGeometry(0.13, 10, 8), new T.MeshStandardMaterial({ roughness: 0.3, transparent: true, opacity: 0.85 }), 160);
    this.puffs.frustumCulled = false;
    this.puffPool = Array.from({ length: 160 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1 }));
    this.puffNext = 0;
    for (let i = 0; i < 160; i++) this.puffs.setColorAt(i, new T.Color("#ffffff"));
    const c = 240;
    this.conf = new T.InstancedMesh(new T.PlaneGeometry(0.14, 0.22), new T.MeshBasicMaterial({ side: T.DoubleSide }), c);
    this.conf.frustumCulled = false;
    this.confPool = Array.from({ length: c }, () => ({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Vector3(), life: 0 }));
    this.confNext = 0;
    const cols = ["#ff4f6d", "#ffc533", "#3fdc7a", "#3fb4ff", "#8f5bff"];
    for (let i = 0; i < c; i++) this.conf.setColorAt(i, new T.Color(cols[i % cols.length]));
    this.ripples = Array.from({ length: 28 }, () => {
      const ring = new T.Mesh(new T.RingGeometry(.87, 1, 24), new T.MeshBasicMaterial({
        color: "#d4ffff", transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide,
      }));
      ring.visible = false;
      ring.rotation.x = -pie / 2;
      this.scene.add(ring);
      return { ring, life: 0, size: 1 };
    });
    this.rippleNext = 0;
    const paw = canvasTexture(64,64,(ctx)=>{
      ctx.fillStyle="#ffffff";
      const stamp=(x,y,w,h,ang)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,ang,0,2*pie);ctx.fill();};
      stamp(32,38,12,16,-.16);
      for(const [x,y,a] of [[15,19,-.30],[26,13,-.06],[38,12,.07],[49,19,.25]])stamp(x,y,4.7,7.3,a);
    });
    const imprint=new T.PlaneGeometry(.31,.38).rotateX(-pie/2);
    const alpha=new T.InstancedBufferAttribute(new Float32Array(24),1);
    alpha.setUsage(T.DynamicDrawUsage);imprint.setAttribute('aTrailAlpha',alpha);
    const ink=new T.ShaderMaterial({
      uniforms:{mask:{value:paw}}, transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
      vertexShader:`attribute float aTrailAlpha;varying float vA;varying vec2 vP;void main(){
        vP=uv;vA=aTrailAlpha;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,
      fragmentShader:`uniform sampler2D mask;varying float vA;varying vec2 vP;void main(){
        gl_FragColor=vec4(.19,.109,.046,texture2D(mask,vP).a*vA*.46);
        #include <colorspace_fragment>
      }`
    });
    this.prints=new T.InstancedMesh(imprint,ink,24);
    this.prints.name="alternating-beaver-footprints";
    this.prints.frustumCulled=false;this.prints.visible=false;
    this.printPool=Array.from({length:24},()=>({p:new T.Vector3(),a:0,life:0}));
    this.printNext=0;
    this.scene.add(this.sparks, this.puffs, this.conf,this.prints);
    this.dummy = new T.Object3D();
  }
  pawPrint(x,y,angle,foot) {
    const x0=x+Math.cos(angle)*foot*.17-Math.sin(angle)*.21;
    const y0=y-Math.sin(angle)*foot*.17-Math.cos(angle)*.21;
    const turf=this.shoreAt(x0,y0);
    if(turf<.81 || this.race.map.road.nearest(x0,y0).d>.98) return;
    const mark=this.printPool[this.printNext++%this.printPool.length];
    const h=landHeight(turf)+(turf>.97?Math.sin(x0*1.3)*Math.cos(y0*1.1)*.05:0);
    mark.p.set(x0,h+.016,-y0);mark.a=-angle+foot*.12;mark.life=1.35;
  }
  waterRing(at, size) {
    if (this.motion.matches) return;
    const ring = this.ripples[this.rippleNext++ % this.ripples.length];
    ring.ring.position.copy(at).setY(.012);
    ring.ring.visible = true;
    ring.life = .48;
    ring.size = size;
  }
  burst(at, count, colors, speed) {
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, new T.Color(colors[k % colors.length]));
      this.next = (this.next + 1) % this.pool.length;
      s.p.copy(at);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      s.max = s.life = 0.45 + Math.random() * 0.5;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  puff(at, count, color) {
    for (let k = 0; k < count; k++) {
      const s = this.puffPool[this.puffNext];
      this.puffs.setColorAt(this.puffNext, new T.Color(color));
      this.puffNext = (this.puffNext + 1) % this.puffPool.length;
      s.p.copy(at);
      s.v.set((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2);
      s.max = s.life = 0.5 + Math.random() * 0.4;
    }
    this.puffs.instanceColor.needsUpdate = true;
  }
  confetti(at) {
    for (let k = 0; k < 120; k++) {
      const s = this.confPool[this.confNext];
      this.confNext = (this.confNext + 1) % this.confPool.length;
      s.p.copy(at);
      s.v.set((Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 6);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.life = 2.5 + Math.random();
    }
  }
  frame(ms) {
    if (document.hidden) return;
    const dt = this.last ? clamp((ms - this.last) / 1000, 0, 0.1) : 0;
    this.last = ms;
    this.time += dt;
    const t = this.time;
    for (const tw of [...this.tweens]) {
      const p = clamp((t - tw.at) / tw.dur, 0, 1);
      tw.update(p);
      if (p === 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    if (this.onFrame) this.onFrame(dt);
    if (this.water) this.water.material.uniforms.time.value = this.motion.matches ? 0 : t;
    animateScenery(this.scenery, t, this.motion.matches);
    // Each log rolls and elastically settles the moment that its cell becomes traversable.
    const d = this.dummy;
    for (const b of this.bridgeAnim) {
      b.t = this.motion.matches ? 1 : Math.min(1, b.t + dt * 5.4);
      const u = clamp(b.t, 0, 1), drop = (1 - u) ** 2.7;
      const bounce = -Math.sin(u * pie * 3) * (1 - u) ** 2 * .096;
      const tilt = drop * .19 + bounce * 1.3;
      d.position.copy(b.pos);
      d.position.y += drop * .30 + bounce;
      d.rotation.set(tilt, b.rot, 0);
      d.scale.set(1.075, 1.17, 1.17);
      d.updateMatrix();
      this.bridgeMesh.setMatrixAt(b.idx, d.matrix);
      for (const tie of b.ties) {
        d.position.copy(b.pos).addScaledVector(b.across, tie.side * .400);
        d.position.y += drop * .30 + bounce;
        d.scale.set(.98, 1.16, 1.16);
        d.updateMatrix();
        this.bridgeRope.setMatrixAt(tie.idx, d.matrix);
      }
      if (b.t > .45 && !b.kicked) {
        b.kicked = true;
        if (!this.motion.matches) this.puff(b.pos, 2, "#c8f5f1");
      }
    }
    if (this.bridgeAnim.length) {
      this.bridgeMesh.instanceMatrix.needsUpdate = true;
      this.bridgeRope.instanceMatrix.needsUpdate = true;
      this.bridgeAnim = this.bridgeAnim.filter((b) => b.t < 1);
    }
    for (const r of this.ripples) if (r.life > 0) {
      r.life -= dt;
      const p = clamp(1 - r.life / .48, 0, 1);
      const scale = r.size * (.45 + p * 1.16);
      r.ring.scale.set(scale, scale * .71, 1);
      r.ring.material.opacity = (1 - p) * .57;
      r.ring.visible = p < 1;
    }
    for (const b of this.buoys || []) b.position.y = 0.05 + Math.sin(t * 2 + b.userData.bob) * 0.05;
    for (const duck of this.ducks || []) {
      const u = duck.userData,
        a = t * 0.4 + u.ph;
      duck.position.copy(W3(u.cx + Math.cos(a) * u.r, u.cy + Math.sin(a) * u.r, 0.05));
      duck.rotation.y = -a;
    }
    if (!this.motion.matches) for (const c of this.clouds || []) c.position.x += dt * 0.36;
    if (this.fans) for (const [k, f] of this.fans.entries()) f.body.position.y = this.cheer && t - this.cheer < 3 ? Math.abs(Math.sin(t * 9 + k)) * 0.4 : Math.abs(Math.sin(t * 2 + k)) * 0.04;
    this.pool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 4 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      d.position.copy(s.p);
      d.rotation.set(s.life * 7, s.life * 5, 0);
      d.scale.setScalar(Math.max(0, s.life / s.max) * s.s);
      d.updateMatrix();
      this.sparks.setMatrixAt(i, d.matrix);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
    this.puffPool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 6 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      const f = s.life > 0 ? s.life / s.max : 0;
      d.position.copy(s.p);
      d.rotation.set(0, 0, 0);
      d.scale.set(f * .83, f * 1.19, f * .83);
      d.updateMatrix();
      this.puffs.setMatrixAt(i, d.matrix);
    });
    this.puffs.instanceMatrix.needsUpdate = true;
    const imprint=this.prints.geometry.attributes.aTrailAlpha;
    let visiblePrints=false;
    this.printPool.forEach((s,i)=>{
      s.life=this.motion.matches?0:Math.max(0,s.life-dt);
      if(s.life>0){
        d.position.copy(s.p);d.rotation.set(0,s.a,0);d.scale.setScalar(1);
        d.updateMatrix();this.prints.setMatrixAt(i,d.matrix);visiblePrints=true;
      }
      imprint.setX(i,Math.min(1,s.life*.9));
    });
    imprint.needsUpdate=true;
    this.prints.visible=visiblePrints;
    this.prints.instanceMatrix.needsUpdate=visiblePrints;
    this.confPool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 6 * dt;
        s.v.multiplyScalar(Math.pow(0.5, dt));
        s.p.addScaledVector(s.v, dt);
        s.r.addScalar(dt * 5);
      }
      d.position.copy(s.p);
      d.rotation.set(s.r.x, s.r.y, s.r.z);
      d.scale.setScalar(s.life > 0 ? Math.min(1, s.life) : 0);
      d.updateMatrix();
      this.conf.setMatrixAt(i, d.matrix);
    });
    this.conf.instanceMatrix.needsUpdate = true;
    if (this.glow.on) {
      this.composer.render();
      if (dt) {
        this.glow.seen += dt;
        if (dt > 1 / 36) this.glow.slow += dt;
        if (this.glow.seen > 5) {
          if (this.glow.slow > 1.8) this.glow.on = false;
          this.glow.seen = this.glow.slow = 0;
        }
      }
    } else this.renderer.render(this.scene, this.camera);
  }
  snapshot(w = 1600, h = 1000) {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer.render();
    const url = this.renderer.domElement.toDataURL("image/jpeg", 0.9);
    this.resize();
    return url;
  }
}
