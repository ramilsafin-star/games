import * as T from '../vendor/three/three.module.min.js?v=072a6ec7';
import { keep } from './render-resources.js?v=owned261214a';

const TAU=Math.PI*2;
const palette={
  trunk:new T.Color('#75543b'), band:new T.Color('#a88a62'), shade:new T.Color('#35453a'),
  light:new T.Color('#a1b65b'), tip:new T.Color('#58833f'), rib:new T.Color('#d2b977'),
};
const geometryCache=new Map();
const trunkFinish=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.95,envMapIntensity:.22}));
const frondFinish=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.82,envMapIntensity:.23,side:T.DoubleSide}));
function palmGeometry(bent) {
  if(geometryCache.has(bent))return geometryCache.get(bent);
  const wood=[],woodTint=[],leaf=[],leafTint=[];
  const tmp=new T.Color();
  function shade(a,b,weight){return tmp.copy(palette[a]).lerp(palette[b],weight).toArray();}
  function tri(positions,colors,a,b,c,ca,cb=ca,cc=ca) {
    positions.push(...a,...b,...c);colors.push(...ca,...cb,...cc);
  }
  const tilt=bent?.095:.028;
  const trunkAt=t=>[tilt*t*t,.95*t,bent?-.033*t*t:0];
  const ribs=18, sides=8;
  const rings=Array.from({length:ribs*2+1},(_,i)=>{
    const t=i/(ribs*2),o=trunkAt(t);
    const radius=(.031*(1-t)+.014*t)*(i%2===0?1.13:.94);
    return Array.from({length:sides},(_,j)=>{
      const a=j/sides*TAU+Math.sin(t*7)*.10;
      return [o[0]+Math.cos(a)*radius,o[1]+Math.sin(a)*.008*t,o[2]+Math.sin(a)*radius];
    });
  });
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
    const k=(j+1)%sides,a=rings[i][j],b=rings[i+1][j],c=rings[i][k],d=rings[i+1][k];
    const c0=shade('trunk','band',i%2===0?.45:.06),c1=shade('trunk','band',i%2===0?.06:.45);
    tri(wood,woodTint,a,b,c,c0,c1,c0);tri(wood,woodTint,c,b,d,c0,c1,c1);
  }
  const crown=trunkAt(1);
  // Individual tapering leaflets grow in pairs along a curved frond, with a folded midrib.
  for(let f=0;f<10;f++){
    const a=TAU*f/10 + (f%2)*.14;
    const rx=Math.cos(a),rz=Math.sin(a),sx=-rz,sz=rx;
    const length=.27+(f%4)*.027, lift=f%3===0?.169:.122+(f%3)*.008;
    const at=(t,lateral=0,raise=0,reach=0)=>{
      return [crown[0]+rx*(length*t+reach)+sx*lateral,
        crown[1]+Math.sin(Math.PI*t)*lift-t*(f%3===0?.035:.125)+raise,
        crown[2]+rz*(length*t+reach)+sz*lateral];
    };
    for(let i=0;i<12;i++){
      const t=i/12,u=(i+1)/12;
      const c=shade('rib','tip',t*.81);
      tri(leaf,leafTint,at(t,-.002),at(t,.002),at(u,.001),c);
      tri(leaf,leafTint,at(t,-.002),at(u,.001),at(u,-.001),c);
    }
    for(let j=0;j<10;j++){
      const t=.16+j*.077, span=Math.sin(Math.PI*t)**.77;
      for(const s of [-1,1]){
        const mid=at(t+.021,s*.042*span,-.017,.010);
        const point=at(t+.073,s*.089*span,-.047-.022*t,.021);
        const inner1=at(t-.019,s*.002),inner2=at(t+.035,s*.004);
        const c0=shade('shade','tip',.71),c1=shade('tip','light',.52),c2=shade('tip','light',.20);
        tri(leaf,leafTint,inner1,mid,point,c0,c1,c2);
        tri(leaf,leafTint,inner1,point,inner2,c0,c2,c0);
      }
    }
  }
  const make=(pos,colors)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  };
  const out=[keep(make(wood,woodTint)),keep(make(leaf,leafTint))];geometryCache.set(bent,out);return out;
}
export function batchCoastalPalms(root) {
  const sectors=new Map(), dummy=new T.Object3D();
  let total=0;
  return {
    add(tree,s,bent){
      const h=tree.userData.size.y*tree.scale.y;
      dummy.position.copy(tree.position);dummy.rotation.copy(tree.rotation);
      dummy.scale.set(h*(bent?.83:.79),h,h*(bent?.83:.79));dummy.updateMatrix();
      const bucket=Math.floor(s/175)+':'+Number(bent);
      if(!sectors.has(bucket))sectors.set(bucket,{bent,matrices:[]});
      sectors.get(bucket).matrices.push(dummy.matrix.clone());
      total++;
    },
    finish(){
      const group=new T.Group();group.name='Coastal palms with individual fronds';group.userData.trees=total;
      for(const {bent,matrices} of sectors.values()){
        const geo=palmGeometry(bent);
        for(let i=0;i<2;i++){
          const mesh=new T.InstancedMesh(geo[i],i===0?trunkFinish:frondFinish,matrices.length);
          mesh.name=i===0?'Layered palm trunks':'Feathered palm fronds';
          matrices.forEach((m,j)=>mesh.setMatrixAt(j,m));mesh.computeBoundingSphere();
          // Coarse frond leaves receive light but don't require a dense shadow replay.
          mesh.castShadow=i===0;mesh.receiveShadow=true;group.add(mesh);
        }
      }
      root.add(group);
    },
  };
}
