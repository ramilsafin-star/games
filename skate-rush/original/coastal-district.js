import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import { keep } from './render-resources.js?v=owned261214a';

const BOX = keep(new T.BoxGeometry(1, 1, 1));
const ROOF = keep(new T.BufferGeometry());
// A grounded gable with an actual ridge, not a flat facade card.
ROOF.setAttribute('position', new T.Float32BufferAttribute([
  -.5,0,.5, .5,0,.5, 0,1,.5,   .5,0,-.5, -.5,0,-.5, 0,1,-.5,
  -.5,0,-.5, -.5,0,.5, 0,1,.5,  -.5,0,-.5, 0,1,.5, 0,1,-.5,
  .5,0,.5, .5,0,-.5, 0,1,-.5,  .5,0,.5, 0,1,-.5, 0,1,.5,
],3));
ROOF.computeVertexNormals();
const SHRUB=keep(new T.IcosahedronGeometry(1,1));
let finishes;
function materials() {
  if(finishes)return finishes;
  const canvas=document.createElement('canvas');
  canvas.width=64; canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#f8f6f1';c.fillRect(0,0,64,128);
  for(let y=0;y<128;y+=8){
    const g=c.createLinearGradient(0,y,0,y+8);
    g.addColorStop(0,'#c7c5c1');g.addColorStop(.24,'#eeeeeb');g.addColorStop(.49,'#ffffff');g.addColorStop(1,'#e7e5df');
    c.fillStyle=g;c.fillRect(0,y,64,8);
  }
  const siding=new T.CanvasTexture(canvas);siding.colorSpace=T.SRGBColorSpace;siding.anisotropy=4;
  return finishes={
    walls:keep(new T.MeshStandardMaterial({map:siding,roughness:.89,envMapIntensity:.22})),
    trim:keep(new T.MeshStandardMaterial({roughness:.73,envMapIntensity:.26})),
    glass:keep(new T.MeshStandardMaterial({roughness:.23,metalness:.27,envMapIntensity:.66})),
    roof:keep(new T.MeshStandardMaterial({roughness:.84,envMapIntensity:.22,side:T.DoubleSide})),
    leaves:keep(new T.MeshStandardMaterial({roughness:.95,envMapIntensity:.2})),
  };
}

export function coastalDistrict(root) {
  const mats=materials(), zones=new Map(), dummy=new T.Object3D(), color=new T.Color();
  const temp=new T.Vector3(), q=new T.Quaternion(), yAxis=new T.Vector3(0,1,0);
  const pales=['#afcec1','#f6cbaa','#98bed0','#e8bdba','#f2d89a','#bdd4b2','#ccbfdf'];
  const roofs=['#ba6850','#536275','#b48161','#7f6a64'];
  let count=0;
  function house(position, yaw, size, distance, style, side) {
    // All parts fit the old lot and stop before its previous street-facing edge.
    const sector=Math.floor(distance/150);if(!zones.has(sector))zones.set(sector,new Map());
    const batch=zones.get(sector);
    const w=size.x*.94,d=size.z*.93,h=size.y;
    const floors=h>17?4:h>11?3:2;
    const story=h*.85/floors, base=h*.07, front=d*.50, face=front*.91;
    const palette=(style*3+(side>0?2:0)+Math.floor(distance/26))%pales.length;
    const cladding=pales[palette], edge=palette%3===0?'#fff3d4':'#f9eee2', shadow='#777e7a';
    const brick=roofs[(style+palette)%roofs.length], pane=palette%2?'#385570':'#46718a';
    const sign=side<0?-1:1;
    q.setFromAxisAngle(yAxis,yaw);
    function add(category,x,y,z,sx,sy,sz,tint) {
      if(!batch.has(category))batch.set(category,[]);
      temp.set(x,y,z).applyQuaternion(q).add(position);
      dummy.position.copy(temp);dummy.quaternion.copy(q);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
      batch.get(category).push([dummy.matrix.clone(),new T.Color(tint)]);
    }
    const box=(...args)=>add('trim',...args);
    add('walls',0,h*.475,-front*.058,w,h*.95,d*.94,cladding);
    box(0,base*.42,0,w*1.02,base*.84,d*.97,shadow);
    // Mouldings and cornice give the colored houses readable depth at racing speed.
    for(const side of [-1,1])box(side*w*.463,h*.52,face+.08,w*.064,h*.91,.20,edge);
    for(let i=1;i<=floors;i++){
      const y=base+i*story;
      box(0,y,face+.10,w*1.02,h*.019,.38,edge);
    }
    const roofy=h*.94;
    if(style%3!==0)add('roof',0,roofy,0,w*1.034,h*.166,d*1.017,brick);
    else box(0,roofy+h*.026,0,w*1.037,h*.071,d*1.04,brick);
    box(0,roofy,0,w*1.047,h*.023,d*1.047,edge);
    box(w*.27,roofy+h*.102,-d*.21,w*.068,h*.159,d*.107,brick);
    box(w*.27,roofy+h*.189,-d*.21,w*.081,h*.028,d*.127,edge);
    const doorX=sign*w*.247;
    box(doorX,base+story*.40,face+.15,w*.187,story*.80,.30,edge);
    box(doorX,base+story*.38,face+.32,w*.139,story*.714,.08,brick);
    add('glass',doorX,base+story*.49,face+.377,w*.102,story*.285,.032,pane);
    for(let i=0;i<3;i++)box(doorX,.10+i*.18,face+.54-i*.13,w*.233,.19,.72-i*.16,edge);
    const bayX=-sign*w*.204, ww=w*.267;
    for(let i=0;i<floors;i++){
      const y=base+story*(i+.58), wy=story*.69;
      box(bayX,y,face+.26,ww+.38,wy+.28,.62,edge);
      add('glass',bayX,y,face+.602,ww,wy,.054,pane);
      for(const s of [-1,1])box(bayX+s*ww*.205,y,face+.643,ww*.058,wy,.06,edge);
      box(bayX,y+wy*.09,face+.644,ww,wy*.086,.062,edge);
      box(bayX,y-wy*.54,face+.52,ww+.52,.16,.85,edge);
      // A downhill camera sees the uphill gables first; trim those faces as well.
      for(const s of [-1,1]){
        const sideX=s*(w*.47+.062);
        for(const zc of [-d*.21,d*.18]) {
          box(sideX,y,zc,.13,wy,d*.148,edge);
          add('glass',sideX+s*.075,y,zc,.055,wy*.82,d*.113,pane);
          box(sideX+s*.11,y,zc,.052,wy*.86,d*.014,edge);
          box(sideX+s*.11,y+wy*.09,zc,.048,wy*.085,d*.116,edge);
          box(sideX+s*.115,y-wy*.506,zc,.32,.14,d*.165,edge);
        }
      }
      if(i>0){
        box(doorX,y,face+.118,w*.175,wy+.105,.23,edge);
        add('glass',doorX,y,face+.258,w*.133,wy*.91,.056,pane);
        box(doorX,y,face+.308,w*.012,wy,.052,edge);
        box(doorX,y+wy*.045,face+.31,w*.144,.098,.061,edge);
      }
      if(i===1 || (i===floors-1 && style%2===0)){
        const fy=y-wy*.49;
        box(bayX,fy,face+.83,ww*.81,.38,.42,'#9b6150');
        for(let j=0;j<5;j++){
          const lx=bayX+(j-2)*ww*.146;
          add('leaves',lx,fy+.25,face+.88,.20,.225,.21,j%2?'#4b763d':'#789553');
          if(j%2===0)add('leaves',lx,fy+.39,face+.97,.12,.12,.12,style%2?'#e78280':'#e5bf54');
        }
      }
    }
    count++;
  }
  function finish() {
    // Local spatial batches let the frustum drop entire blocks, including their detail.
    const group=new T.Group();group.name='Coastal townhouses';
    group.userData.houses=count;
    for(const [sector,batch] of zones){
      const block=new T.Group();block.name='Hillside block '+sector;
      for(const [category,list] of batch){
        const shape=category==='roof'?ROOF:category==='leaves'?SHRUB:BOX;
        const mesh=new T.InstancedMesh(shape,mats[category],list.length);
        mesh.name='Townhouse '+category;
        mesh.castShadow=category==='walls'||category==='roof';
        mesh.receiveShadow=true;
        list.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.copy(tint));});
        mesh.computeBoundingSphere();block.add(mesh);
      }
      group.add(block);
    }
    root.add(group);
  }
  return {house,finish};
}
