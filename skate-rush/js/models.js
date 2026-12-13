import { addHorizon, buildScenery } from './scenery.js?v=dbfe8211';
import * as THREE from '../vendor/three/three.module.min.js?v=40ce2712';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js?v=dbfe8211';
import {
  ROAD_HALF_WIDTH,
  SIDEWALK_WIDTH,
  EXPLORE_HALF_WIDTH,
  roadCenterX,
  roadElevationY,
  groundHeightAt,
  getShortcutOffsetAt,
  hasGuardrailAt,
  createRng,
} from './rules.js?v=dbfe8211';
import {
  makeAsphaltTextures,
  makeRampTexture,
  makeTurboPadTexture,
  makeTerrainTexture,
  makeSidewalkTexture,
  makeVictorianFacadeTexture,
  makeDeckTexture,
  makeWaterTexture,
  makeSkyTexture,
  makeSunSpriteTexture,
  makeFinishBannerTexture,
} from './textures.js?v=dbfe8211';

/**
 * Multi-part articulated 3D Longboarder matching /covers/skate-rush.jpg:
 * Red hoodie, blue jeans, black-and-white skate shoes, backwards black baseball cap,
 * sunglasses, carving on a detailed wood-grain longboard (~1.44m crouched height).
 */
export function createSkaterRig({
  hoodieColor = 0xe12626,
  accentColor = 0xffffff,
  pantsColor = 0x26548a,
  capColor = 0x161920,
  skinColor = 0xf2c29b,
  deckPrimary = '#c6894b',
  deckAccent = '#e63946',
  wheelColor = '#ff7b24',
  shadowTex = null,
} = {}) {
  const root = new THREE.Group();

  // Contact shadow disc stays pinned to ground while board/body jump
  let shadowMesh = null;
  if (shadowTex) {
    shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.85),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.04;
    root.add(shadowMesh);
  }

  // Board + Rider assembly (tilts, carves, spins & flips for tricks!)
  const rig = new THREE.Group();
  root.add(rig);

  // 1. Longboard Deck + Trucks + Spinning Urethane Wheels
  const boardGroup = new THREE.Group();
  rig.add(boardGroup);

  const deckTex = makeDeckTexture(deckPrimary, deckAccent);
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.45, metalness: 0.06 });
  const deckGeo = new RoundedBoxGeometry(0.30, 0.042, 1.18, 3, 0.018);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.135;
  deck.castShadow = true;
  boardGroup.add(deck);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: wheelColor, roughness: 0.35, metalness: 0.08 });
  const wheelGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.056, 14);
  const wheels = [];

  for (const tz of [-0.38, 0.38]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8), metalMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.072, tz);
    boardGroup.add(axle);

    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.09), metalMat);
    riser.position.set(0, 0.10, tz);
    boardGroup.add(riser);

    for (const wx of [-0.155, 0.155]) {
      const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
      wMesh.rotation.z = Math.PI / 2;
      wMesh.position.set(wx, 0.066, tz);
      boardGroup.add(wMesh);
      wheels.push(wMesh);
    }
  }

  // 2. Rider Character (realistic ~1.44m athletic carving crouch so cars tower realistically over hero!)
  const rider = new THREE.Group();
  rider.position.y = 0.16;
  // Slight natural skate stance turn on deck (~22 deg) while facing downhill (-Z)
  rider.rotation.y = 0.36;
  rig.add(rider);

  const hoodieMat = new THREE.MeshStandardMaterial({ color: hoodieColor, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.65 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
  const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });

  // Classic black-and-white skate sneakers planted on deck
  for (const fz of [-0.24, 0.24]) {
    const shoe = new THREE.Group();
    shoe.position.set(fz < 0 ? -0.02 : 0.03, 0.055, fz);
    shoe.rotation.y = -0.36;
    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.08, 0.25, 2, 0.025), shoeMat);
    upper.position.y = 0.02;
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.128, 0.032, 0.26, 2, 0.01), soleMat);
    sole.position.y = -0.025;
    shoe.add(upper, sole);
    rider.add(shoe);
  }

  // Bent athletic jeans legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.02, 0.08, -0.22);
  const lShin = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.34, 0.145, 3, 0.045), pantsMat);
  lShin.position.set(0.03, 0.15, 0.04);
  lShin.rotation.x = 0.26;
  const lThigh = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.34, 0.165, 3, 0.05), pantsMat);
  lThigh.position.set(0.02, 0.42, 0.12);
  lThigh.rotation.x = -0.38;
  leftLeg.add(lShin, lThigh);
  rider.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.02, 0.08, 0.22);
  const rShin = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.34, 0.145, 3, 0.045), pantsMat);
  rShin.position.set(-0.02, 0.15, -0.03);
  rShin.rotation.x = -0.22;
  const rThigh = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.34, 0.165, 3, 0.05), pantsMat);
  rThigh.position.set(-0.01, 0.42, -0.10);
  rThigh.rotation.x = 0.32;
  rightLeg.add(rShin, rThigh);
  rider.add(rightLeg);

  // Upper body pivot (crouches into tucks, leans into turns, twists on tricks)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.58, 0);
  torsoGroup.rotation.x = -0.22; // Athletic forward downhill lean
  rider.add(torsoGroup);

  const hips = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.16, 0.24, 3, 0.05), pantsMat);
  hips.position.y = 0.02;
  torsoGroup.add(hips);

  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.37, 0.48, 0.25, 4, 0.08), hoodieMat);
  torso.position.y = 0.29;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Hoodie kangaroo pocket + white drawstrings + draped hood behind neck
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.14, 0.05, 2, 0.02), hoodieMat);
  pocket.position.set(0, 0.18, -0.12);
  torsoGroup.add(pocket);

  for (const dx of [-0.045, 0.045]) {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), accentMat);
    string.position.set(dx, 0.43, -0.13);
    torsoGroup.add(string);
  }

  const hoodFold = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.13, 0.18, 3, 0.05), hoodieMat);
  hoodFold.position.set(0, 0.51, 0.09);
  hoodFold.rotation.x = 0.32;
  torsoGroup.add(hoodFold);

  // Seamlessly connected articulated balancing arms (shoulder sphere -> upper arm -> elbow -> forearm -> hand)
  const buildArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.21, 0.45, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), hoodieMat);
    arm.add(shoulder);

    const upperPivot = new THREE.Group();
    upperPivot.rotation.z = side * 0.88;
    upperPivot.rotation.y = side * -0.18;
    arm.add(upperPivot);

    const upper = new THREE.Mesh(new RoundedBoxGeometry(0.118, 0.27, 0.118, 3, 0.045), hoodieMat);
    upper.position.set(0, -0.125, 0);
    upperPivot.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), hoodieMat);
    elbow.position.set(0, -0.25, 0);
    upperPivot.add(elbow);

    const forePivot = new THREE.Group();
    forePivot.position.set(0, -0.25, 0);
    forePivot.rotation.z = side * 0.24;
    forePivot.rotation.x = side < 0 ? -0.35 : 0.22;
    upperPivot.add(forePivot);

    const fore = new THREE.Mesh(new RoundedBoxGeometry(0.104, 0.25, 0.104, 3, 0.04), hoodieMat);
    fore.position.set(0, -0.115, 0);
    forePivot.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.04, 10), hoodieMat);
    cuff.position.set(0, -0.24, 0);
    forePivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    hand.position.set(0, -0.285, 0);
    forePivot.add(hand);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torsoGroup.add(leftArm, rightArm);

  // Head + Sunglasses + Backwards Baseball Cap (exact cover look!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, -0.02);
  headGroup.rotation.y = -0.34; // Looks straight ahead down the hill!
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), skinMat);
  head.scale.set(0.95, 1.06, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Dark cool sunglasses
  const shades = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.062, 0.06, 2, 0.015), glassMat);
  shades.position.set(0, 0.015, -0.11);
  headGroup.add(shades);

  // Backwards baseball cap crown + brim facing backward (+Z)
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capMat
  );
  capDome.position.set(0, 0.03, 0);
  headGroup.add(capDome);

  const capBrim = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.022, 0.14, 2, 0.01), capMat);
  capBrim.position.set(0, 0.035, 0.155);
  capBrim.rotation.x = 0.12;
  headGroup.add(capBrim);

  return {
    root,
    rig,
    boardGroup,
    rider,
    torsoGroup,
    leftArm,
    rightArm,
    headGroup,
    wheels,
    shadowMesh,
    deckMat,
    wheelMat,
    updateBoardColors(primary, accent, wheelHex) {
      const nextTex = makeDeckTexture(primary, accent);
      if (deckMat.map) deckMat.map.dispose();
      deckMat.map = nextTex;
      deckMat.needsUpdate = true;
      wheelMat.color.set(wheelHex);
    },
  };
}

/**
 * Builds the entire 3D world for the selected track:
 * - Wide ±115m continuous open-world terrain (hills, beaches, dirt shortcuts)
 * - Crisp 4-lane California asphalt road + raised sidewalks
 * - Galvanized guardrails with generous open gaps for riding off-road
 * - Pastel San Francisco Victorian row houses (or beach villas / neon towers / alpine chalets)
 * - Tall curved California palm trees & alpine pines
 * - Sparkling turquoise ocean bay & snow-capped coastal mountains
 * - Orange-and-yellow striped mega ramps, turbo pads, spinning golden coins, and Finish arch
 */
export function buildTrackWorld(layout, { isSoftwareGl = false } = {}) {
  const track = layout.track;
  const trackIdx = track.index;
  const group = new THREE.Group();
  const disposables = [];
  const trackResource = (r) => {
    disposables.push(r);
    return r;
  };

  const sMin = -45;
  const sMax = track.length + 220;

  // 1. Wide Continuous Open-World Terrain Ribbon (±118m wide so player can roam far off-road!)
  const terrainCols = 34;
  const terrainRows = Math.ceil((sMax - sMin) / 7);
  const terrainGeo = trackResource(new THREE.BufferGeometry());
  const tPositions = new Float32Array((terrainCols + 1) * (terrainRows + 1) * 3);
  const tUvs = new Float32Array((terrainCols + 1) * (terrainRows + 1) * 2);
  const tIndices = [];

  // Non-uniform lateral sample offsets: denser near road/sidewalk, sweeping out to ±118m!
  const lateralSamples = [];
  for (let c = 0; c <= terrainCols; c++) {
    const u = (c / terrainCols) * 2 - 1; // -1..1
    const sign = Math.sign(u);
    const mag = Math.abs(u);
    const offset = sign * Math.pow(mag, 1.48) * (EXPLORE_HALF_WIDTH + 24);
    lateralSamples.push(offset);
  }

  let vIdx = 0;
  let uvIdx = 0;
  for (let r = 0; r <= terrainRows; r++) {
    const s = sMin + (r / terrainRows) * (sMax - sMin);
    const cx = roadCenterX(s, trackIdx);
    for (let c = 0; c <= terrainCols; c++) {
      const off = lateralSamples[c];
      const wx = cx + off;
      let wy = groundHeightAt(wx, s, trackIdx);
      // Push terrain slightly beneath asphalt/sidewalk to prevent z-fighting
      if (Math.abs(off) < ROAD_HALF_WIDTH + SIDEWALK_WIDTH - 0.15) {
        wy -= 0.16;
      }
      tPositions[vIdx++] = wx;
      tPositions[vIdx++] = wy;
      tPositions[vIdx++] = -s;

      tUvs[uvIdx++] = (off + 120) / 16;
      tUvs[uvIdx++] = s / 16;
    }
  }
  for (let r = 0; r < terrainRows; r++) {
    for (let c = 0; c < terrainCols; c++) {
      const a = r * (terrainCols + 1) + c;
      const b = a + 1;
      const d = a + (terrainCols + 1);
      const e = d + 1;
      tIndices.push(a, b, d, b, e, d);
    }
  }
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(tPositions, 3));
  terrainGeo.setAttribute('uv', new THREE.BufferAttribute(tUvs, 2));
  terrainGeo.setIndex(tIndices);
  terrainGeo.computeVertexNormals();

  const terrainTex = trackResource(makeTerrainTexture(track));
  const terrainMat = trackResource(new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.92,
    metalness: 0.02,
  }));
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Crisp 4-Lane California Asphalt Road Mesh
  const roadRows = Math.ceil((sMax - sMin) / 4);
  const roadGeo = trackResource(new THREE.BufferGeometry());
  const rPos = new Float32Array((roadRows + 1) * 2 * 3);
  const rUv = new Float32Array((roadRows + 1) * 2 * 2);
  const rIdx = [];
  for (let r = 0; r <= roadRows; r++) {
    const s = sMin + (r / roadRows) * (sMax - sMin);
    const cx = roadCenterX(s, trackIdx);
    const ry = roadElevationY(s, trackIdx);
    for (let side = 0; side < 2; side++) {
      const sx = side === 0 ? -ROAD_HALF_WIDTH : ROAD_HALF_WIDTH;
      const i = r * 2 + side;
      rPos[i * 3] = cx + sx;
      rPos[i * 3 + 1] = ry + 0.04;
      rPos[i * 3 + 2] = -s;
      rUv[i * 2] = side;
      rUv[i * 2 + 1] = s / 18;
    }
    if (r < roadRows) {
      const a = r * 2;
      rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  roadGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  roadGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
  roadGeo.setIndex(rIdx);
  roadGeo.computeVertexNormals();

  const { map: asphaltMap, bumpMap: asphaltBump } = makeAsphaltTextures(track);
  trackResource(asphaltMap);
  trackResource(asphaltBump);
  const roadMat = trackResource(new THREE.MeshStandardMaterial({
    map: asphaltMap,
    bumpMap: asphaltBump,
    bumpScale: 0.05,
    roughness: track.isNight ? 0.55 : 0.78,
    metalness: track.isNight ? 0.16 : 0.05,
  }));
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 3. Raised Sidewalks on Both Sides of Road
  const swTex = trackResource(makeSidewalkTexture());
  const swMat = trackResource(new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.85 }));
  for (const sideSign of [-1, 1]) {
    const swGeo = trackResource(new THREE.BufferGeometry());
    const swPos = new Float32Array((roadRows + 1) * 2 * 3);
    const swUv = new Float32Array((roadRows + 1) * 2 * 2);
    const swIdx = [];
    const innerOff = sideSign * ROAD_HALF_WIDTH;
    const outerOff = sideSign * (ROAD_HALF_WIDTH + SIDEWALK_WIDTH);
    for (let r = 0; r <= roadRows; r++) {
      const s = sMin + (r / roadRows) * (sMax - sMin);
      const cx = roadCenterX(s, trackIdx);
      const ry = roadElevationY(s, trackIdx);
      const aX = sideSign > 0 ? cx + innerOff : cx + outerOff;
      const bX = sideSign > 0 ? cx + outerOff : cx + innerOff;
      const i = r * 2;
      swPos[i * 3] = aX;
      swPos[i * 3 + 1] = ry + 0.19;
      swPos[i * 3 + 2] = -s;
      swPos[(i + 1) * 3] = bX;
      swPos[(i + 1) * 3 + 1] = ry + 0.19;
      swPos[(i + 1) * 3 + 2] = -s;
      swUv[i * 2] = 0;
      swUv[i * 2 + 1] = s / 6;
      swUv[(i + 1) * 2] = 1;
      swUv[(i + 1) * 2 + 1] = s / 6;
      if (r < roadRows) {
        swIdx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
    swGeo.setAttribute('position', new THREE.BufferAttribute(swPos, 3));
    swGeo.setAttribute('uv', new THREE.BufferAttribute(swUv, 2));
    swGeo.setIndex(swIdx);
    swGeo.computeVertexNormals();
    const swMesh = new THREE.Mesh(swGeo, swMat);
    swMesh.receiveShadow = true;
    group.add(swMesh);
  }

  // 4. Off-Road Dirt Shortcut Trails (clearly visible scenic trails branching off the asphalt!)
  const dirtMat = trackResource(new THREE.MeshStandardMaterial({
    color: track.dirtColor,
    roughness: 0.94,
  }));
  const scGeoPos = [];
  const scIdx = [];
  let scVert = 0;
  for (let s = 20; s < track.length - 40; s += 5) {
    const offA = getShortcutOffsetAt(s, trackIdx);
    const offB = getShortcutOffsetAt(s + 5, trackIdx);
    if (offA === null || offB === null) continue;
    const cxA = roadCenterX(s, trackIdx) + offA;
    const cxB = roadCenterX(s + 5, trackIdx) + offB;
    const halfW = 3.6;
    const yA1 = groundHeightAt(cxA - halfW, s, trackIdx) + 0.10;
    const yA2 = groundHeightAt(cxA + halfW, s, trackIdx) + 0.10;
    const yB1 = groundHeightAt(cxB - halfW, s + 5, trackIdx) + 0.10;
    const yB2 = groundHeightAt(cxB + halfW, s + 5, trackIdx) + 0.10;
    scGeoPos.push(
      cxA - halfW, yA1, -s,
      cxA + halfW, yA2, -s,
      cxB - halfW, yB1, -(s + 5),
      cxB + halfW, yB2, -(s + 5)
    );
    scIdx.push(scVert, scVert + 1, scVert + 2, scVert + 1, scVert + 3, scVert + 2);
    scVert += 4;
  }
  if (scGeoPos.length > 0) {
    const scGeo = trackResource(new THREE.BufferGeometry());
    scGeo.setAttribute('position', new THREE.Float32BufferAttribute(scGeoPos, 3));
    scGeo.setIndex(scIdx);
    scGeo.computeVertexNormals();
    group.add(new THREE.Mesh(scGeo, dirtMat));
  }

  // 5. Galvanized Steel Roadside Guardrails (InstancedMesh — with wide open off-road gaps!)
  const railMat = trackResource(new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    metalness: 0.72,
    roughness: 0.34,
  }));
  const postMat = trackResource(new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    metalness: 0.6,
    roughness: 0.45,
  }));
  const railTransforms = [];
  const dummy = new THREE.Object3D();
  const railStep = 5.0;
  for (let s = 26; s < track.length + 30; s += railStep) {
    for (const side of [-1, 1]) {
      if (!hasGuardrailAt(s, side, trackIdx)) continue;
      const cx0 = roadCenterX(s, trackIdx);
      const cx1 = roadCenterX(s + railStep, trackIdx);
      const y0 = roadElevationY(s, trackIdx) + 0.20;
      const y1 = roadElevationY(s + railStep, trackIdx) + 0.20;
      const mx = (cx0 + cx1) * 0.5 + side * (ROAD_HALF_WIDTH + 0.35);
      const my = (y0 + y1) * 0.5;
      const mz = -(s + railStep * 0.5);
      const yaw = Math.atan2(cx1 - cx0, railStep);
      const pitch = Math.atan2(y1 - y0, railStep);
      railTransforms.push({ mx, my, mz, yaw, pitch });
    }
  }
  if (railTransforms.length > 0) {
    const beamGeo = trackResource(new THREE.BoxGeometry(0.14, 0.28, railStep + 0.15));
    const postGeo = trackResource(new THREE.BoxGeometry(0.12, 0.76, 0.12));
    const beamInst = new THREE.InstancedMesh(beamGeo, railMat, railTransforms.length);
    const postInst = new THREE.InstancedMesh(postGeo, postMat, railTransforms.length);
    railTransforms.forEach((rt, idx) => {
      dummy.position.set(rt.mx, rt.my + 0.58, rt.mz);
      dummy.rotation.set(rt.pitch, -rt.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beamInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(rt.mx, rt.my + 0.36, rt.mz);
      dummy.rotation.set(0, -rt.yaw, 0);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
    });
    group.add(beamInst, postInst);
  }

  // 6. Pastel San Francisco Victorian Row Houses / Beach Villas / Neon Towers / Alpine Chalets
  const rng = createRng((trackIdx + 7) * 53119);
  const pastelColors = track.isNight
    ? ['#1e293b', '#273549', '#312e81', '#1e3a5f', '#2e1f47', '#1f2937']
    : track.biome === 'sunset'
      ? ['#e8b384', '#d8956c', '#f0cba8', '#c97b5d', '#e5c199', '#d2a27d']
      : track.biome === 'alpine'
        ? ['#d8b992', '#f3e7d3', '#c89b6d', '#e8d8c2', '#b9895b', '#f0e2ce']
        : ['#a8e0c6', '#f5b79c', '#f7ead0', '#b5daf2', '#f8df8d', '#d9c8eb'];

  const facadeMats = (track.houseDensity ? pastelColors : []).map((hex) => {
    const tex = trackResource(makeVictorianFacadeTexture(hex, track.isNight ? '#38bdf8' : '#ffffff', track.isNight));
    return trackResource(new THREE.MeshStandardMaterial({
      map: tex,
      roughness: track.isNight ? 0.45 : 0.75,
      emissive: track.isNight ? new THREE.Color(0x1b264f) : new THREE.Color(0x000000),
      emissiveIntensity: track.isNight ? 0.45 : 0,
    }));
  });
  const roofMat = trackResource(new THREE.MeshStandardMaterial({
    color: track.isNight ? 0x111827 : track.biome === 'alpine' ? 0x7c2d12 : 0x5c6b7a,
    roughness: 0.72,
  }));
  const trimMat = trackResource(new THREE.MeshStandardMaterial({
    color: track.isNight ? 0x38bdf8 : 0xf8fafc,
    roughness: 0.5,
  }));

  const houseBoxes = []; // For soft collision avoidance when riding off-road between houses!
  const houseStep = track.houseDensity > 0.8 ? 16 : 26;
  const maxHouses = isSoftwareGl ? 130 : 210;
  let houseCount = 0;

  for (let s = 12; s < track.length + 60 && houseCount < maxHouses; s += houseStep) {
    for (const side of [-1, 1]) {
      // Leave wide scenic bays & alleys so you can always see the ocean & ride behind houses!
      if (rng() > track.houseDensity * 0.78) continue;
      // On Beach track, keep right side mostly open for sandy oceanfront beach!
      if (track.biome === 'beach' && side > 0 && rng() < 0.78) continue;

      const sc = getShortcutOffsetAt(s, trackIdx);
      const baseDist = ROAD_HALF_WIDTH + SIDEWALK_WIDTH + 6.5 + rng() * 18;
      const off = side * baseDist;
      if (sc !== null && Math.abs(off - sc) < 10) continue; // Never block dirt shortcuts

      const cx = roadCenterX(s, trackIdx) + off;
      const gy = groundHeightAt(cx, s, trackIdx);

      const hw = 7.4 + rng() * 3.2;
      const hd = 8.4 + rng() * 3.8;
      const hh = track.isNight ? 18 + rng() * 24 : 9.5 + rng() * 7.0;

      const hGroup = new THREE.Group();
      hGroup.position.set(cx, gy - 0.6, -s);
      const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      hGroup.rotation.y = yaw + (rng() - 0.5) * 0.12;

      const matChoice = facadeMats[Math.floor(rng() * facadeMats.length)];
      const body = new THREE.Mesh(new THREE.BoxGeometry(hd, hh, hw), matChoice);
      body.position.y = hh * 0.5;
      body.castShadow = !isSoftwareGl;
      body.receiveShadow = true;
      hGroup.add(body);

      // Authentic San Francisco protruding Victorian bay window + entry steps facing the street
      if (!track.isNight && track.biome !== 'alpine') {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(1.15, hh * 0.68, hw * 0.48), matChoice);
        bay.position.set(hd * 0.5 + 0.45, hh * 0.54, hw * 0.14);
        hGroup.add(bay);
        const steps = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 2.2), trimMat);
        steps.position.set(hd * 0.5 + 0.5, 0.5, -hw * 0.22);
        hGroup.add(steps);
      }

      // Victorian cornice & pitched roof (or glowing neon rooftop trim on Night track)
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(hd + 0.55, 0.58, hw + 0.55), trimMat);
      cornice.position.y = hh + 0.18;
      hGroup.add(cornice);

      if (!track.isNight) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hw, hd) * 0.68, 3.4, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = hh + 1.95;
        hGroup.add(roof);
      }

      group.add(hGroup);
      houseBoxes.push({ x: cx, s, halfW: hw * 0.54, halfD: hd * 0.54 });
      houseCount++;
    }
  }

  // 7. Tall California Palm Trees & Alpine Pines (InstancedMesh for buttery framerate!)
  const palmPositions = [];
  const pinePositions = [];
  const treeLimit = isSoftwareGl ? 170 : 320;
  for (let s = 8; s < track.length + 80 && (palmPositions.length + pinePositions.length) < treeLimit; s += 9.5) {
    for (const side of [-1, 1]) {
      if (track.palmDensity > 0 && rng() < track.palmDensity * 0.62) {
        const off = side * (ROAD_HALF_WIDTH + SIDEWALK_WIDTH + 1.8 + rng() * 58);
        const wx = roadCenterX(s, trackIdx) + off;
        // Skip if colliding with a house
        if (!houseBoxes.some((b) => Math.abs(b.x - wx) < b.halfW + 2.5 && Math.abs(b.s - s) < b.halfD + 2.5)) {
          const sc = getShortcutOffsetAt(s, trackIdx);
          if (sc === null || Math.abs(off - sc) > 5.2) {
            palmPositions.push({
              x: wx,
              y: groundHeightAt(wx, s, trackIdx),
              z: -s,
              scale: 0.85 + rng() * 0.65,
              rot: rng() * Math.PI * 2,
            });
          }
        }
      }
      if (track.pineDensity > 0 && rng() < track.pineDensity * 0.58) {
        const off = side * (ROAD_HALF_WIDTH + SIDEWALK_WIDTH + 4.5 + rng() * 68);
        const wx = roadCenterX(s, trackIdx) + off;
        if (!houseBoxes.some((b) => Math.abs(b.x - wx) < b.halfW + 2.5 && Math.abs(b.s - s) < b.halfD + 2.5)) {
          const sc = getShortcutOffsetAt(s, trackIdx);
          if (sc === null || Math.abs(off - sc) > 5.2) {
            pinePositions.push({
              x: wx,
              y: groundHeightAt(wx, s, trackIdx),
              z: -s,
              scale: 0.9 + rng() * 0.8,
              rot: rng() * Math.PI * 2,
            });
          }
        }
      }
    }
  }

  // Render Lush California Palm Trees with arched drooping multi-layer fronds!
  if (palmPositions.length > 0) {
    const trunkMat = trackResource(new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.9 }));
    const frondMat = trackResource(new THREE.MeshStandardMaterial({
      color: track.isNight ? 0x1e5645 : 0x359c44,
      roughness: 0.70,
      side: THREE.DoubleSide,
    }));
    const trunkGeo = trackResource(new THREE.CylinderGeometry(0.19, 0.36, 9.8, 7));
    trunkGeo.translate(0, 4.9, 0);

    // Curved arched palm frond geometry (droops naturally at the tip like real California palms!)
    const frondGeo = trackResource(new THREE.PlaneGeometry(1.15, 4.6, 2, 5));
    const fPos = frondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const yNorm = (fPos.getY(i) + 2.3) / 4.6; // 0 at stem -> 1 at tip
      const taper = Math.sin(yNorm * Math.PI);
      fPos.setX(i, fPos.getX(i) * (0.25 + taper * 0.95));
      // After rotateX(+PI/2), local -Z maps to +Y (up) and +Z maps to -Y (down droop)
      const droopZ = -Math.sin(yNorm * Math.PI * 0.78) * 0.75 + Math.pow(yNorm, 2.0) * 1.65;
      fPos.setZ(i, droopZ);
    }
    frondGeo.rotateX(Math.PI * 0.5);
    frondGeo.translate(0, 0, 2.15);
    frondGeo.computeVertexNormals();

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
    const frondCount = 9;
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmPositions.length * frondCount);

    let fi = 0;
    palmPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.3, p.z);
      dummy.rotation.set(0.09, p.rot, 0.05);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      const topY = p.y - 0.3 + 9.5 * p.scale;
      const topX = p.x + Math.sin(p.rot) * 0.45 * p.scale;
      const topZ = p.z + Math.cos(p.rot) * 0.45 * p.scale;
      for (let f = 0; f < frondCount; f++) {
        const isUpper = f < 4;
        dummy.position.set(topX, topY + (isUpper ? 0.25 * p.scale : 0), topZ);
        const yaw = p.rot + (f / frondCount) * Math.PI * 2 + (isUpper ? 0.35 : 0);
        const pitch = isUpper ? -0.35 : 0.14;
        dummy.rotation.set(pitch, yaw, 0);
        dummy.scale.setScalar(p.scale * (isUpper ? 0.82 : 1.05));
        dummy.updateMatrix();
        frondInst.setMatrixAt(fi++, dummy.matrix);
      }
    });
    group.add(trunkInst, frondInst);
  }

  // Render Alpine Pines
  if (pinePositions.length > 0) {
    const pTrunkMat = trackResource(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 }));
    const pLeafMat = trackResource(new THREE.MeshStandardMaterial({ color: 0x26633b, roughness: 0.85 }));
    const pTrunkGeo = trackResource(new THREE.CylinderGeometry(0.24, 0.42, 3.2, 6));
    pTrunkGeo.translate(0, 1.6, 0);
    const pCone1 = trackResource(new THREE.ConeGeometry(2.6, 5.4, 7));
    pCone1.translate(0, 5.2, 0);
    const pCone2 = trackResource(new THREE.ConeGeometry(1.85, 4.4, 7));
    pCone2.translate(0, 8.2, 0);

    const tInst = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, pinePositions.length);
    const c1Inst = new THREE.InstancedMesh(pCone1, pLeafMat, pinePositions.length);
    const c2Inst = new THREE.InstancedMesh(pCone2, pLeafMat, pinePositions.length);
    pinePositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.25, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      tInst.setMatrixAt(idx, dummy.matrix);
      c1Inst.setMatrixAt(idx, dummy.matrix);
      c2Inst.setMatrixAt(idx, dummy.matrix);
    });
    group.add(tInst, c1Inst, c2Inst);
  }

  // 8. Panoramic Ocean Bay & Snow-Capped Coastal Mountain Horizon (anchored in world-backdrop group!)
  // Follows player camera longitudinally so the shimmering turquoise bay & snow-dusted peaks
  // ALWAYS frame the downhill vista just like /covers/skate-rush.jpg!
  const horizonGroup = new THREE.Group();
  const waterTex = trackResource(makeWaterTexture(track));
  waterTex.repeat.set(10, 10);
  const waterMat = trackResource(new THREE.MeshStandardMaterial({
    map: waterTex,
    roughness: 0.22,
    metalness: 0.25,
    fog: false,
  }));
  // The shoreline follows the downhill terrain, beyond the free-roam limit.
  if (['cape', 'beach', 'bay'].includes(track.biome)) {
    const positions = [], uv = [], indices = [];
    for (let r = 0; r <= terrainRows; r++) {
      const s = sMin + (r / terrainRows) * (sMax - sMin);
      const cx = roadCenterX(s, trackIdx);
      const shore = 101 + 4 * Math.sin(s * .035);
      const height = groundHeightAt(cx + shore, s, trackIdx) + .13;
      positions.push(cx + shore, height, -s, cx + 600, height, -s);
      uv.push(0, s / 680, .78, s / 680);
      const k = r * 2;
      if (r) indices.push(k-2, k-1, k, k-1, k+1, k);
    }
    const sea = new THREE.BufferGeometry();
    sea.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    sea.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sea.setIndex(indices);
    sea.computeVertexNormals();
    group.add(new THREE.Mesh(sea, new THREE.MeshStandardMaterial({map:waterTex, roughness:.32})));
  }
  const bayGeo = trackResource(new THREE.PlaneGeometry(2400, 1100));
  const bayMesh = new THREE.Mesh(bayGeo, waterMat);
  bayMesh.rotation.x = -Math.PI / 2;
  bayMesh.position.set(0, -82, -720);
  horizonGroup.add(bayMesh);

  addHorizon(horizonGroup, track, createRng(4021 + trackIdx));
  const animate = buildScenery(group, layout, createRng(6641 + trackIdx));
  group.add(horizonGroup);

  // 9. Sky Dome & Radiant Sun Sprite
  const skyTex = trackResource(makeSkyTexture(track));
  const skyMat = trackResource(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  const skyDome = new THREE.Mesh(trackResource(new THREE.SphereGeometry(1400, 24, 16)), skyMat);
  skyDome.renderOrder = -100;
  group.add(skyDome);

  const sunTex = trackResource(makeSunSpriteTexture(track.sunColor));
  const sunSprite = new THREE.Sprite(trackResource(new THREE.SpriteMaterial({
    map: sunTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  })));
  sunSprite.scale.set(170, 170, 1);
  group.add(sunSprite);

  // 10. Orange-and-Yellow Striped Mega Launch Ramps (signature cover feature!)
  const rampTex = trackResource(makeRampTexture());
  const rampTopMat = trackResource(new THREE.MeshStandardMaterial({
    map: rampTex,
    roughness: 0.35,
    metalness: 0.12,
  }));
  const rampSideMat = trackResource(new THREE.MeshStandardMaterial({ color: 0xe85d04, roughness: 0.48, metalness: 0.25 }));

  for (const ramp of layout.ramps) {
    const cx = roadCenterX(ramp.s, trackIdx) + ramp.offset;
    const gy = groundHeightAt(cx, ramp.s, trackIdx);
    const yaw = Math.atan2(
      roadCenterX(ramp.s + 3, trackIdx) - roadCenterX(ramp.s - 3, trackIdx),
      6
    );

    const rGroup = new THREE.Group();
    rGroup.position.set(cx, gy, -ramp.s);
    rGroup.rotation.y = -yaw;

    // Wedge prism shape: low entry at +Z (towards player), high launch lip at -Z (downhill!)
    const shape = new THREE.Shape();
    shape.moveTo(-ramp.length * 0.5, 0);
    shape.lineTo(ramp.length * 0.5, 0);
    shape.lineTo(ramp.length * 0.5, ramp.height);
    shape.closePath();

    const extrudeGeo = trackResource(new THREE.ExtrudeGeometry(shape, {
      depth: ramp.width,
      bevelEnabled: false,
    }));
    extrudeGeo.center();
    // Orient wedge so low end is +Z and high lip is -Z
    extrudeGeo.rotateY(Math.PI / 2);
    const wedge = new THREE.Mesh(extrudeGeo, rampSideMat);
    wedge.position.y = ramp.height * 0.5;
    wedge.castShadow = !isSoftwareGl;
    rGroup.add(wedge);

    // Striped top launch surface aligned cleanly along the ramp slope
    const slopeLen = Math.hypot(ramp.length, ramp.height);
    const slopeAngle = Math.atan2(ramp.height, ramp.length);
    const topDeck = new THREE.Mesh(new THREE.PlaneGeometry(ramp.width * 0.98, slopeLen), rampTopMat);
    topDeck.rotation.x = -Math.PI / 2 + slopeAngle;
    topDeck.position.set(0, ramp.height * 0.5 + 0.05, 0);
    rGroup.add(topDeck);

    // Side safety rails on the ramp
    for (const sx of [-ramp.width * 0.49, ramp.width * 0.49]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, slopeLen), rampSideMat);
      lip.position.set(sx, ramp.height * 0.5 + 0.14, 0);
      lip.rotation.x = slopeAngle;
      rGroup.add(lip);
    }

    group.add(rGroup);
  }

  // 11. Glowing Turbo Boost Pads
  const turboTex = trackResource(makeTurboPadTexture());
  const turboMat = trackResource(new THREE.MeshStandardMaterial({
    map: turboTex,
    emissive: 0x00d2d3,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  }));
  for (const pad of layout.turboPads) {
    const cx = roadCenterX(pad.s, trackIdx) + pad.offset;
    const gy = groundHeightAt(cx, pad.s, trackIdx);
    const yaw = Math.atan2(
      roadCenterX(pad.s + 2, trackIdx) - roadCenterX(pad.s - 2, trackIdx),
      4
    );
    const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(pad.width, pad.length), turboMat);
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.rotation.z = yaw;
    pMesh.position.set(cx, gy + 0.09, -pad.s);
    group.add(pMesh);
  }

  // 12. Spinning 3D Golden Coins (InstancedMesh for crisp shimmering arcs above every ramp!)
  const coinGeo = trackResource(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 16));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = trackResource(new THREE.MeshStandardMaterial({
    color: 0xffd12e,
    emissive: 0xff9900,
    emissiveIntensity: 0.35,
    metalness: 0.85,
    roughness: 0.18,
  }));
  const coinInst = new THREE.InstancedMesh(coinGeo, coinMat, layout.coins.length);
  const coinPositions = layout.coins.map((c) => {
    const wx = roadCenterX(c.s, trackIdx) + c.offset;
    const wy = groundHeightAt(wx, c.s, trackIdx) + c.extraY;
    return { x: wx, y: wy, z: -c.s };
  });
  coinPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, idx * 0.4, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coinInst.setMatrixAt(idx, dummy.matrix);
  });
  group.add(coinInst);

  // 13. Finish Line Archway
  const finS = track.length;
  const finX = roadCenterX(finS, trackIdx);
  const finY = roadElevationY(finS, trackIdx);
  const finGroup = new THREE.Group();
  finGroup.position.set(finX, finY, -finS);

  const pillarMat = trackResource(new THREE.MeshStandardMaterial({ color: 0xff6b00, roughness: 0.35, metalness: 0.3 }));
  for (const sx of [-ROAD_HALF_WIDTH - 0.8, ROAD_HALF_WIDTH + 0.8]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9.5, 12), pillarMat);
    pillar.position.set(sx, 4.75, 0);
    finGroup.add(pillar);
  }
  const bannerTex = trackResource(makeFinishBannerTexture());
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 2.4, 2.5, 0.6),
    trackResource(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.35 }))
  );
  banner.position.set(0, 8.6, 0);
  finGroup.add(banner);
  group.add(finGroup);

  const roadside = group.children.filter(o => (o.isGroup || o.isMesh) && !o.isInstancedMesh && o.position.z < -10);
  function updateScenery(s, dt, camera) {
    const far = s + track.fogFar;
    for (const o of roadside) o.visible = -o.position.z > s - 48 && -o.position.z < far;
    animate(s, dt, camera);
  }

  return {
    group,
    updateScenery,
    skyDome,
    sunSprite,
    horizonGroup,
    bayMesh,
    waterTex,
    coinInst,
    coinPositions,
    houseBoxes,
    dispose() {
      const resources = new Set(disposables);
      group.traverse(o => {
        if (o.isInstancedMesh) resources.add(o);
        if (!o.isSprite && o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
        if (o.material?.map) resources.add(o.material.map);
      });
      for (const r of resources) {
        if (r && typeof r.dispose === 'function') r.dispose();
      }
    },
  };
}
