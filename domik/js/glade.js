// The brook is one animated opaque mesh plus its little waterfall; shore assets are instanced.
import * as T from "../vendor/three/three.module.min.js?v=855b832a";

export function brook(scene, rng) {
  const bank = new T.CatmullRomCurve3([
    [16, .025, 26], [13.5, .025, 13], [14.2, .025, 4], [11.7, .025, -4],
    [12, .025, -11.8], [12.4, .58, -13.1], [12.75, 2.75, -14.1], [13, 2.85, -15.6], [14.4, 2.85, -22],
  ].map(p => new T.Vector3(...p)));
  const positions = [], uv = [], indices = [], sample = new T.Vector3(), tangent = new T.Vector3();
  const segments = 96;
  const width = t => 1.6 + Math.sin(t * 11) * .22;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    bank.getPointAt(t, sample);
    bank.getTangentAt(t, tangent);
    for (const sign of [-1, 1]) {
      positions.push(sample.x - tangent.z * width(t) * sign, sample.y, sample.z + tangent.x * width(t) * sign);
      uv.push((sign + 1) / 2, t);
    }
    const a = i * 2;
    if (i < segments) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new T.MeshStandardMaterial({ color: "#117176", roughness: .34, metalness: .12, side: T.DoubleSide });
  const motion = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.flowTime = motion;
    shader.vertexShader = "varying vec2 brookUV;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nbrookUV=uv;");
    shader.fragmentShader = "varying vec2 brookUV; uniform float flowTime;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec2 p=brookUV;
      float current = p.y * 152. + flowTime * 2.8;
      float streak = sin(p.x * 64. + sin(p.y * 84. + flowTime * .6) * 1.7);
      float ripple = sin(current + sin(p.x * 27. + current * .32) * .77);
      float stone = 1. - smoothstep(.025,.12,min(p.x,1.-p.x));
      float cascade = smoothstep(.777,.812,p.y)*(1.-smoothstep(.866,.906,p.y));
      float pool = (1.-smoothstep(.02,.07,abs(p.y-.773))) * .42;
      vec3 jade = mix(diffuseColor.rgb,vec3(.11,.46,.54),.25 + .16 * streak);
      float foam = smoothstep(.62,1.,ripple)*(.11 + pool) + stone * (.15+.12*ripple);
      foam += cascade * (.29+.44*smoothstep(-.4,.85,streak)*(.7+.3*ripple));
      diffuseColor.rgb = mix(jade,vec3(.79,.95,.89), clamp(foam,0.,.93));
    `);
  };
  scene.add(new T.Mesh(geo, material));

  const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .93, flatShading: true }), 96);
  const moss = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .95, flatShading: true }), 96);
  const dummy = new T.Object3D(), color = new T.Color();
  for (let i = 0; i < rocks.count; i++) {
    const t = (Math.floor(i / 2) + rng() * .75) / 48, s = i % 2 ? -1 : 1,
      size = .24 + rng() ** 2 * .7, edge = width(t) + size * (.19 + rng() * .55);
    bank.getPointAt(t, sample);
    bank.getTangentAt(t, tangent);
    dummy.rotation.set((rng() - .5) * .55, rng() * 6.28, (rng() - .5) * .64);
    dummy.position.set(sample.x - tangent.z * edge * s, sample.y - .04, sample.z + tangent.x * edge * s);
    dummy.scale.set(size * 1.3, size * .82 + sample.y * .43, size);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, color.set(["#526458", "#68756b", "#7d8170", "#6f7a7b"][i % 4]));
    dummy.position.y += dummy.scale.y * .53;
    dummy.scale.multiplyScalar(.62);
    dummy.scale.y *= .35;
    dummy.updateMatrix();
    moss.setMatrixAt(i, dummy.matrix);
    moss.setColorAt(i, color.set(["#557f34", "#729a3d", "#8ba844"][i % 3]));
  }
  rocks.receiveShadow = moss.receiveShadow = true;
  scene.add(rocks, moss);
  const cliff = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: "#677765", flatShading: true }));
  cliff.position.set(13.45, .55, -17.3);
  cliff.scale.set(3.8, 2.5, 3.4);
  cliff.receiveShadow = true;
  scene.add(cliff);
  // Backlit droplets peel off the cascade, not the walking/building targets.
  const droplets = new T.BufferGeometry(), seeds = [];
  for (let i = 0; i < 44; i++) seeds.push(rng(), rng(), rng());
  const seed = new T.Float32BufferAttribute(seeds, 3);
  droplets.setAttribute("position", seed);
  const spray = new T.Points(droplets, new T.ShaderMaterial({
    uniforms: { flowTime: motion, daylight: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float flowTime; varying float opacity;
      void main() {
        vec3 s=position;
        float age=fract(s.y+flowTime*(.32+s.z*.21));
        vec3 p=vec3(12.32+(s.x-.5)*(1.36+age*.48),.17+age*(.65+s.z*.91)-age*age*.54,-12.34+age*(1.9+s.z*.41));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(128.*(.70+s.z)/(1.-mv.z),2.,11.);
        opacity=smoothstep(.0,.11,age)*(1.-smoothstep(.42,1.,age))*.68;
      }`,
    fragmentShader: `
      uniform float daylight; varying float opacity;
      void main() {
        float a=1.-smoothstep(.08,.51,length(gl_PointCoord-.5));
        gl_FragColor=vec4(mix(vec3(.58,.68,.91),vec3(.87,.98,1.),daylight),a*opacity*(.44+.56*daylight));
      }`,
  }));
  spray.frustumCulled = false;
  spray.name = "Brook waterfall spray";
  scene.add(spray);
  return { motion, daylight: spray.material.uniforms.daylight };
}

// A walkable-looking trail of slate and ferns points to the ladder without changing hit areas.
export function trailPlants(scene, rng) {
  const d = new T.Object3D(), color = new T.Color(), n = 21;
  const stones = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .95, flatShading: true }), n);
  for (let i = 0; i < n; i++) {
    const t = i / n, x = 2.5 + .13 * i + Math.sin(i * .83) * (.28 + t * .34);
    d.position.set(x, .015, 8.75 + i * .63);
    d.scale.set(.36 + rng() * .21, .044 + rng() * .035, .24 + rng() * .13);
    d.rotation.set(0, rng() * 6.28, 0);
    d.updateMatrix();
    stones.setMatrixAt(i, d.matrix);
    stones.setColorAt(i, color.set(["#998666", "#b3a480", "#8b886c"][i % 3]));
  }
  stones.receiveShadow = true;
  scene.add(stones);

  const vertices = [], index = [];
  for (let i = 0; i < 10; i++) {
    const t = (i + 1) / 11, z = t, y = Math.sin(t * 2.35) * .48;
    const spread = (.16 + Math.sin(t * Math.PI) * .13) * (1 - t);
    vertices.push(0,y,z-.095, -spread,y+.025,z+.06, 0,y,z+.03, spread,y+.025,z+.06);
    const a = i * 4;
    index.push(a,a+1,a+2,a,a+2,a+3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const anchors = [[-7, 8],[-5.7,12],[-3.4,10.6],[-8,2],[-7.2,-4],[5.3,7.5],[8.8,11.6],[10.8,4.7],[10.5,-4],[15.4,8],[11.3,-10.2],[11.2,17],[2,12.4],[4.3,16.3],[-.65,14.4],[6.4,19],[7.3,4],[-3.4,5.9]];
  const ferns = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .9 }), anchors.length * 7);
  for (let i = 0; i < anchors.length; i++) {
    const [x, z] = anchors[i], size = 1.05 + rng() * .8;
    for (let j = 0; j < 7; j++) {
      d.position.set(x, .023, z);
      d.rotation.set((rng() - .5) * .42, i + j * 6.28 / 7, (rng() - .5) * .4);
      d.scale.setScalar(size * (.64 + rng() * .36));
      d.updateMatrix();
      ferns.setMatrixAt(i * 7 + j, d.matrix);
      ferns.setColorAt(i * 7 + j, color.set(["#688e3c", "#87a63f", "#547c42"][j % 3]));
    }
  }
  ferns.receiveShadow = true;
  scene.add(ferns);

  // The cover's purple and golden wildflowers are taller than the meadow daisies.
  const sites = [[-6.5, 6.4],[-5.12,8.35],[-5.54,10.38],[-7.5,12.25],[-7.76,9.45],
    [6.8,7.88],[7.28,9.34],[9.2,2.2],[11.3,-4.65],[10.78,-1.55],[11.27,8.12],[13.07,15.2]];
  const stalk = new T.InstancedMesh(new T.CylinderGeometry(.021,.048,1,6),new T.MeshStandardMaterial({color:"#588341",roughness:.88}),sites.length*3);
  const petals = new T.InstancedMesh(new T.SphereGeometry(1,8,7),new T.MeshStandardMaterial({roughness:.68}),sites.length*3*7);
  const flowers=["#d696fa","#ab62d4","#f1a8da","#e3b24f","#f0c466"];
  for (let i=0;i<sites.length*3;i++) {
    const [sx,sz]=sites[Math.floor(i/3)];
    const x=sx+(rng()-.5)*.8,z=sz+(rng()-.5)*.68,h=.55+rng()*.52;
    d.position.set(x,h*.5,z);d.rotation.set(0,0,0);d.scale.set(1,h,1);d.updateMatrix();
    stalk.setMatrixAt(i,d.matrix);
    for(let j=0;j<7;j++){
      const a=i*.72+j*2.39,y=h*(.51+j*.071),k=.13-j*.008;
      d.position.set(x+Math.cos(a)*k*.67,y,z+Math.sin(a)*k*.67);
      d.rotation.set(-.42,a,0,"YXZ");d.scale.set(k*.60,k*.73,k);d.updateMatrix();
      petals.setMatrixAt(i*7+j,d.matrix);
      petals.setColorAt(i*7+j,color.set(flowers[(Math.floor(i/3)+j%2)%flowers.length]));
    }
  }
  stalk.computeBoundingSphere();petals.computeBoundingSphere();
  scene.add(stalk,petals);
}

// A small set of soft light columns through the canopy. Shader falloff keeps the
// columns round from any camera angle and prevents a hard edge around the sky.
export function canopyLight(scene) {
  const anchors = [
    [[-9.8, 24.7, 4], [-3.6, 1.4, 9.5], .37, 1.35],
    [[-7.9, 23.8, 1.4], [-.3, 2.8, 6.4], .24, .93],
    [[-4.9, 23.1, -2.7], [2.4, 1.1, 3.1], .23, .95],
    [[-2.8, 24.6, -5.3], [4.5, 1.3, .7], .32, 1.28],
  ];
  const strength = { value: 0 };
  const time = { value: 0 };
  const group = new T.Group();
  group.name = 'Canopy sun shafts';
  for (const [top, bottom, near, far] of anchors) {
    const a = new T.Vector3(...top), b = new T.Vector3(...bottom);
    const geometry = new T.CylinderGeometry(near, far, a.distanceTo(b), 16, 1, true);
    const beam = new T.Mesh(geometry, new T.ShaderMaterial({
      uniforms: { strength, time, seed: { value: top[0] } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `
        varying vec3 viewNormal;
        varying vec3 viewPoint;
        varying vec2 beamUV;
        void main() {
          vec4 p = modelViewMatrix * vec4(position,1.);
          viewPoint = p.xyz;
          viewNormal = normalize(normalMatrix * normal);
          beamUV = uv;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform float strength;
        uniform float time;
        uniform float seed;
        varying vec3 viewNormal;
        varying vec3 viewPoint;
        varying vec2 beamUV;
        void main() {
          float roundness = pow(max(0.,dot(normalize(viewNormal), normalize(-viewPoint))),2.);
          float envelope = smoothstep(0.,.28,beamUV.y)*(1.-smoothstep(.76,1.,beamUV.y));
          float dapple = .8+.2*sin(time*.95+beamUV.y*5.+seed);
          gl_FragColor = vec4(1.,.79,.44,strength*envelope*roundness*dapple);
        }`,
    }));
    beam.position.copy(a).lerp(b,.5);
    beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), a.sub(b).normalize());
    beam.raycast = () => {};
    group.add(beam);
  }
  scene.add(group);
  return { group, strength, time };
}
