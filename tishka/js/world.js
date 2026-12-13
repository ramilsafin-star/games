// 3D «Звездочёта Тишки»: обсерватория на крыше ночного города. Пол в клетку, стены, ящики, телескопы,
// лифт, мышонок Тишка, роботы-сторожа Бип с фонариком. Свет фонарика на полу считается так же, как обнаружение.
// Клетка (x, z) из sim.js — это мир (x, 0, z).
import * as T from "../vendor/three/three.module.min.js?v=4d105ea8";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js?v=4d105ea8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=4d105ea8";
import { EffectComposer } from "../vendor/three/postprocessing/EffectComposer.js?v=4d105ea8";
import { polish } from "./gfx.js?v=4d105ea8";
import { RenderPass } from "../vendor/three/postprocessing/RenderPass.js?v=4d105ea8";
import { UnrealBloomPass } from "../vendor/three/postprocessing/UnrealBloomPass.js?v=4d105ea8";
import { OutputPass } from "../vendor/three/postprocessing/OutputPass.js?v=4d105ea8";
import { coneRays, TUNE_R } from "./sim.js?v=4d105ea8";
import { nightSky, distantVillage, lantern, ivy, observatory, flowerpot, eaves, clayArtwork, timberArtwork, lensArtwork, enamelArtwork } from "./rooftops.js?v=terrace-2";
import { mouse, robot } from "./astronomers.js?v=terrace-2";

const pie = Math.PI;
const clamp = T.MathUtils.clamp;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, ...extra });
const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const glowing = (color, k = 2) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const WALL_H = 1.0,
  BOX_H = 0.72;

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
function starShape(r1 = 0.5, r2 = 0.22) {
  const s = new T.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k * pie) / 5 + pie / 2,
      r = k % 2 ? r2 : r1;
    k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}
const textSprite = (text, color, size) => {
  const tex = canvasTexture(128, 128, (x) => {
    x.font = "900 104px system-ui, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineWidth = 16;
    x.strokeStyle = "#3a1f7a";
    x.strokeText(text, 64, 70);
    x.fillStyle = color;
    x.fillText(text, 64, 70);
  });
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.setScalar(size);
  s.renderOrder = 10;
  return s;
};

const meshAt = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
};
const axisY = new T.Vector3(0, 1, 0);

// Geometry, materials and maps in this group belong to a room, except for the shared glow sprite.
function disposeRoom(group) {
  const geometries = new Set(), materials = new Set(), maps = new Set();
  group.traverse(o => {
    if (o.geometry && !o.userData.keep) geometries.add(o.geometry);
    for (const mat of [o.material].flat()) if (mat) materials.add(mat);
    if (o.userData.ownedMaps) for (const map of o.userData.ownedMaps) maps.add(map);
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => {
    if (m.map && m.map !== glowTex) maps.add(m.map);
    m.dispose();
  });
  maps.forEach(map => map.dispose());
  group.clear();
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();
    this.camera = new T.PerspectiveCamera(40, 1, 0.1, 800);
    this.scene.add(new T.HemisphereLight(0xa6c8f6, 0x7d444a, 1.30));
    this.key = new T.DirectionalLight(0xffd0a4, 2.15);
    const rimLight = new T.DirectionalLight(0x87bcff, 1.4);
    rimLight.position.set(7, 5, -8);
    this.scene.add(rimLight);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
    this.key.shadow.bias = -0.001;
    this.scene.add(this.key, this.key.target);
    this.time = 0;
    this.tweens = [];
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.34, 0.42, 1.22);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    polish(this.composer, {vibrance: .17, contrast: .09, vignette: .15, sharpen: .18});
    this.glow = { on: true, slow: 0, seen: 0 };
    this.raycaster = new T.Raycaster();
    this.floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.sky = nightSky();
    this.scene.add(this.sky);
    this.roomGroup = new T.Group();
    this.scene.add(this.roomGroup);
    this.makeParticles();
    this.resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      if (this.room) this.fit();
    };
    new ResizeObserver(this.resize).observe(canvas);
    this.onFrame = null;
    this.last = 0;
    this.renderer.setAnimationLoop((ms) => this.frame(ms));
  }
  tween(seconds, update) {
    return new Promise((done) => this.tweens.push({ at: this.time, dur: this.motion.matches ? seconds * 0.5 : seconds, update, done }));
  }
  // ---------- Терраса обсерватории ----------
  setRoom(game) {
    const G = this.roomGroup;
    disposeRoom(G);
    // Finish old animations before replacing the room meshes they reference.
    for (const t of this.tweens) t.done();
    this.tweens.length = 0;
    this.joyAt = -9;
    this.game = game;
    const room = this.room = game.room;
    const { w, h } = room;

    this.backdrop = new T.Group();
    this.backdrop.side = null;
    G.add(this.backdrop);
    const slab = meshAt(G, new RoundedBoxGeometry(w + .9, 1.02, h + .9, 2, .14),
      matte("#493445"), w / 2, -.55, h / 2);
    slab.receiveShadow = true;
    meshAt(G, new RoundedBoxGeometry(w + 1.12, .14, h + 1.12, 2, .045),
      glossy("#733c40", {roughness:.65}), w/2, -.14, h/2);
    meshAt(G, new RoundedBoxGeometry(w + .75, .19, h + .75, 2, .055),
      matte("#332d44"), w/2, -.81, h/2);
    const braces = new T.InstancedMesh(new RoundedBoxGeometry(.17,.61,.19,1,.04), matte("#674136"), 2*(w+h));
    const brace = new T.Object3D();
    let br=0;
    for (const front of [true,false]) {
      for (let x=0;x<w;x++){
        brace.position.set(x+.5,-.51,front?h+.47:-.47);
        brace.updateMatrix();
        braces.setMatrixAt(br++,brace.matrix);
      }
      for (let z=0;z<h;z++){
        brace.position.set(front?w+.47:-.47,-.51,z+.5);
        brace.updateMatrix();
        braces.setMatrixAt(br++,brace.matrix);
      }
    }
    G.add(braces, eaves(w,h));
    this.lanterns = [];
    for (const x of [0.26, w - .26]) for (const z of [.24, h - .24]) {
      const l = lantern(), halo = glowSprite("#ff9d4f", 1.62, .62);
      l.g.position.set(x,.47,z);
      halo.position.set(x,.81,z);
      halo.renderOrder = 4;
      this.lanterns.push({halo, glass:l.glass});
      G.add(l.g, halo);
      if ((x < 1) === (z < 1)) {
        const lamp = new T.PointLight(0xff9f58, 1.9, 2.6, 1.8);
        lamp.position.set(x,.86,z);
        G.add(lamp);
      }
    }
    for (const [x,z,r] of [[.14,h+.25,0],[w-.72,h+.2,0],[w+.24,.95,pie/2],[-.26,1.3,-pie/2]]) {
      const leaves = ivy(Math.round(x*19+z*13), 1.58);
      leaves.position.set(x,.45,z);
      leaves.rotation.y = r;
      G.add(leaves);
    }
    for(const [x,z] of [[.66,.47],[w-.78,.39],[w-.71,h-.6],[.81,h-.59]]){
      const flor=flowerpot();
      flor.position.set(x,.47,z);
      G.add(flor);
    }
    const floorTex = clayArtwork();
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
    floorTex.repeat.set(w / 4, h / 4);
    const floor = meshAt(G, new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({map:floorTex,roughness:.84}), w/2,0,h/2);
    floor.rotation.x = -pie / 2;
    floor.receiveShadow = true;
    // Стены и ящики
    const wallGeo = new RoundedBoxGeometry(1, WALL_H, 1, 2, 0.08);
    const wallMat = matte("#ffffff");
    const capGeo = new RoundedBoxGeometry(1.06, .16, 1.02, 2, .052);
    const roofUV=capGeo.attributes.uv;
    for(let i=0;i<roofUV.count;i++) roofUV.setXY(i,.01+roofUV.getX(i)*.236,.01+roofUV.getY(i)*.236);
    const capMat = glossy("#ffffff", { map:clayArtwork(),roughness:.74,clearcoat:.13 });
    const boxTex = timberArtwork();
    // Brass corner plates on real timber cargo; they're hiding places, not light sources.
    const cornersGeo = new T.BoxGeometry(.115,.12,.115);
    const cornerMat = glossy("#ac7742", {metalness:.5,roughness:.44});
    const boxGeo = new RoundedBoxGeometry(0.92, BOX_H, 0.92, 2, 0.06);
    const boxMat = new T.MeshStandardMaterial({ map: boxTex, roughness: 0.7 });
    let walls = 0,
      boxes = 0;
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const c = room.cell(x, z);
        if (c === "#") walls++;
        if (c === "B") boxes++;
      }
    const wallMesh = new T.InstancedMesh(wallGeo, wallMat, walls),
      capMesh = new T.InstancedMesh(capGeo, capMat, walls),
      boxMesh = new T.InstancedMesh(boxGeo, boxMat, Math.max(1, boxes)),
      cornerMesh = new T.InstancedMesh(cornersGeo, cornerMat, Math.max(1, boxes * 8));
    const wallColors = ["#4c455f","#58516a","#59526d","#625973","#6e5d77"];
    const capColors = ["#fb979e","#f4a1a1","#f7a3ac","#ffc0af","#f5a0a9"];
    const palette = (a, x,z) => new T.Color(a[(x*17+z*31+(x*z)%7)%a.length]);
    const d = new T.Object3D();
    let wi = 0,
      bi = 0, ci = 0;
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        const c = room.cell(x, z);
        if (c === "#") {
          // Внешние стены ниже: лучше видно комнату
          const outer = x === 0 || z === 0 || x === w - 1 || z === h - 1;
          const hh = outer ? 0.55 : 1;
          d.position.set(x + 0.5, (WALL_H * hh) / 2, z + 0.5);
          d.scale.set(1, hh, 1);
          d.rotation.set(0, 0, 0);
          d.updateMatrix();
          wallMesh.setMatrixAt(wi, d.matrix);
          wallMesh.setColorAt(wi, palette(wallColors,x,z));
          d.position.y = WALL_H * hh;
          d.scale.set(1, 1, 1);
          d.updateMatrix();
          capMesh.setMatrixAt(wi, d.matrix);
          capMesh.setColorAt(wi++, outer ? palette(capColors,x,z) : new T.Color("#a49fdf"));
        } else if (c === "B") {
          d.position.set(x + 0.5, BOX_H / 2, z + 0.5);
          d.scale.set(1, 1, 1);
          d.rotation.set(0, ((x * 7 + z * 3) % 5) * 0.06 - 0.12, 0);
          d.updateMatrix();
          boxMesh.setMatrixAt(bi++, d.matrix);
          const roll = d.rotation.y;
          for(const j of [-.39,.39]) for(const k of [-.39,.39]) for(const y of [.054,BOX_H-.047]){
            d.position.set(x+.5+j*Math.cos(roll)+k*Math.sin(roll), y, z+.5-j*Math.sin(roll)+k*Math.cos(roll));
            d.updateMatrix();
            cornerMesh.setMatrixAt(ci++,d.matrix);
          }
        }
      }
    boxMesh.count = bi;
    cornerMesh.count = ci;
    for (const m of [wallMesh, capMesh, boxMesh, cornerMesh]) {
      m.castShadow = m.receiveShadow = true;
      G.add(m);
    }
    // Дверь-люк, лифт, телескопы, звёздочка
    const door = new T.Group();
    const hatch = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.05, 32), glossy("#29546a", {metalness:.23}));
    hatch.position.y = 0.03;
    door.add(hatch);
    const hatchRing = new T.Mesh(new T.TorusGeometry(0.42, 0.04, 8, 32), glossy("#d5a155", { metalness: .63 }));
    hatchRing.rotation.x = pie / 2;
    hatchRing.position.y = 0.06;
    door.add(hatchRing);
    const compass = meshAt(door, new T.ShapeGeometry(starShape(.25,.095), 2),
      new T.MeshBasicMaterial({color:"#f2c07d",side:T.DoubleSide}), 0,.061,0);
    compass.rotation.x=-pie/2;
    door.position.set(room.door[0], 0, room.door[1]);
    G.add(door);
    this.elevator = this.makeElevator();
    this.elevator.group.position.set(room.exit[0], 0, room.exit[1]);
    G.add(this.elevator.group);
    this.scopes = game.terms.map((tm, i) => {
      const s = this.makeTelescope(i, game.def.sky);
      s.group.position.set(tm.x, 0, tm.z);
      G.add(s.group);
      return s;
    });
    if (game.star) {
      const st = new T.Mesh(new T.ExtrudeGeometry(starShape(0.32, 0.14), { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), glowing("#ffd25f", 1.4));
      st.geometry.center();
      st.position.set(game.star.x, 0.55, game.star.z);
      st.castShadow = true;
      const halo = glowSprite("#ffe066", 1.4, 0.7);
      halo.position.copy(st.position);
      G.add(st, halo);
      this.starMesh = { mesh: st, halo };
    } else this.starMesh = null;
    // Тишка
    this.mouse = mouse();
    G.add(this.mouse.group);
    // Силуэт Тишки сквозь стены: виден, даже когда он за ящиком
    // Рисуется после стен, но до самого Тишки: виден только там, где его закрывают стена или ящик
    this.ghost = new T.Group();
    const ghostMat = new T.MeshBasicMaterial({ color: "#8fdcff", depthWrite: false, depthFunc: T.GreaterDepth });
    this.mouse.group.traverse((o) => {
      if (!o.isMesh) return;
      o.renderOrder = 2;
      if (!o.userData.occlusionSilhouette) return;
      const m = new T.Mesh(o.geometry, ghostMat);
      m.userData.src = o;
      m.userData.keep = true;
      m.renderOrder = 1;
      this.ghost.add(m);
    });
    G.add(this.ghost);
    // Роботы и их свет
    this.bots = game.guards.map(() => {
      const r = robot();
      r.group.userData.ownedMaps = Object.values(r.tex);
      G.add(r.group);
      const n = 44;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array((n + 2) * 3), 3));
      geo.setAttribute("edge", new T.BufferAttribute(new Float32Array(n + 2), 1));
      const idx = [];
      for (let k = 0; k < n; k++) idx.push(0, k + 1, k + 2);
      geo.setIndex(idx);
      const cone = new T.Mesh(
        geo,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
          uniforms: { color: { value: new T.Color("#ffe27a") }, time: { value: 0 } },
          vertexShader: "attribute float edge; varying float vEdge; varying vec3 vPos; void main(){ vEdge = edge; vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
          fragmentShader: `uniform vec3 color; uniform float time; varying float vEdge; varying vec3 vPos;
            void main(){ float a = .62 * (1.0 - vEdge * .56);
              float ripple = .04 * sin(vEdge * 18.0 - time * 4.0);
              gl_FragColor = vec4(color * (a + ripple) * 1.28, a + ripple); }`,
        }),
      );
      cone.frustumCulled = false;
      cone.renderOrder = 2;
      G.add(cone);
      // A soft translucent volume joins the physical lamp to the existing simulation-clipped footprint.
      const sheetGeo=new T.BufferGeometry();
      sheetGeo.setAttribute("position",new T.BufferAttribute(new Float32Array(9),3));
      const sheet = new T.Mesh(sheetGeo,new T.ShaderMaterial({
        uniforms:{tint:{value:new T.Color("#ffbb58")}},
        side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        vertexShader:`varying vec3 wp; void main(){wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 wp; uniform vec3 tint; void main(){
          float strength=.24*smoothstep(.03,1.2,wp.y);
          gl_FragColor=vec4(tint,strength);}`,
      }));
      sheet.frustumCulled=false;
      G.add(sheet);
      const q = textSprite("?", "#ffe066", 0.9);
      q.visible = false;
      G.add(q);
      const light = new T.PointLight(0xffcf85, 1.9, 3.2, 1.5);
      G.add(light);
      return { ...r, cone, n, q, light, sheet };
    });
    // Светлячок, путь и кольцо цели
    this.firefly = new T.Group();
    const fb = new T.Mesh(new T.SphereGeometry(0.1, 12, 10), new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.4, 0.8), toneMapped: false }));
    this.firefly.add(fb);
    const fg = glowSprite("#e8ff7a", 1.1, 0.9);
    this.firefly.add(fg);
    for (const s of [-1, 1]) {
      const wing = new T.Mesh(new T.CircleGeometry(0.09, 12), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.6, side: T.DoubleSide }));
      wing.position.set(s * 0.1, 0.06, 0);
      wing.userData.s = s;
      this.firefly.add(wing);
    }
    this.firefly.visible = false;
    G.add(this.firefly);
    this.pathDots = new T.InstancedMesh(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 }), 200);
    this.pathDots.count = 0;
    this.pathDots.frustumCulled = false;
    G.add(this.pathDots);
    this.target = new T.Mesh(new T.RingGeometry(0.22, 0.32, 32), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
    this.target.rotation.x = -pie / 2;
    this.target.visible = false;
    G.add(this.target);
    // Свет над комнатой
    this.key.position.set(w / 2 - 4, 14, h / 2 + 6);
    this.key.target.position.set(w / 2, 0, h / 2);
    this.fit();
  }
  makeTelescope(i, sky) {
    const g = new T.Group(), mount = new T.Group(), tube = new T.Group();
    const brass = glossy("#e6ac50", {metalness:.65,roughness:.27,emissive:"#a34f20",emissiveIntensity:.13});
    const edge = glossy("#ffcf72", {metalness:.6,roughness:.22,emissive:"#a95c32",emissiveIntensity:.17});
    const iron = glossy("#283347", {metalness:.5,roughness:.36});
    const wood = matte("#854536", {map:timberArtwork(),color:"#ffffff"});
    const enamel = glossy("#ffffff", {map:enamelArtwork(),roughness:.34,metalness:.1});
    const tubeCol = ["#a180ff","#7bcbff","#b28aff","#90ccff"][i%4];
    // Tripod with faceted timber, brass shoes and cap rivets.
    for(let k=0;k<3;k++){
      const a=k*pie*2/3-.16, x=Math.cos(a), z=Math.sin(a);
      function strut(geo,mat,from,to) {
        const start=new T.Vector3(x*from[0],from[1],z*from[0]), end=new T.Vector3(x*to[0],to[1],z*to[0]);
        const obj=meshAt(g,geo,mat);
        obj.position.copy(start).lerp(end,.5);
        obj.quaternion.setFromUnitVectors(axisY,end.sub(start).normalize());
        return obj;
      }
      strut(new RoundedBoxGeometry(.13,.74,.15,2,.034),wood,[.375,.085],[.14,.795]);
      strut(new RoundedBoxGeometry(.16,.18,.18,2,.032),brass,[.4,.03],[.35,.2]);
      strut(new RoundedBoxGeometry(.158,.126,.168,2,.028),brass,[.181,.64],[.145,.761]);
      meshAt(g,new T.SphereGeometry(.027,10,7),edge,x*.466,.136,z*.466);
    }
    meshAt(g,new T.CylinderGeometry(.235,.228,.135,24),brass,0,.795,0);
    meshAt(g,new T.CylinderGeometry(.157,.17,.1,24),iron,0,.895,0);
    mount.position.y=.95;
    g.add(mount);
    mount.add(tube);
    const pivot=meshAt(mount,new T.CylinderGeometry(.167,.167,.41,20),iron,0,0,0);
    pivot.rotation.x=pie/2;
    const wheel=meshAt(mount,new T.CylinderGeometry(.16,.16,.069,24),brass,0,0,.235);
    wheel.rotation.x=pie/2;
    const knob=meshAt(mount,new T.ShapeGeometry(starShape(.09,.043),2),glowing("#ffdf92",.2),0,0,.277);
    const cir = (r, small, len, y, mat) => meshAt(tube,new T.CylinderGeometry(r,small,len,32,1,true),mat,0,y,0);
    cir(.19,.084,.54,-.281,enamel);
    cir(.258,.157,.61,.235,enamel);
    cir(.078,.06,.18,-.578,iron);
    // A brass focus sleeve moves during real alignment; it is decorative only.
    const focus=new T.Group(); focus.position.y=-.194; tube.add(focus);
    meshAt(focus,new T.CylinderGeometry(.194,.194,.085,24,1,true),brass);
    const cog=new T.InstancedMesh(new T.BoxGeometry(.044,.058,.043),edge,18);
    const tick=new T.Object3D();
    for(let j=0;j<cog.count;j++){
      const a=j*pie*2/cog.count;
      tick.position.set(Math.sin(a)*.194,0,Math.cos(a)*.194);
      tick.rotation.y=a;tick.updateMatrix();cog.setMatrixAt(j,tick.matrix);
    }
    focus.add(cog);
    meshAt(focus,new T.SphereGeometry(.041,10,7),glowing("#ffd588",.48),0,.017,.217);
    const glassRing=meshAt(tube,new T.TorusGeometry(.24,.007,5,32),edge,0,.605,0);
    glassRing.rotation.x=pie/2;
    const band = (r,y,mat,thickness=.024) => {
      const b=meshAt(tube,new T.TorusGeometry(r,thickness,8,32),mat,0,y,0);
      b.rotation.x=pie/2;
    };
    cir(.279,.255,.087,.534,brass);
    cir(.29,.284,.064,.589,edge);
    band(.269,.626,edge,.025);
    band(.16,-.069,brass,.028);
    band(.19,.076,edge,.022);
    band(.085,-.506,brass,.018);
    band(.072,-.654,edge,.016);
    const optic = new T.ShaderMaterial({
      uniforms:{image:{value:lensArtwork()},focusLevel:{value:0},opticalClock:{value:0}},
      vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        uniform sampler2D image;uniform float focusLevel,opticalClock;varying vec2 p;
        void main(){
          vec2 d=p-.5;
          float r=length(d)*2.;
          vec3 sky=texture2D(image,.5+d*(1.12-.12*focusLevel)).rgb;
          float glassRim=smoothstep(.72,.955,r)*(1.-smoothstep(.955,1.,r));
          float sweep=sin(atan(d.y,d.x+.00001)*2.8-opticalClock*1.1);
          float surface=exp(-6.*abs(d.y+.18+.32*d.x- .08*sin(opticalClock)));
          vec3 tint=vec3(.22,.6,1.);
          sky=sky*(.72+.40*focusLevel)+tint*(glassRim*(.10+.16*focusLevel)+surface*.055);
          sky+=vec3(.58,.32,1.)*pow(max(0.,1.-r),2.8)*focusLevel*(.25+.14*sweep);
          gl_FragColor=vec4(sky,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const lens=meshAt(tube,new T.CircleGeometry(.253,44),optic,0,.607,0);
    lens.name="Focusing galaxy lens";
    lens.userData.ownedMaps=[optic.uniforms.image.value];
    lens.rotation.x=-pie/2;
    const lensGlint = glowSprite("#b0d7ff",1.3,0);
    lensGlint.position.y=.65;
    tube.add(lensGlint);
    const spec = meshAt(tube,new T.SphereGeometry(1,24,10),
      new T.MeshPhysicalMaterial({color:"#b4e6ff",opacity:.18,transparent:true,roughness:.09,metalness:.35,clearcoat:1,depthWrite:false}),0,.618,0);
    spec.scale.set(.248,.038,.248);
    const ringBase = meshAt(g,new T.RingGeometry(TUNE_R-.043,TUNE_R,56),
      new T.MeshBasicMaterial({color:"#ffdf9a",transparent:true,opacity:.72,side:T.DoubleSide,depthWrite:false}),0,.022,0);
    ringBase.rotation.x=-pie/2;
    const marks = new T.InstancedMesh(new T.CircleGeometry(.034,6),ringBase.material,12), d = new T.Object3D();
    for(let j=0;j<12;j++){
      const a=(j/12)*pie*2;
      d.position.set(Math.sin(a)*(TUNE_R-.11),.023,Math.cos(a)*(TUNE_R-.11));
      d.rotation.x=-pie/2;
      d.updateMatrix();
      marks.setMatrixAt(j,d.matrix);
    }
    g.add(marks);
    const prog = meshAt(g,new T.RingGeometry(TUNE_R-.095,TUNE_R,56,1,0,.001),
      new T.MeshBasicMaterial({color:new T.Color(1.6,1.4,.4),transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}),0,.027,0);
    prog.rotation.x=-pie/2;
    // The aligned beam starts at the same lens that turns, not at the middle of the tile.
    const beam = meshAt(g,new T.CylinderGeometry(.36,.1,13,16,1,true),
      new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
        uniforms:{tint:{value:new T.Color(tubeCol)},alpha:{value:0}},
        vertexShader:`varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 p; uniform vec3 tint; uniform float alpha;
          void main(){gl_FragColor=vec4(tint,alpha*pow(1.-p.y,3.));}`}));
    beam.visible=false;
    const sparkle=glowSprite(tubeCol,1.5,0);
    g.add(sparkle);
    const chart=new T.Group();
    chart.name = "Telescope projected stars";
    chart.userData.constellation = sky?.name;
    chart.visible = false;
    g.add(chart);
    // Keep the observable star chart consistent with the one earned in the atlas.
    const stars = sky?.stars || [], lines = sky?.lines || [];
    const points = stars.map(([x, y]) => new T.Vector3((x - .5) * 2.06, (.5 - y) * 1.56, 0));
    const starInk = new T.MeshBasicMaterial({color:new T.Color(tubeCol).lerp(new T.Color("#ffeac0"),.54).multiplyScalar(1.34),
      transparent:true, depthWrite:false, toneMapped:false, blending:T.AdditiveBlending, opacity:0});
    const nodes = new T.InstancedMesh(new T.IcosahedronGeometry(.052,1), starInk, points.length);
    const haloInk = new T.ShaderMaterial({
      uniforms:{tone:{value:new T.Color(tubeCol)}, reveal:{value:0}},
      vertexShader:`
        varying vec2 p;
        void main(){
          p=uv-.5;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform vec3 tone; uniform float reveal; varying vec2 p;
        void main(){
          vec2 d=abs(p);
          float haze=exp(-19.*dot(p,p));
          float edge=1.-smoothstep(.19,.5,length(p));
          float cross=(exp(-54.*d.x)+exp(-54.*d.y))*.19;
          gl_FragColor=vec4(tone,reveal*edge*(haze*.46+cross));
          #include <colorspace_fragment>
        }`,
      transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    });
    const halos = new T.InstancedMesh(new T.PlaneGeometry(.5,.5), haloInk, points.length);
    const point = new T.Object3D();
    points.forEach((v,j) => {
      const intensity = j % 3 === 0 ? 1.16 : .83;
      point.position.copy(v);
      point.scale.setScalar(intensity);
      point.updateMatrix();
      nodes.setMatrixAt(j, point.matrix);
      halos.setMatrixAt(j, point.matrix);
    });
    const ink = new T.LineBasicMaterial({color:tubeCol,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
    const edges = lines.flatMap(([a,b]) => points[a] && points[b] ?
      [points[a].clone().setZ(-.025), points[b].clone().setZ(-.025)] : []);
    const line = new T.LineSegments(new T.BufferGeometry().setFromPoints(edges), ink);
    line.name = "Constellation edges";
    chart.add(halos,line,nodes);
    g.traverse(o=>{if(o.isMesh && o!==beam && o!==ringBase && o!==prog && o!==marks && o!==spec && o!==nodes && o!==halos)o.castShadow=true;});
    mount.rotation.y=.48+i*1.52;
    tube.rotation.z=-1.05;
    return {group:g,mount,tube,lens,lensGlint,prog,ringBase,beam,sparkle,chart,starInk,haloInk,ink,tubeCol,last:-1,knob,focus,yaw:mount.rotation.y};
  }
  makeElevator() {
    const g = new T.Group();
    const frame = glossy("#8c684e", { roughness: .48, metalness:.34 });
    const back = new T.Mesh(new RoundedBoxGeometry(0.95, 1.5, 0.12, 2, 0.05), frame);
    back.position.set(0, 0.75, -0.42);
    g.add(back);
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new RoundedBoxGeometry(0.12, 1.5, 0.9, 2, 0.05), frame);
      post.position.set(s * 0.47, 0.75, 0);
      g.add(post);
    }
    const roof = new T.Mesh(new RoundedBoxGeometry(1.05, 0.14, 1.0, 2, 0.05), glossy("#854454"));
    roof.position.y = 1.55;
    g.add(roof);
    const lamp = new T.Mesh(new T.SphereGeometry(0.1, 14, 10), new T.MeshStandardMaterial({ color: "#ff4f6d", emissive: "#ff4f6d", emissiveIntensity: 2.4 }));
    lamp.position.set(0, 1.72, 0);
    g.add(lamp);
    const doors = [];
    for (const s of [-1, 1]) {
      const d = new T.Mesh(new T.BoxGeometry(0.42, 1.36, 0.05), new T.MeshPhysicalMaterial({ color: "#52778f", roughness: .17, transparent: true, opacity: .73, clearcoat: .65 }));
      d.position.set(s * 0.21, 0.72, 0.42);
      g.add(d);
      doors.push(d);
    }
    const pad = new T.Mesh(new T.RingGeometry(0.3, 0.42, 32), new T.MeshBasicMaterial({ color: new T.Color(0.6, 2.0, 0.9), transparent: true, opacity: 0, side: T.DoubleSide, toneMapped: false }));
    pad.rotation.x = -pie / 2;
    pad.position.y = 0.03;
    g.add(pad);
    const arrow = new T.Mesh(new T.ConeGeometry(0.16, 0.3, 4), glowing("#7dff9a", 2));
    arrow.rotation.x = pie;
    arrow.position.y = 2.1;
    arrow.visible = false;
    g.add(arrow);
    g.traverse((o) => o.isMesh && (o.castShadow = true));
    return { group: g, lamp, doors, pad, arrow, open: false };
  }
  // Камера сверху-спереди, вся комната в кадре при любой форме экрана.
  // На вертикальном экране камера заходит сбоку: длинная сторона комнаты идёт вдоль экрана.
  // Сверху остаётся место под шапку с кнопками.
  fit(aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight)) {
    const { w, h } = this.room;
    const cam = this.camera,
      tilt = T.MathUtils.degToRad(50);
    const side = aspect < 0.85;
    const across = side ? h : w,
      deep = side ? w : h;
    cam.fov = 36;
    cam.aspect = aspect;
    cam.clearViewOffset();
    const vf = T.MathUtils.degToRad(cam.fov),
      hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const needV = ((deep + 1.5) * Math.sin(tilt) + 1.4) * 1.18,
      needH = across + 2.7;
    const dist = Math.max(needV / 2 / Math.tan(vf / 2), needH / 2 / Math.tan(hf / 2)) * 1.03;
    const c = new T.Vector3(w / 2, 0.2, h / 2);
    const back = side ? new T.Vector3(-1, 0, .055) : new T.Vector3(.08, 0, 1);
    cam.position.copy(c).addScaledVector(back, Math.cos(tilt) * dist).add(new T.Vector3(0, Math.sin(tilt) * dist, 0));
    cam.lookAt(c);
    cam.updateProjectionMatrix();
    // Картинку чуть вниз — под шапку
    const full = 1000,
      fh = full / aspect;
    cam.setViewOffset(full, fh, 0, -fh * 0.045, full, fh);
    this.side = side;
    this.sky.material.uniforms.aspect.value = aspect;
    if (this.backdrop.side !== side) {
      disposeRoom(this.backdrop);
      this.backdrop.add(distantVillage(w,h,side));
      const obs=observatory();
      if(side){
        obs.g.rotation.y=-pie/2;
        obs.g.position.set(w+.64,.23,h-.76);
      }else obs.g.position.set(.42,.23,-.76);
      this.backdrop.add(obs.g);
      this.backdrop.side=side;
      this.orbit=obs.orbit;
    }
  }
  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new T.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const p = new T.Vector3();
    return this.raycaster.ray.intersectPlane(this.floorPlane, p) ? [p.x, p.z] : null;
  }
  screen(x, z, y = 0) {
    const v = new T.Vector3(x, y, z).project(this.camera),
      r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }
  // ---------- События ----------
  caught(at, g) {
    this.puff(at, "#ffffff", 22);
    this.burst([at[0], 0.6, at[1]], 16, ["#ffe066", "#ffffff"], 3);
    const door = this.room.door;
    this.puff(door, "#b8e8ff", 16);
    if (g) {
      const bot = this.bots[this.game.guards.indexOf(g)];
      if (bot) {
        const ex = textSprite("!", "#ff8f3f", 1.1);
        ex.position.copy(bot.group.position).add(new T.Vector3(0, 2.2, 0));
        this.roomGroup.add(ex);
        this.tween(1.2, (p) => {
          ex.position.y = bot.group.position.y + 2.2 + Math.sin(p * pie) * 0.4;
          ex.material.opacity = 1 - Math.max(0, p - 0.7) / 0.3;
        }).then(() => ex.removeFromParent());
      }
    }
  }
  tuned(i) {
    const s = this.scopes[i];
    if (!s) return;
    const p = s.group.position;
    this.joyAt = this.time;
    this.burst([p.x, 1, p.z], 40, ["#ffe066", s.tubeCol, "#ffffff"], 4);

    this.tween(0.4, (q) => {
      s.lensGlint.material.opacity = (1 - q) * 0.82;
      s.lensGlint.scale.setScalar(this.motion.matches ? 1.35 : 0.75 + q * 1.35);
    });
    s.beam.visible = true;
    if (!s.chart.userData.constellation) return;
    s.chart.visible = true;
    const show = q => {
      const reduced = this.motion.matches;
      const pulse = Math.min(1, q * 5, (1 - q) * 3);
      s.starInk.opacity = pulse * .98;
      s.haloInk.uniforms.reveal.value = pulse * .92;
      s.ink.opacity = pulse * .80;
      s.chart.scale.setScalar(reduced ? .95 : .82 + q * .30);
      s.chart.visible = q < 1;
    };
    show(0);
    this.tween(2.15, show);

  }
  gotStar() {
    if (!this.starMesh) return;
    const { mesh, halo } = this.starMesh;
    this.joyAt = this.time;
    this.burst([mesh.position.x, 0.6, mesh.position.z], 30, ["#ffe066", "#ffffff", "#ff9fd0"], 3.5);
    this.tween(0.5, (p) => {
      mesh.scale.setScalar(1 + p);
      mesh.position.y = 0.55 + p * 1.5;
      halo.material.opacity = 0.7 * (1 - p);
    }).then(() => {
      mesh.visible = false;
      halo.visible = false;
    });
  }
  opened() {
    const e = this.elevator;
    e.open = true;
    e.lamp.material.color.set("#7dff9a");
    e.lamp.material.emissive.set("#7dff9a");
    e.arrow.visible = true;
    this.tween(0.8, (p) => {
      e.doors[0].position.x = -0.21 - p * 0.3;
      e.doors[1].position.x = 0.21 + p * 0.3;
      e.pad.material.opacity = p;
    });
  }
  finished() {
    const p = this.room.exit;
    this.burst([p[0], 1, p[1]], 60, ["#7dff9a", "#ffe066", "#ff9fd0", "#7fe8ff"], 5);
  }
  // ---------- Частицы ----------
  makeParticles() {
    const n = 500;
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.07, 0), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2), toneMapped: false }), n);
    this.sparks.frustumCulled = false;
    this.pool = Array.from({ length: n }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, s: 1 }));
    this.next = 0;
    for (let i = 0; i < n; i++) this.sparks.setColorAt(i, new T.Color("#ffffff"));
    this.puffs = new T.InstancedMesh(new T.SphereGeometry(0.22, 12, 8), new T.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.85 }), 120);
    this.puffs.frustumCulled = false;
    this.puffPool = Array.from({ length: 120 }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1 }));
    this.puffNext = 0;
    for (let i = 0; i < 120; i++) this.puffs.setColorAt(i, new T.Color("#ffffff"));
    this.scene.add(this.sparks, this.puffs);
    this.dummy = new T.Object3D();
  }
  burst(at, count, colors, speed) {
    for (let k = 0; k < count; k++) {
      const s = this.pool[this.next];
      this.sparks.setColorAt(this.next, new T.Color(colors[k % colors.length]));
      this.next = (this.next + 1) % this.pool.length;
      s.p.set(at[0], at[1], at[2]);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      s.max = s.life = 0.5 + Math.random() * 0.6;
      s.s = 0.7 + Math.random();
    }
    this.sparks.instanceColor.needsUpdate = true;
  }
  puff(at, color, count) {
    for (let k = 0; k < count; k++) {
      const s = this.puffPool[this.puffNext];
      this.puffs.setColorAt(this.puffNext, new T.Color(color));
      this.puffNext = (this.puffNext + 1) % this.puffPool.length;
      s.p.set(at[0] + (Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.3, at[1] + (Math.random() - 0.5) * 0.4);
      s.v.set((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2);
      s.max = s.life = 0.6 + Math.random() * 0.4;
    }
    this.puffs.instanceColor.needsUpdate = true;
  }
  // ---------- Кадр ----------
  sync(dt) {
    const g = this.game;
    if (!g) return;
    const t = this.time,
      calm = this.motion.matches ? 0.3 : 1;
    // Tishka leans into the stride; the face, scarf and paws can move without moving the hitbox.
    const m=this.mouse, p=g.p, hu=m.head.userData;
    m.group.position.set(p.x,0,p.z);
    const tuning=g.terms.find(tm=>tm.prog>0&&!tm.done);
    const atHome=Math.hypot(p.x-this.room.door[0],p.z-this.room.door[1])<.2;
    const dir=tuning&&!p.moving ? Math.atan2(tuning.z-p.z,tuning.x-p.x)
      : atHome&&!p.moving ? (this.side?2.54:1.04) : p.dir;
    const want=-dir+pie/2, cur=m.group.rotation.y;
    const dd=Math.atan2(Math.sin(want-cur),Math.cos(want-cur));
    m.group.rotation.y=cur+dd*Math.min(1,dt*11);
    hu.stride=(hu.stride||0)+dt*(p.moving?20:5);
    hu.pace=T.MathUtils.lerp(hu.pace||0,p.moving?1:0,Math.min(1,dt*12));
    const step=hu.stride, pace=hu.pace*calm, tune=tuning&&!p.moving?tuning.prog:0;
    const breath=Math.sin(t*2.7)*.008*calm;
    m.body.position.y=breath+Math.abs(Math.sin(step))*.043*pace;
    m.body.rotation.set(pace*.14+tune*.12,0,Math.sin(step)*.075*pace);
    m.feet.forEach(f=>{
      const phase=step+(f.userData.side>0?0:pie);
      f.position.z=.043+Math.sin(phase)*.119*pace;
      f.position.y=.067+Math.max(0,Math.cos(phase))*.062*pace;
      f.rotation.x=-Math.cos(phase)*pace*.29;
    });
    m.arms.forEach(a=>{
      const phase=step+(a.userData.side>0?0:pie);
      a.rotation.x=Math.sin(phase)*pace*.66-tune*(.38+.25*Math.sin(t*12));
      a.rotation.z=a.userData.side*(.21+pace*.14+tune*.13);
    });
    m.head.rotation.set(-pace*.09-tune*.13,tuning?0:Math.sin(t*.93)*.27*(1-pace)*calm,Math.sin(step)*.06*pace);
    if(hu.blinkAt==null||t>hu.blinkAt+.16) hu.blinkAt=t+1.6+Math.random()*2.9;
    m.pupils.forEach(eye=>eye.scale.y=calm===1&&t>hu.blinkAt?.14:1);
    let fear=0;
    for(const gd of g.guards) fear=Math.max(fear,gd.attention||0);
    hu.duck=T.MathUtils.lerp(hu.duck||0,Math.min(1,fear*1.6),Math.min(1,dt*8));
    const duck=hu.duck*calm;
    const joy=clamp(1-(t-this.joyAt)/.49,0,1)*calm;
    const up=joy>0?Math.sin((1-joy)*pie):0;
    m.body.position.y+=up*.19;
    m.body.scale.set(1+duck*.09-up*.05,1-duck*.21+up*.11,1+duck*.09-up*.05);
    m.ears.forEach((ear,i)=>{
      const twitch=(t*.63+i*.34)%2.5;
      ear.rotation.x=-duck*.68+Math.sin(step+i)*pace*.075+(twitch<.23?Math.sin(twitch/.23*pie*2)*.24*calm:0);
    });
    m.tail.rotation.y=Math.sin(t*(p.moving?8.7:2.55))*(.13+pace*.17)*calm;
    m.tail.rotation.x=Math.sin(step*.5)*.11*pace;
    m.scarf.rotation.y=Math.sin(t*5.2)*.1*calm+Math.sin(step)*.21*pace;
    m.scarf.rotation.x=-.14-pace*.35+Math.sin(t*5.8)*.16*calm;
    this.ghost.position.copy(m.group.position);
    this.ghost.rotation.copy(m.group.rotation);
    this.ghost.scale.copy(m.group.scale);
    // Силуэт повторяет позы частей тела
    m.group.updateMatrixWorld(true);
    const inv = (this.ghostInv ||= new T.Matrix4()).copy(m.group.matrixWorld).invert();
    const local = this.ghostLocal ||= new T.Matrix4();
    for (const gm of this.ghost.children) {
      const src = gm.userData.src;
      local.multiplyMatrices(inv, src.matrixWorld);
      local.decompose(gm.position, gm.quaternion, gm.scale);
    }
    // Роботы
    g.guards.forEach((gd, i) => {
      const b = this.bots[i];
      const step=t*11+i, stride=gd.moving?calm:0;
      b.group.position.set(gd.x, Math.abs(Math.sin(step))*.033*stride, gd.z);
      b.limbs.forEach(({leg,arm})=>{
        const a=step+(leg.userData.side>0?0:pie);
        leg.rotation.x=Math.sin(a)*.69*stride;
        arm.rotation.x=-Math.sin(a)*.53*stride;
      });
      b.head.rotation.z=Math.sin(t*2.1+i)*.047*calm;
      b.group.rotation.y = -gd.a + pie / 2;
      b.body.rotation.z = gd.moving ? Math.sin(t * 10) * 0.03 : 0;
      const alert = gd.attention > 0.05 || gd.distract;
      const mood = alert ? "alert" : "calm";
      if (b.mood !== mood) {
        b.mood = mood;
        b.screen.material.map = b.tex[mood];
      }
      b.bulb.material.color.setHSL(.52 - gd.attention * .46, .83, .57);
      b.bulb.material.emissive.copy(b.bulb.material.color);
      // Свет на полу: тот же расчёт, что и обнаружение
      const rays = coneRays(this.room, gd, b.n);
      const pos = b.cone.geometry.attributes.position,
        edge = b.cone.geometry.attributes.edge;
      pos.setXYZ(0, gd.x, 0.04, gd.z);
      edge.setX(0, 0);
      rays.forEach(([x, z], k) => {
        pos.setXYZ(k + 1, x, 0.04, z);
        edge.setX(k + 1, Math.min(1, Math.hypot(x - gd.x, z - gd.z) / gd.range));
      });
      pos.needsUpdate = edge.needsUpdate = true;
      b.cone.material.uniforms.time.value = t;
      b.cone.material.uniforms.color.value.set("#ffc93a").lerp(new T.Color("#ff5a2a"), gd.attention);
      b.light.position.set(gd.x + Math.cos(gd.a) * 1.2, 1.2, gd.z + Math.sin(gd.a) * 1.2);
      b.light.color.copy(b.cone.material.uniforms.color.value);
      const sheet=b.sheet.geometry.attributes.position;
      const left=rays[4], right=rays[rays.length-5];
      sheet.setXYZ(0,gd.x+Math.cos(gd.a)*.36, .91, gd.z+Math.sin(gd.a)*.36);
      sheet.setXYZ(1,left[0],.035,left[1]);
      sheet.setXYZ(2,right[0],.035,right[1]);
      sheet.needsUpdate=true;
      b.sheet.material.uniforms.tint.value.copy(b.cone.material.uniforms.color.value);
      // «?» растёт вместе со шкалой внимания
      b.q.visible = gd.attention > 0.02;
      b.q.position.set(gd.x, 2.05 + Math.sin(t * 8) * 0.05 * gd.attention, gd.z);
      b.q.scale.setScalar(0.5 + gd.attention * 0.7);
    });
    // Телескопы: кольцо настройки, луч у настроенных
    g.terms.forEach((tm, i) => {
      const s = this.scopes[i];
      const q = tm.done ? 1 : tm.prog;
      if (Math.abs(q - s.last) > 0.005) {
        s.last = q;
        s.prog.geometry.dispose();
        s.prog.geometry = new T.RingGeometry(TUNE_R - 0.12, TUNE_R, 48, 1, pie / 2, Math.max(0.001, q * pie * 2));
      }
      s.ringBase.material.opacity = tm.done ? 0 : .52+.16*Math.sin(t*2.35)*calm;
      s.prog.material.color.setRGB(tm.done ? 0.6 : 1.6, tm.done ? 2 : 1.4, tm.done ? 0.9 : 0.4);
      const yaw=s.yaw+q*.55+Math.sin(t*4)*Math.sin(q*pie)*.13*calm;
      s.mount.rotation.y=T.MathUtils.lerp(s.mount.rotation.y,yaw,Math.min(1,dt*7));
      s.knob.rotation.z=q*pie*2;
      s.focus.rotation.y=q*pie*1.6;
      s.focus.position.y=-.194 + q*.085;
      const pitch=-1.05+.81*q;
      s.tube.rotation.z=T.MathUtils.lerp(s.tube.rotation.z,pitch,Math.min(1,dt*10));
      s.lens.rotation.z=t*.22*calm;
      s.lens.material.uniforms.focusLevel.value=q;
      s.lens.material.uniforms.opticalClock.value=t*calm;
      if(tm.done){
        const aim=this.scopeAim || (this.scopeAim=new T.Vector3());
        aim.copy(axisY).applyQuaternion(s.tube.quaternion).applyQuaternion(s.mount.quaternion);
        s.beam.quaternion.setFromUnitVectors(axisY,aim);
        s.beam.position.copy(s.mount.position).addScaledVector(aim,.64+6.5);
        s.beam.material.uniforms.alpha.value=.32+Math.sin(t*2.4+i)*.13*calm;
        s.sparkle.position.copy(s.mount.position).addScaledVector(aim,.66);
        s.sparkle.material.opacity=.55+Math.sin(t*2.4+i)*.13*calm;
        if(s.chart.visible){
          s.chart.position.copy(s.mount.position).addScaledVector(aim,2.65);
          s.chart.quaternion.copy(this.camera.quaternion);
        }
      }
    });
    if (this.starMesh && this.starMesh.mesh.visible && !g.star.got) {
      this.starMesh.mesh.rotation.y = t * 2;
      this.starMesh.mesh.position.y = 0.55 + Math.sin(t * 3) * 0.08;
    }
    if (this.elevator.open) this.elevator.arrow.position.y = 2.1 + Math.abs(Math.sin(t * 4)) * 0.25;
    // Светлячок
    const f = g.fly;
    this.firefly.visible = !!f;
    if (f) {
      let x, z, y;
      if (f.phase === "go") {
        const q = Math.min(1, f.t / f.dur);
        x = f.from[0] + (f.to[0] - f.from[0]) * q;
        z = f.from[1] + (f.to[1] - f.from[1]) * q;
        y = 0.6 + Math.sin(q * pie) * 1.2;
      } else {
        x = f.to[0] + Math.cos(t * 6) * 0.35;
        z = f.to[1] + Math.sin(t * 6) * 0.35;
        y = 1 + Math.sin(t * 9) * 0.12;
      }
      this.firefly.position.set(x, y, z);
      for (const w of this.firefly.children) if (w.userData.s) w.rotation.y = w.userData.s * Math.sin(t * 40) * 0.9;
    }
    // Путь к цели — точки
    const d = this.dummy;
    let k = 0;
    if (p.path.length) {
      let prev = [p.x, p.z];
      for (const q of p.path) {
        const len = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
        for (let s = 0.35; s < len && k < 200; s += 0.35) {
          d.position.set(prev[0] + ((q[0] - prev[0]) * s) / len, 0.06, prev[1] + ((q[1] - prev[1]) * s) / len);
          d.scale.setScalar(1);
          d.rotation.set(0, 0, 0);
          d.updateMatrix();
          this.pathDots.setMatrixAt(k++, d.matrix);
        }
        prev = q;
      }
      const end = p.path.at(-1);
      this.target.visible = true;
      this.target.position.set(end[0], 0.05, end[1]);
      this.target.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
    } else this.target.visible = false;
    this.pathDots.count = k;
    this.pathDots.instanceMatrix.needsUpdate = true;
  }
  frame(ms) {
    if (document.hidden) return;
    const dt = this.last ? clamp((ms - this.last) / 1000, 0, 0.1) : 0;
    this.last = ms;
    this.time += dt;
    for (const tw of [...this.tweens]) {
      const p = clamp((this.time - tw.at) / tw.dur, 0, 1);
      tw.update(p);
      if (p === 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    if (this.onFrame) this.onFrame(dt);
    this.sync(dt);
    const motion=this.motion.matches?0:1;
    this.sky.material.uniforms.t.value=this.time;
    this.sky.material.uniforms.motion.value=motion;
    if(this.orbit) this.orbit.rotation.y+=dt*.32*motion;
    (this.lanterns||[]).forEach(({halo,glass},i)=>{
      const flutter=(Math.sin(this.time*5.4+i*2)+Math.sin(this.time*9.3+i))*.09*motion;
      halo.material.opacity=.58+flutter;
      glass.material.emissiveIntensity=1.48+flutter;
    });
    const d = this.dummy;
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
        s.v.multiplyScalar(Math.pow(0.2, dt));
        s.p.addScaledVector(s.v, dt);
      }
      const f = s.life > 0 ? s.life / s.max : 0;
      d.position.copy(s.p);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(f > 0 ? 1.3 - f * 0.6 : 0);
      d.updateMatrix();
      this.puffs.setMatrixAt(i, d.matrix);
    });
    this.puffs.instanceMatrix.needsUpdate = true;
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
