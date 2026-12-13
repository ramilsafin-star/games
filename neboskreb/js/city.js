// Город вокруг стройки: небо со сменой времени суток, кварталы, деревья, машины, облака,
// а наверху то, что можно увидеть только с высоты: птицы, шары, самолёт, НЛО и звёзды
import * as T from "../vendor/three/three.module.min.js?v=4b295c04";
import { mergeGeometries } from "../vendor/three/BufferGeometryUtils.js?v=4b295c04";

export const PLOT_STEP = 50;
export const PLOTS = 8;
// Квартал: восемь участков в ряд, а между кварталами проходит поперечная улица
export const DISTRICT = 420;
export const plotX = (i) => Math.floor(i / PLOTS) * DISTRICT + (i % PLOTS) * PLOT_STEP;
const GRID = 84;
const GROUND = 16000;
const ROAD = 15;
// Оси дорог: поперечные улицы и улицы вдоль участков. Дома стоят ровно между ними
const ROAD_X = 49;
const ROAD_Z = 47.5;
const CITY_R = 3100;
const HOUSE_CAP = 11500;
const TREE_CAP = 640;
const STRIP_CAP = 14;
const trafficMatrix = new T.Matrix4();
const trafficRotation = new T.Quaternion();
const trafficPosition = new T.Vector3();
const trafficScale = new T.Vector3();
const vertical = new T.Vector3(0, 1, 0);
const HOUSE_COLORS = ["#dc8e6e","#e8b519","#63a4c4","#d694b6","#76ae7f","#c86a60","#927db3","#cdbb78"].map((c) => new T.Color(c));

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function painted(g, color) {
  const c = new T.Color(color);
  const out = g.index ? g.toNonIndexed() : g;
  const n = out.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  out.setAttribute("color", new T.BufferAttribute(a, 3));
  if (out.attributes.uv) out.deleteAttribute("uv");
  return out;
}

// Три времени суток: день, закат, ночь
const MOODS = [
  { zenith: "#6d57bd", horizon: "#ffb27b", sun: "#ffe0ae", sunI: 2.6, hemi: 0.68, sky: "#f0e2ff", gnd: "#8c736c", env: 0.57, fog: "#e7b6af", exposure: 0.99, bloom: 0.23, dir: [0.62, 0.36, 0.42], light: 0.35, lamp: 0.24 },
  { zenith: "#5947a8", horizon: "#ff9866", sun: "#ffb26a", sunI: 2.3, hemi: 0.46, sky: "#ffc7a0", gnd: "#6d5a58", env: 0.5, fog: "#f0a97e", exposure: 1.02, bloom: 0.42, dir: [0.75, 0.2, 0.42], light: 0.38, lamp: 0.5 },
  { zenith: "#070b26", horizon: "#20305e", sun: "#8fa8e6", sunI: 0.5, hemi: 0.3, sky: "#44558c", gnd: "#222838", env: 0.2, fog: "#1a264e", exposure: 1.05, bloom: 0.42, dir: [-0.45, 0.72, 0.45], light: 1, lamp: 1 }
];

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG = `
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uSpace; uniform float uStars;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.05, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(max(h, 0.0), 0.55));
  // Чем выше, тем ближе космос
  col = mix(col, vec3(0.006, 0.01, 0.04), uSpace * smoothstep(0.0, 0.3, h));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSun * (pow(s, 900.0) * 7.0 + pow(s, 40.0) * 0.32 + pow(s, 6.0) * 0.12);
  // Long bands of late-day haze; leave the crane silhouette and sun disk clear.
  float streak = sin(h * 31.0 + d.x * 2.7 + d.z * 1.8);
  col += vec3(0.13, 0.042, 0.061) * smoothstep(0.35, 0.89, streak)
    * smoothstep(-0.02, 0.08, h) * (1.0 - smoothstep(0.20, 0.49, h))
    * (1.0 - max(uStars, uSpace));
  float sk = max(uStars, uSpace);
  if (sk > 0.01) {
    // Звезда — круглая точка внутри своей ячейки, размер и яркость у каждой свои
    vec3 q = d * 260.0;
    vec3 cell = floor(q);
    float pick = hash(cell);
    float dist = length(fract(q) - 0.5);
    float star = step(0.992, pick) * smoothstep(0.42, 0.06, dist) * (0.4 + fract(pick * 317.0) * 1.1);
    col += vec3(1.5, 1.45, 1.35) * star * sk * smoothstep(-0.05, 0.2, d.y + uSpace * 0.4);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Простой дом: окна рисуются по его мировым координатам, поэтому хватает одной отрисовки на весь город
function districtMaterial(shared) {
  const m = new T.MeshStandardMaterial({ roughness: 0.75, metalness: 0.05 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLight = shared.uLight;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vOn;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 wp0 = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWp = wp0.xyz; vOn = normal;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uLight; varying vec3 vWp; varying vec3 vOn;
        float cityHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float side = 1.0 - step(0.5, abs(vOn.y));
        float along = abs(vOn.x) > 0.5 ? vWp.z : vWp.x;
        // У каждого дома свой рисунок: кто-то почти весь стеклянный, кто-то с редкими окнами
        float home = cityHash(floor(vWp.xz / 46.0));
        vec2 cell = vec2(along / mix(2.8, 4.4, home), vWp.y / 3.8);
        float blur = clamp(fwidth(along) * 0.5, 0.0, 1.0);
        vec2 f = fract(cell);
        float gap = mix(0.3, 0.1, home);
        float rounding = (1.0-smoothstep(0.43,0.5,length(vec2((f.x-.5)/max(.2,1.0-gap*2.0),max(0.0,f.y-.57)*1.62))));
        float win = step(gap, f.x) * step(f.x, 1.0 - gap) * step(0.28, f.y) * step(f.y, 0.81) * side * rounding;
        win = mix(win, (1.0 - gap * 2.0) * 0.54 * side, smoothstep(0.06, 0.45, blur));
        float lit = step(0.68, cityHash(floor(cell) + floor(vWp.xz / 40.0)));
        vec3 pane = mix(vec3(0.14, 0.20, 0.33), vec3(0.43, 0.62, 0.78), cityHash(floor(cell) * 1.7));
        float cornice=(1.0-smoothstep(.04,.081,min(f.y,1.0-f.y)))*side*(1.0-smoothstep(.065,.24,blur));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.75,.59,.39),cornice*.50);
        diffuseColor.rgb = mix(diffuseColor.rgb, pane, win * 0.89);
        // Этаж темнее у земли, светлее к крыше, а сама крыша тёмная
        diffuseColor.rgb *= mix(0.58, 1.0, side);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.82, 0.56, 0.28) * win * lit * uLight;`);
  };
  m.customProgramCacheKey = () => "city-block";
  return m;
}

function groundTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  const u = 1024 / GRID;
  g.fillStyle = "#6a9a58";
  g.fillRect(0, 0, 1024, 1024);
  const road = ROAD * u;
  // Тротуар вокруг квартала: с обеих сторон улицы
  g.fillStyle = "#9c9a92";
  g.fillRect(0, 0, 1024, road + 5 * u);
  g.fillRect(0, 0, road + 5 * u, 1024);
  g.fillRect(0, 1024 - 5 * u, 1024, 5 * u);
  g.fillRect(1024 - 5 * u, 0, 5 * u, 1024);
  g.fillStyle = "#30353c";
  g.fillRect(0, 0, 1024, road);
  g.fillRect(0, 0, road, 1024);
  g.strokeStyle = "#f4f1e6";
  g.lineWidth = 0.5 * u;
  g.setLineDash([4 * u, 4 * u]);
  g.beginPath();
  g.moveTo(road, road / 2);
  g.lineTo(1024, road / 2);
  g.moveTo(road / 2, road);
  g.lineTo(road / 2, 1024);
  g.stroke();
  g.setLineDash([]);
  // Зебры у перекрёстка
  g.fillStyle = "#f4f1e6";
  for (let i = 0; i < 6; i++) {
    g.fillRect(road + 1 * u, 1 * u + i * 2.3 * u, 3 * u, 1.2 * u);
    g.fillRect(1 * u + i * 2.3 * u, road + 1 * u, 1.2 * u, 3 * u);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(GROUND / GRID, GROUND / GRID);
  t.anisotropy = 8;
  return t;
}

// Бульвар: газон, дорожка вдоль домов и полоски стрижки
function lawnTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#5ea84c";
  g.fillRect(0, 0, 2048, 256);
  g.fillStyle = "#67b354";
  for (let i = 0; i < 26; i++) if (i % 2) g.fillRect((i * 2048) / 26, 0, 2048 / 26, 256);
  g.fillStyle = "#cfc6b2";
  g.fillRect(0, 196, 2048, 22);
  g.fillRect(0, 36, 2048, 12);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function carGeometry() {
  return mergeGeometries([
    painted(new T.BoxGeometry(4.2, 0.8, 1.9).translate(0, 0.65, 0), "#ffffff"),
    painted(new T.BoxGeometry(2.2, 0.7, 1.7).translate(-0.2, 1.35, 0), "#b8d4e6")
  ]);
}

function cloudGeometry(seed) {
  const rng = seeded(seed);
  const list = [];
  const n = 7 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const r = 5 + rng() * 7;
    const g = new T.IcosahedronGeometry(r, 2);
    g.deleteAttribute("uv");
    g.scale(1, 0.62, 1);
    g.translate((i - n / 2) * 6 + rng() * 3, rng() * 3, (rng() - 0.5) * 12);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      const k = T.MathUtils.clamp((pos.getY(v) + 5) / 10, 0, 1);
      col[v * 3] = 0.72 + k * 0.28;
      col[v * 3 + 1] = 0.77 + k * 0.23;
      col[v * 3 + 2] = 0.86 + k * 0.14;
    }
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    list.push(g);
  }
  return mergeGeometries(list);
}

export class City {
  constructor(renderer, scene, shared, opened = 1) {
    this.renderer = renderer;
    this.scene = scene;
    this.shared = shared;
    this.opened = opened;
    this.center = 175;
    this.sunDist = 200;
    this.span = 60;
    this.sinking = null;
    this.quiet = false;
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    this.group = new T.Group();
    scene.add(this.group);
    this.fog = new T.Fog("#c9e6f8", 300, 1700);
    scene.fog = this.fog;
    this.time = 0;

    this.skyMat = new T.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: { uZenith: { value: new T.Color() }, uHorizon: { value: new T.Color() }, uSun: { value: new T.Color() }, uSunDir: { value: new T.Vector3() }, uSpace: { value: 0 }, uStars: { value: 0 } }
    });
    this.sky = new T.Mesh(new T.SphereGeometry(10, 24, 16), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    this.hemi = new T.HemisphereLight("#ffffff", "#888888", 1);
    this.sun = new T.DirectionalLight("#ffffff", 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 420 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    scene.add(this.hemi, this.sun, this.sun.target);

    this.buildGround();
    this.buildDistrict();
    this.buildRiverside();
    this.buildSpectators();
    this.buildSite();
    this.buildTraffic();
    this.buildSky();
    this.makeEnvironments();
    this.setMood(0);
  }

  buildGround() {
    const ground = new T.Mesh(new T.PlaneGeometry(GROUND, GROUND), new T.MeshStandardMaterial({ map: groundTexture(), roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    // Дороги на текстуре попадают на оси ROAD_X и ROAD_Z при любом размере земли
    const half = GROUND / (2 * GRID);
    ground.material.map.offset.set(((7.5 - ROAD_X) / GRID - half) % 1, ((ROAD_Z - 7.5) / GRID - half) % 1);
    this.ground = ground;
    this.group.add(ground);
    // Широкая площадка для стройки: закрывает поперечные дороги внутри квартала
    this.strips = new T.InstancedMesh(new T.BoxGeometry(405, 0.3, 69), new T.MeshStandardMaterial({ map: lawnTexture(), roughness: 0.95 }), STRIP_CAP);
    this.strips.receiveShadow = true;
    this.strips.frustumCulled = false;
    this.pads = new T.InstancedMesh(new T.BoxGeometry(19, 0.5, 19), new T.MeshStandardMaterial({ color: "#5d6166", roughness: 0.9 }), STRIP_CAP * PLOTS);
    this.pads.receiveShadow = true;
    this.pads.frustumCulled = false;
    this.group.add(this.strips, this.pads);
  }

  buildDistrict() {
    const g = new T.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    this.houses = new T.InstancedMesh(g, districtMaterial(this.shared), HOUSE_CAP);
    this.houses.setColorAt(0, HOUSE_COLORS[0]);
    this.houses.castShadow = false;
    this.houses.receiveShadow = true;
    this.houses.frustumCulled = false;
    this.group.add(this.houses);
    const crown = new T.IcosahedronGeometry(1, 1);
    crown.deleteAttribute("uv");
    this.trees = new T.InstancedMesh(crown, new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), TREE_CAP);
    this.trees.setColorAt(0, HOUSE_COLORS[0]);
    this.trunks = new T.InstancedMesh(new T.CylinderGeometry(0.14, 0.2, 1, 6), new T.MeshStandardMaterial({ color: "#6e4d30", roughness: 0.9 }), TREE_CAP);
    for (const m of [this.trees, this.trunks]) {
      m.castShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  buildPromenade(park) {
    // All beds are in the river park, not on the road or on a player plot.
    const beds=[[-8.75,-87.5],[1,-82.4],[9.6,-86.8],[22,-89.1],[24,-98.6],[-10.3,-99.7]];
    const planter=new T.CylinderGeometry(1,1.12,.42,12);
    const stones=new T.InstancedMesh(planter,new T.MeshStandardMaterial({color:"#bd9476",roughness:.93}),beds.length);
    const leaf=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.92}),beds.length*11);
    const flower=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.8}),beds.length*17);
    const dummy=new T.Object3D(), color=new T.Color();
    const petals=["#ee7a8a","#ffe09a","#aa7ccd","#fbf0d7"];
    beds.forEach(([x,z],i)=>{
      const u=i*.81;
      dummy.position.set(x,.44,z);dummy.scale.set(2.24,1,1.36);dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);
      for(let j=0;j<11;j++) {
        const a=j*2.399+u,r=Math.sqrt(j/10)*.89;
        dummy.position.set(x+Math.cos(a)*r*1.94,.76+.12*Math.sin(a),z+Math.sin(a)*r*1.02);
        dummy.scale.set(.55+.16*Math.cos(j),.30+.13*Math.cos(a*2),.49);
        dummy.rotation.set(0,a,0);dummy.updateMatrix();leaf.setMatrixAt(i*11+j,dummy.matrix);
        leaf.setColorAt(i*11+j,color.set(j%3===0?"#81ae39":"#4d8c3d"));
      }
      for(let j=0;j<17;j++){
        const a=j*2.399+u,r=Math.sqrt(j/16)*.86;
        dummy.position.set(x+Math.cos(a)*r*1.94,1.04+.16*Math.cos(a*3),z+Math.sin(a)*r*1.04);
        dummy.scale.set(.20+(j%4)*.042,.16,.22);dummy.rotation.set(.18,a,.3);dummy.updateMatrix();
        flower.setMatrixAt(i*17+j,dummy.matrix);
        flower.setColorAt(i*17+j,color.set(petals[(j+i)%petals.length]));
      }
      dummy.rotation.set(0,0,0);
    });
    for(const m of [stones,leaf,flower]) m.computeBoundingSphere();
    const group=new T.Group();
    group.name="Riverside promenade flower beds";
    group.add(stones,leaf,flower);park.add(group);
    this.promenade=group;
  }
  // Playable building plots remain untouched; this park lives beyond the worksite.
  buildRiverside() {
    const park=new T.Group();this.group.add(park);this.riverside=park;
    const material=c=>new T.MeshStandardMaterial({color:c,roughness:.72});
    const geo=new T.BoxGeometry(1,1,1);
    const piece=(parent,x,y,z,w,h,d,m,rot=0)=>{
      const o=new T.Mesh(geo,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.rotation.z=rot;parent.add(o);return o;
    };
    const batch = (parent) => {
      const byMat = new Map();
      for (const mesh of [...parent.children]) {
        if (!mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent || mesh.geometry !== geo) continue;
        mesh.updateMatrix();
        if (!byMat.has(mesh.material)) byMat.set(mesh.material, []);
        byMat.get(mesh.material).push(mesh.matrix.clone());
        parent.remove(mesh);
      }
      for (const [m,list] of byMat) {
        const inst=new T.InstancedMesh(geo,m,list.length);
        list.forEach((v,i)=>inst.setMatrixAt(i,v));inst.computeBoundingSphere();parent.add(inst);
      }
    };
    const turquoise=new T.MeshStandardMaterial({color:"#5198a7",roughness:.34,metalness:.18,transparent:true,opacity:.93});
    const pale=material("#c3b9a2"), stone=material("#9b9383"), gold=material("#ac7750"), parkGreen=material("#73a55c");
    const curb=material("#d7c8aa"),paint=material("#c08852");
    piece(park,0,.115,-116,230,.213,19,turquoise);
    for(const z of [-127.1,-104.5]){
      piece(park,0,.25,z,230,.50,2.1,stone);
      piece(park,0,.55,z,230,.12,2.46,curb);
    }
    piece(park,8,.12,-91,42,.21,24,parkGreen);
    for(const [x,z] of [[-9.1,-94.5],[9.4,-95.12],[13.5,-84.4]]){
      const o=piece(park,x,.25,z,43,.13,1.56,curb);o.rotation.y=(z+95)*.025;
    }
    const rafts=new T.InstancedMesh(geo,material("#9bced2"),29);
    const dr=new T.Object3D();
    for(let i=0;i<29;i++){
      dr.position.set(-108+i*7.7,.231,-116+Math.sin(i*17.9)*6.8);
      dr.scale.set(2+(i%7)*.91,.022,.15);dr.rotation.set(0,Math.sin(i*9.7)*.14,0);dr.updateMatrix();
      rafts.setMatrixAt(i,dr.matrix);
    }
    // A small boat is visible from the crane's river-facing camera. Its wake is
    // translucent geometry above the decorative river and never overlaps a plot.
    const boat=new T.Group();park.add(boat);this.riverBoat=boat;
    const hull=piece(boat,0,.42,0,3.8,.72,1.52,material("#9b4e3e"));
    piece(boat,0,.79,0,3.98,.14,1.60,material("#e2b275"));
    for(const s of [-1,1]){
      const nose=new T.Mesh(new T.ConeGeometry(.76,1.02,4),hull.material);
      nose.rotation.z=-s*Math.PI/2;nose.rotation.x=Math.PI/4;
      nose.scale.z=.53;nose.position.set(s*2.08,.44,0);boat.add(nose);
    }
    const sail=new T.Shape();
    sail.moveTo(0,0);sail.quadraticCurveTo(.8,2.65,.16,4.35);sail.lineTo(-2.20,.12);sail.closePath();
    const sheet=new T.Mesh(new T.ShapeGeometry(sail,12),new T.MeshStandardMaterial({
      color:"#ffdf9c",roughness:.94,side:T.DoubleSide
    }));
    sheet.position.set(.55,1.04,.04);boat.add(sheet);
    piece(boat,.55,2.95,.01,.095,4.4,.11,gold);
    piece(boat,-.40,1.13,.05,2.1,.078,.084,pale,-.04);
    this.sailSheet=sheet;
    const wake=new T.MeshBasicMaterial({color:"#c8edf0",transparent:true,opacity:.43,depthWrite:false});
    for(const s of [-1,1]){
      const ripple=piece(boat,-3.40,.027,s*.71,3.3,.037,.085,wake);
      ripple.rotation.y=s*.23;
      const trace=piece(boat,-5.41,.026,s*1.18,1.53,.036,.063,wake);
      trace.rotation.y=s*.17;
    }
    this.sailWake=wake;
    this.riverRipples=rafts;
    this.riverRippleDummy=dr;
    this.buildPromenade(park);
    park.add(rafts);
    const bridge=new T.Group();bridge.position.set(-19,0,-117);park.add(bridge);
    for(let i=0;i<12;i++){
      const u=i/11, z=-16+i*2.9,y=.8+Math.sin(u*Math.PI)*2.1;
      piece(bridge,0,y,z,8.4,.56,2.96,stone);
      piece(bridge,0,y+.34,z,8.0,.13,2.96,pale);
      for(const sign of [-1,1]){
        piece(bridge,sign*4.06,y+.82,z,.19,1.08,.22,paint);
        piece(bridge,sign*4.06,y+1.23,z,.18,.18,2.98,gold);
      }
    }
    for(const sign of [-1,1]) {
      piece(bridge,sign*3.1,-.28,-7.7,1.26,3.8,1.14,stone);
      piece(bridge,sign*3.1,-.28,7.7,1.26,3.8,1.14,stone);
    }
    const wheel=new T.Group();wheel.position.set(6,0,-92);wheel.scale.setScalar(1.13);park.add(wheel);
    const spin=new T.Group();spin.position.y=15.4;wheel.add(spin);this.parkWheel=spin;
    this.parkCabins=[];
    const trim=material("#b76857"), metal=material("#776784"),cream=material("#edc680");
    const rimGeo=new T.TorusGeometry(11.9,.26,7,48);
    for(const z of [-.79,.79]){
      const ring=new T.Mesh(rimGeo,trim);ring.position.z=z;spin.add(ring);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;piece(spin,-Math.sin(a)*5.95,Math.cos(a)*5.95,z,.14,11.9,.14,cream,a);
      }
    }
    for(const sign of [-1,1]){
      piece(wheel,sign*3.6,7.66,.08,.54,16.9,.56,metal,sign*.43);
      piece(wheel,sign*4.6,.19,0,3.8,.40,3.2,stone);
    }
    const tinted=["#d56659","#eab44f","#54a2b3","#b677a5"].map(material);
    const blue=material("#8fb5cc");
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const pod=new T.Group();pod.position.set(11.55*Math.cos(a),11.55*Math.sin(a),0);spin.add(pod);
      const g=new T.Group();g.position.y=-1.42;pod.add(g);this.parkCabins.push(pod);
      piece(g,0,1.08,0,.19,1.82,.19,metal);
      piece(g,0,0,0,2.1,1.4,1.6,tinted[i%4]);
      piece(g,0,.21,.81,1.75,.71,.10,blue);
      piece(g,0,.75,0,2.18,.19,1.67,cream);
      piece(g,0,-.58,0,2.23,.20,1.72,pale);
    }
    for (const group of [park,bridge,wheel,spin]) batch(group);
  }

  // The cover's family watches from an inspection pad outside the crane footprint.
  // Meshes are joined by colour attributes; only the two arms have their own transforms.
  buildSpectators() {
    this.spectators=new T.Group();
    this.spectators.name="family-at-the-worksite";
    this.group.add(this.spectators);
    this.cheerTime=0;
    this.cheers=0;
    const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
    const sphere=new T.SphereGeometry(1,12,8), box=new T.BoxGeometry(1,1,1);
    const patch=(g,s,c)=> {
      const o=new T.Mesh(mergeGeometries(g),cloth);
      if(s)o.position.set(...s);
      c.add(o);g.forEach(x=>x.dispose());return o;
    };
    const part=(geo,color,x,y,z,sx,sy,sz)=> {
      const g=painted(geo,color);
      g.scale(sx,sy,sz);g.translate(x,y,z);return g;
    };
    this.onlookers=[
      {x:0,z:0,s:1.04,coat:"#4c73bd",hair:"#54362e",skin:"#eaa97f",face:.26},
      {x:3.9,z:2.8,s:.76,coat:"#e8ad4c",hair:"#7a4835",skin:"#f4be8f",face:.30},
      {x:-3.8,z:2.25,s:.80,coat:"#bc65a1",hair:"#4e354c",skin:"#e9a47e",face:.32},
    ].map((v,i)=>{
      const root=new T.Group();root.position.set(v.x,0,v.z);
      root.scale.setScalar(v.s);root.rotation.y=v.face;this.spectators.add(root);
      const body=new T.Group();root.add(body);
      const chunks=[
        part(sphere,v.coat,0,1.90,0,1.02,1.06,.65),
        part(sphere,v.skin,0,3.55,.12,.89,.92,.78),
        part(sphere,v.hair,0,3.96,-.12,.91,.62,.76),
        part(sphere,v.hair,-.37,4.14,.20,.49,.38,.53),
        part(sphere,v.hair,.24,4.20,.14,.62,.33,.51),
        part(sphere,v.skin,0,3.45,.89,.24,.18,.18),
        part(sphere,"#8e4946",0,3.19,.816,.26,.081,.080),
      ];
      for(const sign of [-1,1]){
        chunks.push(part(box,"#414a71",sign*.42,.63,0,.60,1.07,.57));
        chunks.push(part(sphere,"#ece4d7",sign*.42,.17,.22,.38,.22,.56));
        chunks.push(part(sphere,"#382f46",sign*.32,3.65,.83,.078,.115,.045));
      }
      if(i===1){
        chunks.push(part(sphere,"#eab24e",0,4.19,.15,1.0,.37,.84));
        chunks.push(part(sphere,"#f0ca6c",0,4.10,.71,.83,.11,.41));
      }
      patch(chunks,null,body);
      const arms=[-1,1].map(sign=>{
        const arm=new T.Group();arm.position.set(sign*.84,2.52,0);body.add(arm);
        patch([part(sphere,v.coat,0,-.55,0,.31,.74,.36),part(sphere,v.skin,0,-1.23,.03,.31,.34,.30)],null,arm);
        return arm;
      });
      return {root,body,arms};
    });
    patch([part(box,"#b2a68e",0,-.04,1.1,13.2,.22,8.35),
           part(box,"#ffcf65",0,.101,4.85,13.2,.025,.22)],null,this.spectators);
    sphere.dispose();box.dispose();
  }

  applaud() {
    this.cheerTime=1.65;
    this.cheers++;
  }

  watchPlot(x) {
    this.spectators.position.set(x-16.5,.1,9.8);
  }

  // Где домов быть не должно: участки и свободное место перед ними, чтобы ничто не заслоняло стройку
  corridor(opened) {
    return { x0: -110, x1: (opened - 1) * DISTRICT + (PLOTS - 1) * PLOT_STEP + 110, z0: -62, z1: 210 };
  }

  // Город раскладывается вокруг точки cx. Дома каждого квартала всегда одни и те же,
  // поэтому новая раскладка незаметна: меняется только то, что далеко в дымке.
  // far — готовые дома вдали, они рисуются простыми коробками
  layout(cx, far = []) {
    this.center = cx;
    const parkX=Math.max(0,Math.floor(cx / DISTRICT))*DISTRICT;
    this.riverside.position.x=parkX;
    this.ground.position.x = Math.round(cx / GRID) * GRID;
    const keep = this.corridor(this.opened);
    const mat = this.houses.instanceMatrix.array;
    const col = this.houses.instanceColor.array;
    let n = 0;
    const put = (x, z, w, d, h, c) => {
      if (n >= HOUSE_CAP) return;
      const o = n * 16;
      mat[o] = w;
      mat[o + 5] = h;
      mat[o + 10] = d;
      mat[o + 12] = x;
      mat[o + 14] = z;
      mat[o + 15] = 1;
      col[n * 3] = c.r;
      col[n * 3 + 1] = c.g;
      col[n * 3 + 2] = c.b;
      n++;
    };
    const lotX = ROAD_X + GRID / 2;
    const lotZ = ROAD_Z + GRID / 2;
    const reach = Math.ceil(CITY_R / GRID) + 1;
    const bx0 = Math.round((cx - lotX) / GRID);
    for (let bx = bx0 - reach; bx <= bx0 + reach; bx++) {
      for (let bz = -reach; bz <= reach; bz++) {
        const lx = bx * GRID + lotX;
        const lz = bz * GRID + lotZ;
        const dist = Math.hypot(lx - cx, lz);
        if (dist > CITY_R) continue;
        const rng = seeded((((bx + 5000) * 73856093 ^ (bz + 5000) * 19349663) >>> 0) % 2147483646 + 1);
        rng();
        const all = 2 + Math.floor(rng() * 4);
        // Вблизи кварталы плотные, а дальше домов меньше: издалека всё равно сливается в город
        const count = dist < 1100 ? all : 1 + all % 3;
        for (let i = 0; i < count; i++) {
          const w = 12 + rng() * 20;
          const d = 12 + rng() * 20;
          const x = lx + (rng() - 0.5) * (GRID - ROAD - w - 12);
          const z = lz + (rng() - 0.5) * (GRID - ROAD - d - 12);
          const tall = rng() < 0.16 ? 2.2 : 1;
          const h = (9 + rng() * 26) * tall;
          const c = HOUSE_COLORS[Math.floor(rng() * HOUSE_COLORS.length)];
          const r = Math.max(w, d) / 2 + 2;
          if (x + r > keep.x0 && x - r < keep.x1 && z + r > keep.z0 && z - r < keep.z1) continue;
          if (x + r > parkX - 115 && x - r < parkX + 115 && z + r > -134 && z - r < -79) continue;
          put(x, z, w, d, h, c);
        }
      }
    }
    for (const b of far) put(b.x, 0, 14, 14, b.h, b.color);
    this.houses.count = n;
    this.houses.instanceMatrix.needsUpdate = true;
    this.houses.instanceColor.needsUpdate = true;
    this.layoutPlots(cx);
    this.layoutTrees(cx);
  }

  layoutPlots(cx) {
    const m = new T.Matrix4();
    let s = 0;
    let p = 0;
    for (let d = 0; d < this.opened && s < STRIP_CAP; d++) {
      const x = d * DISTRICT;
      if (Math.abs(x + 175 - cx) > 2800) continue;
      this.strips.setMatrixAt(s++, m.makeTranslation(x + 175, 0.14, 5.5));
      for (let i = 0; i < PLOTS; i++) this.pads.setMatrixAt(p++, m.makeTranslation(x + i * PLOT_STEP, 0.25, 0));
    }
    this.strips.count = s;
    this.pads.count = p;
    this.strips.instanceMatrix.needsUpdate = true;
    this.pads.instanceMatrix.needsUpdate = true;
  }

  // Деревья на бульваре, за дальней улицей и на свободном месте перед участками
  layoutTrees(cx) {
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const c = new T.Color();
    const v = new T.Vector3();
    const size = new T.Vector3();
    let n = 0;
    const onRoad = (x) => {
      const k = (((x - ROAD_X) % GRID) + GRID) % GRID;
      return k < 10 || k > GRID - 10;
    };
    const first = Math.max(0, Math.floor((cx - 900) / DISTRICT));
    const last = Math.min(this.opened - 1, Math.ceil((cx + 500) / DISTRICT));
    for (let d = first; d <= last; d++) {
      const rng = seeded(1000 + d * 37);
      const x0 = d * DISTRICT;
      const add = (x, z, s) => {
        if (n >= TREE_CAP) return;
        m.compose(v.set(x, s * 1.5, z), q, size.set(s, s * 1.15, s));
        this.trees.setMatrixAt(n, m);
        this.trees.setColorAt(n, c.setHSL(0.28 + rng() * 0.07, 0.6, 0.22 + rng() * 0.1));
        m.compose(v.set(x, s * 0.5, z), q, size.set(s * 0.9, s, s * 0.9));
        this.trunks.setMatrixAt(n, m);
        n++;
      };
      for (let i = 0; i < 34; i++) {
        const x = x0 - 20 + rng() * 392;
        const z = 33 + rng() * 5.5;
        const s = 2 + rng() * 1.5;
        // Деревья растут между участками, а перед домом открыт вид на вход и дорожку к улице
        const offset = ((x - x0) % PLOT_STEP + PLOT_STEP) % PLOT_STEP;
        if (offset > 15 && offset < PLOT_STEP - 15) add(x, z, s);
      }
      for (let i = 0; i < 20; i++) {
        const x = x0 - 20 + rng() * 392;
        const z = -46 - rng() * 12;
        const s = 2 + rng() * 1.5;
        if (!onRoad(x)) add(x, z, s);
      }
      for (let i = 0; i < 56; i++) {
        const x = x0 - 40 + rng() * 460;
        const z = i % 2 ? 62 + rng() * 18 : 145 + rng() * 57;
        const s = 2.2 + rng() * 2;
        if (!onRoad(x)) add(x, z, s);
      }
    }
    this.trees.count = this.trunks.count = n;
    this.trees.instanceMatrix.needsUpdate = this.trunks.instanceMatrix.needsUpdate = true;
    this.trees.instanceColor.needsUpdate = true;
  }

  // Открывается новый квартал: дома на его месте уходят под землю. Возвращает их, чтобы поднять пыль
  clearDistrict(k) {
    const keep = this.corridor(k + 1);
    const mat = this.houses.instanceMatrix.array;
    const list = [];
    for (let i = 0; i < this.houses.count; i++) {
      const o = i * 16;
      const x = mat[o + 12];
      const z = mat[o + 14];
      const r = Math.max(mat[o], mat[o + 10]) / 2 + 2;
      if (x + r > keep.x0 && x - r < keep.x1 && z + r > keep.z0 && z - r < keep.z1) list.push({ o, x, z, h: mat[o + 5] });
    }
    this.sinking = { list, t: 0 };
    return list;
  }

  // Сколько метров вокруг цели покрывает тень: на карте нужно гораздо больше, чем на стройке
  setShadow(span) {
    if (span === this.span) return;
    this.span = span;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -span;
    c.right = c.top = span;
    c.far = Math.max(420, span * 4);
    c.updateProjectionMatrix();
    this.sunDist = Math.max(200, span * 2);
    this.sun.shadow.normalBias = (0.05 * span) / 60;
  }

  // Стройплощадка переезжает вместе с краном на новый участок
  buildSite() {
    this.site = new T.Group();
    const parts = [];
    const add = (w, h, d, x, y, z, color) => parts.push(painted(new T.BoxGeometry(w, h, d).translate(x, y, z), color));
    // Ограждение в полоску
    const fence = 12.8;
    for (let i = -6; i <= 6; i++) {
      const color = i % 2 ? "#ff7a2e" : "#fff4e8";
      [[i * 2, fence], [i * 2, -fence], [fence, i * 2], [-fence, i * 2]].forEach(([x, z]) => {
        const side = Math.abs(z) === fence;
        add(side ? 1.9 : 0.14, 1.1, side ? 0.14 : 1.9, x, 0.85, z, color);
      });
    }
    // Бытовка
    add(8, 3, 3.4, -22, 1.8, -4, "#2f7fd1");
    add(8.3, 0.25, 3.7, -22, 3.4, -4, "#d8d8d8");
    add(1.2, 1, 0.1, -23.6, 2.1, -2.25, "#bfe4f7");
    add(1.2, 1, 0.1, -20.4, 2.1, -2.25, "#bfe4f7");
    // Штабеля плит и труб
    for (let i = 0; i < 4; i++) add(6, 0.45, 2.6, 2, 0.5 + i * 0.5, -22, i % 2 ? "#a9adb3" : "#8f949b");
    for (let i = 0; i < 3; i++) add(5, 0.7, 0.7, 11, 0.7, -21 + i * 0.9, "#555d67");
    // Грузовик
    add(4, 2.4, 2.6, -12, 1.8, -26, "#d0342a");
    add(1.6, 1.2, 2.5, -11.1, 2.4, -26, "#9fd2ea");
    add(8, 0.4, 2.8, -18.4, 1.2, -26, "#30343a");
    add(7.8, 1.6, 2.6, -18.4, 2.2, -26, "#d9d9d9");
    [[-11, -27.4], [-11, -24.6], [-16, -27.4], [-16, -24.6], [-21, -27.4], [-21, -24.6]].forEach(([x, z]) => {
      const w = new T.CylinderGeometry(0.75, 0.75, 0.5, 12).rotateX(Math.PI / 2).translate(x, 0.8, z);
      parts.push(painted(w, "#202226"));
    });
    const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.site.add(mesh);
    this.group.add(this.site);
  }

  buildTraffic() {
    const rng = seeded(808);
    const n = 44;
    this.cars = [];
    const mesh = new T.InstancedMesh(carGeometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.4 }), n);
    const colors = ["#e23b2e", "#2f7fd1", "#ffd23f", "#f4f4f4", "#2c2f36", "#3fb26a", "#ff8a3c"];
    const c = new T.Color();
    const roads = [47.5, -36.5, 131.5, 215.5];
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1;
      this.cars.push({ road: roads[i % roads.length] + dir * 3.4, dir, x: rng() * 1200 - 400, v: 16 + rng() * 10 });
      mesh.setColorAt(i, c.set(colors[i % colors.length]));
    }
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    this.carMesh = mesh;
    this.group.add(mesh);
  }

  buildSky() {
    // Облака висят высоко: до них нужно дорасти
    this.clouds = [];
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.1 });
    this.cloudMat = mat;
    const rng = seeded(99);
    [cloudGeometry(5), cloudGeometry(17), cloudGeometry(31)].forEach((g, kind) => {
      const mesh = new T.InstancedMesh(g, mat, 9);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      for (let i = 0; i < 9; i++) {
        const behind = rng() < 0.8;
        const z = behind ? -95 - rng() * 560 : 340 + rng() * 300;
        this.clouds.push({ mesh, i, x: -300 + rng() * 1100, y: 92 + rng() * 80 + kind * 6, z, s: 0.9 + rng() * 1.3, v: 1 + rng() * 1.6 });
      }
    });
    // Птицы кружат над кварталом
    const wing = new T.BufferGeometry();
    wing.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0.3, -1.3, 0.35, 0, 0, 0, -0.3, 0, 0, 0.3, 0, 0, -0.3, 1.3, 0.35, 0], 3));
    wing.computeVertexNormals();
    this.birds = new T.InstancedMesh(wing, new T.MeshBasicMaterial({ color: "#2b3240", side: T.DoubleSide }), 16);
    this.birds.frustumCulled = false;
    this.group.add(this.birds);
    // Sewn hot-air balloons. The little striped one drifts above the park
    // and is visible from the first floors; the others circle higher up.
    this.balloons = [["#f56c59", "#f7d29c"], ["#3fb2ff", "#ffffff"], ["#b57bff", "#ff8fc7"]].map(([a, b], i) => {
      const parts = [];
      const N = 10;
      const shape = (theta, phi, seam = false) => {
        const c = Math.cos(theta), k = Math.PI * 2 / N;
        const gather = 0.91 + 0.048 * Math.cos(phi*N + Math.PI);
        const radial = (5.7 + 1.18 * c) * Math.sin(theta) * (seam ? gather + .004 : gather);
        return new T.Vector3(radial * Math.cos(phi), 6.6 * c + .7, radial * Math.sin(phi));
      };
      for (let k = 0; k < N; k++) {
        const geo = new T.SphereGeometry(1, 7, 16, k * Math.PI * 2 / N, Math.PI * 2 / N);
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let v = 0; v < p.count; v++) {
          const t = (1-uv.getY(v))*Math.PI, phi = (k + T.MathUtils.clamp(uv.getX(v),0,1))*Math.PI*2/N;
          const q = shape(t, phi);
          p.setXYZ(v, -q.x, q.y, q.z);
        }
        geo.computeVertexNormals();
        parts.push(painted(geo, k % 2 ? a : b));
        const seam = Array.from({length:13},(_,j)=>{
          const q=shape(.14+(Math.PI-.28)*j/12,k*Math.PI*2/N,true);q.x=-q.x;return q;
        });
        const geoLine=new T.TubeGeometry(new T.CatmullRomCurve3(seam),14,.039,4,false);
        parts.push(painted(geoLine, k % 2 ? a : "#d8a574"));
      }
      parts.push(painted(new T.BoxGeometry(2.1, 1.25, 2.1).translate(0, -9.5, 0), "#8f603c"));
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) parts.push(painted(new T.BoxGeometry(0.06, 3.8, 0.06).translate(x * 1.05, -7.3, z * 1.05), "#503529"));
      for (let row=0;row<4;row++) {
        const y=-10.03+row*.32;
        parts.push(painted(new T.BoxGeometry(2.16,.093,2.16).translate(0,y,0),row%2?"#ab7a43":"#c28d53"));
      }
      const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }));
      mesh.name = i===0 ? "riverside-balloon" : "high-balloon";
      mesh.userData = { a: i * 2.1, r: 58 + i * 22, y: 92 + i * 28, riverside: i===0 };
      this.group.add(mesh);
      return mesh;
    });
    // Самолёт и инверсионный след
    const planeParts = [
      painted(new T.CylinderGeometry(1.1, 1.1, 15, 10).rotateZ(Math.PI / 2), "#ffffff"),
      painted(new T.ConeGeometry(1.1, 3, 10).rotateZ(-Math.PI / 2).translate(9, 0, 0), "#ffffff"),
      painted(new T.BoxGeometry(5, 0.3, 18).translate(0.5, -0.2, 0), "#d8e2ea"),
      painted(new T.BoxGeometry(2, 0.2, 7).translate(-7, 0.4, 0), "#d8e2ea"),
      painted(new T.BoxGeometry(2.4, 3.4, 0.25).translate(-7, 2, 0), "#2f7fd1")
    ];
    this.plane = new T.Mesh(mergeGeometries(planeParts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 }));
    this.trail = new T.Mesh(new T.BoxGeometry(1, 0.5, 0.5).translate(-0.5, 0, 0), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }));
    this.trail.scale.x = 150;
    this.plane.add(this.trail);
    this.trail.position.x = -8;
    this.group.add(this.plane);
    // НЛО: мирно висит там, куда мало кто дорастает
    const ufo = [
      painted(new T.SphereGeometry(6, 20, 8).scale(1, 0.26, 1), "#c8d4e2"),
      painted(new T.SphereGeometry(2.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.9, 0), "#8fe8ff")
    ];
    this.ufo = new T.Mesh(mergeGeometries(ufo), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.7 }));
    this.ufoLights = new T.InstancedMesh(new T.SphereGeometry(0.34, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(0.5, 3, 2.4), toneMapped: false }), 8);
    const m = new T.Matrix4();
    for (let i = 0; i < 8; i++) {
      m.makeTranslation(Math.cos((i * Math.PI) / 4) * 5, -0.5, Math.sin((i * Math.PI) / 4) * 5);
      this.ufoLights.setMatrixAt(i, m);
    }
    this.ufo.add(this.ufoLights);
    this.group.add(this.ufo);
    this.moon = new T.Mesh(new T.SphereGeometry(40, 24, 16), new T.MeshBasicMaterial({ color: new T.Color(2, 2, 1.85), toneMapped: false, fog: false }));
    this.moon.visible = false;
    this.group.add(this.moon);
  }

  // Отражения в стекле: небо сверху, город у горизонта
  makeEnvironments() {
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.envs = [0, 1].map((k) => {
      const mood = MOODS[k];
      const dome = new T.Scene();
      const geo = new T.SphereGeometry(100, 32, 18);
      const top = new T.Color(mood.zenith);
      const low = new T.Color(mood.horizon);
      const ground = new T.Color(mood.gnd).multiplyScalar(0.55);
      const sun = new T.Vector3(...mood.dir).normalize();
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      const c = new T.Color();
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / 100;
        if (y < 0) c.copy(ground).lerp(low, Math.max(0, 1 + y * 6));
        else c.copy(low).lerp(top, Math.pow(y, 0.6));
        // Полоса облаков даёт стеклу живой рисунок
        const band = Math.sin(pos.getX(i) * 0.09 + pos.getZ(i) * 0.05) * 0.5 + 0.5;
        if (y > 0.05 && y < 0.5) c.lerp(new T.Color("#ffffff"), band * 0.32);
        const dot = (pos.getX(i) * sun.x + pos.getY(i) * sun.y + pos.getZ(i) * sun.z) / 100;
        c.multiplyScalar(1 + Math.pow(Math.max(dot, 0), 28) * 9);
        col.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute("color", new T.BufferAttribute(col, 3));
      dome.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      const rt = pmrem.fromScene(dome, 0.012);
      geo.dispose();
      return rt.texture;
    });
    pmrem.dispose();
  }

  // k: 0 день, 1 закат, 2 ночь, дробные значения — переход
  setMood(k) {
    this.mood = k;
    const i = Math.min(1, Math.floor(k));
    const f = k - i;
    const a = MOODS[i];
    const b = MOODS[i + 1];
    const u = this.skyMat.uniforms;
    u.uZenith.value.set(a.zenith).lerp(new T.Color(b.zenith), f);
    u.uHorizon.value.set(a.horizon).lerp(new T.Color(b.horizon), f);
    u.uSun.value.set(a.sun).lerp(new T.Color(b.sun), f);
    const dir = new T.Vector3(...a.dir).lerp(new T.Vector3(...b.dir), f).normalize();
    u.uSunDir.value.copy(dir);
    this.sunDir = dir;
    u.uStars.value = T.MathUtils.smoothstep(k, 1.25, 1.9);
    this.sun.color.set(a.sun).lerp(new T.Color(b.sun), f);
    this.sun.intensity = T.MathUtils.lerp(a.sunI, b.sunI, f);
    this.hemi.color.set(a.sky).lerp(new T.Color(b.sky), f);
    this.hemi.groundColor.set(a.gnd).lerp(new T.Color(b.gnd), f);
    this.hemi.intensity = T.MathUtils.lerp(a.hemi, b.hemi, f);
    this.fog.color.set(a.fog).lerp(new T.Color(b.fog), f);
    this.scene.environment = this.envs[k < 1.5 ? (k < 0.5 ? 0 : 1) : 1];
    this.scene.environmentIntensity = T.MathUtils.lerp(a.env, b.env, f);
    this.exposure = T.MathUtils.lerp(a.exposure, b.exposure, f);
    this.bloom = T.MathUtils.lerp(a.bloom, b.bloom, f);
    this.shared.uLight.value = T.MathUtils.lerp(a.light, b.light, f);
    this.cloudMat.emissiveIntensity = T.MathUtils.lerp(0.1, 0.03, k / 2);
    // Ночью облака синеватые, на закате розовые
    this.cloudMat.color.set(k < 1 ? "#ffffff" : "#ffd9c9").lerp(new T.Color(k < 1 ? "#ffd9c9" : "#8ea0d8"), k < 1 ? k : k - 1);
  }

  // Всё, что живёт само: машины, облака, птицы, шары, самолёт
  update(dt, focus, camera) {
    this.time += dt;
    const t = this.time;
    trafficScale.set(1, 1, 1);
    this.cars.forEach((car, i) => {
      car.x += car.dir * car.v * dt;
      if (car.x > focus.x + 700) car.x -= 1400;
      if (car.x < focus.x - 700) car.x += 1400;
      trafficRotation.setFromAxisAngle(vertical, car.dir > 0 ? 0 : Math.PI);
      trafficMatrix.compose(trafficPosition.set(car.x, 0.1, car.road), trafficRotation, trafficScale);
      this.carMesh.setMatrixAt(i, trafficMatrix);
    });
    this.carMesh.instanceMatrix.needsUpdate = true;
    this.clouds.forEach((c) => {
      c.x += c.v * dt;
      if (c.x > focus.x + 640) c.x -= 1280;
      if (c.x < focus.x - 640) c.x += 1280;
      trafficMatrix.compose(trafficPosition.set(c.x, c.y, c.z), trafficRotation.identity(), trafficScale.set(c.s, c.s * 0.8, c.s));
      c.mesh.setMatrixAt(c.i, trafficMatrix);
      c.mesh.instanceMatrix.needsUpdate = true;
    });
    for (let i = 0; i < 16; i++) {
      const a = t * 0.26 + i * 0.32;
      const r = 62 + (i % 4) * 4;
      const x = focus.x + Math.cos(a) * r;
      const z = focus.z + Math.sin(a) * r;
      const flap = 0.45 + Math.abs(Math.sin(t * 7 + i)) * 0.9;
      trafficRotation.setFromAxisAngle(vertical, -a);
      trafficMatrix.compose(trafficPosition.set(x, 50 + (i % 5) * 1.6 + Math.sin(t + i) * 0.8, z), trafficRotation, trafficScale.set(1, flap, 1));
      this.birds.setMatrixAt(i, trafficMatrix);
    }
    this.birds.instanceMatrix.needsUpdate = true;
    this.balloons.forEach((b) => {
      const u = b.userData;
      const drift=this.quiet?0:t;
      const a = u.a + drift * 0.035;
      if(u.riverside) {
        b.position.set((camera.aspect<1?-18:-5)+Math.sin(drift*.17)*5,29.5+Math.sin(drift*.49)*1.3,-99+Math.cos(drift*.13)*5);
        b.rotation.set(.03*Math.sin(drift*.42),.2+drift*.038,.08*Math.sin(drift*.46));
      }else b.position.set(focus.x + Math.cos(a) * u.r, u.y + Math.sin(drift * 0.5 + u.a) * 2, focus.z + Math.sin(a) * u.r);
    });
    this.plane.visible = this.ufo.visible = !this.quiet;
    const pa = t * 0.17;
    this.plane.position.set(focus.x + Math.cos(pa) * 190, 182, focus.z + Math.sin(pa) * 190);
    this.plane.rotation.y = -pa - Math.PI / 2;
    this.plane.rotation.z = 0;
    this.ufo.position.set(focus.x + 42 + Math.sin(t * 0.7) * 6, 268 + Math.sin(t * 1.3) * 2.5, focus.z - 26 + Math.cos(t * 0.5) * 6);
    this.ufo.rotation.y = t * 1.2;
    // Чем выше камера, тем темнее небо, дальше видно и ближе космос
    const alt = camera.position.y;
    this.riverside.visible=alt<310;
    this.spectators.visible=alt<145;
    this.cheerTime=Math.max(0,this.cheerTime-dt);
    const cheer=this.quiet?0:Math.min(1,this.cheerTime*2.7);
    this.onlookers.forEach(({body,arms},i)=>{
      const jump=Math.max(0,Math.sin(t*9.5+i*1.6));
      body.position.y=cheer*jump*.69;
      body.rotation.y=cheer*Math.sin(t*5+i)*.12;
      arms.forEach((arm,k)=>{
        const sign=k?1:-1;
        arm.rotation.z=sign*(.16+cheer*(1.22+.24*Math.sin(t*8+i+k)));
        arm.rotation.x=cheer*(-.26+.2*Math.sin(t*9+i));
      });
    });
    const phase=this.quiet?0:t*.045;
    this.parkWheel.rotation.z=phase;
    this.parkCabins.forEach(c=>{c.rotation.z=-phase;});
    if(this.riverside.visible){
      const moving=!this.quiet&&!this.reducedMotion?.matches;
      const o=this.riverRippleDummy, drift=moving?t*1.9:0;
      const phase=moving?t*.11:0;
      const x=6+Math.sin(phase)*22;
      this.riverBoat.position.set(x,.219+(moving?Math.sin(t*2.1)*.025:0),-115+Math.sin(phase*2)*2.1);
      this.riverBoat.rotation.y=-Math.atan2(4.2*Math.cos(phase*2),22*Math.cos(phase));
      this.sailSheet.rotation.y=moving?Math.sin(t*1.1)*.09:0;
      this.sailWake.opacity=moving?.33+.15*Math.abs(Math.cos(phase)):.41;
      for(let i=0;i<29;i++){
        const px=((i*7.7+drift)%217)-108.5;
        o.position.set(px,.231,-116+Math.sin(i*17.9)*6.8);
        o.scale.set(2+(i%7)*.91,.022,.15);
        o.rotation.set(0,Math.sin(i*9.7)*.14,0);o.updateMatrix();
        this.riverRipples.setMatrixAt(i,o.matrix);
      }
      this.riverRipples.instanceMatrix.needsUpdate=true;
    }
    const space = T.MathUtils.smoothstep(alt, 240, 620);
    this.skyMat.uniforms.uSpace.value = space;
    this.fog.near = 300 + alt * 1.2;
    this.fog.far = 1700 + alt * 2.2;
    this.moon.visible = space > 0.02 || this.mood > 1.4;
    if (this.moon.visible) this.moon.position.set(camera.position.x - 620, camera.position.y + 330, camera.position.z - 900);
    // Тень считается вокруг верха дома
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.sunDir, this.sunDist);
    this.sky.position.copy(camera.position);
    if (this.sinking) {
      const S = this.sinking;
      S.t += dt;
      const k = Math.min(1, S.t / 1.05);
      const mat = this.houses.instanceMatrix.array;
      for (const b of S.list) mat[b.o + 5] = b.h * (1 - k * k) + 0.001;
      this.houses.instanceMatrix.needsUpdate = true;
      if (k >= 1) this.sinking = null;
    }
  }
}
