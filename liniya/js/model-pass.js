// Presentation only. Matter owns every x/y collision, stroke width and level result.
import * as T from "../vendor/three/three.module.min.js";

const mat = (color, roughness=.76, metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
const orb = new T.SphereGeometry(1,20,14), small = new T.SphereGeometry(1,12,8);
const white = mat("#fff3e5",.24), black = mat("#101421",.19);
const shine=new T.MeshBasicMaterial({color:"#ffffff"});
const rose=mat("#ef7d82",.49), mouthMat=mat("#41213d",.52);
const plushTexture=(()=>{
  const canvas=document.createElement("canvas");canvas.width=192;canvas.height=96;
  const g=canvas.getContext("2d");g.fillStyle="#a9a9a9";g.fillRect(0,0,192,96);
  let seed=48236;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<1970;i++){
    const x=random()*192,y=random()*96,v=Math.floor(108+random()*128);
    g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=.25+random()*.72;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+.81,y+1.4,x+2.6,y+3.1);g.stroke();
  }
  const tex=new T.CanvasTexture(canvas);tex.wrapS=T.RepeatWrapping;
  return tex;
})();
const lockGeo=new T.SphereGeometry(1,7,5);
const lockPos=lockGeo.getAttribute("position");
for(let i=0;i<lockPos.count;i++){
  const x=lockPos.getX(i), y=lockPos.getY(i), z=lockPos.getZ(i),t=(1+y)*.5;
  lockPos.setXYZ(i,x*(1-.65*t)+.64*t*t,y,z*(1-.72*t));
}
lockGeo.computeVertexNormals();
const furColors=[["#13babd","#81e8d8","#08647b"],["#50ce9e","#aee6c4","#1b755b"],["#767feb","#bab8ff","#423595"]];
function ball(to,color,x,y,z,sx,sy=sx,sz=sx,geo=orb) {
  const mesh=new T.Mesh(geo,color);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);to.add(mesh);
  return mesh;
}
function fiber(to,color,pts,r,count=16) {
  const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
  const mesh=new T.Mesh(new T.TubeGeometry(curve,count,r,6,false),color);to.add(mesh);
  return mesh;
}
function starGem(radius, color) {
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=Math.PI/2+i*Math.PI/5,r=radius*(i%2?.46:1);
    shape[i?"lineTo":"moveTo"](Math.cos(a)*r,Math.sin(a)*r);
  }
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:true,bevelThickness:.013,bevelSize:.014,bevelSegments:1});
  return new T.Mesh(geo,color);
}
function accessory(kind) {
  const g=new T.Group();
  g.name="Tosha accessory: "+kind;
  const bronze=mat("#efa125",.41,.4), gold=mat("#ffd762",.33,.44);
  const badge=(parent,x,y,z,r,paint=gold)=>{
    const star=starGem(r,paint);
    star.position.set(x,y,z);parent.add(star);return star;
  };
  if(kind==="cap"){
    const red=mat("#e6403e"), edge=mat("#a21f32"), seam=mat("#ff9782");
    const crown=new T.SphereGeometry(1,24,10,0,Math.PI*2,0,Math.PI*.52);
    ball(g,red,0,.81,.04,.62,.43,.70,crown);
    ball(g,edge,.035,.832,.619,.605,.085,.38);
    ball(g,red,.035,.867,.63,.59,.056,.365);
    ball(g,seam,0,1.215,.024,.081,.052,.082,small);
    fiber(g,seam,[[0,.858,.733],[0,1.034,.650],[0,1.182,.41],[0,1.239,.041]],.009,10);
    badge(g,0,1.044,.654,.122,white);
  }else if(kind==="bow"){
    const silk=mat("#fa5aab",.47), trim=mat("#ffc4dc",.42);
    for(const s of [-1,1]){
      const knot=ball(g,silk,.36+s*.225,.968+s*.057,.51,.28,.174,.104);
      knot.rotation.z=s*.264;
      const seam=ball(g,trim,.36+s*.183,1+s*.06,.59,.118,.020,.027,small);
      seam.rotation.z=s*.292;
    }
    ball(g,trim,.36,.991,.574,.101,.117,.102,small);
  }else if(kind==="flower"){
    const petal=mat("#fff3ec",.55), edge=mat("#f39ad2",.56), seed=mat("#f8b32e");
    g.position.set(-.37,.96,.53);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3,p=ball(g,i%2?edge:petal,Math.cos(angle)*.168,Math.sin(angle)*.168,.017,.155,.095,.070);
      p.rotation.z=angle;
    }
    ball(g,seed,0,0,.08,.115,.114,.071,small);
    for(let i=0;i<7;i++)ball(g,gold,.045*Math.cos(i*.9),.045*Math.sin(i*.9),.143,.021,.022,.015,small);
  }else if(kind==="phones"){
    const band=mat("#383451",.48), metal=mat("#67d4e5",.33,.17), pad=mat("#5c3c72");
    fiber(g,band,[[-1.001,.31,.024],[-.79,.92,.026],[0,1.17,.029],[.79,.92,.026],[1.001,.31,.024]],.087,22);
    for(const s of [-1,1]){
      ball(g,pad,s*.963,.153,.033,.125,.23,.211);
      ball(g,metal,s*1.056,.153,.036,.105,.214,.199);
      ball(g,band,s*1.119,.153,.04,.057,.118,.109,small);
    }
  }else if(kind==="ushanka"){
    const leather=mat("#925234"), lining=mat("#f5d4ac");
    lining.bumpMap=plushTexture;lining.bumpScale=.057;
    ball(g,leather,0,.891,0,.635,.413,.664);
    for(const s of [-1,1]){
      const flap=ball(g,lining,s*.507,.566,.192,.204,.365,.249);
      flap.rotation.z=s*.29;
    }
    ball(g,lining,0,.866,.515,.577,.157,.203);
    badge(g,0,1.067,.593,.107,gold);
  }else if(kind==="wizard"){
    const linen=mat("#6d54d0",.69), ribbon=mat("#b08cfa",.58);
    const cone=new T.ConeGeometry(.505,.92,25,11), verts=cone.attributes.position;
    for(let i=0;i<verts.count;i++){
      const p=(verts.getY(i)+.46)/.92;
      verts.setX(i,verts.getX(i)+.30*p*p);
      verts.setZ(i,verts.getZ(i)-.12*p*p);
    }
    cone.computeVertexNormals();
    ball(g,linen,0,1.212,.031,1,1,1,cone);
    ball(g,linen,0,.812,.029,.66,.085,.655);
    ball(g,ribbon,0,.91,.029,.472,.077,.482);
    for(const [x,y,z,r] of [[-.168,1.036,.397,.067],[.177,1.288,.265,.073],[.345,.976,.322,.053]])badge(g,x,y,z,r);
  }else if(kind==="crown"){
    const vertices=[], indices=[], teeth=20;
    for(let i=0;i<teeth;i++){
      const a=i/teeth*Math.PI*2,h=i%2?.97:1.26;
      const x=Math.cos(a),z=Math.sin(a);
      vertices.push(.425*x,.775,.425*z,.51*x,h,.51*z,.382*x,.775,.382*z,.468*x,h,.468*z);
      const n=4*i,j=4*((i+1)%teeth);
      indices.push(n,j,n+1,n+1,j,j+1,n+2,n+3,j+2,n+3,j+3,j+2,n+1,j+1,n+3,n+3,j+1,j+3);
      if(!(i%2)) ball(g,gold,.49*x,h,.49*z,.056,.056,.056,small);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const crown=gold.clone();crown.side=T.DoubleSide;
    g.add(new T.Mesh(geo,crown));
    const rim=new T.TorusGeometry(.426,.039,8,36).rotateX(Math.PI/2);
    ball(g,bronze,0,.807,0,1,1,1,rim);
    ball(g,mat("#ea4e65",.21,.2),0,.968,.479,.106,.117,.069,new T.OctahedronGeometry(1));
  }else return null;
  return g;
}

function heroMesh(c) {
  const palette=furColors[c]||furColors[0],root=new T.Group(),body=new T.Group();
  root.add(body);
  const coat=mat(palette[0]), pale=mat(palette[1]), deep=mat(palette[2]), iris=mat(c===2?"#8660b5":"#bc7436",.28);
  coat.bumpMap=plushTexture;coat.bumpScale=.043;
  pale.bumpMap=plushTexture;pale.bumpScale=.026;
  const shell=ball(body,coat,0,0,0,1.08,.96,.93);
  ball(body,pale,.023,-.235,.60,.735,.57,.405);
  const integ=mat(palette[0],.9);
  const fins=new T.InstancedMesh(lockGeo, integ, 152);
  const dummy=new T.Object3D(), n=new T.Vector3(), yy=new T.Vector3(0,1,0);
  for(let i=0;i<fins.count;i++) {
    // Layer short strands along the silhouette, excluding the moving face.
    const a=2.399963*i, y=1-2*(i+.5)/fins.count, x=Math.cos(a)*Math.sqrt(1-y*y), z=Math.sin(a)*Math.sqrt(1-y*y);
    n.set(x,y,z);
    if(z>.52&&Math.abs(x)<.68&&y<.65) n.z=-z;
    dummy.position.set(n.x*1.016,n.y*.915,n.z*.884);
    dummy.quaternion.setFromUnitVectors(yy,new T.Vector3(n.x*.85-.2,n.y,n.z).normalize());
    dummy.scale.set(.048+(i%4)*.006,.095+(i%5)*.016,.046+(i%3)*.008);
    dummy.updateMatrix();fins.setMatrixAt(i,dummy.matrix);
    fins.setColorAt(i,new T.Color(palette[i%7===0?1:0]).lerp(new T.Color("#396e94"),.14+(i%3)*.035));
  }
  body.add(fins);
  const tuft=new T.Group();tuft.position.set(0,.71,.13);body.add(tuft);
  for(let i=0;i<5;i++){
    const shift=(i-1.6)*.17, height=.53+(i%3)*.045;
    const tuftGeo=new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(shift,-.13,.14),
      new T.Vector3(shift-.005,.17,.15),
      new T.Vector3(shift+.14,height,.06)
    ]),14,.105,7,false);
    const p=tuftGeo.attributes.position;
    for(let n=0;n<p.count;n++){
      const u=Math.floor(n/8)/14;
      if(u>.70){const k=(1-u)/.30;
        p.setXYZ(n,(shift+.14)*(1-k)+p.getX(n)*k,height*(1-k)+p.getY(n)*k,.06*(1-k)+p.getZ(n)*k);}
    }
    p.needsUpdate=true;tuftGeo.computeVertexNormals();tuft.add(new T.Mesh(tuftGeo,i%2?pale:coat));
  }
  const arms=[],feet=[],eyes=[],brows=[];
  for(const s of [-1,1]){
    const arm=new T.Group();arm.position.set(s*.77,-.30,.30);body.add(arm);
    ball(arm,coat,s*.24,-.05,.05,.33,.23,.27);
    ball(arm,pale,s*.39,-.07,.20,.16,.12,.13,small); arms.push(arm);
    const foot=new T.Group();foot.position.set(s*.51,-.85,.30);body.add(foot);
    ball(foot,coat,0,0,.03,.337,.155,.38);
    for(let i=0;i<3;i++) ball(foot, i===1?coat:pale,(i-1)*.116,.016,.298-Math.abs(i-1)*.035,.090,.079,.114,small);
    feet.push(foot);
    const at=new T.Group();at.position.set(s*.405,.145,.718);at.rotation.y=s*.15;body.add(at);
    ball(at,deep,0,0,0,.305,.359,.20);
    ball(at,white,0,0,.043,.272,.314,.184);
    const irisRig=new T.Group();at.add(irisRig);
    ball(irisRig,iris,.023,.017,.19,.177,.219,.060);
    ball(irisRig,black,.038,.020,.233,.119,.155,.040);
    ball(irisRig,shine,.002,.107,.262,.050,.059,.022,small);
    ball(irisRig,shine,.090,-.023,.266,.018,.021,.015,small);
    eyes.push({at,irisRig});
    const brow=fiber(body,deep,[[s*.21,.515,.739],[s*.38,.59,.78],[s*.59,.558,.687]],.044,10);
    brows.push(brow);
    ball(body,rose,s*.647,-.254,.739,.156,.081,.063,small);
  }
  const mouth=ball(body,mouthMat,.03,-.39,.967,.213,.120,.060);
  const tongue=ball(body,rose,.037,-.434,1.009,.119,.060,.027,small);
  return {root,body,tuft,arms,feet,eyes,brows,mouth,tongue,shell,type:c,hats:new Map()};
}
const shellTints = ["#ee4055", "#ffcb35", "#9d63e1"];
const veinMap = (() => {
  const c=document.createElement("canvas");c.width=128;c.height=64;
  const g=c.getContext("2d"), fill=g.createLinearGradient(0,4,0,60);
  fill.addColorStop(0,"#fff8e9");fill.addColorStop(.54,"#e0bff2");fill.addColorStop(1,"#a77ed1");
  g.fillStyle=fill;g.fillRect(0,0,128,64);
  g.lineWidth=1.5;g.strokeStyle="#825f9c99";g.lineCap="round";
  for(let i=0;i<5;i++){
    const y=7+i*10;
    g.beginPath();g.moveTo(6,33);g.quadraticCurveTo(49,y-3,120,y);g.stroke();
    g.beginPath();g.moveTo(43,27+i*3);g.quadraticCurveTo(67,y+7,80,y+3);g.stroke();
  }
  g.strokeStyle="#fff6e2bb";g.beginPath();g.moveTo(4,36);g.quadraticCurveTo(63,13,125,23);g.stroke();
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
})();
const wingFilm = new T.MeshStandardMaterial({color:"#fff3fd",map:veinMap,transparent:true,
  opacity:.64,roughness:.36,depthWrite:false,side:T.DoubleSide});
const filmShape = new T.Shape();
filmShape.moveTo(0,0);filmShape.bezierCurveTo(-.91,.37,-1.23,.20,-1.00,-.054);
filmShape.bezierCurveTo(-.74,-.36,-.28,-.35,0,0);
const filmGeo = new T.ShapeGeometry(filmShape,12).rotateX(Math.PI/2);
const uv=filmGeo.getAttribute("uv");
for(let i=0;i<uv.count;i++)uv.setXY(i,1+uv.getX(i),.5+uv.getY(i)*1.6);
function beetleMesh() {
  const root=new T.Group(), body=new T.Group();root.add(body);
  const shell=mat(shellTints[0],.28), dark=mat("#31162a",.48), brow=mat("#412239",.55);
  ball(body,dark,-.02,-.11,-.03,.96,.62,.68);
  ball(body,dark,.66,-.014,.02,.46,.39,.45);
  const halves=[],angles=[],legs=[],dots=[],bands=[],eyes=[];
  for(const s of [-1,1]){
    const wing = new T.Group();wing.position.set(.03,.13,s*.08);body.add(wing);
    ball(wing,shell,-.21,.06,s*.21,.80,.54,.49);
    for(const [x,y,z,sz] of [[-.35,.45,.39,.16],[.17,.35,.49,.114],[-.60,.31,.52,.11]])
      dots.push(ball(wing,dark,x,y,s*z,sz,sz*.48,sz*.89,small));
    for(const x of [-.54,-.05]){
      bands.push(fiber(wing,dark,[[x,.57,s*.11],[x,.55,s*.29],[x+.02,.43,s*.49],[x+.045,.24,s*.64],[x+.04,.07,s*.69]],.057,9));
    }
    const filmPivot=new T.Group();filmPivot.position.set(.13,.135,s*.23);body.add(filmPivot);
    const membrane=new T.Mesh(filmGeo,wingFilm);membrane.scale.z=s*.95;
    membrane.rotation.y=s*.77;filmPivot.add(membrane);
    halves.push(wing); angles.push([s,filmPivot]);
    for(let k=0;k<3;k++){
      const leg=new T.Group();leg.position.set(.43-k*.40,-.22,s*.24);body.add(leg);
      fiber(leg,dark,[[0,0,0],[.04,-.2,s*.40],[.19,-.45,s*.56]],.074,8);
      legs.push(leg);
    }
    fiber(body,dark,[[.68,.22,s*.23],[.88,.42,s*.29],[1.04,.52,s*.42]],.041,8);
    ball(body,dark,1.04,.52,s*.42,.072,.077,.071,small);
    const eye=ball(body,white,.815,.14,s*.377,.177,.196,.125,small);
    eyes.push(eye);
    ball(body,black,.883,.13,s*.466,.087,.113,.067,small);
    ball(body,shine,.901,.168,s*.516,.027,.035,.017,small);
    fiber(body,brow,[[.65,.32,s*.41],[.76,.36,s*.46],[.92,.30,s*.48]],.045,8);
  }
  const gape=ball(body,mouthMat,.86,-.20,.372,.16,.07,.07,small);
  const tongue=ball(body,rose,.89,-.24,.415,.079,.031,.05,small);
  return {root,body,halves,angles,legs,dots,bands,eyes,gape,tongue,shell,species:-1};
}
const chalkTexture=(()=>{
  const canvas=document.createElement("canvas");canvas.width=canvas.height=64;
  const g=canvas.getContext("2d");const i=g.createImageData(64,64);
  let seed=3819;
  for(let n=0;n<i.data.length;n+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const px=(n/4)%64,py=(n/256)|0;
    const grain=(seed>>>22)/1024, stripe=.5+.5*Math.sin(py*Math.PI*.125+Math.sin(px*Math.PI*.125)*.6);
    const v=Math.floor(154+grain*52+12*stripe+(grain>.91?24:0));
    i.data[n]=i.data[n+1]=i.data[n+2]=v;i.data[n+3]=255;
  }
  g.putImageData(i,0,0);
  const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
})();
function inkTube(points) {
  const pos=[], normal=[], uv=[], faces=[], sides=8,stride=sides+1;
  let previousTangent=new T.Vector2(1,0), arc=0;
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
    const dx=b[0]-a[0], dy=-(b[1]-a[1]), length=Math.hypot(dx,dy);
    if(i)arc+=Math.hypot(x-a[0],y-a[1]);
    if(length>.0001)previousTangent=new T.Vector2(dx/length,dy/length);
    for(let k=0;k<=sides;k++) {
      const t=k*Math.PI*2/sides, co=Math.cos(t), si=Math.sin(t);
      const nx=-previousTangent.y*co,ny=previousTangent.x*co;
      pos.push(x+nx*6,-y+ny*6,si*7);
      normal.push(nx,ny,si);
      uv.push(arc/32,k/sides);
      if(i&&k<sides){
        const prev=(i-1)*stride,current=i*stride,next=k+1;
        faces.push(prev+k,prev+next,current+k,prev+next,current+next,current+k);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);return geo;
}
function rimScenery() {
  const g=new T.Group();
  const leaf=mat("#64942c"), stem=mat("#719731"), lilac=mat("#965ab7"), pollen=mat("#ffdc7f");
  for(const [x,y,scale,phase] of [[307,598,.95,0],[363,600,.73,1],[949,599,1,2.4],[995,598,1.22,4],[1058,600,.85,5]]){
    const flower=new T.Group();flower.position.set(x,-y,-30);flower.scale.setScalar(scale);flower.userData.phase=phase;g.add(flower);
    fiber(flower,stem,[[0,0,0],[-1,11,0],[2,22,-1],[4,28,0]],1.3,6);
    ball(flower,leaf,-3,8,2,6.6,2.2,3.8,small).rotation.z=.49;
    ball(flower,leaf,5,16,-2,7,2.6,3.7,small).rotation.z=-.42;
    for(let j=0;j<5;j++){
      const a=j*6.283185/5;
      const petal=ball(flower,lilac,4+Math.cos(a)*5.5,29+Math.sin(a)*5.3,0,6.4,3.4,2.25,small);
      petal.rotation.z=a;
    }
    ball(flower,pollen,4,29,2.6,3.9,3.7,2.5,small);
  }
  return g;
}
export class ModelPass {
  constructor() {
    this.canvas=document.createElement("canvas");
    this.renderer=new T.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:"low-power"});
    this.renderer.setClearColor(0,0);
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.NeutralToneMapping;
    const scene=this.scene=new T.Scene();
    const whiteWarm = new T.DirectionalLight("#fff1c8",2.35);
    whiteWarm.position.set(-5,8,7);
    scene.add(new T.HemisphereLight("#edf4ff","#625582",2.0),whiteWarm);
    const back=new T.DirectionalLight("#a9eaff",1.3);back.position.set(5,2,-7);scene.add(back);
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,1200);this.camera.position.z=500;
    this.heroes=[];this.beetles=[];
    this.inkMaterial=new T.MeshStandardMaterial({
      color:"#514368",metalness:.04,roughness:.76,side:T.DoubleSide,
      map:chalkTexture,bumpMap:chalkTexture,bumpScale:.68,
    });
    this.inkMaterial.name="Grained chalk shield";
    this.inkMeshes=new Map();this.scenery=rimScenery();scene.add(this.scenery);
    this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.lost=true;});
    this.canvas.addEventListener("webglcontextrestored",()=>{this.lost=false;});
  }
  begin(w,h,dpr, transform) {
    if(this.lost)return false;
    const res=Math.min(dpr,1.5);
    if(this.w!==w||this.h!==h||this.res!==res){
      this.w=w;this.h=h;this.res=res;
      this.renderer.setPixelRatio(res);this.renderer.setSize(w,h,false);
    }
    const a=transform.a/dpr, x=transform.e/dpr,y=transform.f/dpr;
    if(a<=0||!Number.isFinite(a))return false;
    this.camera.left=-x/a;this.camera.right=(w-x)/a;
    this.camera.top=y/a;this.camera.bottom=-(h-y)/a;
    this.camera.updateProjectionMatrix();
    this.hs=0;this.bs=0;this.scenery.visible=false;
    for(const mesh of this.inkMeshes.values())mesh.visible=false;
    for(const h of this.heroes) if(h)h.root.visible=false;
    for(const b of this.beetles) if(b)b.root.visible=false;
    return true;
  }
  hero(x,y,r,c,o) {
    // Each palette has its own small pool to avoid reallocating meshes across levels.
    const j=c*12+(this.hs++);
    let m=this.heroes[j];
    if(!m){this.heroes[j]=m=heroMesh(c);this.scene.add(m.root);}
    m.root.position.set(x,-y,0);m.root.visible=true;m.root.scale.setScalar(r);
    const [sx,sy]=o.look||[0,0], fear=o.mood==="fear"||o.mood==="hurt";
    const hi=o.mood==="joy", t=o.t||0, stretch=o.squash||0;
    m.root.rotation.set(.03+sy*.06,sx*.34,sx*.044);
    m.body.scale.set(1+stretch,1-stretch,1+stretch*.41);
    m.tuft.rotation.z=sx*.15+Math.sin(t*(fear?13:4.7))*.069;
    const hat=o.hat||"none";
    if(hat!==m.currentHat){
      const previous=m.hats.get(m.currentHat);if(previous)previous.visible=false;
      if(hat!=="none"&&!m.hats.has(hat)){
        const made=accessory(hat);if(made){m.hats.set(hat,made);m.body.add(made);}
      }
      const next=m.hats.get(hat);if(next)next.visible=true;
      m.currentHat=hat;
    }
    m.tuft.visible=!["cap","crown","ushanka","wizard"].includes(hat);
    m.arms.forEach((g,k)=>{
      const side=k?1:-1;
      // Brace toward the cheek as the beetles approach, then open both arms at victory.
      g.position.set(side*(fear?.48:.77),fear?-.19:-.30,fear?.60:.30);
      g.rotation.z=side*((fear?.54:hi?.62:.13)+Math.sin(t*(fear?8:5)+k)*.09);
      g.rotation.y=side*(fear?-.22:hi?-.10:0);
    });
    m.eyes.forEach(({at,irisRig},i)=>{
      at.scale.y=o.blink ? .09 : fear ? 1.11 : 1;
      irisRig.position.set(sx*.08,-sy*.073,0);
      m.brows[i].position.y=fear ? .029 : 0;m.brows[i].rotation.z=(i?-1:1)*(fear ? .21 : 0);
    });
    m.mouth.scale.set(fear ? .151 : hi ? .229 : .168,fear ? .181 : hi ? .142 : .058,.06);
    m.tongue.visible=hi||fear;
  }
  beetle(x,y,r,t,phase,v,hit,species) {
    const j=this.bs++;
    let b=this.beetles[j];
    if(!b){this.beetles[j]=b=beetleMesh();this.scene.add(b.root);}
    b.root.visible=true;b.root.position.set(x,-y,6);b.root.scale.setScalar(r);
    if(b.species!==species){
      b.species=species;b.shell.color.set(shellTints[species]);
      for(const mark of b.dots) mark.visible=species!==1;
      for(const mark of b.bands) mark.visible=species===1;
    }
    const reaction=t?hit:0;
    b.body.scale.set(1-reaction*.15,1+reaction*.22,1);
    b.eyes.forEach(eye=>eye.scale.y=.196+reaction*.07);
    b.gape.scale.y=.063+reaction*.126;
    b.tongue.visible=reaction>.25;
    const sign=v.x>=0?1:-1, angle=Math.atan2(-v.y,Math.abs(v.x)+.8);
    b.root.rotation.set(.28,sign===1?-.22:Math.PI+.22,(sign===1?1:-1)*angle*.48+hit*.34);
    const flap=.53+Math.sin(t*37+phase)*.36;
    b.halves.forEach((wing,k)=>{
      const [s,membrane]=b.angles[k];
      wing.rotation.x=s*(.38+(t?.16*Math.sin(t*9+phase):0));
      membrane.visible=t!==0;
      membrane.rotation.x=s*(.15+1.57*flap);
    });
    b.legs.forEach((leg,k)=>{leg.rotation.z=Math.sin(t*18+k)*.27;});
  }
  terrain(t, calm) {
    this.scenery.visible=true;
    for(const flower of this.scenery.children) flower.rotation.z=calm?0:Math.sin(t*1.3+flower.userData.phase)*.18;
  }
  ink(line) {
    if(line.local.length<2)return;
    let mesh=this.inkMeshes.get(line);
    if(!mesh){
      mesh=new T.Mesh(inkTube(line.local),this.inkMaterial);this.inkMeshes.set(line,mesh);this.scene.add(mesh);
    }
    const b=line.b;
    mesh.visible=true;mesh.position.set(b.position.x,-b.position.y,2);
    mesh.rotation.z=-b.angle;
  }
  render(ctx) {
    for(const [line,mesh] of this.inkMeshes) if(!mesh.visible){this.scene.remove(mesh);mesh.geometry.dispose();this.inkMeshes.delete(line);}

    if(this.lost)return;
    this.renderer.render(this.scene,this.camera);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(this.canvas,0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore();
  }
}
