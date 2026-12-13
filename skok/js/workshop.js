// Материалы и декорации мастерской. Всё находится вне плоскости столкновений.
import * as T from "../vendor/three/three.module.min.js?v=97fb4cb8";
import { RoundedBoxGeometry } from "../vendor/three/RoundedBoxGeometry.js?v=97fb4cb8";

const PI = Math.PI;
function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  };
}
function tex(w,h,draw) {
  const c=document.createElement("canvas");
  c.width=w; c.height=h;
  draw(c.getContext("2d"),w,h);
  const a=new T.CanvasTexture(c); a.colorSpace=T.SRGBColorSpace; a.anisotropy=4; return a;
}
function wood(colors, grain=1) {
  return tex(1024,256,(c,w,h)=>{
    const rand=random(975), bands=grain===1 ? 4 : 1;
    for(let b=0;b<bands;b++){
      const lo=b*h/bands, hi=(b+1)*h/bands, span=hi-lo;
      c.save(); c.beginPath(); c.rect(0,lo,w,span); c.clip();
      const tone=c.createLinearGradient(0,lo,0,hi);
      tone.addColorStop(0,colors[(b+1)%3]); tone.addColorStop(.15,colors[b%2]);
      tone.addColorStop(.62,colors[b%2]); tone.addColorStop(1,colors[2]);
      c.fillStyle=tone; c.fillRect(0,lo,w,span);
      const knot=[162,709,440,922][b], ky=(lo+hi)/2+rand()*12-6;
      for(let j=0;j<125;j++){
        const y=lo+rand()*span, strength=rand()*2.2, phase=rand()*6.28, xx=rand()*w;
        c.strokeStyle=j%4 ? `rgba(119,56,19,${0.04+rand()*0.16})` : `rgba(255,230,184,${0.07+rand()*0.23})`;
        c.lineWidth=.25+rand()*1.34;
        c.beginPath();
        for(let x=0;x<=w;x+=8){
          const k=Math.exp(-Math.pow((x-knot)/64,2))*Math.exp(-Math.abs(y-ky)/11)*5.5;
          const yy=y+Math.sin(x/54+phase)*strength+Math.sin(x/16+phase)*.36 + (y>ky?k:-k);
          if(x)c.lineTo(x,yy); else c.moveTo(x,yy);
        }
        c.stroke();
        if(j%12===0){c.fillStyle="#63351d33";c.fillRect(xx,y,rand()*25,0.65);}
      }
      for(let k=0;k<5;k++) {
        c.strokeStyle=`rgba(79,35,13,${.16-k*.025})`;
        c.beginPath(); c.ellipse(knot,ky,5+5*k,1.3+k*1.6,.035,0,PI*2); c.stroke();
      }
      c.fillStyle="#42230f83"; c.fillRect(0,lo,w,2);
      c.fillStyle="#ffd99570"; c.fillRect(0,lo+2,w,1.2);
      c.restore();
    }
  });
}
function makeView(night) {
  return tex(512,340,(c,w,h)=>{
    const R=random(197), grad=c.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,night?"#1b3168":"#187ab8");
    grad.addColorStop(.53,night?"#354578":"#82dcff");
    grad.addColorStop(1,night?"#594d79":"#dbf7eb");
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    if(night){
      const g=c.createRadialGradient(375,91,5,375,91,75);
      g.addColorStop(0,"#feeed8");g.addColorStop(.4,"#fbd99a");g.addColorStop(1,"#e8c1aa00");
      c.fillStyle=g;c.fillRect(290,4,175,180);
      for(let k=0;k<39;k++){c.fillStyle="#e9ddbdcc";c.fillRect(R()*w,R()*h*.76,1+R()*2,1.2);}
    } else {
      for(let i=0;i<14;i++){
        const x=R()*w,y=R()*h*.7,r=15+R()*46;
        const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"#e3faff90");g.addColorStop(1,"#e3faff00");
        c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
      }
    }
    const leaves=night?["#254c59","#38606c","#44617b"]:["#368960","#60b560","#93ca56","#c8df71","#71bd68"];
    for(let i=0;i<110;i++){
      const x=R()*w,y=R()*h,r=4+R()*33;
      if(y < 140+90*Math.sin(x/142)-Math.max(0,x-285)*.65 || (y<245&&R()<.21)) continue;
      const g=c.createRadialGradient(x,y,r*.2,x,y,r);
      g.addColorStop(0,leaves[i%leaves.length]);g.addColorStop(.7,leaves[i%leaves.length]+"d5");g.addColorStop(1,leaves[i%leaves.length]+"00");
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    const pane=c.createLinearGradient(0,0,w,h);
    pane.addColorStop(.32,"#ffffff00");pane.addColorStop(.33,"#ffffff11");
    pane.addColorStop(.47,"#ffffff20");pane.addColorStop(.48,"#ffffff00");
    c.fillStyle=pane;c.fillRect(0,0,w,h);
  });
}
function rounded(w,h,d,r=.055) {
  return new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d,r)*.45);
}
const box=(x,y,z)=>new T.BoxGeometry(x,y,z);
const paint=(color,roughness=.45,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function mesh(at,geo,m,x=0,y=0,z=0) {
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);at.add(o);return o;
}
function group(at,x=0,y=0,z=0) {
  const g=new T.Group();g.position.set(x,y,z);at.add(g);return g;
}
function rod(at,geo,mat,a,b) {
  const d=new T.Vector3(...b).sub(new T.Vector3(...a));
  const o=mesh(at,geo,mat); o.position.set(...a).addScaledVector(d,.5);
  o.scale.y=d.length();o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
}
// Instanced thread turns and small hardware instead of a draw call per detail.
function instances(parent,geo,mat,poses) {
  const obj=new T.Object3D(), inst=new T.InstancedMesh(geo,mat,poses.length);
  poses.forEach(([p,r,s],i)=>{
    obj.position.set(...p);obj.rotation.set(...r);obj.scale.set(...s);
    obj.updateMatrix();inst.setMatrixAt(i,obj.matrix);
  });
  parent.add(inst);return inst;
}

export function buildWorkshop(root,{theme,x0,x1,start,end}) {
  const daytime=!theme.night, L=x1-x0;
  const materials=new Set(), maps=[];
  const keep=M=>{materials.add(M);return M;};
  const timber=wood(theme.wood); maps.push(timber);timber.wrapS=T.RepeatWrapping;timber.repeat.x=L/10;
  const trimTex=wood([theme.wood[2],theme.wood[1],"#86502d"],2);
  maps.push(trimTex);trimTex.wrapS=T.RepeatWrapping;trimTex.repeat.x=L/7;
  const trim=keep(new T.MeshStandardMaterial({map:trimTex,roughness:.72}));
  const surface=keep(new T.MeshStandardMaterial({map:timber,roughness:.59}));
  const legs=keep(paint("#653b2e"));
  const bench=mesh(root,box(L,.74,7.46),[trim,trim,surface,trim,trim,trim],x0+L/2,-.37,-1.42);
  bench.receiveShadow=true;
  const apron=mesh(root,box(L,.28,.16),trim,x0+L/2,-.50,2.38);apron.receiveShadow=true;
  const legGeo=rounded(.43,3.5,.44);
  for(let px=x0+2;px<x1;px+=10){
    mesh(root,legGeo,legs,px,-1.78,1.96);
    mesh(root,legGeo,legs,px,-1.78,-3.6);
  }
  const floor=mesh(root,new T.PlaneGeometry(L,36),keep(paint(daytime?"#664c3d":"#302747")),x0+L/2,-3.5,4);
  floor.rotation.x=-PI/2;
  const wallpaper=tex(384,512,(c,w,h)=>{
    const R=random(375), g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,theme.wall);g.addColorStop(1,theme.dots);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<5600;i++){
      c.fillStyle=i%2?"#f8e6d20e":"#040a1511";
      c.fillRect(R()*w,R()*h,0.3+R()*1.7,0.5+R()*1.6);
    }
    for(let x=0;x<w;x+=96){c.fillStyle="#131b2334";c.fillRect(x,0,2,h);c.fillStyle="#ffffff14";c.fillRect(x+2,0,1,h);}
  });
  wallpaper.wrapS=T.RepeatWrapping;wallpaper.repeat.x=L/10;maps.push(wallpaper);
  const wall=mesh(root,new T.PlaneGeometry(L,15),keep(new T.MeshStandardMaterial({map:wallpaper,roughness:.94})),x0+L/2,6,-5.18);
  wall.receiveShadow=true;
  const base=keep(paint("#67452f"));
  mesh(root,box(L,.26,.12),base,x0+L/2,.12,-5.10);
  const sceneWood=wood(["#9a5529","#a86234","#6b3b22"],2);maps.push(sceneWood);
  const frames=keep(new T.MeshStandardMaterial({map:sceneWood,roughness:.68}));
  const frameHighlight=keep(paint("#c88747",.66));
  const steel=keep(paint("#bbc3cc",.29,.71)), darkMetal=keep(paint("#374b61",.46,.65));
  const brass=keep(paint("#eab039",.27,.64)), cobalt=keep(paint("#108dd1",.32,.19));
  const orange=keep(paint("#f26c16",.4,.08)), persimmon=keep(paint("#df4f24",.42));
  const peg=tex(512,512,(c,w,h)=>{
    const R=random(960);
    const g=c.createLinearGradient(0,0,w,h);
    g.addColorStop(0,"#a97444");g.addColorStop(.56,"#c49765");g.addColorStop(1,"#805133");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<3200;i++){c.fillStyle=i%3?"#43261b17":"#fff7dd24";c.fillRect(R()*w,R()*h,1+R()*3,1+R()*3);}
    for(let i=0;i<14;i++)for(let j=0;j<14;j++){
      const x=18+36.5*i,y=18+36.5*j;
      const h=c.createRadialGradient(x-1,y-1,2,x,y,5.6);
      h.addColorStop(0,"#362213");h.addColorStop(.76,"#4f331c");h.addColorStop(1,"#dea977");
      c.beginPath();c.arc(x,y,6,0,PI*2);c.fillStyle=h;c.fill();
    }
  });
  maps.push(peg);
  const pegmat=keep(new T.MeshStandardMaterial({map:peg,roughness:.9}));
  const skyline=makeView(!daytime);maps.push(skyline);
  const pane=keep(new T.MeshBasicMaterial({map:skyline,color:daytime?"#ffffff":"#e6dceb"}));
  const light=keep(new T.MeshBasicMaterial({color:new T.Color(3.8,2.25,.78),toneMapped:false}));
  const lightInside=keep(new T.MeshBasicMaterial({color:"#ffd57d",side:T.BackSide,toneMapped:false}));
  const lightPool=tex(128,96,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,"#ffd18867");g.addColorStop(.52,"#ffc46f2b");g.addColorStop(1,"#ffcc7600");
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  maps.push(lightPool);
  const pool=keep(new T.MeshBasicMaterial({map:lightPool,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  // Warm light scattering below the actual shade, occluded by workbench props.
  const lampHaze=keep(new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 vNorm;
      varying vec3 vPos;
      varying vec2 vUV;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vPos=p.xyz;vNorm=normalize(normalMatrix*normal);vUV=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vNorm;
      varying vec3 vPos;
      varying vec2 vUV;
      void main(){
        float center=max(0.,dot(normalize(vNorm),normalize(-vPos)));
        float shaft=smoothstep(.04,.44,vUV.y)*(1.-smoothstep(.87,1.,vUV.y));
        gl_FragColor=vec4(1.,.72,.35,shaft*center*center*.22);
      }`
  }));
  const lampCone=new T.CylinderGeometry(.41,1.08,2.52,20,1,true);
  const glass=keep(new T.MeshPhysicalMaterial({
    color:"#bde8f8",roughness:.18,metalness:.08,transparent:true,opacity:.27,depthWrite:false,side:T.FrontSide,clearcoat:1
  }));
  const jarBody=new T.LatheGeometry([
    [.03,0],[.28,0],[.36,.055],[.37,.17],[.37,.70],[.34,.83],[.264,.89],[.264,1.0],[.278,1.01],
  ].map(([x,y])=>new T.Vector2(x,y)),24);
  const jarLip=new T.CylinderGeometry(.28,.28,.105,24);
  const ring=new T.TorusGeometry(.24,.032,8,22);
  const bolt=new T.CylinderGeometry(.071,.071,.18,6);
  const cap=new T.CylinderGeometry(.343,.35,.095,24);
  const thread=new T.TorusGeometry(.253,.017,5,22);
  const bar=new T.CylinderGeometry(.062,.062,1,12);
  const joint=new T.CylinderGeometry(.131,.131,.15,18);
  const arm=new T.CylinderGeometry(.092,.092,1,12);
  const hood=new T.LatheGeometry([[.64,-.20],[.62,-.13],[.55,.05],[.38,.22],[.24,.33],[0,.35]]
    .map(([x,y])=>new T.Vector2(x,y)),28);
  const rim=new T.TorusGeometry(.619,.044,8,28);
  const bulb=new T.SphereGeometry(.19,16,10);
  const shadeGeo=new T.PlaneGeometry(4.5,2.9);
  const gearGeo=(r,n)=>{
    const s=new T.Shape();
    for(let k=0;k<n*4;k++){
      const a=k/(n*4)*PI*2, rr=k%4===0||k%4===3?r*.81:r;
      if(k)s.lineTo(Math.cos(a)*rr,Math.sin(a)*rr); else s.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);
    }
    s.closePath();const h=new T.Path();h.absarc(0,0,r*.39,0,PI*2,true);s.holes.push(h);
    return new T.ExtrudeGeometry(s,{depth:.115,bevelEnabled:true,bevelSize:.02,bevelThickness:.017,bevelSegments:1,curveSegments:9});
  };
  const accentGear=gearGeo(.48,10);
  const driveGear=gearGeo(.62,14), idlerGear=gearGeo(.445,10), smallGear=gearGeo(.36,8);
  const buttonGeo=(()=>{
    const s=new T.Shape();s.absarc(0,0,.30,0,2*PI);
    for(const [x,y] of [[-.065,.065],[.065,.065],[-.065,-.065],[.065,-.065]]){
      const h=new T.Path();h.absarc(x,y,.031,0,2*PI,true);s.holes.push(h);
    }
    return new T.ExtrudeGeometry(s,{depth:.068,bevelThickness:.019,bevelSize:.02,bevelSegments:2,curveSegments:13});
  })();
  const buttonRim=new T.TorusGeometry(.231,.033,8,26);
  const nut=new T.CylinderGeometry(.31,.31,.16,6);
  const lens=new T.SphereGeometry(1,12,8);
  const warmDust=[], ornaments=[], districts=[], gearDemos=[];
  function button(at,m,x,y,z,rx,ry,s=1){
    const g=group(at,x,y,z);g.rotation.set(rx,ry,ry*.87);g.scale.setScalar(s);
    mesh(g,buttonGeo,m).castShadow=true;
    mesh(g,buttonRim,m,0,0,.072);
    return g;
  }
  function jar(at,x,y,z,capMat,seed){
    const R=random(seed), j=group(at,x,y,z);
    mesh(j,jarBody,glass);
    mesh(j,jarLip,capMat,0,1.012,0);
    const r=mesh(j,ring,steel,0,.905,0);r.rotation.x=PI/2;
    const h=mesh(j,lens,glass,-.25,.49,.241);h.scale.set(.043,.31,.023);
    instances(j,bolt,steel,Array.from({length:11},(_,k)=>[
      [(.5-R())*.47,.11+(k/10)*.36,(.5-R())*.46],[R()*4,R()*3,R()*6],[.76,1,.76],
    ]));
    return j;
  }
  function spool(at,x,y,z,m,s=1) {
    const j=group(at,x,y,z); j.scale.setScalar(s);
    for(const y of [.05,.69])mesh(j,cap,frameHighlight,0,y,0);
    const o=mesh(j,jarLip,m,0,.37,0);o.scale.set(.92,5.5,.92);
    instances(j,thread,m,Array.from({length:17},(_,k)=>[[0,.106+k*.032,0],[PI/2,0,0],[1,1,1]]));
    const top=mesh(j,ring,base,0,.739,0);top.rotation.x=PI/2;top.scale.setScalar(.28);
    return j;
  }
  function lamp(at,x) {
    const g=group(at,x,0,-2.62);g.rotation.y=-.13;
    mesh(g,rounded(1.48,.21,.94,.13),cobalt,-.34,.105,-.18).castShadow=true;
    const A=[-.61,.24,-.26], B=[-1.11,1.70,-.34], C=[.13,3.20,-.03], D=[.64,3.20,.28];
    for(const p of [A,B,C]){
      const b=mesh(g,joint,brass,...p);b.rotation.x=PI/2;b.castShadow=true;
      const n=mesh(g,joint,darkMetal,p[0],p[1],p[2]+.086);n.rotation.x=PI/2;n.scale.set(.53,.27,.53);
    }
    rod(g,arm,cobalt,A,B).castShadow=true;
    rod(g,arm,cobalt,B,C).castShadow=true;
    rod(g,bar,darkMetal,C,D);
    rod(g,bar,steel,[A[0]-.12,A[1]+.06,A[2]-.07],[B[0]-.12,B[1]-.02,B[2]-.07]);
    const neck=group(g,...D);neck.rotation.set(-.42,.09,.43);
    mesh(neck,hood,cobalt);
    mesh(neck,hood,lightInside,0,-.013,0).scale.set(.987,.99,.987);
    const border=mesh(neck,rim,brass,0,-.201,0);border.rotation.x=PI/2;
    mesh(neck,bulb,light,0,-.089,0);
    const shaft=mesh(neck,lampCone,lampHaze,0,-1.47,0);
    shaft.name="Amber desk lamp air glow";
    shaft.raycast=()=>{};
    const patch=mesh(at,shadeGeo,pool,x+.62,.014,-1.18);patch.rotation.x=-PI/2;
  }
  // Two recycled unshadowed lamps are enough for a 22-unit spacing. Stable
  // parity keeps shaders and draw calls unchanged as new bench bays scroll in.
  const localLamps=Array.from({length:2},()=>{
    const pool=new T.SpotLight("#ffbd64",0,9,.69,.58,2);
    pool.name="Warm workbench light";
    root.add(pool,pool.target);
    return pool;
  });
  const colors=[orange,cobalt,persimmon,brass];
  let cells=0;
  for(let x=start-3.1;x<end+8;x+=22){
    const scene=group(root,x,0,0);
    districts.push(scene);
    const pg=group(scene,-1.15,3.30,-4.99);
    mesh(pg,box(4.4,5.55,.17),frames);
    mesh(pg,new T.PlaneGeometry(4.08,5.24),pegmat,0,0,.092);
    const tools=group(pg,-.7,-.9,.18);
    // Плоскогубцы и подвес корпуса отвёртки.
    for(const s of [-1,1]){
      rod(tools,arm,orange,[s*.104,0,.02],[s*.30,-.69,.035]).scale.x=1.36;
      rod(tools,bar,steel,[s*.134,-.16,.016],[s*.090,.51,.008]);
      rod(tools,bar,steel,[s*.093,.48,.008],[s*.014,.64,.008]);
    }
    const riv=mesh(tools,joint,steel,0,.09,.105);riv.rotation.x=PI/2;riv.scale.setScalar(.58);
    rod(pg,arm,cobalt,[.88,-1.47,.15],[.88,-.80,.15]);
    rod(pg,bar,steel,[.88,-.79,.15],[.88,-.16,.15]).scale.x=.46;
    const works=group(pg,.08,1.20,.195);
    mesh(works,rounded(3.43,1.55,.14),frames,0,0,0);
    mesh(works,rounded(3.14,1.26,.072),darkMetal,0,.01,.101);
    const driver=mesh(works,driveGear,brass,-.84,.01,.185);
    const idler=mesh(works,idlerGear,cobalt,.115,.08,.185);
    const last=mesh(works,smallGear,orange,.825,.17,.185);
    for(const g of [driver,idler,last]){
      const axle=mesh(works,joint,steel,g.position.x,g.position.y,.26);
      axle.rotation.x=PI/2;axle.scale.setScalar(.68);
    }
    gearDemos.push({scene,driver,idler,last});
    const win=group(scene,4.52,3.52,-5.05);
    mesh(win,box(6.72,5.52,.23),base);
    mesh(win,new T.PlaneGeometry(6.42,5.19),pane,0,.015,.128);
    for(const y of [-2.64,.06,2.65])mesh(win,rounded(6.8,y< -2?.22:.16,.35),frames,0,y,.229);
    for(const x of [-3.23,0,3.23])mesh(win,rounded(x===0?.146:.22,5.54,.35),frames,x,0,.221);
    mesh(win,rounded(7.02,.16,.53),frameHighlight,0,-2.71,.31);
    const rack=group(scene,11.02,2.4,-4.19);
    for(const y of [0,1.85]){
      mesh(rack,rounded(5.33,.18,1.37),frames,0,y,0);
      mesh(rack,rounded(5.37,.083,.11),frameHighlight,0,y+.031,.707);
    }
    for(const x of [-2.55,2.55])mesh(rack,rounded(.16,2.3,.24),frames,x,.9,-.51);
    spool(rack,-.97,.11,.14,orange,1.3);
    spool(rack,.92,1.98,.01,cobalt,1.02);
    spool(rack,-.86,1.98,.02,brass,.9);
    jar(rack,.21,.1,.25,cobalt,45+cells);
    jar(rack,1.52,.1,.18,orange,545+cells);
    const part=mesh(rack,accentGear,persimmon,-1.83,2.41,.2);
    part.rotation.y=.17;
    ornaments.push(part);
    lamp(scene,1.0);
    const table=group(scene,11.10,0,-2.91);
    jar(table,.28,0,.14,orange,9+cells);
    spool(table,-1.01,0,-.21,colors[(cells+1)%colors.length],1.22);
    mesh(table,accentGear,cobalt,1.14,.41,.32).rotation.set(.27,-.32,-.29);
    for(let j=0;j<3;j++){
      const m=mesh(table,nut,steel,.95+j*.41,.085,-.16-.17*j);
      m.rotation.y=.7*j;
    }
    button(scene,colors[(cells+1)%colors.length],5.35,.17,1.79,-.67,-.16,1.12);
    button(scene,colors[cells%colors.length],9.65,.18,2.0,-.57,.14,1.09);
    button(scene,cobalt,14.55,.055,1.95,-PI/2,.3,.76);
    const g=mesh(scene,accentGear,brass,7.23,.062,1.88);
    g.rotation.set(-PI/2,.05,-.36);g.scale.setScalar(.72);
    const screwG=group(scene,12.8,.17,1.81);screwG.rotation.set(0,.35,-PI/2);
    mesh(screwG,nut,steel,0,0,0).scale.setScalar(.61);
    rod(screwG,bar,steel,[0,0,0],[0,.69,0]).scale.set(.93,.69,.93);
    instances(screwG,thread,steel,Array.from({length:8},(_,k)=>[[0,.12+k*.069,0],[PI/2+.24,0,0],[.29,.29,.65]]));
    warmDust.push({x:x+2,y:2.08,z:-2.3},{x:x+5,y:2.85,z:-3.16});
    cells++;
  }
  const R=random(223), dustOrigin=[];
  for(const p of warmDust) for(let k=0;k<8;k++) dustOrigin.push([
    p.x+(R()-.5)*3,p.y+(R()-.5)*2,p.z+R()*1.5, R()*PI*2,
  ]);
  const dst=new Float32Array(dustOrigin.length*3);
  const dustGeometry=new T.BufferGeometry();
  dustGeometry.setAttribute("position",new T.BufferAttribute(dst,3).setUsage(T.DynamicDrawUsage));
  const fleck=tex(32,32,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,"#fff8d5");g.addColorStop(.31,"#fff0bd9e");g.addColorStop(1,"#fff0bd00");
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  maps.push(fleck);
  const dust=new T.Points(dustGeometry,keep(new T.PointsMaterial({
    color:"#ffcd8d",map:fleck,size:.058,opacity:.48,transparent:true,depthWrite:false,
  })));
  dust.frustumCulled=false;root.add(dust);
  return {
    animate(t, x, calm) {
      const progress=(x-(start-3.1)+1.95)/22;
      const left=Math.floor(progress), right=left+1;
      for(const i of [left,right]){
        const pool=localLamps[((i%2)+2)%2];
        const bay=districts[i];
        if(!bay){pool.intensity=0;continue;}
        const origin=bay.position.x;
        pool.position.set(origin+1.72,3.10,-2.22);
        pool.target.position.set(origin+2.14,.18,.58);
        pool.intensity=72;
      }
      for(const district of districts) district.visible = district.position.x > x-49 && district.position.x < x+55;
      dust.visible=!calm;
      for(const {scene,driver,idler,last} of gearDemos)if(scene.visible){
        const angle=calm?0:t*.61;
        driver.rotation.z=angle;
        idler.rotation.z=-angle*1.4+.12;
        last.rotation.z=angle*1.75+.18;
      }

      if(calm)return;
      for(let i=0;i<dustOrigin.length;i++){
        const [px,py,pz,ph]=dustOrigin[i],j=i*3;
        dst[j]=px+Math.sin(.57*t+ph)*.43;
        dst[j+1]=py+Math.cos(.72*t+ph)*.34;
        dst[j+2]=pz+Math.sin(.71*t+ph)*.2;
      }
      dustGeometry.attributes.position.needsUpdate=true;
      for(const o of ornaments) if(Math.abs(o.parent.parent.position.x+9-x)<18) o.rotation.z=.14*Math.sin(t*.85+o.parent.parent.position.x);
    },
    dispose() {
      for(const a of materials)a.dispose();
      for(const m of maps)m.dispose();
      // Geometry belongs to the track group and is disposed by World.setTrack.
    }
  };
}
