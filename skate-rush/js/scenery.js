import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';

import { ROAD_HALF_WIDTH, SIDEWALK_WIDTH, roadCenterX, roadTangentX, groundHeightAt,
  hasGuardrailAt, getShortcutOffsetAt } from './rules.js?v=dbfe8211';

const TAU = Math.PI * 2;

// A closed ridgeline follows the camera. Nearer slopes and buildings move in parallax.
export function addHorizon(sky, track, random, radiusScale = 1) {
  const { biome: id } = track;
  const snowy = id === 'alpine' || id === 'aurora' || id === 'sakura';
  const base = new T.Color(track.mountainColor);
  const haze = new T.Color(track.fogColor);
  for (let layer = 0; layer < 2; layer++) {
    const positions = [], colors = [], indices = [];
    const radius = (1100 - layer * 185) * radiusScale;
    const count = 192;
    const noise = Array.from({ length: count }, () => random());
    for (let i = 0; i <= count; i++) {
      const a = i / count * TAU;
      const ridge = 0.43 + 0.19 * Math.cos(9*a + layer) + 0.12 * Math.sin(17*a) + noise[i % count] * 0.26;
      const height = radius * ((snowy ? .28 : .18) * ridge - layer * .07);
      const rock = base.clone().lerp(haze, layer ? .34 : .65);
      for (const [r, y, color] of [
        [radius - 40, -520, haze], [radius - 15, height * .63, rock],
        [radius, height, snowy && height > 64 ? new T.Color(track.mountainSnow) : rock],
      ]) {
        positions.push(Math.sin(a)*r, y, -Math.cos(a)*r);
        colors.push(color.r, color.g, color.b);
      }
      if (i) {
        const k = i*3;
        for (const j of [k-3,k-2]) indices.push(j,j+1,j+3, j+1,j+4,j+3);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const ridge = new T.Mesh(geo, new T.MeshBasicMaterial({
      vertexColors:true, fog:false, side:T.DoubleSide, depthWrite:true, toneMapped:false,
    }));
    ridge.renderOrder = -80 + layer;
    sky.add(ridge);
  }
}

function makeDrift(root, petals, rand) {
  const count = petals ? 200 : 340;
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute('position', positions);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = petals ? '#ffb1d1' : '#f1fdff';
  ctx.beginPath();
  ctx.ellipse(16, 16, 12, petals ? 6 : 12, -.64, 0, TAU);
  ctx.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.PointsMaterial({
    map, size: petals ? .21 : .112, transparent:true, depthWrite:false, opacity:.84,
  });
  const drift = new T.Points(geometry,material);
  drift.frustumCulled = false;
  root.add(drift);
  const seeds = Array.from({length:count}, () => [rand()*64,rand()*19,rand()*64]);
  const wrap = (v, span) => v - Math.floor(v / span) * span;
  let time = 0;
  return (pos,dt,visible) => {
    drift.visible = visible;
    if (!visible) return;
    time += dt;
    for (let i=0;i<count;i++) {
      const [x,y,z] = seeds[i];
      positions.setXYZ(i,
        pos.x + wrap(x + time*1.6 + Math.sin(y+time) - pos.x,64)-32,
        pos.y + wrap(y - time*(petals ? 1.5 : 2.4) - pos.y,19) - 3,
        pos.z + wrap(z - pos.z,64)-32);
    }
    positions.needsUpdate = true;
  };
}

// Collect static detail by road section, shape and shading. One draw call per batch.
export function buildScenery(root, layout, rand, course = null) {
  const { track } = layout;
  const { biome: id, index, length, bridges = [] } = track;
  const edge = course?.edge ?? (ROAD_HALF_WIDTH + SIDEWALK_WIDTH);
  const onBridge = s => bridges.some(start => s >= start && s <= start + 176);
  const yaw = s => course ? -course.spline.sample(s).yaw : -Math.atan(roadTangentX(s, index));
  const guard = track.isNight ? '#345976' : '#f8ead4';
  const shapes = {
    block: new T.BoxGeometry(),
    column: new T.CylinderGeometry(1,1,1,12),
    taper: new T.CylinderGeometry(.68,1,1,12),
    crown: new T.DodecahedronGeometry(1,0),
    cone: new T.ConeGeometry(1,1,8),
    roof: new T.CylinderGeometry(.45,1,1,4).rotateY(Math.PI/4),
  };
  const matte = new T.MeshStandardMaterial({ roughness:.79, flatShading:true });
  const light = new T.MeshBasicMaterial({toneMapped:false});
  const batches = new Map(), rotors = [];
  const matrix = new T.Matrix4(), frame = new T.Matrix4(), local = new T.Object3D();
  let section;
  function place(s, sideOffset = 0, height = 0, acrossRoad = false) {
    let pos;
    if (course) {
      const row = course.spline.sample(s);
      pos = row.pos.clone().addScaledVector(row.right, sideOffset).addScaledVector(row.up, height);
      frame.copy(course.spline.frameMatrix(s));
    } else {
      const x = roadCenterX(s, index) + sideOffset;
      pos = new T.Vector3(x, groundHeightAt(x, s, index) + height, -s);
      frame.makeRotationY(acrossRoad ? 0 : yaw(s));
    }
    frame.setPosition(pos);
    section = Math.floor(s/300);
    return pos;
  }
  function part(shape,color,x,y,z,w,h,d,tilt=0,lit=false) {
    local.position.set(x,y,z);
    local.scale.set(w,h,d);
    local.rotation.set(0,0,tilt);
    local.updateMatrix();
    matrix.multiplyMatrices(frame,local.matrix);
    const key = [section,shape,lit].join('/');
    if (!batches.has(key)) batches.set(key,{shape,lit,parts:[],section});
    batches.get(key).parts.push({matrix:matrix.clone(),color:new T.Color(color)});
  }
  // Leave the dirt shortcuts and launch ramps clear for off-road riders.
  function clearOffset(s, side, offset) {
    if (course) return side * Math.max(offset, course.clearance(s, side) + 6);
    const trail = getShortcutOffsetAt(s, index);
    if (trail !== null && Math.sign(trail) === side) offset = Math.max(offset, Math.abs(trail) + 7);
    for (const ramp of layout.ramps) {
      if (ramp.isOffroad && Math.abs(ramp.s - s) < 14 && Math.sign(ramp.offset) === side)
        offset = Math.max(offset, Math.abs(ramp.offset) + 7);
    }
    return side * offset;
  }
  function blossom(scale) {
    part('column','#63404a',0,2*scale,0,.47*scale,7*scale,.47*scale);
    for(const dir of [-1,1]) {
      part('column','#67404a',dir*scale,4*scale,0,.26*scale,3.8*scale,.26*scale,-dir*.68);
    }
    for(let i=0;i<7;i++) {
      const a=i*TAU/6;
      const r=i===6?0:2.55*scale;
      const y=i===6?8:5.7+rand()*1.7;
      const size=(2.1+rand()*.65)*scale;
      part('crown',['#fa82ad','#ffb3cb','#ffe1e3'][i%3],Math.cos(a)*r,y*scale,Math.sin(a)*r,size,size*.78,size,rand());
    }
  }
  function pagoda() {
    part('block','#535362',0,-2,0,12,10,12);
    for(let n=0;n<4;n++){
      const y=n*5.2+3, w=11-n*1.35;
      part('block','#f9d699',0,y+1.9,0,w,4,w);
      for(const sign of [-1,1]){
        part('block','#ae2631',sign*w*.43,y+1.8,0,.6,4,w+.5);
        part('block','#ae2631',0,y+1.8,sign*w*.43,w+.5,4,.6);
      }
      part('roof','#18344c',0,y+4.4,0,w+3,2.4,w+3);
      part('roof','#e8a74b',0,y+3.2,0,w+3,.22,w+3);
    }
    part('cone','#ffc260',0,26,0,1.15,7,1.15);
  }
  function gate() {
    for(const side of [-1,1]){
      part('column','#d63425',side*edge,5.6,0,.68,12.8,.68);
      part('column','#263a47',side*edge,1,0,.82,2.4,.82);
      for(const x of [6,12]){
        part('column','#573238',side*x,9.3,0,.055,2,.055);
        part('crown','#ff623d',side*x,8.5,0,.67,1,.67,0,true);
        part('column','#ffd477',side*x,7.63,0,.33,.2,.33,0,true);
      }
    }
    part('block','#dd3925',0,10.3,0,2*edge+3,.72,.8);
    part('block','#f04422',0,12.6,0,2*edge+6,1.1,1.4);
    part('block','#203443',0,13.4,0,2*edge+8,.64,2.1);
    part('block','#ffad35',0,11.4,0,2.2,2.4,.85);
  }
  function fir(scale) {
    part('column','#3a4960',0,0,0,.43,6,.43);
    for(let n=0;n<3;n++){
      const r=(3.3-.64*n)*scale,y=(3+n*2.35)*scale;
      part('cone','#205464',0,y,0,r,4.6*scale,r);
      for (let j=0;j<5;j++) {
        const a = j * TAU / 5 + n;
        part('crown','#cce8f8',Math.cos(a)*r*.58,y-1.42*scale,Math.sin(a)*r*.58,r*.42,scale*.6,r*.42);
      }
      part('cone','#e7fbff',0,y+scale*.51,0,r*.90,4.25*scale,r*.90);
    }
  }
  function lighthouse() {
    part('taper','#435963',0,-4,0,6,14,6);
    for(let i=0;i<5;i++){
      const r=3.1-i*.20;
      part('column',i%2?'#ee4330':'#fff4d5',0,4.6+i*3.2,0,r,3.25,r);
    }
    part('column','#20465b',0,19.5,0,3.3,.85,3.3);
    part('column','#fff2a1',0,21,0,1.85,2.5,1.85,0,true);
    for(let i=0;i<8;i++)part('column','#27384e',Math.sin(i*TAU/8)*1.95,21,Math.cos(i*TAU/8)*1.95,.11,2.7,.11);
    part('cone','#d53725',0,23.2,0,2.7,2.3,2.7);
    part('column','#203846',0,24.6,0,.09,2,.09);
  }
  function turbine(s,x) {
    const origin=place(s,x,-3);
    part('taper','#eefbff',0,14,0,1.15,35,1.15);
    const hub=new T.Group();
    hub.position.copy(origin);hub.position.y+=31;
    hub.rotation.y=yaw(s);
    const fan=new T.Group();hub.add(fan);
    for(let j=0;j<3;j++){
      const blade=new T.Mesh(shapes.taper,new T.MeshStandardMaterial({color:'#fff7db'}));
      blade.scale.set(.7,15,.39);
      const a=j*TAU/3;
      blade.rotation.z=a;
      blade.position.set(-Math.sin(a)*7.5,Math.cos(a)*7.5,1);
      fan.add(blade);
    }
    part('crown','#ff542a',0,31,1,1.3,1.3,1.3);
    root.add(hub);rotors.push({fan,s});
  }
  function wheel(s,x) {
    const pos=place(s,x);
    for(const sign of [-1,1])part('block','#325669',sign*4,11,0,1.2,33,1.4,sign*.28);
    const frameGroup=new T.Group();frameGroup.position.copy(pos);frameGroup.position.y+=25;
    frameGroup.rotation.y=yaw(s)+.48;
    const fan=new T.Group();frameGroup.add(fan);
    const rim=new T.Mesh(new T.TorusGeometry(21,.46,6,56),new T.MeshStandardMaterial({color:'#fff5cb'}));
    fan.add(rim);
    for(let i=0;i<14;i++){
      const a=i*TAU/14;
      const spoke=new T.Mesh(shapes.block,new T.MeshBasicMaterial({color:'#e4edf5'}));
      spoke.position.set(-Math.sin(a)*10.5,Math.cos(a)*10.5,0);
      spoke.rotation.z=a;spoke.scale.set(.18,21,.18);fan.add(spoke);
      const pod=new T.Mesh(shapes.crown,new T.MeshStandardMaterial({color:['#fb4764','#ffcb2b','#299cea'][i%3]}));
      pod.scale.set(2.15,2.15,2.4);pod.position.set(-Math.sin(a)*21,Math.cos(a)*21,0);fan.add(pod);
    }
    root.add(frameGroup);rotors.push({fan,s,slow:true});
  }
  for (const start of bridges) {
    for(let s=start;s<=start+176;s+=44) {
      place(s,0,0,true);
      for(const sign of [-1,1]) {
        part('block','#196173',sign*edge,7.2,0,1.1,16.8,1.5);
        part('block',track.accentHex,sign*edge,15.8,0,1.2,.6,1.6,0,true);
      }
      part('block','#196173',0,13.8,0,edge*2,1.3,1.3);
      part('block','#ffcf81',0,13.8,.7,edge*1.9,.18,.1,0,true);
    }
    for (const side of [-1,1]) {
      for (let s=start;s+44<=start+176;s+=44) {
        let last;
        for (let k=0;k<=8;k++) {
          const at=s+k*5.5;
          const h=14.7 - 8.6*Math.sin(k*Math.PI/8);
          const point=place(at,side*edge,h,true);
          if (last) {
            const delta=point.clone().sub(last);
            const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());
            frame.makeRotationFromQuaternion(q).setPosition(last.clone().lerp(point,.5));
            part('column',(id==='cape'?'#117c8a':track.accentHex),0,0,0,.17,delta.length()+.1,.17);
          }
          if (k>0 && k<8) {
            place(at,side*edge,h/2,true);
            part('column',guard,0,0,0,.065,h,.065);
          }
          last=point;
        }
      }
    }
  }
  if(id==='bay' || id==='beach'){
    wheel(id==='bay' ? 100 : 174, 60);
    wheel(length-220, -62);
  }
  if(id==='aurora'){
    for(const start of [570,1970]){
      for(let s=start;s<=start+144;s+=9){
        place(s,0,0,true);
        const color = (s-start)%18 ? '#64f4e3' : '#a2aeff';
        for(const side of [-1,1]){
          part('block','#5087a4',side*edge,5.5,0,.72,12,.9);
          part('block',color,side*edge,5.5,.5,.3,11,.16,0,true);
          part('block','#92cddd',side*(edge-2),13,0,.72,6,.9,side*.8);
        }
        part('block',color,0,15,0,edge*2-7.5,.48,.8,0,true);
      }
    }
  }
  if(id==='sakura'){
    for(let s=46;s<length;s+=285){
      if(!onBridge(s)){place(s,0,0,true);gate();}
      place(s+60, (s%2===0?-1:1)*43, -3);pagoda();
    }
  }
  if(id==='cape'){
    for(let s=96;s<length;s+=435){place(s,46,-4);lighthouse();}
    for(let s=104;s<length;s+=175)turbine(s,-52-rand()*12);
  }
  for(let s=12;s<length;s+=14){
    if(onBridge(s))continue;
    for(const side of [-1,1]){
      const x=edge;
      place(s,clearOffset(s,side,x+4+rand()*3),-.65);
      if(id==='sakura')blossom(.75+rand()*.58);
      if(id==='aurora'){
        fir(.85+rand()*.84);
        place(s+5,clearOffset(s+5,side,x+18+rand()*9),-2);
        fir(1+rand());
      }
      if(id==='cape' && side<0){
        for(let i=0;i<3;i++)part('crown',['#806859','#b78162','#c9966c'][i],i*2-4,-1,i*3,4,3+rand()*7,4,rand());
      }
      if(id==='sunset' && s%70===12){
        place(s,side*(x+48),-4);
        for(let i=0;i<5;i++){
          const r=14-i*1.65;
          part('taper',['#ad4528','#df7939','#9f4325','#df763a','#ffab60'][i],0,i*6,0,r,6.6,r*.81);
        }
      }
      if(id==='neon' && s%42===12){
        place(s,side*(x+.72),0,true);
        part('block','#25345a',0,4,0,.7,9,.7);
        part('block',side<0?'#62ffff':'#fd65ab',0,4.8,.38,.34,6.9,.12,0,true);
      }
      if(id==='alpine' && s%42===12){
        place(s,clearOffset(s,side,x+7),-1);fir(.65+rand()*.7);
      }
    }
  }
  // Reflectors mark the guardrail gaps.
  for(let s=4;s<length;s+=8){
    for(const side of [-1,1]){
      if (course ? course.clearance(s, side) > edge : !hasGuardrailAt(s, side, index)) continue;
      place(s,side*edge,0,true);
      part('block',guard,0,.54,0,.22,1.28,.27);
      part('block',side<0?track.accentHex:'#ffde88',0,1.08,.16,.29,.26,.08,0,true);
    }
  }
  const drift = ['sakura','aurora','alpine'].includes(id) ? makeDrift(root,id==='sakura',rand) : null;
  const chunks=[];
  for(const {shape,lit,parts,section} of batches.values()){
    const mesh=new T.InstancedMesh(shapes[shape],lit?light:matte,parts.length);
    for(const [i,p] of parts.entries()){mesh.setMatrixAt(i,p.matrix);mesh.setColorAt(i,p.color);}
    mesh.castShadow=!lit && shape!=='crown';mesh.receiveShadow=!lit;root.add(mesh);chunks.push({mesh,section});
  }
  return (s,dt,camera,lowMotion=false)=>{
    if (drift) drift(camera,dt,!lowMotion);
    for(const {mesh,section} of chunks)mesh.visible=section*300<s+510 && (section+1)*300>s-85;
    for(const {fan,s:at,slow} of rotors){
      fan.parent.visible=at>s-75 && at<s+500;
      if(fan.parent.visible)fan.rotation.z+=dt*(slow ? .105 : .92);
    }
  };
}
