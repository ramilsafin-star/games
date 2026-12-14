import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import { cloneProp, cloneSkinnedCharacter } from './assets.js?v=owned261214a';

const SKATER_MODELS = [
  'skater_casual_boy',
  'skater_punk_boy',
  'skater_casual_girl',
  'skater_beach_boy',
];

const _eul = new T.Euler(0, 0, 0, 'YXZ');
const _qChar = new T.Quaternion();
const _qTmp = new T.Quaternion();

function normBoneKey(name) {
  return String(name || '').replace(/[._\s]/g, '').toLowerCase();
}

/**
 * Bind a Quaternius rigged character bone for exact character-space rotations
 * regardless of FBX/Blender local bone roll or Three.js GLTFLoader dot-stripping:
 *   qLocal = invParentRest * Q_char * parentRest * qRest
 */
function captureBoneRest(modelRoot, boneNames) {
  modelRoot.updateMatrixWorld(true);
  const byName = new Map();
  modelRoot.traverse((obj) => {
    if (obj.isBone) byName.set(normBoneKey(obj.name), obj);
  });

  const rig = {};
  for (const name of boneNames) {
    const bone = byName.get(normBoneKey(name));
    if (!bone || !bone.parent) continue;
    const parentRest = new T.Quaternion();
    bone.parent.getWorldQuaternion(parentRest);
    rig[name] = {
      bone,
      restQ: bone.quaternion.clone(),
      parentRest,
      invParentRest: parentRest.clone().invert(),
    };
  }
  return rig;
}

function setBoneCharRot(entry, rx, ry, rz) {
  if (!entry) return;
  _eul.set(rx, ry, rz, 'YXZ');
  _qChar.setFromEuler(_eul);
  _qTmp.copy(entry.invParentRest).multiply(_qChar).multiply(entry.parentRest).multiply(entry.restQ);
  entry.bone.quaternion.copy(_qTmp);
}

/**
 * Recolor clothing materials on a cloned Quaternius human while preserving natural Skin, Eyes, Eyebrows & Hair!
 */
function tailorFabric(mat, denim) {
  mat.roughness=denim?.92:.88;
  mat.metalness=0;
  mat.customProgramCacheKey=()=>denim?'downhill-denim-v1':'downhill-fleece-v1';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vTailorRest;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTailorRest=position*100.0;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vTailorRest;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 cloth=vTailorRest;
        float rip=sin(cloth.z*28.0+cloth.y*11.0+sin(cloth.x*20.)*2.7);
        float fine=sin((cloth.x+cloth.y)*277.0+cloth.z*242.0);
        fine*=1.0-smoothstep(.15,.55,length(fwidth(cloth))*145.0);
        ${denim?`
          float cuff=smoothstep(.128,.151,cloth.z)*(1.0-smoothstep(.171,.195,cloth.z));
          float faded=(.52+.48*cos(cloth.x*32.+sin(cloth.z*5.)*1.6))*smoothstep(-.046,.10,-cloth.y);
          float seam=(1.0-smoothstep(.002,.009,abs(abs(cloth.x)-.157)))*smoothstep(.20,.64,cloth.z);
          diffuseColor.rgb*=.89 + .12*faded + .075*rip + .055*fine - .16*cuff + .12*seam;
        `:`
          float fold=cos(cloth.z*25.5+cloth.x*9.5+sin(cloth.y*17.));
          diffuseColor.rgb*=.94+.07*fold+.05*rip+.05*fine;
        `}`);
  };
}
function widenLowerDenim(mesh) {
  mesh.geometry=mesh.geometry.clone();
  const p=mesh.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const taper=T.MathUtils.smoothstep(z,.00125,.00200)*
      (1-T.MathUtils.smoothstep(z,.00580,.00643));
    // Use one radial displacement for matching boundary vertices, even when the
    // low-poly source splits them by normal or UV at its facet edges.
    const ax=x-Math.sign(x)*.00101, ay=y+.00060;
    const ring=Math.max(.00021,Math.hypot(ax,ay));
    const extra=taper*(.000104+.000020*Math.cos(z*6300+x*1700));
    p.setX(i,x+ax/ring*extra);p.setY(i,y+ay/ring*extra);
  }
  p.needsUpdate=true;
}

function styleCharacterMaterials(root, outfitSpec, isPlayer) {
  const hoodieCol = new T.Color(outfitSpec.hoodie || '#ff4757');
  const pantsCol = new T.Color(outfitSpec.pants || '#1d4ed8');
  const shoeCol = new T.Color(outfitSpec.shoeColor || outfitSpec.hoodie || '#ef4444');
  const hairCol = outfitSpec.hair ? new T.Color(outfitSpec.hair) : null;
  const coverKit=isPlayer && outfitSpec.id==='street' && outfitSpec.modelKey==='skater_casual_boy';
  const blueDenim=new T.Color('#24354c'), darkShoe=new T.Color('#222731');

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false; // Prevents SkinnedMesh popping at camera edges!

    const meshName = obj.name || '';
    const isBody = /Body/i.test(meshName);
    const isLegs = /Legs/i.test(meshName);
    const isFeet = /Feet/i.test(meshName);
    const isHead = /Head/i.test(meshName);

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = srcMats.map((m) => {
      if (!m) return m;
      const mat = m.clone();
      const mn = mat.name || '';
      if ('envMapIntensity' in mat) mat.envMapIntensity = 0.25;
      if ('roughness' in mat) mat.roughness = Math.max(0.55, mat.roughness ?? 0.65);

      const isKeepNatural = /Skin|Eye|Eyebrow|White|Earring/i.test(mn);
      if (coverKit && isLegs) {
        // This rig models the lower leg as a separate skinned primitive. Keep its bone
        // weights; widen that section slightly so it reads as the same denim as the thigh.
        if (/Skin/i.test(mn) && srcMats.length===1) widenLowerDenim(obj);
        mat.color.copy(blueDenim);
        mat.name='Downhill denim';
        tailorFabric(mat,true);
      } else if (isBody && !isKeepNatural) {
        mat.color.copy(hoodieCol);
        if(coverKit)tailorFabric(mat,false);
      } else if (isLegs && !isKeepNatural) {
        mat.color.copy(pantsCol);
      } else if (isFeet && !isKeepNatural) {
        mat.color.copy(coverKit?darkShoe:shoeCol);
      } else if (isHead && /Hair/i.test(mn) && hairCol && outfitSpec.recolorHair) {
        mat.color.copy(hairCol);
      }
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
  });
}

// Carved cloth five-panel cap for the default downhill hoodie. It follows
// the rigged head, including head turns and the original wipeout animation.
function fitDownhillCap(charRoot, headBone) {
  let headMesh;
  charRoot.traverse((o)=>{if(o.isMesh && /casual.head/i.test(o.name))headMesh=o;});
  if(!headMesh || !headBone)return;
  charRoot.updateMatrixWorld(true);
  const fit=new T.Box3().setFromObject(headMesh,true);
  const c=fit.getCenter(new T.Vector3()), size=fit.getSize(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<.15||size.y>.5)return;
  const cap=new T.Group();cap.name="Dark cloth downhill cap";
  cap.position.set(c.x,fit.min.y+size.y*.744,c.z-size.z*.045);
  const width=size.x*.59, depth=size.z*.572, crown=size.y*.38;
  const fabric=new T.MeshStandardMaterial({color:"#20232d",roughness:.89,envMapIntensity:.22});
  const bound=new T.MeshStandardMaterial({color:"#13151d",roughness:.90,envMapIntensity:.16});
  const thread=new T.MeshStandardMaterial({color:"#3b3b40",roughness:.84});
  const bowlGeo=new T.SphereGeometry(1,28,12,0,Math.PI*2,0,Math.PI/2+.065);
  const bowl=new T.Mesh(bowlGeo,fabric);
  bowl.scale.set(width,crown,depth);bowl.castShadow=true;cap.add(bowl);
  const ring=new T.Mesh(new T.TorusGeometry(1,.038,7,30),bound);
  ring.rotation.x=Math.PI/2;ring.scale.set(width,depth,crown);ring.position.y=-.006;cap.add(ring);
  const verts=[],id=[];
  const sides=24;
  for(let i=0;i<=sides;i++){
    const u=i/sides*2-1;
    const lip=Math.sqrt(1-u*u), x=u*width*.97;
    const across=-(Math.abs(u)**2)*crown*.26;
    for(const reach of [0,1]){
      const z=depth*(.65+.27*lip+(.45+.38*lip)*reach);
      const y=across-crown*(.06+.20*reach);
      verts.push(x*(1+reach*.11),y,z);
    }
    if(i>0){const k=i*2; id.push(k-2,k-1,k,k-1,k+1,k);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));geo.setIndex(id);geo.computeVertexNormals();
  const brim=new T.Mesh(geo,new T.MeshStandardMaterial({color:"#181a24",roughness:.91,side:T.DoubleSide}));
  brim.castShadow=true;cap.add(brim);
  for(const a of [-1.03,1.03,2.4,-2.4]){
    const points=[];
    for(let i=0;i<=12;i++){
      const b=(.16+i*.106),x=width*Math.sin(b)*Math.sin(a),z=depth*Math.sin(b)*Math.cos(a);
      points.push(new T.Vector3(x,crown*Math.cos(b),z).multiplyScalar(1.013));
    }
    const seam=new T.TubeGeometry(new T.CatmullRomCurve3(points),12,crown*.015,5,false);
    cap.add(new T.Mesh(seam,thread));
  }
  const button=new T.Mesh(new T.SphereGeometry(crown*.069,10,7),thread);
  button.position.y=crown*1.012;cap.add(button);
  headBone.attach(cap);
}

function buildFallbackBoard(boardSpec) {
  const g = new T.Group();
  const deck = new T.Mesh(
    new T.BoxGeometry(0.38, 0.04, 1.15),
    new T.MeshStandardMaterial({ color: boardSpec.primary || '#ff5722', roughness: 0.45 }),
  );
  deck.position.y = 0.14;
  deck.castShadow = true;
  g.add(deck);
  return g;
}

export function createSkaterModel(boardSpec, outfitSpec, { isPlayer = false } = {}) {
  const root = new T.Group();
  // Make the player's hero skater noticeably larger & easier to spot than rivals (like the original)!
  const heroScale = isPlayer ? 1.24 : 0.98;
  root.scale.setScalar(heroScale);

  // --- 1. AUTHENTIC KENNEY CC0 3D SKATEBOARD ---
  const boardGroup = new T.Group();
  root.add(boardGroup);

  const skateMesh = cloneProp('skateboard') || buildFallbackBoard(boardSpec);
  // Scale authentic skateboard cleanly for a 1.78m human skater (~1.16m long, 0.44m wide)
  skateMesh.scale.set(1.12, 1.05, 1.2);
  // Subtle deck tint matching the player's selected board theme!
  const deckAccent = new T.Color(boardSpec.primary || '#ff5722');
  const boardLight = new T.Color('#ffffff').lerp(deckAccent, 0.35);
  skateMesh.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      o.material.color.multiply(boardLight);
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  boardGroup.add(skateMesh);

  // Subtle glowing underglow rim on Neon/Gold boards
  if (boardSpec.id === 'cyber' || boardSpec.id === 'gold') {
    const glowBar = new T.Mesh(
      new T.BoxGeometry(0.28, 0.025, 0.82),
      new T.MeshBasicMaterial({ color: boardSpec.wheelColor || '#00f5ff' }),
    );
    glowBar.position.set(0, 0.13, 0);
    boardGroup.add(glowBar);
  }

  // Turbo jet flames behind rear tail (visible during Nitro)
  const flameMat = new T.MeshBasicMaterial({
    color: boardSpec.trailColor || '#38f9d7',
    transparent: true,
    opacity: 0.88,
  });
  const flameCoreMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 });
  const nitroFlames = new T.Group();
  nitroFlames.position.set(0, 0.16, 0.66);
  for (const sx of [-0.11, 0.11]) {
    const f = new T.Mesh(new T.ConeGeometry(0.11, 1.25, 8).rotateX(Math.PI / 2), flameMat);
    f.position.set(sx, 0, 0.58);
    nitroFlames.add(f);
    const fc = new T.Mesh(new T.ConeGeometry(0.055, 0.78, 8).rotateX(Math.PI / 2), flameCoreMat);
    fc.position.set(sx, 0, 0.38);
    nitroFlames.add(fc);
  }
  nitroFlames.visible = false;
  boardGroup.add(nitroFlames);

  // --- 2. REAL QUATERNIUS CC0 RIGGED 3D HUMAN CHARACTER (49–51 BONES!) ---
  const rider = new T.Group();
  rider.position.y = 0.2; // Standing squarely on top of the skateboard grip tape!
  root.add(rider);

  // Sideways regular skateboarding stance: Left shoulder leads forward (-Z), chest faces forward-right!
  const stanceGroup = new T.Group();
  stanceGroup.rotation.y = Math.PI * 0.58;
  rider.add(stanceGroup);

  const modelKey = outfitSpec.modelKey || SKATER_MODELS[0];
  const charClone = cloneSkinnedCharacter(modelKey) || cloneSkinnedCharacter('skater_casual_boy');
  let rig = {};
  let charRoot = null;

  if (charClone) {
    charRoot = charClone.scene;
    styleCharacterMaterials(charRoot, outfitSpec, isPlayer);
    // Normalize human height to ~1.76m with soles flush at y = 0
    charRoot.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(charRoot);
    const h = Math.max(0.1, box.max.y - box.min.y);
    const normScale = 1.74 / h;
    charRoot.scale.multiplyScalar(normScale);
    charRoot.position.y = -box.min.y * normScale;

    // Capture exact rest-pose bone matrices BEFORE mounting inside rotated stanceGroup!
    rig = captureBoneRest(charRoot, [
      'Hips',
      'Abdomen',
      'Torso',
      'Chest',
      'Neck',
      'Head',
      'Shoulder.L',
      'UpperArm.L',
      'LowerArm.L',
      'Shoulder.R',
      'UpperArm.R',
      'LowerArm.R',
      'UpperLeg.L',
      'LowerLeg.L',
      'Foot.L',
      'UpperLeg.R',
      'LowerLeg.R',
      'Foot.R',
    ]);
    if (isPlayer && modelKey === 'skater_casual_boy' && outfitSpec.headgear === 'cap')
      fitDownhillCap(charRoot,rig.Head?.bone);
    stanceGroup.add(charRoot);
  }

  // Soft contact shadow directly under the skateboard
  const shadowMat = new T.MeshBasicMaterial({
    color: '#09111c',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadow = new T.Mesh(new T.CircleGeometry(0.84, 18).rotateX(-Math.PI / 2), shadowMat);
  shadow.scale.set(0.7, 1, 1.38);
  shadow.position.y = 0.04;
  root.add(shadow);

  // Subtle bright golden hero ground ring around the player's skateboard so kids always spot their skater instantly!
  let heroRing = null;
  let heroRingMat = null;
  if (isPlayer) {
    heroRingMat = new T.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: T.DoubleSide,
    });
    heroRing = new T.Mesh(new T.RingGeometry(0.68, 0.84, 24).rotateX(-Math.PI / 2), heroRingMat);
    heroRing.scale.set(0.85, 1, 1.25);
    heroRing.position.y = 0.05;
    root.add(heroRing);
  }

  const baseCharY = charRoot ? charRoot.position.y : 0;
  let rideCompression=0, balanceWeight=0, tuckWeight=0, steerWeight=0;
  const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;


  return {
    root,
    boardGroup,
    rider,
    stanceGroup,
    nitroFlames,
    shadow,
    setPose({
      lean = 0,
      tuck = 0,
      drift = 0,
      nitro = false,
      grinding = false,
      airSpin = 0,
      kickflip = 0,
      speed = 0,
      height = 0,
      pushAmt = 0,
      time = 0,
      dt = 0.016,
    }) {
      // Board carve bank, drift yaw, grind tilt, and kickflip!
      boardGroup.rotation.y = (grinding ? 0.55 : drift * 0.52) + airSpin;
      boardGroup.rotation.z = -lean * 0.34 + kickflip;
      boardGroup.rotation.x = 0;

      rider.rotation.y = (grinding ? 0.42 : drift * 0.34) + airSpin;
      rider.rotation.z = -lean * 0.38;
      rider.rotation.x = 0;
      rider.position.y = 0.2;

      const airTuck = height > 0.35 ? Math.min(0.75, height * 0.16) : 0;
      const carveCrouch = Math.abs(drift) * 0.48 + Math.abs(lean) * 0.18 + (grinding ? 0.38 : 0);
      const response=1-Math.exp(-Math.max(0,Math.min(dt,.1))*11);
      const speedCrouch = isPlayer ? smooth(speed,8,36)*.30 : 0;
      const crouchGoal = Math.min(1,Math.max(tuck,carveCrouch,airTuck,speedCrouch));
      rideCompression=mix(rideCompression,crouchGoal,response);
      const crouch=isPlayer?rideCompression:crouchGoal;
      if(isPlayer)rider.rotation.x=-.055*crouch + .018*airTuck;
      const bob = height < 0.1 && speed > 4 ? Math.sin(time * 7.5) * 0.015 : 0;

      if (charRoot) {
        charRoot.position.y = baseCharY - crouch * 0.23 + bob;
      }

      // --- LEGS: Wide athletic skateboard stance (front left leg toward nose, back right leg toward tail!) ---
      const thighFlex = -(0.3 + crouch * 0.58);
      const kneeBend = 0.52 + crouch * 0.92;
      const footComp = -(thighFlex + kneeBend) * 0.72;

      // Front (Left) leg planted firmly over front truck
      setBoneCharRot(rig['UpperLeg.L'], thighFlex, 0.14, 0.24 + crouch * 0.08);
      setBoneCharRot(rig['LowerLeg.L'], kneeBend, 0, -0.05);
      setBoneCharRot(rig['Foot.L'], footComp, 0, -0.18);

      // Back (Right) leg: realistic KICK-PUSH off the line, or bent stance on tail!
      if (pushAmt > 0.05 && height < 0.15) {
        const kick = Math.sin(time * 9.5);
        setBoneCharRot(rig['UpperLeg.R'], -0.25 + kick * 0.52 * pushAmt, -0.1, -0.24 - kick * 0.22 * pushAmt);
        setBoneCharRot(rig['LowerLeg.R'], 0.48 + Math.max(0, -kick) * 0.65 * pushAmt, 0, 0.05);
        setBoneCharRot(rig['Foot.R'], -0.18, 0, 0.18);
      } else {
        setBoneCharRot(rig['UpperLeg.R'], thighFlex * 0.9, -0.16, -0.24 - crouch * 0.08);
        setBoneCharRot(rig['LowerLeg.R'], kneeBend * 0.94, 0, 0.05);
        setBoneCharRot(rig['Foot.R'], footComp * 0.9, 0, 0.18);
      }

      // --- SPINE & HEAD: Athletic downhill forward fold + head turned over leading left shoulder! ---
      const spineFold = 0.14 + crouch * 0.46 + tuck * 0.34;
      setBoneCharRot(rig['Hips'], 0.04, 0, lean * 0.06);
      setBoneCharRot(rig['Abdomen'], spineFold * 0.42, 0.08, 0);
      setBoneCharRot(rig['Torso'], spineFold * 0.38, 0.1, 0);
      setBoneCharRot(rig['Chest'], spineFold * 0.25, 0.14, 0);
      setBoneCharRot(rig['Neck'], -spineFold * 0.35, 0.24, 0);
      setBoneCharRot(rig['Head'], -spineFold * 0.45, 0.46 - lean * 0.16, 0);

      // --- ARMS: Expressive surfer balance, tight aero tuck, or rail-grind counterbalance! ---
      const isCarving = Math.abs(drift) > 0.25 || grinding;
      if(isPlayer) {
        const carve = grinding ? .94 : smooth(Math.max(Math.abs(drift),Math.abs(lean)*.8),.12,.66);
        balanceWeight=mix(balanceWeight,Math.max(carve,airTuck*.69),response);
        tuckWeight=mix(tuckWeight,smooth(tuck,.27,.68),response);
        steerWeight=mix(steerWeight,T.MathUtils.clamp(lean+drift*.50,-1,1),response);
        const swing=Math.sin(time*4.8)*.047 + Math.sin(time*9.5)*.24*pushAmt;
        const upper=(idle,carve,aero)=>mix(mix(idle,carve,balanceWeight),aero,tuckWeight);
        const elbow=(idle,carve,aero)=>mix(mix(idle,carve,balanceWeight),aero,tuckWeight);
        setBoneCharRot(rig['UpperArm.L'],upper(-.22+swing,-.37+.20*steerWeight,.42),
          upper(-.22,-.32+steerWeight*.18,-.35),upper(-.90,-.43-steerWeight*.23,-1.18));
        setBoneCharRot(rig['UpperArm.R'],upper(.22-swing,.37+.20*steerWeight,.48),
          upper(.23,.27+steerWeight*.18,.35),upper(.94,.49-steerWeight*.20,1.18));
        setBoneCharRot(rig['LowerArm.L'],0,elbow(-.59,-.41,-1.25),0);
        setBoneCharRot(rig['LowerArm.R'],0,elbow(.54,.42,1.25),0);
      } else if (tuck > 0.48) {
        // Pro downhill aerodynamic tuck (elbows tucked behind ribs!)
        setBoneCharRot(rig['UpperArm.L'], 0.42, -0.35, -1.18);
        setBoneCharRot(rig['LowerArm.L'], 0, -1.25, 0);
        setBoneCharRot(rig['UpperArm.R'], 0.48, 0.35, 1.18);
        setBoneCharRot(rig['LowerArm.R'], 0, 1.25, 0);
      } else if (isCarving) {
        // Dramatic powerslide / rail-grind balance arms!
        setBoneCharRot(rig['UpperArm.L'], -0.18, -0.22, -0.52);
        setBoneCharRot(rig['LowerArm.L'], 0, -0.45, 0);
        setBoneCharRot(rig['UpperArm.R'], 0.24, 0.18, 0.48);
        setBoneCharRot(rig['LowerArm.R'], 0, 0.38, 0);
      } else {
        // Natural relaxed skateboarding balance arms (lowered comfortably from T-pose, bobbing smoothly!)
        const sway = Math.sin(time * 4.8) * 0.08 + (pushAmt > 0.05 ? Math.sin(time * 9.5) * 0.38 * pushAmt : 0);
        const lift = Math.abs(lean) * 0.28 + airTuck * 0.45;
        setBoneCharRot(rig['UpperArm.L'], -0.14 + sway * 0.4, -0.24, -1.02 + lift);
        setBoneCharRot(rig['LowerArm.L'], 0, -0.62, 0);
        setBoneCharRot(rig['UpperArm.R'], 0.14 - sway * 0.4, 0.24, 1.04 - lift);
        setBoneCharRot(rig['LowerArm.R'], 0, 0.56, 0);
      }

      nitroFlames.visible = nitro;
      if (nitro) {
        const s = 0.85 + Math.sin(time * 42) * 0.25;
        nitroFlames.scale.set(1, 1, s);
      }

      shadow.position.y = -height / heroScale + 0.04;
      const shScale = Math.max(0.42, 1 - height * 0.06);
      shadow.scale.set(0.7 * shScale, 1, 1.38 * shScale);
      shadowMat.opacity = Math.max(0.08, 0.42 - height * 0.04);
      if (heroRing && heroRingMat) {
        heroRing.position.y = -height / heroScale + 0.055;
        const pulse = 1 + Math.sin(time * 6) * 0.06;
        heroRing.scale.set(0.85 * shScale * pulse, 1, 1.25 * shScale * pulse);
        // Keep the color cue while stopped; fade it once the board and its contact shadow are clear.
        heroRingMat.opacity = Math.max(0.15, mix(.59,.30,smooth(speed,5,21)) - height * .031);
      }
    },

    setRagdoll(t) {
      rider.rotation.x = t * 7.5;
      rider.rotation.z = t * 5.2;
      rider.position.y = 0.42 + Math.abs(Math.sin(t * 6.5)) * 0.55;
      setBoneCharRot(rig['UpperArm.L'], Math.sin(t * 14) * 0.9, 0, -0.3 + Math.cos(t * 12) * 0.6);
      setBoneCharRot(rig['UpperArm.R'], -Math.sin(t * 14) * 0.9, 0, 0.3 - Math.cos(t * 12) * 0.6);
      setBoneCharRot(rig['UpperLeg.L'], Math.sin(t * 13) * 0.8, 0, 0.25);
      setBoneCharRot(rig['UpperLeg.R'], -Math.sin(t * 13) * 0.8, 0, -0.25);
      setBoneCharRot(rig['LowerLeg.L'], 0.9, 0, 0);
      setBoneCharRot(rig['LowerLeg.R'], 0.9, 0, 0);
      boardGroup.position.set(Math.sin(t * 5) * 1.1, 0.38 + Math.abs(Math.cos(t * 7)) * 0.65, -0.7);
      boardGroup.rotation.set(t * 13, t * 9, t * 8);
      nitroFlames.visible = false;
    },
  };
}
