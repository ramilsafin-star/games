import * as T from "../vendor/three/three.module.min.js?v=f98bc4f8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=f98bc4f8";

export const GEO = {
  sphere: new T.SphereGeometry(1, 22, 15),
  low: new T.IcosahedronGeometry(1, 1),
  spark: new T.OctahedronGeometry(1),
  tube: new T.CylinderGeometry(1, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 12),
  box: new RoundedBoxGeometry(1, 1, 1, 2, 0.15),
  ring: new T.TorusGeometry(1, 0.06, 6, 28),
};

export const enamel = (color, roughness = 0.38, metalness = 0.16) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const glow = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });

const ink = enamel("#1d536c");
const pale = enamel("#d6fae9");
const lens = enamel("#4faee6", 0.15, 0.28);
const glassLight = glow("#b0f5ff");
const laserBlue = glow("#66fbff");
const ruby = enamel("#f05446");
const salmon = enamel("#ff9d59");
const copper = enamel("#be5872");
const violet = enamel("#aa81e7", 0.31);
const lilac = enamel("#e7a3ed");
const plum = enamel("#69539f");
const goldGlow = glow("#ffd77f");
const magenta = glow("#ff9ecf");
const sunny = enamel("#ffd66b", 0.42);
const cream = enamel("#fff1c9", 0.5);
const tangerine = enamel("#ff9a4d", 0.4);
const teal = enamel("#2fb3a6", 0.3);
const mint = enamel("#8cf0cf", 0.34);
const navy = enamel("#27506f", 0.36);
const voltGlow = glow("#b6fff0");
const steel = enamel("#6f8fa6", 0.3, 0.45);
const crimson = enamel("#d9485f", 0.36);
const emberGlow = glow("#ffb36b");

export function mesh(geometry, material, x, y, z, sx, sy = sx, sz = sx) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  return object;
}

function disc(material, x, y, z, radius, thickness) {
  const object = mesh(GEO.tube, material, x, y, z, radius, thickness, radius);
  object.rotation.x = Math.PI / 2;
  return object;
}

const hull = enamel("#ef9e05", 0.40, 0.15);
const hullLit = enamel("#ffbd23", 0.35, 0.14);
const ochre = enamel("#b46719", 0.47, 0.22);
const vermilion = enamel("#d83b28", 0.40, 0.15);
const lip = enamel("#715b46", 0.38, 0.40);
const gasket = enamel("#143852", 0.47, 0.34);
const chrome = enamel("#7799a5", 0.37, 0.58);
const copperBack = enamel("#984a27", 0.45, 0.27);
const warmLens = new T.MeshBasicMaterial({ color: new T.Color("#ffe79b").multiplyScalar(1.75), toneMapped: false });
const coreLens = new T.MeshBasicMaterial({ color: new T.Color("#fff6d5").multiplyScalar(2.5), toneMapped: false });
const brightCyan = new T.MeshBasicMaterial({ color: new T.Color("#53e8ff").multiplyScalar(1.4), toneMapped: false });
const seat = enamel("#84462e", .58);
const suit = enamel("#df5642", .57);
const face = new T.MeshStandardMaterial({ color: "#e8a874", emissive: "#c27b47", emissiveIntensity: .24, roughness: .48 });
const hair = enamel("#59302b", .58);
const glass = new T.MeshPhysicalMaterial({
  color: "#2788a9", emissive: "#2482a3", emissiveIntensity: 0.16, roughness: 0.18,
  metalness: 0.14, clearcoat: 0.82, clearcoatRoughness: 0.11, transparent: true,
  opacity: 0.27, depthWrite: false,
});
const reflection = new T.MeshBasicMaterial({ color: "#9bedff", transparent: true, opacity: .46, depthWrite: false, toneMapped: false });
const frontBubble = new T.SphereGeometry(1, 26, 18, 0, Math.PI * 2, 0, Math.PI * .616);

function torusOn(material, x, y, z, radius, thickness = 1, horizontal = false) {
  const ring = mesh(GEO.ring, material, x, y, z, radius, radius, radius * thickness);
  if (horizontal) ring.rotation.x = -Math.PI / 2;
  return ring;
}

function seam(material, points, width) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return new T.Mesh(new T.TubeGeometry(path, 18, width, 6, false), material);
}

// The pilot is posed independently of the submarine hull and its gameplay collider.
const glove = enamel("#25475c", .64);
const cockpitLeather = enamel("#b26246", .78);
function cockpitPilot() {
  const cabin = new T.Group();
  cabin.name = "Reef pilot and articulated helm";
  cabin.add(mesh(GEO.box, seat, 0, .59, -.19, .43, .48, .18),
    mesh(GEO.box, cockpitLeather, 0,.80,-.19,.30,.15,.13),
    mesh(GEO.sphere, suit, 0,.618,-.34,.192,.245,.144),
    mesh(GEO.box, lip, 0,.635,-.486,.248,.055,.022),
    mesh(GEO.box, pale, 0,.641,-.500,.053,.041,.018));
  const head = new T.Group();
  head.position.set(0,.841,-.426);
  head.add(mesh(GEO.sphere,face,0,0,-.018,.143,.152,.130),
    mesh(GEO.sphere,hair,0,.069,.021,.153,.104,.133),
    mesh(GEO.sphere,face,0,-.012,-.141,.030,.028,.034),
    mesh(GEO.sphere,lip,0,-.064,-.127,.038,.009,.012));
  const eyes=[];
  for(const side of [-1,1]) {
    const eyePack=new T.Group();
    eyePack.position.set(side*.053,.012,-.132);
    eyePack.add(mesh(GEO.sphere,cream,0,0,0,.031,.023,.014),
      mesh(GEO.sphere,gasket,-side*.005,0,-.010,.012,.017,.007));
    eyes.push(eyePack);head.add(eyePack,
      mesh(GEO.sphere,face,side*.138,-.008,0,.023,.042,.030),
      mesh(GEO.sphere,hair,side*.098,.078,-.061,.050,.056,.073),
      mesh(GEO.sphere,chrome,side*.148,-.011,.010,.020,.033,.031),
      mesh(GEO.sphere,brightCyan,side*.160,-.009,.010,.008,.014,.017));
  }
  const pony = new T.Group();
  pony.position.set(-.088,.057,.118);
  pony.add(mesh(GEO.sphere,salmon,-.024,-.002,.016,.045,.043,.033),
    mesh(GEO.sphere,hair,-.071,-.034,.077,.073,.085,.089),
    mesh(GEO.sphere,hair,-.120,-.077,.120,.053,.069,.064));
  head.add(pony);cabin.add(head);
  cabin.add(mesh(GEO.box, gasket, 0,.50,-.88,.68,.15,.16),
    mesh(GEO.box, brightCyan, .13,.574,-.88,.093,.015,.048),
    mesh(GEO.box, tangerine, -.17,.574,-.873,.042,.023,.037));
  const helm=new T.Group();
  helm.position.set(0,.653,-.666);
  helm.add(torusOn(gasket,0,0,0,.140,1.3),
    disc(chrome,0,0,0,.053,.025),
    mesh(GEO.box,chrome,0,0,.008,.239,.023,.020),
    mesh(GEO.box,cream,0,.129,-.006,.032,.024,.021));
  cabin.add(helm);
  const a=new T.Vector3(), b=new T.Vector3(), up=new T.Vector3(0,1,0);
  const arms=[-1,1].map(side=>{
    const hand=mesh(GEO.sphere,glove,side*.128,.653,-.662,.040,.044,.035);
    const upper=mesh(GEO.sphere,suit,0,0,0,.052,.1,.049);
    const lower=mesh(GEO.sphere,suit,0,0,0,.044,.1,.045);
    cabin.add(upper,lower,hand);
    return {side,hand,upper,lower};
  });
  const pointArm=(object,rx,ry,rz,x,y,z)=>{
    a.set(rx,ry,rz);b.set(x,y,z).sub(a);
    object.position.copy(a).addScaledVector(b,.5);
    object.scale.y=b.length()*.58;
    object.quaternion.setFromUnitVectors(up,b.normalize());
  };
  function pose(turn, pitch, t, reduced) {
    head.rotation.y=-turn*.58;
    head.rotation.x=pitch*.32;
    helm.rotation.z=turn;
    pony.rotation.x=reduced?0:Math.sin(t*5.2)*.12+pitch*.45;
    pony.rotation.z=-turn*.27;
    const blink=t%4.17;
    for(const eye of eyes)eye.scale.y=reduced || blink>.15 ? 1 : 1-.89*Math.sin(blink/.15*Math.PI);
    const c=Math.cos(turn),s=Math.sin(turn);
    for(const {side,hand,upper,lower} of arms) {
      const x=side*.128, hx=x*c, hy=.653+x*s, hz=-.669;
      const ex=side*(.21+turn*.026),ey=.547+(hy-.653)*.39,ez=-.487;
      hand.position.set(hx,hy,hz);hand.rotation.z=turn;
      pointArm(upper,side*.155,.699,-.347,ex,ey,ez);
      pointArm(lower,ex,ey,ez,hx,hy,hz);
    }
  }
  pose(0,0,1,false);
  return { cabin, head, helm, pose };
}

export function submarine() {
  const g = new T.Group();
  g.add(
    mesh(GEO.sphere, hull, 0, -.02, .10, .875, .67, 1.43),
    mesh(GEO.sphere, ochre, 0, -.31, .03, .81, .39, 1.31),
    mesh(GEO.sphere, vermilion, 0, -.046, -.65, .81, .59, .79),
    mesh(GEO.sphere, hullLit, 0, -.085, -.80, .734, .50, .695),
    mesh(GEO.sphere, vermilion, 0, -.03, .92, .67, .57, .56),
    disc(gasket, 0, -.035, 1.37, .44, .33),
    disc(hull, 0, -.035, 1.51, .37, .21),
    disc(gasket, 0, -.035, 1.63, .294, .055),
    torusOn(brightCyan, 0, -.035, 1.666, .284, .63),
  );
  const collar = mesh(GEO.sphere, gasket, 0, 0.285, -.53, .70, .29, .79);
  g.add(collar, mesh(GEO.sphere, chrome, 0, .35, -.56, .684, .206, .754),
    mesh(GEO.sphere, gasket, 0, .44, -.55, .636, .145, .709));
  const pilot=cockpitPilot();
  g.add(pilot.cabin);
  g.userData.pilot=pilot;
  const dome = mesh(frontBubble, glass, 0, .47, -.565, .635, .586, .717);
  dome.renderOrder = 2;
  g.add(dome);
  const canopyArch = seam(chrome, [[-.635,.40,-.316],[-.572,.704,-.30],[-.402,.93,-.275],[0,1.022,-.272],[.402,.93,-.275],[.572,.704,-.30],[.635,.40,-.316]], .026);
  const shine = seam(reflection, [[-.454,.754,-.852],[-.316,.904,-.858],[-.18,.978,-.845],[-.083,1.007,-.818]], .020);
  shine.renderOrder = 3;
  const crossShine = seam(reflection, [[.61,.62,-.51],[.53,.81,-.56],[.387,.945,-.63],[.18,1.017,-.68]], .013);
  crossShine.renderOrder = 3;
  g.add(canopyArch, shine, crossShine);
  const controlFins = [];
  const finLatch = new T.SphereGeometry(1, 8, 5);
  const mast = mesh(GEO.box, vermilion, 0, .61, .86, .158, .61, .584);
  mast.rotation.x = -.16;
  const mastEdge = mesh(GEO.box, cream, 0, .723, .924, .174, .38, .092);
  mastEdge.rotation.x = -.16;
  g.add(mast, mastEdge, mesh(GEO.box, vermilion, 0, .585, .25, .48, .20, .39),
    mesh(GEO.tube, gasket, 0, .85, .23, .097, .39, .097),
    disc(hull, 0, 1.055, .174, .15, .39),
    disc(gasket, 0, 1.055, -.035, .126, .065),
    disc(brightCyan, 0, 1.055, -.074, .089, .025));
  for (const s of [-1, 1]) {
    const wing = new T.Group();
    wing.position.set(s * .92, -.16, .55);
    wing.rotation.y = s * .22;
    wing.add(mesh(GEO.box, vermilion, s * .13, 0, 0, .75, .158, .51),
      mesh(GEO.box, lip, s * .13, -.032, .21, .71, .102, .126),
      mesh(GEO.box, cream, s * .20, .075, -.01, .104, .022, .410));
    for (const z of [-.176, .162]) wing.add(mesh(finLatch, chrome, s * .43, .087, z, .044, .017, .044));
    const finFlap = new T.Group();
    finFlap.position.set(s * .12, -.014, .22);
    finFlap.add(mesh(GEO.box, hullLit, 0, 0, .061, .58, .062, .150),
      mesh(GEO.box, cream, s * .205, .038, .067, .055, .019, .13));
    wing.add(finFlap);
    controlFins.push(finFlap);
    g.add(wing);
    const podX = s * .64;
    g.add(
      mesh(GEO.sphere, hullLit, podX, -.172, -.781, .408, .362, .56),
      disc(lip, podX, -.182, -1.11, .339, .24),
      disc(chrome, podX, -.182, -1.211, .314, .108),
      disc(gasket, podX, -.182, -1.267, .278, .042),
      torusOn(hull, podX, -.182, -1.297, .254, 1.1),
      mesh(GEO.sphere, warmLens, podX, -.182, -1.289, .230, .230, .073),
      mesh(GEO.sphere, coreLens, podX, -.182, -1.334, .176, .173, .043));
    const portGroup = new T.Group();
    portGroup.position.set(s * .82, .13, .30);
    portGroup.rotation.y = s * Math.PI / 2;
    portGroup.add(disc(lip, 0, 0, 0, .254, .083), disc(gasket, 0, 0, .052, .218, .075),
      torusOn(chrome, 0, 0, .09, .206, 1.6), torusOn(brightCyan, 0, 0, .108, .164),
      mesh(GEO.sphere, lens, 0, 0, .09, .166, .166, .055), mesh(GEO.sphere, glassLight, -.065, .065, .141, .038, .034, .012));
    g.add(portGroup);
    const vent = new T.Group();
    vent.position.set(s * .409, .563, .355);
    vent.rotation.z = s * -.47;
    for (let i = 0; i < 3; i++) vent.add(mesh(GEO.box, gasket, 0, 0, (i - 1) * .102, .18, .025, .049));
    g.add(vent);
    for (const [px, py, pz] of [[.701,.346,.540],[.743,.324,.129],[.58,.465,.604],[.552,.227,-1.052],[.44,.317,-1.093],[.31,.334,-1.177],[.57,.344,-.87]]) {
      g.add(mesh(GEO.sphere, copperBack, px * s, py, pz, .026),
        mesh(GEO.sphere, chrome, px * s, py + .009, pz - .006, .014));
    }
  }
  g.add(disc(gasket, 0, -.275, -1.30, .143, .226), disc(laserBlue, 0, -.275, -1.425, .103, .066));
  const propeller = new T.Group();
  propeller.position.set(0, -.035, 1.67);
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group();
    arm.rotation.z = i * Math.PI / 2;
    const blade = mesh(GEO.sphere, chrome, .054, .16, 0, .075, .14, .037);
    blade.rotation.z = -.37;
    arm.add(blade);
    propeller.add(arm);
  }
  propeller.add(mesh(GEO.sphere, hullLit, 0, 0, 0, .108));
  g.add(propeller);
  g.userData.propeller = propeller;
  g.userData.controlFins = controlFins;
  // Gameplay module muzzle positions still match the original three weapon slots.
  const side = new T.Group(), top = new T.Group();
  for (const s of [-1, 1]) side.add(disc(ink, s * 0.96, -0.07, -0.94, 0.106, 0.56), disc(laserBlue, s * 0.96, -0.07, -1.25, 0.127, 0.073));
  top.add(disc(ink, 0, 0.22, -1.26, 0.11, 0.50), disc(laserBlue, 0, 0.22, -1.53, 0.13, 0.073));
  side.visible = top.visible = false;
  g.add(side, top);
  g.userData.barrels = [side, top];
  return g;
}

function crab() {
  const g = new T.Group();
  g.add(mesh(GEO.sphere, ruby, 0, 0, 0, 0.86, 0.57, 0.71),
    mesh(GEO.sphere, salmon, 0, 0.29, 0.13, 0.72, 0.32, 0.59),
    mesh(GEO.box, copper, 0, 0, -0.57, 0.65, 0.26, 0.22));
  const limbs = [];
  for (const s of [-1, 1]) {
    g.add(mesh(GEO.sphere, ink, s * 0.29, 0.27, -0.59, 0.16));
    g.add(mesh(GEO.sphere, goldGlow, s * 0.29, 0.3, -0.714, 0.075));
    for (let i = 0; i < 3; i++) {
      const leg = mesh(GEO.box, copper, s * 0.79, -0.19, 0.46 - i * 0.34, 0.54, 0.19, 0.17);
      leg.rotation.y = s * (i - 1) * 0.34;
      g.add(leg);
    }
    const claw = new T.Group();
    claw.position.set(s * 0.81, 0.03, -0.48);
    claw.add(mesh(GEO.sphere, salmon, s * 0.17, 0, -0.23, 0.32, 0.24, 0.43),
      mesh(GEO.cone, ruby, s * 0.25, 0.01, -0.5, 0.16, 0.33, 0.16));
    claw.children[1].rotation.x = -Math.PI / 2;
    limbs.push(claw);
    g.add(claw);
  }
  g.userData.limbs = limbs;
  return g;
}

function jelly() {
  const g = new T.Group();
  g.add(mesh(GEO.sphere, violet, 0, 0.25, 0, 0.89, 0.64, 0.89),
    mesh(GEO.sphere, plum, 0, 0.02, 0, 0.95, 0.28, 0.95),
    mesh(GEO.sphere, lilac, 0, 0.65, 0, 0.49, 0.26, 0.52));
  const ring = mesh(GEO.ring, magenta, 0, 0.13, 0, 0.85);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const limbs = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const limb = new T.Group();
    limb.position.set(Math.sin(a) * 0.62, -0.12, Math.cos(a) * 0.62);
    limb.add(mesh(GEO.sphere, violet, 0, -0.24, 0, 0.14, 0.38, 0.14),
      mesh(GEO.sphere, magenta, 0, -0.57, 0, 0.11));
    g.add(limb);
    limbs.push(limb);
  }
  for (const s of [-1, 1]) g.add(mesh(GEO.sphere, glassLight, s * 0.29, 0.34, -0.8, 0.112));
  g.userData.limbs = limbs;
  return g;
}

function mine() {
  const g = new T.Group();
  g.add(mesh(GEO.low, copper, 0, 0, 0, 0.62));
  const axes = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
  for (const axis of axes) {
    for (const side of [-1, 1]) {
      const spike = mesh(GEO.cone, salmon, axis.x * side * 0.65, axis.y * side * 0.65, axis.z * side * 0.65, 0.22, 0.46, 0.22);
      spike.quaternion.setFromUnitVectors(axes[1], axis.clone().multiplyScalar(side));
      g.add(spike);
    }
  }
  g.add(mesh(GEO.sphere, goldGlow, 0, 0.35, -0.4, 0.23));
  return g;
}

const carapace = enamel("#5938ae", .32, .38);
const krakenPlates = ["#6e46ba", "#8660d3", "#513a92"].map(c => enamel(c, .38, .37));
const krakenDark = enamel("#25214c", .41, .31);
const krakenRim = enamel("#a58ce2", .29, .44);
const bossEye = new T.MeshBasicMaterial({ color: new T.Color("#f33efb").multiplyScalar(1.72), toneMapped: false });
const bossCore = new T.MeshBasicMaterial({ color: new T.Color("#ff9cff").multiplyScalar(1.67), toneMapped: false });
const jointAxis = new T.Vector3(1, 0, 0);

function kraken() {
  const g = new T.Group();
  g.add(mesh(GEO.sphere, krakenDark, 0, 0.25, .06, 1.31, .99, 1.17),
    mesh(GEO.sphere, carapace, 0, .69, .03, 1.23, 1.12, 1.04),
    mesh(GEO.sphere, krakenDark, 0, .28, -.859, 1.04, .638, .46),
    mesh(GEO.sphere, krakenPlates[0], 0, -.106, -.84, .93, .41, .41),
    disc(krakenRim, 0, .828, -.952, .32, .20),
    disc(krakenDark, 0, .828, -1.065, .277, .12),
    torusOn(bossEye, 0, .828, -1.135, .23, 1.1),
    mesh(GEO.sphere, bossCore, 0, .828, -1.125, .183, .185, .091));
  for (const s of [-1, 1]) {
    const brow = mesh(GEO.sphere, krakenRim, s * .586, .396, -1.162, .408, .201, .16);
    const eye = mesh(GEO.sphere, bossEye, s * .581, .360, -1.276, .315, .112, .073);
    const bright = mesh(GEO.sphere, bossCore, s * .583, .361, -1.315, .217, .045, .032);
    brow.rotation.z = eye.rotation.z = bright.rotation.z = s * .51;
    const crest = mesh(GEO.box, krakenPlates[1], s * .659, .930, -.659, .45, .90, .28);
    crest.rotation.set(-.37, s * .42, s * -.54);
    const temple = mesh(GEO.box, krakenPlates[2], s * 1.11, .965, -.02, .253, .79, .58);
    temple.rotation.z = s * -.37;
    g.add(brow, eye, bright, crest, temple);
    for(let i=0;i<3;i++) g.add(mesh(GEO.sphere, krakenRim, s * (.33 + i * .183), .052 + i * .039, -1.165 + i * .052, .06, .044, .049));
  }
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const limb = new T.Group();
    limb.rotation.y = -i / 8 * Math.PI * 2 + .26;
    limb.position.set(0, -.10, 0);
    const plates = [];
    for(let j=0;j<7;j++){
      const segment = new T.Group();
      const f = 1 - j / 8;
      const r = .257 * Math.pow(f, .71);
      const main = mesh(GEO.sphere, krakenPlates[(i + j) % 3], 0, 0, 0, 1.0, r * .93, r * 1.12);
      const inset = mesh(GEO.sphere, krakenDark, 0, r * .85, 0, .125 * f + .020, .071 * f + .017, r * .69);
      segment.add(main, inset);
      if (j % 2 === 0) segment.add(mesh(GEO.sphere, bossEye, 0, r + .028, 0, .090 * f + .011, .048 * f + .01, r * .43));
      limb.add(segment);
      plates.push(segment);
    }
    g.add(limb);
    arms.push({ limb, plates, points: Array.from({length: 8}, () => new T.Vector3()), phase: i * .77, hand: i % 2 ? 1 : -1 });
  }
  g.userData.arms = arms;
  g.userData.axis = new T.Vector3();
  return g;
}

export function animateKraken(model, time, charge, still = false) {
  const t = still ? 0 : time;
  const { arms, axis } = model.userData;
  for (const { limb, plates, points, phase, hand } of arms) {
    limb.rotation.z = Math.sin(t * 2.4 + phase) * .07;
    for (let i = 0; i < points.length; i++) {
      const q = i / plates.length;
      const curl = q * q;
      points[i].set(.86 + 2.07 * q - curl * .30,
        Math.sin(Math.PI * q * 1.13) * .44 + Math.sin(t * 3.35 + phase - q * 4.5) * q * .39 + charge * q * .19,
        hand * .98 * curl + Math.sin(t * 2.87 + phase - q * 4.1) * q * .31);
    }
    plates.forEach((unit, i) => {
      const a = points[i], b = points[i + 1];
      unit.position.copy(a).lerp(b, .5);
      const len = axis.copy(b).sub(a).length();
      unit.quaternion.setFromUnitVectors(jointAxis, axis.multiplyScalar(1 / len));
      unit.children[0].scale.x = len * .64 + .028;
    });
  }
}

// Рыба-ёж: круглый, в шипах; userData.body раздувается перед хлопком
function puffer() {
  const g = new T.Group();
  const body = new T.Group();
  body.add(mesh(GEO.sphere, sunny, 0, 0, 0, 0.74, 0.7, 0.78),
    mesh(GEO.sphere, cream, 0, -0.2, 0.02, 0.64, 0.5, 0.68));
  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 14; i++) {
    // шипы по сфере золотым сечением
    const y = 1 - (i + 0.5) / 14 * 1.7;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996;
    const dir = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const spike = mesh(GEO.cone, tangerine, dir.x * 0.78, dir.y * 0.72, dir.z * 0.8, 0.1, 0.34, 0.1);
    spike.quaternion.setFromUnitVectors(up, dir);
    body.add(spike);
  }
  g.add(body);
  for (const s of [-1, 1]) {
    g.add(mesh(GEO.sphere, pale, s * 0.3, 0.2, -0.66, 0.17),
      mesh(GEO.sphere, ink, s * 0.31, 0.21, -0.78, 0.09));
    const fin = mesh(GEO.box, tangerine, s * 0.8, 0, 0.1, 0.3, 0.07, 0.28);
    fin.rotation.y = s * 0.5;
    g.add(fin);
  }
  g.add(mesh(GEO.box, tangerine, 0, 0.05, 0.86, 0.07, 0.42, 0.3),
    mesh(GEO.sphere, ink, 0, -0.08, -0.75, 0.12, 0.06, 0.06));
  g.userData.body = body;
  return g;
}

// Электроугорь: цепочка звеньев вдоль оси z, голова впереди (−z); userData.spine извивается
function eel() {
  const g = new T.Group();
  const spine = [];
  for (let i = 0; i < 7; i++) {
    const size = 0.5 - i * 0.045;
    const link = new T.Group();
    link.position.z = -0.55 + i * 0.52;
    link.add(mesh(GEO.sphere, i % 2 ? teal : navy, 0, 0, 0, size, size * 0.86, 0.42));
    if (i && i < 6) link.add(mesh(GEO.sphere, voltGlow, 0, size * 0.8, 0, 0.09, 0.05, 0.16));
    g.add(link);
    spine.push(link);
  }
  const head = spine[0];
  head.add(mesh(GEO.sphere, navy, 0, 0.02, -0.34, 0.47, 0.4, 0.46),
    mesh(GEO.box, mint, 0, -0.16, -0.62, 0.5, 0.14, 0.3));
  for (const s of [-1, 1]) {
    head.add(mesh(GEO.sphere, voltGlow, s * 0.25, 0.2, -0.62, 0.11),
      mesh(GEO.cone, mint, s * 0.3, 0.42, -0.2, 0.07, 0.4, 0.07));
  }
  const tail = mesh(GEO.box, mint, 0, 0, 0.3, 0.06, 0.5, 0.42);
  spine[6].add(tail);
  g.userData.spine = spine;
  return g;
}

// Клешня-великан: бронированный краб-босс с двумя огромными клешнями
function titan() {
  const g = new T.Group();
  g.add(mesh(GEO.sphere, crimson, 0, 0.1, 0, 1.7, 1.02, 1.36),
    mesh(GEO.sphere, steel, 0, 0.62, 0.18, 1.38, 0.62, 1.1),
    mesh(GEO.box, navy, 0, 0.12, -1.08, 1.5, 0.5, 0.5),
    mesh(GEO.sphere, emberGlow, 0, 1.08, 0.2, 0.34, 0.2, 0.34));
  for (let i = 0; i < 3; i++) g.add(mesh(GEO.cone, steel, (i - 1) * 0.72, 1.12, 0.42 - Math.abs(i - 1) * 0.2, 0.2, 0.5, 0.2));
  const limbs = [];
  for (const s of [-1, 1]) {
    g.add(mesh(GEO.sphere, ink, s * 0.5, 0.52, -1.18, 0.26),
      mesh(GEO.sphere, emberGlow, s * 0.5, 0.56, -1.36, 0.13));
    for (let i = 0; i < 3; i++) {
      const leg = mesh(GEO.box, navy, s * 1.72, -0.3, 0.86 - i * 0.62, 1.0, 0.3, 0.3);
      leg.rotation.y = s * (i - 1) * 0.36;
      g.add(leg);
    }
    const claw = new T.Group();
    claw.position.set(s * 1.5, 0.12, -0.9);
    const jaw = mesh(GEO.cone, steel, s * 0.52, 0.02, -1.24, 0.3, 0.74, 0.3);
    const thumb = mesh(GEO.cone, crimson, s * 0.12, 0.02, -1.1, 0.2, 0.5, 0.2);
    jaw.rotation.x = thumb.rotation.x = -Math.PI / 2;
    claw.add(mesh(GEO.box, navy, s * 0.14, 0, -0.2, 0.36, 0.3, 0.6),
      mesh(GEO.sphere, crimson, s * 0.36, 0, -0.66, 0.66, 0.46, 0.8), jaw, thumb);
    limbs.push(claw);
    g.add(claw);
  }
  g.userData.limbs = limbs;
  return g;
}

// Скат: плоское тело-ромб, крылья-ромбы машут (userData.wings), длинный хвост, светлые пятна на спине
function ray() {
  const g = new T.Group();
  const back = enamel("#4d6fd0", 0.36);
  const belly = enamel("#c7ddff", 0.5);
  const spot = glow("#9ff0ff");
  g.add(mesh(GEO.spark, back, 0, 0, 0, 0.55, 0.22, 1.05), mesh(GEO.spark, belly, 0, -0.05, 0.05, 0.42, 0.16, 0.8));
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new T.Group();
    wing.position.set(s * 0.3, 0, 0.1);
    wing.add(mesh(GEO.spark, back, s * 0.75, 0, 0, 0.95, 0.07, 0.62), mesh(GEO.sphere, spot, s * 0.75, 0.06, -0.05, 0.13, 0.03, 0.13),
      mesh(GEO.sphere, spot, s * 0.38, 0.08, 0.2, 0.08, 0.03, 0.08));
    g.add(wing);
    wings.push(wing);
    g.add(mesh(GEO.sphere, pale, s * 0.18, 0.15, -0.66, 0.11), mesh(GEO.sphere, ink, s * 0.19, 0.2, -0.72, 0.06));
  }
  const tail = mesh(GEO.tube, back, 0, 0, 1.55, 0.05, 1.3, 0.05);
  tail.rotation.x = Math.PI / 2;
  g.add(tail, mesh(GEO.sphere, spot, 0, 0, 2.2, 0.09));
  g.userData.wings = wings;
  return g;
}

// Пузырь-ловушка ската: прозрачный шар с розовым огоньком внутри
const bubbleSkin = new T.MeshStandardMaterial({ color: "#bff6ff", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.42, emissive: "#3fb4d8", emissiveIntensity: 0.25, depthWrite: false });
function bubble() {
  const g = new T.Group();
  g.add(mesh(GEO.sphere, bubbleSkin, 0, 0, 0, 0.55), mesh(GEO.sphere, glow("#ff8fc8"), 0, 0, 0, 0.17), mesh(GEO.sphere, glow("#ffffff"), -0.2, 0.26, -0.2, 0.09, 0.05, 0.09));
  return g;
}

// Морская звезда-щитоносец: пять лучей, светлое сердце и кольцо щита
function star() {
  const g = new T.Group();
  const skin = enamel("#ff8fc4", 0.42);
  const tip = enamel("#ffd1e8", 0.5);
  const body = new T.Group();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const arm = mesh(GEO.cone, skin, Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5, 0.26, 0.82, 0.14);
    arm.rotation.set(Math.PI / 2, 0, 0);
    const holder = new T.Group();
    holder.rotation.y = a;
    arm.position.set(0, 0, 0.52);
    holder.add(arm, mesh(GEO.sphere, tip, 0, 0.02, 0.92, 0.1));
    body.add(holder);
  }
  body.add(mesh(GEO.sphere, skin, 0, 0, 0, 0.42, 0.22, 0.42), mesh(GEO.sphere, glow("#fff2a8"), 0, 0.14, 0, 0.2, 0.1, 0.2));
  const halo = mesh(GEO.ring, glow("#9ffcff"), 0, 0.05, 0, 1.25);
  halo.rotation.x = Math.PI / 2;
  g.add(body, halo);
  g.userData.body = body;
  g.userData.halo = halo;
  return g;
}

// Сундучок-поплавок: не враг, внутри бонус
function chest() {
  const g = new T.Group();
  const wood = enamel("#c27a3f", 0.55);
  const gold = glow("#ffe07a");
  g.add(mesh(GEO.box, wood, 0, 0, 0, 0.95, 0.55, 0.7), mesh(GEO.box, wood, 0, 0.36, 0, 0.98, 0.24, 0.72),
    mesh(GEO.box, gold, 0, 0.02, -0.36, 0.2, 0.26, 0.06), mesh(GEO.box, gold, -0.5, 0.15, 0, 0.06, 0.82, 0.74), mesh(GEO.box, gold, 0.5, 0.15, 0, 0.06, 0.82, 0.74),
    mesh(GEO.sphere, glow("#fff1a0"), 0, 0.62, 0, 0.16));
  const float = mesh(GEO.sphere, enamel("#ff6f8f", 0.3), 0, 1.15, 0, 0.32);
  const string = mesh(GEO.tube, pale, 0, 0.83, 0, 0.015, 0.4, 0.015);
  g.add(float, string, mesh(GEO.sphere, pale, -0.1, 1.27, -0.18, 0.08));
  g.userData.float = float;
  return g;
}

// Черепаха-крепость: панцирь-крепость с тремя башенками; голова и ласты прячутся в панцирь
function turtle() {
  const g = new T.Group();
  const shellMat = enamel("#3d9a72", 0.45);
  const plate = enamel("#2b7558", 0.5);
  const skin = enamel("#9ad7a2", 0.5);
  const shell = new T.Group();
  shell.add(mesh(GEO.sphere, shellMat, 0, 0.35, 0.1, 1.95, 1.05, 2.15), mesh(GEO.tube, enamel("#e9d18a", 0.55), 0, -0.02, 0.1, 2.05, 0.28, 2.25));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    shell.add(mesh(GEO.low, plate, Math.sin(a) * 1.15, 0.92, 0.1 + Math.cos(a) * 1.25, 0.45, 0.2, 0.45));
  }
  shell.add(mesh(GEO.low, plate, 0, 1.3, 0.1, 0.55, 0.25, 0.55));
  const turrets = [];
  for (const [x, z] of [[-0.95, -0.3], [0.95, -0.3], [0, 0.85]]) {
    const turret = new T.Group();
    turret.position.set(x, 1.25, z);
    turret.add(mesh(GEO.tube, enamel("#6f8fa6", 0.3, 0.45), 0, 0, 0, 0.26, 0.4, 0.26), mesh(GEO.sphere, emberGlow, 0, 0.26, -0.18, 0.13));
    shell.add(turret);
    turrets.push(turret);
  }
  g.add(shell);
  const head = new T.Group();
  head.position.set(0, 0.25, -2.0);
  head.add(mesh(GEO.sphere, skin, 0, 0, -0.3, 0.62, 0.52, 0.66));
  for (const s of [-1, 1]) head.add(mesh(GEO.sphere, pale, s * 0.28, 0.2, -0.78, 0.16), mesh(GEO.sphere, ink, s * 0.3, 0.22, -0.9, 0.08));
  head.add(mesh(GEO.box, enamel("#6fb98a", 0.5), 0, -0.18, -0.85, 0.36, 0.06, 0.12));
  g.add(head);
  const limbs = [];
  for (const [x, z] of [[-1.7, -1.1], [1.7, -1.1], [-1.5, 1.3], [1.5, 1.3]]) {
    const flipper = new T.Group();
    flipper.position.set(x, 0, z);
    flipper.add(mesh(GEO.sphere, skin, Math.sign(x) * 0.35, 0, 0, 0.75, 0.16, 0.38));
    g.add(flipper);
    limbs.push(flipper);
  }
  g.userData = { shell, head, flippers: limbs, turrets };
  return g;
}

export const enemyModels = { crab, jelly, mine, puffer, eel, titan, boss: kraken, ray, bubble, star, chest, turtle };

// Капсулы бонусов: стеклянный шар, внутри знак бонуса своего цвета
export const POWER_COLOR = { spread: "#ffe066", bubble: "#7fe8ff", torpedo: "#ff9a4d", freeze: "#c8f0ff", repair: "#7dff9a" };
export function capsule(kind) {
  const g = new T.Group();
  const color = POWER_COLOR[kind];
  const core = glow(color);
  g.add(mesh(GEO.sphere, bubbleSkin, 0, 0, 0, 0.48));
  const inner = new T.Group();
  if (kind === "spread") for (let i = -1; i <= 1; i++) inner.add(mesh(GEO.sphere, core, i * 0.17, 0, 0, 0.09));
  else if (kind === "bubble") inner.add(mesh(GEO.ring, core, 0, 0, 0, 0.24), mesh(GEO.sphere, core, 0, 0, 0, 0.1));
  else if (kind === "torpedo") {
    const body = mesh(GEO.tube, core, 0, 0, 0, 0.08, 0.42, 0.08);
    body.rotation.z = Math.PI / 2;
    inner.add(body);
  } else if (kind === "freeze") inner.add(mesh(GEO.spark, core, 0, 0, 0, 0.2, 0.26, 0.2));
  else inner.add(mesh(GEO.box, core, 0, 0, 0, 0.36, 0.11, 0.11), mesh(GEO.box, core, 0, 0, 0, 0.11, 0.36, 0.11));
  g.add(inner, mesh(GEO.ring, core, 0, 0, 0, 0.62));
  g.userData.inner = inner;
  return g;
}

// Торпеда: оранжевый корпус, светящийся хвост
const torpedoBody = enamel("#ffb36b", 0.3, 0.3);
export function torpedo() {
  const g = new T.Group();
  const body = mesh(GEO.tube, torpedoBody, 0, 0, 0, 0.11, 0.62, 0.11);
  body.rotation.x = Math.PI / 2;
  const nose = mesh(GEO.cone, ink, 0, 0, -0.42, 0.11, 0.22, 0.11);
  nose.rotation.x = -Math.PI / 2;
  g.add(body, nose, mesh(GEO.sphere, glow("#ffe0a0"), 0, 0, 0.36, 0.1));
  return g;
}

// Рыбка для стаек у дна: тело и хвост одним куском, нос смотрит в −z; красится общим материалом стаи
export function fishGeometry() {
  const body = new T.SphereGeometry(1, 10, 7).toNonIndexed();
  body.scale(0.13, 0.19, 0.36);
  const tail = new T.ConeGeometry(0.2, 0.26, 4).toNonIndexed();
  tail.scale(0.22, 1, 1);
  tail.rotateX(-Math.PI / 2); // остриём к телу
  tail.translate(0, 0, 0.44);
  const fish = new T.BufferGeometry();
  for (const name of ["position", "normal"]) {
    const a = body.getAttribute(name).array;
    const b = tail.getAttribute(name).array;
    const joined = new Float32Array(a.length + b.length);
    joined.set(a);
    joined.set(b, a.length);
    fish.setAttribute(name, new T.BufferAttribute(joined, 3));
  }
  const p = fish.getAttribute("position");
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i);
    const stripe = Math.abs(z + y * .3) < .09 && y > -.1;
    const luminance = stripe ? .60 : z > .29 ? .88 : 1;
    colors.set([luminance, luminance * (y < 0 ? 1 : .82), luminance * .73], i * 3);
  }
  fish.setAttribute("color", new T.BufferAttribute(colors, 3));
  return fish;
}

export function pearl(rare) {
  const g = new T.Group();
  const size = rare ? 0.51 : 0.24;
  g.add(mesh(GEO.sphere, rare ? goldGlow : glassLight, 0, 0, 0, size),
    mesh(GEO.ring, rare ? lilac : laserBlue, 0, 0, 0, size * 1.48));
  return g;
}
