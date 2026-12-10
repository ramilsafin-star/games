import * as T from '../vendor/three/three.module.min.js?v=38bfc491';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=38bfc491';

function makeDeckTexture(board) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Grip-tape / sporty graphic top & underside
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, board.primary);
  grad.addColorStop(0.5, board.secondary);
  grad.addColorStop(1, board.primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 384);

  if (board.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let y = 0; y < 384; y += 36) ctx.fillRect(0, y, 128, 14);
  } else if (board.pattern === 'bolt') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(76, 42);
    ctx.lineTo(36, 190);
    ctx.lineTo(68, 190);
    ctx.lineTo(48, 340);
    ctx.lineTo(94, 174);
    ctx.lineTo(62, 174);
    ctx.closePath();
    ctx.fill();
  } else if (board.pattern === 'carbon') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < 384; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        if (((x + y) / 16) % 2 === 0) ctx.fillRect(x, y, 8, 8);
      }
    }
    ctx.fillStyle = board.secondary;
    ctx.fillRect(54, 0, 20, 384);
  } else if (board.pattern === 'cyber') {
    ctx.strokeStyle = '#00f5ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 16, 100, 352);
    ctx.strokeStyle = '#ff2e93';
    ctx.beginPath();
    ctx.moveTo(64, 30);
    ctx.lineTo(64, 354);
    ctx.stroke();
  } else if (board.pattern === 'gold') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(64, 30 + i * 58);
      ctx.lineTo(98, 56 + i * 58);
      ctx.lineTo(64, 82 + i * 58);
      ctx.lineTo(30, 56 + i * 58);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Classic racing stripe + flame chevron
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(56, 0, 16, 384);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10, 44, 108, 296);
    ctx.fillStyle = board.primary;
    ctx.fillRect(48, 44, 32, 296);
    ctx.fillStyle = board.secondary;
    ctx.fillRect(58, 44, 12, 296);
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function createSkaterModel(boardSpec, outfitSpec) {
  const root = new T.Group();

  // Separate board group (for kickflips & wipeout separation)
  const boardGroup = new T.Group();
  root.add(boardGroup);

  const deckTex = makeDeckTexture(boardSpec);
  const deckMat = new T.MeshPhysicalMaterial({
    map: deckTex,
    roughness: 0.34,
    metalness: 0.12,
    clearcoat: 0.75,
  });
  const deck = new T.Mesh(new RoundedBoxGeometry(0.62, 0.08, 2.05, 2, 0.04), deckMat);
  deck.position.y = 0.22;
  deck.castShadow = true;
  boardGroup.add(deck);

  // Subtle upward nose & tail kick
  const truckMat = new T.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 });
  const isGlowingWheel = boardSpec.id === 'cyber' || boardSpec.id === 'gold';
  const wheelMat = new T.MeshStandardMaterial({
    color: boardSpec.wheelColor,
    emissive: isGlowingWheel ? boardSpec.wheelColor : '#000000',
    emissiveIntensity: isGlowingWheel ? 1.1 : 0,
    roughness: 0.3,
  });
  const wheelGeo = new T.CylinderGeometry(0.11, 0.11, 0.12, 12).rotateZ(Math.PI / 2);

  const wheels = [];
  for (const z of [-0.66, 0.66]) {
    const axle = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.66, 8).rotateZ(Math.PI / 2), truckMat);
    axle.position.set(0, 0.11, z);
    boardGroup.add(axle);
    for (const sx of [-0.33, 0.33]) {
      const w = new T.Mesh(wheelGeo, wheelMat);
      w.position.set(sx, 0.11, z);
      boardGroup.add(w);
      wheels.push(w);
    }
  }

  // Twin Nitro flame cones behind tail of board
  const flameMat = new T.MeshBasicMaterial({
    color: boardSpec.trailColor || '#38f9d7',
    transparent: true,
    opacity: 0.85,
  });
  const flameCoreMat = new T.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.9,
  });
  const nitroFlames = new T.Group();
  nitroFlames.position.set(0, 0.24, 1.12);
  for (const sx of [-0.16, 0.16]) {
    const f = new T.Mesh(new T.ConeGeometry(0.14, 1.15, 8).rotateX(Math.PI / 2), flameMat);
    f.position.set(sx, 0, 0.5);
    nitroFlames.add(f);
    const fc = new T.Mesh(new T.ConeGeometry(0.07, 0.72, 8).rotateX(Math.PI / 2), flameCoreMat);
    fc.position.set(sx, 0, 0.34);
    nitroFlames.add(fc);
  }
  nitroFlames.visible = false;
  boardGroup.add(nitroFlames);

  // Articulated Skater Character standing in longboard stance
  const rider = new T.Group();
  rider.position.y = 0.26;
  root.add(rider);

  const hoodieMat = new T.MeshStandardMaterial({ color: outfitSpec.hoodie, roughness: 0.58 });
  const pantsMat = new T.MeshStandardMaterial({ color: outfitSpec.pants, roughness: 0.72 });
  const shoeMat = new T.MeshStandardMaterial({ color: outfitSpec.accent || '#ffffff', roughness: 0.5 });
  const skinMat = new T.MeshStandardMaterial({ color: '#ffcca8', roughness: 0.65 });
  const helmetMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.helmet,
    roughness: 0.18,
    metalness: 0.18,
    clearcoat: 0.9,
  });
  const visorMat = new T.MeshPhysicalMaterial({
    color: outfitSpec.visor,
    roughness: 0.1,
    metalness: 0.75,
    clearcoat: 1.0,
  });

  // Lower body / legs
  const legsGroup = new T.Group();
  rider.add(legsGroup);
  for (const [lz, lx] of [
    [-0.32, -0.05],
    [0.34, 0.05],
  ]) {
    const shoe = new T.Mesh(new RoundedBoxGeometry(0.24, 0.14, 0.36, 2, 0.05), shoeMat);
    shoe.position.set(lx, 0.08, lz);
    shoe.castShadow = true;
    legsGroup.add(shoe);

    const leg = new T.Mesh(new RoundedBoxGeometry(0.2, 0.62, 0.22, 2, 0.06), pantsMat);
    leg.position.set(lx, 0.42, lz * 0.72);
    leg.rotation.x = lz < 0 ? 0.22 : -0.22;
    leg.castShadow = true;
    legsGroup.add(leg);
  }

  // Torso pivot (bends deeply forward during aero tuck!)
  const torsoPivot = new T.Group();
  torsoPivot.position.set(0, 0.72, 0);
  rider.add(torsoPivot);

  const torso = new T.Mesh(new RoundedBoxGeometry(0.56, 0.7, 0.34, 2, 0.12), hoodieMat);
  torso.position.set(0, 0.36, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Sporty racing backpack / stripe on back (clearly visible from chase camera!)
  const pack = new T.Mesh(new RoundedBoxGeometry(0.36, 0.44, 0.18, 2, 0.07), new T.MeshStandardMaterial({ color: outfitSpec.helmet, roughness: 0.4 }));
  pack.position.set(0, 0.38, 0.22);
  pack.castShadow = true;
  torsoPivot.add(pack);
  const packStripe = new T.Mesh(new T.BoxGeometry(0.12, 0.42, 0.04), new T.MeshBasicMaterial({ color: outfitSpec.accent || '#ffffff' }));
  packStripe.position.set(0, 0.38, 0.31);
  torsoPivot.add(packStripe);

  // Articulated Arms
  const leftArm = new T.Group();
  leftArm.position.set(-0.34, 0.62, 0);
  const rightArm = new T.Group();
  rightArm.position.set(0.34, 0.62, 0);
  for (const [arm, side] of [
    [leftArm, -1],
    [rightArm, 1],
  ]) {
    const sleeve = new T.Mesh(new RoundedBoxGeometry(0.17, 0.56, 0.17, 2, 0.06), hoodieMat);
    sleeve.position.set(side * 0.05, -0.24, 0);
    sleeve.castShadow = true;
    arm.add(sleeve);
    const glove = new T.Mesh(new T.SphereGeometry(0.095, 8, 8), new T.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 }));
    glove.position.set(side * 0.06, -0.54, 0);
    arm.add(glove);
    torsoPivot.add(arm);
  }

  // Head + Aero Downhill Helmet + Visor
  const headGroup = new T.Group();
  headGroup.position.set(0, 0.84, -0.02);
  torsoPivot.add(headGroup);

  const neck = new T.Mesh(new T.CylinderGeometry(0.09, 0.1, 0.16, 8), skinMat);
  neck.position.y = -0.05;
  headGroup.add(neck);

  const helmet = new T.Mesh(new T.SphereGeometry(0.27, 14, 12), helmetMat);
  helmet.scale.set(0.95, 0.96, 1.18);
  helmet.position.set(0, 0.12, 0.04);
  helmet.castShadow = true;
  headGroup.add(helmet);

  // Aero tail fin on helmet
  const aeroFin = new T.Mesh(new T.ConeGeometry(0.16, 0.36, 4), helmetMat);
  aeroFin.rotation.x = Math.PI / 2;
  aeroFin.position.set(0, 0.14, 0.34);
  headGroup.add(aeroFin);

  // Reflective visor
  const visor = new T.Mesh(new T.SphereGeometry(0.24, 12, 10, 0, Math.PI, 0.3, 1.1), visorMat);
  visor.rotation.y = Math.PI;
  visor.position.set(0, 0.12, -0.05);
  headGroup.add(visor);

  // Soft ground contact shadow under board
  const shadowMat = new T.MeshBasicMaterial({ color: '#09111c', transparent: true, opacity: 0.36, depthWrite: false });
  const shadow = new T.Mesh(new T.CircleGeometry(0.85, 16).rotateX(-Math.PI / 2), shadowMat);
  shadow.scale.set(0.75, 1, 1.45);
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    root,
    boardGroup,
    rider,
    legsGroup,
    torsoPivot,
    leftArm,
    rightArm,
    headGroup,
    wheels,
    nitroFlames,
    shadow,
    setPose({ lean = 0, tuck = 0, drift = 0, nitro = false, airSpin = 0, kickflip = 0, speed = 0, height = 0, time = 0, dt = 0.016 }) {
      // Wheel rotation
      for (const w of wheels) w.rotation.x -= speed * dt * 2.6;

      // Board carve + drift yaw + kickflip spin
      boardGroup.rotation.y = drift * 0.52 + airSpin;
      boardGroup.rotation.z = -lean * 0.38 + kickflip;
      boardGroup.rotation.x = 0;

      // Rider body stance
      rider.rotation.y = drift * 0.36 + airSpin;
      rider.rotation.z = -lean * 0.44;
      rider.position.y = 0.26 - tuck * 0.16;

      // Deep aero crouch when tucking or using nitro
      torsoPivot.rotation.x = -0.25 - tuck * 0.85;
      headGroup.rotation.x = 0.18 + tuck * 0.65;

      // Arms spread for balance on turns/jumps, swept back on tuck!
      const spread = 0.38 + Math.abs(lean) * 0.45 + (height > 0.3 ? 0.65 : 0);
      leftArm.rotation.z = -spread * (1 - tuck * 0.72);
      rightArm.rotation.z = spread * (1 - tuck * 0.72);
      leftArm.rotation.x = tuck * 0.95 + Math.sin(time * 8) * 0.05;
      rightArm.rotation.x = tuck * 0.95 - Math.sin(time * 8) * 0.05;

      // Nitro flames flicker
      nitroFlames.visible = nitro;
      if (nitro) {
        const s = 0.85 + Math.sin(time * 42) * 0.25;
        nitroFlames.scale.set(1, 1, s);
      }

      // Shadow stays near road & fades when high in air
      shadow.position.y = -height + 0.05;
      shadow.scale.set(0.75 * Math.max(0.45, 1 - height * 0.09), 1, 1.45 * Math.max(0.45, 1 - height * 0.09));
      shadowMat.opacity = Math.max(0.08, 0.38 - height * 0.055);
    },
  };
}
