import * as T from "../vendor/three/three.module.min.js?v=855b832a";

// The little builders are scenery, not part of the build targets or saved house.
export function makeCrew(scene) {
  const globe = new T.SphereGeometry(1,16,11);
  const pill = new T.CapsuleGeometry(.08,.26,4,8);
  const block = new T.BoxGeometry(1,1,1);
  const mat = (color) => new T.MeshStandardMaterial({color,roughness:.80});
  const boots=mat("#573e37"), eyes=mat("#3a2831"), white=mat("#f7e3cf"), wood=mat("#b37d55");
  const rnd=(i)=>{const a=Math.sin(i*12.911)*43758.5453;return a-Math.floor(a);};
  function shape(g, geo, color, x,y,z,a,b,c) {
    const m=new T.Mesh(geo,color);m.position.set(x,y,z);m.scale.set(a,b,c);g.add(m);return m;
  }
  function kid(index) {
    const root=new T.Group();scene.add(root);
    const kid=new T.Group();root.add(kid);
    const skin=mat(index?"#bc805d":"#e6ae83"), hair=mat(index?"#46312e":"#794338");
    const shirt=mat(index?"#498d62":"#d89d4e"), pants=mat(index?"#4c687a":"#6570a4");
    const cap=mat(index?"#efa047":"#ae577d"),sole=mat("#b89776");
    shape(kid,globe,shirt,0,.70,0,.235,.32,.153);
    shape(kid,globe,pants,0,.48,.015,.207,.142,.147);
    const head=new T.Group();head.position.set(0,1.12,.025);kid.add(head);
    shape(head,globe,skin,0,0,0,.235,.248,.197);
    shape(head,globe,hair,0,.092,-.041,.239,.181,.207);
    shape(head,globe,skin,0,-.055,.186,.047,.044,.035);
    const smile=shape(head,globe,eyes,0,-.125,.173,.071,.036,.023);
    shape(head,globe,mat("#cb7c77"),0,-.141,.189,.044,.017,.013);
    for(const s of [-1,1]){
      shape(head,globe,skin,s*.23,-.032,-.005,.047,.066,.038);
      shape(head,globe,white,s*.085,.027,.175,.057,.067,.028);
      shape(head,globe,eyes,s*.086,.026,.198,.032,.039,.017);
      shape(head,globe,white,s*.086-.009,.044,.21,.012,.014,.006);
      shape(head,globe,mat(index?"#a9554b":"#d98476"),s*.148,-.071,.177,.045,.02,.014);
      const thigh=shape(kid,pill,pants,s*.105,.25,0,.97,.99,.96);
      thigh.rotation.z=s*.07;
      shape(kid,globe,sole,s*.107,.053,.038,.112,.045,.17);
      shape(kid,globe,boots,s*.107,.104,.040,.114,.068,.168);
    }
    for(let i=0;i<8;i++){
      const n=(i-3.5)*.045;
      const lock=shape(head,globe,hair,n,.142+rnd(i+3)*.035,.13,.06,.080,.067);
      lock.rotation.z=(n-index*.02)*3.2;
    }
    const crown=shape(head,globe,cap,0,.221,-.018,.217,.092,.218);
    crown.rotation.z=index?.17:-.18;
    const brim=shape(head,globe,cap,-.023,.196,.134,.176,.025,.146);
    brim.rotation.z=-.1;
    const arm=[];
    for(const s of [-1,1]){
      const wrist=new T.Group();wrist.position.set(s*.205,.89,0);kid.add(wrist);arm.push(wrist);
      shape(wrist,pill,shirt,s*.037,-.10,.004,.92,.75,.9);
      shape(wrist,pill,skin,s*.05,-.235,.008,.72,.56,.78);
      shape(wrist,globe,skin,s*.049,-.34,.016,.063,.071,.061);
    }
    const prop=new T.Group();prop.position.set(0,.68,.22);prop.rotation.z=index?-.20:.25;kid.add(prop);
    if(index) {
      shape(prop,block,wood,0,.005,0,.54,.27,.25);
      shape(prop,block,mat("#926245"),0,.008,.143,.44,.10,.018);
      shape(prop,block,mat("#d89955"),0,.19,0,.48,.075,.09);
    }else{
      const timber=shape(prop,block,wood,0,0,0,.94,.10,.14);
      timber.rotation.z=-.14;timber.rotation.y=.16;
      shape(prop,block,mat("#dfb07e"),0,.044,.073,.92,.024,.016);
    }
    root.traverse((o)=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});
    return {root,kid,head,smile,arm,prop};
  }
  const builders=[kid(0),kid(1)];
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let signal=0;
  return {
    builders,
    cheer(t){signal=t+.65;},
    update(stage,t,deck) {
      const room=stage==="room";
      for(let i=0;i<2;i++){
        const x=builders[i],small=t+i*.35;
        x.root.visible=!room;
        if(stage==="done"||stage==="decor"){
          x.root.position.set(i===0?-3.15:4.7,i===0?deck+.03:0,i===0?3.5:6.4);
        }else x.root.position.set(i===0?-2.95:3.85,0,i===0?6.2:7.25);
        x.root.rotation.y=i===0?.37:-.48;
        x.root.scale.setScalar(i===0?1.13:1.04);
        const happy=motion.matches?0:T.MathUtils.clamp((signal-t)/.65,0,1);
        x.kid.position.y=motion.matches?0:Math.sin(small*2.7)*.026+Math.sin((1-happy)*Math.PI)*happy*.17;
        x.head.rotation.z=motion.matches?0:Math.sin(small*1.6)*.076;
        x.arm[0].rotation.x=-.48;
        x.arm[1].rotation.x=-.52-happy*1.35;
        x.prop.visible=stage==="deck"||stage==="tree";
        x.smile.scale.y=.035+.018*happy;
      }
    },
  };
}
