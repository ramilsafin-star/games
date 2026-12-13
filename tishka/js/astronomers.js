// Character rigs. Feet, paws, ears, scarf and tail move independently of the gameplay hitbox.
import * as T from "../vendor/three/three.module.min.js?v=4d105ea8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=4d105ea8";
import { texture, rng } from "./rooftops.js?v=terrace-2";

const pi = Math.PI;
const glossy = (color, extra = {}) => new T.MeshPhysicalMaterial({color,roughness:.36,clearcoat:.6,...extra});
const cloth = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .88, ...extra });
const dark = () => glossy("#151522", {roughness:.19});
function orb(g, p, s, m) {
  const mesh = new T.Mesh(new T.SphereGeometry(1,18,12), m);
  mesh.position.set(...p);
  mesh.scale.set(...s);
  g.add(mesh);
  return mesh;
}
function block(g,p,s,m,r=.036) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(...s,2,r),m);
  mesh.position.set(...p);
  g.add(mesh);
  return mesh;
}
function ring(g,p,r,t,m) {
  const mesh = new T.Mesh(new T.TorusGeometry(r,t,8,22),m);
  mesh.position.set(...p);
  g.add(mesh);
  return mesh;
}
function joint(g,p) {
  const child = new T.Group();
  child.position.set(...p);
  g.add(child);
  return child;
}
function tube(g, points, thickness, mat, samples=16) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const mesh = new T.Mesh(new T.TubeGeometry(path,samples,thickness,6),mat);
  g.add(mesh);
  return mesh;
}
function star(g, p, r, mat) {
  const sh = new T.Shape();
  for(let i=0;i<10;i++){
    const a=pi*.5+i*pi*.2, q=r*(i%2?.46:1);
    i ? sh.lineTo(Math.cos(a)*q,Math.sin(a)*q) : sh.moveTo(Math.cos(a)*q,Math.sin(a)*q);
  }
  const m = new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.012,bevelEnabled:true,bevelSize:.005,bevelThickness:.004,bevelSegments:1}),mat);
  m.position.set(...p);
  g.add(m);
  return m;
}
function detailMap() {
  return texture(192,96,(ctx,w,h)=>{
    const rand = rng(4);
    ctx.fillStyle="#aaa2b0";
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<1400;i++){
      const x=rand()*w,y=rand()*h;
      ctx.strokeStyle=i%2?"#f8e9dc4a":"#52475540";
      ctx.lineWidth=.55;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+.7,y+1,x+1.4,y+2.7+rand()*2);
      ctx.stroke();
    }
  });
}
export function mouse() {
  const g = new T.Group(), body = joint(g,[0,0,0]);
  const fur = cloth("#ffffff",{map:detailMap()}), cream=cloth("#ead5bf"), pink=glossy("#e98999",{roughness:.54});
  const coat=cloth("#553b87"), lapel=cloth("#7652a2"), cuffs=cloth("#dcc1a1"), scarfRed=cloth("#a62340");
  const belt=cloth("#4c2b30"), leather=cloth("#8d5435"), brass=glossy("#eeb45b",{metalness:.63,roughness:.25,emissive:"#7e3a18",emissiveIntensity:.1});
  const glass=glossy("#188bc8",{metalness:.28,roughness:.16,emissive:"#186694",emissiveIntensity:.24});
  const ivory=cloth("#fff3da"), pupil=dark();
  const pupils=[];
  orb(body,[0,.265,-.015],[.211,.245,.173],fur);
  orb(body,[0,.33,.001],[.218,.211,.183],coat).userData.occlusionSilhouette=true;
  const hem=ring(body,[0,.202,-.003],.198,.024,cuffs);
  hem.rotation.x=pi/2;
  hem.scale.y=.8;
  const sash=ring(body,[0,.232,.003],.202,.021,belt);
  sash.rotation.x=pi/2;
  sash.scale.y=.82;
  tube(body,[[-.055,.456,.15],[-.048,.348,.183],[-.035,.243,.18]],.019,lapel);
  block(body,[.017,.233,.181],[.077,.052,.025],brass,.012);
  block(body,[.017,.233,.198],[.045,.027,.012],belt,.007);
  star(body,[.083,.372,.162],.058,brass);
  const pack=joint(body,[-.099,.304,-.193]);
  pack.rotation.z=-.16;
  block(pack,[0,0,0],[.23,.226,.139],leather);
  block(pack,[0,.063,-.063],[.238,.11,.045],belt,.023);
  block(pack,[0,.012,-.087],[.04,.096,.018],brass,.007);
  for(const s of [-1,1]){
    tube(body,[[s*.122,.19,.139],[s*.158,.374,.119],[s*.137,.468,-.044],[s*.152,.37,-.15]],.023,leather,12);
    const scroll=new T.Mesh(new T.CylinderGeometry(.036,.039,.127,12),cuffs);
    scroll.position.set(s*.052,.137,-.004);
    scroll.rotation.z=s*.16;
    pack.add(scroll);
  }
  const neck=ring(body,[0,.481,.024],.14,.043,scarfRed);
  neck.rotation.x=pi/2;
  neck.scale.y=.94;
  orb(body,[-.124,.449,.065],[.063,.052,.054],scarfRed);
  const scarf=joint(body,[-.116,.466,-.073]);
  const ribbon = new T.Mesh(new T.PlaneGeometry(.4,.13,12,4), new T.MeshStandardMaterial({color:"#bc2849",side:T.DoubleSide,roughness:.88}));
  const attr=ribbon.geometry.attributes.position;
  for(let i=0;i<attr.count;i++){
    const u=(attr.getX(i)+.2)/.4, v=attr.getY(i);
    attr.setXYZ(i,-u*.13+v*.72,-u*.072+v*.68+Math.sin(u*3.1)*.056,-u*.46);
  }
  ribbon.geometry.computeVertexNormals();
  scarf.add(ribbon);
  for(let i=0;i<5;i++){
    tube(scarf,[[-.173+i*.022,-.115+i*.019,-.453],[-.198+i*.022,-.122+i*.019,-.487]],.006,scarfRed,3);
  }

  const head=joint(body,[0,.64,.046]);
  orb(head,[0,-.015,-.018],[.237,.215,.198],fur).userData.occlusionSilhouette=true;
  orb(head,[0,-.113,.113],[.164,.124,.144],cream);
  const ears=[];
  for(const s of [-1,1]){
    const ear=joint(head,[s*.207,.13,-.04]);
    ear.rotation.z=-s*.18;
    orb(ear,[s*.031,.014,0],[.158,.183,.072],fur).userData.occlusionSilhouette=true;
    orb(ear,[s*.036,.018,.036],[.129,.151,.048],pink);
    ears.push(ear);
    orb(head,[s*.102,-.072,.174],[.097,.071,.091],cream);
    const eye=joint(head,[s*.097,.036,.159]);
    eye.rotation.y=s*.18;
    orb(eye,[0,0,0],[.059,.064,.033],pupil);
    orb(eye,[.011,.023,.028],[.017,.018,.01],ivory);
    pupils.push(eye);
    const brow=tube(head,[[s*.047,.101,.153],[s*.092,.122,.151],[s*.142,.107,.136]],.012,pupil,8);
    brow.rotation.x=-.02;
    for(let k=0;k<3;k++){
      tube(head,[[s*.129,-.078+k*.018,.217],[s*.21,-.104+k*.036,.24],[s*(.299+k*.019),-.133+k*.06,.199]],.0033,ivory,9);
    }
    const mount=joint(head,[s*.102,.182,.087]);
    mount.rotation.set(-.6,s*.17,0);
    const frame=new T.Mesh(new T.CylinderGeometry(.086,.089,.033,22),brass);
    frame.rotation.x=pi/2;
    mount.add(frame);
    orb(mount,[0,0,.027],[.067,.067,.021],glass);
    ring(mount,[0,0,.031],.071,.009,brass);
    orb(mount,[-.022,.025,.044],[.021,.009,.006],ivory);
  }
  tube(head,[[-.205,.07,.058],[-.177,.132,.105],[0,.188,.104],[.177,.132,.105],[.205,.07,.058]],.019,leather,24);
  orb(head,[0,-.042,.266],[.054,.035,.038],glossy("#de6881",{roughness:.27}));
  orb(head,[.009,-.032,.294],[.014,.007,.005],glossy("#ffc6c0"));
  orb(head,[0,-.135,.228],[.067,.047,.033],dark());
  orb(head,[0,-.154,.254],[.037,.018,.011],pink);
  for(const s of [-1,1]) block(head,[s*.019,-.112,.25],[.03,.04,.027],ivory,.009);

  const feet=[], arms=[];
  for(const s of [-1,1]){
    const f=joint(body,[s*.107,.067,.043]);
    f.userData.side=s;
    orb(f,[0,0,0],[.076,.046,.106],pink);
    for(let i=0;i<3;i++) orb(f,[(i-1)*.033,-.006,.078],[.022,.029,.035],pink);
    feet.push(f);
    const a=joint(body,[s*.177,.391,.019]);
    a.userData.side=s;
    a.rotation.z=s*.21;
    orb(a,[s*.026,-.058,.01],[.065,.104,.063],coat);
    orb(a,[s*.039,-.124,.032],[.068,.034,.057],cuffs);
    orb(a,[s*.054,-.157,.045],[.051,.045,.045],pink);
    arms.push(a);
  }
  const tail=joint(body,[.018,.117,-.147]);
  tube(tail,[[0,0,.01],[.028,-.067,-.152],[.163,-.061,-.265],[.238,-.016,-.382],[.219,.071,-.476]],.019,pink,22);
  g.traverse(o=>{ if(o.isMesh){ o.castShadow=true; }});
  g.scale.setScalar(1.54);
  return {group:g,body,head,tail,scarf,feet,arms,ears,pupils};
}

function screenTexture(alert) {
  return texture(128,80,(ctx)=>{
    const gradient=ctx.createLinearGradient(0,0,0,80);
    gradient.addColorStop(0,"#233e59");
    gradient.addColorStop(.52,"#101a37");
    gradient.addColorStop(1,"#070f27");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,128,80);
    const tint=alert?"#ffba67":"#87ecfb";
    ctx.fillStyle=tint;
    ctx.shadowColor=tint;
    ctx.shadowBlur=10;
    for(const x of [38,90]){
      ctx.beginPath();
      ctx.roundRect(x-9,alert?20:24,18,alert?33:26,9);
      ctx.fill();
    }
    ctx.lineWidth=2;
    ctx.strokeStyle="#68ceef8c";
    ctx.beginPath();
    ctx.arc(64,43,20,.43,pi-.43);
    ctx.stroke();
  });
}

export function robot() {
  const g = new T.Group(), body=joint(g,[0,0,0]);
  const enamel=glossy("#96b8c5",{roughness:.29,metalness:.25});
  const bright=glossy("#d0dbe0",{metalness:.24});
  const navy=glossy("#233e57",{metalness:.36});
  const brass=glossy("#a4774d",{metalness:.5});
  const head=joint(body,[0,.83,.048]);
  block(body,[0,.46,0],[.43,.34,.36],enamel,.08);
  block(body,[0,.46,.184],[.26,.136,.029],navy,.049);
  for(const s of [-1,1]) orb(body,[s*.073,.46,.201],[.027,.023,.018],glossy("#06a9c5",{emissive:"#39dffc",emissiveIntensity:.3}));
  block(body,[0,.51,-.188],[.32,.29,.16],brass,.06);
  for(const s of [-1,1]) block(body,[s*.113,.51,-.267],[.043,.24,.026],navy,.018);
  block(head,[0,0,-.014],[.55,.405,.36],bright,.104);
  block(head,[0,0,.154],[.449,.29,.071],navy,.078);
  const tex={ calm:screenTexture(false), alert:screenTexture(true) };
  const screen=new T.Mesh(new T.PlaneGeometry(.366,.217),new T.MeshBasicMaterial({map:tex.calm,toneMapped:false}));
  screen.position.set(0,.001,.194);
  head.add(screen);
  for(const s of [-1,1]) {
    const cap=new T.Mesh(new T.CylinderGeometry(.084,.084,.051,14),enamel);
    cap.rotation.z=pi/2;
    cap.position.set(s*.286,0,0);
    head.add(cap);
  }
  tube(head,[[.064,.147,-.058],[.082,.25,-.086],[.1,.313,-.107]],.014,navy,8);
  const bulb=orb(head,[.1,.31,-.104],[.039,.039,.039],glossy("#53c9f8",{emissive:"#53c9f8",emissiveIntensity:1.55}));
  const limbs=[];
  for(const s of [-1,1]) {
    const leg=joint(body,[s*.132,.337,.005]);
    block(leg,[0,-.107,0],[.13,.207,.136],navy,.04);
    orb(leg,[0,-.18,.042],[.083,.066,.085],enamel);
    block(leg,[0,-.27,.047],[.166,.091,.249],bright,.036);
    const arm=joint(body,[s*.254,.56,.016]);
    orb(arm,[0,0,0],[.082,.071,.076],brass);
    block(arm,[s*.035,-.083,.009],[.117,.18,.129],enamel,.04);
    orb(arm,[s*.037,-.151,.025],[.063,.065,.061],navy);
    leg.userData.side=s;
    arm.userData.side=s;
    limbs.push({leg,arm});
  }
  const lamp=joint(body,[.27,.67,.196]);
  const housing = new T.Mesh(new T.CylinderGeometry(.086,.085,.168,18),brass);
  housing.rotation.x=pi/2;
  lamp.add(housing);
  const glass=orb(lamp,[0,0,.088],[.071,.069,.021],glossy("#fff0b0",{emissive:"#ffc96b",emissiveIntensity:1.4}));
  ring(lamp,[0,0,.084],.075,.012,navy);
  g.traverse((o)=>{if(o.isMesh)o.castShadow=true;});
  g.scale.setScalar(1.35);
  return {group:g,body,head,screen,tex,bulb,limbs,glass,mood:"calm"};
}
