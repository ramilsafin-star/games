import * as T from "../vendor/three/three.module.min.js?v=06963f92";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=06963f92";

const PI = Math.PI, TAU = PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);
const matte = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, ...opts });
const shine = (color, opts = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.33, clearcoat: 0.55, ...opts });
const lit = (color, k = 1) => matte(color, { emissive: color, emissiveIntensity: k });
const ball = new T.SphereGeometry(1, 16, 12);
const flowerGeo = new T.SphereGeometry(1, 8, 6);
const pebble = new T.IcosahedronGeometry(1, 1);
const tuft = new T.IcosahedronGeometry(1, 2);
const bevel = new RoundedBoxGeometry(1, 1, 1, 2, 0.13);
const taper = new T.CylinderGeometry(0.68, 1, 1, 10);
const cone = new T.ConeGeometry(1, 1, 12);
const lathe = new T.LatheGeometry([
  [0,0],[0.92,0],[1,.09],[.86,.16],[.58,.22],[.47,.37],
  [.62,.86],[.78,.92],[.78,1],[0,1],
].map(([x,y])=>new T.Vector2(x,y)), 12);
const mesh = (g, geo, mat, x, y, z, w=1, h=w, d=w) => {
  const m = new T.Mesh(geo, mat);
  m.position.set(x,y,z); m.scale.set(w,h,d); g.add(m); return m;
};
const path = (g, points, width, material, samples=18) =>
  mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(points), samples, width, 6), material, 0,0,0);
const stick = (g,a,b,r,mat) => {
  const mid = a.clone().lerp(b,.5), m = mesh(g,taper,mat,mid.x,mid.y,mid.z,r,a.distanceTo(b),r);
  m.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
  return m;
};
function arch(w,h,steps=24) {
  return Array.from({length:steps+1},(_,i)=>v(Math.cos(i*PI/steps)*w,Math.sin(i*PI/steps)*h,0));
}
function remap(points,x,y,z) { return points.map(p=>v(p.x+x,p.y+y,p.z+z)); }

// Same geometry/material, one draw call: small repeated flowers, panes, trim and petals.
function scatter(g, geom, mat, rows, colors) {
  if (!rows.length) return;
  const out = new T.InstancedMesh(geom, mat, rows.length), d = new T.Object3D();
  rows.forEach(([x,y,z,sx,sy,sz,rx=0,ry=0,rz=0],i)=>{
    d.position.set(x,y,z); d.scale.set(sx,sy,sz); d.rotation.set(rx,ry,rz);
    d.updateMatrix(); out.setMatrixAt(i,d.matrix);
    if (colors) out.setColorAt(i,colors[i % colors.length]);
  });
  out.instanceMatrix.needsUpdate = true;
  if (out.instanceColor) out.instanceColor.needsUpdate = true;
  g.add(out); return out;
}

// Weld each static material across a character part but leave the rig’s pivots independent.
function bake(group) {
  const byMaterial = new Map(), p = new T.Vector3(), n = new T.Vector3();
  for (const o of group.children.slice()) {
    if (!o.isMesh) continue;
    o.updateMatrix();
    const positions = o.geometry.attributes.position, normals = o.geometry.attributes.normal;
    const index = o.geometry.index, count = index?.count ?? positions.count;
    const normalMatrix = new T.Matrix3().getNormalMatrix(o.matrix);
    if (!byMaterial.has(o.material)) byMaterial.set(o.material,{positions:[],normals:[]});
    const arr = byMaterial.get(o.material);
    for(let i=0;i<count;i++){
      const j = index ? index.getX(i) : i;
      p.fromBufferAttribute(positions,j).applyMatrix4(o.matrix);
      n.fromBufferAttribute(normals,j).applyNormalMatrix(normalMatrix);
      arr.positions.push(p.x,p.y,p.z); arr.normals.push(n.x,n.y,n.z);
    }
    o.removeFromParent();
  }
  for(const [mat,data] of byMaterial) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(data.positions,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(data.normals,3));
    mesh(group,geo,mat,0,0,0);
  }
  return group;
}

function flowers(g, centers, R, hanging=false) {
  const petal = [], leaf = [], pollen = [];
  for (const [x,y,z,s] of centers) {
    const sprays = hanging ? 7 : 6;
    for(let j=0;j<sprays;j++){
      const a=R()*TAU,r=(.05+R()*.76)*s;
      const X=x+Math.cos(a)*r*(hanging?.44:1), Z=z+Math.sin(a)*r*(hanging?.40:1);
      const Y=y+s*(hanging?-(.2+j*.24):.29+.79*R());
      const f=s*(.10+R()*.095)*(hanging?(1-j*.07):1);
      // Each florét faces a slightly different angle; gold centers read in the lamp light.
      for(let k=0;k<5;k++) {
        const a2=k*TAU/5+a;
        petal.push([X+Math.cos(a2)*f*.7,Y+Math.sin(a2)*f*.75,Z,f*.61,f*.91,f*.47,.35,a*.14,a2-PI/2]);
      }
      pollen.push([X,Y,Z+f*.42,f*.24,f*.24,f*.25]);
      if (j%2===0) leaf.push([X+f*.55,Y-(hanging?.03:s*.23),Z,f*2.7,f*.85,f*.35,0,a,a-PI/2]);
    }
  }
  const palette = (hanging ? ["#583591","#b871ec","#cc9af8","#8e4ead","#ab6bd8"]
    : ["#a855d0","#bc87eb","#7954be","#d993dd","#9a6aca","#d3adff"]).map(c=>new T.Color(c));
  scatter(g,flowerGeo,matte("#ffffff",{emissive:"#4b195c",emissiveIntensity:.32}),petal,palette);
  scatter(g,flowerGeo,matte("#ffffff"),leaf,["#3b5f3d","#536d31","#7a823b"].map(c=>new T.Color(c)));
  scatter(g,flowerGeo,lit("#ffbf89",.28),pollen);
}

export function buildGarden(stage,R,glow) {
  const s=stage.scene;
  // Purple stone splits the flower beds. A feathered pools-of-light shader supplies contact
  // shadows and lantern reflections even when the device turns off bloom.
  const floor = new T.ShaderMaterial({
    uniforms:{time:{value:0}, poolPulse:{value:new T.Vector2()}}, vertexShader:`varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p; uniform float time; uniform vec2 poolPulse;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float grain(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
      }
      float sq(float x){return x*x;}
      void main(){
        float x=abs(p.x), z=p.z;
        float garden=smoothstep(4.5,5.25,x);
        float pond=smoothstep(6.7,8.,x)*(1.-smoothstep(16.,20.,x))*smoothstep(-43.,-39.,z)*(1.-smoothstep(-15.,-11.,z));
        vec3 road=mix(vec3(.027,.014,.044),vec3(.105,.058,.137),.57+.32*sin(z*.23));
        vec2 st=p.xz*vec2(.83,1.16); st.x+=mod(floor(st.y),2.)*.5;
        float tile=smoothstep(.02,.07,min(min(fract(st.x),1.-fract(st.x)),min(fract(st.y),1.-fract(st.y))));
        road*=(.86+tile*.17+hash(floor(st))*.15)*(.86+.33*grain(p.xz*4.2));
        vec3 grass=mix(vec3(.037,.038,.053),vec3(.085,.102,.049),grain(p.xz*vec2(3.4,5.1)));
        vec3 c=mix(road,grass,garden);
        float rip=sin(z*12.+sin(p.x*2.1+time*.7)*1.5+time*2.1) + .4*sin(z*22.4+p.x*4.1-time);
        c=mix(c,vec3(.045,.054,.151)+(.5+sin(z*1.2)*.5)*.021+max(0.,rip)*vec3(.044,.045,.089),pond);
        float pathLight=exp(-sq((x-5.3)*.52)-sq(sin((z+4.0)*.43)*3.2));
        c+=vec3(.19,.084,.025)*pathLight;
        float reflection=exp(-sq((x-9.9+sin(z*.39)*.55)*.76))*exp(-sq((z+29.)*.083))
          *smoothstep(.15,.83,sin(z*18.0+time*2.+sin(z*3.)*2.1));
        c+=vec3(.37,.16,.058)*pond*reflection;
        // Amber window and lilac flowers ripple with the pond's own normals.
        float weave=sin(z*8.2+p.x*.72+time*1.35)*.28+sin(z*15.3-p.x*1.7-time*1.7)*.15;
        float pane=exp(-sq((x-8.55+weave)*1.24))*exp(-sq((z+31.0)*.112));
        float wisp=exp(-sq((x-12.65+weave*.66)*.71))*exp(-sq((z+23.3)*.10));
        float glimmer=smoothstep(-.35,.8,sin(z*22.2-sin(x*3.1+time*.9)*1.8-time*.93));
        float pulse=mix(poolPulse.x,poolPulse.y,step(0.,p.x));
        c+=pond*glimmer*(vec3(.31,.142,.042)*pane*(.32+.54*pulse)+vec3(.134,.056,.182)*wisp*(.40+.40*pulse));
        c=mix(c,vec3(.061,.039,.127),smoothstep(32.,113.,-z));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const ground=mesh(s,new T.CircleGeometry(174,72),floor,0,0,-38);
  ground.rotation.x=-PI/2;
  stage.pond=floor;
  const stone=matte("#52476a"), root=matte("#4b303a"), landscape=matte("#ffffff"),
    hill=[], crowns=[], stones=[], blades=[], beds=[];
  for(let i=0;i<32;i++){
    const side=i%2?1:-1,z=-55-i*2.68,w=6+R()*11;
    const x=side*(w+8+R()*19);
    hill.push([x,-2.5,z,w,4+R()*9,4+R()*14]);
  }
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,z=-4-i*2.7,x=side*(9.3+R()*27),height=3+R()*8;
    const occupied=(z < -12 && z > -40 && Math.abs(x) < 16);
    if(occupied) continue;
    const girth=.17+height*.034;
    stick(s,v(x,0,z),v(x+side*.4,height*.68,z),girth,root);
    for(let j=0;j<4;j++) crowns.push([x+(R()-.5)*height*.55,height*(.57+j*.13),z+(R()-.5)*2,
      height*(.24+R()*.14),height*(.26+R()*.2),height*.30,0,R()*TAU,(R()-.5)*.8]);
  }
  scatter(s,tuft,landscape,hill,["#34284d","#3c2a61","#51416f","#232c47"].map(c=>new T.Color(c)));
  scatter(s,tuft,landscape,crowns,["#3b4361","#3d355d","#4d4c61","#253e50","#355948"].map(c=>new T.Color(c)));
  const blade=new T.BufferGeometry();
  blade.setAttribute("position",new T.Float32BufferAttribute([0,-1,0,-.42,-.38,-.04,-.56,.17,-.09,0,1,0,.53,.15,-.11,.41,-.34,-.01,0,.06,.22],3));
  blade.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);
  blade.computeVertexNormals();
  const leafMat=matte('#ffffff',{side:T.DoubleSide,roughness:.82});
  const leafColors=['#596d27','#789239','#a6aa51','#6a813d','#405524'].map(c=>new T.Color(c));
  for(const side of [-1,1]){
    for(let i=0;i<57;i++){
      const z=4.5-i*.92, x=side*(4.82+R()*.20);
      stones.push([x,.07,z,.18+R()*.14,.12+R()*.12,.3+R()*.19,0,R()*.6,0]);
    }
    for(let i=0;i<44;i++){
      const z=5-i*1.24,x=side*(5.75+R()*2.2);
      beds.push([x,0,z,.62+R()*.65]);
      if(i<14 || i%3===0) beds.push([x+side*(1.15+R()*2.1),0,z+(R()-.5),.72+R()*.88]);
    }
    // Overhead bough and lavender frame, kept outside the playable lanes.
    const tree = new T.Group(); tree.position.set(side*11,0,-9);
    const branch = remap([v(0,0,0),v(-side*.65,5,0),v(-side*1.0,8,-.4),v(-side*5,10,-.3),v(-side*6.2,11,-.5)],0,0,0);
    path(tree,branch,.30,root);
    const canopy=[], hanging=[];
    for(let j=0;j<18;j++){
      const x=-side*(R()*6),y=8+R()*3.2,z=(R()-.5)*3;
      canopy.push([x,y,z,1.25+R()*1.5,.75+R(),1+R()]);
      if(j%2===0) hanging.push([x,y-.55,z+.6,.75+R()*.8]);
    }
    scatter(tree,tuft,landscape,canopy,["#243944","#344938","#4c5844"].map(c=>new T.Color(c)));
    // Small curled leaves light up along the silhouette instead of a smooth
    // opaque mass. Keep the frame outside the four timing lanes.
    const foliage=[], leaff=(()=>{let u=6432+side;return()=>((u=(Math.imul(1664525,u)+1013904223)>>>0)/4294967296);})();
    for(let j=0;j<canopy.length;j++){
      const [x,y,z,w,h]=canopy[j];
      for(let k=0;k<10;k++){
        const a=leaff()*TAU,r=.38+leaff()*.6,n=.20+leaff()*.34;
        foliage.push([x+Math.cos(a)*r*w,y+.3*h+Math.sin(a)*r*h,z+.40+leaff()*.9,
          n,n,.55*n,(leaff()-.5)*1.34,(leaff()-.5)*1.28,a+PI/2]);
      }
    }
    const edgeLeaves=scatter(tree,blade,leafMat,foliage,leafColors);
    if(edgeLeaves)edgeLeaves.name="Curled pavilion leaves";
    flowers(tree,hanging,R,true); s.add(tree);
  }
  scatter(s,pebble,stone,stones);
  flowers(s,beds,R);
  const lily=[], buds=[], pads=new T.CircleGeometry(1,12,0,TAU-.46);
  for(const side of [-1,1]) for(let i=0;i<36;i++) {
    const x=side*(8.1+R()*4.7), z=-13-R()*26, r=.14+R()*.27;
    lily.push([x,.049,z,r,r,1,-PI/2,0,R()*TAU]);
    if(i%3===0) buds.push([x,.116,z,r*.32,r*.19,r*.27,0,R()*TAU,0]);
  }
  scatter(s,pads,matte("#778a50",{roughness:.36,emissive:"#213829",emissiveIntensity:.3}),lily);
  scatter(s,ball,lit("#ca83d4",.22),buds);
  for(let i=0;i<1540;i++){
    const x=(i%2?1:-1)*(4.9+R()*9.3), z=5-R()*59;
    if(Math.abs(x)>8.1&&z< -14&&z> -40) continue;
    blades.push([x,.12,z,.035+R()*.018,.14+R()*.51,.035,R()*.13,R()*PI,(R()-.5)*.95]);
  }
  scatter(s,cone,landscape,blades,["#54624d","#687549","#3f513c","#595b6b"].map(c=>new T.Color(c)));

  // The fairy mushrooms from the cover mark the path borders, never a note lane.
  const caps=new T.SphereGeometry(1,16,9,0,TAU,0,PI*.5);
  const shades=["#65e1c6","#db90ff","#ffc572"];
  const capRows=shades.map(()=>[]), stemRows=[], sparkRows=[];
  const fairGlow=[];
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const x=side*(6.12+(i%3)*.52),z=3-i*5.5+(side>0?-.9:.42);
    const k=(i+(side>0?1:0))%shades.length;
    for(let j=0;j<2;j++){
      const X=x+side*j*.49,Z=z+j*.32, size=(.36+.10*Math.sin(i*2.2))*(j===0?1:.62);
      const height=size*1.56+.09;
      stemRows.push([X,height*.5,Z,size*.25,height,size*.23,0,0,side*.08]);
      capRows[k].push([X,height,Z,size,size*.69,size*.87,0,0,-side*.045]);
      for(let t=0;t<4;t++){
        const a=t*TAU/4+i*.36,r=size*(.32+.10*(t%2));
        sparkRows.push([X+Math.cos(a)*r,height+size*.63,Z+Math.sin(a)*r,size*.083,size*.039,size*.083]);
      }
      if(j===0) {
        const mist=glow(shades[k],1.9,.19);
        mist.position.set(X,height*.95,Z+.09);
        s.add(mist);
        fairGlow.push(mist);
      }
    }
  }
  scatter(s,taper,matte("#e4d3b5",{emissive:"#835678",emissiveIntensity:.42}),stemRows);
  scatter(s,flowerGeo,lit("#fff7c5",.65),sparkRows);
  const capMats=shades.map((c,k)=>{
    const mat=lit(c,.75);
    const batch=scatter(s,caps,mat,capRows[k]);
    batch.name="Fairy mushroom cap "+k;
    return mat;
  });
  stage.fairyMushrooms={mat:capMats,glow:fairGlow};

  const lanterns=[], mounts=[], cases=[], rails=[], brass=shine("#c58c50",{metalness:.40}),
    night=matte("#33253f"), candle=lit("#ffd180",1.3);
  for(const side of [-1,1]) for(let i=0;i<7;i++){
    const x=side*(5.28+(i>4?.18:0)), z=-4-i*5.45, y=1.07;
    mounts.push([x,.35,z,.12,.7,.12],[x,.08,z,.30,.15,.25]);
    cases.push([x,y,z,.22,.52,.21]);
    rails.push([x,y+.32,z,.32,.18,.31],[x,y-.31,z,.29,.12,.26]);
    for(const a of [-1,1]) for(const b of [-1,1]) mounts.push([x+a*.17,y,z+b*.18,.035,.61,.035]);
    const gl=glow("#ffb45c",2.0,.38); gl.position.set(x,y,z+.13); s.add(gl); lanterns.push(gl);
  }
  scatter(s,lathe,night,mounts); scatter(s,bevel,candle,cases); scatter(s,bevel,brass,rails);
  stage.gardenLights = lanterns;
}

export function buildPavilion(R, glow) {
  const g=new T.Group();
  const trim=shine("#e0af69",{metalness:.35,emissive:"#4d2a14",emissiveIntensity:.24}),
    frame=matte("#89586e"), stone=matte("#48416b"), stair=matte("#7b638b"),
    night=matte("#211837"), velvet=shine("#7835a9",{roughness:.5}), back=matte("#492666",{emissive:"#5c2083",emissiveIntensity:.58}),
    litWindows=[], bulbs=[];
  // Broad steps and a raised proscenium built in the same 3D depth as the rhythm path.
  for(let i=0;i<6;i++) {
    mesh(g,bevel,stair,0,.13+i*.24,11.02-i*.65,15-i*.57,.28,2.3);
    mesh(g,bevel,trim,0,.24+i*.24,12.12-i*.65,14.58-i*.57,.04,.12);
  }
  mesh(g,bevel,stone,0,.75,.9,14.0,1.5,13.2);
  mesh(g,bevel,stair,0,1.53,3.8,13.35,.17,9.0);
  // Walls remain open toward the audience. A wine-colored backdrop and curtain pleats sit behind the arch.
  const shell=new T.CylinderGeometry(7.7,7.85,5.5,32,1,true,PI*.49,PI*1.02);
  mesh(g,shell,new T.MeshStandardMaterial({color:"#533a64",side:T.DoubleSide,roughness:.72}),0,4.0,1.4);
  mesh(g,bevel,back,0,3.88,3.5,7.1,4.7,.35);
  for(const side of [-1,1]){
    const curtainMat=Array.from({length:3},(_,i)=>shine(["#7437a8","#9045be","#591d7e"][i],{roughness:.51}));
    for(let i=0;i<7;i++){
      const start=v(side*(.76+i*.40),5.6,6.40),end=v(side*(2.68+i*.155),1.53,6.47);
      const points=[start,v(side*(1.48+i*.34),4.61,6.58),v(side*(2.90+i*.14),3.12,6.70),end];
      path(g,points,.23,curtainMat[i%3],18);
    }
    path(g,[v(side*2.58,3.18,6.87),v(side*3.21,3.08,6.96),v(side*3.58,3.13,6.76)],.064,trim);
    mesh(g,ball,lit("#ffba62",.8),side*3.14,2.95,6.94,.09,.18,.10);
  }
  for(let i=0;i<11;i++) mesh(g,ball,velvet,-3.18+i*.64,5.62+Math.abs(i-5)*.038,6.60,.55,.37,.22);
  for(const [x,z,height] of [[-6.7,5.63,5.8],[-3.73,8.35,6.0],[3.73,8.35,6.0],[6.7,5.63,5.8],[-7.5,1.25,5.4],[7.5,1.25,5.4]]) {
    mesh(g,lathe,trim,x,1.49,z,.55,height-1.42,.55);
    mesh(g,bevel,frame,x,height,z,.86,.29,.83);
    mesh(g,bevel,trim,x,1.61,z,.85,.27,.87);
  }
  const outline=arch(3.75,2.6);
  path(g,remap(outline,0,4.40,8.43),.24,frame,28);
  path(g,remap(outline,0,4.40,8.58),.095,trim,28);
  path(g,remap(arch(3.45,2.29),0,4.40,8.58),.065,trim,28);
  const win=(x,y,z,w,h,ang=0)=>{
    const a=new T.Group();a.position.set(x,y,z);a.rotation.y=ang;g.add(a);
    const lower=mesh(a,bevel,lit("#ffc473",.65),0,h*.26,0,w,h*.57,.20);
    const upper=mesh(a,new T.CircleGeometry(1,32,0,PI),lit("#ffd08b",.48),0,h*.55,.107,w*.5,h*.45,1);
    // Keep distinct Material objects for game-owned light rewards.
    lower.userData.base=.65; upper.userData.base=.48; litWindows.push(lower,upper);
    for(const side of [-1,1]) mesh(a,bevel,trim,side*w*.5,h*.25,.17,.10,h*.58,.15);
    path(a,remap(arch(w*.5,h*.45),0,h*.55,.16),.085,trim);
    mesh(a,bevel,trim,0,h*.55,.15,w,.10,.10);
    mesh(a,bevel,trim,0,h*.49,.16,.085,h*.98,.12);
    for (const dx of [-.31,.31]) stick(a,v(0,h*.55,.17),v(w*dx,h*.89,.17),.043,trim);
    mesh(a,bevel,frame,0,-.045,.13,w+.28,.15,.28);
  };
  win(-5.41,1.97,6.22,1.87,3.78,-.27); win(5.41,1.97,6.22,1.87,3.78,.27);
  win(-7.12,2.08,3.52,1.35,3.24,-.62); win(7.12,2.08,3.52,1.35,3.24,.62);
  const fan=new T.Group(); fan.position.set(0,6.81,8.83); g.add(fan);
  const fanGlass=mesh(fan,new T.CircleGeometry(1,32,0,PI),lit("#ffc580",.5),0,0,0,2.75,1.36,1);
  fanGlass.userData.base=.5;litWindows.push(fanGlass);
  path(fan,arch(2.79,1.42),.095,trim);
  mesh(fan,bevel,trim,0,-.04,.04,5.57,.14,.12);
  for(let i=1;i<7;i++) stick(fan,v(0,0,.07),v(Math.cos(PI*i/7)*2.77,Math.sin(PI*i/7)*1.44,.07),.054,trim);

  // The colored glass is real curved geometry. Brass meridians and rings catch the room light.
  const radius=7.85, rise=5.1, base=6.01, zRoof=1.17;
  const glass=["#534870","#6a58a2","#3b4e89","#785687"].map(color=>shine(color,{
    side:T.DoubleSide,metalness:.14,roughness:.23,emissive:color,emissiveIntensity:.27,
  }));
  for (let i=0;i<16;i++){
    const sector=new T.SphereGeometry(radius,8,12,TAU*i/16,TAU/16,0,PI/2);
    mesh(g,sector,glass[i%glass.length],0,base,zRoof,1,rise/radius,1);
    const a=TAU*i/16, wedge=Array.from({length:15},(_,j)=>{
      const p=PI/2*j/14,rad=radius*Math.cos(p);
      return v(-Math.cos(a)*rad,base+rise*Math.sin(p),zRoof+Math.sin(a)*rad);
    });
    path(g,wedge,.074,trim,17);
  }
  for(const a of [0,.16,.52,.91,1.23]){
    const r=radius*Math.cos(a);
    const hoop=mesh(g,new T.TorusGeometry(r,a===0?.21:.076,8,64),trim,0,base+rise*Math.sin(a),zRoof);
    hoop.rotation.x=PI/2;
  }
  mesh(g,lathe,trim,0,base+rise-.09,zRoof,.68,1.14,.68);
  mesh(g,ball,lit("#f8c677",.76),0,base+rise+1.23,zRoof,.22,.31,.22);
  mesh(g,cone,trim,0,base+rise+1.82,zRoof,.11,1.02,.11);
  const vines=[];
  for(let i=0;i<34;i++){
    const a=-1.38+2.76*i/33,x=Math.sin(a)*7.94,z=zRoof+Math.cos(a)*7.75;
    if(Math.abs(x)>2.91) vines.push([x,6.14+R()*.35,z,.53+R()*.59]);
    const glowMaterial=lit("#ffbd65",.40);
    const b=mesh(g,ball,glowMaterial,x,5.88-.18*Math.cos(a*4),z+.14,.105,.105,.105);
    b.userData.bulb=true;b.userData.base=.40;bulbs.push(b);
  }
  flowers(g,vines,R,true);
  flowers(g,[[-5,.85,9.1,1.4],[5,.85,9.1,1.4],[-7,.35,10.5,1.55],[7,.35,10.5,1.55]],R);

  // Playable stage silhouette: lid, legs and keys of the lit black grand.
  const pianoMat=shine("#22172d",{metalness:.18, roughness:.25,emissive:"#211531",emissiveIntensity:.29});
  const piano=new T.Group();piano.position.set(-.2,1.61,5.51);piano.rotation.y=-.31;g.add(piano);
  mesh(piano,bevel,pianoMat,0,.92,.19,2.51,.44,1.46);
  mesh(piano,ball,pianoMat,.51,.93,-.62,.75,.245,1.31);
  mesh(piano,bevel,matte("#866344"),-.2,1.06,1.005,1.99,.09,.48);
  mesh(piano,bevel,pianoMat,.17,1.77,-.56,2.30,.087,1.97).rotation.z=.51;
  mesh(piano,bevel,trim,.18,1.054,-.51,1.78,.06,1.55);
  mesh(piano,bevel,matte("#4d2c30"),.18,1.096,-.51,1.68,.04,1.46);
  const lanes=[0,1,2,3].map(()=>({ keys:[], strength:0, tail:0 }));
  const ivory=shine("#fff6df",{roughness:.43}), ebony=shine("#40263f",{roughness:.38});
  const keys=new T.Group();keys.name="Playable pavilion piano keyboard";piano.add(keys);
  for(let i=0;i<12;i++) {
    const white=mesh(keys,bevel,ivory,-1.10+i*.166,1.126,1.048,.153,.045,.36);
    lanes[Math.floor(i/3)].keys.push({mesh:white,y:1.126});
    if([0,1,3,4,5,7,8,10].includes(i)) {
      const black=mesh(keys,bevel,ebony,-1.10+i*.166+.081,1.150,.953,.074,.042,.203);
      lanes[Math.floor(i/3)].keys.push({mesh:black,y:1.150});
    }
  }
  for(const [x,z] of [[-.85,.62],[1.0,.58],[.39,-1.21]]) mesh(piano,lathe,pianoMat,x,0,z,.18,.79,.18);
  stick(piano,v(.99,1.09,-.59),v(1.09,1.94,-.59),.045,trim);
  mesh(piano,bevel,pianoMat,-.24,.46,2.05,1.02,.21,.56);
  for(const x of [-.63,.18]) mesh(piano,lathe,pianoMat,x,0,2.05,.12,.45,.12);
  bake(piano);
  const strings = new T.Group(); strings.name="Golden piano strings";piano.add(strings);
  const chordColors=["#ffa36e","#ffd069","#a7f2ef","#d6acff"];
  lanes.forEach((lane,i)=>{
    const mat=lit(chordColors[i],.14), course=new T.Group();
    strings.add(course);
    for(let n=0;n<3;n++) {
      const x=-.60+i*.40+n*.080;
      stick(course,v(x,1.134,.26-n*.018),v(x*.86+.22,1.153,-.97+i*.098),.016,mat);
    }
    bake(course);
    lane.rim=mat;
  });
  const keyboard={
    strike(i,strong){const lane=lanes[i];if(lane)lane.strength=Math.max(lane.strength,strong?1:.73);},
    pose(dt,calm){
      for(const lane of lanes){
        lane.tail=calm ? 0 : Math.max(lane.strength,lane.tail*Math.pow(.055,dt));
        const pressure=calm ? 0 : lane.strength;
        for(const key of lane.keys){
          key.mesh.position.y=key.y-.038*pressure;
          key.mesh.rotation.x=.15*pressure;
        }
        lane.rim.emissiveIntensity=.14+lane.tail*1.94;
        lane.strength=calm ? 0 : lane.strength*Math.pow(.006,dt);
      }
    },
    clear(){
      for(const lane of lanes)lane.strength=lane.tail=0;
      this.pose(0,true);
    },
  };

  const chandelier=new T.Group();chandelier.position.set(0,5.22,6.30);g.add(chandelier);
  mesh(chandelier,taper,trim,0,.51,0,.054,.89,.05);
  mesh(chandelier,ball,trim,0,-.16,0,.22,.27,.20);
  for(let i=0;i<10;i++){
    const a=TAU*i/10,x=Math.cos(a)*.72,z=Math.sin(a)*.52;
    path(chandelier,[v(0,-.17,0),v(x*.63,-.27,z*.73),v(x,-.06,z)],.035,trim,8);
    mesh(chandelier,ball,lit("#ffd580",1.16),x,.04,z,.062,.16,.062);
  }
  bake(chandelier);
  const glowCore=glow("#ffaf54",8,.37);glowCore.position.set(0,3.35,5.12);g.add(glowCore);
  const chandelierGlow=glow("#ffd085",2.5,.43);chandelierGlow.position.set(0,-.04,.04);chandelier.add(chandelierGlow);
  return {g,litWindows,bulbs,chandelier,glowCore,keyboard};
}

export function makeAudience(kind) {
  const g=new T.Group(), body=new T.Group(), head=new T.Group(), eyes=[];
  g.add(body,head);
  const girl=kind==="girl", boy=kind==="boy", pet=!girl&&!boy, cat=kind==="cat";
  const pale=matte(cat?"#e8d7dc":pet?"#f9e3ce":"#f2a67b",{emissive:pet?"#734b5e":"#813941",emissiveIntensity:.23});
  const fur=matte(cat?"#827d9d":pet?"#b26936":"#553228",{emissive:"#523136",emissiveIntensity:.17}),
    furLight=matte(cat?"#aba1bb":pet?"#d2934d":"#804c38"),
    pink=matte(pet?"#d77b91":"#df836d"), shadow=matte("#2e1726"), tongue=matte("#e06080"),
    shineWhite=shine("#fff2db",{roughness:.5}), iris=shine(cat?"#729040":"#60422b",{roughness:.24}),
    pupil=shine("#1e1222",{roughness:.15,clearcoat:1}), spark=new T.MeshBasicMaterial({color:"#fffbed"});
  const facialEye=(s,x,y,z,size)=>{
    const eye=new T.Group(); eye.position.set(s*x,y,z); eye.rotation.y=s*.09;head.add(eye);eyes.push(eye);
    mesh(eye,ball,shadeColor(pale),0,-.013,-.009,size*1.09,size*1.16,size*.43);
    mesh(eye,ball,shineWhite,0,0,.026,size,size*1.07,size*.48);
    mesh(eye,ball,iris,-s*.014,.024,.094,size*.63,size*.75,size*.26);
    mesh(eye,ball,pupil,-s*.014,.029,.123,size*.37,size*.50,size*.16);
    mesh(eye,ball,spark,-.026,.061,.149,size*.18,size*.19,size*.08);
    mesh(eye,ball,spark,.036,-.006,.143,size*.076,size*.076,size*.04);
  };
  if(!pet) {
    const cloth=matte(girl?"#9250c5":"#535b73",{emissive:girl?"#52306d":"#2a3658",emissiveIntensity:.21}),
      cream=matte(girl?"#f4d0b1":"#c89f81"), hem=matte(girl?"#b879df":"#777184"),
      gold=shine("#edbe78",{metalness:.22}), fabric=matte("#685674");
    head.position.set(0,1.53,.22);
    mesh(body,ball,cloth,0,.46,0,.49,.59,.37);
    mesh(body,ball,cream,0,.97,.04,.32,.23,.29);
    mesh(body,ball,pale,0,1.17,.09,.19,.25,.19);
    for(const s of [-1,1]){
      mesh(body,ball,cream,s*.435,.83,.03,.20,.25,.23).rotation.z=s*.40;
      mesh(body,ball,girl?cloth:fabric,s*.36,.22,.29,.26,.23,.38);
      mesh(body,ball,shadeColor(cream),s*.32,.12,.58,.21,.15,.25);
      mesh(body,bevel,hem,s*.22,.80,.314,.11,.44,.065).rotation.z=s*.12;
      mesh(body,ball,gold,s*.22,.67,.374,.045,.045,.035);
      if(girl) mesh(body,ball,hem,s*.41,.32,.13,.26,.19,.29).rotation.z=s*.26;
      mesh(head,ball,pale,s*.52,-.04,.01,.14,.19,.12);
      mesh(head,ball,pink,s*.56,-.045,.093,.074,.115,.038);
      facialEye(s,.229,.065,.445,.152);
      path(head,[v(s*.09,.29,.474),v(s*.21,.33,.458),v(s*.35,.299,.387)],.032,fur,10);
      mesh(head,ball,pink,s*.345,-.10,.408,.132,.068,.036).rotation.z=s*.19;
      for(let j=0;j<3;j++) mesh(head,ball,furLight,s*(.29+j*.046),-.118+(j%2)*.027,.451-j*.018,.014,.011,.007);
      mesh(head,ball,fur,s*.46,.21,-.019,.19,.33,.25).rotation.z=s*.28;
    }
    mesh(head,ball,pale,0,-.01,0,.55,.561,.48);
    mesh(head,ball,pale,0,-.069,.49,.105,.091,.111);
    mesh(head,ball,shadow,0,-.252,.423,.204,.106,.064);
    mesh(head,ball,shineWhite,0,-.215,.470,.154,.034,.027);
    mesh(head,ball,tongue,.024,-.297,.472,.083,.036,.020);
    mesh(head,ball,fur,0,.34,-.13,.61,.41,.53);
    for(let i=0;i<8;i++){
      const a=i/7*PI;
      mesh(head,ball,i%3===0?furLight:fur,Math.cos(a)*.47,.40+Math.sin(a)*.13,.314,.18,.13,.18).rotation.z=-.42+a*.7;
    }
    if(girl){
      const bow=shine("#b15ae5"), bowL=shine("#e0a4ff");
      mesh(head,ball,fur,-.44,.50,-.27,.45,.43,.36);
      for(let i=0;i<7;i++){
        const a=i*TAU/7;
        mesh(head,ball,i%2?fur:furLight,-.46+Math.cos(a)*.27,.55+Math.sin(a)*.25,-.08,.24,.14,.21).rotation.z=a+.18;
      }
      mesh(head,ball,bow,-.57,.51,.22,.17,.13,.10).rotation.z=-.77;
      mesh(head,ball,bow,-.37,.68,.22,.17,.12,.10).rotation.z=.84;
      mesh(head,ball,bowL,-.48,.61,.294,.063,.078,.042);
      mesh(head,ball,bow,-.49,.451,.201,.073,.19,.055).rotation.z=.28;
    } else {
      mesh(head,ball,fabric,-.085,.50,-.08,.61,.23,.49).rotation.z=.25;
      mesh(head,ball,hem,-.087,.496,.24,.58,.10,.41).rotation.z=.21;
      mesh(head,ball,fabric,-.051,.419,.406,.43,.067,.25).rotation.z=.15;
    }
    const arms=[];
    for(const s of [-1,1]){
      const arm=new T.Group();arm.position.set(s*.41,.79,.055);body.add(arm);
      const hand=v(s*.16,girl&&s===1?.79:.13,girl&&s===1?.53:.43);
      path(arm,[v(0,0,0),v(s*.14,girl&&s===1?.35:-.24,.27),hand],.102,pale,12);
      mesh(arm,ball,pale,hand.x,hand.y,hand.z,.116,.103,.08);
      for(let j=0;j<3;j++) mesh(arm,ball,pale,hand.x+(j-1)*.067,hand.y+.072+.018*(j===1),hand.z,.037,.081,.036);
      bake(arm);arms.push(arm);
    }
    g.userData.gesture=arms[1];
  } else {
    head.position.set(0,1.04,.24);
    const collar=shine(cat?"#6644b2":"#7d373d");
    mesh(body,ball,fur,0,.51,0,.48,.54,.42);
    mesh(body,ball,pale,0,.51,.31,.33,.45,.22);
    for(const s of [-1,1]){
      mesh(body,ball,pale,s*.271,.19,.383,.18,.21,.23);
      mesh(body,ball,fur,s*.365,.242,-.12,.23,.23,.25);
      for(let i=0;i<3;i++) mesh(body,ball,furLight,s*.269+(i-1)*.064,.14,.56,.035,.038,.039);
    }
    mesh(body,ball,collar,0,.855,.028,.44,.115,.36);
    mesh(body,ball,lit("#ffcc72",.82),0,.746,.418,.085,.097,.045);
    mesh(head,ball,fur,0,0,0,.506,.46,.441);
    mesh(head,ball,pale,0,-.174,.325,.368,.247,.192);
    if(!cat) mesh(head,ball,pale,0,.14,.394,.105,.27,.112);
    for(const s of [-1,1]){
      facialEye(s,.211,.114,.402,.132);
      mesh(head,ball,furLight,s*.232,.277,.341,.13,.06,.053).rotation.z=-s*.18;
      mesh(head,ball,pale,s*.125,-.108,.461,.165,.11,.112);
      if(cat) {
        mesh(head,cone,fur,s*.362,.435,-.03,.22,.48,.18).rotation.z=-s*.30;
        mesh(head,cone,pink,s*.365,.439,.103,.13,.30,.055).rotation.z=-s*.30;
        for(let i=0;i<3;i++) path(head,[v(s*.25,-.10-i*.034,.488),v(s*.39,-.07-i*.053,.49),v(s*(.55+i*.04),-.042-i*.11,.436)],.008,pale,7);
      } else {
        mesh(head,ball,fur,s*.432,-.015,.028,.219,.415,.238).rotation.z=-s*.35;
        mesh(head,ball,furLight,s*.494,-.054,.191,.102,.291,.082).rotation.z=-s*.34;
      }
    }
    mesh(head,ball,cat?pink:pupil,0,-.071,.562,cat?.078:.108,.067,.066);
    mesh(head,ball,shadow,0,-.248,.450,.172,.074,.058);
    mesh(head,ball,tongue,0,-.267,.488,.087,.051,.035);
    const tail=new T.Group(); tail.position.set(.28,.29,-.29);body.add(tail);
    path(tail,[v(0,0,0),v(.39,.07,-.15),v(.69,.31,-.23),v(.68,.62,-.237)],cat?.08:.105,fur,13);
    mesh(tail,ball,furLight,.68,.61,-.237,.085,.113,.09);
    bake(tail);g.userData.tail=tail;
  }
  bake(body); bake(head);
  for(const eye of eyes) bake(eye);
  Object.assign(g.userData,{body,head,eyes,hop:0});
  return g;
}

const shadeColorCache = new WeakMap();
function shadeColor(material) {
  if(!shadeColorCache.has(material)) shadeColorCache.set(material,matte(material.color.clone().multiplyScalar(.61)));
  return shadeColorCache.get(material);
}
