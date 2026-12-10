import * as T from '../vendor/three/three.module.min.js?v=264cde13';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=264cde13';

function makeDeckTexture(board) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Rich grip-tape dark charcoal base with bold painted center racing graphic
  ctx.fillStyle = '#1b2029';
  ctx.fillRect(0, 0, 128, 384);

  // Subtle grip grain
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 420; i++) {
    ctx.fillRect((i * 53) % 128, (i * 97) % 384, 2, 2);
  }

  const grad = ctx.createLinearGradient(0, 20, 0, 364);
  grad.addColorStop(0, board.primary);
  grad.addColorStop(0.5, board.secondary);
  grad.addColorStop(1, board.primary);

  // Center deck inlay / stripes
  ctx.fillStyle = grad;
  ctx.fillRect(46, 0, 36, 384);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 0, 4, 384);
  ctx.fillRect(82, 0, 4, 384);

  if (board.pattern === 'bolt') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(76, 60);
    ctx.lineTo(38, 196);
    ctx.lineTo(68, 196);
    ctx.lineTo(48, 326);
    ctx.lineTo(92, 178);
    ctx.lineTo(62, 178);
    ctx.closePath();
    ctx.fill();
  } else if (board.pattern === 'cyber') {
    ctx.strokeStyle = '#00f5ff';
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 22, 100, 340);
  } else if (board.pattern === 'gold') {
    ctx.fillStyle = '#fff9db';
    for (let y = 55; y < 340; y += 64) {
      ctx.beginPath();
      ctx.moveTo(64, y - 20);
      ctx.lineTo(86, y);
      ctx.lineTo(64, y + 20);
      ctx.lineTo(42, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Shared sculpted Pintail Downhill Longboard Geometry
const deckGeo = (() => {
  const s = new T.Shape();
  s.moveTo(0, 1.08);
  s.bezierCurveTo(0.24, 1.04, 0.35, 0.65, 0.34, 0.15);
  s.bezierCurveTo(0.33, -0.45, 0.28, -0.92, 0, -1.06);
  s.bezierCurveTo(-0.28, -0.92, -0.33, -0.45, -0.34, 0.15);
  s.bezierCurveTo(-0.35, 0.65, -0.24, 1.04, 0, 1.08);
  const g = new T.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2);
  g.center();
  // Recompute planar top UVs so deck texture maps cleanly along length
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + 0.36) / 0.72, (z + 1.1) / 2.2);
  }
  uv.needsUpdate = true;
  return g;
})();

const wheelGeo = new T.CylinderGeometry(0.135, 0.135, 0.145, 16).rotateZ(Math.PI / 2);
const wheelCoreGeo = new T.CylinderGeometry(0.068, 0.068, 0.155, 12).rotateZ(Math.PI / 2);
const thighGeo = new T.CapsuleGeometry(0.112, 0.3, 6, 12);
const shinGeo = new T.CapsuleGeometry(0.09, 0.31, 6, 12);
const upperArmGeo = new T.CapsuleGeometry(0.078, 0.24, 6, 10);
const forearmGeo = new T.CapsuleGeometry(0.064, 0.24, 6, 10);
const padGeo = new T.SphereGeometry(0.105, 10, 8);

function buildSneaker(accentColor, soleColor = '#ffffff') {
  const g = new T.Group();
  const soleMat = new T.MeshStandardMaterial({ color: soleColor, roughness: 0.6 });
  const upperMat = new T.MeshStandardMaterial({ color: accentColor, roughness: 0.55 });
  const laceMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });

  const sole = new T.Mesh(new RoundedBoxGeometry(0.19, 0.06, 0.38, 2, 0.025), soleMat);
  sole.position.set(0, 0.03, -0.04);
  sole.castShadow = true;
  g.add(sole);

  const upper = new T.Mesh(new RoundedBoxGeometry(0.175, 0.12, 0.32, 2, 0.05), upperMat);
  upper.position.set(0, 0.1, -0.02);
  upper.castShadow = true;
  g.add(upper);

  const toe = new T.Mesh(new T.SphereGeometry(0.088, 10, 8), soleMat);
  toe.scale.set(1.0, 0.65, 1.15);
  toe.position.set(0, 0.075, -0.17);
  g.add(toe);

  const tongue = new T.Mesh(new RoundedBoxGeometry(0.11, 0.08, 0.12, 2, 0.02), laceMat);
  tongue.position.set(0, 0.145, -0.06);
  tongue.rotation.x = 0.25;
  g.add(tongue);

  return g;
}

export function createSkaterModel(boardSpec, outfitSpec) {
  const root = new T.Group();

  // --- 1. SCULPTED LONGBOARD ---
  const boardGroup = new T.Group();
  root.add(boardGroup);

  const deckTex = makeDeckTexture(boardSpec);
  const deckMat = new T.MeshPhysicalMaterial({
    map: deckTex,
    roughness: 0.36,
    metalness: 0.1,
    clearcoat: 0.75,
  });
  const sideMat = new T.MeshStandardMaterial({ color: boardSpec.primary, roughness: 0.35 });
  const deck = new T.Mesh(deckGeo, [deckMat, sideMat]);
  deck.position.y = 0.24;
  deck.castShadow = true;
  deck.receiveShadow = true;
  boardGroup.add(deck);

  // Reverse-kingpin trucks & wide downhill racing wheels
  const truckMat = new T.MeshStandardMaterial({ color: '#d4dce6', metalness: 0.85, roughness: 0.24 });
  const isGlowWheel = boardSpec.id === 'cyber' || boardSpec.id === 'gold';
  const wheelMat = new T.MeshStandardMaterial({
    color: boardSpec.wheelColor,
    emissive: isGlowWheel ? boardSpec.wheelColor : '#000000',
    emissiveIntensity: isGlowWheel ? 1.15 : 0,
    roughness: 0.28,
  });
  const coreMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.5 });

  const wheels = [];
  for (const z of [-0.72, 0.72]) {
    const baseplate = new T.Mesh(new T.BoxGeometry(0.22, 0.08, 0.22), truckMat);
    baseplate.position.set(0, 0.19, z);
    boardGroup.add(baseplate);
    const axle = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.74, 8).rotateZ(Math.PI / 2), truckMat);
    axle.position.set(0, 0.135, z);
    boardGroup.add(axle);

    for (const sx of [-0.36, 0.36]) {
      const wg = new T.Group();
      wg.position.set(sx, 0.135, z);
      const tire = new T.Mesh(wheelGeo, wheelMat);
      tire.castShadow = true;
      const core = new T.Mesh(wheelCoreGeo, coreMat);
      wg.add(tire, core);
      boardGroup.add(wg);
      wheels.push(wg);
    }
  }

  // Twin Nitro flame jets behind rear wheels
  const flameMat = new T.MeshBasicMaterial({
    color: boardSpec.trailColor || '#38f9d7',
    transparent: true,
    opacity: 0.86,
  });
  const flameCoreMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 });
  const nitroFlames = new T.Group();
  nitroFlames.position.set(0, 0.22, 1.18);
  for (const sx of [-0.18, 0.18]) {
    const f = new T.Mesh(new T.ConeGeometry(0.15, 1.35, 8).rotateX(Math.PI / 2), flameMat);
    f.position.set(sx, 0, 0.62);
    nitroFlames.add(f);
    const fc = new T.Mesh(new T.ConeGeometry(0.075, 0.85, 8).rotateX(Math.PI / 2), flameCoreMat);
    fc.position.set(sx, 0, 0.42);
    nitroFlames.add(fc);
  }
  nitroFlames.visible = false;
  boardGroup.add(nitroFlames);

  // --- 2. ARTICULATED ATHLETIC 3D HUMAN SKATER ---
  const rider = new T.Group();
  rider.position.y = 0.27;
  root.add(rider);

  // Authentic sideways skateboard stance group (~42° angled so right shoulder leads downhill!)
  const stanceGroup = new T.Group();
  stanceGroup.rotation.y = 0.74;
  rider.add(stanceGroup);

  const skinColor = outfitSpec.skin || '#f6be98';
  const hairColor = outfitSpec.hair || '#261b16';
  const hoodieMat = new T.MeshStandardMaterial({ color: outfitSpec.hoodie, roughness: 0.62 });
  const hoodieTrimMat = new T.MeshStandardMaterial({ color: outfitSpec.accent || '#ffffff', roughness: 0.55 });
  const pantsMat = new T.MeshStandardMaterial({ color: outfitSpec.pants, roughness: 0.76 });
  const skinMat = new T.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
  const hairMat = new T.MeshStandardMaterial({ color: hairColor, roughness: 0.75 });
  const padMat = new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.2 });
  const helmetMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.helmet,
    roughness: 0.18,
    metalness: 0.15,
    clearcoat: 0.92,
  });
  const visorMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.visor || '#0f172a',
    roughness: 0.08,
    metalness: 0.82,
    clearcoat: 1.0,
  });

  // Pelvis / Hips root (drops dynamically during crouches & landings!)
  const pelvis = new T.Group();
  pelvis.position.set(0, 0.86, 0);
  stanceGroup.add(pelvis);

  const hipMesh = new T.Mesh(new RoundedBoxGeometry(0.46, 0.24, 0.28, 3, 0.1), pantsMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Belt / hoodie hem
  const hem = new T.Mesh(new RoundedBoxGeometry(0.49, 0.09, 0.31, 2, 0.04), hoodieTrimMat);
  hem.position.y = 0.11;
  pelvis.add(hem);

  // Articulated Front (Right) & Back (Left) Human Legs
  function makeLeg(sideX, shoeAngle) {
    const hip = new T.Group();
    hip.position.set(sideX, -0.05, 0);
    pelvis.add(hip);

    const thigh = new T.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new T.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    // Sporty knee pad
    const kPad = new T.Mesh(padGeo, padMat);
    kPad.scale.set(0.95, 1.05, 0.7);
    kPad.position.set(0, 0, -0.075);
    knee.add(kPad);

    const shin = new T.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.21;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new T.Group();
    ankle.position.set(0, -0.42, 0);
    ankle.rotation.y = shoeAngle;
    knee.add(ankle);

    const sneaker = buildSneaker(outfitSpec.hoodie, '#ffffff');
    sneaker.position.y = -0.02;
    ankle.add(sneaker);

    return { hip, knee, ankle };
  }

  // Front leg (+X -> forward on board), Back leg (-X -> tail on board)
  const frontLeg = makeLeg(0.22, -0.42);
  const backLeg = makeLeg(-0.22, 0.08);

  // Sculpted Athletic Torso (Streetwear Hoodie / Racing Jacket)
  const torsoPivot = new T.Group();
  torsoPivot.position.set(0, 0.14, 0);
  pelvis.add(torsoPivot);

  const lowerTorso = new T.Mesh(new T.CylinderGeometry(0.24, 0.21, 0.34, 12), hoodieMat);
  lowerTorso.scale.set(1.06, 1, 0.72);
  lowerTorso.position.y = 0.16;
  lowerTorso.castShadow = true;
  torsoPivot.add(lowerTorso);

  const upperChest = new T.Mesh(new T.CapsuleGeometry(0.22, 0.22, 6, 12), hoodieMat);
  upperChest.rotation.z = Math.PI / 2;
  upperChest.scale.set(0.88, 1.02, 0.76);
  upperChest.position.y = 0.44;
  upperChest.castShadow = true;
  torsoPivot.add(upperChest);

  // Bold chest/back racing stripe + draped fabric hood on upper back (super recognizable from chase camera!)
  const stripe = new T.Mesh(new RoundedBoxGeometry(0.14, 0.46, 0.35, 2, 0.03), hoodieTrimMat);
  stripe.position.set(0, 0.34, 0);
  torsoPivot.add(stripe);

  const hoodFold = new T.Mesh(new T.TorusGeometry(0.17, 0.075, 8, 14), hoodieMat);
  hoodFold.rotation.x = Math.PI / 2 + 0.35;
  hoodFold.position.set(0, 0.56, 0.06);
  hoodFold.castShadow = true;
  torsoPivot.add(hoodFold);

  // Subtle athletic drawstring pouch / sports pack strap accents
  for (const sx of [-0.14, 0.14]) {
    const strap = new T.Mesh(new T.BoxGeometry(0.055, 0.44, 0.36), padMat);
    strap.position.set(sx, 0.35, 0.01);
    torsoPivot.add(strap);
  }
  const slimPack = new T.Mesh(new RoundedBoxGeometry(0.28, 0.34, 0.12, 2, 0.05), padMat);
  slimPack.position.set(0, 0.34, 0.21);
  slimPack.castShadow = true;
  torsoPivot.add(slimPack);
  const packAccent = new T.Mesh(new RoundedBoxGeometry(0.2, 0.08, 0.03, 2, 0.015), new T.MeshBasicMaterial({ color: outfitSpec.helmet }));
  packAccent.position.set(0, 0.42, 0.27);
  torsoPivot.add(packAccent);

  // Articulated 2-Segment Human Arms (Right = Leading front arm, Left = Trailing balance arm)
  function makeArm(sideX) {
    const shoulder = new T.Group();
    shoulder.position.set(sideX, 0.5, 0);
    torsoPivot.add(shoulder);

    const delt = new T.Mesh(new T.SphereGeometry(0.095, 10, 8), hoodieMat);
    shoulder.add(delt);

    const upper = new T.Mesh(upperArmGeo, hoodieMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new T.Group();
    elbow.position.set(0, -0.34, 0);
    shoulder.add(elbow);

    const ePad = new T.Mesh(new T.SphereGeometry(0.075, 8, 8), padMat);
    ePad.position.set(0, 0, 0.04);
    elbow.add(ePad);

    const fore = new T.Mesh(forearmGeo, outfitSpec.shortSleeves ? skinMat : hoodieMat);
    fore.position.y = -0.16;
    fore.castShadow = true;
    elbow.add(fore);

    // Downhill slide glove + palm puck!
    const glove = new T.Mesh(new RoundedBoxGeometry(0.095, 0.12, 0.11, 2, 0.04), padMat);
    glove.position.set(0, -0.34, 0);
    elbow.add(glove);
    const puck = new T.Mesh(new T.CylinderGeometry(0.042, 0.042, 0.025, 10), hoodieTrimMat);
    puck.rotation.z = Math.PI / 2;
    puck.position.set(-Math.sign(sideX) * 0.05, -0.35, 0);
    elbow.add(puck);

    return { shoulder, elbow };
  }

  const frontArm = makeArm(0.32);
  const backArm = makeArm(-0.32);

  // Sculpted Human Head + Hair / Cap / Beanie / Helmet
  const headPivot = new T.Group();
  headPivot.position.set(0, 0.64, -0.02);
  // Counter-rotate head toward front-right shoulder so skater looks straight down the highway!
  headPivot.rotation.y = -0.66;
  torsoPivot.add(headPivot);

  const neck = new T.Mesh(new T.CylinderGeometry(0.075, 0.088, 0.15, 10), skinMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const head = new T.Mesh(new T.SphereGeometry(0.185, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.2, 0);
  head.castShadow = true;
  headPivot.add(head);

  // Ears
  for (const sx of [-0.17, 0.17]) {
    const ear = new T.Mesh(new T.SphereGeometry(0.042, 8, 8), skinMat);
    ear.scale.set(0.6, 1.1, 0.85);
    ear.position.set(sx, 0.19, 0.01);
    headPivot.add(ear);
  }

  const headgear = outfitSpec.headgear || 'cap';
  if (headgear === 'aeroHelmet') {
    // Sleek full-face downhill racing aero helmet with pointed tail & mirror visor
    const shell = new T.Mesh(new T.SphereGeometry(0.225, 16, 14), helmetMat);
    shell.scale.set(0.96, 1.02, 1.18);
    shell.position.set(0, 0.22, 0.04);
    shell.castShadow = true;
    headPivot.add(shell);

    const tail = new T.Mesh(new T.ConeGeometry(0.155, 0.34, 6), helmetMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.22, 0.32);
    headPivot.add(tail);

    const visor = new T.Mesh(new T.SphereGeometry(0.21, 14, 10, 0, Math.PI, 0.35, 0.95), visorMat);
    visor.rotation.y = Math.PI;
    visor.position.set(0, 0.22, -0.04);
    headPivot.add(visor);
  } else if (headgear === 'openHelmet') {
    // Stylish hair peeking under glossy open-face skate helmet + sport shades
    const backHair = new T.Mesh(new T.SphereGeometry(0.18, 12, 10), hairMat);
    backHair.scale.set(1.02, 0.9, 1.05);
    backHair.position.set(0, 0.18, 0.04);
    headPivot.add(backHair);

    const dome = new T.Mesh(new T.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
    dome.position.set(0, 0.22, 0.01);
    dome.castShadow = true;
    headPivot.add(dome);

    const shades = new T.Mesh(new RoundedBoxGeometry(0.32, 0.09, 0.12, 2, 0.03), visorMat);
    shades.position.set(0, 0.21, -0.14);
    headPivot.add(shades);
  } else if (headgear === 'beanie') {
    // Street knit beanie + sculpted hair bangs + sunglasses
    const backHair = new T.Mesh(new T.SphereGeometry(0.175, 12, 10), hairMat);
    backHair.position.set(0, 0.17, 0.04);
    headPivot.add(backHair);

    const beanie = new T.Mesh(new T.SphereGeometry(0.205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
    beanie.scale.set(1.0, 1.15, 1.12);
    beanie.position.set(0, 0.23, 0.03);
    beanie.castShadow = true;
    headPivot.add(beanie);

    const cuff = new T.Mesh(new T.TorusGeometry(0.185, 0.04, 8, 16), hoodieTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.25, 0.01);
    headPivot.add(cuff);

    const shades = new T.Mesh(new RoundedBoxGeometry(0.32, 0.085, 0.11, 2, 0.03), visorMat);
    shades.position.set(0, 0.2, -0.14);
    headPivot.add(shades);
  } else {
    // Default Street Skater: stylized swept hair + backwards baseball cap + sport sunglasses!
    const hairBase = new T.Mesh(new T.SphereGeometry(0.192, 14, 12), hairMat);
    hairBase.scale.set(1.0, 0.95, 1.04);
    hairBase.position.set(0, 0.21, 0.03);
    headPivot.add(hairBase);

    const capDome = new T.Mesh(new T.SphereGeometry(0.202, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), helmetMat);
    capDome.position.set(0, 0.23, 0.0);
    capDome.castShadow = true;
    headPivot.add(capDome);

    // Backwards cap brim sticking stylishly out the back!
    const brim = new T.Mesh(new RoundedBoxGeometry(0.25, 0.035, 0.24, 2, 0.015), hoodieMat);
    brim.position.set(0, 0.24, 0.2);
    brim.rotation.x = 0.12;
    headPivot.add(brim);

    const shades = new T.Mesh(new RoundedBoxGeometry(0.33, 0.085, 0.12, 2, 0.03), visorMat);
    shades.position.set(0, 0.21, -0.145);
    headPivot.add(shades);
  }

  // Soft ground contact shadow under longboard
  const shadowMat = new T.MeshBasicMaterial({ color: '#09111c', transparent: true, opacity: 0.38, depthWrite: false });
  const shadow = new T.Mesh(new T.CircleGeometry(0.95, 18).rotateX(-Math.PI / 2), shadowMat);
  shadow.scale.set(0.75, 1, 1.5);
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
      time = 0,
      dt = 0.016,
    }) {
      for (const w of wheels) w.rotation.x -= speed * dt * 2.5;

      // Board tilt, drift slide angle & kickflip rotation
      boardGroup.rotation.y = drift * 0.58 + airSpin;
      boardGroup.rotation.z = -lean * 0.36 + kickflip;
      boardGroup.rotation.x = 0;

      // Rider overall carving tilt & air spin
      rider.rotation.y = drift * 0.38 + airSpin;
      rider.rotation.z = -lean * 0.42;
      rider.position.y = 0.27;

      // Natural kinetic knee-bend crouch (deep downhill aero tuck or carve!)
      const airTuck = height > 0.4 ? Math.min(0.65, height * 0.14) : 0;
      const carveCrouch = Math.abs(drift) * 0.45 + Math.abs(lean) * 0.18;
      const crouch = Math.min(1.0, Math.max(tuck, carveCrouch, airTuck));

      pelvis.position.y = 0.86 - crouch * 0.24 + Math.sin(time * 7) * (height < 0.1 ? 0.015 : 0);

      // Realistic articulated leg bends (feet stay planted over deck!)
      const hipBend = 0.28 + crouch * 0.72;
      const kneeBend = -0.42 - crouch * 1.05;
      frontLeg.hip.rotation.x = hipBend;
      frontLeg.hip.rotation.z = 0.18 + crouch * 0.12;
      frontLeg.knee.rotation.x = kneeBend;
      frontLeg.ankle.rotation.x = -(hipBend + kneeBend) * 0.75;

      backLeg.hip.rotation.x = hipBend * 0.85;
      backLeg.hip.rotation.z = -0.22 - crouch * 0.14;
      backLeg.knee.rotation.x = kneeBend * 0.92;
      backLeg.ankle.rotation.x = -(hipBend * 0.85 + kneeBend * 0.92) * 0.75;

      // Forward aerodynamic torso fold in stance space
      torsoPivot.rotation.z = -0.14 - tuck * 0.72 - Math.abs(drift) * 0.22;
      torsoPivot.rotation.x = -0.12 - tuck * 0.38;

      // Head stays level looking down the road ahead!
      headPivot.rotation.z = 0.1 + tuck * 0.58 + Math.abs(drift) * 0.15;
      headPivot.rotation.x = 0.08 + tuck * 0.22;
      headPivot.rotation.y = -0.66 - lean * 0.16;

      // Expressive skater arms (balance spread vs aero tuck vs low slide-glove carve!)
      const isCarving = Math.abs(drift) > 0.25;
      if (tuck > 0.45) {
        // Pro aero tuck: arms tucked tightly back along torso!
        frontArm.shoulder.rotation.set(0.55, 0, 0.25);
        frontArm.elbow.rotation.set(-1.15, 0, 0);
        backArm.shoulder.rotation.set(0.85, 0, -0.35);
        backArm.elbow.rotation.set(-1.1, 0, 0);
      } else if (isCarving) {
        // Low downhill drift carve: drop rear slide-glove hand toward asphalt!
        frontArm.shoulder.rotation.set(-0.3, 0, 0.95);
        frontArm.elbow.rotation.set(-0.5, 0, 0);
        backArm.shoulder.rotation.set(-0.75, 0, -0.65);
        backArm.elbow.rotation.set(-0.3, 0, 0);
      } else {
        // Athletic surf-style downhill carving balance pose
        const sway = Math.sin(time * 5.2) * 0.06;
        frontArm.shoulder.rotation.set(-0.22 + sway, 0, 0.55 + Math.abs(lean) * 0.35 + airTuck * 0.55);
        frontArm.elbow.rotation.set(-0.65, 0, 0);
        backArm.shoulder.rotation.set(0.28 - sway, 0, -0.62 - Math.abs(lean) * 0.38 - airTuck * 0.55);
        backArm.elbow.rotation.set(-0.48, 0, 0);
      }

      // Nitro flames flicker
      nitroFlames.visible = nitro;
      if (nitro) {
        const s = 0.85 + Math.sin(time * 42) * 0.25;
        nitroFlames.scale.set(1, 1, s);
      }

      // Contact shadow clings to road
      shadow.position.y = -height + 0.045;
      const shScale = Math.max(0.4, 1 - height * 0.08);
      shadow.scale.set(0.75 * shScale, 1, 1.5 * shScale);
      shadowMat.opacity = Math.max(0.08, 0.38 - height * 0.05);
    },
    setRagdoll(t) {
      // Dynamic multi-limb tumble wipeout!
      rider.rotation.x = t * 8.5;
      rider.rotation.z = t * 5.5;
      rider.position.y = 0.45 + Math.abs(Math.sin(t * 6.5)) * 0.7;
      frontArm.shoulder.rotation.z = 1.6 + Math.sin(t * 14) * 0.8;
      backArm.shoulder.rotation.z = -1.6 - Math.cos(t * 14) * 0.8;
      frontLeg.hip.rotation.x = Math.sin(t * 12) * 1.1;
      backLeg.hip.rotation.x = -Math.sin(t * 12) * 1.1;
      boardGroup.position.set(Math.sin(t * 5) * 1.2, 0.4 + Math.abs(Math.cos(t * 7)) * 0.7, -0.8);
      boardGroup.rotation.set(t * 12, t * 9, t * 7);
      nitroFlames.visible = false;
    },
  };
}
