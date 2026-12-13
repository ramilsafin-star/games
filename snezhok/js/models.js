import * as THREE from '../vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';
import { TRACK_HALF_WIDTH, trackCenterX, groundHeightAt } from './rules.js';

function createOrganicSnowSphere(radius, segW = 32, segH = 24, roughnessAmp = 0.03) {
  const geo = new THREE.SphereGeometry(radius, segW, segH);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 5.2 + y * 4.7) * Math.cos(z * 5.6 - y * 3.1) * 0.55 +
      Math.sin(x * 11.4 - z * 9.8 + y * 8.2) * 0.45;
    const s = 1 + n * roughnessAmp;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Hero Snowball ("Снежок") matching covers/snezhok-v2.jpg:
 * - Rolling organic crystalline snow core
 * - Deep crimson chunky-knit beanie lifted slightly above the fierce brows + fluffy red pom-pom
 * - Warm golden-amber chunky-knit scarf with 2 articulated fluttering fringed tails
 * - Bold glossy black eyes with white specular catchlights and angled determined brows
 */
export function createHeroSnowball(tex, isSoftwareGl) {
  const root = new THREE.Group();

  const shadowGeo = new THREE.CircleGeometry(1.42, 28);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.03;
  contactShadow.renderOrder = 2;
  root.add(contactShadow);

  const bodyScale = new THREE.Group();
  root.add(bodyScale);

  const center = new THREE.Group();
  center.position.y = 1.0;
  bodyScale.add(center);

  // 1. Packed crystalline snow rolling sphere
  const snowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.snowMap,
    bumpMap: tex.snowBump,
    bumpScale: 0.06,
    roughness: 0.65,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xc4e4ff),
    clearcoat: 0.18,
    clearcoatRoughness: 0.38,
  });
  const rollCore = new THREE.Mesh(createOrganicSnowSphere(1.0, 36, 26, 0.025), snowMat);
  rollCore.castShadow = !isSoftwareGl;
  rollCore.receiveShadow = true;
  center.add(rollCore);

  // 2. Stabilized character rig (beanie, scarf, face)
  const rig = new THREE.Group();
  center.add(rig);

  // --- Rich Crimson Chunky Knit Beanie (positioned cleanly above fierce brows!) ---
  const beanie = new THREE.Group();
  beanie.position.set(0, 0.34, 0.06);
  beanie.rotation.x = 0.24; // Tilted slightly back away from -Z face so both eyes & brows pop clearly
  rig.add(beanie);

  const redKnitMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.redKnitMap,
    bumpMap: tex.knitBump,
    bumpScale: 0.1,
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.25,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xff505c),
  });

  const crownGeo = new THREE.SphereGeometry(0.92, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const crown = new THREE.Mesh(crownGeo, redKnitMat);
  crown.position.y = 0.08;
  crown.scale.set(1.03, 1.02, 1.03);
  crown.castShadow = !isSoftwareGl;
  crown.receiveShadow = true;
  beanie.add(crown);

  const cuffGeo = new THREE.TorusGeometry(0.89, 0.17, 16, 36);
  cuffGeo.rotateX(Math.PI / 2);
  const cuff = new THREE.Mesh(cuffGeo, redKnitMat);
  cuff.position.y = 0.14;
  cuff.scale.set(1.03, 1.18, 1.03);
  cuff.castShadow = !isSoftwareGl;
  cuff.receiveShadow = true;
  beanie.add(cuff);

  // Fluffy multi-tuft deep crimson pom-pom
  const pomGroup = new THREE.Group();
  pomGroup.position.set(0, 1.12, 0.02);
  beanie.add(pomGroup);

  const pomGeo = new THREE.SphereGeometry(0.18, 12, 10);
  const pomOffsets = [
    [0, 0, 0, 1.48],
    [0.15, 0.08, 0.06, 0.98],
    [-0.15, 0.07, 0.07, 0.98],
    [0.08, 0.12, -0.14, 0.94],
    [-0.1, 0.11, -0.12, 0.92],
    [0.16, -0.06, -0.05, 0.9],
    [-0.16, -0.06, -0.04, 0.9],
    [0.02, 0.18, 0.04, 0.95],
    [0.04, -0.08, 0.16, 0.88],
    [-0.06, -0.07, 0.15, 0.88],
    [0.0, 0.02, -0.18, 0.9],
  ];
  const pomMatA = new THREE.MeshPhysicalMaterial({
    color: 0xc20e1c,
    bumpMap: tex.knitBump,
    bumpScale: 0.07,
    roughness: 0.95,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xff525f),
  });
  const pomMatB = pomMatA.clone();
  pomMatB.color.setHex(0x9c0814);

  pomOffsets.forEach(([px, py, pz, sc], idx) => {
    const tuft = new THREE.Mesh(pomGeo, idx % 2 === 0 ? pomMatA : pomMatB);
    tuft.position.set(px, py, pz);
    tuft.scale.setScalar(sc);
    tuft.castShadow = !isSoftwareGl;
    pomGroup.add(tuft);
  });

  // Fine yarn loops catch the rim light without drawing each strand separately.
  const loopGeometry = new THREE.TorusGeometry(1, .132, 4, 9);
  loopGeometry.rotateX(Math.PI / 2);
  const yarn = new THREE.InstancedMesh(loopGeometry,
    new THREE.MeshStandardMaterial({roughness:.92}), isSoftwareGl ? 44 : 88);
  const stitch = new THREE.Object3D();
  const thread = new THREE.Color();
  const ray = new THREE.Vector3();
  const up = new THREE.Vector3(0,1,0);
  for (let i=0; i<yarn.count; i++) {
    const y = 1 - 2*(i+.5)/yarn.count;
    const spin = i*2.39996323;
    const wide = Math.sqrt(1-y*y);
    ray.set(Math.sin(spin)*wide,y,Math.cos(spin)*wide);
    stitch.position.copy(ray).multiplyScalar(.264+.026*Math.sin(i*31.7));
    stitch.quaternion.setFromUnitVectors(up,ray);
    stitch.rotateY(spin);
    stitch.scale.set(.034,.037,.048);
    stitch.updateMatrix();
    yarn.setMatrixAt(i,stitch.matrix);
    yarn.setColorAt(i,thread.setHex([0xff3345,0xc61124,0x910817,0xff6170][i%4]));
  }
  pomGroup.add(yarn);

  // --- Rich Golden-Amber Chunky Knit Scarf + Articulated Fluttering Fringed Tails ---
  const yellowKnitMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.yellowKnitMap,
    bumpMap: tex.scarfBump,
    bumpScale: 0.085,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffd452),
  });
  const fringeMat = new THREE.MeshStandardMaterial({
    color: 0xd98604,
    roughness: 0.9,
  });

  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, -0.34, 0);
  rig.add(scarfGroup);

  const collarGeo = new THREE.TorusGeometry(0.92, 0.145, 14, 36);
  collarGeo.rotateX(Math.PI / 2);
  const collar1 = new THREE.Mesh(collarGeo, yellowKnitMat);
  collar1.rotation.z = 0.07;
  collar1.scale.set(1.02, 1.15, 1.02);
  collar1.castShadow = !isSoftwareGl;
  scarfGroup.add(collar1);

  const collar2 = new THREE.Mesh(collarGeo, yellowKnitMat);
  collar2.position.y = -0.14;
  collar2.rotation.z = -0.06;
  collar2.scale.set(0.95, 1.05, 0.95);
  scarfGroup.add(collar2);

  // Side knot positioned on the right flank (+X) so when turned on Title screen it streams out to the LEFT!
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), yellowKnitMat);
  knot.position.set(0.76, -0.04, 0.42);
  knot.scale.set(1.1, 0.9, 1.0);
  scarfGroup.add(knot);

  function buildScarfTail(lengthScale, yOffset, yawOffset) {
    const segs = [];
    const segGeo = new RoundedBoxGeometry(0.34, 0.095, 0.35, 3, 0.035);
    const fringeGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.26, 6);
    fringeGeo.rotateX(Math.PI / 2);

    let parent = scarfGroup;
    for (let s = 0; s < 4; s++) {
      const pivot = new THREE.Group();
      if (s === 0) {
        pivot.position.set(0.8, yOffset, 0.34);
        pivot.rotation.y = yawOffset;
      } else {
        pivot.position.set(0, 0, 0.29 * lengthScale);
      }
      const mesh = new THREE.Mesh(segGeo, yellowKnitMat);
      mesh.position.z = 0.15 * lengthScale;
      mesh.scale.set(1 + s * 0.08, 1, lengthScale);
      mesh.castShadow = !isSoftwareGl;
      pivot.add(mesh);

      if (s === 3) {
        for (let f = -2; f <= 2; f++) {
          const tassel = new THREE.Mesh(fringeGeo, fringeMat);
          tassel.position.set(f * 0.074, 0, 0.38 * lengthScale);
          tassel.rotation.y = f * 0.09;
          pivot.add(tassel);
        }
      }
      parent.add(pivot);
      segs.push(pivot);
      parent = pivot;
    }
    return segs;
  }

  const tailUpper = buildScarfTail(1.08, 0.04, 0.42);
  const tailLower = buildScarfTail(0.95, -0.13, 0.62);

  // --- Expressive Glossy Black Eyes & Bold Fierce Brows (clearly visible on white snow face!) ---
  const faceGroup = new THREE.Group();
  rig.add(faceGroup);

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0e16,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({
    color: 0x0e1420,
    roughness: 0.5,
  });

  const eyeGeo = new THREE.SphereGeometry(0.195, 18, 14);
  const glintBigGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const glintSmGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const browGeo = new RoundedBoxGeometry(0.36, 0.082, 0.085, 3, 0.03);

  const brows = [], eyes = [];
  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.34, 0.03, -0.94);
    eyeSocket.rotation.y = side * -0.26;

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.scale.set(0.86, 1.18, 0.54);
    eyeSocket.add(eye);

    const g1 = new THREE.Mesh(glintBigGeo, glintMat);
    g1.position.set(side * -0.045, 0.08, -0.085);
    eyeSocket.add(g1);

    const g2 = new THREE.Mesh(glintSmGeo, glintMat);
    g2.position.set(side * 0.05, -0.06, -0.085);
    eyeSocket.add(g2);

    // Determined angled eyebrow sitting right above eye, well clear of beanie cuff
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * -0.01, 0.22, -0.065);
    brow.rotation.z = side * 0.36;
    eyeSocket.add(brow);
    brows.push({ mesh: brow, side });

    faceGroup.add(eyeSocket);
    eyes.push(eyeSocket);
  });

  // Diegetic 3D Ice Shield Energy Bubble & Magnet Aura Ring on hero snowball
  const shieldBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.38, 1),
    new THREE.MeshBasicMaterial({
      color: 0x38f0ff,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldBubble.visible = false;
  center.add(shieldBubble);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.08, 10, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.visible = false;
  center.add(magnetRing);

  return {
    root,
    bodyScale,
    center,
    rollCore,
    rig,
    beanie,
    pomGroup,
    scarfGroup,
    tailUpper,
    tailLower,
    brows,
    contactShadow,
    shieldBubble,
    magnetRing,
    setRadius(r) {
      bodyScale.scale.setScalar(r);
      contactShadow.scale.setScalar(r * 1.16);
    },
    animate(dt, time, speed, steerVel, isDashing, airborne, showcaseMode) {
      const rollRate = showcaseMode ? 2.6 : speed * 0.58;
      rollCore.rotation.x -= rollRate * dt;
      rollCore.rotation.z -= steerVel * 0.14 * dt;

      const wind = showcaseMode ? 1.18 : Math.min(1.6, 0.5 + speed / 26 + (isDashing ? 0.5 : 0));
      const freq = showcaseMode ? 8.8 : 7.0 + speed * 0.24;
      for (let i = 0; i < tailUpper.length; i++) {
        const phase = time * freq - i * 0.9;
        const amp = (0.14 + i * 0.09) * wind;
        tailUpper[i].rotation.x = Math.sin(phase) * amp + 0.14;
        tailUpper[i].rotation.y =
          (i === 0 ? (showcaseMode ? 0.92 : 0.32 - steerVel * 0.03) : 0) +
          Math.cos(phase * 0.85) * amp * 0.9;

        const phase2 = time * (freq * 1.07) - i * 0.95 + 1.4;
        tailLower[i].rotation.x = Math.sin(phase2) * amp * 0.95 - 0.05;
        tailLower[i].rotation.y =
          (i === 0 ? (showcaseMode ? 1.08 : 0.5 - steerVel * 0.03) : 0) +
          Math.cos(phase2 * 0.8) * amp * 0.85;
      }

      pomGroup.rotation.z = Math.sin(time * (freq * 0.7)) * 0.12 - steerVel * 0.015;
      pomGroup.rotation.x = Math.cos(time * (freq * 0.5)) * 0.08 + (airborne ? -0.25 : 0);

      // A short squint on the rush and a wider-eyed airborne silhouette.
      const blinkPhase = (time + 1.1) % 4.65;
      const blink = showcaseMode && blinkPhase < .17 ? Math.sin(blinkPhase / .17 * Math.PI) : 0;
      const aperture = (airborne ? 1.13 : isDashing ? .83 : 1) - .73*blink;
      for(const eyeSocket of eyes) eyeSocket.scale.y =
        THREE.MathUtils.lerp(eyeSocket.scale.y, aperture, Math.min(1, dt * 19));
      const browTilt = isDashing ? 0.5 : airborne ? 0.16 : 0.38;
      brows.forEach(({ mesh, side }) => {
        mesh.rotation.z = THREE.MathUtils.lerp(mesh.rotation.z, side * browTilt, Math.min(1, dt * 10));
      });
    },
  };
}

/**
 * Iconic Luminous Electric-Cyan (or Crimson Hazard) Rounded Arch Gate matching covers/snezhok-v2.jpg!
 */
export function createGateMesh(gate, tex, isSoftwareGl) {
  const group = new THREE.Group();
  const isPositive = gate.op === 'mul' || gate.op === 'add';
  const halfW = gate.width * 0.5;
  const height = gate.style === 'hero-arch' ? 7.6 : 6.6;
  const cornerR = 1.9;

  const pts = [];
  pts.push(new THREE.Vector3(-halfW, -0.6, 0));
  pts.push(new THREE.Vector3(-halfW, height - cornerR, 0));
  for (let i = 1; i <= 7; i++) {
    const a = Math.PI - (i / 8) * (Math.PI / 2);
    pts.push(
      new THREE.Vector3(
        -halfW + cornerR + Math.cos(a) * cornerR,
        height - cornerR + Math.sin(a) * cornerR,
        0
      )
    );
  }
  pts.push(new THREE.Vector3(0, height, 0));
  for (let i = 1; i <= 7; i++) {
    const a = Math.PI / 2 - (i / 8) * (Math.PI / 2);
    pts.push(
      new THREE.Vector3(
        halfW - cornerR + Math.cos(a) * cornerR,
        height - cornerR + Math.sin(a) * cornerR,
        0
      )
    );
  }
  pts.push(new THREE.Vector3(halfW, height - cornerR, 0));
  pts.push(new THREE.Vector3(halfW, -0.6, 0));

  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.15);

  // Rich saturated electric cyan-blue crystal arch tube
  const tubeR = gate.style === 'hero-arch' ? 0.58 : 0.46;
  const outerGeo = new THREE.TubeGeometry(curve, 44, tubeR, 14, false);
  const outerMat = new THREE.MeshPhysicalMaterial({
    color: isPositive ? 0x00b8ff : 0xff264a,
    emissive: isPositive ? 0x0084ff : 0xc80e2f,
    emissiveIntensity: isPositive ? 1.15 : 0.95,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.88,
  });
  const outerArch = new THREE.Mesh(outerGeo, outerMat);
  outerArch.castShadow = !isSoftwareGl;
  group.add(outerArch);

  // Soft additive outer glow aura tube (makes arches radiate electric cyan even without bloom pass!)
  const auraGeo = new THREE.TubeGeometry(curve, 36, tubeR * 1.48, 10, false);
  const auraMat = new THREE.MeshBasicMaterial({
    color: isPositive ? 0x00ccff : 0xff3055,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(auraGeo, auraMat));

  // Inner bright cyan-white specular core
  const coreGeo = new THREE.TubeGeometry(curve, 36, tubeR * 0.42, 8, false);
  const coreMat = new THREE.MeshBasicMaterial({
    color: isPositive ? 0x8ef4ff : 0xffb3c2,
    transparent: true,
    opacity: 0.9,
  });
  const coreArch = new THREE.Mesh(coreGeo, coreMat);
  group.add(coreArch);

  // Translucent energy shimmer curtain inside arch
  const curtainGeo = new THREE.PlaneGeometry(gate.width - 0.7, height - 0.55);
  const curtainMat = new THREE.MeshBasicMaterial({
    color: isPositive ? 0x00c4ff : 0xff294d,
    transparent: true,
    opacity: isPositive ? 0.16 : 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const curtain = new THREE.Mesh(curtainGeo, curtainMat);
  curtain.position.y = (height - 0.55) * 0.5;
  group.add(curtain);

  // Crisp floating multiplier badge
  const signTex = tex.getGateSignTexture(gate.label, isPositive);
  const signGeo = new THREE.PlaneGeometry(
    gate.style === 'hero-arch' ? 4.8 : 4.0,
    gate.style === 'hero-arch' ? 2.4 : 2.0
  );
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(0, height * 0.62, 0.28);
  sign.renderOrder = 4;
  group.add(sign);

  // Sculpted snow-drift pedestals grounding legs smoothly into slope
  const moundGeo = new THREE.SphereGeometry(1.22, 14, 10);
  const moundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.snowMap,
    roughness: 0.72,
  });
  [-halfW, halfW].forEach((mx) => {
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.position.set(mx, 0.0, 0);
    mound.scale.set(1.15, 0.44, 1.2);
    mound.receiveShadow = true;
    group.add(mound);
  });

  // Electric cyan glow reflection cast onto snow beneath the arch
  const poolGeo = new THREE.PlaneGeometry(gate.width + 4.0, 5.4);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: tex.gateGlowMap,
    color: isPositive ? 0x1ce0ff : 0xff3b5c,
    transparent: true,
    opacity: isPositive ? 0.62 : 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.position.y = 0.05;
  pool.renderOrder = 1;
  group.add(pool);

  return { group, curtain, sign, outerMat, coreArch, pool };
}

/**
 * Builds sculpted scalloped-bough Alpine Spruce Trees draped in thick sunlit snow pillows!
 */
export function buildPineInstancedForest(stageIndex, stageLength, tex, isSoftwareGl, foliageRgb = [0.08, 0.28, 0.21]) {
  const forestGroup = new THREE.Group();

  function createScallopedBough(radius, height, lobes = 7, droop = 0.36) {
    const segR = lobes * 3;
    const geo = new THREE.ConeGeometry(radius, height, segR, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const ang = Math.atan2(vz, vx);
        const lobeWave = 0.84 + 0.24 * Math.cos(ang * lobes);
        const rimFactor = clamp01((height * 0.5 - vy) / height);
        const scaleR = 1 + (lobeWave - 1) * rimFactor;
        const dropY = -Math.max(0, Math.cos(ang * lobes)) * droop * rimFactor;
        pos.setXYZ(i, vx * scaleR, vy + dropY, vz * scaleR);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function mergePartGeometries(geoms) {
    let totalVerts = 0;
    const normalized = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
    normalized.forEach((g) => {
      totalVerts += g.attributes.position.count;
    });
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    let offset = 0;
    normalized.forEach((g) => {
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      positions.set(p, offset);
      normals.set(n, offset);
      uvs.set(g.attributes.uv.array, offset / 3 * 2);
      offset += p.length;
      g.dispose();
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return merged;
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.52, 3.2, 8);
  trunkGeo.translate(0, 1.5, 0);

  const greenParts = [];
  const snowParts = [];
  const tiers = [
    { y: 2.6, r: 3.1, h: 3.2, snowR: 3.04, snowH: 1.75, lobes: 7 },
    { y: 4.75, r: 2.5, h: 2.9, snowR: 2.46, snowH: 1.65, lobes: 6 },
    { y: 6.7, r: 1.88, h: 2.5, snowR: 1.86, snowH: 1.5, lobes: 6 },
    { y: 8.4, r: 1.22, h: 2.1, snowR: 1.2, snowH: 1.45, lobes: 5 },
  ];
  tiers.forEach((t, idx) => {
    const foliage = createScallopedBough(t.r, t.h, t.lobes, 0.34);
    foliage.rotateY(idx * 0.55);
    foliage.translate(0, t.y + t.h * 0.34, 0);
    greenParts.push(foliage);

    const cap = createScallopedBough(t.snowR, t.snowH, t.lobes, 0.28);
    cap.rotateY(idx * 0.55);
    cap.translate(0, t.y + t.h * 0.64, 0);
    snowParts.push(cap);
  });

  const foliageGeo = mergePartGeometries(greenParts);
  const snowCapGeo = mergePartGeometries(snowParts);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x3d281c,
    roughness: 0.94,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Tinted per instance via setColorAt!
    emissive: 0x224b37, emissiveIntensity: 0.48,
    roughness: 0.85,
  });
  const snowCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fcff,
    map: tex.snowMap,
    emissive: 0x95bbe0, emissiveIntensity: 0.23,
    roughness: 0.68,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xc2e2ff),
  });

  const placements = [];
  let seed = 41 + stageIndex * 97;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const zStep = stageLength > 1200 ? 8.2 : 6.8;
  for (let z = 24; z >= -(stageLength + 70); z -= zStep) {
    const cx = trackCenterX(z, stageIndex);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        // Leave a tiny framing window on the very first right-hand slot so the golden sun shines through!
        if (side === 1 && row === 0 && z > -2 && z < 16) continue;
        const offset = TRACK_HALF_WIDTH + 3.6 + row * 7.8 + rand() * 5.0;
        const x = cx + side * offset;
        const y = groundHeightAt(x, z, stageIndex) - 0.85;
        const scale = (row === 0 ? 1.05 : 1.42) + rand() * 0.56;
        placements.push({
          x,
          y,
          z: z + (rand() - 0.5) * 3.6,
          scale,
          rotY: rand() * Math.PI * 2,
          leanX: (rand() - 0.5) * 0.06,
          leanZ: (rand() - 0.5) * 0.06,
          tint: 0.82 + rand() * 0.34,
        });
      }
    }
  }

  const bossCx = trackCenterX(-stageLength, stageIndex);
  for (let a = 0; a < 18; a++) {
    const ang = -Math.PI * 0.1 + (a / 17) * Math.PI * 1.2;
    const rad = 26 + rand() * 14;
    const x = bossCx + Math.cos(ang) * rad;
    const z = -stageLength - Math.sin(ang) * rad - 8;
    const y = groundHeightAt(x, z, stageIndex) - 1.0;
    placements.push({
      x,
      y,
      z,
      scale: 1.45 + rand() * 0.65,
      rotY: rand() * Math.PI * 2,
      leanX: 0,
      leanZ: 0,
      tint: 0.88 + rand() * 0.24,
    });
  }

  const count = placements.length;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, count);
  const snowInst = new THREE.InstancedMesh(snowCapGeo, snowCapMat, count);

  trunkInst.castShadow = !isSoftwareGl;
  foliageInst.castShadow = !isSoftwareGl;
  foliageInst.receiveShadow = true;
  snowInst.castShadow = !isSoftwareGl;
  snowInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.leanX, p.rotY, p.leanZ);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    foliageInst.setMatrixAt(idx, dummy.matrix);
    snowInst.setMatrixAt(idx, dummy.matrix);

    // Biome-tinted deep alpine spruce so sunlit white snow caps pop vividly!
    color.setRGB(foliageRgb[0] * p.tint, foliageRgb[1] * p.tint, foliageRgb[2] * p.tint);
    foliageInst.setColorAt(idx, color);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;
  snowInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  foliageInst.computeBoundingSphere();
  snowInst.computeBoundingSphere();

  forestGroup.add(trunkInst, foliageInst, snowInst);
  return forestGroup;
}

/**
 * Scenic snow-buried granite boulders + towering distant snow-capped alpine peaks.
 */
export function buildAlpineScenery(stageIndex, stageLength, tex, isSoftwareGl) {
  const group = new THREE.Group();

  const rockGeo = new THREE.DodecahedronGeometry(1.5, 2);
  const rockPos = rockGeo.attributes.position;
  for (let i = 0; i < rockPos.count; i++) {
    const vx = rockPos.getX(i);
    const vy = rockPos.getY(i);
    const vz = rockPos.getZ(i);
    const s = 0.88 + Math.sin(vx * 2.5 + vz * 2.1) * 0.16;
    rockPos.setXYZ(i, vx * s, vy * 0.72 * s, vz * s);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.rockMap,
    bumpMap: tex.rockBump,
    bumpScale: 0.06,
    roughness: 0.9,
  });

  const snowCapGeo = new THREE.SphereGeometry(1.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
  snowCapGeo.translate(0, 0.22, 0);
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    map: tex.snowMap,
    roughness: 0.62,
  });

  const rockCount = 72;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const capInst = new THREE.InstancedMesh(snowCapGeo, snowCapMat, rockCount);
  rockInst.castShadow = !isSoftwareGl;
  rockInst.receiveShadow = true;
  capInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const pair = Math.floor(i / 2), small = i % 2 === 1;
    const z = 4 - (pair / (rockCount / 2)) * (stageLength + 16) - (small ? 1.7 : 0);
    const side = pair % 2 === 0 ? 1 : -1;
    const cx = trackCenterX(z, stageIndex);
    const x = cx + side * (TRACK_HALF_WIDTH + 2.65 + ((pair * 37) % 10) * 0.31 + (small ? 1.6 : 0));
    const mainScale = .88 + ((pair * 19) % 10) * .115;
    const sc = small ? mainScale*.61 : mainScale;
    // Sink boulder cleanly INTO the snow bank so it is firmly grounded, never floating!
    const y = groundHeightAt(x, z, stageIndex) - sc * 0.38;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, i * 1.1, side * -0.18);
    dummy.scale.set(sc * 1.25, sc * 0.92, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    capInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  capInst.computeBoundingSphere();
  group.add(rockInst, capInst);

  // Towering distant snow-capped alpine mountain range
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0xe6f4ff,
    roughness: 0.74,
    flatShading: true,
  });
  const peakRockMat = new THREE.MeshStandardMaterial({
    color: 0x4d6c99,
    roughness: 0.9,
    flatShading: true,
  });

  const peakCount = 16;
  for (let i = 0; i < peakCount; i++) {
    const side = i < 10 ? (i % 2 === 0 ? -1 : 1) : 0;
    const pz = side === 0 ? -stageLength - 115 - (i - 10) * 14 : -i * (stageLength / 9.5) - 35;
    const px = side === 0 ? (i - 12.5) * 48 : side * (82 + (i % 3) * 26);
    const h = 72 + ((i * 29) % 45);
    const r = 46 + ((i * 17) % 24);
    const baseY = groundHeightAt(0, Math.max(-stageLength, pz), stageIndex) - 18;

    const mountain = new THREE.Group();
    mountain.position.set(px, baseY, pz);

    const lower = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), peakRockMat);
    lower.position.y = h * 0.45;
    lower.rotation.y = i * 0.7;
    mountain.add(lower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.64, h * 0.64, 6), peakMat);
    cap.position.y = h * 0.68;
    cap.rotation.y = i * 0.7;
    mountain.add(cap);

    group.add(mountain);
  }

  return group;
}

export function createIceFortress(obs, tex, isSoftwareGl) {
  const group = new THREE.Group();
  const blocks = [];

  const iceBlockMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.iceMap,
    bumpMap: tex.iceBump,
    bumpScale: 0.06,
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    emissive: 0x065ec4,
    emissiveIntensity: 0.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xeaf8ff,
    map: tex.snowMap,
    roughness: 0.52,
  });

  const blockGeo = new RoundedBoxGeometry(2.15, 1.48, 1.55, 3, 0.14);
  const cols = obs.isRoyalGuard ? 6 : 5;
  const rows = 2;
  const span = (cols - 1) * 2.2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = -span * 0.5 + c * 2.2 + (r % 2 === 1 ? 0.35 : -0.2);
      const by = 0.74 + r * 1.46;
      const b = new THREE.Mesh(blockGeo, iceBlockMat);
      b.position.set(bx, by, 0);
      b.castShadow = !isSoftwareGl;
      b.receiveShadow = true;
      group.add(b);
      blocks.push(b);
    }
  }

  const towerGeo = new RoundedBoxGeometry(2.0, 4.4, 2.0, 3, 0.16);
  const spireGeo = new THREE.ConeGeometry(1.35, 1.9, 4);
  spireGeo.rotateY(Math.PI / 4);
  [-span * 0.5 - 1.35, span * 0.5 + 1.35].forEach((tx) => {
    const tower = new THREE.Mesh(towerGeo, iceBlockMat);
    tower.position.set(tx, 2.2, 0);
    tower.castShadow = !isSoftwareGl;
    group.add(tower);
    blocks.push(tower);

    const spire = new THREE.Mesh(spireGeo, trimMat);
    spire.position.set(tx, 5.2, 0);
    group.add(spire);
    blocks.push(spire);
  });

  const badgeTex = tex.getFortressBadgeTexture(obs.strength);
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  badge.position.set(0, 4.75, 0.85);
  badge.renderOrder = 5;
  group.add(badge);

  return { group, blocks, badge };
}

/**
 * Colossal Snowman King Boss ("Король Снеговик") matching covers/snezhok-v2.jpg!
 */
export function createSnowmanKing(tex, isSoftwareGl) {
  const root = new THREE.Group();

  const daisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.iceMap,
    roughness: 0.2,
    clearcoat: 0.9,
    emissive: 0x0b4b9c,
    emissiveIntensity: 0.28,
  });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.6, 1.8, 12), daisMat);
  dais.position.y = 0.9;
  dais.receiveShadow = true;
  root.add(dais);

  const kingBody = new THREE.Group();
  kingBody.position.y = 1.6;
  root.add(kingBody);

  const snowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.snowMap,
    bumpMap: tex.snowBump,
    bumpScale: 0.08,
    roughness: 0.66,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xc4e2ff),
  });

  const lowerTier = new THREE.Mesh(createOrganicSnowSphere(4.7, 28, 22, 0.03), snowMat);
  lowerTier.position.y = 3.8;
  lowerTier.scale.set(1.08, 0.92, 1.05);
  lowerTier.castShadow = !isSoftwareGl;
  lowerTier.receiveShadow = true;
  kingBody.add(lowerTier);

  const midTier = new THREE.Mesh(createOrganicSnowSphere(3.55, 26, 20, 0.03), snowMat);
  midTier.position.y = 9.4;
  midTier.castShadow = !isSoftwareGl;
  midTier.receiveShadow = true;
  kingBody.add(midTier);

  const head = new THREE.Group();
  head.position.set(0, 14.2, 0.15);
  kingBody.add(head);

  const headMesh = new THREE.Mesh(createOrganicSnowSphere(2.55, 24, 18, 0.025), snowMat);
  headMesh.castShadow = !isSoftwareGl;
  head.add(headMesh);

  const coalMat = new THREE.MeshStandardMaterial({ color: 0x121720, roughness: 0.38, metalness: 0.18 });
  const coalGeo = new THREE.DodecahedronGeometry(0.46, 1);
  [10.7, 9.2, 7.6].forEach((by, i) => {
    const btn = new THREE.Mesh(coalGeo, coalMat);
    btn.position.set(0, by, 3.35 + (i === 2 ? 0.35 : 0));
    kingBody.add(btn);
  });

  // Prominent sculpted orange carrot nose
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf55805, roughness: 0.58 });
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.52, 3.6, 12), carrotMat);
  carrot.rotation.x = Math.PI * 0.58;
  carrot.position.set(0, -0.18, 3.45);
  carrot.castShadow = !isSoftwareGl;
  head.add(carrot);

  const eyeGeo = new THREE.SphereGeometry(0.4, 14, 12);
  const glintGeo = new THREE.SphereGeometry(0.12, 8, 8);
  const browGeo = new RoundedBoxGeometry(1.25, 0.32, 0.26, 2, 0.08);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xa6f6ff });

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, coalMat);
    eye.position.set(side * 0.95, 0.52, 2.26);
    head.add(eye);

    const g = new THREE.Mesh(glintGeo, glintMat);
    g.position.set(side * 0.88, 0.62, 2.58);
    head.add(g);

    const brow = new THREE.Mesh(browGeo, coalMat);
    brow.position.set(side * 0.98, 1.05, 2.38);
    brow.rotation.z = side * -0.38;
    brow.rotation.y = side * 0.25;
    head.add(brow);
  });

  // Bold dark-silver jagged royal crown with glowing ice jewels
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 2.3, 0);
  head.add(crownGroup);

  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x8e9fb4,
    metalness: 0.88,
    roughness: 0.24,
  });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x38e4ff });

  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.82, 1.05, 16), crownMat);
  crownGroup.add(band);

  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const spireH = i === 0 ? 2.1 : 1.55;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.38, spireH, 4), crownMat);
    spire.position.set(Math.sin(ang) * 1.88, 0.5 + spireH * 0.5, Math.cos(ang) * 1.88);
    crownGroup.add(spire);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), gemMat);
    gem.position.set(Math.sin(ang) * 2.08, 0.06, Math.cos(ang) * 2.08);
    crownGroup.add(gem);
  }

  // Wide flaring royal crimson cape (clearly visible framing both sides of his torso like snezhok-v2.jpg!)
  const capeMat = new THREE.MeshPhysicalMaterial({
    color: 0x9c0f1d,
    roughness: 0.82,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xff4258),
    side: THREE.DoubleSide,
  });
  const capeGeo = new THREE.CylinderGeometry(3.7, 7.6, 11.4, 16, 1, true, Math.PI * 0.48, Math.PI * 1.04);
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 6.2, -0.35);
  cape.castShadow = !isSoftwareGl;
  kingBody.add(cape);

  // Plush white fur mantle puffs around collar
  const furGeo = new THREE.SphereGeometry(1.02, 12, 10);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const puff = new THREE.Mesh(furGeo, snowMat);
    puff.position.set(Math.sin(ang) * 2.7, 12.0, Math.cos(ang) * 2.45);
    puff.scale.set(1.18, 0.86, 1.02);
    kingBody.add(puff);
  }

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffb81c, metalness: 0.88, roughness: 0.2 });
  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.26, 16), goldMat);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, 11.45, 2.95);
  kingBody.add(clasp);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x452815, roughness: 0.92 });
  function buildBranchArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 3.2, 10.9, 0.25);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 4.8, 8), barkMat);
    upper.position.set(side * 1.8, 1.3, 0);
    upper.rotation.z = side * -0.92;
    arm.add(upper);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 4.0, 8), barkMat);
    fore.position.set(side * 4.0, 3.6, 0.35);
    fore.rotation.z = side * -0.25;
    arm.add(fore);

    for (let f = -1; f <= 1; f++) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.9, 6), barkMat);
      twig.position.set(side * (4.55 + f * 0.46), 5.8, 0.35 + f * 0.24);
      twig.rotation.z = side * (-0.18 + f * 0.44);
      arm.add(twig);
    }
    return arm;
  }

  const leftArm = buildBranchArm(-1);
  const rightArm = buildBranchArm(1);
  kingBody.add(leftArm, rightArm);

  return {
    root,
    kingBody,
    head,
    crownGroup,
    leftArm,
    rightArm,
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) {
        const s = Math.max(0.01, 1 - defeatT * 1.4);
        kingBody.position.y = 1.6 + Math.sin(defeatT * Math.PI) * 5.5 - defeatT * 4.5;
        kingBody.rotation.x = -defeatT * 1.8;
        kingBody.rotation.z = defeatT * 1.1;
        kingBody.scale.setScalar(s);
        return;
      }
      const roar = telegraphing ? Math.sin(time * 22) * 0.22 : Math.sin(time * 2.6) * 0.08;
      leftArm.rotation.z = roar + (telegraphing ? 0.35 : 0);
      rightArm.rotation.z = -roar - (telegraphing ? 0.35 : 0);
      head.rotation.y = Math.sin(time * 1.4) * 0.14;
      kingBody.position.y = 1.6 + Math.sin(time * 2.2) * 0.22;
    },
  };
}

export function createObstacleMesh(obs, tex, isSoftwareGl) {
  const group = new THREE.Group();
  if (obs.kind === 'roller') {
    // Dynamic rolling cross-slope snow-crusted hazard boulder with glowing warning core
    const rollMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(obs.radius, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: tex.rockMap,
        bumpMap: tex.rockBump,
        bumpScale: 0.08,
        roughness: 0.72,
        emissive: 0x8f1d2c,
        emissiveIntensity: 0.28,
      })
    );
    rollMesh.position.y = obs.radius;
    rollMesh.castShadow = !isSoftwareGl;
    group.add(rollMesh);
    group.userData.spinMesh = rollMesh;
    return group;
  }
  if (obs.kind === 'boulder') {
    const rockGeo = new THREE.DodecahedronGeometry(obs.radius, 2);
    const rock = new THREE.Mesh(
      rockGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex.rockMap,
        bumpMap: tex.rockBump,
        bumpScale: 0.06,
        roughness: 0.9,
      })
    );
    rock.position.y = obs.radius * 0.5;
    rock.scale.set(1.15, 0.78, 1.05);
    rock.castShadow = !isSoftwareGl;
    rock.receiveShadow = true;
    group.add(rock);

    const snowHat = new THREE.Mesh(
      new THREE.SphereGeometry(obs.radius * 0.94, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
      new THREE.MeshStandardMaterial({ color: 0xf6fbff, map: tex.snowMap, roughness: 0.62 })
    );
    snowHat.position.y = obs.radius * 0.62;
    snowHat.scale.set(1.12, 0.64, 1.02);
    group.add(snowHat);
  } else {
    const logMat = new THREE.MeshStandardMaterial({ color: 0x4d311d, roughness: 0.92 });
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 4.2, 10), logMat);
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.52;
    log.castShadow = !isSoftwareGl;
    group.add(log);

    const snowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.28, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf6fbff, roughness: 0.64 })
    );
    snowStrip.position.y = 1.02;
    group.add(snowStrip);
  }
  return group;
}

/**
 * Glowing Golden-Cyan Turbo Boost Strip flush on the snow slope!
 */
export function createBoostPadMesh(boost, tex) {
  const group = new THREE.Group();
  const padGeo = new THREE.PlaneGeometry(boost.width, boost.length);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshBasicMaterial({
    map: tex.boostPadMap,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.08;
  pad.renderOrder = 3;
  group.add(pad);

  const railMat = new THREE.MeshBasicMaterial({ color: 0xffe46b });
  const railGeo = new THREE.BoxGeometry(0.16, 0.16, boost.length);
  [-boost.width * 0.5, boost.width * 0.5].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(rx, 0.12, 0);
    group.add(rail);
  });
  return group;
}

/**
 * Spinning Golden Alpine Star collectible!
 */
export function createGoldenStarMesh() {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  const spikes = 5;
  const outerR = 0.92;
  const innerR = 0.44;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffcf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    metalness: 0.72,
    roughness: 0.22,
  });
  const mesh = new THREE.Mesh(starGeo, starMat);
  group.add(mesh);
  return group;
}

/**
 * Floating Power-Up Orb (Ice Shield = Cyan Crystal; Magnet = Magenta-Gold Halo)!
 */
export function createPowerupMesh(kind) {
  const group = new THREE.Group();
  const isShield = kind === 'shield';
  const coreColor = isShield ? 0x38f0ff : 0xff4fd8;
  const ringColor = isShield ? 0x9ef8ff : 0xffdf54;

  const core = new THREE.Mesh(
    isShield ? new THREE.IcosahedronGeometry(0.92, 0) : new THREE.OctahedronGeometry(0.98, 0),
    new THREE.MeshPhysicalMaterial({
      color: coreColor,
      emissive: coreColor,
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.11, 10, 24),
    new THREE.MeshBasicMaterial({ color: ringColor })
  );
  group.add(halo);
  group.userData.halo = halo;
  group.userData.core = core;
  return group;
}

export function createRampMesh(ramp, tex, isSoftwareGl) {
  const group = new THREE.Group();
  const w = ramp.width;
  const len = ramp.isFinale ? 10.5 : 7.8;
  const h = ramp.isFinale ? 2.8 : 2.1;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len, h);
  shape.quadraticCurveTo(len * 0.48, h * 0.35, 0, 0.14);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.14,
    bevelSegments: 2,
  });
  extrude.translate(-len * 0.5, 0, -w * 0.5);
  extrude.rotateY(Math.PI / 2);

  const rampMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.iceMap,
    roughness: 0.2,
    clearcoat: 0.85,
    emissive: 0x0088ff,
    emissiveIntensity: 0.4,
  });
  const mesh = new THREE.Mesh(extrude, rampMat);
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = true;
  group.add(mesh);

  const railMat = new THREE.MeshBasicMaterial({ color: 0x62eeff });
  const railGeo = new THREE.BoxGeometry(0.18, 0.22, len * 0.92);
  [-w * 0.48, w * 0.48].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(rx, h * 0.52, 0);
    rail.rotation.x = Math.atan2(h, len);
    group.add(rail);
  });

  return group;
}

export function createAvalancheWall(tex) {
  const group = new THREE.Group();
  const rollers = [];
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f9ff,
    map: tex.snowMap,
    bumpMap: tex.snowBump,
    bumpScale: 0.08,
    roughness: 0.72,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xc2e2ff),
  });
  const baseGeo = createOrganicSnowSphere(1.0, 14, 10, 0.08);

  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const x = (t - 0.5) * 28;
    const r = 2.6 + Math.sin(t * Math.PI) * 2.8 + (i % 3) * 0.7;
    const y = r * 0.78 + (i % 2) * 1.4;
    const z = (i % 3) * 1.6 - 1.2;
    const m = new THREE.Mesh(baseGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    group.add(m);
    rollers.push({ mesh: m, baseY: y, phase: i * 0.9, speed: 3.5 + (i % 4) * 0.9 });
  }

  return {
    group,
    animate(time, dt) {
      for (let i = 0; i < rollers.length; i++) {
        const r = rollers[i];
        r.mesh.rotation.x -= r.speed * dt;
        r.mesh.position.y = r.baseY + Math.sin(time * 5.5 + r.phase) * 0.45;
      }
    },
  };
}
