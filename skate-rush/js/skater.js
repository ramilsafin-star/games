import * as T from '../vendor/three/three.module.min.js?v=60cc8531';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=60cc8531';

function makeGripTexture(board) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Authentic dark skateboard sandpaper grip tape
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, 128, 384);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect((i * 47) % 128, (i * 89) % 384, 2, 2);
  }

  // Stylized grip-tape accent cutout near nose so board identity shines from chase cam
  ctx.fillStyle = board.primary;
  ctx.fillRect(0, 88, 128, 16);
  ctx.fillStyle = board.secondary;
  ctx.fillRect(0, 108, 128, 7);

  // 8 silver hardware bolts at front & rear truck mounts
  ctx.fillStyle = '#cbd5e1';
  for (const ty of [78, 104, 280, 306]) {
    for (const tx of [48, 80]) {
      ctx.beginPath();
      ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeBoardBottomTexture(board) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 384);
  g.addColorStop(0, board.primary);
  g.addColorStop(0.5, board.secondary);
  g.addColorStop(1, board.primary);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 384);

  // Street graphic stripes & lightning emblem
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(78, 86);
  ctx.lineTo(36, 196);
  ctx.lineTo(66, 196);
  ctx.lineTo(48, 304);
  ctx.lineTo(94, 178);
  ctx.lineTo(64, 178);
  ctx.closePath();
  ctx.fill();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeHoodieBackTexture(baseColor, accentColor, numText = '07') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle fabric fold shading
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.16)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Sporty streetwear graphic band & jersey number on back
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 186, 256, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numText, 128, 128);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Authentic curved popsicle / street-downhill skateboard geometry with real upward kicknose & kicktail!
function buildSkateboardGeometry() {
  const g = new T.Group();
  return g;
}

const wheelGeo = new T.CylinderGeometry(0.088, 0.088, 0.072, 16).rotateZ(Math.PI / 2);
const bearingGeo = new T.CylinderGeometry(0.036, 0.036, 0.078, 12).rotateZ(Math.PI / 2);
const thighGeo = new T.CapsuleGeometry(0.105, 0.28, 8, 14);
const shinGeo = new T.CapsuleGeometry(0.082, 0.29, 8, 14);
const upperArmGeo = new T.CapsuleGeometry(0.072, 0.23, 8, 12);
const forearmGeo = new T.CapsuleGeometry(0.058, 0.23, 8, 12);

// Sculpted athletic tapered torso (wider shoulders, slim athletic waist)
const torsoGeo = (() => {
  const pts = [
    new T.Vector2(0.01, 0.0),
    new T.Vector2(0.195, 0.02),
    new T.Vector2(0.185, 0.14),
    new T.Vector2(0.215, 0.34),
    new T.Vector2(0.255, 0.5),
    new T.Vector2(0.19, 0.59),
    new T.Vector2(0.09, 0.62),
    new T.Vector2(0.01, 0.63),
  ];
  const geo = new T.LatheGeometry(pts, 18);
  geo.scale(1.06, 1.0, 0.68);
  geo.computeVertexNormals();
  return geo;
})();

function buildSneaker(primaryColor, stripeColor = '#ffffff') {
  const g = new T.Group();
  const soleMat = new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
  const upperMat = new T.MeshStandardMaterial({ color: primaryColor, roughness: 0.55 });
  const stripeMat = new T.MeshStandardMaterial({ color: stripeColor, roughness: 0.5 });

  // Vulcanized flat skate sole
  const sole = new T.Mesh(new RoundedBoxGeometry(0.155, 0.048, 0.33, 2, 0.02), soleMat);
  sole.position.set(0, 0.024, -0.03);
  sole.castShadow = true;
  g.add(sole);

  // Sculpted low-top skate shoe body
  const upper = new T.Mesh(new RoundedBoxGeometry(0.142, 0.095, 0.27, 2, 0.042), upperMat);
  upper.position.set(0, 0.082, -0.01);
  upper.castShadow = true;
  g.add(upper);

  // Rounded toe box
  const toe = new T.Mesh(new T.SphereGeometry(0.072, 10, 8), soleMat);
  toe.scale.set(0.98, 0.6, 1.15);
  toe.position.set(0, 0.06, -0.145);
  g.add(toe);

  // Classic skate sneaker side stripes
  for (const sx of [-0.072, 0.072]) {
    const st = new T.Mesh(new T.BoxGeometry(0.012, 0.032, 0.16), stripeMat);
    st.position.set(sx, 0.082, -0.02);
    g.add(st);
  }
  return g;
}

export function createSkaterModel(boardSpec, outfitSpec) {
  const root = new T.Group();

  // --- 1. AUTHENTIC CLASSIC SKATEBOARD (Real kicknose, kicktail, maple ply & tucked trucks!) ---
  const boardGroup = new T.Group();
  root.add(boardGroup);

  const gripTex = makeGripTexture(boardSpec);
  const bottomTex = makeBoardBottomTexture(boardSpec);
  const gripMat = new T.MeshStandardMaterial({ map: gripTex, roughness: 0.92, metalness: 0.02 });
  const bottomMat = new T.MeshPhysicalMaterial({ map: bottomTex, roughness: 0.25, clearcoat: 0.85, envMapIntensity: 1.2 });
  const mapleMat = new T.MeshStandardMaterial({ color: '#e3ac6b', roughness: 0.6 });

  const deckMats = [mapleMat, mapleMat, gripMat, bottomMat, mapleMat, mapleMat];
  // Main flat concave platform (0.40m wide x 0.92m center)
  const centerDeck = new T.Mesh(new T.BoxGeometry(0.41, 0.036, 0.9), deckMats);
  centerDeck.position.y = 0.165;
  centerDeck.castShadow = true;
  centerDeck.receiveShadow = true;
  boardGroup.add(centerDeck);

  // Upward curved Kicknose (-Z) and Kicktail (+Z) with rounded ends!
  const kickGeo = new T.CylinderGeometry(0.205, 0.205, 0.036, 16, 1, false, 0, Math.PI);
  for (const dir of [-1, 1]) {
    const kickPivot = new T.Group();
    kickPivot.position.set(0, 0.165, dir * 0.445);
    kickPivot.rotation.x = dir * 0.29; // Authentic ~17° skate kicktail & nose!
    const rect = new T.Mesh(new T.BoxGeometry(0.41, 0.036, 0.12), deckMats);
    rect.position.z = dir * 0.06;
    rect.castShadow = true;
    const tip = new T.Mesh(kickGeo, [mapleMat, gripMat, bottomMat]);
    tip.position.z = dir * 0.115;
    tip.rotation.y = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
    tip.castShadow = true;
    kickPivot.add(rect, tip);
    boardGroup.add(kickPivot);
  }

  // Compact metallic skateboard trucks tucked cleanly UNDER the deck
  const truckMat = new T.MeshStandardMaterial({ color: '#dbe3ec', metalness: 0.88, roughness: 0.2, envMapIntensity: 1.3 });
  const isGlowWheel = boardSpec.id === 'cyber' || boardSpec.id === 'gold';
  const wheelMat = new T.MeshStandardMaterial({
    color: boardSpec.wheelColor,
    emissive: isGlowWheel ? boardSpec.wheelColor : '#000000',
    emissiveIntensity: isGlowWheel ? 1.15 : 0,
    roughness: 0.3,
  });
  const bearingMat = new T.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 });

  const wheels = [];
  for (const z of [-0.39, 0.39]) {
    const base = new T.Mesh(new T.BoxGeometry(0.12, 0.045, 0.14), truckMat);
    base.position.set(0, 0.135, z);
    boardGroup.add(base);
    const hanger = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.39, 8).rotateZ(Math.PI / 2), truckMat);
    hanger.position.set(0, 0.088, z);
    boardGroup.add(hanger);

    for (const sx of [-0.195, 0.195]) {
      const wg = new T.Group();
      wg.position.set(sx, 0.088, z);
      const tire = new T.Mesh(wheelGeo, wheelMat);
      tire.castShadow = true;
      const brg = new T.Mesh(bearingGeo, bearingMat);
      wg.add(tire, brg);
      boardGroup.add(wg);
      wheels.push(wg);
    }
  }

  // Sleek Nitro flames behind rear wheels (hidden until Nitro active)
  const flameMat = new T.MeshBasicMaterial({ color: boardSpec.trailColor || '#38f9d7', transparent: true, opacity: 0.85 });
  const flameCoreMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
  const nitroFlames = new T.Group();
  nitroFlames.position.set(0, 0.18, 0.78);
  for (const sx of [-0.12, 0.12]) {
    const f = new T.Mesh(new T.ConeGeometry(0.11, 1.15, 8).rotateX(Math.PI / 2), flameMat);
    f.position.set(sx, 0, 0.54);
    nitroFlames.add(f);
    const fc = new T.Mesh(new T.ConeGeometry(0.055, 0.72, 8).rotateX(Math.PI / 2), flameCoreMat);
    fc.position.set(sx, 0, 0.36);
    nitroFlames.add(fc);
  }
  nitroFlames.visible = false;
  boardGroup.add(nitroFlames);

  // --- 2. LIFELIKE SCULPTED 3D HUMAN SKATER ---
  const rider = new T.Group();
  rider.position.y = 0.185;
  root.add(rider);

  // Natural athletic sideways skateboarding stance (~48° angled!)
  const stanceGroup = new T.Group();
  stanceGroup.rotation.y = 0.84;
  rider.add(stanceGroup);

  const skinColor = outfitSpec.skin || '#f6be98';
  const hairColor = outfitSpec.hair || '#261b16';
  const jerseyNum = outfitSpec.number || '07';
  const hoodieTex = makeHoodieBackTexture(outfitSpec.hoodie, outfitSpec.accent || '#ffffff', jerseyNum);
  const hoodieMat = new T.MeshStandardMaterial({ map: hoodieTex, roughness: 0.66, envMapIntensity: 0.25 });
  const hoodieSolidMat = new T.MeshStandardMaterial({ color: outfitSpec.hoodie, roughness: 0.66, envMapIntensity: 0.25 });
  const pantsMat = new T.MeshStandardMaterial({ color: outfitSpec.pants, roughness: 0.8, envMapIntensity: 0.15 });
  const sockMat = new T.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
  const skinMat = new T.MeshStandardMaterial({ color: skinColor, roughness: 0.58, envMapIntensity: 0.2 });
  const hairMat = new T.MeshStandardMaterial({ color: hairColor, roughness: 0.72, envMapIntensity: 0.25 });
  const padMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 });
  const helmetMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.helmet,
    roughness: 0.18,
    metalness: 0.14,
    clearcoat: 0.92,
    envMapIntensity: 1.35,
  });
  const visorMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.visor || '#0f172a',
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });

  // Pelvis / Athletic Hips
  const pelvis = new T.Group();
  pelvis.position.set(0, 0.86, 0);
  stanceGroup.add(pelvis);

  const hipMesh = new T.Mesh(new T.CapsuleGeometry(0.155, 0.16, 8, 12), pantsMat);
  hipMesh.rotation.z = Math.PI / 2;
  hipMesh.scale.set(0.85, 1.0, 0.82);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Articulated Front (+X) & Back (-X) Human Legs with Shorts/Jeans & Cuffed Socks!
  const isShorts = !!outfitSpec.shorts;
  function makeLeg(sideX, shoeAngle) {
    const hip = new T.Group();
    hip.position.set(sideX, -0.04, 0);
    pelvis.add(hip);

    const thigh = new T.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new T.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new T.Mesh(shinGeo, isShorts ? skinMat : pantsMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    // Crisp crew sock cuff right above skate sneaker!
    const sock = new T.Mesh(new T.CylinderGeometry(0.068, 0.064, 0.14, 10), sockMat);
    sock.position.y = -0.35;
    knee.add(sock);

    const ankle = new T.Group();
    ankle.position.set(0, -0.42, 0);
    ankle.rotation.y = shoeAngle;
    knee.add(ankle);

    const sneaker = buildSneaker(outfitSpec.shoeColor || outfitSpec.hoodie, outfitSpec.accent || '#ffffff');
    ankle.add(sneaker);

    return { hip, knee, ankle };
  }

  const frontLeg = makeLeg(0.18, -0.52);
  const backLeg = makeLeg(-0.18, 0.04);

  // Sculpted Athletic Human Torso (NO boxy backpack — clean hoodie with draped hood & printed jersey back!)
  const torsoPivot = new T.Group();
  torsoPivot.position.set(0, 0.08, 0);
  pelvis.add(torsoPivot);

  const torsoMesh = new T.Mesh(torsoGeo, hoodieMat);
  torsoMesh.rotation.y = Math.PI; // Keeps wide shoulders along X and puts u=0.5 jersey print dead-center on back (+Z)!
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  // Soft draped fabric hood resting organically on upper back / collar
  const hoodCollar = new T.Mesh(new T.TorusGeometry(0.145, 0.062, 8, 16), hoodieSolidMat);
  hoodCollar.rotation.x = Math.PI / 2 + 0.36;
  hoodCollar.position.set(0, 0.56, 0.065);
  hoodCollar.castShadow = true;
  torsoPivot.add(hoodCollar);

  const hoodDrape = new T.Mesh(new T.SphereGeometry(0.155, 12, 10), hoodieSolidMat);
  hoodDrape.scale.set(1.05, 0.72, 0.62);
  hoodDrape.position.set(0, 0.51, 0.16);
  hoodDrape.castShadow = true;
  torsoPivot.add(hoodDrape);

  // Articulated 2-Segment Human Arms with natural skin forearms & fingers/hands!
  const isShortSleeve = !!outfitSpec.shortSleeves;
  function makeArm(sideX) {
    const shoulder = new T.Group();
    shoulder.position.set(sideX, 0.51, 0);
    torsoPivot.add(shoulder);

    const delt = new T.Mesh(new T.SphereGeometry(0.088, 10, 8), hoodieSolidMat);
    shoulder.add(delt);

    const upper = new T.Mesh(upperArmGeo, hoodieSolidMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new T.Group();
    elbow.position.set(0, -0.32, 0);
    shoulder.add(elbow);

    const fore = new T.Mesh(forearmGeo, isShortSleeve ? skinMat : hoodieSolidMat);
    fore.position.y = -0.15;
    fore.castShadow = true;
    elbow.add(fore);

    // Sculpted human hand (skin palm + wrist cuff or fingerless glove)
    const wrist = new T.Mesh(new T.SphereGeometry(0.048, 8, 8), skinMat);
    wrist.position.y = -0.29;
    elbow.add(wrist);

    const hand = new T.Mesh(new RoundedBoxGeometry(0.072, 0.11, 0.048, 2, 0.022), outfitSpec.gloves ? padMat : skinMat);
    hand.position.set(0, -0.35, 0);
    elbow.add(hand);

    return { shoulder, elbow };
  }

  const frontArm = makeArm(0.252);
  const backArm = makeArm(-0.252);

  // Sculpted Human Head + Natural Neck, Jawline, Ears & Layered Hair / Cap / Helmet
  const headPivot = new T.Group();
  headPivot.position.set(0, 0.62, -0.01);
  // Look naturally down the road over the leading shoulder!
  headPivot.rotation.y = -0.76;
  torsoPivot.add(headPivot);

  const neck = new T.Mesh(new T.CylinderGeometry(0.068, 0.082, 0.14, 10), skinMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  // Cranium + tapered jaw
  const cranium = new T.Mesh(new T.SphereGeometry(0.168, 18, 14), skinMat);
  cranium.scale.set(0.92, 1.06, 0.98);
  cranium.position.set(0, 0.21, 0);
  cranium.castShadow = true;
  headPivot.add(cranium);

  const jaw = new T.Mesh(new T.SphereGeometry(0.12, 12, 10), skinMat);
  jaw.scale.set(0.85, 0.9, 0.92);
  jaw.position.set(0, 0.13, -0.045);
  headPivot.add(jaw);

  // Subtle nose & ears (makes face unmistakably human from orbit/3/4 angles!)
  const nose = new T.Mesh(new T.ConeGeometry(0.028, 0.065, 6), skinMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.19, -0.175);
  headPivot.add(nose);

  for (const sx of [-0.155, 0.155]) {
    const ear = new T.Mesh(new T.SphereGeometry(0.036, 8, 8), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(sx, 0.195, 0.01);
    headPivot.add(ear);
  }

  // Stylized layered skater hair volume on back & sides (visible from chase cam!)
  const headgear = outfitSpec.headgear || 'cap';
  if (headgear !== 'aeroHelmet') {
    const hairBack = new T.Mesh(new T.SphereGeometry(0.175, 16, 12), hairMat);
    hairBack.scale.set(0.98, 0.96, 1.02);
    hairBack.position.set(0, 0.22, 0.035);
    headPivot.add(hairBack);

    // Swept tousled skater hair tufts at nape & sides
    for (const [hx, hy, hz, sc] of [
      [-0.08, 0.14, 0.135, 0.062],
      [0, 0.13, 0.155, 0.068],
      [0.08, 0.14, 0.135, 0.062],
      [-0.12, 0.24, 0.08, 0.07],
      [0.12, 0.24, 0.08, 0.07],
    ]) {
      const tuft = new T.Mesh(new T.SphereGeometry(sc, 8, 8), hairMat);
      tuft.scale.set(1, 0.85, 1.25);
      tuft.position.set(hx, hy, hz);
      headPivot.add(tuft);
    }
  }

  if (headgear === 'hair') {
    // Full windswept surfer/skater hair crown + sunglasses (no hat!)
    const topFlow = new T.Mesh(new T.SphereGeometry(0.16, 14, 10), hairMat);
    topFlow.scale.set(1.05, 0.65, 1.2);
    topFlow.position.set(0, 0.33, 0.01);
    topFlow.rotation.x = 0.2;
    headPivot.add(topFlow);

    const shades = new T.Mesh(new RoundedBoxGeometry(0.29, 0.075, 0.11, 2, 0.025), visorMat);
    shades.position.set(0, 0.21, -0.135);
    headPivot.add(shades);
  } else if (headgear === 'cap') {
    // Backwards snapback cap with real hair peeking out underneath!
    const capDome = new T.Mesh(new T.SphereGeometry(0.184, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), helmetMat);
    capDome.position.set(0, 0.245, 0.005);
    capDome.castShadow = true;
    headPivot.add(capDome);

    const brim = new T.Mesh(new RoundedBoxGeometry(0.22, 0.028, 0.22, 2, 0.012), hoodieSolidMat);
    brim.position.set(0, 0.25, 0.195);
    brim.rotation.x = 0.1;
    headPivot.add(brim);

    const shades = new T.Mesh(new RoundedBoxGeometry(0.29, 0.075, 0.11, 2, 0.025), visorMat);
    shades.position.set(0, 0.21, -0.135);
    headPivot.add(shades);
  } else if (headgear === 'beanie') {
    const beanie = new T.Mesh(new T.SphereGeometry(0.188, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
    beanie.scale.set(1.0, 1.15, 1.12);
    beanie.position.set(0, 0.25, 0.03);
    beanie.castShadow = true;
    headPivot.add(beanie);
    const cuff = new T.Mesh(new T.TorusGeometry(0.172, 0.036, 8, 16), hoodieSolidMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.255, 0.01);
    headPivot.add(cuff);
  } else if (headgear === 'openHelmet') {
    const dome = new T.Mesh(new T.SphereGeometry(0.196, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
    dome.position.set(0, 0.24, 0.01);
    dome.castShadow = true;
    headPivot.add(dome);
    const shades = new T.Mesh(new RoundedBoxGeometry(0.29, 0.078, 0.11, 2, 0.025), visorMat);
    shades.position.set(0, 0.21, -0.135);
    headPivot.add(shades);
  } else {
    // Pro full-face downhill aero helmet
    const shell = new T.Mesh(new T.SphereGeometry(0.208, 16, 14), helmetMat);
    shell.scale.set(0.96, 1.04, 1.18);
    shell.position.set(0, 0.22, 0.04);
    shell.castShadow = true;
    headPivot.add(shell);
    const tail = new T.Mesh(new T.ConeGeometry(0.145, 0.32, 6), helmetMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.22, 0.3);
    headPivot.add(tail);
    const visor = new T.Mesh(new T.SphereGeometry(0.196, 14, 10, 0, Math.PI, 0.35, 0.95), visorMat);
    visor.rotation.y = Math.PI;
    visor.position.set(0, 0.22, -0.035);
    headPivot.add(visor);
  }

  // Contact shadow
  const shadowMat = new T.MeshBasicMaterial({ color: '#09111c', transparent: true, opacity: 0.4, depthWrite: false });
  const shadow = new T.Mesh(new T.CircleGeometry(0.82, 18).rotateX(-Math.PI / 2), shadowMat);
  shadow.scale.set(0.7, 1, 1.35);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    root,
    boardGroup,
    rider,
    stanceGroup,
    pelvis,
    torsoPivot,
    frontLeg,
    backLeg,
    frontArm,
    backArm,
    headPivot,
    wheels,
    nitroFlames,
    shadow,
    setPose({
      lean = 0,
      tuck = 0,
      drift = 0,
      nitro = false,
      airSpin = 0,
      kickflip = 0,
      speed = 0,
      height = 0,
      pushAmt = 0,
      time = 0,
      dt = 0.016,
    }) {
      for (const w of wheels) w.rotation.x -= speed * dt * 3.4;

      // Board carve bank, drift yaw, and kickflip!
      boardGroup.rotation.y = drift * 0.56 + airSpin;
      boardGroup.rotation.z = -lean * 0.34 + kickflip;
      boardGroup.rotation.x = 0;

      rider.rotation.y = drift * 0.36 + airSpin;
      rider.rotation.z = -lean * 0.4;
      rider.position.y = 0.185;

      // Natural kinetic crouch & pump
      const airTuck = height > 0.35 ? Math.min(0.75, height * 0.16) : 0;
      const carveCrouch = Math.abs(drift) * 0.48 + Math.abs(lean) * 0.18;
      const crouch = Math.min(1.0, Math.max(tuck, carveCrouch, airTuck));

      pelvis.position.y = 0.85 - crouch * 0.25 + Math.sin(time * 6.5) * (height < 0.1 ? 0.014 : 0);

      // Front leg firmly planted over front truck bolts
      const hipBend = 0.26 + crouch * 0.72;
      const kneeBend = -0.38 - crouch * 1.05;
      frontLeg.hip.rotation.set(hipBend, 0, 0.16 + crouch * 0.1);
      frontLeg.knee.rotation.x = kneeBend;
      frontLeg.ankle.rotation.x = -(hipBend + kneeBend) * 0.72;

      // Back leg: realistic SKATEBOARD KICK-PUSH when accelerating from low speed, or tail stance at cruise!
      if (pushAmt > 0.05 && height < 0.15) {
        const kick = Math.sin(time * 9.5);
        backLeg.hip.rotation.set(0.3 + kick * 0.65 * pushAmt, 0, -0.32 * pushAmt);
        backLeg.knee.rotation.x = -0.45 - Math.max(0, -kick) * 0.7 * pushAmt;
        backLeg.ankle.rotation.x = 0.15;
      } else {
        backLeg.hip.rotation.set(hipBend * 0.86, 0, -0.2 - crouch * 0.12);
        backLeg.knee.rotation.x = kneeBend * 0.92;
        backLeg.ankle.rotation.x = -(hipBend * 0.86 + kneeBend * 0.92) * 0.72;
      }

      // Natural human torso fold & counter-rotated head looking down the avenue
      torsoPivot.rotation.z = -0.12 - tuck * 0.7 - Math.abs(drift) * 0.2;
      torsoPivot.rotation.x = -0.1 - tuck * 0.34;
      headPivot.rotation.z = 0.08 + tuck * 0.55 + Math.abs(drift) * 0.15;
      headPivot.rotation.x = 0.06 + tuck * 0.2;
      headPivot.rotation.y = -0.76 - lean * 0.18;

      // Expressive arms: relaxed surf-balance, tight aero tuck, or low hand carve!
      const isCarving = Math.abs(drift) > 0.25;
      if (tuck > 0.45) {
        frontArm.shoulder.rotation.set(0.5, 0, 0.22);
        frontArm.elbow.rotation.set(-1.15, 0, 0);
        backArm.shoulder.rotation.set(0.8, 0, -0.3);
        backArm.elbow.rotation.set(-1.1, 0, 0);
      } else if (isCarving) {
        frontArm.shoulder.rotation.set(-0.28, 0, 0.92);
        frontArm.elbow.rotation.set(-0.48, 0, 0);
        backArm.shoulder.rotation.set(-0.72, 0, -0.6);
        backArm.elbow.rotation.set(-0.28, 0, 0);
      } else {
        const sway = Math.sin(time * 5.0) * 0.06 + (pushAmt > 0.05 ? Math.sin(time * 9.5) * 0.45 * pushAmt : 0);
        frontArm.shoulder.rotation.set(-0.22 + sway, 0, 0.48 + Math.abs(lean) * 0.34 + airTuck * 0.5);
        frontArm.elbow.rotation.set(-0.62, 0, 0);
        backArm.shoulder.rotation.set(0.24 - sway, 0, -0.54 - Math.abs(lean) * 0.36 - airTuck * 0.5);
        backArm.elbow.rotation.set(-0.46, 0, 0);
      }

      nitroFlames.visible = nitro;
      if (nitro) {
        const s = 0.85 + Math.sin(time * 42) * 0.25;
        nitroFlames.scale.set(1, 1, s);
      }

      shadow.position.y = -height + 0.04;
      const shScale = Math.max(0.42, 1 - height * 0.08);
      shadow.scale.set(0.7 * shScale, 1, 1.35 * shScale);
      shadowMat.opacity = Math.max(0.08, 0.4 - height * 0.05);
    },
    setRagdoll(t) {
      rider.rotation.x = t * 8.5;
      rider.rotation.z = t * 5.5;
      rider.position.y = 0.4 + Math.abs(Math.sin(t * 6.5)) * 0.65;
      frontArm.shoulder.rotation.z = 1.6 + Math.sin(t * 14) * 0.8;
      backArm.shoulder.rotation.z = -1.6 - Math.cos(t * 14) * 0.8;
      frontLeg.hip.rotation.x = Math.sin(t * 12) * 1.1;
      backLeg.hip.rotation.x = -Math.sin(t * 12) * 1.1;
      boardGroup.position.set(Math.sin(t * 5) * 1.1, 0.38 + Math.abs(Math.cos(t * 7)) * 0.65, -0.7);
      boardGroup.rotation.set(t * 13, t * 9, t * 8);
      nitroFlames.visible = false;
    },
  };
}
