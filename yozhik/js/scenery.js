// Instanced background and particle decoration; nothing here changes the editable z=0 rail plane.
import * as T from "../vendor/three/three.module.min.js?v=f915e1e0";
import { groundAt } from "./physics.js?v=f915e1e0";

const pi = Math.PI;
const color = (v, extra = {}) => new T.MeshStandardMaterial({ color: v, roughness: 0.94, ...extra });
const frost = "#e3f2fa";
const palettes = {
  meadow: { ridges:["#779dbb","#729fa2","#548e79"], close:["#265e4d","#3a8757","#71a74e","#38835a","#a0bd58"], far:["#4c8c75","#5f9787","#619786"] },
  autumn: { ridges:["#9c87a6","#b98e8d","#a66d58"], close:["#873f32","#a85832","#c68837","#dfac55","#735840"], far:["#a47b6a","#a68160","#a28a62"] },
  snow: { ridges:["#a0b6d0","#809ebe","#91b7ce"], close:["#315e62","#46777d","#40666e","#587f87"], far:["#7497a2","#739ba7","#6c8c9c"] },
};

// Bark and little overlapping leaves stay attached to each 3D trunk/crown.
function woodlandSurface(material, kind) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 woodlandPoint;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nwoodlandPoint = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 woodlandPoint;
        float woodlandNoise(vec3 p) {
          vec3 q = floor(p), f = fract(p);
          f = f*f*(3.0-2.0*f);
          vec3 w = vec3(1.0,57.0,113.0);
          float n = dot(q,w);
          vec4 k = vec4(n,n+1.0,n+57.0,n+58.0);
          vec4 a = fract(sin(k)*43758.5453);
          vec4 b = fract(sin(k+113.0)*43758.5453);
          vec4 c = mix(a,b,f.z);
          return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);
        }
      `)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + (kind === "bark" ? `
        vec3 p = woodlandPoint;
        float bend = woodlandNoise(p*vec3(3.0,5.0,3.0));
        float angle = atan(p.z,p.x);
        float fissure = sin(17.0*angle + bend*3.4 + sin(p.y*18.0)*0.46);
        float fibers = sin(43.0*angle + bend*5.0);
        float furrow = smoothstep(0.52,0.98,fissure);
        diffuseColor.rgb *= 1.04 - 0.32*furrow + fibers*0.058;
      ` : `
        vec3 p = woodlandPoint;
        float tuft = woodlandNoise(p*10.0);
        float leaf = woodlandNoise(p*29.0);
        float lit = smoothstep(-0.2,0.8,p.y);
        float tips = smoothstep(0.57,0.82,leaf*0.68+tuft*0.32);
        diffuseColor.rgb *= 0.75 + 0.25*lit + 0.23*tuft + 0.21*tips;
        diffuseColor.r += 0.026*tips*lit;
      `));
  };
  material.customProgramCacheKey = () => "woodland-" + kind;
  return material;
}

export function mountainRidges(level, th, group, R) {
  const scheme = palettes[level.world];
  for (let layer = 0; layer < 3; layer++) {
    const pos = [], colors = [], indices = [];
    const base = new T.Color(scheme.ridges[layer]), cap = new T.Color(th.snow ? frost : "#ddeeee");
    for (let i=0;i<94;i++) {
      const x=-62+i*1.78;
      const shape = Math.sin(i*0.17+layer*2.7)*0.43 + Math.cos(i*0.47-layer*0.6)*0.24 + Math.sin(i*0.83)*0.13;
      const high = 8.0+(2-layer)*2 + shape*(layer===2?3.5:7) + R()*1.04;
      for (let row=0; row<3; row++) {
        const y = row===0?-8:row===1?high*0.71:high;
        const z = [-53,-39,-23][layer] + (row===0 ? 2 : row===1 ? -0.5 : -1.2) + Math.cos(i*0.5+layer)*0.72;
        pos.push(x,y,z);
        const t = base.clone().multiplyScalar(0.7+row*0.16+shape*0.14);
        if (row===2 && (th.snow || layer===0)) t.lerp(cap, Math.max(0,0.07+shape*(th.snow?0.86:0.59)));
        colors.push(t.r,t.g,t.b);
      }
      if(i) for(let j=0;j<2;j++) {
        const a=(i-1)*3+j,b=i*3+j;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    group.add(new T.Mesh(geo,color("#ffffff",{vertexColors:true,side:T.DoubleSide})));
  }
}

export function woodland(level, th, group, R) {
  const palette = palettes[level.world];
  const pines = [], crowns = [];
  const wet = x => level.water.some(([a,b]) => x>a-0.7 && x<b+0.7);
  for (let i=0; i<114; i++) {
    const far = i<62, edge=i>=92;
    const x = edge ? (i%2 ? -3+R()*5 : 21.7+R()*5.2) : -13+R()*52;
    const z = edge ? -2.7-R()*5.9 : far ? -14.5-R()*13 : -4.7-R()*10;
    if (wet(x) && !far) continue;
    const h = edge? 3.0+R()*3.5 : 1.65 + R()*(far?5.0:3.0);
    const tree = {x,y:groundAt(level,x)-0.07,z,h,angle:R()*pi*2,spread:0.15+R()*0.06,phase:R()*12,
      tint: new T.Color((far?palette.far:palette.close)[Math.floor(R()*(far?palette.far.length:palette.close.length))])};
    (th.snow || far || (!edge&&R()<0.73) || i%3===0 ? pines : crowns).push(tree);
  }
  const d = new T.Object3D();
  function write(mesh,i,p,s,r,shade) {
    d.position.set(...p); d.scale.set(...s); d.rotation.set(...r); d.updateMatrix();
    mesh.setMatrixAt(i,d.matrix);
    if(shade) mesh.setColorAt(i,shade);
  }
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.68,1,1,7),woodlandSurface(color(th.trunk),"bark"),pines.length+crowns.length);
  [...pines,...crowns].forEach((a,i)=>write(trunks,i,[a.x,a.y+a.h*0.32,a.z],[a.h*0.055,a.h*0.64,a.h*0.055],[0,a.angle,Math.sin(a.phase)*0.025]));
  group.add(trunks);
  const canopy = new T.ConeGeometry(1,1,11,4,true);
  const pa=canopy.attributes.position;
  for(let i=0;i<pa.count;i++) {
    const y=pa.getY(i), x=pa.getX(i), z=pa.getZ(i), a=Math.atan2(z,x);
    const r=(0.5-y);
    const pin=0.76+0.31*Math.sin(a*5+y*3)+0.15*Math.sin(a*3+2);
    pa.setXYZ(i,x*(0.62+0.48*r)*pin,y-0.12*Math.cos(a*4)*r,z*(0.62+0.48*r)*pin);
  }
  canopy.computeVertexNormals();
  const tiers=4, foliage = new T.InstancedMesh(canopy,color("#ffffff",{side:T.DoubleSide}),pines.length*tiers);
  const caps = th.snow ? new T.InstancedMesh(canopy.clone(),color(frost,{side:T.DoubleSide}),pines.length*tiers) : null;
  let k=0;
  for (const a of pines) for(let j=0;j<tiers;j++) {
    const y=a.y + a.h*(0.44+j*0.155), radius=a.h*a.spread*(1-j*0.196), h=a.h*(0.5-j*0.05);
    const r=[Math.sin(a.phase+j)*0.05,a.angle+j*0.65,Math.cos(a.phase+j)*0.07];
    write(foliage,k,[a.x,y,a.z],[radius,h,radius],r,a.tint.clone().multiplyScalar(0.86+j*0.074));
    if(caps) write(caps,k,[a.x,y+h*0.11,a.z],[radius*0.76,h*0.81,radius*0.76],r);
    k++;
  }
  group.add(foliage);
  if(caps) group.add(caps);
  const crownGeo=new T.IcosahedronGeometry(1,4);
  const cpos=crownGeo.attributes.position;
  for(let i=0;i<cpos.count;i++) {
    const x=cpos.getX(i), y=cpos.getY(i), z=cpos.getZ(i);
    const lobes=1 + .096*Math.sin(10*x+7*y)*Math.sin(8*z-5*y) + .054*Math.cos(17*z+9*x)*Math.sin(13*y);
    cpos.setXYZ(i,x*lobes,y*lobes,z*lobes);
  }
  crownGeo.computeVertexNormals();
  // Round, leafy clusters rather than seven perfectly smooth green spheres.
  const normals=crownGeo.attributes.normal;
  const normal=new T.Vector3();
  for(let i=0;i<normals.count;i++){
    normal.set(normals.getX(i)*.45+cpos.getX(i)*.55,normals.getY(i)*.45+cpos.getY(i)*.55,normals.getZ(i)*.45+cpos.getZ(i)*.55).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  const oak=new T.InstancedMesh(crownGeo,woodlandSurface(color("#ffffff"),"crown"),crowns.length*7);
  k=0;
  for(const a of crowns) for(let j=0;j<7;j++) {
    const ang=a.angle+j*2.4,r=j===0?0:a.h*0.21,sz=a.h*(0.22+0.11*(j===0));
    write(oak,k++,[a.x+Math.cos(ang)*r,a.y+a.h*(0.72+0.072*Math.sin(a.phase+j*4.4)),a.z+Math.sin(ang)*r],
      [sz,sz*0.75,sz],[0,ang,0],a.tint.clone().multiplyScalar(0.9+Math.cos(j*2.2)*0.17));
  }
  group.add(oak);
}

export function foreground(level, th, group, R) {
  const beds=[];
  const wet=x=>level.water.some(([a,b])=>x>a-0.35&&x<b+0.35);
  for(let i=0;i<42;i++) {
    const x=-3+R()*33;
    if(wet(x))continue;
    const z=1.28+R()*1.08;
    beds.push({x,y:groundAt(level,x),z,scale:0.55+R()*0.64,angle:R()*pi*2,
      kind:th.snow?'stone':R()<0.18?(level.world==='meadow'?'mushroom':'stone'):'flower'});
  }
  const groups = [
    ["stem",new T.CylinderGeometry(0.013,0.022,1,5),color("#466931"),[]],
    ["petal",new T.SphereGeometry(1,8,6),color("#fff7de"),[]],
    ["pollen",new T.SphereGeometry(1,8,6),color("#dd922e"),[]],
    ["cap",new T.SphereGeometry(1,12,8,0,pi*2,0,pi/2),color("#c44830",{roughness:0.55}),[]],
    ["fleck",new T.SphereGeometry(1,7,5),color("#ffedc7"),[]],
    ["rock",new T.DodecahedronGeometry(1,0),color(th.snow?"#c9dbe6":"#95946c"),[]],
  ];
  const pieces=Object.fromEntries(groups.map(([key,,,array])=>[key,array]));
  for(const b of beds) {
    const {x,y,z,scale:s,angle:a,kind}=b;
    if(kind==="stone"){
      pieces.rock.push([[x,y+0.06,z],[0.18*s,0.10*s,0.14*s],[a,a,0]]);
    } else if(kind==="mushroom") {
      for(let j=0;j<2;j++){
        const w=s*(j===0?1:0.67), px=x+j*0.29, pz=z+0.05*j, cy=y+0.24*w;
        pieces.stem.push([[px,y+0.12*w,pz],[2*w,w*0.27,2*w],[0,0,0.08]]);
        pieces.cap.push([[px,cy,pz],[w*0.19,w*0.16,w*0.17],[0,a,0.12]]);
        for(let l=0;l<5;l++){
          const a0=a+l*2.4, r=w*(0.064+l*0.017);
          pieces.fleck.push([[px+Math.cos(a0)*r,cy+w*(0.145-l*0.007),pz+Math.sin(a0)*r],[w*0.024,w*0.012,w*0.023],[0,a0,0]]);
        }
      }
    } else {
      for(let j=0;j<3;j++){
        const px=x+0.18*j*s,pz=z+Math.sin(j*2)*0.13*s,h=(0.15+0.12*R())*s;
        pieces.stem.push([[px,y+h*0.48,pz],[s,h,s],[0,0,0.07]]);
        for(let k=0;k<5;k++) {
          const a0=a+k*pi*0.4;
          pieces.petal.push([[px+Math.cos(a0)*0.07*s,y+h,pz+Math.sin(a0)*0.07*s],[0.055*s,0.021*s,0.034*s],[0,-a0,-0.23]]);
        }
        pieces.pollen.push([[px,y+h+0.016,pz],[0.04*s,0.027*s,0.04*s],[0,0,0]]);
      }
    }
  }
  const d=new T.Object3D();
  for(const [,geo,mat,items] of groups) {
    if(!items.length){geo.dispose();mat.dispose();continue;}
    const batch=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([p,s,r],i)=>{d.position.set(...p);d.scale.set(...s);d.rotation.set(...r);d.updateMatrix();batch.setMatrixAt(i,d.matrix);});
    group.add(batch);
  }
}

export function waterfall([x0,x1,y], level, theme, group, R) {
  const z = -11.2-R()*2;
  const x = (x0+x1)/2, h = Math.min(3.3,Math.max(1.6,groundAt(level,x0-0.85)-y));
  const span = Math.min(1.8,(x1-x0)*0.63);
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{ time:{value:0} },
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float time;varying vec2 v;void main(){
      float r=sin(v.x*70.0+sin(v.y*7.0+time*2.0)*1.1)*0.23+sin(v.x*161.0)*0.1+sin(v.y*42.0+v.x*12.0+time*9.0)*0.1;
      float w=smoothstep(.15,.55,r+.2+.18*(1.0-v.y));
      float a=smoothstep(0.0,0.12,v.x)*smoothstep(0.0,.14,1.0-v.x);
      gl_FragColor=vec4(mix(vec3(.08,.51,.59),vec3(.85,.96,.93),w),a*(.74+.22*w));
      #include <colorspace_fragment>
    }`
  });
  const geo=new T.PlaneGeometry(span,h,12,12);
  const pa=geo.attributes.position;
  for(let i=0;i<pa.count;i++){
    const u=pa.getY(i)/h+.5,xx=pa.getX(i);
    pa.setXYZ(i,xx*(1.08-u*.18)+0.04*Math.sin(u*11),pa.getY(i),0.38*(1-u)**3);
  }
  const falls=new T.Mesh(geo,shader); falls.position.set(x,y+h/2,z); group.add(falls);
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),color("#ffffff",{flatShading:true}),13);
  const slate=new T.Color(theme.rock).lerp(new T.Color(level.world==="snow"?"#a8b7c8":"#6c7062"),.58);
  const mossTone=new T.Color(level.world==="snow"?"#dcecff":"#8c9b58"), rockTint=new T.Color();
  const d=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const left=i%2===0;
    const px=x+((left?-1:1)*(span/2+R()*0.48));
    d.position.set(i>=10?x+(i-11)*span*0.28:px,y+h*(i>=10?0.98:0.08+(i%5)*0.2),z-0.35-R()*0.55);
    d.scale.set(0.42+R()*0.43,0.34+R()*0.58,0.59+R()*0.41);
    d.rotation.set(R()*pi,R()*pi,R()*pi);
    d.updateMatrix();rocks.setMatrixAt(i,d.matrix);
    rockTint.copy(slate).lerp(mossTone,i>=10?.38:(i%4)*.073).multiplyScalar(.87+(i%5)*.045);
    rocks.setColorAt(i,rockTint);
  }
  group.add(rocks);
  const foam=new T.InstancedMesh(new T.SphereGeometry(1,8,5),color("#e7f7ec",{transparent:true,opacity:0.58,depthWrite:false,emissive:"#92d0cc",emissiveIntensity:0.18}),18);
  foam.frustumCulled=false;
  group.add(foam);
  // Off the rail plane: the flow turns the wheel of a small riverside mill.
  let wheel;
  if(level.world!=="snow"){
    const yard=new T.Group();yard.position.set(x-span*.52,y,z+1.3);
    group.add(yard);
    const plank=color("#9a5c3b"), lightWood=color("#d9a16a"),
      darkWood=color("#624638"), stone=color("#a78572"), lamp=color("#ffcc82",{emissive:"#f6a746",emissiveIntensity:.47});
    const box=new T.BoxGeometry(1,1,1);
    const piece=(parent,g,m,x,y,z,w=1,h=1,d=1)=>{
      const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
    };
    piece(yard,box,stone,-.82,.38,0,1.08,.72,.74);
    piece(yard,box,plank,-.82,1.23,0,1.02,1.10,.74);
    const roof=new T.ConeGeometry(.78,.51,4);
    piece(yard,roof,darkWood,-.82,1.93,0,1,1,.92).rotation.y=pi/4;
    piece(yard,box,lightWood,-.82,1.18,.386,.46,.49,.082);
    piece(yard,box,lamp,-.82,1.18,.437,.34,.36,.065);
    piece(yard,box,darkWood,-.82,1.18,.471,.039,.41,.035);
    wheel=new T.Group();wheel.name="river-post-waterwheel";wheel.position.set(-.05,.74,.54);yard.add(wheel);
    const rim=new T.TorusGeometry(.64,.042,6,40);
    for(const z of [-.11,.11])piece(wheel,rim,darkWood,0,0,z);
    for(let i=0;i<11;i++){
      const a=i/11*pi*2,x=Math.sin(a),y=Math.cos(a);
      piece(wheel,box,lightWood,x*.63,y*.63,0,.24,.14,.31).rotation.z=-a;
      piece(wheel,box,plank,x*.315,y*.315,.082,.08,.61,.075).rotation.z=-a;
    }
    const axle=new T.CylinderGeometry(.095,.095,.35,12).rotateX(pi/2);
    piece(wheel,axle,stone,0,0,0);
  }
  return (time,calm)=>{
    if(wheel)wheel.rotation.z=-time*calm*.48;
    shader.uniforms.time.value=time*calm;
    for(let i=0;i<foam.count;i++){
      const phase=(i/foam.count+time*0.49*calm)%1;
      const u=Math.sin(i*4.1)*span*0.54;
      d.position.set(x+u*(0.7+phase*0.8),y+0.02+Math.sin(phase*pi)*0.095,z+0.29+phase*1.78);
      d.scale.set(0.045+phase*0.1,0.026,0.072+phase*0.065);
      d.rotation.set(0,0,0);
      d.updateMatrix();foam.setMatrixAt(i,d.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  };
}
