import * as T from './vendor/three/three.module.min.js';
import {RoundedBoxGeometry} from './vendor/three/RoundedBoxGeometry.js';
import {directions} from './puzzle.mjs';

export const worlds = {
  city: {name:'Солнечный квартал',sky:'#bcebe2',land:'#9dda85',edge:'#6caa7d',street:'#52636b',curb:'#fbf1d8',accent:'#ffd48a'},
  harbor: {name:'Морской порт',sky:'#a7e4f2',land:'#eacf9c',edge:'#a48964',street:'#526882',curb:'#f6f0dc',accent:'#86e9ea'},
  festival: {name:'Площадь фонарей',sky:'#e9cbf3',land:'#d69ab6',edge:'#a466a6',street:'#665680',curb:'#ffe2ae',accent:'#ffc1a8'},
};
export const paints = [
  ['Коралловая','#ef574a'],['Бирюзовая','#04b9ae'],['Жёлтая','#ffbb35'],['Синяя','#4c7deb'],
  ['Фиолетовая','#ae63ed'],['Розовая','#f377b1'],['Зелёная','#75b938'],['Мандариновая','#fb893d'],
];
const U = 2.45;
const materials = new Map(), geometries = new Map();
const rubber = '#172831', glass = '#223d58';
const orientation = {n:0,e:-Math.PI/2,s:Math.PI,w:Math.PI/2};
const easing = t => t*t*(3-2*t);
const cube = new T.BoxGeometry(1,1,1);
const ball = new T.SphereGeometry(1,12,8);
const roundWheel = new T.CylinderGeometry(1,1,1,18).rotateZ(Math.PI/2);
const ringGeometry=new T.RingGeometry(.87,1.08,32).rotateX(-Math.PI/2);
const hitMaterial=new T.MeshBasicMaterial({visible:false});
const routeMaterial=new T.MeshBasicMaterial({color:'#baff4c',toneMapped:false});
const routeBorder=new T.MeshBasicMaterial({color:'#286532',toneMapped:false});
const coneGeometry=new T.ConeGeometry(.23,.66,9);
const ray = new T.Raycaster(), cursor = new T.Vector2();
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
  scene.add(new T.HemisphereLight('#fff8e4','#6691a4',2.45));
  const sun=new T.DirectionalLight('#fff4d9',2.7);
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
const arrowGeometry = (() => {
  const shape = new T.Shape();
  for (const [i,[x,y]] of [[-0.18,-0.47],[0.18,-0.47],[0.18,0.07],[0.42,0.07],[0,0.55],[-0.42,0.07],[-0.18,0.07]].entries())
    (i ? shape.lineTo : shape.moveTo).call(shape,x,y);
  shape.closePath();return new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
})();
const arrowM=new T.MeshBasicMaterial({color:'#fff8e4'});
function decal(g,x,y,z,size=1) {
  const sign=box(g,x,y,z,1.08*size,.08,1.16*size,'#1d3344',.09);
  const arrow=mesh(g,arrowGeometry,arrowM,x,sign.position.y+.047,z);
  arrow.scale.setScalar(size*.88);
}
function makeCar(car,boardSize) {
  const g=new T.Group(), length=car.length*U-.36, half=length/2;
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
  decal(g,0,roofY+.128,cabZ+.04,car.length>1 ?.8:1);
  batchScenery(g);
  const hit = box(g,0,.75,0,1.73,1.54,length+.07,hitMaterial);
  hit.userData.carId=car.id;
  const ring = new T.Mesh(ringGeometry,new T.MeshBasicMaterial({
    transparent:true,opacity:.8,depthWrite:false,toneMapped:false,
  }));
  ring.scale.z=car.length>1 ? 2.43:1.13;
  ring.position.y=.044; ring.visible=false;g.add(ring);
  const ahead={n:car.z,s:boardSize-1-car.z,w:car.x,e:boardSize-1-car.x}[car.dir];
  const distance=(ahead+.94)*U;
  const route=new T.Group();
  g.add(route);
  box(route,0,.04,-half-distance/2,.34,.026,distance,routeBorder);
  box(route,0,.064,-half-distance/2,.21,.023,distance,routeMaterial);
  const tip=mesh(route,arrowGeometry,routeMaterial,0,.09,-half-distance+.3);
  tip.scale.setScalar(.85);
  route.visible=false;
  return {g,hit,ring,route};
}

function tree(g,x,z,kind,scale=1) {
  rod(g,x,.52*scale,z,.12*scale,.98*scale,.12*scale,'#885647',upright);
  let shades=kind==='festival'?['#ff97ba','#cd6bc6','#fbc1db']:['#57b681','#3c996d','#89ce92'];
  for(const [i,[dx,y,dz]] of [[-.36,1.07,.08],[.36,1.14,-.05],[0,1.52,0]].entries()) {
    const m=sph(g,x+dx*scale,y*scale,z+dz*scale,.65*scale,.66*scale,.62*scale,shades[i]);m.castShadow=true;
  }
}
function building(g,x,z,w,d,h,color,trim) {
  const block=box(g,x,h/2,z,w,h,d,color,.13);block.castShadow=true;block.receiveShadow=true;
  box(g,x,h+.13,z,w+.14,.26,d+.14,trim,.08);
  box(g,x,h+.33,z,w*.55,.25,d*.62,'#f1cbaf',.08);
  const cols=Math.floor(w/.62), floors=Math.max(2,Math.floor(h/.70));
  for (let j=0;j<floors;j++) for(let i=0;i<cols;i++){
    const xx=x+(i-(cols-1)/2)*.62,y=.43+j*.68;
    box(g,xx,y,z+d/2+.011,.31,.32,.045,j%2?'#8ec9d9':'#4c7b9a',.042);
    box(g,xx,y-.21,z+d/2+.03,.41,.035,.15,trim);
  }
  for(let j=0;j<floors;j++) for(const dz of [-.50,.50]){
    for (const s of [-1,1])
      box(g,x+s*(w/2+.012),.43+j*.68,z+dz,.032,.31,.38,'#6da9bf',.04);
  }
}
const upright = new T.CylinderGeometry(1,1,1,12);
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
function scenery(group,level) {
  const {world,size}=level, colors=worlds[world], h=size*U/2, R=h+3;
  const ground=box(group,0,-1.23,0,2*R+.18,1.55,2*R+.18,colors.edge,.34);ground.receiveShadow=true;
  const lawn=box(group,0,-.44,0,2*R,.83,2*R,colors.land,.31);lawn.receiveShadow=true;
  const road=box(group,0,-.142,0,2*h+.10,.275,2*h+.10,colors.street,.09);road.receiveShadow=true;
  for(let i=1;i<size;i++){
    const pos=-h+i*U;
    for(let j=0;j<size;j++){
      const center=-h+(j+.5)*U;
      box(group,pos,.009,center,.038,.009,U*.39,'#9babb0');
      box(group,center,.01,pos,U*.39,.009,.038,'#9babb0');
    }
  }
  for(const [dir,[dx,dz]] of Object.entries(directions)){
    for(let i=0;i<size;i++){
      const cross=-h+(i+.5)*U;
      const used=level.cars.some(car=>car.dir===dir&&(dx ? car.z : car.x)===i);
      const x=dx ? dx*(h+1) : cross,z=dz ? dz*(h+1):cross;
      const exit=box(group,x,-.095,z,dx?2.16:U-.07,.182,dz?2.16:U-.07,used?colors.street:colors.land,.04);
      exit.receiveShadow=true;
      if(used){
        for(let k=-2;k<=2;k++)
          box(group,x+dz*k*.30,.024,z+dx*k*.30,dx?.43:.11,.035,dz?.43:.11,colors.curb,.018);
        const gx=x+dx*.74,gz=z+dz*.74;
        box(group,gx,.04,gz,dx?.15:U*.76,.055,dz?.15:U*.76,colors.accent,.026);
      }else{
        const radius=.20+(i%3)*.07;
        box(group,x,.09,z,1.25,.25,1.25,colors.curb,.13);
        for(let j=0;j<3;j++)
          sph(group,x+Math.cos(j*2.1)*.32,.29,z+Math.sin(j*2.1)*.30,radius,radius*.9,radius,world==='festival'?'#ff8fa9':'#439c6a');
      }
    }
  }
  const q=h+1.54;
  if(world==='city'){
    building(group,-q,-q,2.46,2.4,4.2,'#efa27d','#ffe2a5');
    building(group,q,-q,2.36,2.2,3.55,'#79bbdc','#d7eced');
    building(group,-q,q,2.5,2.35,1.98,'#ffb263','#fff0ad');
    tree(group,q,q,world,1.16);
  } else if (world==='harbor') {
    building(group,-q,-q,2.36,2.35,2.75,'#559dce','#d7f0e2');
    rod(group,q,1.68,-q,.64,3.3,.64,'#f7f4e3',upright).castShadow=true;
    for(const y of [.53,1.55,2.59]) rod(group,q,y,-q,.661,.37,.661,'#eb6958',upright);
    rod(group,q,3.43,-q,.78,.26,.78,'#345675',upright);
    sph(group,q,3.79,-q,.48,.43,.48,'#ffe389');
    for(const [x,z] of [[-q,q],[q,q]]) {
      for(let j=0;j<2;j++) {
        const col=j===0?'#d45a4b':x>0?'#327bbb':'#f2b845';
        box(group,x,.42+j*.63,z,2.27,.61,1.22,col,.065).castShadow=true;
        for(let k=0;k<8;k++)box(group,x-.94+k*.268,.42+j*.63,z+.62,.044,.52,.037,'#e1ba90');
      }
    }
  } else {
    building(group,-q,-q,2.37,2.28,3.19,'#9e7ad6','#ffcc90');
    building(group,q,-q,2.4,2.19,3.61,'#f2a0a9','#ffc874');
    for(const x of [-q,q]){
      tree(group,x,q,world,.9);
      rod(group,x,1.47,q-1.11,.055,2.89,.055,'#59466e',upright);
      sph(group,x,2.84,q-1.11,.40,.48,.37,'#ffce87');
    }
  }
  for(const sign of [-1,1]) {
    for(let k=0;k<6;k++){
      const angle=k*1.77;
      const x=sign*(R+2.6+Math.cos(angle)*1.25),z=(k-2.5)*3.95;
      if(world==='harbor'){
        const wake=box(group,x,-1.86,z,1.8,.024,.18,'#d0fafb',.06);wake.rotation.y=.34;
      } else {
        const cloud=sph(group,x,-1.47,z,1+.12*(k%3),.24,.62,world==='festival'?'#e7ccf5':'#e5f8ee');cloud.rotation.y=angle;
      }
    }
  }
}
function makeCone() {
  const g=new T.Group();
  box(g,0,.22,0,1.82,.33,.31,'#ff9736',.06);
  for(const side of [-.66,.66]){
    box(g,side,.17,0,.35,.28,.65,'#30424d',.05);
    const cone=mesh(g,coneGeometry,'#ff923f',side,.64,0);cone.castShadow=true;
    rod(g,side,.61,0,.172,.12,.172,'#fff6c7',upright);
  }
  for(const x of [-.34,.0,.34]){
    const stripe=box(g,x,.23,.169,.145,.32,.035,'#fff1c5');
    stripe.rotation.z=-.49;
  }
  return g;
}

export class TrafficScene {
  constructor(canvas,onSelect) {
    this.canvas=canvas;
    this.onSelect=onSelect;
    this.reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.75));
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.07;
    this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,180);
    this.angle=.45; this.goalAngle=.45;
    this.root=new T.Group();this.scene.add(this.root);
    lighting(this.scene);
    this.objects=new Map();this.targets=[];
    this.fit=()=>this.placeCamera();
    new ResizeObserver(this.fit).observe(canvas);
    let touch;
    canvas.addEventListener('pointerdown', e => {
      if(e.button===0) touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    canvas.addEventListener('pointercancel',()=>{touch=null;});
    canvas.addEventListener('pointerup',e=>{
      if(!touch || touch.id!==e.pointerId || Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>16) return;
      this.selectAt(e.clientX,e.clientY);
      touch=null;
    });
    this.last=0; this.dirty=true;
    this.tick=this.tick.bind(this);
    requestAnimationFrame(this.tick);
  }
  setLevel(level) {
    for(const o of this.objects.values()) o.exit?.done?.();
    for(const o of this.objects.values()) o.ring?.material.dispose();
    this.root.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
    this.root.clear();
    this.level=level;this.objects.clear();this.targets=[];
    this.scene.background=new T.Color(worlds[level.world].sky);
    const terrain=new T.Group();
    scenery(terrain,level);batchScenery(terrain);this.root.add(terrain);
    for(const car of level.cars) {
      const o=makeCar(car,level.size), [dx,dz]=directions[car.dir], shift=(car.length-1)/2;
      o.x=this.coord(car.x-dx*shift);
      o.z=this.coord(car.z-dz*shift);
      o.g.position.set(o.x,0,o.z);
      o.g.rotation.y=orientation[car.dir];
      this.root.add(o.g);
      this.objects.set(car.id,o); this.targets.push(o.hit);
    }
    for(const cone of level.cones){
      const g=makeCone();
      g.position.set(this.coord(cone.x),0,this.coord(cone.z));
      this.objects.set(cone.id,{g,x:g.position.x,z:g.position.z});
      this.root.add(g);
    }
    this.placeCamera();
  }
  coord(v) { return (v+.5-this.level.size/2)*U; }
  placeCamera() {
    if(!this.level) return;
    const {clientWidth:w,clientHeight:h}=this.canvas;
    if(!w||!h) return;
    const aspect=w/h, r=this.level.size*U/2+(this.level.guided && aspect<1 ? 1.65 : 3.1);
    const fit=Math.abs(Math.cos(this.angle))+Math.abs(Math.sin(this.angle));
    const span=Math.max(r*fit*1.03, r*fit/(aspect*.96));
    this.camera.left=-span*aspect;this.camera.right=span*aspect;
    this.camera.top=span;this.camera.bottom=-span;
    this.camera.position.set(Math.sin(this.angle)*26,39,Math.cos(this.angle)*26);
    this.camera.lookAt(0,.27,0);
    this.camera.updateProjectionMatrix();
    if(w!==this.width || h!==this.height){this.width=w;this.height=h;this.renderer.setSize(w,h,false);}
    this.dirty=true;
  }
  selectAt(x,y) {
    const box=this.canvas.getBoundingClientRect();
    cursor.set((x-box.left)/box.width*2-1,-((y-box.top)/box.height)*2+1);
    ray.setFromCamera(cursor,this.camera);
    const [hit]=ray.intersectObjects(this.targets,false);
    if(hit){this.onSelect(hit.object.userData.carId);return;}
    if(this.level.guided){
      let nearest, radius=25;
      const center=new T.Vector3();
      for(const target of this.targets){
        target.getWorldPosition(center).project(this.camera);
        const distance=Math.hypot((center.x-cursor.x)*box.width/2,(center.y-cursor.y)*box.height/2);
        if(distance<radius){nearest=target;radius=distance;}
      }
      if(nearest)this.onSelect(nearest.userData.carId);
    }
  }
  rotate(){
    this.goalAngle+=Math.PI/2;
    if(this.reducedMotion.matches){this.angle=this.goalAngle;this.placeCamera();}
  }
  mark(id,color,until=1200) {
    const o=this.objects.get(id);
    if(!o || o.exit) return;
    if(o.ring){
      o.ring.material.color.set(color);
      o.ring.visible=true;
      o.route.visible=color==='#c9ff6e';
    }
    o.mark={end:performance.now()+until,shake:color==='#ff6870' || !o.ring};
    this.dirty=true;
  }
  depart(car) {
    const o=this.objects.get(car.id);
    if(!o) return;
    this.targets=this.targets.filter(target=>target!==o.hit);
    const [dx,dz]=directions[car.dir], distance=(this.level.size-car.length/2+2.6)*U-(o.x*dx+o.z*dz)-(this.level.size*U/2);
    o.mark=null;o.ring.visible=false;o.route.visible=false;
    return new Promise(done=>{o.exit={dx,dz,distance,start:performance.now(),done};});
  }
  clearCones(cones) {
    for(const cone of cones){
      const o=this.objects.get(cone.id);
      if(o){o.exit={dx:0,dz:0,distance:0,start:performance.now()};}
    }
  }
  tick(now) {
    requestAnimationFrame(this.tick);
    if(!this.level) return;
    const dt=Math.min(.05,Math.max(0,(now-this.last)/1000));
    this.last=now;
    if(Math.abs(this.goalAngle-this.angle)>.002){
      this.angle+=(this.goalAngle-this.angle)*(1-Math.exp(-dt*12));
      this.placeCamera();
    }
    for(const [id,o] of this.objects){
      if(o.exit){
        this.dirty=true;
        const exit=o.exit;
        const t=this.reducedMotion.matches?1:Math.max(0,Math.min(1,(now-exit.start)/650));
        const length=exit.distance*easing(t);
        o.g.position.set(o.x+exit.dx*length,0,o.z+exit.dz*length);
        o.g.scale.setScalar(1-.8*Math.max(0,(t-.73)/.27));
        if(t===1){
          o.g.removeFromParent();o.g.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
          o.ring?.material.dispose();this.objects.delete(id);exit.done?.();
        }
      }else if(o.mark){
        const left=o.mark.end-now;
        if(Number.isFinite(left) || (!this.reducedMotion.matches && now-(o.pulseFrame||0)>=40)){
          this.dirty=true;o.pulseFrame=now;
        }
        if(o.ring){
          o.ring.visible=left>0;
          o.ring.material.opacity=this.reducedMotion.matches ? .85 : .68+.23*Math.cos(now*.005);
          if(left<=0) o.route.visible=false;
        }
        o.g.position.y=left>0 && o.mark.shake && !this.reducedMotion.matches ? Math.abs(Math.sin(left*.035))*.13 : 0;
        if(left<=0) o.mark=null;
      }
    }
    if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}
  }
}
