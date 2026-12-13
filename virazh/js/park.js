// The seaside circuit passes a toy park. Its stunt ring and flyover are scenery:
// the road and physics still use the unchanged route in tracks.js.
import * as T from "../vendor/three/three.module.min.js?v=f774c88c";
import { trackPoint } from "./tracks.js?v=f774c88c";
import { canvasTexture, fuse } from "./models.js?v=f774c88c-cover2";

const box=(x,y,z)=>new T.BoxGeometry(x,y,z);
const cyl=(r,h)=>new T.CylinderGeometry(r,r,h,12);
const sphere=(r)=>new T.SphereGeometry(r,16,10);
const ring=(r,t)=>new T.TorusGeometry(r,t,8,56);
const phong=(props={})=>new T.MeshPhongMaterial({vertexColors:true,shininess:33,specular:"#766f7a",...props});

function toyCastle() {
  const prop = [];
  for (const [x,h,c,hat] of [[-2.85,4.3,"#1d91e5","#ff385b"],[2.85,4.3,"#23bde9","#ffbf08"],[0,6.35,"#ffc225","#ff385b"]]) {
    const wide = x===0?2.45:1.75;
    const depth = 2.5;
    prop.push([box(wide,h,depth),c,[x,h/2,0]],
      [box(wide*1.14,.33,depth*1.18),"#41ca5c",[x,h-.06,0]],
      [new T.ConeGeometry(wide*.91,1.43,4),hat,[x,h+.75,0],[0,Math.PI/4,0]],
      [box(wide*.4,1.0,.07),"#3b3c70",[x,h-.88,-1.27]],
      [box(wide*.52,.12,.17),"#fff0c1",[x,h-1.42,-1.27]]);
    for(const z of [-1.12,1.12]) prop.push([box(wide*.85,.15,.13),"#ffe382",[x,h-.31,z]]);
  }
  prop.push([box(5.8,2.1,2.4),"#7e60e7",[0,1.05,0]],
    [box(2.7,.5,2.6),"#19aef1",[0,2.3,0]],
    [box(1.37,1.42,.09),"#fff083",[0,.71,-1.25]],
    [cyl(.075,1.72),"#fff1c7",[0,8.48,0]],
    [box(.96,.44,.06),"#ff5262",[.49,9.12,0],[0,.12,-.07]]);
  return fuse(prop);
}

function teddy() {
  const f="#cb8547", lit="#efa95b", pale="#ffd294", dark="#8d5137";
  return fuse([
    [cyl(2.62,.49),"#238bd4",[0,.16,.12]],
    [cyl(2.41,.2),"#fabc33",[0,.43,.12]],
    [sphere(1),f,[0,2.65,0],[0,0,0],[1.68,1.86,1.15]],
    [sphere(1),pale,[0,2.46,-.97],[0,0,0],[1.24,1.35,.38]],
    [sphere(1),lit,[0,5.08,-.13],[0,0,0],[1.61,1.47,1.44]],
    [sphere(.70),f,[-1.28,6.19,-.03],[.03,0,-.5]],
    [sphere(.70),f,[1.28,6.19,-.03],[.03,0,.5]],
    [sphere(.48),pale,[-1.31,6.26,-.46],[0,0,0],[1,1,.6]],
    [sphere(.48),pale,[1.31,6.26,-.46],[0,0,0],[1,1,.6]],
    [sphere(1),f,[-1.56,2.95,-.22],[0,0,.50],[.66,1.19,.67]],
    [sphere(1),f,[1.57,2.95,-.22],[0,0,-.50],[.66,1.19,.67]],
    [sphere(.91),f,[-1.13,.91,-.77],[0,0,0],[1.05,1,1.19]],
    [sphere(.91),f,[1.13,.91,-.77],[0,0,0],[1.05,1,1.19]],
    [sphere(.58),pale,[-1.17,.82,-1.47],[0,0,0],[1,1,.66]],
    [sphere(.58),pale,[1.17,.82,-1.47],[0,0,0],[1,1,.66]],
    [sphere(1),pale,[0,4.72,-1.38],[0,0,0],[.82,.57,.53]],
    [sphere(.245),dark,[0,4.91,-1.87],[0,0,0],[1.45,.94,.75]],
    [sphere(.17),"#252137",[-.60,5.27,-1.43]],
    [sphere(.17),"#252137",[.60,5.27,-1.43]],
    [sphere(.052),"#fff4d6",[-.64,5.32,-1.575]],
    [sphere(.052),"#fff4d6",[.56,5.32,-1.575]],
    [sphere(.50),"#fc3154",[-.47,3.98,-1.13],[0,0,-.38],[1.27,.64,.50]],
    [sphere(.50),"#db1739",[.47,3.98,-1.13],[0,0,.38],[1.27,.64,.50]],
    [sphere(.29),"#ff4b57",[0,4,-1.31],[0,0,0],[.94,1,.63]],
  ]);
}

function blocks() {
  const parts=[];
  for(const [x,y,z,c] of [[-2,0,0,"#188aea"],[0,0,0,"#4dd64e"],[2,0,0,"#ff513c"],[-2,1.05,0,"#ffbb15"],
    [2,1.05,0,"#5ba4ff"],[2,0,2,"#e85cd0"],[0,0,-2,"#ffae14"],[0,1.05,-2,"#1abddc"]]) {
    parts.push([box(1.92,1.05,1.86),c,[x,y+.525,z]]);
    for(const a of [-.49,.49])for(const b of [-.46,.46])parts.push([cyl(.29,.2),c,[x+a,y+1.12,z+b]]);
  }
  return fuse(parts);
}

function beachBall() {
  const geo=new T.SphereGeometry(3.35,32,20);
  const texture=canvasTexture(256,128,g=>{
    ["#ef385a","#ffc52c","#008fe9","#fff5d8","#8cd537","#fc8c24"].forEach((c,i)=>{
      g.fillStyle=c;g.fillRect(256*i/6,0,256/6+1,128);
      g.fillStyle="rgba(255,255,255,.25)";g.fillRect(256*i/6,0,2,128);
    });
    g.fillStyle="#fff4e3";g.fillRect(0,0,256,7);g.fillRect(0,122,256,6);
  });
  const ball=new T.Mesh(geo,phong({vertexColors:false,map:texture,shininess:91,specular:"#e6cdef"}));
  ball.rotation.set(-.41,.4,-.54);
  return ball;
}

// A raised, curved exhibition ramp. Tracks points are checked away from the live traffic.
function flyover(points, base) {
  const path = new T.CatmullRomCurve3(points);
  const slab = new T.TubeGeometry(path,34,.69,8,false);
  const scaleY=.46;
  const p=slab.attributes.position;
  for(let i=0;i<p.count;i++){
    const c=path.getPointAt(Math.floor(i/9)/34);
    p.setY(i,c.y+(p.getY(i)-c.y)*scaleY);
  }
  slab.computeVertexNormals();
  const parts=[[slab,"#ff7411"]];
  const strip = (dr,h,r,c) => {
    const side=Array.from({length:24},(_,i)=>{
      const t=i/23, a=path.getPoint(t), v=path.getTangent(t);
      return a.add(new T.Vector3(-v.z*dr,h,v.x*dr));
    });
    parts.push([new T.TubeGeometry(new T.CatmullRomCurve3(side),34,r,6,false),c]);
  };
  strip(.57,.30,.15,"#fde974");strip(-.57,.30,.15,"#ffe37a");strip(0,.27,.39,"#4a4072");
  for(let k=0;k<8;k++){
    const p=path.getPoint(k/7), y=base(p.x,p.z), h=p.y-y;
    parts.push([box(1.17,h,1.56),"#126fd2",[p.x,y+h/2,p.z]],
      [box(1.65,.45,2.02),"#22a4e4",[p.x,y+.225,p.z]],
      [box(1.66,.47,1.92),"#21a6ed",[p.x,p.y-.71,p.z]]);
  }
  return fuse(parts);
}

export function buildToyPark(view) {
  const {track:t,world:w}=view, d=t.wall, regular = !t.id.endsWith("-r");
  // For the reverse layout the same family of props is staged on its own first corner.
  const turn = t.k.findIndex((k,i)=>i*t.ds>62&&Math.abs(k)>.0038)*t.ds;
  if(turn<=0)return;
  const inner = Math.sign(t.k[Math.round(turn/t.ds)+6]) || (regular?-1:1);
  const prop = (geo,s,offset,size=1,clear=6,yaw=null) => {
    const p=trackPoint(t,s,offset), ground=view.heightAt(p.x,p.z);
    if(view.distAt(p.x,p.z)<d+clear)return null;
    const m=geo.isObject3D ? geo : new T.Mesh(geo,phong());
    m.position.set(p.x,ground,p.z);m.rotation.y+=yaw??p.yaw;
    m.scale.setScalar(size);m.castShadow=true;
    w.add(m);return m;
  };
  const entry=trackPoint(t,turn-36);
  // From the low chase camera the three landmarks bracket the entrance without masking apex.
  prop(teddy(),turn+46,-inner*(d+12),1.75,9,entry.yaw-.22);
  prop(toyCastle(),turn+93,-inner*(d+12.7),1.45,9,entry.yaw+.38);
  prop(toyCastle(),56,inner*(d+11.5),1.16,9,trackPoint(t,31).yaw-.28);
  prop(teddy(),99,-inner*(d+14),1.33,10,entry.yaw+.32);
  const ball=beachBall();
  const placedBall=prop(ball,turn+72,-inner*(d+16.5),1.31,8);
  if(placedBall)placedBall.position.y+=4.4;
  const loopS=turn+78, loopD=-inner*(d+15.8);
  const radius=8.45, h=9.4;
  prop(fuse([
    [ring(radius,.61),"#ff740e",[0,h,0],[0,0,0],[1,1,2.55]],
    [ring(radius-.37,.22),"#fff391",[0,h,-1.28]],
    [ring(radius+.43,.155),"#ffca19",[0,h,-.85]],
    [ring(radius-.52,.11),"#ffe791",[0,h,1.06]],
    [ring(radius,.38),"#ed4214",[0,h,1.0]],
    [box(4.3,.44,3.1),"#ef7021",[0,.53,0]], [box(4.9,.45,3.75),"#1276d1",[0,.22,0]],
    [box(.61,5,1.3),"#1c9de9",[-3.13,2.5,.65],[0,0,-.56]],
    [box(.61,5,1.3),"#1c9de9",[3.13,2.5,.65],[0,0,.56]],
  ]),loopS,loopD,1.13,10,entry.yaw+.39);
  const bridge=[];
  for(let k=0;k<8;k++){
    const p=trackPoint(t,turn+21+k*15,-inner*(d+32+k*1.28));
    if(view.distAt(p.x,p.z)<d+10){bridge.length=0;break;}
    bridge.push(new T.Vector3(p.x,view.heightAt(p.x,p.z)+8+4.4*Math.sin(k*Math.PI/7),p.z));
  }
  if(bridge.length)w.add(new T.Mesh(flyover(bridge,view.heightAt),phong()));
  const tuft = new T.IcosahedronGeometry(1,2);
  const toyTree=fuse([
    [cyl(.24,2.4),"#b36a42",[0,1.2,0],[0,0,.09]],
    [tuft,"#39af53",[0,3.8,0],[0,.35,0],[2.25,2.27,1.83]],
    [tuft,"#63c85b",[-1.3,4.0,.39],[0,0,.3],[1.37,1.24,1.3]],
    [tuft,"#83d869",[.58,5.02,.16],[0,0,-.3],[1.37,1.28,1.21]],
    [tuft,"#58bd52",[1.21,3.58,.63],[0,0,-.3],[1.29,1.19,1.19]],
  ]);
  view.scatter(toyTree,65,view.beside(17,135,(x,z,y)=>y>1.3),{scale:[1.15,2.65],flat:false,material:phong()});
  const blockPos=[];
  for(let s=20;s<t.length-20;s+=27) {
    const side=s%2===0?1:-1;
    const p=trackPoint(t,s,side*(d+5.0));
    if(view.distAt(p.x,p.z)>d+3.9)blockPos.push(p);
  }
  // The park's illuminated race pennants lead the eye into the bend.
  const fabric = new T.PlaneGeometry(1,1,5,2);
  const flat = fabric.attributes.position;
  for(let i=0;i<flat.count;i++){
    const u=flat.getX(i)+.5;
    flat.setZ(i,Math.sin(u*7.7)*u*.13);
    flat.setY(i,flat.getY(i)*(1-u*.31));
  }
  fabric.computeVertexNormals();
  const posts=[];
  const flags=['#ff3e77','#ffd140','#52cfff','#ff7742'];
  for(let j=0;j<12;j++){
    const p=trackPoint(t,turn+j*6.4,-inner*(d+6.6));
    if(view.distAt(p.x,p.z)<d+4.0)continue;
    const y=view.heightAt(p.x,p.z);
    const flag = fabric.clone();
    flag.rotateY(p.yaw-.22);
    const dx=Math.cos(p.yaw-.22), dz=-Math.sin(p.yaw-.22);
    posts.push([cyl(.075,3.8),'#f4f3dc',[p.x,y+1.9,p.z]],
      [sphere(.145),'#ffdf89',[p.x,y+3.83,p.z]],
      [flag,flags[j%4],[p.x+dx*.7,y+3.24,p.z+dz*.7],[0,0,0],[1.35,.8,1]]);
  }
  if(posts.length)w.add(new T.Mesh(fuse(posts),phong({side:T.DoubleSide})));
  const toyBlocks=new T.InstancedMesh(blocks(),phong(),blockPos.length);
  const xform=new T.Object3D();
  xform.scale.setScalar(.84);
  blockPos.forEach((p,i)=>{
    xform.position.set(p.x,view.heightAt(p.x,p.z),p.z);
    xform.rotation.y=p.yaw;
    xform.updateMatrix();
    toyBlocks.setMatrixAt(i,xform.matrix);
  });
  w.add(toyBlocks);
}
