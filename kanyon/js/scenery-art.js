// Service-free artwork for the canyon; generated once and shared by the instanced scenery.
import { T, TAU } from "./kit.js?v=40ce2712";

function sequence(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Broken shelves above the stream bed. Geometry remains outside the playable corridor.
export function mesa(seed) {
  const random = sequence(seed), count = 10;
  const levels = [[-0.50, 1], [-0.40, 0.96], [-0.31, .87], [-0.27, .78],
    [-0.16, .77], [-0.12, .84], [0.01, .79], [.09, .66], [.20, .61],
    [.24, .70], [.34, .63], [.39, .53], [.47, .49], [.50, .40]];
  const angle0 = random() * TAU, rifts = Array.from({ length: count }, () => random());
  const rings = levels.map(([y, radius], k) => {
    const shiftX = Math.sin(k * .57 + angle0) * .09 + y * .21;
    const shiftZ = Math.cos(k * .41 + angle0) * .12;
    return Array.from({ length: count }, (_, j) => {
      const a = angle0 + (j + (rifts[j] - .5) * .62) / count * TAU;
      const r = radius * (.86 + rifts[j] * .26 + (random() - .5) * .16);
      return [Math.cos(a) * r + shiftX, y + (rifts[j] - .5) * .042 + (random() - .5) * .023, Math.sin(a) * r + shiftZ];
    });
  });
  const points = [];
  for (let k = 0; k < rings.length - 1; k++) {
    for (let j = 0; j < count; j++) {
      const n = (j + 1) % count;
      points.push(...rings[k][j], ...rings[k + 1][j], ...rings[k][n],
        ...rings[k][n], ...rings[k + 1][j], ...rings[k + 1][n]);
    }
  }
  for (let j = 0; j < count; j++) {
    points.push(0, .51, 0, ...rings.at(-1)[(j + 1) % count], ...rings.at(-1)[j]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.computeVertexNormals();
  return geo;
}

// The same sediment treatment colours shelf faces, scree and playable rock models.
export function strataMaterial(color = "#ffffff") {
  const material = new T.MeshStandardMaterial({ color, roughness: .96, flatShading: true });
  material.customProgramCacheKey = () => "kanyon-strata-relief-1";
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSediment;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vSediment = (instanceMatrix * vec4(position, 0.0)).xyz;
        #else
          vSediment = position * 4.0;
        #endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vSediment;
      float stoneNoise(vec3 p) {
        return sin(p.x + sin(p.z * 1.57) * 1.4) * sin(p.y + p.z * .37);
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 p = vSediment;
        float crease = stoneNoise(p * vec3(1.7, .54, 2.0));
        float breakInFace = smoothstep(.71, .98, stoneNoise(p * vec3(1.0, .13, 1.5)));
        float bed = p.y * 1.67 + p.z * .10 + crease * .19 + sin(p.x * .51 + p.z * .41) * .15 + breakInFace * .35;
        float course = fract(bed);
        float fine = sin(bed * 14.3) * .047 + sin(bed * 32.5) * .017;
        fine *= 1.0 - smoothstep(.13, .52, fwidth(bed));
        float seam = smoothstep(.013, .108 + fwidth(bed) * .4, course);
        float cap = smoothstep(.60, .85, course) * (1.0 - smoothstep(.96, 1.0, course));
        float coal = smoothstep(.67, .92, sin(bed * 1.45 + .6)) * .13;
        float vertical = smoothstep(.83, .98, stoneNoise(p * vec3(4.0, .15, 3.3)));
        float wear = stoneNoise(p * 8.5) * .051 + crease * .115;
        diffuseColor.rgb *= .89 + .12 * seam + .15 * cap - coal - vertical * .14 + fine + wear;
        diffuseColor.rgb *= mix(vec3(1.02, .87, .83), vec3(1.07, 1.16, 1.10), cap);
        // Share the deposit profile with the rock normal: the bright bands
        // are tiny raised shelves, not just stripes printed on the stone.
        float seamFold = smoothstep(.02,.17,course) * (1.0-smoothstep(.70,1.0,course));
        float shelfRelief = (.079*seamFold + .016*crease - .035*vertical)
            * (1.0 - smoothstep(.35,1.15,fwidth(bed)));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 shelfDx = dFdx(-vViewPosition);
        vec3 shelfDy = dFdy(-vViewPosition);
        vec3 shelfTx = cross(shelfDy,normal);
        vec3 shelfTy = cross(normal,shelfDx);
        float shelfDet = dot(shelfDx,shelfTx);
        vec3 shelfSlope = sign(shelfDet) * (dFdx(shelfRelief)*shelfTx + dFdy(shelfRelief)*shelfTy);
        normal = normalize(max(abs(shelfDet),1e-5)*normal - shelfSlope);`);
  };
  return material;
}

// Broad, branching arcs on the rims only. Separate from lightning telegraphs and collision.
export function rimStorm() {
  const random = sequence(7919), groups = [];
  for (const sign of [-1, 1]) {
    const positions = [], edge = [], tint = [];
    function ribbons(path, width, violet) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const dy = b[1] - a[1], dx = b[0] - a[0], segment = Math.hypot(dx, dy) || 1;
        const ox = -dy / segment * width, oy = dx / segment * width;
        for (const [p, e] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) {
          positions.push(p[0] + ox * e, p[1] + oy * e, p[2]);
          edge.push(e);
          tint.push(violet);
        }
      }
    }
    const z = sign < 0 ? -111 : -128;
    const p0 = [];
    for (let k = 0; k < 15; k++) {
      const t = k / 14;
      p0.push([sign * (12 + t * 57 + (random() - .5) * 4), 12.5 + t * 24 + Math.sin(t * 3.8) * 5 + (random() - .5) * 4, z - t * 24]);
    }
    ribbons(p0, 1.04, sign > 0 ? .37 : .0);
    for (let k = 1; k <= 3; k++) {
      const [x, y, depth] = p0[k * 3];
      const branch = [[x, y, depth]];
      for (let j = 1; j <= 6; j++) branch.push([x + sign * (j * 1.4 + (random() - .5) * 2), y + j * 2.05 + (random() - .5) * 2.4, depth - j * 1.5]);
      ribbons(branch, .61, k % 2 ? .98 : .22);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("edge", new T.Float32BufferAttribute(edge, 1));
    geo.setAttribute("violet", new T.Float32BufferAttribute(tint, 1));
    const material = new T.ShaderMaterial({
      uniforms: { energy: { value: 0 } },
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false,
      vertexShader: `
        attribute float edge, violet;
        varying float vEdge, vTint;
        void main() {
          vEdge = edge; vTint = violet;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float vEdge, vTint;
        uniform float energy;
        void main() {
          float d = abs(vEdge);
          float halo = (1.0 - smoothstep(.02, 1.0, d)) * .48;
          float core = 1.0 - smoothstep(.055, .185, d);
          vec3 beam = mix(vec3(.015, .62, 1.0), vec3(.83, .095, 1.0), vTint);
          gl_FragColor = vec4(mix(beam, vec3(.79, .95, 1.0), core * .81), (halo + core * .68) * energy);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.renderOrder = 2;
    groups.push(mesh);
  }
  return groups;
}

// A weatherworn landmark beyond the course, omitted from all gameplay pools.
export function distantSanctuary(){
  const root=new T.Group();root.name="weathered-sky-sanctuary";root.position.set(13.5,23.2,-166);
  const mineral=new T.MeshBasicMaterial({color:"#72557e",fog:false,transparent:true});
  const shadow=new T.MeshBasicMaterial({color:"#584e74",fog:false,transparent:true});
  const rim=new T.MeshBasicMaterial({color:"#b179ba",fog:false,transparent:true});
  const pulse=new T.MeshBasicMaterial({color:"#e1a4f6",fog:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const geo=new T.BoxGeometry(1,1,1);
  function put(g,m,x,y,z,sx=1,sy=1,sz=1,rot=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rot;root.add(o);return o;
  }
  put(mesa(50930),shadow,3.8,-20.3,-4.1,33,19.5,23,.06);
  put(mesa(26763),mineral,12,-24.4,-5.7,30,17.1,21,-.08);
  put(geo,shadow,0,-12.1,.2,28,5.3,9);
  put(geo,mineral,0,-9.6,1,22.0,2.1,8.5);
  put(geo,shadow,0,-6.6,1,12.6,6.1,7.8);
  put(geo,mineral,0,-3.3,1.8,9.3,3.8,6.8);
  for(const s of [-1,1]){
    put(geo,mineral,s*10,-5,1.1,5,12,6,s*.26);
    put(geo,shadow,s*10.4,-5,1.75,2.1,12.2,6,s*.26);
    put(new T.ConeGeometry(3.2,6.8,4),mineral,s*11.9,1.8,.7,1,1,1,s*.19);
    put(new T.TorusGeometry(11.25,1.07,8,56,1.13),mineral,0,3.8,-1.7,1,1,1,s>0?.31:Math.PI-1.43);
    put(new T.TorusGeometry(11.28,.15,6,56,1.13),rim,0,3.8,-.81,1,1,1,s>0?.32:Math.PI-1.42);
  }
  // An old stone guardian is carved out of the outpost itself. Its crown and shoulders
  // are readable across the valley, but it never participates in the encounter.
  const guardian = new T.Group(); guardian.name="Stone guardian of the canyon"; root.add(guardian);
  function cut(name,points,x,y,z,sx,sy,sz,turn=0) {
    const shape=new T.Shape();
    points.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));shape.closePath();
    const stone=new T.ExtrudeGeometry(shape,{depth:.67,bevelEnabled:true,bevelSize:.038,bevelThickness:.077,bevelSegments:1});
    const o=new T.Mesh(stone,[mineral,shadow]);
    o.name=name;o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=turn;
    guardian.add(o);
    return o;
  }
  cut("Tapered carved chest",[[-.51,.45],[.51,.45],[.62,.12],[.36,-.48],[0,-.64],[-.36,-.48],[-.62,.12]],0,.73,3.8,11.3,10.4,3);
  cut("Split stone visor",[[-.57,.14],[-.38,.49],[.41,.49],[.62,.10],[.38,-.46],[0,-.63],[-.31,-.46]],0,7.28,5.45,7.1,6.15,3.3);
  cut("Central visor ridge",[[0,.72],[.24,.19],[.32,-.53],[0,-.66],[-.29,-.46],[-.20,.10]],0,7.48,7.68,6.5,4.7,1.0);
  for(const s of [-1,1]){
    cut("Horned crown",[[0,-.54],[.63,-.44],[.71,-.18],[.25,.84],[.04,.81]],s*2.9,10.08,5.24,s*3.4,6.65,2.4,-s*.17);
    cut("Shoulder buttress",[[-.54,-.54],[.45,-.27],[.84,.12],[.43,.67],[-.28,.53],[-.72,.05]],s*8.6,1.59,3.96,s*9.5,6.65,3.15,s*.16);
    cut("Fractured shoulder cap",[[0,-.53],[.44,-.34],[.51,.19],[.16,.62],[-.46,.13],[-.39,-.24]],s*12.7,1.05,4.57,s*6.4,4.8,2.2,s*.32);
    const eye=put(geo,pulse,s*1.63,7.18,7.93,2.0,.38,.16,-s*.22);
    guardian.attach(eye);
  }
  const moving=put(new T.TorusGeometry(2.42,.115,7,30),pulse,0,-3,6.2);
  put(new T.OctahedronGeometry(1.34),pulse,0,-3,6.15,1,1,1,.28);
  return {root,materials:[mineral,shadow,rim],pulse,moving};
}

// Wind combs the exposed banks. A single batch of purely decorative soft grains.
export function windSand() {
  const rand=sequence(81973),positions=[],variance=[];
  for(let i=0;i<96;i++){
    const edge=i%2?-1:1;
    positions.push(edge*(10.3+rand()*2.2),-1.6+rand()*.82,-4-rand()*122);
    variance.push(rand(),rand(),edge);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("aBand",new T.Float32BufferAttribute(variance,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uTime:{value:0},glow:{value:0}},
    vertexShader:`attribute vec3 aBand; uniform float uTime,glow; varying float opacity;
      void main(){
        float phase=fract(uTime*(.27+aBand.y*.075)+aBand.x);
        vec3 p=position;
        p.x-=aBand.z*(1.15+1.6*aBand.y)*phase;
        p.y+=phase*1.1*(aBand.y+.24);
        p.z+=phase*10.1;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((17.+phase*23.)*47./max(22.,-mv.z),3.,41.);
        opacity=glow*.21*sin(phase*3.14159)*smoothstep(4.,25.,-mv.z);
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        vec2 p=(gl_PointCoord-.5)*vec2(.73,1.8);
        float falloff=exp(-dot(p,p)*14.)*(1.-smoothstep(.2,.52,length(p)));
        gl_FragColor=vec4(vec3(.92,.44,.255), opacity*falloff);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const result=new T.Points(geo,material);
  result.frustumCulled=false;result.renderOrder=2;
  return result;
}
