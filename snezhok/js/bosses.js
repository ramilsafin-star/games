import * as THREE from '../vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';

function createOrganicSphere(radius, segW = 24, segH = 18, amp = 0.03) {
  const geo = new THREE.SphereGeometry(radius, segW, segH);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 4.8 + y * 4.3) * Math.cos(z * 5.2 - y * 2.9) * 0.55 +
      Math.sin(x * 10.6 - z * 9.2 + y * 7.8) * 0.45;
    const s = 1 + n * amp;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeDais(tex, colorHex = 0x0b4b9c, topR = 8.8, botR = 10.6) {
  const daisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex.iceMap,
    roughness: 0.2,
    clearcoat: 0.9,
    emissive: colorHex,
    emissiveIntensity: 0.3,
  });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, 1.8, 12), daisMat);
  dais.position.y = 0.9;
  dais.receiveShadow = true;
  return dais;
}

function animateDefeat(body, defeatT) {
  const s = Math.max(0.01, 1 - defeatT * 1.4);
  body.position.y = 1.6 + Math.sin(defeatT * Math.PI) * 5.5 - defeatT * 4.5;
  body.rotation.x = -defeatT * 1.8;
  body.rotation.z = defeatT * 1.1;
  body.scale.setScalar(s);
}

/**
 * STAGE 1 SUPER BOSS: Король Снеговик (matches covers/snezhok-v2.jpg!)
 */
function createSnowmanKing(tex, isSoftwareGl) {
  const root = new THREE.Group();
  root.add(makeDais(tex, 0x0b4b9c));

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

  const lowerTier = new THREE.Mesh(createOrganicSphere(4.7, 26, 20, 0.03), snowMat);
  lowerTier.position.y = 3.8;
  lowerTier.scale.set(1.08, 0.92, 1.05);
  lowerTier.castShadow = !isSoftwareGl;
  lowerTier.receiveShadow = true;
  kingBody.add(lowerTier);

  const midTier = new THREE.Mesh(createOrganicSphere(3.55, 24, 18, 0.03), snowMat);
  midTier.position.y = 9.4;
  midTier.castShadow = !isSoftwareGl;
  midTier.receiveShadow = true;
  kingBody.add(midTier);

  const head = new THREE.Group();
  head.position.set(0, 14.2, 0.15);
  kingBody.add(head);

  const headMesh = new THREE.Mesh(createOrganicSphere(2.55, 22, 16, 0.025), snowMat);
  headMesh.castShadow = !isSoftwareGl;
  head.add(headMesh);

  const coalMat = new THREE.MeshStandardMaterial({ color: 0x121720, roughness: 0.38, metalness: 0.18 });
  const coalGeo = new THREE.DodecahedronGeometry(0.46, 1);
  [10.7, 9.2, 7.6].forEach((by, i) => {
    const btn = new THREE.Mesh(coalGeo, coalMat);
    btn.position.set(0, by, 3.35 + (i === 2 ? 0.35 : 0));
    kingBody.add(btn);
  });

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

  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 2.3, 0);
  head.add(crownGroup);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x8e9fb4, metalness: 0.88, roughness: 0.24 });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x38e4ff });
  crownGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.82, 1.05, 16), crownMat));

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

  const capeMat = new THREE.MeshPhysicalMaterial({
    color: 0x9c0f1d,
    roughness: 0.82,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xff4258),
    side: THREE.DoubleSide,
  });
  const cape = new THREE.Mesh(
    new THREE.CylinderGeometry(3.7, 7.6, 11.4, 16, 1, true, Math.PI * 0.48, Math.PI * 1.04),
    capeMat
  );
  cape.position.set(0, 6.2, -0.35);
  kingBody.add(cape);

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
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) return animateDefeat(kingBody, defeatT);
      const roar = telegraphing ? Math.sin(time * 22) * 0.22 : Math.sin(time * 2.6) * 0.08;
      leftArm.rotation.z = roar + (telegraphing ? 0.35 : 0);
      rightArm.rotation.z = -roar - (telegraphing ? 0.35 : 0);
      head.rotation.y = Math.sin(time * 1.4) * 0.14;
      kingBody.position.y = 1.6 + Math.sin(time * 2.2) * 0.22;
    },
  };
}

/**
 * STAGE 2 SUPER BOSS: Ледяной Голем (Crystal Glacier Colossus)
 */
function createIceGolem(tex, isSoftwareGl) {
  const root = new THREE.Group();
  root.add(makeDais(tex, 0x0088cc, 9.4, 11.2));

  const kingBody = new THREE.Group();
  kingBody.position.y = 1.6;
  root.add(kingBody);

  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0x70e4ff,
    map: tex.iceMap,
    bumpMap: tex.iceBump,
    bumpScale: 0.08,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    emissive: 0x045ea8,
    emissiveIntensity: 0.42,
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1a365d,
    map: tex.rockMap,
    roughness: 0.72,
    metalness: 0.25,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x72ffff });

  // Heavy crystalline legs
  [-2.6, 2.6].forEach((lx) => {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(2.6, 5.4, 2.8, 2, 0.24), darkSlateMat);
    leg.position.set(lx, 2.7, 0);
    leg.castShadow = !isSoftwareGl;
    kingBody.add(leg);
    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), iceMat);
    knee.position.set(lx, 3.3, 1.3);
    kingBody.add(knee);
  });

  // Broad angular crystal chest torso
  const torso = new THREE.Mesh(new RoundedBoxGeometry(8.6, 7.2, 5.2, 3, 0.45), iceMat);
  torso.position.set(0, 8.6, 0);
  torso.castShadow = !isSoftwareGl;
  kingBody.add(torso);

  // Glowing crystal energy heart in chest
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.3, 10, 6), darkSlateMat);
  coreRing.position.set(0, 9.1, 2.65);
  kingBody.add(coreRing);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), coreMat);
  coreGem.position.set(0, 9.1, 2.7);
  kingBody.add(coreGem);

  // Jagged back & shoulder ice crystal spires
  const spikeGeo = new THREE.ConeGeometry(1.15, 4.6, 5);
  [
    [-4.8, 12.8, -0.4, 0.42],
    [4.8, 12.8, -0.4, -0.42],
    [-2.5, 13.8, -1.5, 0.18],
    [2.5, 13.8, -1.5, -0.18],
    [0, 14.4, -1.8, 0],
  ].forEach(([sx, sy, sz, rz]) => {
    const sp = new THREE.Mesh(spikeGeo, iceMat);
    sp.position.set(sx, sy, sz);
    sp.rotation.z = rz;
    kingBody.add(sp);
  });

  // Armored head with glowing cyan visor
  const head = new THREE.Group();
  head.position.set(0, 13.8, 0.8);
  kingBody.add(head);

  const helm = new THREE.Mesh(new RoundedBoxGeometry(3.8, 3.2, 3.4, 2, 0.35), darkSlateMat);
  head.add(helm);

  const visor = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.78, 0.4, 2, 0.12), coreMat);
  visor.position.set(0, 0.25, 1.65);
  head.add(visor);

  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 4), iceMat);
  crest.position.set(0, 2.5, 0);
  head.add(crest);

  // Colossal crystal gauntlet arms
  function buildGolemArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 5.6, 11.4, 0.2);

    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), iceMat);
    pauldron.scale.set(1.1, 0.9, 1.0);
    arm.add(pauldron);

    const upper = new THREE.Mesh(new RoundedBoxGeometry(2.1, 4.4, 2.1, 2, 0.25), darkSlateMat);
    upper.position.set(side * 0.9, -2.6, 0.4);
    upper.rotation.z = side * 0.22;
    arm.add(upper);

    const fist = new THREE.Mesh(new RoundedBoxGeometry(3.1, 3.6, 3.2, 2, 0.32), iceMat);
    fist.position.set(side * 1.4, -5.8, 1.4);
    fist.castShadow = !isSoftwareGl;
    arm.add(fist);

    return arm;
  }

  const leftArm = buildGolemArm(-1);
  const rightArm = buildGolemArm(1);
  kingBody.add(leftArm, rightArm);

  // Floating orbiting ice shards
  const orbiters = [];
  const orbGeo = new THREE.OctahedronGeometry(0.85, 0);
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Mesh(orbGeo, coreMat);
    kingBody.add(sh);
    orbiters.push({ mesh: sh, phase: (i / 4) * Math.PI * 2 });
  }

  return {
    root,
    kingBody,
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) return animateDefeat(kingBody, defeatT);
      const lift = telegraphing ? -1.45 + Math.sin(time * 24) * 0.18 : Math.sin(time * 2.2) * 0.14;
      leftArm.rotation.x = lift;
      rightArm.rotation.x = lift;
      coreGem.rotation.y = time * 2.4;
      coreGem.scale.setScalar(telegraphing ? 1.25 : 1.0 + Math.sin(time * 4) * 0.08);
      head.rotation.y = Math.sin(time * 1.2) * 0.18;
      kingBody.position.y = 1.6 + Math.sin(time * 2.0) * 0.28;
      orbiters.forEach((o) => {
        const a = time * 2.2 + o.phase;
        o.mesh.position.set(Math.cos(a) * 7.2, 11.2 + Math.sin(a * 2) * 0.9, Math.sin(a) * 3.8);
        o.mesh.rotation.y = a * 2;
      });
    },
  };
}

/**
 * STAGE 3 SUPER BOSS: Снежный Йети (Horned Shaggy Alpine Titan)
 */
function createYetiTitan(tex, isSoftwareGl) {
  const root = new THREE.Group();
  root.add(makeDais(tex, 0x803868, 9.2, 11.0));

  const kingBody = new THREE.Group();
  kingBody.position.y = 1.6;
  root.add(kingBody);

  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    map: tex.snowMap,
    bumpMap: tex.snowBump,
    bumpScale: 0.12,
    roughness: 0.88,
    sheen: 0.65,
    sheenColor: new THREE.Color(0x9ec8ff),
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x3b4d70, roughness: 0.78 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x262934, roughness: 0.45, metalness: 0.22 });
  const goldEyeMat = new THREE.MeshBasicMaterial({ color: 0xffc824 });
  const tuskMat = new THREE.MeshStandardMaterial({ color: 0xfff4d8, roughness: 0.35 });

  // Hulking ape-like legs
  [-2.8, 2.8].forEach((lx) => {
    const leg = new THREE.Mesh(createOrganicSphere(2.1, 16, 12, 0.06), furMat);
    leg.position.set(lx, 2.6, 0.2);
    leg.scale.set(1.0, 1.35, 1.15);
    kingBody.add(leg);
  });

  // Massive hunched shaggy torso
  const belly = new THREE.Mesh(createOrganicSphere(4.8, 24, 18, 0.06), furMat);
  belly.position.set(0, 7.6, 0.2);
  belly.scale.set(1.22, 1.05, 0.95);
  belly.castShadow = !isSoftwareGl;
  kingBody.add(belly);

  const chest = new THREE.Mesh(createOrganicSphere(3.4, 20, 14, 0.04), skinMat);
  chest.position.set(0, 8.8, 2.2);
  chest.scale.set(1.1, 0.85, 0.6);
  kingBody.add(chest);

  // Fierce horned Yeti head
  const head = new THREE.Group();
  head.position.set(0, 13.0, 1.8);
  kingBody.add(head);

  const skull = new THREE.Mesh(createOrganicSphere(2.7, 20, 16, 0.06), furMat);
  skull.scale.set(1.08, 0.96, 1.0);
  head.add(skull);

  const face = new THREE.Mesh(new RoundedBoxGeometry(2.9, 2.2, 1.2, 3, 0.45), skinMat);
  face.position.set(0, -0.1, 2.15);
  head.add(face);

  // Glowing golden eyes & heavy brow
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), goldEyeMat);
    eye.position.set(side * 0.78, 0.35, 2.75);
    head.add(eye);

    const brow = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.42, 0.5, 2, 0.14), furMat);
    brow.position.set(side * 0.8, 0.82, 2.72);
    brow.rotation.z = side * -0.32;
    head.add(brow);

    // Curved bull horns
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.6, 10), hornMat);
    hornBase.position.set(side * 2.2, 1.8, 0.2);
    hornBase.rotation.z = side * -0.75;
    hornBase.rotation.x = 0.25;
    head.add(hornBase);

    // Upward tusks
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 8), tuskMat);
    tusk.position.set(side * 0.76, -0.78, 2.85);
    tusk.rotation.z = side * -0.18;
    head.add(tusk);
  });

  // Massive pounding fur arms
  function buildYetiArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 5.2, 10.6, 0.5);

    const shoulder = new THREE.Mesh(createOrganicSphere(2.35, 16, 12, 0.07), furMat);
    arm.add(shoulder);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 6.4, 10), furMat);
    fore.position.set(side * 1.1, -3.4, 0.7);
    fore.rotation.z = side * 0.2;
    arm.add(fore);

    const paw = new THREE.Mesh(createOrganicSphere(1.85, 14, 12, 0.05), skinMat);
    paw.position.set(side * 1.5, -6.5, 1.3);
    arm.add(paw);

    return arm;
  }

  const leftArm = buildYetiArm(-1);
  const rightArm = buildYetiArm(1);
  kingBody.add(leftArm, rightArm);

  return {
    root,
    kingBody,
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) return animateDefeat(kingBody, defeatT);
      if (telegraphing) {
        // Chest-pound roar telegraph!
        leftArm.rotation.x = -1.6 + Math.sin(time * 26) * 0.35;
        rightArm.rotation.x = -1.6 - Math.sin(time * 26) * 0.35;
        head.rotation.x = -0.25;
      } else {
        leftArm.rotation.x = Math.sin(time * 2.8) * 0.26 - 0.15;
        rightArm.rotation.x = -Math.sin(time * 2.8) * 0.26 - 0.15;
        head.rotation.x = Math.sin(time * 1.8) * 0.08;
      }
      head.rotation.y = Math.sin(time * 1.5) * 0.16;
      kingBody.position.y = 1.6 + Math.abs(Math.sin(time * 2.8)) * 0.36;
    },
  };
}

/**
 * STAGE 4 SUPER BOSS: Хрустальный Дракон (Winged Aurora Frost Wyrm)
 */
function createFrostDragon(tex, isSoftwareGl) {
  const root = new THREE.Group();
  root.add(makeDais(tex, 0x0a7c70, 9.6, 11.4));

  const kingBody = new THREE.Group();
  kingBody.position.y = 1.6;
  root.add(kingBody);

  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0x38e2d8,
    map: tex.iceMap,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 1.0,
    emissive: 0x045464,
    emissiveIntensity: 0.45,
  });
  const wingMembraneMat = new THREE.MeshPhysicalMaterial({
    color: 0x52ffcb,
    emissive: 0x0ca678,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0xe6fbff, roughness: 0.2, metalness: 0.3 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff566 });

  // Coiled armored serpentine body & chest
  const bodyCore = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 9.2, 12), scaleMat);
  bodyCore.position.set(0, 5.2, 0);
  bodyCore.castShadow = !isSoftwareGl;
  kingBody.add(bodyCore);

  const chestGlow = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 12), wingMembraneMat);
  chestGlow.position.set(0, 7.6, 2.2);
  chestGlow.scale.set(1.0, 1.35, 0.65);
  kingBody.add(chestGlow);

  // Arched dragon neck & fierce horned head
  const neck = new THREE.Group();
  neck.position.set(0, 10.0, 0.8);
  kingBody.add(neck);

  const neckSeg = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.4, 4.8, 10), scaleMat);
  neckSeg.position.set(0, 2.2, 0.7);
  neckSeg.rotation.x = 0.25;
  neck.add(neckSeg);

  const head = new THREE.Group();
  head.position.set(0, 4.8, 1.6);
  neck.add(head);

  const snout = new THREE.Mesh(new RoundedBoxGeometry(2.8, 2.1, 4.6, 2, 0.38), scaleMat);
  snout.position.set(0, 0, 1.4);
  head.add(snout);

  const jaw = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.85, 3.6, 2, 0.22), spineMat);
  jaw.position.set(0, -1.15, 1.5);
  head.add(jaw);

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), eyeMat);
    eye.position.set(side * 1.15, 0.45, 2.55);
    head.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.4, 8), spineMat);
    horn.position.set(side * 1.3, 1.6, -1.2);
    horn.rotation.x = -0.95;
    horn.rotation.z = side * -0.35;
    head.add(horn);
  });

  // Sweeping articulated crystalline dragon wings!
  function buildWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 2.8, 9.8, -0.8);

    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 11.2, 8), spineMat);
    spar.position.set(side * 4.8, 3.2, -0.5);
    spar.rotation.z = side * -1.04;
    pivot.add(spar);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(10.2, 5.2);
    wingShape.lineTo(8.4, -1.2);
    wingShape.lineTo(4.8, -2.6);
    wingShape.lineTo(1.2, -3.4);
    wingShape.closePath();

    const membrane = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), wingMembraneMat);
    if (side < 0) {
      membrane.scale.x = -1;
    }
    membrane.position.set(0, 0.4, -0.6);
    pivot.add(membrane);

    return pivot;
  }

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  kingBody.add(leftWing, rightWing);

  return {
    root,
    kingBody,
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) return animateDefeat(kingBody, defeatT);
      const flapSpeed = telegraphing ? 12.0 : 3.2;
      const flapAmp = telegraphing ? 0.42 : 0.28;
      const flap = Math.sin(time * flapSpeed) * flapAmp;
      leftWing.rotation.y = -0.25 + flap;
      leftWing.rotation.z = flap * 0.55;
      rightWing.rotation.y = 0.25 - flap;
      rightWing.rotation.z = -flap * 0.55;
      neck.rotation.x = telegraphing ? 0.28 : Math.sin(time * 2.2) * 0.09;
      head.rotation.y = Math.sin(time * 1.6) * 0.22;
      kingBody.position.y = 1.6 + Math.sin(time * flapSpeed) * 0.48;
    },
  };
}

/**
 * STAGE 5 SUPER BOSS: Император Мороза (Gilded Royal Sovereign with Frost Scepter & Halo Crown)
 */
function createFrostEmperor(tex, isSoftwareGl) {
  const root = new THREE.Group();
  root.add(makeDais(tex, 0x2638a8, 10.2, 12.0));

  const kingBody = new THREE.Group();
  kingBody.position.y = 1.6;
  root.add(kingBody);

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a307a,
    map: tex.iceMap,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    emissive: 0x0f1f66,
    emissiveIntensity: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc830,
    metalness: 0.92,
    roughness: 0.18,
  });
  const cloakMat = new THREE.MeshPhysicalMaterial({
    color: 0x520b42,
    roughness: 0.78,
    sheen: 0.55,
    sheenColor: new THREE.Color(0xc042ff),
    side: THREE.DoubleSide,
  });
  const plasmaMat = new THREE.MeshBasicMaterial({ color: 0x6ef6ff });

  // Tall armored sovereign robes & chestplate
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 5.4, 11.4, 14), armorMat);
  robe.position.y = 5.7;
  robe.castShadow = !isSoftwareGl;
  kingBody.add(robe);

  const breastplate = new THREE.Mesh(new RoundedBoxGeometry(6.8, 5.4, 4.2, 3, 0.4), armorMat);
  breastplate.position.set(0, 10.6, 0.3);
  kingBody.add(breastplate);

  // Gilded royal trim & glowing chest emblem
  const chestTrim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.28, 10, 8), goldMat);
  chestTrim.position.set(0, 10.8, 2.45);
  kingBody.add(chestTrim);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), plasmaMat);
  chestGem.position.set(0, 10.8, 2.55);
  kingBody.add(chestGem);

  // Sweeping imperial cape
  const cape = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 8.6, 13.0, 16, 1, true, Math.PI * 0.45, Math.PI * 1.1),
    cloakMat
  );
  cape.position.set(0, 6.8, -0.5);
  kingBody.add(cape);

  // Spiked golden shoulder pauldrons
  [-4.4, 4.4].forEach((sx) => {
    const p = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.4, 6), goldMat);
    p.position.set(sx, 12.8, 0.2);
    p.rotation.z = sx < 0 ? 0.55 : -0.55;
    kingBody.add(p);
  });

  // Crowned Sovereign Helm & Radiant Halo
  const head = new THREE.Group();
  head.position.set(0, 15.0, 0.4);
  kingBody.add(head);

  const helm = new THREE.Mesh(new RoundedBoxGeometry(3.2, 3.5, 3.2, 3, 0.42), armorMat);
  head.add(helm);

  [-0.78, 0.78].forEach((ex) => {
    const eye = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.38, 0.3, 2, 0.1), plasmaMat);
    eye.position.set(ex, 0.22, 1.62);
    eye.rotation.z = ex < 0 ? -0.22 : 0.22;
    head.add(eye);
  });

  const halo = new THREE.Group();
  halo.position.set(0, 1.9, -0.4);
  head.add(halo);
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.24, 10, 24), goldMat));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.85, 4), i % 2 === 0 ? goldMat : plasmaMat);
    sp.position.set(Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0);
    sp.rotation.z = a - Math.PI / 2;
    halo.add(sp);
  }

  // Right arm wielding giant Frost Scepter + Left armored arm
  const rightArm = new THREE.Group();
  rightArm.position.set(4.5, 11.8, 0.5);
  kingBody.add(rightArm);

  const rFore = new THREE.Mesh(new RoundedBoxGeometry(1.7, 4.8, 1.7, 2, 0.22), armorMat);
  rFore.position.set(1.0, -1.8, 0.8);
  rFore.rotation.z = 0.35;
  rightArm.add(rFore);

  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 12.5, 8), goldMat);
  staff.position.set(2.1, 1.2, 1.6);
  rightArm.add(staff);

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), plasmaMat);
  orb.position.set(2.1, 7.8, 1.6);
  rightArm.add(orb);

  const leftArm = new THREE.Group();
  leftArm.position.set(-4.5, 11.8, 0.5);
  kingBody.add(leftArm);
  const lFore = new THREE.Mesh(new RoundedBoxGeometry(1.7, 4.8, 1.7, 2, 0.22), armorMat);
  lFore.position.set(-1.0, -1.8, 0.8);
  lFore.rotation.z = -0.35;
  leftArm.add(lFore);

  return {
    root,
    kingBody,
    animate(time, telegraphing, defeated, defeatT) {
      if (defeated) return animateDefeat(kingBody, defeatT);
      halo.rotation.z = time * (telegraphing ? 2.8 : 0.7);
      orb.rotation.y = time * 3.0;
      orb.scale.setScalar(telegraphing ? 1.38 : 1.0 + Math.sin(time * 4.5) * 0.1);
      rightArm.rotation.x = telegraphing ? -0.75 + Math.sin(time * 22) * 0.16 : Math.sin(time * 2.0) * 0.1;
      leftArm.rotation.x = telegraphing ? -0.55 : -Math.sin(time * 2.0) * 0.1;
      head.rotation.y = Math.sin(time * 1.2) * 0.14;
      kingBody.position.y = 1.6 + Math.sin(time * 2.4) * 0.3;
    },
  };
}

/**
 * Factory creating the unique 3D Super Boss for each alpine track.
 */
export function createStageBoss(bossType, tex, isSoftwareGl) {
  switch (bossType) {
    case 'ice-golem':
      return createIceGolem(tex, isSoftwareGl);
    case 'yeti-titan':
      return createYetiTitan(tex, isSoftwareGl);
    case 'frost-dragon':
      return createFrostDragon(tex, isSoftwareGl);
    case 'frost-emperor':
      return createFrostEmperor(tex, isSoftwareGl);
    case 'snowman-king':
    default:
      return createSnowmanKing(tex, isSoftwareGl);
  }
}
