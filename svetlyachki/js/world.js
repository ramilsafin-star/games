// 3D «Светлячкового концерта»: ночная поляна, концертный домик с окошками, Сова-дирижёр, зверята-музыканты,
// четыре светящиеся дорожки, кружки-барабаны и светлячки-нотки. Дорожки идут от домика (−z) к игроку (z = 0).
import * as T from "../vendor/three/three.module.min.js?v=06963f92";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=06963f92";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=06963f92";
import { polish } from "./gfx.js?v=06963f92";
import { buildGarden, buildPavilion, makeAudience } from "./concert-art.js?v=piano261214a";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=06963f92";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=06963f92";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=06963f92";
import { APPROACH, WINDOW } from "./rhythm.js?v=06963f92";

const pie = Math.PI;
function createTravelNote() {
  const gold = new T.MeshBasicMaterial({ color: new T.Color(2.4,1.51,.61), toneMapped:false });
  const head = new T.Mesh(new T.SphereGeometry(1,12,8),gold);
  head.position.set(-.079,-.106,0);head.rotation.z=.30;head.scale.set(.194,.11,.09);
  const stem = new T.Mesh(new T.CapsuleGeometry(.034,.32,4,8),gold);stem.position.set(.085,.108,0);
  const ribbon = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(
    new T.Vector3(.08,.292,0),new T.Vector3(.41,.19,.01),new T.Vector3(.29,.084,0)
  ),11,.031,6,false),gold);
  return [head,stem,ribbon];
}
const clamp = T.MathUtils.clamp;
export const LANE_COLORS = ["#ff4f8b", "#ffc533", "#3fe07a", "#3fb4ff"];
export const LANE_X = [-3.3, -1.1, 1.1, 3.3];
const SPAWN_Z = -40; // откуда вылетают светлячки (у домика)
const HOUSE_Z = -47;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.7, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const glowing = (color, k = 2) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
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

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();
    this.scene.fog = new T.Fog(0x4c376b, 43, 150);
    this.camera = new T.PerspectiveCamera(50, 1, 0.1, 600);
    // Ночь: мало рассеянного света, лунный свет сверху — светятся сами светлячки, грибы и окошки
    this.scene.add(new T.HemisphereLight(0xb3aaf7, 0x70405e, 1.28));
    const moon = new T.DirectionalLight(0xdac9ff, 1.35);
    moon.position.set(-14, 23, -15);
    this.scene.add(moon);
    const warm = new T.PointLight(0xffca82, 45, 28, 1.48);
    warm.position.set(0, 5, HOUSE_Z + 7.3);
    this.scene.add(warm);
    const front = new T.PointLight(0xffb375, 53, 26, 1.50);
    front.position.set(0, 5.55, -4.5);
    this.scene.add(front);
    const rim = new T.DirectionalLight(0xffab7f, 0.48);
    rim.position.set(7, 5, 14);
    this.scene.add(rim);
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Ночь тёмная: светятся светлячки, окошки, грибы, гирлянды, луна
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.50, 0.38, 1.25);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer, { vibrance: 0.27, contrast: 0.08, vignette: 0.13, sharpen: 0.14 });
    this.glow = { on: true, slow: 0, seen: 0 };
    this.build();
    this.resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      this.fit(w / h);
    };
    new ResizeObserver(this.resize).observe(canvas);
    this.resize();
    this.onFrame = null;
    this.last = 0;
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }
  // Дорожки целиком по ширине при любой форме экрана, домик вдали виден
  fit(aspect) {
    const cam = this.camera;
    cam.position.set(0, 7.15, 11.6);
    const dist = Math.hypot(cam.position.y, cam.position.z);
    const hfov = 2 * Math.atan(5.6 / dist);
    let vfov = 2 * Math.atan(Math.tan(hfov / 2) / aspect);
    vfov = clamp(vfov, T.MathUtils.degToRad(46), T.MathUtils.degToRad(100));
    cam.fov = T.MathUtils.radToDeg(vfov);
    cam.aspect = aspect;
    cam.lookAt(0, 1.05, -14);
    cam.updateProjectionMatrix();
    // Телефон стоя: под кружками остаётся пустое место — сдвигаем кадр, чтобы кружки стояли у нижнего края
    cam.clearViewOffset();
    cam.updateMatrixWorld(true);
    if (this.musicians?.length) {
      const narrow = clamp((1.13 - aspect) / .40, 0, 1);
      this.musicians.forEach((m) => {
        const {rest, slide, depth, seat, shadow} = m.userData;
        m.position.x = rest.x - Math.sign(rest.x) * narrow * slide;
        m.position.z = rest.z - narrow * depth;
        shadow.position.x = m.position.x;
        shadow.position.z = m.position.z;
        if(seat) {
          seat.position.x = m.position.x;
          seat.position.z = m.position.z;
        }
      });
    }
    if (aspect < 1) {
      const full = 1000,
        h = full / aspect;
      const padY = (1 - new T.Vector3(0, 0.3, 0).project(cam).y) / 2;
      const shift = Math.max(0, 0.84 - padY);
      if (shift > 0.01) cam.setViewOffset(full, h, 0, -shift * h, full, h);
    }
  }
  tween(seconds, update) {
    return new Promise((done) => this.tweens.push({ at: this.time, dur: this.motion.matches ? seconds * 0.5 : seconds, update, done }));
  }
  build() {
    const S = this.scene,
      R = rng(7);
    // Небо: от тёмно-синего к фиолетовому и розовому у горизонта
    const sky = new T.Mesh(
      new T.SphereGeometry(400, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {},
        vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: `varying vec3 p;
          float hash(vec2 p) { return fract(sin(dot(p,vec2(125.1,158.7)))*46513.18); }
          float noise(vec2 p) {
            vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
          }
          void main(){
            vec3 d=normalize(p); float h=d.y;
            vec3 c=mix(vec3(.64,.27,.39),vec3(.11,.078,.31),smoothstep(-.075,.23,h));
            c=mix(c,vec3(.032,.026,.13),smoothstep(.19,.62,h));
            vec2 st=d.xy*vec2(20.,32.); st.x+=h*15.;
            float cloud=smoothstep(.35,.76,.60*noise(st)+.28*noise(st*2.15+6.)+.12*noise(st*4.3-9.));
            vec3 shade=mix(vec3(.47,.20,.32),vec3(.103,.061,.24),smoothstep(.01,.29,h));
            c=mix(c,shade,cloud*.81);
            c+=vec3(.30,.14,.12)*pow(max(0.,dot(d,normalize(vec3(.55,.02,-1.)))),12.)*exp(-abs(h+.01)*8.);
            gl_FragColor=vec4(c,1.);
          }`,

      }),
    );
    S.add(sky);
    // Звёзды
    const n = 900,
      pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = R() * pie * 2,
        y = 0.08 + R() * 0.9,
        r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * 350, y * 350, Math.sin(a) * r * 350 - 60], i * 3);
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute("position", new T.BufferAttribute(pos, 3));
    this.stars = new T.Points(sg, new T.PointsMaterial({ color: "#ffffff", size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false }));
    S.add(this.stars);
    // Луна
    const moon = new T.Mesh(new T.SphereGeometry(5.8, 24, 16), new T.MeshBasicMaterial({ color: new T.Color(1.22, 1.02, .73), fog: false, toneMapped: false }));
    moon.position.set(-97, 60, -260);
    S.add(moon);
    const mg = glowSprite("#ffca9d", 42, 0.34);
    mg.position.copy(moon.position);
    mg.material.fog = false;
    S.add(mg);
    // Северное сияние: три волнистые ленты
    this.aurora = [];
    ["#3dffb0", "#7a6bff", "#ff6bd5"].forEach((c, k) => {
      const geo = new T.PlaneGeometry(260, 60, 60, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.03 + k) * 20);
      const m = new T.Mesh(
        geo,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          fog: false,
          uniforms: { time: { value: 0 }, color: { value: new T.Color(c) }, power: { value: 0.14 } },
          vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
          fragmentShader: `uniform float time; uniform vec3 color; uniform float power; varying vec2 vUv;
            void main(){ float wave = sin(vUv.x * 18.0 + time * 0.6) * 0.5 + 0.5; float fall = pow(vUv.y, 1.6) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
              float a = fall * (0.4 + 0.6 * wave) * power; gl_FragColor = vec4(color * a, a); }`,
        }),
      );
      m.position.set(-20 + k * 30, 70 + k * 10, -220 - k * 15);
      m.rotation.x = -0.2;
      S.add(m);
      this.aurora.push(m);
    });
    buildGarden(this, R, glowSprite);
    this.buildHouse(R);
    this.buildCountermelody();
    this.buildDust(R);
    this.buildGardenLights();
    this.buildLanes();
    this.buildFireflies();
    this.buildParticles();
  }
  buildCountermelody() {
    // A three-dimensional treble clef on the pavilion shoulder, separate from the lanes.
    const marks=[[-.39,-.61],[-.18,-.80],[.11,-.72],[.24,-.25],[.15,.22],[-.01,.67],[.08,1.05],[.26,1.28],[.35,1.10],[.18,.74],[-.21,.38],[-.45,.06],[-.44,-.28],[-.23,-.49],[.15,-.48],[.40,-.28],[.38,-.04],[.18,.14],[-.08,.10],[-.20,-.08],[-.095,-.25]];
    const curve=new T.CatmullRomCurve3(marks.map(([x,y])=>new T.Vector3(x,y,Math.sin(y*3)*.035)));
    const group=new T.Group();
    group.name="Pavilion gold treble clef";
    group.position.set(9.7,6.65,HOUSE_Z+4.8);
    group.scale.setScalar(1.63);
    const mat=new T.MeshBasicMaterial({color:new T.Color(2.4,1.30,.26),transparent:true,opacity:0,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
    const halo=glowSprite("#ff9d59",3.1,0);
    group.add(halo,new T.Mesh(new T.TubeGeometry(curve,64,.041,6,false),mat));
    group.visible=false;
    this.scene.add(group);
    this.countermelody={group,mat,halo,pulse:0};
  }
  buildGardenLights() {
    this.hitRings = LANE_X.map((x, i) => {
      const ring = new T.Mesh(new T.RingGeometry(0.70, 0.75, 38), new T.MeshBasicMaterial({
        color: LANE_COLORS[i], transparent: true, depthWrite: false, side: T.DoubleSide,
      }));
      ring.rotation.x = -pie / 2;
      ring.position.set(x, 0.14, 0);
      ring.visible = false;
      this.scene.add(ring);
      return ring;
    });
  }
  buildDust(R) {
    const n = 248, fp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      fp.set([side * (4.65 + R() * 10), 0.24 + R() * 5.7, 5 - R() * 58], i * 3);
    }
    const fg = new T.BufferGeometry();
    fg.setAttribute("position", new T.BufferAttribute(fp, 3));
    this.ambient = new T.Points(fg, new T.PointsMaterial({
      color: new T.Color(1.7, .84, .26), size: 0.24, map: glowTex,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    }));
    this.ambient.userData.base = fp.slice();
    this.scene.add(this.ambient);
  }
  buildHouse(R) {
    const {g, litWindows, bulbs, chandelier, glowCore, keyboard} = buildPavilion(R, glowSprite);
    this.piano = keyboard;
    this.house = g;
    this.windows = litWindows;
    this.bulbs = bulbs;
    this.chandelier = chandelier;
    this.stageGlow = glowCore;
    g.position.set(0, 0, HOUSE_Z);
    this.scene.add(g);
    this.musicians = [
      {kind:"boy",  x:-9.05, y:.45, z:-6.65, size:1.53, facing:.26, slide:1.30, depth:3.75},
      {kind:"girl", x:-5.25, y:0,   z:-3.35, size:1.45, facing:.42, slide:1.05, depth:1.90},
      {kind:"dog",  x: 5.23, y:0,   z:-3.30, size:1.58, facing:-.29,slide:1.05, depth:1.90},
      {kind:"cat",  x: 8.00, y:0,   z:-6.50, size:1.70, facing:-.40,slide:2.00, depth:4.40},
    ].map(({kind,x,y,z,size,facing,slide,depth}) => {
      const character = makeAudience(kind);
      // Soft elliptical contact shadow is a plane so it stays flat on the ground.
      const shade = new T.Mesh(new T.PlaneGeometry(3.1, 2.65), new T.MeshBasicMaterial({
        color:"#120a23", map:glowTex, transparent:true, depthWrite:false, opacity:.7, polygonOffset:true, polygonOffsetFactor:-1,
      }));
      shade.rotation.x = -pie / 2;
      shade.position.set(x, .033, z);
      character.position.set(x,y,z);
      character.scale.setScalar(size);
      character.rotation.y=facing;
      const seat = y > 0 ? new T.Mesh(new T.IcosahedronGeometry(1,2), matte("#5e526e")) : null;
      if(seat) {
        seat.scale.set(1.38,.49,1.08);
        seat.position.set(x,.04,z);
        this.scene.add(seat);
      }
      Object.assign(character.userData,{size,facing,ground:y,shadow:shade,rest:{x,z},slide,depth,seat});
      this.scene.add(shade, character);
      return character;
    });
    this.meteor = { parts: [0,1,2,3,4].map(i => glowSprite(i ? "#ffd389" : "#ffffff", 2.05-i*.32, 0)),
      at:0, next:5, from:new T.Vector3(), dir:new T.Vector3() };
    this.scene.add(...this.meteor.parts);
    this.owl = this.makeOwl();
    this.owl.position.set(2.31, 2.18, HOUSE_Z+6.85);
    this.owl.scale.setScalar(1.14);
    this.scene.add(this.owl);
  }
  makeOwl() {
    const g = new T.Group();
    const body = new T.Mesh(new T.SphereGeometry(0.6, 20, 16), matte("#8a6a4a"));
    body.scale.set(1, 1.15, 0.9);
    g.add(body);
    g.userData.eyes = [];
    const belly = new T.Mesh(new T.SphereGeometry(0.45, 16, 12), matte("#f2dcc0"));
    belly.scale.set(0.9, 1.1, 0.5);
    belly.position.set(0, -0.08, 0.32);
    g.add(belly);
    for (const s of [-1, 1]) {
      const eye = new T.Mesh(new T.SphereGeometry(0.2, 16, 12), matte("#ffffff"));
      eye.position.set(s * 0.22, 0.35, 0.42);
      g.add(eye);
      g.userData.eyes.push(eye);
      const pupil = new T.Mesh(new T.SphereGeometry(0.1, 12, 8), glossy("#1d1420", { roughness: 0.1 }));
      pupil.position.set(s * 0.22, 0.35, 0.58);
      g.add(pupil);
      g.userData.eyes.push(pupil);
      const tuft = new T.Mesh(new T.ConeGeometry(0.12, 0.3, 8), matte("#6e5238"));
      tuft.position.set(s * 0.35, 0.72, 0);
      tuft.rotation.z = -s * 0.4;
      g.add(tuft);
    }
    const beak = new T.Mesh(new T.ConeGeometry(0.07, 0.18, 8), glossy("#ffb02e"));
    beak.rotation.x = pie / 2 + 0.3;
    beak.position.set(0, 0.2, 0.6);
    g.add(beak);
    // Крыло с палочкой дирижёра
    const arm = new T.Group();
    arm.position.set(0.55, 0.1, 0.1);
    const wing = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), matte("#6e5238"));
    wing.scale.set(0.5, 1.2, 0.6);
    wing.position.y = 0.2;
    arm.add(wing);
    const baton = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.9, 6), glowing("#ffffff", 2.5));
    baton.position.set(0.1, 0.75, 0);
    baton.rotation.z = -0.3;
    arm.add(baton);
    g.add(arm);
    g.userData.arm = arm;
    return g;
  }
  // Дорожки: светящиеся ленты с бегущими к игроку полосками и кружки-барабаны в конце
  buildLanes() {
    const S = this.scene;
    this.lanes = LANE_X.map((x, i) => {
      const len = 46;
      const mat = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time: { value: 0 }, color: { value: new T.Color(LANE_COLORS[i]) }, pulse: { value: 0 }, on: { value: 1 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: `uniform float time; uniform vec3 color; uniform float pulse; uniform float on; varying vec2 vUv;
          void main(){ float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
            float rim = 1.0 - smoothstep(0.0, 0.08, min(vUv.x, 1.0 - vUv.x));
            float flow = smoothstep(0.75, 1.0, fract(vUv.y * 23.0 - time * 1.4));
            float fade = smoothstep(0.0, 0.25, vUv.y) * (0.55 + 0.45 * vUv.y);
            float a = (0.26 + flow * 0.3 + rim * 0.9 + pulse * 0.35) * fade * on;
            gl_FragColor = vec4(color * a * 1.4, a); }`,
      });
      const m = new T.Mesh(new T.PlaneGeometry(1.9, len), mat);
      m.rotation.x = -pie / 2;
      m.position.set(x, 0.03, 1 - len / 2);
      S.add(m);
      // Кружок-барабан
      const pad = new T.Group();
      const drum = new T.Mesh(new T.CylinderGeometry(0.85, 0.9, 0.3, 40), glossy(LANE_COLORS[i], { emissive: LANE_COLORS[i], emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 }));
      drum.position.y = 0.15;
      pad.add(drum);
      const top = new T.Mesh(new T.CylinderGeometry(0.72, 0.72, 0.04, 40), glossy(new T.Color(LANE_COLORS[i]).lerp(new T.Color("#ffffff"), 0.55), { roughness: 0.25 }));
      top.position.y = 0.31;
      pad.add(top);
      const ring = new T.Mesh(new T.TorusGeometry(0.72, 0.06, 10, 48), new T.MeshStandardMaterial({ color: LANE_COLORS[i], emissive: LANE_COLORS[i], emissiveIntensity: 1.6 }));
      ring.rotation.x = pie / 2;
      ring.position.y = 0.34;
      pad.add(ring);
      const halo = new T.Mesh(new T.RingGeometry(0.95, 1.35, 48), new T.MeshBasicMaterial({ color: LANE_COLORS[i], transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false }));
      halo.rotation.x = -pie / 2;
      halo.position.y = 0.04;
      pad.add(halo);
      pad.position.set(x, 0, 0);
      S.add(pad);
      return { strip: m, mat, pad, drum, ring, halo, flash: 0, press: 0, early: 0, pulse: 0, on: 1 };
    });
  }
  setLanes(active) {
    this.lanes.forEach((l, i) => {
      l.on = active.includes(i) ? 1 : 0.18;
      l.mat.uniforms.on.value = l.on;
      l.pad.visible = active.includes(i);
    });
    // The full audience remains present even in the one-lane tutorial.
  }
  // Live note meshes: amber face, antennae, translucent veined wings and a quarter note tail.
  buildFireflies() {
    // At most a few notes fit in the 2.3-second approach. 64 instances leaves plenty of
    // headroom even for dense charts and keeps each moving detail in one batched draw.
    const n = 64;
    const wingMap = canvasTexture(96, 128, (ctx) => {
      const curve = () => {
        ctx.beginPath(); ctx.moveTo(48,117);
        ctx.bezierCurveTo(13,101,8,56,22,25);
        ctx.bezierCurveTo(38,-6,68,4,78,26);
        ctx.bezierCurveTo(96,63,69,101,48,117);ctx.closePath();
      };
      const g = ctx.createLinearGradient(24,7,67,117);
      g.addColorStop(0,"rgba(214,211,255,.82)");
      g.addColorStop(.51,"rgba(228,211,255,.32)");
      g.addColorStop(1,"rgba(255,215,135,.67)");
      curve();ctx.fillStyle=g;ctx.fill();
      ctx.strokeStyle="rgba(251,233,255,.80)";ctx.lineWidth=2;ctx.stroke();
      ctx.strokeStyle="rgba(255,248,255,.49)";ctx.lineWidth=1.6;
      for(const x of [25,40,58,74]){
        ctx.beginPath();ctx.moveTo(48,112);ctx.quadraticCurveTo(x+(x-48)*.35,58,x,25+Math.abs(x-48)*.68);ctx.stroke();
      }
    });
    const mini = new T.SphereGeometry(1, 12, 8);
    const mk = (geo, mat, count=n) => new T.InstancedMesh(geo, mat, count);
    this.fly = {
      n,
      core: mk(new T.SphereGeometry(1, 18, 12), glossy("#f2a949", {emissive:"#ce6a0d",emissiveIntensity:.42,roughness:.43})),
      tail: mk(mini, glowing("#ffd265", .94)),
      stem: mk(new T.CapsuleGeometry(1,2.2,3,7), glowing("#ffda83", .73)),
      eye: mk(mini, glowing("#fff4d8", .19), n*2),
      pupil: mk(mini, glossy("#392028", {roughness:.25,emissive:"#2b1721",emissiveIntensity:.2}), n*2),
      spec: mk(mini, new T.MeshBasicMaterial({color:"#fffbed"}), n*2),
      cheek: mk(mini, glowing("#ff9a54", .27), n*2),
      smile: mk(mini, new T.MeshBasicMaterial({color:"#643041"})),
      antenna: mk(new T.CapsuleGeometry(1,3.8,3,6), matte("#663527", { emissive:"#642b26", emissiveIntensity:.30 }), n*2),
      tip: mk(mini, glowing("#ffe5a0", .68), n*2),
      wing: mk(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({
        color:"#fff2ec", map:wingMap, transparent:true, side:T.DoubleSide,
        depthWrite:false, opacity:.93, toneMapped:false,
      }),n*4),
      rim: mk(new T.TorusGeometry(1,.071,7,30), new T.MeshBasicMaterial({color:"#ffffff",toneMapped:false})),
      trail: mk(mini, new T.MeshBasicMaterial({color:new T.Color(1.37,.72,.24),toneMapped:false}), n*5),
      ring: mk(new T.TorusGeometry(.68,.048,7,36), new T.MeshBasicMaterial({color:"#fff3ad",toneMapped:false})),
      hollow: mk(new T.TorusGeometry(.3,.034,7,28),new T.MeshBasicMaterial({color:"#9982ac",transparent:true,opacity:.77})),
    };
    this.flyMeshes = Object.keys(this.fly).filter(k=>k !== "n");
    for (const k of this.flyMeshes) {
      this.fly[k].frustumCulled = false;
      this.fly[k].count = 0;
      this.scene.add(this.fly[k]);
    }
    const white = new T.Color("#ffffff");
    for(let i=0;i<n;i++) this.fly.rim.setColorAt(i,white);
    this.notePoint = new T.Vector3();
    this.noteCol = new T.Color();
    this.dummy = new T.Object3D();
  }
  // Та же траектория по времени: ноты сохраняют исходное окно и центр дорожки.
  notePos(note, t, out) {
    const dt = note.t - t, z = (dt / APPROACH) * SPAWN_Z, lift = Math.max(0, z / SPAWN_Z);
    const ripple = this.motion.matches ? 0 : Math.sin(t*6+note.i)*.075*(1-lift);
    out.set(LANE_X[note.lane], .84 + lift*2.15 + ripple, z);
    return out;
  }
  drawNotes(notes, t) {
    const F=this.fly, d=this.dummy, p=this.notePoint, col=this.noteCol;
    const counts = Object.fromEntries(this.flyMeshes.map(k=>[k,0]));
    let scale = 1, tilt = 0;
    const part = (k,x,y,z,sx,sy,sz,rz=0,rx=0,ry=0) => {
      const cos=Math.cos(tilt),sin=Math.sin(tilt);
      d.position.set(p.x+(x*cos-y*sin)*scale,p.y+(y*cos+x*sin)*scale,p.z+z*scale);
      d.rotation.set(rx,ry,rz+tilt);
      d.scale.set(sx*scale,sy*scale,sz*scale);
      d.updateMatrix();
      F[k].setMatrixAt(counts[k]++,d.matrix);
    };
    for (const n of notes) {
      const dt=n.t-t;
      if(dt>APPROACH || n.state==="hit" || counts.core>=F.n) continue;
      this.notePos(n,t,p);
      tilt=0;
      if(n.state==="miss") {
        if(dt>=-.7 && counts.hollow<F.n){
          scale=1+Math.min(1,-dt)*.6;
          part("hollow",0,0,0,1,1,1,0,-pie/2);
        }
        continue;
      }
      if(dt < -WINDOW-.05) continue;
      const calm=this.motion.matches;
      const now=Math.abs(dt)<=WINDOW;
      const appear=clamp((APPROACH-dt)/.35,0,1);
      const flap=calm ? .28 : Math.sin(this.time*25+n.i);
      scale=appear*(now?1.13:1);
      tilt=calm?0:Math.sin(this.time*6+n.i)*.12;
      part("core",0,.18,0,.33,.31,.255);
      // A tiny colored strip retains lane recognition; faces and note tips stay warm gold.
      const k=counts.rim;
      part("rim",0,.12,-.056,.339,.258,.28,0,.32);
      F.rim.setColorAt(k,col.set(LANE_COLORS[n.lane]));
      part("stem",-.058,-.245,-.065,.047,.129,.042,-.13);
      part("tail",-.203,-.482,-.055,.186,.126,.112,.44);
      part("smile",.014,.078,.250,.098,.048,.022,.09);
      for(const s of [-1,1]){
        part("eye",s*.119,.237,.217,.092,.102,.049,s*.12);
        part("pupil",s*.105,.242,.260,.047,.068,.025);
        part("spec",s*.105-.012,.270,.282,.017,.024,.01);
        part("cheek",s*.205,.135,.194,.04,.027,.027);
        part("antenna",s*.195,.464,-.027,.023,.052,.025,-s*.43);
        part("tip",s*.256,.580,-.02,.049,.043,.043);
        part("wing",s*.481,.407,-.118,.36,.78,1,-s*(.86+flap*.25),.26+s*flap*.54);
        part("wing",s*.487,.169,-.115,.262,.63,1,-s*(1.27+flap*.17),.37+s*flap*.38);
      }
      // Modest short motion streak behind the note, outside its face/timing silhouette.
      if(!calm) for(let j=0;j<5;j++){
        const d=.16+j*.166, k=(.040-j*.0055)*appear;
        part("trail",Math.sin(t*8+j*.92+n.i)*d*.25,-.13+Math.sin(j*.7)*.109,-.28-j*.48,k,k,k*1.52);
      }
      if(now) {
        tilt=0;
        scale=calm?1:1+Math.sin(this.time*17)*.055;
        part("ring",0,-.55,0,1,1,1,0,-pie/2);
      }
    }
    for(const k of this.flyMeshes) {
      F[k].count = counts[k];
      F[k].instanceMatrix.needsUpdate = true;
    }
    F.rim.instanceColor.needsUpdate = true;
  }
  // ---------- Отклик ----------
  tap(lane) {
    const l = this.lanes[lane];
    if (l) l.press = 1;
  }
  early(lane) {
    const l = this.lanes[lane];
    if (l) l.early = 1;
  }
  // Попадание: искры, кружок вспыхивает, музыкант подпрыгивает, огонёк летит в окошко
  hit(lane, perfect, target) {
    const l = this.lanes[lane];
    l.flash = 1;
    if (!this.motion.matches) this.piano.strike(lane,perfect);
    if (!this.motion.matches) {
      const c=this.countermelody;
      c.pulse=Math.max(c.pulse,perfect?1:.64);
      const pool = this.pond.uniforms.poolPulse.value;
      const key = lane < 2 ? "x" : "y";
      pool[key] = Math.max(pool[key],perfect ? 1 : .65);
    }
    this.hitRings[lane].userData.hitAt = this.time;
    this.hitRings[lane].userData.perfect = perfect;
    l.press = 1;
    const at = new T.Vector3(LANE_X[lane], 0.8, 0);
    this.burst(at, perfect ? 23 : 15, ["#ffc66d", "#fff2c2", LANE_COLORS[lane]], perfect ? 3.4 : 2.6);
    const m = this.musicians[lane];
    if (m) {
      m.userData.hop = 1;
      if (perfect) m.userData.spin = 1;
    }
    if (target != null) this.sendLight(at, target, LANE_COLORS[lane]);
  }
  // Огонёк летит дугой к окошку или лампочке гирлянды и зажигает её
  sendLight(from, index, color) {
    const lights = this.lightList();
    const target = lights[index % lights.length];
    if (!target) return;
    if (this.motion.matches) {
      this.lightOn(target);
      return;
    }
    const to = new T.Vector3();
    target.getWorldPosition(to);
    const s = glowSprite("#ffd48b", 1.03, .9);
    s.material.color.multiplyScalar(1.25);
    s.position.copy(from);
    const mark=new T.Group();
    mark.name="Note flying to the pavilion";
    mark.position.copy(from);
    const art=this.travelNote ||= createTravelNote();
    for(const mesh of art)mark.add(mesh.clone());
    this.scene.add(s,mark);
    const mid = from.clone().lerp(to, 0.5).add(new T.Vector3(0, 6.2, 0));
    const a = new T.Vector3(), b = new T.Vector3();
    const tail = Array.from({length: 5}, (_, i) =>
      glowSprite(i < 4 ? "#ffae58" : color, .44-i*.036, .58-i*.065));
    this.scene.add(...tail);
    const at = (out, p) => out.copy(a.copy(from).lerp(mid, p).lerp(b.copy(mid).lerp(to, p), p));
    this.tween(0.75, (p) => {
      at(s.position,p);
      s.scale.setScalar(1.03-p*.52);
      mark.position.copy(s.position);
      mark.quaternion.copy(this.camera.quaternion);
      mark.rotateZ(Math.cos(p*pie)*.54);
      mark.scale.setScalar(1.12-.63*p);
      tail.forEach((dot,i) => {
        dot.visible = p > (i+1)*.067;
        at(dot.position,Math.max(0,p-(i+1)*.067));
      });
    }).then(() => {
      s.removeFromParent();
      s.material.dispose();
      mark.removeFromParent();
      for(const dot of tail) {
        dot.removeFromParent();
        dot.material.dispose();
      }
      this.lightOn(target);
    });
  }
  lightList() {
    return [...this.windows, ...this.bulbs];
  }
  lightOn(obj) {
    obj.material.emissiveIntensity = obj.userData.bulb ? 2.6 : 1.8;
    obj.userData.lit = this.time;
    this.burst(obj.getWorldPosition(new T.Vector3()), 6, ["#ffe6a0", "#ffffff"], 1.6);
  }
  resetLights() {
    this.piano.clear();
    for (const o of this.lightList()) {
      o.material.emissiveIntensity = o.userData.base ?? .2;
      delete o.userData.lit;
    }
  }
  // Конец концерта: зажигается всё, салют
  celebrate(full) {
    if (full) for (const o of this.lightList()) this.lightOn(o);
    this.fireworks = full ? 7 : 3;
    this.fwAt = 0;
  }
  // На каждую долю: дорожки вспыхивают, сова машет палочкой
  beat(strong) {
    for (const l of this.lanes) l.pulse = strong ? 1 : 0.6;
    this.owlBeat = this.time;
    this.bob = strong ? 1 : 0.6;
    this.beatNo = (this.beatNo || 0) + 1;
  }
  // Какая дорожка под пальцем: ближайший кружок по горизонтали экрана (только включённые)
  laneAt(clientX, clientY, active) {
    const r = this.canvas.getBoundingClientRect();
    let best = -1,
      bd = Infinity;
    for (const i of active) {
      const v = new T.Vector3(LANE_X[i], 0.3, 0).project(this.camera);
      const x = r.left + ((v.x + 1) / 2) * r.width;
      const d = Math.abs(clientX - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  padScreen(i) {
    const r = this.canvas.getBoundingClientRect(),
      v = new T.Vector3(LANE_X[i], 0.3, 0).project(this.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }
  // ---------- Искры ----------
  buildParticles() {
    const n = 600;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.08, 0), new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.2, 2.2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    this.scene.add(this.sparks);
  }
  burst(at, count, colors, speed) {
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, new T.Color(colors[k % colors.length]));
      this.next = (this.next + 1) % this.pool.length;
      s.p.copy(at);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      s.max = s.life = 0.5 + Math.random() * 0.7;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  // ---------- Кадр ----------
  frame(ms) {
    if (document.hidden) return;
    const dt = this.last ? clamp((ms - this.last) / 1000, 0, 0.1) : 0;
    this.last = ms;
    this.time += dt;
    const t = this.time,
      calm = this.motion.matches ? 0.3 : 1;
    for (const tw of [...this.tweens]) {
      const p = clamp((t - tw.at) / tw.dur, 0, 1);
      tw.update(p);
      if (p === 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    if (this.onFrame) this.onFrame(dt);
    for (const l of this.lanes) {
      l.mat.uniforms.time.value = t;
      l.pulse *= Math.pow(0.02, dt);
      l.mat.uniforms.pulse.value = l.pulse;
      l.flash *= Math.pow(0.01, dt);
      l.press *= Math.pow(0.002, dt);
      l.early *= Math.pow(0.02, dt);
      l.drum.scale.y = 1 - l.press * 0.35;
      l.drum.material.emissiveIntensity = 0.35 + l.flash * 2.4 + l.early * 0.6;
      l.ring.material.emissiveIntensity = 1.6 + l.flash * 3 + l.pulse * 0.8;
      l.halo.material.opacity = l.flash * 0.9 + l.early * 0.35 + l.pulse * 0.15;
      l.halo.scale.setScalar(1 + (1 - l.flash) * 0.5 * l.flash);
    }
    this.pond.uniforms.time.value = t * calm;
    const pools = this.pond.uniforms.poolPulse.value;
    if (this.motion.matches) pools.set(0,0);
    else pools.multiplyScalar(Math.pow(.028,dt));
    this.gardenLights.forEach((s, i) => {
      s.material.opacity = .33 + (this.motion.matches ? 0 : .08 * Math.sin(t * 1.8 + i * .78));
    });
    const fungi=this.fairyMushrooms, fungusMotion=this.motion.matches?0:1;
    fungi.mat.forEach((m,i)=>{m.emissiveIntensity=.75+.13*Math.sin(t*1.05+i*1.6)*fungusMotion;});
    fungi.glow.forEach((p,i)=>{p.material.opacity=.19+.051*Math.sin(t*1.05+i*.7)*fungusMotion;});
    this.hitRings.forEach((ring) => {
      const age = (t - (ring.userData.hitAt ?? -1)) / 0.28;
      ring.visible = age < 1;
      if (!ring.visible) return;
      ring.scale.setScalar(this.motion.matches ? 1 : 0.82 + age * 0.48);
      ring.material.opacity = (1 - age) * (ring.userData.perfect ? 0.84 : 0.52);
    });
    // Моргание: у каждого свой счётчик, глазки на миг сплющиваются
    const blink = (u) => {
      if (u.blinkAt == null) u.blinkAt = t + 1 + Math.random() * 3;
      if (t > u.blinkAt + 0.14) u.blinkAt = t + 1.8 + Math.random() * 3.5;
      const k = t > u.blinkAt ? 0.12 : 1;
      for (const e of u.eyes) e.scale.y = k;
    };
    this.bob = (this.bob || 0) * Math.pow(0.004, dt);
    const side = (this.beatNo || 0) % 2 ? 1 : -1;
    this.swing = (this.swing || 0) + (side - (this.swing || 0)) * Math.min(1, dt * 7);
    for (const m of this.musicians) {
      const u = m.userData;
      u.hop *= Math.pow(0.01, dt);
      u.spin = (u.spin || 0) * Math.pow(.01, dt);
      const bounce = Math.sin((1-u.hop)*pie) * u.hop;
      const squash = this.bob*.071*calm, stretch = bounce*.21*calm, k = u.size;
      m.position.y = u.ground + bounce*.79*calm;
      m.scale.set(k*(1+squash-stretch*.45), k*(1-squash+stretch), k*(1+squash-stretch*.45));
      m.rotation.z = (Math.sin(t*1.6+m.position.x)*.032+this.swing*.068*Math.min(1,this.bob*8))*calm;
      m.rotation.y = u.facing + u.spin*.46*calm;
      u.body.scale.y = 1+Math.sin(t*1.8+m.position.x)*.014*calm;
      u.head.rotation.z = (Math.sin(t*1.7+m.position.x)*.06+u.hop*.14)*calm;
      u.head.rotation.x = (-.13-bounce*.34)*calm;
      if(u.gesture) u.gesture.rotation.z = (.05*Math.sin(t*2)+this.bob*.21+bounce*.42)*calm;
      if(u.tail) u.tail.rotation.y = Math.sin(t*4.4+m.position.x)*(.20+bounce*.42)*calm;
      blink(u);
    }
    if (this.owl) {
      const since = t - (this.owlBeat || -9);
      this.owl.userData.arm.rotation.z = -0.4 + Math.max(0, 1 - since * 3) * 0.9 * calm;
      this.owl.rotation.y = Math.sin(t * 0.7) * 0.15 * calm;
      const k = 1.14 * (1 + Math.sin(t * 1.5) * 0.015 * calm);
      this.owl.scale.set(k * (1 + this.bob * 0.06 * calm), k * (1 - this.bob * 0.08 * calm), k);
      blink(this.owl.userData);
    }
    // Падающая звезда раз в несколько секунд
    const me = this.meteor;
    if (me && calm === 1) {
      if (t > me.next) {
        const dirX = Math.random() < 0.5 ? 1 : -1;
        me.from.set(-dirX * (8 + Math.random() * 22), 24 + Math.random() * 10, HOUSE_Z - 12);
        me.dir.set(dirX * 26, -9 - Math.random() * 5, 0);
        me.at = t;
        me.next = t + 5 + Math.random() * 8;
      }
      const life = (t - me.at) / 1.1;
      me.parts.forEach((sp, i) => {
        const lt = life - i * 0.035;
        sp.material.opacity = lt > 0 && lt < 1 ? Math.sin(lt * pie) * (0.9 - i * 0.15) : 0;
        sp.position.copy(me.from).addScaledVector(me.dir, Math.max(0, lt) * 1.1);
      });
    }
    for (const a of this.aurora) a.material.uniforms.time.value = t * calm;
    this.stars.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.15;
    const ap = this.ambient.geometry.attributes.position,
      base = this.ambient.userData.base;
    for (let i = 0; i < ap.count; i++) {
      ap.setX(i, base[i * 3] + Math.sin(t * 0.4 + i) * 0.8 * calm);
      ap.setY(i, base[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.3) * 0.4 * calm);
    }
    ap.needsUpdate = true;
    // Огоньки гирлянды мигают, когда горят
    for (const b of this.bulbs) if (b.userData.lit) b.material.emissiveIntensity = 1.8 + Math.max(0, Math.sin(t * 4 + b.position.x)) * 1.2;
    this.chandelier.rotation.z = Math.sin(t*1.1)*(.016+.035*this.bob)*calm;
    this.stageGlow.material.opacity = .33+.15*this.bob;
    this.piano.pose(dt,this.motion.matches);
    const clef=this.countermelody;
    clef.pulse=this.motion.matches?0:clef.pulse*Math.pow(.19,dt);
    clef.group.visible=clef.pulse>.044;
    clef.mat.opacity=clef.pulse*.84;
    clef.halo.material.opacity=clef.pulse*.30;
    clef.group.rotation.y=Math.sin(t*.7)*.14;
    // Салют
    if (this.fireworks > 0) {
      this.fwAt -= dt;
      if (this.fwAt <= 0) {
        this.fireworks--;
        this.fwAt = 0.45;
        const at = new T.Vector3((Math.random() - 0.5) * 22, 12 + Math.random() * 8, HOUSE_Z + 4 + Math.random() * 10);
        const pal = [["#ff4f8b", "#ffd25f"], ["#3fe07a", "#7fe8ff"], ["#b47cff", "#ff8fd0"], ["#ffd25f", "#ffffff"]][Math.floor(Math.random() * 4)];
        this.burst(at, 60, pal, 7);
        if (this.onBoom) this.onBoom();
      }
    }
    const d = this.dummy;
    this.pool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 3 * dt;
        s.p.addScaledVector(s.v, dt);
      }
      d.position.copy(s.p);
      d.rotation.set(s.life * 7, s.life * 5, 0);
      d.scale.setScalar(Math.max(0, s.life / s.max) * s.s);
      d.updateMatrix();
      this.sparks.setMatrixAt(i, d.matrix);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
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
    this.fit(w / h);
    this.composer.render();
    const url = this.renderer.domElement.toDataURL("image/jpeg", 0.9);
    this.resize();
    return url;
  }
}
