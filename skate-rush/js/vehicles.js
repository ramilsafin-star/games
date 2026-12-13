import * as THREE from '../vendor/three/three.module.min.js?v=40ce2712';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=dbfe8211';
import { VEHICLE_BY_ID } from './rules.js?v=dbfe8211';
import { makeTaxiCheckerTexture, makeTaxiSignTexture } from './textures.js?v=dbfe8211';

// Shared cached geometries & materials for crisp performance + glossy automotive look
let shared = null;

function getShared() {
  if (shared) return shared;
  const checkerTex = makeTaxiCheckerTexture();
  const signTex = makeTaxiSignTexture();

  shared = {
    tireGeo: new THREE.CylinderGeometry(0.40, 0.40, 0.28, 18),
    rimGeo: new THREE.CylinderGeometry(0.24, 0.24, 0.30, 12),
    hubGeo: new THREE.CylinderGeometry(0.09, 0.09, 0.32, 10),
    tireMat: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.86, metalness: 0.08 }),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.22, metalness: 0.85 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.16, metalness: 0.92 }),
    grilleMat: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.55, metalness: 0.45 }),
    glassMat: new THREE.MeshPhysicalMaterial({
      color: 0x162638,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
    }),
    headlightDayMat: new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe49c,
      emissiveIntensity: 0.65,
      roughness: 0.15,
    }),
    headlightNightMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff0b3,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff2424,
      emissive: 0xe11d48,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
    plateMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    taxiCheckerMat: new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.42 }),
    taxiSignMat: new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffe27a,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    }),
    surfboardMats: [
      new THREE.MeshPhysicalMaterial({ color: 0xff5a36, clearcoat: 0.8, roughness: 0.2 }),
      new THREE.MeshPhysicalMaterial({ color: 0x00d2d3, clearcoat: 0.8, roughness: 0.2 }),
    ],
    roofRackMat: new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.5, metalness: 0.6 }),
    creamMat: new THREE.MeshPhysicalMaterial({
      color: 0xf7f2e7,
      roughness: 0.25,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
  };
  return shared;
}

function createPaintMat(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.22,
    metalness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  });
}

function addWheels(group, wheelPositions, wheelRadius, wheelsOut) {
  const s = getShared();
  const scaleR = wheelRadius / 0.40;
  for (const [wx, wy, wz] of wheelPositions) {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(s.tireGeo, s.tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.scale.set(scaleR, 1, scaleR);
    wheelPivot.add(tire);

    const rim = new THREE.Mesh(s.rimGeo, s.rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.scale.set(scaleR, 1, scaleR);
    wheelPivot.add(rim);

    const hub = new THREE.Mesh(s.hubGeo, s.chromeMat);
    hub.rotation.z = Math.PI / 2;
    wheelPivot.add(hub);

    group.add(wheelPivot);
    wheelsOut.push(wheelPivot);
  }
}

function addLightsAndBumpers(group, w, l, bumperY, lightY, isNight) {
  const s = getShared();
  const hlMat = isNight ? s.headlightNightMat : s.headlightDayMat;

  // Front & rear chrome bumpers (vehicle nose points toward -Z for downhill driving!)
  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(w * 1.02, 0.24, 0.24, 3, 0.06), s.chromeMat);
  frontBumper.position.set(0, bumperY, -l * 0.50);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new RoundedBoxGeometry(w * 1.02, 0.24, 0.24, 3, 0.06), s.chromeMat);
  rearBumper.position.set(0, bumperY, l * 0.50);
  group.add(rearBumper);

  // Front grille
  const grille = new THREE.Mesh(new RoundedBoxGeometry(w * 0.46, 0.28, 0.10, 2, 0.03), s.grilleMat);
  grille.position.set(0, lightY - 0.04, -l * 0.505);
  group.add(grille);

  // Headlights (front = -Z)
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.20, 0.12, 2, 0.04), hlMat);
    hl.position.set(sx * (w * 0.35), lightY, -l * 0.50);
    group.add(hl);

    // Bright red taillights (rear = +Z, clearly visible as player approaches from behind!)
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.20, 0.12, 2, 0.04), s.taillightMat);
    tl.position.set(sx * (w * 0.34), lightY + 0.02, l * 0.50);
    group.add(tl);
  }

  // Rear license plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.06), s.plateMat);
  plate.position.set(0, bumperY + 0.26, l * 0.505);
  group.add(plate);
}

function addSideMirrors(group, w, y, z, paintMat) {
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.16, 2, 0.03), paintMat);
    mirror.position.set(sx * (w * 0.53), y, z);
    group.add(mirror);
  }
}

/**
 * Creates a full-scale, detailed, multi-part 3D vehicle mesh matching real-world dimensions
 * from VEHICLE_BY_ID (4.7m–7.8m long, 2.08m–2.52m wide, 1.50m–3.15m tall — clearly larger than skater!).
 * Nose faces -Z (downhill) by default; flip rotation.y = Math.PI for oncoming traffic.
 */
export function createVehicleMesh(typeId, colorHex, { isNight = false, shadowTex = null } = {}) {
  const spec = VEHICLE_BY_ID[typeId] || VEHICLE_BY_ID.taxi;
  const s = getShared();
  const group = new THREE.Group();
  const wheels = [];
  const paintMat = createPaintMat(colorHex);

  const w = spec.width;
  const l = spec.length;
  const h = spec.height;

  if (typeId === 'taxi' || typeId === 'retro') {
    // Classic San Francisco Yellow Cab / Teal Retro Sedan (cover hero cars!)
    const wheelR = 0.40;
    const bodyH = 0.72;
    const cabinH = h - wheelR * 0.65 - bodyH;

    // Lower sculpted sedan body
    const lowerBody = new THREE.Mesh(
      new RoundedBoxGeometry(w, bodyH, l, 4, 0.14),
      paintMat
    );
    lowerBody.position.set(0, wheelR * 0.65 + bodyH * 0.5, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    group.add(lowerBody);

    // Greenhouse cabin (slightly tapered & positioned slightly rear of center)
    const cabin = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.84, cabinH, l * 0.52, 4, 0.14),
      paintMat
    );
    cabin.position.set(0, wheelR * 0.65 + bodyH + cabinH * 0.44, 0.14);
    cabin.castShadow = true;
    group.add(cabin);

    // Wrap-around dark reflective windshields & side windows
    const frontGlass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.79, cabinH * 0.72, 0.18, 2, 0.04),
      s.glassMat
    );
    frontGlass.position.set(0, wheelR * 0.65 + bodyH + cabinH * 0.44, 0.14 - l * 0.255);
    frontGlass.rotation.x = 0.24;
    group.add(frontGlass);

    const rearGlass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.79, cabinH * 0.70, 0.18, 2, 0.04),
      s.glassMat
    );
    rearGlass.position.set(0, wheelR * 0.65 + bodyH + cabinH * 0.44, 0.14 + l * 0.255);
    rearGlass.rotation.x = -0.24;
    group.add(rearGlass);

    const sideGlass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.865, cabinH * 0.66, l * 0.42, 2, 0.04),
      s.glassMat
    );
    sideGlass.position.set(0, wheelR * 0.65 + bodyH + cabinH * 0.45, 0.14);
    group.add(sideGlass);

    if (typeId === 'taxi') {
      // Iconic checkered stripe on both sides
      for (const sx of [-1, 1]) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.18, l * 0.82),
          s.taxiCheckerMat
        );
        stripe.position.set(sx * (w * 0.50), wheelR * 0.65 + bodyH * 0.55, 0);
        group.add(stripe);
      }
      // Illuminated roof TAXI sign
      const sign = new THREE.Mesh(
        new RoundedBoxGeometry(0.76, 0.24, 0.30, 2, 0.05),
        s.taxiSignMat
      );
      sign.position.set(0, h + 0.10, -0.05);
      group.add(sign);
    } else {
      // Retro chrome beltline side trim & sleek roof rack bar
      for (const sx of [-1, 1]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, l * 0.84), s.chromeMat);
        trim.position.set(sx * (w * 0.502), wheelR * 0.65 + bodyH * 0.52, 0);
        group.add(trim);
      }
    }

    addLightsAndBumpers(group, w, l, 0.44, 0.72, isNight);
    addSideMirrors(group, w, wheelR * 0.65 + bodyH + 0.14, -0.68, paintMat);
    addWheels(group, [
      [-w * 0.47, wheelR, -l * 0.31],
      [w * 0.47, wheelR, -l * 0.31],
      [-w * 0.47, wheelR, l * 0.31],
      [w * 0.47, wheelR, l * 0.31],
    ], wheelR, wheels);
  } else if (typeId === 'coupe') {
    // Sleek Sports Coupe / Fastback with racing stripes & spoiler
    const wheelR = 0.39;
    const bodyH = 0.64;
    const cabinH = 0.56;

    const lowerBody = new THREE.Mesh(
      new RoundedBoxGeometry(w, bodyH, l, 4, 0.15),
      paintMat
    );
    lowerBody.position.set(0, wheelR * 0.62 + bodyH * 0.5, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    // Aerodynamic raked cabin
    const cabin = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.80, cabinH, l * 0.48, 4, 0.16),
      paintMat
    );
    cabin.position.set(0, wheelR * 0.62 + bodyH + cabinH * 0.40, 0.25);
    group.add(cabin);

    const glass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.825, cabinH * 0.68, l * 0.44, 3, 0.06),
      s.glassMat
    );
    glass.position.set(0, wheelR * 0.62 + bodyH + cabinH * 0.40, 0.22);
    group.add(glass);

    // Twin white racing stripes
    for (const sx of [-0.22, 0.22]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, l * 0.94), s.plateMat);
      stripe.position.set(sx, wheelR * 0.62 + bodyH + 0.005, 0);
      group.add(stripe);
    }

    // Rear sport wing spoiler
    const wing = new THREE.Mesh(new RoundedBoxGeometry(w * 0.92, 0.08, 0.32, 2, 0.02), paintMat);
    wing.position.set(0, wheelR * 0.62 + bodyH + 0.26, l * 0.43);
    group.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.16), s.roofRackMat);
      strut.position.set(sx, wheelR * 0.62 + bodyH + 0.12, l * 0.43);
      group.add(strut);
    }

    addLightsAndBumpers(group, w, l, 0.40, 0.68, isNight);
    addSideMirrors(group, w, wheelR * 0.62 + bodyH + 0.12, -0.42, paintMat);
    addWheels(group, [
      [-w * 0.48, wheelR, -l * 0.31],
      [w * 0.48, wheelR, -l * 0.31],
      [-w * 0.48, wheelR, l * 0.31],
      [w * 0.48, wheelR, l * 0.31],
    ], wheelR, wheels);
  } else if (typeId === 'van') {
    // Iconic Two-Tone California Surf Camper Van with roof surfboards!
    const wheelR = 0.44;
    const lowerH = 0.94;
    const upperH = 1.12;

    const lowerBody = new THREE.Mesh(
      new RoundedBoxGeometry(w, lowerH, l, 4, 0.16),
      paintMat
    );
    lowerBody.position.set(0, wheelR * 0.65 + lowerH * 0.5, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    // Cream two-tone upper camper body
    const upperBody = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.94, upperH, l * 0.95, 4, 0.18),
      s.creamMat
    );
    upperBody.position.set(0, wheelR * 0.65 + lowerH + upperH * 0.46, 0.04);
    upperBody.castShadow = true;
    group.add(upperBody);

    // Panoramic wrap-around glass band
    const glassBand = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.96, upperH * 0.62, l * 0.88, 2, 0.05),
      s.glassMat
    );
    glassBand.position.set(0, wheelR * 0.65 + lowerH + upperH * 0.46, -0.02);
    group.add(glassBand);

    // Roof rack + 2 colorful California surfboards!
    const roofY = wheelR * 0.65 + lowerH + upperH * 0.96;
    for (const rz of [-1.2, 1.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, 0.10), s.roofRackMat);
      bar.position.set(0, roofY + 0.06, rz);
      group.add(bar);
    }
    for (let i = 0; i < 2; i++) {
      const board = new THREE.Mesh(
        new RoundedBoxGeometry(0.56, 0.09, 3.35, 3, 0.04),
        s.surfboardMats[i]
      );
      board.position.set(i === 0 ? -0.44 : 0.44, roofY + 0.14, 0.15);
      group.add(board);
    }

    addLightsAndBumpers(group, w, l, 0.48, 0.84, isNight);
    addSideMirrors(group, w, wheelR * 0.65 + lowerH + 0.25, -l * 0.34, s.chromeMat);
    addWheels(group, [
      [-w * 0.47, wheelR, -l * 0.32],
      [w * 0.47, wheelR, -l * 0.32],
      [-w * 0.47, wheelR, l * 0.30],
      [w * 0.47, wheelR, l * 0.30],
    ], wheelR, wheels);
  } else if (typeId === 'suv') {
    // Tall muscular 4x4 Coastal SUV with spare tire & roof rails
    const wheelR = 0.48;
    const bodyH = 0.84;
    const cabinH = 0.86;

    const lowerBody = new THREE.Mesh(
      new RoundedBoxGeometry(w, bodyH, l, 4, 0.14),
      paintMat
    );
    lowerBody.position.set(0, wheelR * 0.72 + bodyH * 0.5, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.90, cabinH, l * 0.66, 4, 0.14),
      paintMat
    );
    cabin.position.set(0, wheelR * 0.72 + bodyH + cabinH * 0.46, 0.42);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.925, cabinH * 0.66, l * 0.59, 2, 0.04),
      s.glassMat
    );
    glass.position.set(0, wheelR * 0.72 + bodyH + cabinH * 0.46, 0.40);
    group.add(glass);

    // Roof rails
    const roofY = wheelR * 0.72 + bodyH + cabinH * 0.94;
    for (const sx of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, l * 0.56), s.roofRackMat);
      rail.position.set(sx, roofY + 0.05, 0.42);
      group.add(rail);
    }

    // Rear tailgate spare tire
    const spare = new THREE.Mesh(s.tireGeo, s.tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.scale.set(1.05, 0.9, 1.05);
    spare.position.set(0, wheelR * 0.72 + bodyH * 0.65, l * 0.52);
    group.add(spare);

    addLightsAndBumpers(group, w, l, 0.52, 0.88, isNight);
    addSideMirrors(group, w, wheelR * 0.72 + bodyH + 0.22, -0.58, paintMat);
    addWheels(group, [
      [-w * 0.48, wheelR, -l * 0.31],
      [w * 0.48, wheelR, -l * 0.31],
      [-w * 0.48, wheelR, l * 0.31],
      [w * 0.48, wheelR, l * 0.31],
    ], wheelR, wheels);
  } else {
    // Massive Coastal City Express Bus (7.8m long, 3.15m tall!)
    const wheelR = 0.54;
    const lowerH = 1.25;
    const upperH = 1.48;

    const lowerBody = new THREE.Mesh(
      new RoundedBoxGeometry(w, lowerH, l, 4, 0.15),
      paintMat
    );
    lowerBody.position.set(0, wheelR * 0.65 + lowerH * 0.5, 0);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const upperBody = new THREE.Mesh(
      new RoundedBoxGeometry(w * 0.98, upperH, l * 0.98, 4, 0.16),
      s.creamMat
    );
    upperBody.position.set(0, wheelR * 0.65 + lowerH + upperH * 0.48, 0);
    upperBody.castShadow = true;
    group.add(upperBody);

    // Long continuous tinted passenger window band
    const glass = new THREE.Mesh(
      new RoundedBoxGeometry(w * 1.00, upperH * 0.64, l * 0.92, 2, 0.04),
      s.glassMat
    );
    glass.position.set(0, wheelR * 0.65 + lowerH + upperH * 0.48, -0.05);
    group.add(glass);

    // Roof AC pods
    const roofY = wheelR * 0.65 + lowerH + upperH * 0.98;
    for (const rz of [-1.4, 1.4]) {
      const ac = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.26, 1.6, 2, 0.05), s.plateMat);
      ac.position.set(0, roofY + 0.12, rz);
      group.add(ac);
    }

    addLightsAndBumpers(group, w, l, 0.56, 0.96, isNight);
    addSideMirrors(group, w, wheelR * 0.65 + lowerH + 0.4, -l * 0.45, s.roofRackMat);
    addWheels(group, [
      [-w * 0.46, wheelR, -l * 0.34],
      [w * 0.46, wheelR, -l * 0.34],
      [-w * 0.46, wheelR, l * 0.28],
      [w * 0.46, wheelR, l * 0.28],
    ], wheelR, wheels);
  }

  // Soft grounded contact shadow underneath the car
  if (shadowTex) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.38, l * 1.18),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.05;
    group.add(sh);
  }

  // Night headlight beam cones for Track 4 Neon Downtown
  if (isNight) {
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const sx of [-w * 0.32, w * 0.32]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.25, 7.5, 12, 1, true), beamMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(sx, 0.62, -l * 0.5 - 3.6);
      group.add(cone);
    }
  }

  group.userData.wheels = wheels;
  group.userData.spec = spec;
  return group;
}

// Wheel sets, chrome and glass are reused across routes. Bodywork is unique to each vehicle.
export function disposeVehicles(vehicles) {
  const keep = new Set(Object.values(getShared()).flat());
  const resources = new Set();
  for (const {mesh} of vehicles) {
    mesh.traverse(o => {
      if (o.geometry && !keep.has(o.geometry)) resources.add(o.geometry);
      if (o.material && !keep.has(o.material)) resources.add(o.material);
    });
  }
  for (const resource of resources) resource.dispose();
}
