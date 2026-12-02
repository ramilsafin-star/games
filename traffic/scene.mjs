import * as T from './vendor/three/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/three/RoundedBoxGeometry.js';
import {steps,roadPoint,makeTrack,sampleTrack} from './puzzle.mjs?v=roads2';

export const worlds = {
  city: {name:'Солнечный квартал',sky:'#bcebe2',land:'#9dda85',edge:'#6caa7d',street:'#52636b',curb:'#fbf1d8',accent:'#ffd48a'},
  harbor: {name:'Морской порт',sky:'#a7e4f2',land:'#eacf9c',edge:'#a48964',street:'#526882',curb:'#f6f0dc',accent:'#86e9ea'},
  festival: {name:'Площадь фонарей',sky:'#e9cbf3',land:'#d69ab6',edge:'#a466a6',street:'#665680',curb:'#ffe2ae',accent:'#ffc1a8'},
};
export const paints = [
  ['Коралловая','#ef574a'],['Бирюзовая','#04b9ae'],['Жёлтая','#ffbb35'],['Синяя','#4c7deb'],
  ['Фиолетовая','#ae63ed'],['Розовая','#f377b1'],['Зелёная','#75b938'],['Мандариновая','#fb893d'],
];
const U = 3;
const materials = new Map(), geometries = new Map();
const rubber = '#172831', glass = '#223d58';
const easing = t => t*t*(3-2*t);
const cube = new T.BoxGeometry(1,1,1);
const ball = new T.SphereGeometry(1,12,8);
const roundWheel = new T.CylinderGeometry(1,1,1,18).rotateZ(Math.PI/2);
const materialsOf = color => {
  if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
  return materials.get(color);
};
const paintOf = color => {
  const key = 'paint'+color;
  if (!materials.has(key)) materials.set(key,new T.MeshPhysicalMaterial({
    color,metalness:.18,roughness:.32,clearcoat:.6,clearcoatRoughness:.33,
  }));
  return materials.get(key);
};
function mesh(group,geometry,color,x,y,z) {
  const m = new T.Mesh(geometry,typeof color === 'string' ? materialsOf(color) : color);
  m.position.set(x,y,z); group.add(m);
  return m;
}
function box(g,x,y,z,w,h,d,color,r=0) {
  let geo = cube;
  if (r) {
    const key = [w,h,d,r].join('/');
    if (!geometries.has(key)) geometries.set(key,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)));
    geo = geometries.get(key);
  }
  const m = mesh(g,geo,color,x,y,z);
  if (!r) m.scale.set(w,h,d);
  return m;
}
function sph(g,x,y,z,w,h,d,color) {
  const m = mesh(g,ball,color,x,y,z); m.scale.set(w,h,d); return m;
}
function rod(g,x,y,z,w,h,d,color,geo=roundWheel) {
  const m=mesh(g,geo,color,x,y,z);m.scale.set(w,h,d);return m;
}
function lighting(scene) {
  scene.add(new T.HemisphereLight('#fff8e4','#738897',1.8));
  const sun=new T.DirectionalLight('#fff4d9',2.45);
  sun.position.set(-11,21,-8);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.035;
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:25,bottom:-23,near:1,far:65});
  sun.shadow.camera.updateProjectionMatrix(); scene.add(sun);
  const fill=new T.DirectionalLight('#cff1ff',1.2);
  fill.position.set(13,9,16);scene.add(fill);
}
const shadowG = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
let shadowM;
function softShadow(g,w,d) {
  if (!shadowM) {
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(32,32,8,32,32,32);
    fade.addColorStop(0,'rgba(6,23,36,.57)');fade.addColorStop(1,'rgba(6,23,36,0)');
    ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
    shadowM=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  }
  const m=mesh(g,shadowG,shadowM,0,.026,0);m.scale.set(w,1,d);
}
function makeCar(car) {
  const g=new T.Group(), length=car.length*2.45-.36, half=length/2;
  const color=car.service ? '#fa8131':paints[car.color][1], paint=paintOf(color);
  const dark='#26414f', cabZ=car.length>1 ? -half+.93 : .01;
  const roofY=car.length>1 ? 1.53 : 1.24;
  softShadow(g,2.52,length+.46);
  const body=box(g,0,.49,0,1.56,.54,length,paint,.19);body.castShadow=true;
  box(g,0,.27,0,1.65,.16,length-.12,dark,.08);
  const windshield=box(g,0,roofY-.27,cabZ,1.36,.55,car.length>1 ? 1.18 : 1.12,glass,.22);
  windshield.castShadow=true;
  box(g,0,roofY+.025,cabZ+.03,1.12,.13,car.length>1 ? 1.02 : .89,paint,.10);
  box(g,0,.745,-half+.37,1.42,.25,.58,paint,.10);
  for (const s of [-1,1]) {
    const x=s*.805;
    for (const z of [-half+.43,half-.43]) {
      rod(g,x,.30,z,.23,.30,.30,rubber);
      rod(g,x+s*.12,.30,z,.035,.16,.16,'#b3c5ca');
      rod(g,x+s*.143,.30,z,.018,.07,.07,'#516873');
    }
    box(g,s*.55,.57,-half+.016,.27,.14,.08,'#fff6c1',.047);
    box(g,s*.56,.52,half-.015,.23,.13,.08,'#c12852',.04);
    box(g,s*.76,.87,cabZ-.45,.22,.11,.21,dark,.05);
    box(g,s*.79,.645,cabZ+.21,.05,.058,.20,'#f3d9bd',.019);
  }
  box(g,0,.35,-half+.013,.63,.115,.052,dark,.028);
  box(g,0,.34,half+.015,.48,.12,.048,'#f9edc9',.022);
  if (car.length>1) {
    const bed = half-.99;
    box(g,0,.96,bed-.05,1.49,.78,1.93,car.service?'#ffcf52':paint,.15);
    for(const s of [-1,1]) for(let z=bed-.79;z<bed+.8;z+=.23)
      box(g,s*.735,1.008,z,.05,.57,.046,car.service?'#dc7936':dark);
    if(car.service){
      box(g,0,1.66,cabZ-.38,.79,.095,.16,'#3a4850',.035);
      box(g,0,1.725,cabZ-.38,.65,.09,.13,'#fff17a',.038);
    }else if(car.color%2===0){
      for(const side of [-1,1]) for(const offset of [-.60,0,.60])
        box(g,side*.754,1.12,bed+offset,.045,.36,.48,glass,.055);
    }
  }else if(car.color===2){
    for(const side of [-1,1]) for(const offset of [-.48,-.16,.16,.48])
      box(g,side*.78,.60,offset,.027,.105,.17,dark);
  }else if(car.color===0 || car.color===4){
    for(const side of [-.46,.46]) {
      box(g,side,.79,half-.23,.095,.2,.11,dark);
      box(g,side*.48,.875,-half+.35,.09,.028,.39,'#fff2dc');
    }
    box(g,0,.90,half-.21,1.42,.09,.20,paint,.04);
  }
  batchScenery(g);return g;
}

function batchScenery(group) {
  const batches=new Map();
  for (const m of group.children) {
    const key=[m.geometry.id,m.material.id,m.castShadow,m.receiveShadow].join(':');
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(m);
  }
  for (const parts of batches.values()) {
    if (parts.length<3) continue;
    const first=parts[0], batch=new T.InstancedMesh(first.geometry,first.material,parts.length);
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
    for (const [i,m] of parts.entries()) {m.updateMatrix();batch.setMatrixAt(i,m.matrix);}
    group.remove(...parts);group.add(batch);
  }
}
const asphalt='#3a4b60', sidewalk='#f6d29a', chalk='#fff2ca';
const roadHeight=.36;
const tileTop=.24;
const strips=new Map();
function strip(sides,halfWidth,offset=0,start=0,end=1) {
  const key=[...sides,halfWidth,offset,start,end].join('/');
  if(strips.has(key)) return strips.get(key);
  const pts=[],idx=[];
  for(let i=0;i<=18;i++){
    const t=start+(end-start)*i/18;
    const [x,z]=roadPoint(sides,t), a=roadPoint(sides,Math.max(0,t-.004)), b=roadPoint(sides,Math.min(1,t+.004));
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
    for(const edge of [offset-halfWidth,offset+halfWidth]) pts.push(x*U-dz/len*edge,0,z*U+dx/len*edge);
    if(i>0){const j=i*2;idx.push(j-2,j-1,j,j,j-1,j+1);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();
  strips.set(key,geo);return geo;
}
function road(g,sides){
  for(const [w,y,c] of [[.98,.30,sidewalk],[.84,.318,asphalt]]){
    const piece=mesh(g,strip(sides,w),c,0,y,0);piece.receiveShadow=true;
  }
  for(const edge of [-.72,.72]) mesh(g,strip(sides,.025,edge),'#f1dfb8',0,.325,0);
  for(const t of [.20,.60]) mesh(g,strip(sides,.04,0,t,t+.17),chalk,0,.33,0);
}
function checker(g,x,y,z,w,h,d){
  for(let i=0;i<6;i++) for(let j=0;j<2;j++)
    box(g,x+(i-2.5)*w/6,y+(j-.5)*h/2,z,w/6,h/2,d,(i+j)%2?'#254258':'#fff4cf');
}
function terminal(g,t){
  const side=t.sides[0], finish=t.kind==='finish';
  const gate=new T.Group();g.add(gate);
  gate.rotation.y=-side*Math.PI/2;
  for(const s of [-1,1]){
    box(gate,s*.97,.83,.24,.14,1.12,.18,finish?'#f4af4c':'#41b0ac',.045).castShadow=true;
    box(gate,s*.97,.35,.24,.32,.2,.34,sidewalk,.045);
  }
  box(gate,0,1.45,.24,2.13,.34,.23,finish?'#ffaa45':'#369f96',.085).castShadow=true;
  if(finish){checker(gate,0,1.45,.364,1.92,.25,.02);checker(gate,0,1.45,.115,1.92,.25,.02);}
  else for(const s of [-.47,0,.47]) sph(gate,s,1.45,.37,.09,.09,.045,'#caff85');
  box(gate,0,.29,.45,1.72,.05,1.5,asphalt,.08);
  if(finish){
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)
      box(gate,(i-2.5)*.24,.343,-.48+j*.21,.24,.028,.21,(i+j)%2?'#203648':'#fff7dd');
    const flag=new T.Group();
    gate.add(flag);flag.position.set(.98,0,.27);
    flag.rotation.y=side*Math.PI/2;
    box(flag,0,1.05,0,.065,1.68,.065,'#765842');
    checker(flag,-.31,1.75,0,.62,.40,.045);
  }
}

function floor(group,world) {
  const tones={city:'#a5d69c',harbor:'#8bcfd2',festival:'#c4abd2'};
  const ground=box(group,0,-.32,0,180,.28,180,tones[world]);
  ground.receiveShadow=true;
}

export class TrafficScene {
  constructor(canvas,onProject) {
    this.canvas=canvas;this.onProject=onProject;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.scene=new T.Scene();this.scene.background=new T.Color('#73cbd1');
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,180);
    this.root=new T.Group();this.scene.add(this.root);lighting(this.scene);
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    new ResizeObserver(()=>this.resize()).observe(canvas);
    this.frame=this.frame.bind(this);this.dirty=true;requestAnimationFrame(this.frame);
  }
  position(t) { return [(t.x-(this.level.width-1)/2)*U,(t.z-(this.level.height-1)/2)*U]; }
  load(level) {
    this.level=level;this.ride=null;this.tiles=new Map();
    this.root.traverse(m=>{if(m.isInstancedMesh)m.dispose();});this.root.clear();
    floor(this.root,level.world);
    for(const tile of level.tiles){
      const base=new T.Group(), turn=new T.Group(), [x,z]=this.position(tile);
      base.position.set(x,0,z);base.add(turn);this.root.add(base);
      const plinth=box(turn,0,.106,0,U-.065,tileTop+.085,U-.065,tile.movable?'#c5df96':'#acd29a',.115);
      plinth.receiveShadow=true;plinth.castShadow=true;
      const ends=tile.kind==='road'?tile.sides:[null,tile.sides[0]];
      road(turn,ends);
      if(tile.kind!=='road')terminal(base,tile);
      // The tint on the rotating tile distinguishes it from the gardens and fixed approaches.
      turn.rotation.y=-tile.initial*Math.PI/2;
      this.tiles.set(tile.id,{turn,angle:turn.rotation.y,from:turn.rotation.y,target:turn.rotation.y,start:0});
    }
    this.cars=Array.from({length:level.cars},(_,i)=>{
      const car=makeCar({length:1,color:[2,0,1,4,3][i]});car.scale.setScalar(.42);
      this.root.add(car);this.park(car,i);return car;
    });
    this.resize();
  }
  park(car,i){
    const start=this.level.tiles[0],[x,z]=this.position(start),[dx,dz]=steps[start.sides[0]];
    const sideways=i===0?0:((i%2===1?-1:1)*.49),back=i===0?-.49:.32+Math.floor((i-1)/2)*.75;
    car.position.set(x-dx*back-dz*sideways,roadHeight,z-dz*back+dx*sideways);
    car.rotation.y=Math.atan2(-dx,-dz);
  }
  rotate(id,count){
    const t=this.tiles.get(id);t.from=t.turn.rotation.y;t.target=-count*Math.PI/2;t.start=performance.now();
    this.dirty=true;
  }
  resize() {
    if(!this.level)return;
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
    this.renderer.setSize(w,h,false);
    const cam=this.camera,aspect=w/h;
    const margin=w<700?8:18, top=Math.max(h<450?51:65,document.querySelector('header').getBoundingClientRect().bottom+4), bottom=h<450?5:12;
    const availableW=w-margin*2, availableH=h-top-bottom;
    // Fit only playable tiles. Choose the view that uses the most screen space.
    const corners=[];
    for(const t of this.level.tiles){
      const [x,z]=this.position(t);
      for(const dx of [-U/2,U/2])for(const dz of [-U/2,U/2])
        corners.push(new T.Vector3(x+dx,.28,z+dz));
      if(t.kind==='finish')corners.push(new T.Vector3(x,2.1,z));
    }
    cam.left=-1;cam.right=1;cam.top=1;cam.bottom=-1;cam.updateProjectionMatrix();
    let best;
    const swap=this.level.width>this.level.height;
    const across=(aspect>=1)!==swap;
    for(const delta of [-.14,.14,-.07,.07]){
      let angle=(across?Math.PI/2:0)+delta;
      const a=this.level.tiles[0],b=this.level.tiles.at(-1),dx=b.x-a.x,dz=b.z-a.z;
      if(aspect>=1 ? dx*Math.cos(angle)-dz*Math.sin(angle)<0 : dx*Math.sin(angle)+dz*Math.cos(angle)>0)angle+=Math.PI;
      cam.position.set(Math.sin(angle)*13,25,Math.cos(angle)*13);cam.lookAt(0,0,0);cam.updateMatrixWorld();
      const p=corners.map(v=>v.clone().project(cam));
      const xx=p.map(v=>v.x),yy=p.map(v=>v.y);
      const left=Math.min(...xx),right=Math.max(...xx),down=Math.min(...yy),up=Math.max(...yy);
      const scale=Math.min(availableW/(right-left),availableH/(up-down));
      if(!best || scale>best.scale)best={angle,scale,cx:(left+right)/2,cy:(up+down)/2};
    }
    cam.position.set(Math.sin(best.angle)*13,25,Math.cos(best.angle)*13);cam.lookAt(0,0,0);cam.updateMatrixWorld();
    const span=h/(2*best.scale), cy=best.cy+(top-bottom)/(2*best.scale);
    cam.left=best.cx-span*aspect;cam.right=best.cx+span*aspect;
    cam.top=cy+span;cam.bottom=cy-span;cam.updateProjectionMatrix();
    const px=(x,y,z)=>{const v=new T.Vector3(x,y,z).project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2];};
    this.onProject(this.level.tiles.map(tile=>{
      const [x,z]=this.position(tile),r=U*.49;
      return {id:tile.id,points:[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>px(x+a,.34,z+b)), center:px(x,.34,z)};
    }));
    this.dirty=true;
  }
  drive(route,arrive,done){
    const track=makeTrack(route);
    this.ride={track,length:track.at(-1).d,start:performance.now()+240,arrive,done,arrived:0,parked:this.cars.map(c=>c.position.clone())};
  }
  frame(now){
    requestAnimationFrame(this.frame);
    if(!this.level)return;
    for(const t of this.tiles.values()){
      if(t.turn.rotation.y===t.target)continue;
      const f=this.reduced.matches?1:Math.min(1,(now-t.start)/210);
      t.turn.rotation.y=f===1?t.target:t.from+(t.target-t.from)*easing(f);
      t.turn.position.y=.12*Math.sin(f*Math.PI);this.dirty=true;
    }
    if(this.ride){
      const {track,length,start,parked}=this.ride, fast=this.reduced.matches;
      for(const [i,car] of this.cars.entries()){
        const travel=(now-start)/1000*(fast?7:1.55)-i*.61;
        if(travel<0 || !car.visible)continue;
        if(travel>=length){car.visible=false;this.ride.arrive(++this.ride.arrived);continue;}
        const pos=sampleTrack(track,travel), [x,z]=this.position(pos), [sx,sz]=this.position(track[0]);
        const merge=Math.max(0,1-travel/.35);
        car.position.set(x+(parked[i].x-sx)*merge,roadHeight,z+(parked[i].z-sz)*merge);
        car.rotation.y=pos.angle;
      }
      this.dirty=true;
      if(this.ride.arrived===this.cars.length){const finish=this.ride.done;this.ride=null;finish();}
    }
    if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}
  }
}
