// Персонажи и тени. Игрок — ребёнок в жёлтом дождевике с фонарём и банкой за спиной;
// помощники — лисёнок, зайка и медвежонок. Тени — тёмные дымки со светящимися глазами.
import { T, TAU, hot, lerp, damp, clamp, GLSL_NOISE } from "./kit.js?v=16ea7301";
import { rimmed, U } from "./world.js?v=lantern-route6";
import { kindOf } from "./config.js?v=16ea7301";

const std = (color, rim = "#8a96ff", strength = 0.5) => rimmed(new T.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 }), rim, 2.4, strength);
const basic = (color, k = 1) => new T.MeshBasicMaterial({ color: hot(color, k) });
const G = {
  ball: new T.SphereGeometry(1, 20, 14),
  ballLo: new T.SphereGeometry(1, 10, 8),
  cap: new T.CapsuleGeometry(1, 1, 4, 10),
  cone: new T.ConeGeometry(1, 1, 12),
  cyl: new T.CylinderGeometry(1, 1, 1, 12),
  box: new T.BoxGeometry(1, 1, 1),
  torus: new T.TorusGeometry(1, 0.28, 8, 20),
};
function part(geo, material, parent, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

function curve(parent,points,r,material,steps=14){
  return part(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),steps,r,7,false),material,parent);
}
function lockMesh(parent,points,material,thick,width=.95) {
  const N=17,K=8,curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const frames=curve.computeFrenetFrames(N,false),positions=[],indices=[];
  for(let i=0;i<=N;i++){
    const u=i/N, p=curve.getPointAt(u);
    // Each curl narrows at its tip and has its own anisotropic cross-section.
    const r=thick*(.48+.53*Math.sin(Math.PI*Math.pow(u,.74)))*(1-.92*Math.pow(u,4));
    for(let k=0;k<K;k++){
      const a=k/K*TAU;
      const q=p.clone().addScaledVector(frames.normals[i],Math.cos(a)*r*width).addScaledVector(frames.binormals[i],Math.sin(a)*r);
      positions.push(q.x,q.y,q.z);
      if(i){
        const prev=(i-1)*K, row=i*K,j=(k+1)%K;
        indices.push(prev+k,prev+j,row+k,prev+j,row+j,row+k);
      }
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(indices);geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.computeVertexNormals();return part(geo,material,parent);
}
function hikePack(parent, rim, leather, brass) {
  const marker = new T.Group();
  marker.name = "Explorer satchel";
  marker.position.set(0,1.8,-.52);
  parent.add(marker);
  const suede=std("#8c5534",rim,.31), seam=std("#ca925d",rim,.21);
  const canvas=std("#9c8060",rim,.19), fold=std("#645643",rim,.20);
  const body=part(G.ball,suede,marker,0,-.08,-.105,.62,.56,.40);
  body.rotation.x=.17;
  const flap=part(G.ball,leather,marker,0,.142,-.336,.53,.26,.18);
  flap.rotation.x=-.19;
  curve(marker,[[-.48,.117,-.414],[-.26,.022,-.504],[.04,-.013,-.509],[.30,.034,-.492],[.48,.12,-.401]],.018,seam,20);
  curve(marker,[[-.49,-.13,-.30],[-.40,-.42,-.34],[0,-.53,-.35],[.40,-.42,-.34],[.49,-.13,-.30]],.021,leather,18);
  const roll = new T.Group();
  roll.name = "Rolled blanket with layered ends";
  roll.position.set(0,.44,-.13);marker.add(roll);
  part(G.cyl,canvas,roll,0,0,0,.208,1.22,.208).rotation.z=Math.PI*.5;
  for(const s of [-1,1]){
    part(G.cyl,fold,roll,s*.608,0,0,.203,.022,.203).rotation.z=Math.PI*.5;
    const rings=Array.from({length:34},(_,i)=>{
      const t=i/33,a=t*TAU*2.7;
      const r=.028+t*.15;
      return [s*.622,Math.cos(a)*r,Math.sin(a)*r];
    });
    curve(roll,rings,.014,seam,45);
    part(G.torus,leather,roll,s*.398,0,0,.192,.192,.093).rotation.y=Math.PI*.5;
    const strap=part(G.box,leather,marker,s*.40,.089,-.43,.098,.51,.055);
    strap.rotation.x=s*.21;
    const frame=part(G.box,brass,marker,s*.403,-.065,-.474,.136,.14,.037);
    frame.rotation.z=s*.072;
    part(G.box,leather,marker,s*.403,-.065,-.499,.082,.084,.013);
    part(G.box,brass,marker,s*.404,-.069,-.509,.099,.017,.020);
    for(let i=0;i<5;i++){
      const stitch=part(G.box,seam,marker,s*(.425-i*.021),-.43-i*.009,-.357-i*.006,.012,.023,.013);
      stitch.rotation.z=s*-.28;
    }
  }
  return marker;
}

const lanternPane = (()=>{
  const canvas=document.createElement("canvas");canvas.width=384;canvas.height=96;
  const g=canvas.getContext("2d");
  const glow=g.createLinearGradient(0,0,0,96);
  glow.addColorStop(0,"#b96328");glow.addColorStop(.21,"#ffd59b");glow.addColorStop(.63,"#fff8d5");glow.addColorStop(1,"#e7a14b");
  g.fillStyle=glow;g.fillRect(0,0,384,96);
  function leaf(x,y,angle,scale){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-6,-9,0,-18);
    g.quadraticCurveTo(6,-9,0,0);g.fill();g.restore();
  }
  for(let n=0;n<6;n++){
    const x=n*64;
    g.fillStyle="#95532d";g.fillRect(x+1,0,3,96);
    g.strokeStyle="#9f632f";g.lineWidth=2;g.beginPath();g.moveTo(x+31,81);
    g.bezierCurveTo(x+21,66,x+26,37,x+41,25);g.stroke();
    g.fillStyle="#ad6b35";
    leaf(x+27,62,-.80,.94);leaf(x+32,50,.72,1.05);leaf(x+37,40,.61,.90);leaf(x+39,27,.35,.74);
    g.fillStyle="#ffedd1";
    for(const [a,b] of [[11,19],[15,66],[48,43],[54,55],[42,73]])g.fillRect(x+a,b,1.6,2.4);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
})();
// Фонарь в руке: рамка, тёплое стекло, ручка
function lantern(parent, scale = 1) {
  const g = new T.Group();
  const iron = new T.MeshStandardMaterial({ color: "#92542c", roughness: 0.32, metalness: 0.62, emissive: "#622412", emissiveIntensity: 0.25 });
  const glass = basic("#ffc86a", 2.45);glass.map=lanternPane;
  const edge=new T.MeshStandardMaterial({color:"#df9a4f",metalness:.61,roughness:.37,emissive:"#6d371d",emissiveIntensity:.28});
  part(G.cyl, iron, g, 0, 0.32, 0, 0.282, 0.067, 0.282);
  part(G.cyl, iron, g, 0, -0.32, 0, 0.236, 0.067, 0.236);
  const glassMesh = part(new T.CylinderGeometry(.252,.205,.604,6,1,true),glass,g);
  glassMesh.name="etched-lantern-panes";
  for(let i=0;i<6;i++){
    const a=i/6*TAU,x=Math.sin(a),z=Math.cos(a);
    curve(g,[[x*.208,-.305,z*.208],[x*.233,0,z*.233],[x*.253,.305,z*.253]],.0125,iron,9);
    for(const y of [-.314,.332])part(G.ballLo,edge,g,x*.239,y,z*.239,.022,.021,.022);
  }
  for(const [r,y] of [[.267,.32],[.225,-.33]]){
    const border=part(new T.TorusGeometry(r,.012,6,18),edge,g,0,y,0);
    border.rotation.x=Math.PI/2;
  }
  part(G.cone, iron, g, 0, 0.46, 0, 0.24, 0.22, 0.24);
  const h=part(new T.TorusGeometry(.145,.024,8,24),iron,g,0,.65,0,1.0,1.12,1);
  h.rotation.y=.35;
  g.scale.setScalar(scale);
  parent.add(g);
  return { g, glass: glassMesh };
}

const LOOK = {
  player: { coat: "#69685a", skin: "#f6b899", legs: "#493a4c", boots: "#603a3a", scarf: "#ac2540", rim: "#6f86ff" },
  fox: { coat: "#f08a3a", belly: "#fff1e2", legs: "#3a2a24", scarf: "#5ad0ff", rim: "#ffb27a" },
  bunny: { coat: "#dedbe9", belly: "#ffffff", legs: "#b7b3c8", scarf: "#ff6fb4", inner: "#ffb3c8", rim: "#c8d0ff" },
  bear: { coat: "#9a6a46", belly: "#e3c39a", legs: "#6a4630", scarf: "#7cdc6a", rim: "#ffc8a0" },
};

export function makeCharacter(kind) {
  const L = LOOK[kind];
  const root = new T.Group();
  const body = new T.Group(); // качается при беге
  root.add(body);
  const coat = std(L.coat, L.rim);
  const skin = std(L.skin || L.coat, L.rim);
  const legsMat = std(L.legs, L.rim, 0.3);
  const scarfMat = std(L.scarf, L.rim, 0.3);
  const dark = new T.MeshBasicMaterial({ color: "#14121c" });
  const shine = basic("#ffffff", 1.6);
  const isKid = kind === "player";
  const s = isKid ? 1 : 0.92;
  // ноги
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new T.Group();
    hip.position.set(side * 0.3 * s, 1.0 * s, 0);
    body.add(hip);
    part(G.cap, legsMat, hip, 0, -0.42 * s, 0, 0.2 * s, 0.32 * s, 0.2 * s);
    part(G.ball, isKid ? std(L.boots, L.rim, 0.3) : legsMat, hip, 0, -0.86 * s, 0.08 * s, 0.26 * s, 0.17 * s, 0.34 * s);
    legs.push(hip);
  }
  // туловище
  const torso = new T.Group();
  body.add(torso);
  part(G.ball, coat, torso, 0, 1.62 * s, 0, 0.72 * s, 0.82 * s, 0.64 * s);
  const leather = isKid ? std("#5a342e",L.rim,.27) : null;
  const sleeve = isKid ? std("#d0b795",L.rim,.34) : coat;
  const buckle = isKid ? new T.MeshStandardMaterial({color:"#bc822d",metalness:.63,roughness:.38}) : null;
  let cape = null, capeTail = null, curls = null, fieldPack = null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (isKid) {
    part(G.ball,sleeve,torso,0,1.96,.21,.53,.49,.5);
    const vest=part(G.ball,coat,torso,0,1.53,.1,.743,.64,.65);
    vest.rotation.x=-.11;
    const strap=part(G.box,leather,torso,.076,1.74,.65,.116,1.03,.099);
    strap.rotation.z=.51;
    const edge=part(G.box,std("#ab7144",L.rim,.20),torso,.124,1.75,.699,.025,.97,.027);
    edge.rotation.z=.51;
    part(G.box,leather,torso,0,1.11,.40,1.17,.145,.49).rotation.z=.055;
    const b=part(G.box,buckle,torso,.18,1.14,.68,.235,.17,.061);b.rotation.z=.055;
    part(G.box,leather,torso,.18,1.14,.714,.166,.106,.023).rotation.z=.055;
    const pouch=part(G.ball,leather,torso,-.56,1.04,.39,.244,.22,.151);
    pouch.rotation.z=-.23;
    part(G.box,buckle,torso,-.55,1.081,.535,.095,.064,.043).rotation.z=-.23;
    fieldPack=hikePack(torso,L.rim,leather,buckle);

  } else part(G.ball, std(L.belly, L.rim), torso, 0, 1.55 * s, 0.32 * s, 0.48 * s, 0.6 * s, 0.38 * s);
  // шарф
  const scarf = part(G.torus, scarfMat, torso, 0, 2.28 * s, 0, 0.52 * s, 0.52 * s, 0.5 * s);
  scarf.rotation.x = Math.PI / 2;
  if(isKid) {
    cape=new T.Group();cape.position.set(-.39,2.29,-.16);torso.add(cape);
    const sh=new T.Shape();sh.moveTo(.10,.09);sh.bezierCurveTo(-.31,-.02,-.64,-.25,-1.23,.03);
    sh.quadraticCurveTo(-1.06,-.32,-1.34,-.53);sh.bezierCurveTo(-.93,-.33,-.60,-.69,-.32,-.34);
    sh.quadraticCurveTo(-.04,-.11,.10,-.08);sh.closePath();
    const cloth=part(new T.ExtrudeGeometry(sh,{depth:.038,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelSegments:2,curveSegments:12}),scarfMat,cape);
    cloth.rotation.y=.34;
    // The short tail hangs from the same knot, then lifts at speed.
    capeTail=new T.Group();
    capeTail.position.set(.03,-.061,.035);
    cape.add(capeTail);
    const flutter=new T.Shape();
    flutter.moveTo(.06,.015);flutter.bezierCurveTo(-.19,.035,-.44,-.14,-.91,-.055);
    flutter.quadraticCurveTo(-.68,-.20,-.94,-.31);
    flutter.bezierCurveTo(-.55,-.26,-.34,-.32,-.13,-.11);
    flutter.lineTo(.06,-.082);flutter.closePath();
    const tail=part(new T.ExtrudeGeometry(flutter,{depth:.025,bevelEnabled:true,bevelThickness:.010,bevelSize:.014,bevelSegments:1,curveSegments:9}),
      std("#b85238",L.rim,.28),capeTail);
    tail.position.z=.036;
    curve(tail,[[-.03,-.07,.041],[-.29,-.16,.041],[-.58,-.251,.039],[-.824,-.262,.04]],.007,std("#e2af62",L.rim,.20),10);
    curve(cloth,[[-.66,-.28,.046],[-.84,-.23,.048],[-1.064,-.351,.044]],.012,std("#d99448",L.rim,.25),8);
    for(const [x,y,r] of [[-.70,-.26,.5],[-.84,-.22,-.62],[-.97,-.29,.87]]){
      part(G.ballLo,std("#e2af62",L.rim,.20),cloth,x,y,.048,.019,.063,.010).rotation.z=r;
    }
  }else{
    const tail=part(G.box,scarfMat,torso,.3*s,1.95*s,.45*s,.22*s,.6*s,.08*s);
    tail.rotation.z=.25;
  }
  // руки
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new T.Group();
    sh.position.set(side * 0.72 * s, 2.15 * s, 0);
    torso.add(sh);
    part(G.cap,isKid?sleeve:std(L.coat,L.rim),sh,0,-.31*s,0,.224*s,.23*s,.205*s);
    if(isKid) {
      part(G.cap,skin,sh,0,-.60,0,.117,.18,.126);
      part(G.cyl,leather,sh,0,-.721,0,.146,.11,.15);
    }
    part(G.ball,isKid?leather:skin,sh,0,-.82*s,0,.17*s);
    sh.rotation.z = side * 0.18;
    arms.push(sh);
  }
  // голова
  const head = new T.Group();
  head.position.y = 2.9 * s;
  torso.add(head);
  if (isKid) {
    const hair=std("#6d3029","#c37b55",.38), top=std("#ab5334","#e6a862",.39), deep=std("#4e2429","#ad5f55",.38);
    part(G.ball,hair,head,0,.092,-.141,.665,.663,.641);
    part(G.ball,skin,head,0,-.057,.196,.565,.568,.551);
    part(G.ball,skin,head,0,-.237,.448,.42,.327,.291);
    part(G.ballLo,skin,head,0,-.098,.721,.096,.073,.064);
    for(const side of [-1,1]) {
      part(G.ballLo,skin,head,side*.541,-.067,.07,.092,.153,.102);
      part(G.ballLo,std("#d47166",L.rim,.18),head,side*.575,-.07,.116,.048,.092,.068);
    }
    const recipes=[
      [[.12,.591,-.21],[-.13,.669,.215],[-.37,.362,.598],[-.516,.25,.482]],
      [[.26,.54,-.22],[.074,.678,.29],[-.133,.466,.687],[-.372,.31,.632]],
      [[.08,.61,-.32],[-.246,.57,-.16],[-.53,.29,.198],[-.627,-.04,.330]],
      [[.32,.522,-.43],[.547,.486,-.11],[.64,.239,.237],[.554,.073,.340]],
      [[.29,.60,-.31],[.468,.566,.201],[.512,.397,.482],[.354,.293,.578]],
      [[-.34,.441,-.46],[-.589,.134,-.319],[-.619,-.104,-.041],[-.701,-.272,.072]],
      [[.44,.399,-.408],[.609,.118,-.27],[.600,-.162,-.06],[.676,-.269,.019]],
      [[-.12,.527,-.582],[-.40,.32,-.623],[-.44,.065,-.547],[-.425,-.257,-.314]]
    ];
    recipes.forEach((v,i)=>{lockMesh(head,v,[hair,top,deep][i%3],.157+(i%2)*.021,.76);});
    curls=new T.Group();curls.position.set(.03,-.34,-.54);head.add(curls);
    for(let i=0;i<5;i++){
      const z=-.21-i*.042,x=(i-1.6)*.074;
      lockMesh(curls,[[0,.16,.12],[x,.03,z],[x+.03,-.34,z-.18],[x-.22,-.47,z-.245]],[hair,deep,top][i%3],.147,.83);
    }
    for(const side of [-1,1]){
      curve(head,[[side*.14,.215,.724],[side*.247,.253,.693],[side*.356,.209,.631]],.027,deep,9);
      part(G.ballLo,std("#de7666",L.rim,.23),head,side*.327,-.167,.652,.122,.069,.043);
      for(let j=0;j<4;j++)part(G.ballLo,std("#b66857",L.rim,.21),head,side*(.167+j*.036),-.103-.014*(j%2),.719-j*.012,.013,.012,.008);
    }
    part(G.ballLo,std("#62273e",L.rim,.22),head,.008,-.287,.725,.153,.083,.029);
    part(G.ballLo,std("#f08e89",L.rim,.18),head,.012,-.312,.741,.092,.038,.017);
    part(G.ballLo,std("#fff3da",L.rim,.21),head,.009,-.269,.752,.104,.018,.014);
  } else {
    part(G.ball, std(L.coat, L.rim), head, 0, 0, 0, 0.66, 0.6, 0.6);
    if (kind === "fox") {
      part(G.cone, std(L.belly, L.rim), head, 0, -0.12, 0.62, 0.26, 0.5, 0.22).rotation.x = Math.PI / 2;
      part(G.ballLo, dark, head, 0, -0.1, 0.9, 0.08);
      for (const side of [-1, 1]) {
        const ear = part(G.cone, std(L.coat, L.rim), head, side * 0.36, 0.62, -0.02, 0.2, 0.5, 0.12);
        ear.rotation.z = -side * 0.25;
        part(G.cone, std("#3a2a24", L.rim), head, side * 0.36, 0.76, 0.02, 0.1, 0.26, 0.06).rotation.z = -side * 0.25;
      }
    } else if (kind === "bunny") {
      part(G.ball, std(L.belly, L.rim), head, 0, -0.18, 0.42, 0.32, 0.24, 0.24);
      part(G.ballLo, std("#ff8fb0", L.rim), head, 0, -0.08, 0.62, 0.07);
      for (const side of [-1, 1]) {
        const ear = new T.Group();
        ear.position.set(side * 0.24, 0.5, -0.05);
        ear.rotation.z = -side * 0.15;
        head.add(ear);
        part(G.cap, std(L.coat, L.rim), ear, 0, 0.55, 0, 0.14, 0.42, 0.08);
        part(G.cap, std(L.inner, L.rim), ear, 0, 0.55, 0.04, 0.08, 0.34, 0.05);
      }
    } else {
      part(G.ball, std(L.belly, L.rim), head, 0, -0.16, 0.48, 0.3, 0.22, 0.2);
      part(G.ballLo, dark, head, 0, -0.06, 0.66, 0.09, 0.07, 0.06);
      for (const side of [-1, 1]) {
        part(G.ball, std(L.coat, L.rim), head, side * 0.46, 0.46, -0.05, 0.2, 0.2, 0.12);
        part(G.ball, std(L.belly, L.rim), head, side * 0.46, 0.46, 0.0, 0.11, 0.11, 0.08);
      }
    }
  }
  // глаза с бликами
  const eyes = [];
  for (const side of [-1, 1]) {
    if(isKid){
      const e=new T.Group();e.position.set(side*.222,.050,.662);e.rotation.y=side*.16;head.add(e);
      part(G.ballLo,std("#402d38",L.rim,.14),e,0,0,0,.139,.161,.094);
      part(G.ballLo,std("#fff8e6",L.rim,.12),e,0,-.004,.026,.128,.145,.076);
      part(G.ballLo,std("#a66b34",L.rim,.19),e,.018,.005,.087,.078,.099,.036);
      part(G.ballLo,dark,e,.023,.009,.112,.053,.069,.023);
      part(G.ballLo,shine,e,-.010,.041,.131,.024,.027,.014);
      part(G.ballLo,shine,e,.055,-.017,.13,.01,.012,.010);
      e.userData.open=1;eyes.push(e);
    }else{
      const e = part(G.ballLo, dark, head, side * 0.21, 0.02, .55, 0.1, 0.13, 0.06);
      part(G.ballLo, shine, e, 0.35, 0.35, 0.6, 0.35);
      e.userData.open=.13;eyes.push(e);
    }
  }
  // хвост у зверят
  let tailBit = null;
  if (kind === "fox") {
    tailBit = new T.Group();
    tailBit.position.set(0, 1.2, -0.55);
    body.add(tailBit);
    const tb = part(G.ball, std(L.coat, L.rim), tailBit, 0, 0.2, -0.45, 0.32, 0.32, 0.7);
    tb.rotation.x = 0.6;
    part(G.ball, std(L.belly, L.rim), tailBit, 0, 0.55, -0.95, 0.2, 0.2, 0.25);
  } else if (kind === "bunny") {
    tailBit = new T.Group();
    tailBit.position.set(0, 1.25, -0.6);
    body.add(tailBit);
    part(G.ball, std("#ffffff", L.rim), tailBit, 0, 0, 0, 0.26);
  } else if (kind === "bear") {
    tailBit = new T.Group();
    tailBit.position.set(0, 1.2, -0.6);
    body.add(tailBit);
    part(G.ball, std(L.coat, L.rim), tailBit, 0, 0, 0, 0.16);
  }
  // фонарь в правой руке
  const lampGrip = new T.Group();
  lampGrip.position.set(.02,-.64*s,.12);
  arms[1].add(lampGrip);
  const lamp = lantern(lampGrip, isKid ? 1 : .85);
  // Pivot at the handle, so the cage swings below the unmoving grip.
  lamp.g.position.y=-.61*s;
  // банка светлячков за спиной (у игрока)
  let jar = null;
  const jarDots = [];
  if (isKid) {
    jar = new T.Group();
    jar.position.set(0, -.025, -.57);
    jar.rotation.x = -0.15;
    fieldPack.add(jar);
    const glass = new T.Mesh(G.cyl, new T.MeshStandardMaterial({ color: "#bfe6ff", transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false }));
    glass.scale.set(0.36, 0.72, 0.36);
    jar.add(glass);
    part(G.cyl, std("#8a5a3a", L.rim, 0.2), jar, 0, 0.42, 0, 0.38, 0.12, 0.38);
    part(G.box, std("#8a5a3a", L.rim, 0.2), jar, 0, 0.1, 0.36, 0.08, 0.9, 0.05);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = i === 0 ? 0 : 0.18;
      const dot = part(G.ballLo, basic("#ffd03c", 3), jar, Math.cos(a) * r, -0.22 + (i % 3) * 0.17, Math.sin(a) * r, 0.085);
      dot.visible = false;
      jarDots.push(dot);
    }
  }
  // палочка с зефиром в левой руке
  const stick = new T.Group();
  stick.position.set(0, -0.82 * s, 0.1);
  arms[0].add(stick);
  const stickRod = part(G.cyl, std("#7a5236", L.rim, 0.2), stick, 0, 0, 0.55, 0.025, 1.2, 0.025);
  stickRod.rotation.x = Math.PI / 2;
  const mallowMat = std("#fff6ee", "#ffd8c0", 0.4);
  const mallows = [part(G.cyl, mallowMat, stick, 0, 0, 1.0, 0.11, 0.16, 0.11), part(G.cyl, mallowMat, stick, 0, 0, 1.2, 0.11, 0.16, 0.11), part(G.cyl, mallowMat, stick, 0, 0, 0.8, 0.11, 0.16, 0.11)];
  mallows.forEach((m) => (m.rotation.x = Math.PI / 2));
  stick.visible = false;
  // ледяная корка (заморозка)
  const ice = new T.Mesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ color: "#bfe8ff", emissive: "#4a8cff", emissiveIntensity: 0.6, transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.1, flatShading: true, depthWrite: false }),
  );
  ice.scale.set(1.25 * s, 2.0 * s, 1.15 * s);
  ice.position.y = 1.85 * s;
  ice.visible = false;
  root.add(ice);
  // мягкая тень под ногами
  const blob = new T.Mesh(new T.CircleGeometry(0.95 * s, 20), new T.MeshBasicMaterial({ color: "#000010", transparent: true, opacity: 0.45, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.04;
  root.add(blob);

  const st = { phase: Math.random() * 6, yaw: 0, blink: 2 + Math.random() * 3, hop: 0, cook: 0, thaw: 0, look: 0 };
  return {
    kind,
    root,
    lampGlass: lamp.glass,
    lampWorld: new T.Vector3(),
    // a — человек из правил забега; extra: { cooking, holding, happy, t }
    animate(a, dt, t, extra = {}) {
      root.position.set(a.x, 0, a.z);
      const speed = Math.hypot(a.vx || 0, a.vz || 0);
      const frozen = !!a.frozen;
      ice.visible = frozen;
      if (frozen) {
        ice.rotation.y += dt * 0.2;
        const shiver = Math.sin(t * 40) * 0.015;
        body.position.x = shiver;
        return;
      }
      body.position.x = 0;
      // поворот по движению
      if (speed > 0.5) st.yaw = Math.atan2(a.vx, a.vz);
      else if (extra.face != null) st.yaw = extra.face;
      let dy = st.yaw - root.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * (1 - Math.exp(-12 * dt));
      // бег
      const k = clamp(speed / 14, 0, 1.2);
      st.phase += dt * (3 + speed * 0.62);
      const sw = Math.sin(st.phase) * 0.75 * k;
      legs[0].rotation.x = sw;
      legs[1].rotation.x = -sw;
      arms[0].rotation.x = -sw * 0.8;
      arms[1].rotation.x = sw * 0.5 - 0.15;
      // прыжок радости
      if (extra.happy) st.hop += dt * 7;
      const hop = extra.happy ? Math.abs(Math.sin(st.hop)) * 0.9 : 0;
      body.position.y = Math.abs(Math.sin(st.phase)) * 0.16 * k + Math.sin(t * 2.2 + st.phase) * 0.025 * (1 - k) + hop;
      torso.rotation.x = 0.12 * k;
      // поймал: подпрыгнул и вскинул руку
      if (a.catchAnim > 0) {
        arms[1].rotation.x = -2.2 * (a.catchAnim / 0.4);
        body.position.y += Math.sin((a.catchAnim / 0.4) * Math.PI) * 0.35;
      }
      // жарит зефир: левая рука к костру
      st.cook = damp(st.cook, extra.cooking ? 1 : 0, 8, dt);
      arms[0].rotation.x = lerp(arms[0].rotation.x, -1.25, st.cook);
      stick.visible = (a.snacks || 0) > 0 || st.cook > 0.05;
      const snacks = a.snacks || 0;
      mallows.forEach((m, i) => (m.visible = i < Math.max(snacks, st.cook > 0.05 ? snacks + 1 : 0)));
      if (st.cook > 0.05) {
        const roast = clamp(extra.cookT || 0, 0, 1);
        mallowMat.color.setRGB(1, lerp(0.96, 0.72, roast), lerp(0.92, 0.42, roast));
      } else mallowMat.color.set("#fff6ee");
      // размораживает друга: фонарь вперёд
      st.thaw = damp(st.thaw, extra.thawing ? 1 : 0, 8, dt);
      arms[1].rotation.x = lerp(arms[1].rotation.x, -1.4, st.thaw);
      // моргание
      st.blink -= dt;
      const closed = st.blink < 0.12;
      if (st.blink < 0) st.blink = 2 + Math.random() * 4;
      for (const e of eyes) e.scale.y = e.userData.open*(closed ? .16 : 1);
      const clothMotion=motion.matches ? 0 : 1;
      if(fieldPack){
        fieldPack.rotation.x=clothMotion*(Math.sin(st.phase+.4)*.105*k+.03*k);
        fieldPack.rotation.z=clothMotion*Math.cos(st.phase+.12)*.067*k;
        fieldPack.position.y=1.8+clothMotion*Math.sin(st.phase*2+.6)*.024*k;
      }
      if(cape){
        cape.rotation.y=.26+clothMotion*Math.sin(t*5+st.phase)*(.12+.28*k);
        cape.rotation.x=clothMotion*Math.sin(t*6)*.15*k;
        capeTail.rotation.y=.36+clothMotion*Math.sin(t*6.6+st.phase+.8)*(.12+.39*k);
        capeTail.rotation.z=clothMotion*(k*.22+Math.sin(t*8.6+st.phase+1.1)*.14);
      }
      lampGrip.rotation.x=clothMotion*(-Math.sin(st.phase+.52)*.38*k + .15*st.thaw);
      lampGrip.rotation.z=clothMotion*Math.sin(st.phase*.52+1)*(.055+.19*k);
      if(curls){curls.rotation.y=clothMotion*Math.sin(t*5+st.phase)*(.10+.14*k);curls.rotation.x=clothMotion*(.17*k+Math.sin(t*6)*.09);}
      head.rotation.y = Math.sin(t * 0.6 + st.phase * 0.1) * 0.25 * (1 - k);
      if (tailBit) tailBit.rotation.y = Math.sin(t * 3 + st.phase) * 0.35;
      // банка: точки цвета пойманных
      if (jar) {
        const list = a.jar || [];
        jarDots.forEach((d, i) => {
          d.visible = i < list.length;
          if (d.visible) d.material.color.set(kindOf(list[i]).color).multiplyScalar(3);
        });
      }
      // фонарь мерцает
      lamp.glass.material.color.setRGB(1, 0.78, 0.42).multiplyScalar(2.2 + Math.sin(t * 9 + st.phase) * 0.2);
      lamp.glass.getWorldPosition(this.lampWorld);
    },
    setVisible(v) {
      root.visible = v;
    },
  };
}

// ---------- Тени ----------
const shadowGeo = new T.SphereGeometry(1, 28, 20);
function shadowMaterial(rim) {
  return new T.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSeed: { value: Math.random() * 10 }, uRim: { value: new T.Color(rim) }, uFogColor: U.uFogColor, uFogDensity: U.uFogDensity, uFade: { value: 1 }, uFlash: { value: 0 } },
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime, uSeed;
      varying vec3 vN, vV; varying float vY, vFz;
      void main() {
        vec3 p = position;
        float n = sin(p.y * 5.0 + uTime * 3.0 + uSeed) * 0.05 + sin(p.x * 6.0 + uTime * 2.3 + uSeed * 2.0) * 0.04 + sin(p.z * 7.0 - uTime * 2.7) * 0.03;
        p += normal * n;
        if (p.y < 0.0) {
          float k = -p.y;
          p.y *= 1.0 + k * 1.5;
          p.xz *= 1.0 - k * 0.6;
          p.x += sin(uTime * 2.2 + uSeed + k * 3.0) * k * 0.3;
          p.z += cos(uTime * 1.7 + uSeed + k * 2.0) * k * 0.2;
        }
        vY = position.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = -mv.xyz;
        vFz = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uRim, uFogColor; uniform float uFogDensity, uFade, uFlash;
      varying vec3 vN, vV; varying float vY, vFz;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        vec3 col = vec3(0.012, 0.008, 0.03) + uRim * f * f * 1.25 + vec3(1.0) * uFlash * f;
        float a = 0.94 * smoothstep(-1.0, -0.3, vY) * uFade;
        col = mix(col, uFogColor, (1.0 - exp(-uFogDensity * uFogDensity * vFz * vFz)) * 0.8);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

export function makeShadow(kind) {
  const root = new T.Group();
  const inner = new T.Group();
  root.add(inner);
  const rimCol = kind === "imp" ? "#3cc88a" : kind === "brute" ? "#c0602a" : kind === "boss" ? "#9a3cff" : "#7a4cff";
  const mat = shadowMaterial(rimCol);
  const bodyMesh = new T.Mesh(shadowGeo, mat);
  bodyMesh.scale.set(1.15, 1.35, 1.15);
  bodyMesh.renderOrder = 2;
  inner.add(bodyMesh);
  const eyeMat = new T.MeshBasicMaterial({ color: new T.Color() });
  const eyes = [];
  for (const side of [-1, 1]) {
    const e = new T.Mesh(G.ballLo, eyeMat);
    e.position.set(side * 0.36, 0.35, 0.95);
    e.scale.set(0.2, 0.28, 0.1);
    e.rotation.z = side * -0.2;
    inner.add(e);
    eyes.push(e);
  }
  if (kind === "imp") {
    for (const side of [-1, 1]) {
      const horn = new T.Mesh(G.cone, new T.MeshBasicMaterial({ color: "#0c0a14" }));
      horn.position.set(side * 0.5, 1.35, 0.1);
      horn.scale.set(0.16, 0.5, 0.16);
      horn.rotation.z = -side * 0.4;
      inner.add(horn);
    }
  }
  if (kind === "brute") {
    for (const side of [-1, 1]) {
      const arm = new T.Mesh(shadowGeo, mat);
      arm.position.set(side * 1.15, -0.1, 0.2);
      arm.scale.set(0.42, 0.7, 0.42);
      inner.add(arm);
    }
  }
  if (kind === "boss") {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const spike = new T.Mesh(G.cone, new T.MeshBasicMaterial({ color: "#0a0612" }));
      spike.position.set(Math.cos(a) * 0.7, 1.35, Math.sin(a) * 0.7);
      spike.scale.set(0.18, 0.75 + (i % 2) * 0.35, 0.18);
      spike.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      inner.add(spike);
    }
  }
  const scale = kind === "imp" ? 0.6 : kind === "brute" ? 1.7 : kind === "boss" ? 2.6 : 1;
  inner.scale.setScalar(scale * 1.25);
  const st = { blink: Math.random() * 3, bob: Math.random() * 6, fade: 0, scale };
  const eyeColor = new T.Color(kind === "imp" ? "#78ffa0" : kind === "brute" ? "#ffa03c" : "#c8b4ff");
  const angryColor = new T.Color("#ff3d5e");
  return {
    root,
    kind,
    mat,
    // s — тень из правил (или Большая тень)
    animate(s, dt, t, opts = {}) {
      st.fade = Math.min(1, st.fade + dt * 1.5);
      mat.uniforms.uFade.value = opts.fade ?? st.fade;
      const hover = (kind === "boss" ? 6.5 : 2.7 * scale) + Math.sin(t * 2 + st.bob) * 0.35 * scale;
      root.position.set(s.x, hover, s.z);
      const fx = s.fx ?? -s.x, fz = s.fz ?? -s.z;
      const yaw = Math.atan2(fx, fz);
      let dy = yaw - root.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * (1 - Math.exp(-6 * dt));
      inner.rotation.z = Math.sin(t * 1.3 + st.bob) * 0.06;
      if (kind === "boss") inner.scale.setScalar(scale * 1.25 * (opts.size ?? 1));
      // глаза: моргают, злые — красные, при ударе фонарём вспыхивают
      st.blink -= dt;
      if (st.blink < 0) st.blink = 2 + Math.random() * 3;
      const angry = s.angry || kind === "boss";
      const c = angry ? angryColor : eyeColor;
      eyeMat.color.copy(c).multiplyScalar(opts.flash ? 6 : angry ? 4 : 3);
      for (const e of eyes) e.scale.y = st.blink < 0.1 ? 0.03 : angry ? 0.22 : 0.28;
      mat.uniforms.uFlash.value = opts.flash ? 0.8 : 0;
    },
  };
}
