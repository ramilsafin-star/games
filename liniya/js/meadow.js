// Отдельные планы Солнечной опушки. Весь пейзаж за пределами физических объектов.
import { ellipse, TAU } from "./art.js?v=c801a85e-meadow2";
import { rng } from "./geom.js?v=c801a85e";

function oval(c,x,y,rx,ry,col,angle=0) {
  c.fillStyle=col; ellipse(c,x,y,rx,ry,angle); c.fill();
}
function gradient(c,x,y,r,colors) {
  const g=c.createRadialGradient(x-r*.32,y-r*.31,0,x,y,r);
  colors.forEach(([n,col])=>g.addColorStop(n,col)); return g;
}
function cloud(c,x,y,r,alpha,seed) {
  const q=rng(seed);
  c.save();
  c.globalAlpha=alpha;
  for(let i=0;i<8;i++){
    const xx=x+(i-3.5)*r*.48, yy=y-q()*r*.75, rr=r*(.43+.58*q());
    const g=gradient(c,xx,yy,rr,[[0,"#fff9f3"],[.56,"rgba(244,219,255,.82)"],[1,"rgba(225,183,250,0)"]]);
    oval(c,xx,yy,rr,rr,g);
  }
  c.restore();
}
export function sky(c,w,h,foot) {
  const g=c.createLinearGradient(0,0,0,h);
  [[0,"#7852ca"],[.27,"#a97ce1"],[.54,"#e2b9f4"],[.77,"#f8daf2"],[1,"#fde6cf"]].forEach(([a,x])=>g.addColorStop(a,x));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  const x=w*.67, y=Math.min(h*.45,foot*.55), r=Math.max(w*.66,h*.63);
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,"rgba(255,244,218,.75)");light.addColorStop(.24,"rgba(255,241,222,.26)");light.addColorStop(1,"rgba(255,236,242,0)");
  c.fillStyle=light;c.fillRect(0,0,w,h);
  const s=Math.max(.56,Math.min(w/1040,h/670));
  [[.09,.21,42,.61],[.39,.19,31,.54],[.74,.19,53,.60],[.92,.34,65,.56],[.19,.47,66,.66],[.67,.52,75,.49],[.43,.68,83,.75]].forEach(([x,y,r,a],i)=>
    cloud(c,x*w,y*h,r*s,a,123+i));
  const q=rng(1237);
  for(let i=0;i<45;i++) oval(c,q()*w,q()*h*.73,(.5+q()*1.7)*s,(.5+q()*1.4)*s,"rgba(255,245,251,.23)");
}

function bridge(c,x,y,s,flip) {
  c.save(); c.translate(x,y); c.scale(flip*s,s); c.globalAlpha=.42;
  c.lineCap="round";
  const deck=c.createLinearGradient(0,-95,0,132);
  deck.addColorStop(0,"#aa77ce"); deck.addColorStop(.22,"#a686cf"); deck.addColorStop(1,"rgba(184,147,213,0)");
  c.strokeStyle=deck; c.lineWidth=21;
  c.beginPath();c.moveTo(-137,-31);c.lineTo(156,-86);c.stroke();
  for(let i=0;i<3;i++){
    const px=-101+i*105, py=-45-i*19;
    c.lineWidth=15;
    c.beginPath();c.moveTo(px-42,182);c.lineTo(px-42,py+58);
    c.bezierCurveTo(px-42,py+5,px+42,py-17,px+42,py+40);
    c.lineTo(px+42,181);c.stroke();
  }
  c.strokeStyle="#f1bbef";c.lineWidth=5;c.beginPath();c.moveTo(-139,-39);c.lineTo(156,-94);c.stroke();
  c.restore();
}

function cherry(c,x,y,s,seed,alpha) {
  const q=rng(seed);
  c.save(); c.translate(x,y); c.scale(s,s); c.globalAlpha=alpha;
  const bark=c.createLinearGradient(-18,0,15,0);
  bark.addColorStop(0,"#b7759c");bark.addColorStop(.42,"#7f4e7e");bark.addColorStop(1,"#51375f");
  c.strokeStyle=bark;c.lineCap="round";c.lineWidth=24;
  c.beginPath();c.moveTo(6,-3);c.bezierCurveTo(-8,-37,25,-61,14,-109);c.stroke();
  c.lineWidth=13;
  c.beginPath();c.moveTo(10,-48);c.quadraticCurveTo(-9,-70,-44,-92);c.moveTo(17,-64);c.quadraticCurveTo(32,-87,53,-94);c.stroke();
  const crowns=[[-63,-98,38],[58,-111,41],[-40,-124,49],[29,-141,50],[-6,-154,46],[-6,-114,51],[51,-134,28]];
  for(const [x,y,r] of crowns){
    oval(c,x,y,r,r*.75,gradient(c,x,y,r,[[0,"#ffd8fd"],[.37,"#f794e4"],[.73,"#c364bd"],[1,"#734489"]]),-.12);
    for(let i=0;i<13;i++){
      const a=q()*TAU,d=q()*r*.85, rr=4+q()*10;
      oval(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.65,rr,rr*.44,i%3?"rgba(255,194,249,.4)":"rgba(251,229,255,.6)",q()*3);
    }
  }
  c.restore();
}

function cliff(c,x,y,s,seed,distant) {
  const q=rng(seed), r=84, h=185;
  c.save();c.translate(x,y);c.scale(s,s);
  const side=c.createLinearGradient(-100,-5,83,60);
  side.addColorStop(0,distant?"#c193d1":"#deb2cb");side.addColorStop(.34,distant?"#a980c4":"#9d6899");
  side.addColorStop(.66,distant?"#a17fc2":"#82558c");side.addColorStop(1,distant?"#9c7bc8":"#583d77");
  c.beginPath(); c.moveTo(-r,0); c.quadraticCurveTo(2,-13,r,-3);
  c.lineTo(72,40);c.lineTo(56,73);c.lineTo(39,112);c.lineTo(37,148);
  c.lineTo(2,h);c.lineTo(-38,161);c.lineTo(-49,124);c.lineTo(-72,93);c.lineTo(-73,56);c.closePath();
  c.fillStyle=side;c.fill();c.save();c.clip();
  const fade=c.createLinearGradient(0,42,0,h);
  fade.addColorStop(0,"rgba(231,188,241,0)");fade.addColorStop(1,"rgba(249,202,245,.78)");
  for(let i=0;i<12;i++){
    const xx=-r+q()*2*r, yy=4+q()*36, end=50+q()*h;
    c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+8,yy+40);c.lineTo(xx*.72-3,end);c.lineTo(xx*.67+12,end-21);
    c.lineTo(xx+(q()-.5)*24,yy);c.closePath();c.fillStyle=i%3?"rgba(75,41,98,.19)":"rgba(255,204,238,.36)";c.fill();
  }
  for(let i=0;i<9;i++){
    const xx=-r+q()*1.6*r, yy=q()*h, l=12+q()*50;
    c.strokeStyle=i%2?"rgba(255,204,227,.31)":"rgba(88,50,109,.42)";c.lineWidth=1.5+q()*3;
    c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+l*.55,yy+q()*8);c.lineTo(xx+l,yy-3);c.stroke();
  }
  c.fillStyle=fade;c.fillRect(-r,0,r*2,h);
  c.restore();
  const grass=c.createLinearGradient(0,-18,0,22);
  grass.addColorStop(0,distant?"#d2d997":"#e6f67d");grass.addColorStop(.42,distant?"#a9b775":"#9cdb4e");grass.addColorStop(1,distant?"#899c78":"#489b60");
  c.fillStyle=grass;
  c.beginPath();c.moveTo(-r-4,2);
  c.bezierCurveTo(-r-16,-11,r-14,-22,r+5,-6);
  for(let i=14;i>=0;i--){
    const x=-r+i*12;
    c.quadraticCurveTo(x+2,9+q()*19,x-7,1+q()*8);
  }
  c.closePath();c.fill();
  for(let i=0;i<46;i++){
    const xx=(q()-.5)*1.95*r, yy=-5+q()*7-5*(xx/r);
    oval(c,xx,yy,1.3+q()*3,1,q()>.25?"rgba(246,255,170,.39)":"rgba(84,131,56,.32)",-.25);
  }
  c.restore();
}

export function terraces(c,w,h,foot) {
  const s=Math.max(.48,Math.min(w/980,h/655));
  const base=foot-81*s;
  c.save();
  bridge(c,w*.14,base-158*s,.87*s,1);bridge(c,w*.835,base-205*s,.96*s,-1);
  c.globalAlpha=.64;
  cliff(c,w*.31,base-66*s,.50*s,65,true);cliff(c,w*.68,base-91*s,.50*s,766,true);
  cliff(c,w*.22,base-130*s,.67*s,211,true);cliff(c,w*.77,base-156*s,.70*s,241,true);
  c.globalAlpha=.91;
  cliff(c,w*.047,base-55*s,1.28*s,42,false);cliff(c,w*.951,base-81*s,1.34*s,802,false);
  cherry(c,w*.005,base-58*s,.87*s,32,.92);cherry(c,w*.964,base-78*s,.97*s,22,.95);
  for(const [x,y,rr,a,i] of [[.14,base+53*s,66,.53,5],[.44,base+73*s,86,.52,7],[.81,base+48*s,76,.56,10]]) cloud(c,x*w,y,rr*s,a,i);
  c.restore();
}

// Дальний план: деревянный подъёмник и звезда над островом.
// Ни эти украшения, ни движение груза не участвуют в столкновениях.
function meadowLandmarks(c,w,base,s,t,still) {
  const sway=still?0:Math.sin(t*1.35)*.12;
  c.save();
  c.translate(w*.918,base-86*s); c.scale(s,s); c.globalAlpha=.78;
  const wood=c.createLinearGradient(-18,0,45,0);
  wood.addColorStop(0,"#a67669"); wood.addColorStop(.4,"#e3ac72"); wood.addColorStop(1,"#a05f5c");
  c.lineJoin="round"; c.lineCap="round";
  function beam(a,b,weight) {
    c.beginPath(); c.moveTo(...a); c.lineTo(...b);
    c.strokeStyle="#74526f"; c.lineWidth=weight+3; c.stroke();
    c.strokeStyle=wood; c.lineWidth=weight; c.stroke();
    c.beginPath(); c.moveTo(a[0]-1.5,a[1]-1.5); c.lineTo(b[0]-1.5,b[1]-1.5);
    c.strokeStyle="rgba(255,215,156,.67)"; c.lineWidth=2; c.stroke();
  }
  beam([35,0],[34,-105],10);
  beam([9,-2],[34,-74],7);
  beam([34,-61],[-5,-94],7);
  beam([-49,-86],[40,-106],11);
  oval(c,34,-101,3,3,"#ffe2a5");
  oval(c,-43,-87,2.4,2.4,"#ffe2a5");
  c.save(); c.translate(-42,-85); c.rotate(sway);
  c.beginPath(); c.moveTo(0,0); c.lineTo(0,38); c.strokeStyle="#754d67"; c.lineWidth=2; c.stroke();
  const stone=gradient(c,0,40,13,[[0,"#f7d8b8"],[.58,"#bb978a"],[1,"#826279"]]);
  oval(c,0,45,13,12,stone,.23); oval(c,-4,40,3.8,1.8,"rgba(255,231,192,.65)",-.4);
  c.restore(); c.restore();
  const bob=still?0:3*Math.sin(t*1.7);
  c.save(); c.translate(w*.227,base-151*s+bob*s); c.scale(s*.84,s*.84); c.globalAlpha=.76;
  const halo=gradient(c,0,0,36,[[0,"rgba(255,248,172,.55)"],[1,"rgba(255,223,126,0)"]]);
  oval(c,0,0,36,32,halo);
  const gold=c.createLinearGradient(0,-14,0,12);
  gold.addColorStop(0,"#fff9bd"); gold.addColorStop(.45,"#ffd77b"); gold.addColorStop(1,"#e9ad69");
  c.beginPath();
  for(let i=0;i<10;i++){
    const a=-Math.PI*.5+i*Math.PI*.2,r=i%2?7.3:15;
    if(i===0)c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    else c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.closePath(); c.fillStyle=gold; c.fill();
  c.lineWidth=1.5; c.strokeStyle="rgba(255,252,205,.85)"; c.stroke(); c.restore();
}

export function cascades(c,w,h,foot,t,still,detail) {
  const s=Math.max(.48,Math.min(w/980,h/655)), base=foot-81*s;
  meadowLandmarks(c,w,base,s,t,still);
  for(const [x,offset,flip,phase] of [[.108,-53,1,1],[.892,-78,-1,3]]){
    c.save();c.translate(x*w,base+offset*s);c.scale(s*flip,s);
    const g=c.createLinearGradient(-11,0,18,0);
    g.addColorStop(0,"rgba(119,204,236,.18)");g.addColorStop(.31,"rgba(186,239,254,.78)");g.addColorStop(.60,"#ecfbff");g.addColorStop(1,"rgba(110,178,231,.18)");
    c.beginPath(); c.moveTo(-13,0);c.bezierCurveTo(-17,11,-16,60,-22,103);
    c.quadraticCurveTo(-4,112,16,104);c.bezierCurveTo(10,69,14,24,17,0);c.closePath();c.fillStyle=g;c.fill();
    c.save();c.clip();c.lineCap="round";
    for(let i=0;i<(detail?9:5);i++){
      const y=((still?0:t*57)+i*17+phase*23)%113;
      c.strokeStyle=i%3===0?"rgba(120,184,239,.67)":"rgba(255,255,255,.76)";
      c.lineWidth=i%3===0?2:1+.45*(i%4);
      const xx=-9+(i*7%22);c.beginPath();c.moveTo(xx,y-16);c.quadraticCurveTo(xx-1,y,xx-2,y+22);c.stroke();
    }
    c.restore();
    for(let i=0;i<6;i++) {
      const k=((still?0:t*.42)+i*.17)%1; const rad=6+k*17;
      oval(c,(i%3-1)*11,106-k*16,rad,rad*.4,`rgba(246,240,255,${(1-k)*.22})`);
    }
    c.restore();
  }
}

export function meadowFlowers(c,w,h,foot,t,still,detail) {
  const s=Math.max(.48,Math.min(w/980,h/655));
  const q=rng(914);
  for(const side of [-1,1]){
    for (let i=0;i<(detail?8:4);i++){
      const x=side<0 ? q()*w*.125 : w-q()*w*.125, y=foot+s*(32+q()*84);
      if(y>h+23*s) continue;
      const r=(7+q()*13)*s, lean=Math.sin((still?0:t)*1.1+i)*r*.21;
      c.strokeStyle=i%2?"#458733":"#36773b";c.lineWidth=3*s;c.lineCap="round";
      c.beginPath();c.moveTo(x,y+r*2);c.quadraticCurveTo(x-lean,y+r*.5,x+lean,y);c.stroke();
      oval(c,x-r*.3,y+r,r*.61,r*.21,"#75a842",.47);
      oval(c,x+r*.35,y+r*1.35,r*.61,r*.23,"#60993f",-.52);
      const g=gradient(c,x+lean,y,r,[[0,"#f1acff"],[.55,i%2?"#dd72ea":"#ba71ef"],[1,"#8d47be"]]);
      for(let j=0;j<5;j++){
        const a=j*TAU/5+i;oval(c,x+lean+Math.cos(a)*r*.66,y+Math.sin(a)*r*.66,r*.65,r*.40,g,a);
      }
      oval(c,x+lean,y,r*.33,r*.29,"#ffda57");
    }
  }
}
