// The counter is outside the forest post office. Geometry is decorative and never raycast.
import * as T from "../vendor/three/three.module.min.js?v=e9c797b1";

const palette = {
  stone: [0x807d72, 0x9b9080, 0xb5a58f, 0x756e62],
  boards: [0xc99054, 0xb4804c, 0xd7a26a, 0xb17a44],
  shingle: [0xa95336, 0xbe6446, 0x904537, 0xca7651],
  leaves: [0x416638, 0x678e42, 0x7d9d41, 0x94aa42, 0x34604c],
};
const box = new T.BoxGeometry(1,1,1);
const stone = new T.DodecahedronGeometry(1,0);
const tuft = new T.SphereGeometry(1,8,6);
const trunk = new T.CylinderGeometry(.63,1,1,9);
const mat = color => new T.MeshStandardMaterial({color,roughness:.89});
const rng = n => {const a=Math.sin(n*127.1+311.7)*43758.5453; return a-Math.floor(a);};
const mat4 = new T.Object3D();
const color = new T.Color();
function prop(parent, geo, material, x,y,z, a,b,c, rx=0,ry=0,rz=0){
  const m=new T.Mesh(geo,material); m.position.set(x,y,z); m.scale.set(a,b,c); m.rotation.set(rx,ry,rz);
  parent.add(m); return m;
}
function textured(kind) {
  const size=128, canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const g=canvas.getContext("2d");
  g.fillStyle="#cecece"; g.fillRect(0,0,size,size);
  for(let i=0;i<100;i++){
    const x=rng(i+45)*size, y=rng(i+112)*size;
    g.strokeStyle=i%3?"rgba(43,38,33,.24)":"rgba(255,255,255,.36)";
    g.lineWidth=.5+rng(i+94)*1.5;
    g.beginPath();
    if(kind==="wood"){
      g.moveTo(x,y); g.bezierCurveTo(x-3,y+11,x+7,y+20,x+2,y+22+rng(i+19)*50);
    } else{
      g.moveTo(x,y); g.lineTo(x+2+rng(i+41)*8,y+1+rng(i+11)*5);
    }
    g.stroke();
  }
  if(kind==="wood")for(let i=0;i<5;i++){
    const x=9+rng(i+739)*100,y=17+rng(i+12)*87;
    for(let n=0;n<3;n++){
      g.lineWidth=.65;g.strokeStyle="rgba(68,55,43,.38)";g.beginPath();
      g.ellipse(x,y,1.1+n*1.1,2.1+n*3,.075,0,Math.PI*2);g.stroke();
    }
  }
  const shade=new T.CanvasTexture(canvas), relief=new T.CanvasTexture(canvas);
  shade.colorSpace=T.SRGBColorSpace;
  for(const tex of [shade,relief]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
  }
  return new T.MeshStandardMaterial({color:0xffffff,map:shade,bumpMap:relief,bumpScale:kind==="wood"?.035:.018,roughness:.88});
}
function batch(parent,geo,entries,colors,material=mat(0xffffff)){
  const mesh = new T.InstancedMesh(geo,material,entries.length);
  for(let i=0;i<entries.length;i++){
    const [x,y,z,a,b,c,rx=0,ry=0,rz=0,key=i]=entries[i];
    mat4.position.set(x,y,z); mat4.scale.set(a,b,c); mat4.rotation.set(rx,ry,rz); mat4.updateMatrix();
    mesh.setMatrixAt(i,mat4.matrix); mesh.setColorAt(i,color.setHex(colors[key%colors.length]));
  }
  parent.add(mesh);
  return mesh;
}
export function buildPostGarden(scene) {
  scene.background=new T.Color(0x9ccbc1);
  scene.fog=new T.FogExp2(0x92beab,.043);
  const garden=new T.Group(); scene.add(garden);
  prop(garden,box,mat(0x658442),0,-1.47,-9,63,.12,53);
  const stems=[], crowns=[], rocks=[], flowers=[], path=[], understory=[], ivy=[];
  for(let i=0;i<57;i++){
    const z=-8-rng(i+170)*24,x=(rng(i+62)-.5)*64;
    const h=7+rng(i+2)*8, s=.25+rng(i+55)*.32;
    stems.push([x,h/2-1.42,z,s,h,s,-.05+rng(i+6)*.1,0,-.08+rng(i+92)*.16]);
    for(let k=0;k<4;k++){
      const n=i*4+k;
      crowns.push([x+(rng(n+199)-.5)*3.2,h-2+rng(n+300)*3,z+(rng(n+999)-.5)*2.5,2+rng(n)*.8,1.8+rng(n+4)*1.3,1.6+rng(n+1),0,rng(n+2),0,n]);
    }
  }
  // Old tree on the left, its boughs and canopy frame the playable objects.
  for(const a of [
    [-7,3.8,-3.9,.63,10,.75,.03,0,-.16],
    [-6.4,6.65,-4,.42,4.7,.45,0,0,-.74],
    [-8,6.3,-4.1,.42,4.4,.4,0,0,.62],
  ]) stems.push(a);
  for(let i=0;i<28;i++) crowns.push([-8+i*.27,6.7+rng(i+11)*2.8,-4.8+rng(i+16)*1.9,.62+rng(i+12),.45+rng(i+18)*.65,.8,0,rng(i+9),rng(i+81)*.2,i+1]);
  const bough=new T.Group();
  bough.position.set(-7,4.5,-4.05);
  garden.add(bough);
  const branchPoints=[
    new T.Vector3(0,0,0),new T.Vector3(.82,.34,.09),new T.Vector3(1.59,.66,.17),
    new T.Vector3(2.38,.75,.22)
  ];
  const branch=new T.CatmullRomCurve3(branchPoints);
  const twig=prop(bough,new T.TubeGeometry(branch,14,.095,6,false),mat(0x716040),0,0,0,1,1,1);
  twig.material.roughness=.95;
  const outline=new T.Shape();
  outline.moveTo(0,-1);
  outline.quadraticCurveTo(-.95,-.22,-.28,.6);
  outline.quadraticCurveTo(-.11,.84,0,1);
  outline.quadraticCurveTo(.59,.52,.52,.17);
  outline.quadraticCurveTo(.60,-.20,0,-1);
  const leafform=new T.ShapeGeometry(outline,5);
  const leafformPosition=leafform.getAttribute("position");
  for(let i=0;i<leafformPosition.count;i++){
    const x=leafformPosition.getX(i), y=leafformPosition.getY(i);
    leafformPosition.setZ(i,.37*(1-y*y)-Math.abs(x)*.25);
  }
  leafform.computeVertexNormals();
  const leafmat=new T.MeshStandardMaterial({roughness:.88,side:T.DoubleSide});
  const newLeaves=[];
  for(let i=0;i<28;i++){
    const span=.20+rng(i+44)*.17, u=.15+rng(i+89)*.85, point=branch.getPoint(u);
    newLeaves.push([point.x+(rng(i+79)-.5)*.49,point.y-.16-rng(i+8)*.28,point.z+(rng(i+17)-.5)*.54,
      span,span*(1.15+rng(i+91)*.60),span, .18+rng(i+66)*.81, rng(i+283)*.73-.32,3.14+(rng(i+14)-.5)*1.95,i]);
  }
  batch(bough,leafform,newLeaves,[0xc0ad4a,0x829e46,0x9cad44,0x6d9045,0xaab352],leafmat);
  for(let i=0;i<120;i++){
    const left=i%2?-1:1, x=left*(4.8+rng(i+54)*9),z=5-rng(i+55)*15;
    if(i%4===0)rocks.push([x,-1.23,z,.19+rng(i)*.45,.17+rng(i+10)*.22,.21+rng(i+30)*.4,0,i*.7,0,i]);
    else flowers.push([x,-1.22+rng(i+11)*.23,z,.055+rng(i)*.085,.08,.08,0,i,0,i]);
  }
  for(let i=0;i<74;i++){
    const z=-11+(i%15)*.59, row=Math.floor(i/15);
    const x=4.75+row*.67+Math.sin(z*.25)*.66+(rng(i+78)-.5)*.24;
    path.push([x,-1.35,z,.36,.065,.30+rng(i+23)*.12,0,(rng(i)-.5)*.8,0,i]);
  }
  for(let i=0;i<136;i++){
    const x=(rng(i+423)-.5)*27,z=-7.6-rng(i+27)*16;
    const h=.55+rng(i+93)*1.7,y=-1.24+h*.40;
    understory.push([x,y,z,.51+rng(i+90)*1.56,h,.53+rng(i+120)*1.16,0,rng(i+79),0,i]);
  }
  for(let i=0;i<42;i++){
    const sign=i<23?-1:1, u=i<23?i:i-23;
    const x=sign*(2.49+Math.sin(u*.39)*.24);
    ivy.push([x,.92+u*.14,1.31+Math.sin(u*.45)*.045,.14+rng(i+50)*.12,.08+rng(i+16)*.06,.08,0,rng(i+16)*.8,Math.sin(i*3)*.65,i]);
  }
  for(let i=0;i<27;i++){
    const sign=i%2?-1:1;
    ivy.push([sign*(1.9+rng(i+111)*1.22),-1.11+rng(i+21)*.18,-3.3+rng(i+41)*1.1,.26,.18,.16,0,rng(i+71),0,i]);
  }
  const grain=textured("wood"), grit=textured("tile");
  batch(garden,trunk,stems,[0x785f45,0x7f5a41,0x65533b,0x8c6e4e],grain);
  batch(garden,tuft,crowns,palette.leaves);
  batch(garden,tuft,understory,[0x648345,0x597844,0x799148,0x708c51,0x466c49,0x678947]);
  for(let i=0;i<22;i++){
    const x=-9.2+(i%11)*.40,z=-3.55-rng(i+91)*1.65;
    for(let k=0;k<4;k++){
      const angle=k*1.57+i;
      const y=-1.26+rng(i+55)*.17;
      flowers.push([x+Math.cos(angle)*.070,y,z+Math.sin(angle)*.070,.08,.048,.075,0,angle,0,i]);
    }
  }
  batch(garden,stone,rocks,palette.stone);
  batch(garden,tuft,flowers,[0xe9a63e,0xd66a7b,0xf5dfb1,0x997bb1,0xeeb86b]);
  batch(garden,stone,path,palette.stone);

  const house=new T.Group(); house.position.set(4.5,-1.4,-5.85); house.rotation.y=-.12; garden.add(house);
  const boards=[], beams=[], shingles=[], masonry=[];
  for(let j=0;j<12;j++) for(let i=0;i<6;i++) masonry.push([-2.5+j*.46+(i%2)*.12,i*.155+.14,1.07,.42,.14,.2,0,(rng(i*12+j)-.5)*.14,0,i+j]);
  for(let j=0;j<13;j++) boards.push([-2.51+j*.42,2.50,1.04,.40,3.02,.16,0,0,0,j]);
  for(let j=0;j<8;j++) for(const sign of [-1,1]) boards.push([sign*2.67,2.5,.87-j*.32,.16,3.02,.30,0,0,0,j]);
  const loftShape=new T.Shape(); loftShape.moveTo(-2.78,3.86); loftShape.lineTo(0,6.07); loftShape.lineTo(2.78,3.86); loftShape.closePath();
  prop(house,new T.ExtrudeGeometry(loftShape,{depth:.20,bevelEnabled:false}),mat(0xb38353),0,0,1.05,1,1,1);
  for(const x of [-2.64,-1.6,1.57,2.64]) beams.push([x,2.55,1.16,.19,3.23,.22]);
  beams.push([0,1.05,1.16,5.55,.18,.22],[0,3.98,1.25,5.6,.24,.25],[0,4.75,1.25,.18,1.55,.18]);
  for(const s of [-1,1]){
    beams.push([s*1.41,5.05,1.53,3.81,.20,.25,0,0,-s*.65]);
    beams.push([s*2.12,1.62,1.24,1.57,.14,.17,0,0,s*.60]);
    for(let i=0;i<7;i++) for(let j=0;j<10;j++)
      shingles.push([s*(i*.425+.15),5.98-i*.313,1.63-j*.41+(i%2)*.12,.52,.085,.455,0,0,-s*.64,i*7+j]);
  }
  for(let i=0;i<12;i++) for(let j=0;j<4;j++) shingles.push([-2.6+i*.47,3.67-j*.11,1.28+j*.31,.49,.09,.38,.28,0,0,i+j]);
  batch(house,box,boards,palette.boards,grain);
  batch(house,box,beams,[0x865330,0x754727,0x9b643f],grain);
  batch(house,box,shingles,palette.shingle,grit);
  batch(house,box,masonry,palette.stone,grit);

  // A stone chimney on the roof shoulder, with a quiet plume behind the counter.
  const chimney=new T.Group();
  chimney.position.set(1.94,4.32,.11);
  house.add(chimney);
  const stack=[];
  for(let y=0;y<6;y++){
    const top=(y+1)*.197;
    for(const z of [-.24,.24]) stack.push([0,top,z,.61,.175,.44,0,(rng(y*3+33)-.5)*.11,0,y]);
    for(const x of [-.20,.20]) stack.push([x,top,.476,.32,.174,.075,0,0,0,y+(x>0?1:0)]);
  }
  stack.push([0,1.28,0,.76,.14,1.03,0,0,0,2],[0,1.40,0,.69,.095,.89,0,0,0,1]);
  batch(chimney,box,stack,[0x8e7e6a,0xa18b72,0xb6a189,0x7f6d5e],grit);
  prop(chimney,box,mat(0x5d5044),0,1.452,0,.47,.035,.61);
  const plume=[];
  for(let i=0;i<4;i++){
    const m=new T.MeshStandardMaterial({color:0xc2c4ac,transparent:true,opacity:.18,depthWrite:false,roughness:1});
    const puff=prop(chimney,tuft,m,0,1.49,-.05,.10,.10,.10);
    plume.push(puff);
  }
  batch(house,tuft,ivy,[0x79933f,0x83a44c,0x506e31,0xb0a747,0x6a8a46]);

  const glow = new T.MeshStandardMaterial({color:0xffc56c,emissive:0xffa240,emissiveIntensity:1.04,roughness:.5});
  const dark = mat(0x493227), trim=mat(0x825532);
  const arch = new T.Shape(); arch.moveTo(-.5,0); arch.lineTo(.5,0); arch.lineTo(.5,.36); arch.absarc(0,.36,.5,0,Math.PI,false); arch.closePath();
  const face = new T.ShapeGeometry(arch,16);
  prop(house,face,trim,0,4.42,1.285,1.37,1.37,1);
  prop(house,face,glow,0,4.53,1.302,1.02,1.04,1);
  prop(house,box,trim,0,4.99,1.34,.075,.88,.13);
  prop(house,box,trim,0,4.88,1.34,1.03,.065,.13);
  prop(house,box,dark,.08,2.37,1.17,2.90,1.63,.18);
  prop(house,box,trim,.08,1.54,1.44,3.17,.155,.72);
  for(let i=0;i<5;i++){
    const x=-1.05+i*.46;
    prop(house,box,trim,x,2.23,1.28,.051,1.34,.10);
    for(let k=0;k<2;k++){
      const y=1.84+k*.49;
      prop(house,box,trim,x+.17,y,1.26,.42,.067,.12);
      if(rng(i*7+k)>.2)prop(house,box,mat(k===0?0xc89256:0xac7245),x+.18,y+.13,1.30,.26,.18,.16,0,0,(rng(i*4+k)-.5)*.32);
    }
  }
  for(const x of [-1.76,1.78]){
    prop(house,box,trim,x,2.7,1.46,.08,.35,.30,0,0,.1);
    prop(house,box,glow,x,2.63,1.62,.17,.22,.15);
    prop(house,box,dark,x,2.77,1.62,.22,.065,.20);
    prop(house,box,dark,x,2.50,1.62,.22,.062,.20);
  }
  function sway(t, still){
    const time=still?0:t;
    bough.rotation.z=Math.sin(time*1.05)*.029;
    bough.rotation.y=Math.sin(time*.91)*.035;
    for(let i=0;i<plume.length;i++){
      const p=plume[i], u=(time*.32+i*.25)%1, s=.105+u*.25;
      p.position.set(-u*.46+Math.sin(u*6)*.09,1.54+u*1.34,-.03-u*.26);
      p.scale.set(s*1.31,s*.73,s);
      p.material.opacity=Math.sin(u*Math.PI)*.34;
    }
  }
  sway(0,true);
  return {sway, pose:()=>[bough.rotation.z,plume[0].position.y,plume[1].position.y]};

}
