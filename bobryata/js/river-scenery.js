import * as T from "../vendor/three/three.module.min.js?v=6ce5cfe1";
import { timber } from "./postal-model.js?v=courier-relief-1";

const pi = Math.PI;
const tau = pi * 2;
const dummy = new T.Object3D();
const mat = (color, opt = {}) => new T.MeshStandardMaterial({ color, roughness: .88, ...opt });

function put(g, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  g.add(m);
  return m;
}
function batch(g, geo, m, instances, castShadow = false) {
  if (!instances.length) return;
  const mesh = new T.InstancedMesh(geo, m, instances.length);
  const c = new T.Color();
  instances.forEach(([x, y, z, sx, sy, sz, spin = 0, tint = null, lean = 0], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, spin, lean);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (tint !== null) mesh.setColorAt(i, c.set(tint));
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  g.add(mesh);
}

const rock = new T.IcosahedronGeometry(1, 1).rotateY(.18);
const vRock = rock.attributes.position;
for (let i = 0; i < vRock.count; i++) {
  const x = vRock.getX(i), y = vRock.getY(i), z = vRock.getZ(i);
  const wobble = 1 + .132 * Math.sin(x * 13 + z * 9.2) + .075 * Math.cos(y * 10.1 - z * 15);
  vRock.setXYZ(i, x * wobble, y * wobble, z * wobble);
}
rock.computeVertexNormals();
const stoneMat = mat("#ffffff", { flatShading: true });
stoneMat.onBeforeCompile = (shader) => {
  shader.vertexShader = "varying vec3 stonePosition;\n" + shader.vertexShader.replace(
    "#include <begin_vertex>", "#include <begin_vertex>\n stonePosition = position;");
  shader.fragmentShader = "varying vec3 stonePosition;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    float creases = abs(sin(stonePosition.y * 19. + sin(stonePosition.x*28.) * .57));
    float speck = fract(sin(dot(floor(stonePosition.xy * 133.), vec2(127.1,311.7))) * 43758.5453);
    diffuseColor.rgb *= (.81 + .19*smoothstep(.06,.63,creases) + .13*speck);
  `);
};
const tuft = new T.ConeGeometry(.16, 1, 3).translate(0, .5, 0);
const flower = new T.SphereGeometry(1, 7, 5);
const pine = new T.ConeGeometry(1, 1.5, 13);
const trunk = new T.CylinderGeometry(.10, .16, 1, 8);
const white = mat("#ffffff");
// Oak leaves live in a single instanced batch. The leaf is folded down its
// spine, giving light and shadow to the crown even at low render quality.
function oakLeaf(){
  const pos=[0,0,0,-.18,.27,-.015,-.27,.52,-.03,-.20,.78,-.012,0,1,0,
    .22,.74,-.023,.28,.46,-.036,.15,.23,-.025,0,.49,.10];
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geometry.setIndex([0,8,1,1,8,2,2,8,3,3,8,4,4,8,5,5,8,6,6,8,7,7,8,0]);
  geometry.computeVertexNormals();
  return geometry;
}
const leafLook=mat("#ffffff",{side:T.DoubleSide});
const oakBark=mat("#78523b",{roughness:1});

function riverGrove(g,def,map,theme,shore){
  const fig=new T.Object3D(), branches=[], canopy=[], fern=[];
  const surface=map.road;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let seed=Math.round(def.start*2095+def.finish*1385);
  const xStart=def.road[0][0];
  const groves=[];
  // Furthest from the road centre on solid banks only. Crown placement is
  // kept above the camera's aim, not on the road or over the route widgets.
  for(const [side,minY,maxY] of [[-1,2.7,12.7],[1,1.3,9.3],[-1,15,28],[1,22,34]]){
    let best=null,score=-1;
    for(let y=minY;y<maxY;y+=.62) for(let d=3;d<6.2;d+=.42){
      const x=xStart+side*d, ground=shore(x,y);
      const gap=surface.nearest(x,y).d;
      if(ground<.85||gap<2.8)continue;
      const s=ground-.04*d-.035*Math.abs(y-minY-1.6);
      if(s>score){best=[x,y,side];score=s;}
    }
    if(best)groves.push(best);
  }
  const tone=theme.trees;
  function branch(a,b,width){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),middle=from.clone().lerp(to,.5);
    fig.position.copy(middle);
    fig.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize());
    fig.scale.set(width,middle.distanceTo(from)*2,width);
    fig.updateMatrix();branches.push(fig.matrix.clone());
  }
  for(const [x,y,side] of groves){
    const z=-y,s=.92+r()*.24;
    const a=[x,.29,z],b=[x+side*.22,1.53*s,z-.09],c=[x+side*.12,3.01*s,z-.18];
    branch(a,b,.30*s);branch(b,c,.20*s);
    for(let j=0;j<5;j++){
      const angle=j*tau/5+r()*.38, reach=.75+r()*.77;
      const root=[x+side*.18,(2.00+j*.18)*s,z-.14];
      const tip=[x+Math.cos(angle)*reach*s,(3.26+j*.10)*s,z+Math.sin(angle)*reach*s];
      branch(root,tip,.100*s-j*.006);
      for(let k=0;k<16;k++){
        const d=r()*1.23,a2=r()*tau, f=.32+r()*.42;
        canopy.push([tip[0]+Math.cos(a2)*d,tip[1]+(r()-.53)*.92,tip[2]+Math.sin(a2)*d, f,f,1,r()*tau, tone[(j+k)%tone.length],(r()-.5)*2.2]);
      }
    }
    for(let j=0;j<4;j++){
      const fx=x+(r()-.5)*1.8,fz=z+(r()-.5)*1.5;
      if(shore(fx,-fz)<.86)continue;
      for(let k=0;k<6;k++){
        const a2=tau*k/6,small=.26+r()*.17;
        fern.push([fx+Math.cos(a2)*.11,.26,fz+Math.sin(a2)*.11,small,small,1,a2,tone[k%tone.length],.42*Math.cos(a2)]);
      }
    }
  }
  if(branches.length){
    const trunks=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,8),oakBark,branches.length);
    trunks.name="Gnarled oak stems and branches";
    branches.forEach((v,i)=>trunks.setMatrixAt(i,v));
    trunks.castShadow=true;trunks.receiveShadow=true;trunks.computeBoundingSphere();g.add(trunks);
    const leafGeometry=oakLeaf();
    batch(g,leafGeometry,leafLook,canopy.concat(fern));
    g.children.at(-1).name="Instanced oak crowns and riverside ferns";
  }
}
const roofMat = mat("#ad542a");
const trim = mat("#633e2e");
const bladeMat = mat("#f7d8a1", { side: T.DoubleSide });
const wallMat = mat("#e0a668");
const windowMat = mat("#ffd17c", { emissive: "#ef9e3c", emissiveIntensity: .65 });
const round = new T.CylinderGeometry(1, 1, 1, 20);
const box = new T.BoxGeometry(1, 1, 1);
const glow = new T.MeshBasicMaterial({ color: "#b1f8f2", transparent: true, opacity: .44, depthWrite: false, side: T.DoubleSide });

const waterBead = new T.IcosahedronGeometry(1,0);
const waterfallBeadMat = new T.MeshStandardMaterial({ color: "#bdf9fc", emissive: "#498d8d", emissiveIntensity: .34, roughness: .27 });

function falls(g, x, z, width, height, face) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  group.rotation.y = face;
  g.add(group);
  const flow = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() {
      vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; void main() {
      vec2 p = vUv;
      float curtain = clamp(sin(p.x * 47. + sin(p.y * 8. + uTime * 2.) * .45) * .5 + .52, .0, 1.);
      float beads = sin(p.y*50. + uTime*9. + sin(p.x*52.) * 2.);
      float sheet = .28 + .51 * curtain + .16 * beads * curtain;
      sheet += .37 * (1.-smoothstep(.0,.24,p.y));
      vec3 color = mix(vec3(.032,.42,.55), vec3(.87,.99,1.), clamp(sheet,.0,1.));
      gl_FragColor = vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const curtain = put(group, new T.PlaneGeometry(1, 1, 12, 4), flow, 0, height * .48, 0, width, height, 1);
  // The headrace continues over the top lip; this also keeps the two
  // silhouettes attached when viewed from the bank at a three-quarter angle.
  const source = put(group, new T.PlaneGeometry(1, 1), flow, 0, height * .969, -.63, width, 1.38, 1);
  source.rotation.x = -pi / 2;
  // A forward arc at the foot of the falls, not an abrupt billboard edge.
  const positions = curtain.geometry.attributes.position;
  for (let k = 0; k < positions.count; k++) {
    const y = positions.getY(k) + .5;
    positions.setZ(k, (.63 * (1 - y) ** 3 - .15 * Math.max(0, positions.getX(k) ** 2)) * (height / 2));
  }
  positions.needsUpdate = true;
  const spray = [];
  for (let n = 0; n < 4; n++) {
    const crest = put(group, new T.RingGeometry(.70, 1, 34, 1, .08, pi * .92), glow.clone(), 0, .035 + n * .008, height * .35 + .27);
    crest.rotation.x = -pi / 2;
    spray.push(crest);
  }
  const beads=new T.InstancedMesh(waterBead,waterfallBeadMat,22);
  beads.name="Waterfall splash droplets";
  beads.frustumCulled=false;
  group.add(beads);
  return { flow, spray, width, beads, height };
}

function mill(g, x, h, z, bearing) {
  const base = new T.Group();
  base.position.set(x, h, z);
  base.rotation.y = bearing;
  g.add(base);
  const tower = put(base, new T.CylinderGeometry(.62, .94, 2.4, 10), wallMat, 0, 1.2, 0);
  tower.castShadow = true;
  put(base, new T.CylinderGeometry(.15, .95, 1.05, 10), roofMat, 0, 2.62, 0);
  put(base, new T.CylinderGeometry(.105, .13, .40, 8), trim, .26, 3.03, -.25);
  put(base, box, trim, 0, .47, .795, .49, .85, .17);
  put(base, box, windowMat, .035, .48, .891, .26, .48, .055);
  put(base, box, trim, .038, .47, .922, .035, .49, .021);
  put(base, round, trim, 0, 1.58, .71, .24, .12, .24).rotation.x = pi / 2;
  put(base, round, windowMat, 0, 1.58, .79, .182, .06, .182).rotation.x = pi / 2;
  const spin = new T.Group();
  spin.position.set(0, 2.44, .75);
  base.add(spin);
  for (let k = 0; k < 4; k++) {
    const wing = new T.Group();
    wing.rotation.z = k * pi / 2;
    spin.add(wing);
    put(wing, box, trim, 0, .93, 0, .085, 1.87, .095);
    put(wing, box, bladeMat, .211, 1.23, .024, .39, 1.28, .054);
    for (let j = 0; j < 5; j++) put(wing, box, trim, .211, .65 + j * .29, .064, .43, .033, .027);
    put(wing, box, trim, .414, 1.23, .062, .038, 1.31, .035);
  }
  put(spin, round, trim, 0, 0, .097, .18, .18, .18).rotation.x = pi / 2;
  // Dock and stacked parcel crates at the foot of the mill's island.
  for (let k = 0; k < 8; k++) timber(base, 0, -h + .26, 1.55 + k * .215, 2.15, .84);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const p = timber(base, s * .95, -h + .30, 1.8 + k * .52, .85, 1);
    p.rotation.z = pi / 2;
  }
  put(base, box, trim, .63, -h + .51, 2.02, .38, .39, .38);
  put(base, box, wallMat, .62, -h + .78, 2.02, .33, .24, .33);
  return spin;
}

function peakMesh(h, radius, seed) {
  const rows = 4, sides = 10, verts = [], colors = [], indices = [];
  const c = new T.Color();
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const a = i * tau / sides, p = j / (rows - 1);
    const r = radius * (j === rows - 1 ? .022 : (1 - p) ** 1.35) * (.8 + .17 * Math.cos(i * 7.3 + seed));
    const top = h * p + (j > 0 && j < rows - 1 ? Math.cos(i * 15.7 + seed) * h * .09 : 0);
    verts.push(Math.cos(a) * r + p * 1.65, top, Math.sin(a) * r);
    c.set(j >= 2 ? (i % 3 === 1 && j === 2 ? "#719ecd" : "#ddecfa") : i % 2 ? "#5d7ca6" : "#769cbe");
    colors.push(c.r, c.g, c.b);
    if (j < rows - 1) {
      const n = j * sides + i, m = j * sides + (i + 1) % sides;
      indices.push(n, n + sides, m, m, n + sides, m + sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  return geo;
}

export function riverScenery(g, def, map, theme, shore, rng) {
  const greens = theme.trees, boulders = [], turf = [], pineRows = [], trunks = [], grasses = [], blooms = [], centers = [];
  const waterfall = [], wheels = [];
  const rocky = ["#686c79", "#8d8690", "#b2a292", "#969aa3"];
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const pineAt = (x, y, z, s) => {
    trunks.push([x, y + .33 * s, z, s, .65 * s, s, rng() * tau, "#936345"]);
    for (let k = 0; k < 3; k++) {
      const a = (.48 - k * .09) * s;
      pineRows.push([x, y + (.64 + k * .41) * s, z, a, .65 * s, a, rng() * tau, greens[k % greens.length]]);
    }
  };
  // Only decorative mass beyond the navigable grid. No rocks, overlays or
  // structures are added to the cells that can be used to shortcut.
  const places = [[-3.75, 20.3, 5.1], [def.w + 3.5, 17.1, 3.6], [-4.6, 34, 3.9], [def.w + 4.0, 36, 3.35]];
  if (def.h > 56) places.push([-4.4, 48, 3.8], [def.w + 4.1, 56, 4.2], [-3.6, 67, 3.25]);
  places.forEach(([x, y, height], id) => {
    const rz = 3.5 + rng() * .8, rx = 2.55 + rng() * .75;
    for (let n = 0; n < 13; n++) {
      const angle = n / 13 * tau;
      const ex = x + Math.cos(angle) * rx * .69, ez = -y + Math.sin(angle) * rz * .78;
      const h = height * (.72 + rng() * .25);
      boulders.push([ex, height * .25, ez, .84 + rng() * .97, .43 * h, 1.1 + rng() * .72, rng() * tau, pick(rocky), (.4 - rng() * .8) * .33]);
      boulders.push([ex, height * .61, ez, .76 + rng() * .66, .32 * h, 1.02 + rng() * .51, rng() * tau, pick(rocky)]);
    }
    turf.push([x, height * .83, -y, rx, .58, rz * .95, .12, theme.grass]);
    turf.push([x + .08, height * .89, -y - .47, rx * .86, .49, rz * .8, 1.31, theme.grass2]);
    for (let n = 0; n < 8; n++) {
      const fx = x + (rng() - .5) * rx * 1.4, fz = -y - .6 + (rng() - .5) * rz * 1.32;
      if (id !== 1 && id !== 2) pineAt(fx, height * .89 + .26, fz, .9 + rng() * .94);
      else grasses.push([fx, height * .89 + .21, fz, 1.3, .50, 1, rng() * tau, greens[n % 3]]);
    }
    if (id === 1 || id === 2) wheels.push(mill(g, x, height * .91 + .23, -y + .37, id === 1 ? -.34 : .37));
    if (id === 1) {
      waterfall.push(falls(g, x - 1.66, -y + rz * .91, 1.44, height * .93, -.51));
    } else if (id === 2) {
      waterfall.push(falls(g, x + 1.31, -y + rz * 1.06, 1.42, height * .93, .26));
    } else {
      waterfall.push(falls(g, x + (id % 2 ? -.38 : .47), -y + rz * 1.19, id > 2 ? 1.33 : 2.37, height * .94, id % 2 ? -.25 : .21));
      if (id === 0) waterfall.push(falls(g, x + 2.07, -y + rz * .87, .83, height * .73, .64));
    }
  });
  // Tight shoreline details: boulders do not protrude over the run direction.
  for (let n = 0; n < def.h * 30; n++) {
    const x = .5 + rng() * (def.w - 1), y = def.start + 2.1 + rng() * (def.finish - def.start - 2.7);
    const s = shore(x, y);
    const cross = map.road.nearest(x, y).d;
    if (s > .29 && s < .47 && cross > 1.42 && !map.isLand(Math.floor(x), Math.floor(y)) && rng() < .31) {
      const h = .07 + rng() * .20;
      boulders.push([x, -.14, -y, .15 + rng() * .34, h, .17 + rng() * .35, rng() * tau, pick(rocky)]);
    }
    if (s < .75 || cross < .88) continue;
    const h = s > .86 ? .31 : .22;
    const f = rng();
    if (f < .053 && cross > 1.62) pineAt(x, h, -y, .47 + rng() * .65);
    else if (f < .29) {
      const leaf = .19 + rng() * .27;
      grasses.push([x, h - .019, -y, .74 + rng() * .36, leaf, .71 + rng() * .47, rng() * tau, pick(greens), (rng() - .5) * .77]);
      if (f < .13) {
        const c = pick(theme.flowers);
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * tau;
          blooms.push([x + Math.cos(a) * .073, h + leaf, -y + Math.sin(a) * .073, .071, .035, .053, -a, c]);
        }
        centers.push([x, h + leaf + .017, -y, .054, .034, .054, 0, "#fed366"]);
      }
    }
  }
  // Start-bank flower tufts frame the track where the title and countdown are photographed.
  for (const side of [-1, 1]) for (let n = 0; n < 28; n++) {
    const x = def.road[0][0] + side * (2.03 + rng() * 2.0), y = .2 + rng() * (def.start + 1.7);
    if (shore(x, y) < .76) continue;
    const h = .26, b = .13 + rng() * .32, c = pick(theme.flowers);
    grasses.push([x, h, -y, 1.0, b, 1.0, rng() * tau, pick(greens), (rng() - .5) * .75]);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * tau;
      blooms.push([x + Math.cos(a) * .072, h + b, -y + Math.sin(a) * .072, .077, .035, .058, -a, c]);
    }
    centers.push([x, h + b + .018, -y, .055, .036, .055, 0, "#ffd46b"]);
  }
  batch(g, rock, stoneMat, boulders, true);
  batch(g, rock, white, turf, true);
  batch(g, trunk, white, trunks, true);
  batch(g, pine, white, pineRows, true);
  batch(g, tuft, white, grasses);
  batch(g, flower, white, blooms.concat(centers));
  riverGrove(g,def,map,theme,shore);
  // Offset mountain groups create independent parallax from the cliffs.
  const mountain = mat("#ffffff", { flatShading: true, vertexColors: true });
  for (const [px, z, height, width] of [[-23, -64, 13, 17], [-8, -69, 10, 13], [14, -76, 19, 17], [27, -72, 11, 12], [46, -70, 14, 17], [10, -118, 18, 20], [-15, -120, 20, 23], [42, -115, 18, 22]]) {
    put(g, peakMesh(height, width, px), mountain, px, -1.35, z);
  }
  return { waterfall, wheels };
}

export function animateScenery(scenery, time, reduced) {
  if (!scenery) return;
  for (const wheel of scenery.wheels) wheel.rotation.z = reduced ? .46 : .46 + time * .63;
  for (const { flow, spray, width, beads, height } of scenery.waterfall) {
    flow.uniforms.uTime.value = reduced ? 0 : time;
    spray.forEach((s, i) => {
      const k = reduced ? (i + .4) / spray.length : (time * .72 + i / spray.length) % 1;
      s.scale.set((.38 + k * .73) * width, .29 + k * 1.6, 1);
      s.material.opacity = (.9 - k) * .61;
    });
    beads.visible=!reduced;
    if(!reduced){
      for(let j=0;j<beads.count;j++){
        const p=(time*(.82+(j%4)*.073)+j*.372)%1, arch=4*p*(1-p);
        const side=j%2?1:-1, angle=(j*.618)%1, rad=.29+angle*.86;
        const x=side*width*(.13+rad*p*.46)+(angle-.5)*width*.36;
        dummy.position.set(x,.045+arch*(.16+.58*angle),height*.35+.27+p*(.47+rad));
        dummy.rotation.set(0,0,side*(p-.5)*1.12);
        const size=(.025+(j%6)*.008)*Math.sin(p*pi);
        dummy.scale.set(size*.77,size*(1.16+arch*.48),size);
        dummy.updateMatrix();
        beads.setMatrixAt(j,dummy.matrix);
      }
      beads.instanceMatrix.needsUpdate=true;
    }
  }
}
