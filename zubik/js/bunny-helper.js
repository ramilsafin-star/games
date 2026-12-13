import * as T from "../vendor/three/three.module.min.js?v=f7fda9ed";

// A curved plush ear, including the satin lining, follows a single centerline.
function lopEar(side) {
  const q = side < 0 ?
    [[0,-.055,0],[.035,.13,.021],[.160,.229,.046],[.296,.151,.072],[.352,-.082,.091]] :
    [[0,-.04,0],[.059,.150,-.017],[.162,.333,.002],[.287,.300,.055],[.374,.116,.111]];
  const path = new T.CatmullRomCurve3(q.map(([x,y,z]) => new T.Vector3(side*x,y,z)));
  function piece(inner) {
    const geo = new T.SphereGeometry(1,24,24), attr = geo.attributes.position;
    for (let i=0; i<attr.count; i++) {
      const along = (attr.getY(i)+1)*.5;
      const t = inner ? .17 + along*.73 : along;
      const at = path.getPoint(t), axis = path.getTangent(t);
      const across = new T.Vector3(axis.y,-axis.x,0).normalize();
      const f = attr.getX(i)*(inner ? .083 : .115);
      at.addScaledVector(across,f);
      at.z += attr.getZ(i)*(inner ? .024 : .078) + (inner ? .058+.011*Math.sin(Math.PI*along) : 0);
      attr.setXYZ(i,at.x,at.y,at.z);
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  return [piece(false),piece(true)];
}

// A plush clinic mascot outside the treatment and photo areas.
export function makeBunnyHelper(scene) {
  const root=new T.Group();scene.add(root);
  const ball=new T.SphereGeometry(1,18,12);
  const mat=(color)=>new T.MeshStandardMaterial({color,roughness:.89});
  const fur=mat("#e6bc9d"), muzzle=mat("#ffead3"), pink=mat("#d98a86");
  // Neutral fiber map, built once for the toy. The actual skin/cloth colors
  // remain on the material; the lighting exposes the piled surface in motion.
  const swatch=document.createElement("canvas");swatch.width=176;swatch.height=128;
  const ctx=swatch.getContext("2d");
  let seed=70891;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle="#f1ede9";ctx.fillRect(0,0,176,128);
  for(let i=0;i<3300;i++){
    const x=rand()*176,y=rand()*128,length=1.6+rand()*2.9;
    ctx.strokeStyle=i%4?"rgba(167,152,145,.23)":"rgba(255,255,255,.55)";
    ctx.lineWidth=.50+rand()*.82;ctx.beginPath();
    ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.16+rand()*1.24,y+length*.46,x+.25+rand()*.95,y+length);ctx.stroke();
  }
  const fibers=new T.CanvasTexture(swatch);
  fibers.colorSpace=T.SRGBColorSpace;fibers.wrapS=T.RepeatWrapping;fibers.wrapT=T.RepeatWrapping;
  fibers.repeat.set(2,2);
  for(const m of [fur,muzzle,pink]){
    m.map=fibers;m.bumpMap=fibers;m.bumpScale=.046;
  }

  const scrubs=mat("#6ab6ad"), seams=mat("#488d85"), dark=mat("#513137");
  const cream=mat("#ffffed"), amber=mat("#694a35");
  function p(g,m,x,y,z,sx,sy,sz){
    const o=new T.Mesh(ball,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o);return o;
  }
  p(root,scrubs,0,.49,0,.36,.33,.23);
  p(root,seams,0,.70,.065,.30,.15,.23);
  p(root,muzzle,0,.69,.191,.116,.14,.054);
  const feet=[];
  for(const s of [-1,1]){
    feet.push(p(root,fur,s*.21,.19,.075,.172,.177,.234));
    p(root,muzzle,s*.21,.14,.191,.106,.102,.136);
  }
  const head=new T.Group();head.position.y=.95;root.add(head);
  p(head,fur,0,.059,0,.356,.328,.295);
  const ears=[], eyes=[];
  for(const s of [-1,1]){
    const ear=new T.Group();ear.position.set(s*.209,.320,-.055);head.add(ear);
    const [shell, lining] = lopEar(s);
    const outer = new T.Mesh(shell,fur), inner = new T.Mesh(lining,pink);
    outer.name = "Curved plush ear";
    inner.name = "Ear lining";
    ear.add(outer,inner);
    ears.push(ear);
    const eye=new T.Group();eye.position.set(s*.126,.126,.238);head.add(eye);
    p(eye,cream,0,0,0,.095,.102,.048);
    p(eye,amber,0,-.013,.044,.058,.068,.022);
    p(eye,dark,-s*.005,-.011,.062,.032,.044,.010);
    p(eye,cream,-.019,.025,.071,.016,.017,.007);
    eyes.push(eye);
    const browCurve = new T.QuadraticBezierCurve3(
      new T.Vector3(s*.056,.242,.216), new T.Vector3(s*.125,.288,.179), new T.Vector3(s*.205,.231,.188));
    head.add(new T.Mesh(new T.TubeGeometry(browCurve,12,.013,6,false),amber));
    p(head,pink,s*.244,-.073,.203,.075,.046,.026);
    p(head,muzzle,s*.075,-.087,.252,.129,.100,.080);
  }
  const smile=new T.Group();
  smile.position.set(0,-.146,.242);head.add(smile);
  p(smile,dark,0,-.030,0,.135,.086,.051);
  p(smile,pink,0,-.067,.044,.068,.025,.023);
  for(const side of [-1,1]) {
    const tooth=p(smile,cream,side*.039,.004,.046,.039,.037,.023);
    tooth.rotation.z=side*.09;
  }
  const mitten=new T.Group();
  mitten.position.set(.124,-.183,.097);
  p(head,pink,0,-.044,.327,.058,.033,.024);
  const arm=new T.Group();arm.position.set(.298,.554,.044);root.add(arm);
  p(root,fur,-.284,.441,.061,.126,.17,.121);
  p(arm,fur,.078,-.091,.045,.112,.156,.118);
  arm.add(mitten);
  p(mitten,muzzle,0,0,0,.100,.086,.089);
  const thumb=p(mitten,fur,-.077,.072,.032,.054,.084,.052);
  thumb.rotation.z=.17;
  for(let i=0;i<3;i++){
    const stitch=p(mitten,fur,.039-i*.033,-.027,.073,.006,.034,.010);
    stitch.rotation.z=.11+i*.09;
  }
  // The plush tooth from the cover is a small companion in the helper's paw.
  const buddy=new T.Group();
  buddy.name="Plush tooth companion";
  buddy.position.set(-.296,.438,.253);
  buddy.rotation.z=.18;
  root.add(buddy);
  const enamel=mat("#fff4e9");
  enamel.map=fibers;
  enamel.bumpMap=fibers;
  enamel.bumpScale=.028;
  p(buddy,enamel,0,.060,0,.133,.120,.071);
  p(buddy,enamel,-.065,.124,.004,.084,.071,.065);
  p(buddy,enamel,.065,.123,.006,.084,.071,.065);
  for(const side of [-1,1]){
    const rootTip=p(buddy,enamel,side*.047,-.058,.003,.054,.090,.048);
    rootTip.rotation.z=side*.18;
    p(buddy,pink,side*.076,.045,.065,.028,.013,.009);
    p(buddy,dark,side*.040,.081,.074,.011,.014,.005);
    p(buddy,cream,side*.040-.003,.086,.080,.0035,.0038,.0025);
  }
  const smilePath=new T.QuadraticBezierCurve3(new T.Vector3(-.024,.057,.075),new T.Vector3(0,.031,.087),new T.Vector3(.024,.057,.075));
  buddy.add(new T.Mesh(new T.TubeGeometry(smilePath,9,.004,5,false),dark));
  p(root,fur,-.365,.439,.297,.072,.082,.054).rotation.z=-.34;
  const bib=new T.Group();bib.position.set(.095,.529,.243);root.add(bib);
  const badgeFrame=new T.Mesh(new T.BoxGeometry(.093,.112,.014),seams);bib.add(badgeFrame);
  const badge=new T.Mesh(new T.BoxGeometry(.077,.092,.008),cream);badge.position.z=.010;bib.add(badge);
  const mark=new T.Mesh(new T.TorusGeometry(.025,.0038,6,16),scrubs);mark.position.set(.001,.012,.017);bib.add(mark);
  const seamGeo=new T.CylinderGeometry(.0025,.0025,.033,5);
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const pin=new T.Mesh(seamGeo,muzzle);pin.rotation.z=.92;
    pin.position.set(side*(.15+i*.025),.36-i*.015,.202-i*.009);root.add(pin);
  }
  const capture=new T.Vector3(), unproject=new T.Vector3();
  return {
    root,
    update(camera,t,motion,tickle){
      // Stay at the mirror's margin at any aspect. Depth placement keeps all
      // tooth hits, camera projection and the saved postcard unchanged.
      const narrow=camera.aspect<1.02;
      capture.set(narrow?.86:.82,-.62,.978);
      unproject.copy(capture).unproject(camera);
      root.position.copy(unproject);
      root.scale.setScalar(narrow?.42:.63);
      root.quaternion.copy(camera.quaternion);
      head.rotation.z=motion?Math.sin(t*1.6)*.080:0;
      for(let i=0;i<2;i++){
        ears[i].rotation.z=(i===0 ? .09 : -.075)+(motion?Math.sin(t*2.9+i)*.083:0);
        ears[i].rotation.x=motion ? Math.sin(t*2.1+i*.7)*.09 : 0;
        eyes[i].scale.y=motion&&(t+1.4)%4.8<.115?.19:1;
      }
      const hello=T.MathUtils.clamp((tickle-.05)*.89,0,1);
      const wave=motion ? Math.sin(t*3.1) : 0;
      smile.scale.set(1+.15*hello,1+.17*hello,1);
      arm.rotation.z=-.51-hello*.93-wave*.18*(.36+.64*hello);
      arm.rotation.x=-.14-hello*.27;
      mitten.rotation.z=.31-.31*hello+wave*.09;
      buddy.rotation.z=.18+(motion?Math.sin(t*2.4)*.06-tickle*.11:0);
      buddy.position.y=.438+(motion?Math.sin(t*2.4)*.011+tickle*.023:0);
    }
  };
}
