import {levels,dailyPuzzle,trace,fits,ports,roadPoint,makeTrack,sampleTrack} from './puzzle.mjs?v=roads2';
import {TrafficScene,worlds} from './scene.mjs?v=roads2';

const $=id=>document.getElementById(id);
const svg=(name,attrs={})=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  return e;
};
const saveKey='bibika-traffic-roads-v1';
function read(key){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
const old=read('bibika-traffic-v1'),saved=read(saveKey);
const valid=i=>Number.isInteger(i)&&i>=0&&i<levels.length;
const wins=new Set((Array.isArray(saved.wins)?saved.wins:[]).filter(valid));
const stickersOwned=new Set([...(Array.isArray(old.wins)?old.wins:[]),...wins].filter(valid));
const stickers=['🌞','🐞','🌈','🦋','🌻','⛵','⚓','🏮','🎈','🎡'];
let current=valid(saved.current)?saved.current:0, muted=(saved.muted??old.muted)===true, dailyWon=saved.dailyWon;
let level,turns,driving,renderer,positions=new Map(),hinted=null,revision=0,audio;
function save(){try{localStorage.setItem(saveKey,JSON.stringify({current,muted,dailyWon,wins:[...wins]}));}catch{}}
function chime(notes){
  if(muted)return;
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    notes.forEach((f,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.095;
      osc.frequency.value=f;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.065,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.22);
      osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.23);
    });
  }catch{}
}
function speak(text){
  if(muted||!window.SpeechSynthesisUtterance||!window.speechSynthesis)return;
  const voice=new SpeechSynthesisUtterance(text);voice.lang='ru-RU';voice.rate=.9;
  const russian=speechSynthesis.getVoices().find(v=>v.lang.startsWith('ru'));if(russian)voice.voice=russian;
  speechSynthesis.cancel();speechSynthesis.speak(voice);
}
function showHint(id){
  hinted=id;
  for(const el of $('targets').children)el.classList.toggle('guided',el.dataset.tile===id);
  const p=positions.get(id);
  $('guide').classList.toggle('show',!!p);
  if(p){
    const [x,y]=p.center,[a,b]=p.points[1];
    $('guide').setAttribute('transform','translate('+(x+(a-x)*.58)+' '+(y+(b-y)*.58)+')');
  }
}
function project(projected){
  const overlay=$('controls');
  // Scale the previous hit areas with the canvas until the next camera projection.
  overlay.setAttribute('viewBox','0 0 '+overlay.clientWidth+' '+overlay.clientHeight);
  positions=new Map(projected.map(p=>[p.id,p]));
  for(const el of $('targets').children){
    const p=positions.get(el.dataset.tile);
    if(p)el.setAttribute('points',p.points.map(v=>v.join(',')).join(' '));
  }
  showHint(hinted);
}
function createTargets(){
  $('targets').replaceChildren(...level.tiles.filter(t=>t.movable).map(t=>{
    const el=svg('polygon',{tabindex:0,role:'button','aria-label':'Повернуть дорогу, ряд '+(t.z+1)+', столбец '+(t.x+1)});
    el.dataset.tile=t.id;
    el.addEventListener('click',()=>turn(t));
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();turn(t);}});
    return el;
  }));
}
function nextHint(){return level.tiles.find(t=>t.movable&&!fits(t,turns[t.id]));}
function turn(tile){
  if(driving || !tile.movable)return;
  turns[tile.id]++;
  renderer.rotate(tile.id,turns[tile.id]);
  chime([380+30*(turns[tile.id]%4)]);
  const result=trace(level,turns);
  if(result.complete){
    driving=true;showHint(null);$('hint').disabled=true;
    $('status').textContent='Дорога готова. Поехали!';
    $('map').classList.add('driving'); $('counter').textContent='На финише 0 из '+level.cars;
    const token=revision;
    renderer.drive(result.route,n=>{if(token===revision)$('counter').textContent='На финише '+n+' из '+level.cars;},()=>{if(token===revision)finish();});
  }else{
    showHint(level.guided?nextHint()?.id:null);
    $('status').textContent=level.guided?'Коснись дороги со стрелкой.':'Соедини гараж с клетчатым финишем.';
  }
}
function levelsMenu(){
  const nodes=levels.map((l,i)=>{
    const b=document.createElement('button');b.textContent=stickersOwned.has(i)?stickers[i]:String(i+1);
    b.setAttribute('aria-current',String(!level?.day && current===i));
    b.setAttribute('aria-label',(i+1)+'. '+l.name+(wins.has(i)?', маршрут пройден':''));
    b.onclick=()=>load(i);return b;
  });$('level-list').replaceChildren(...nodes);
  const date=new Date(),day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  $('daily').textContent='Маршрут дня · '+date.toLocaleDateString('ru-RU',{day:'numeric',month:'short'})+(dailyWon===day?' ✓':'');
}
function hideDialogs(){for(const id of ['levels-dialog','victory'])if($(id).open)$(id).close();}
function load(index,challenge){
  revision++;hideDialogs();current=index;level=challenge||levels[index];driving=false;hinted=null;
  turns=Object.fromEntries(level.tiles.map(t=>[t.id,t.initial]));
  createTargets();renderer.load(level);showHint(level.guided?nextHint()?.id:null);
  $('district').textContent=worlds[level.world].name+(level.day?'':' · '+(index+1)+' / '+levels.length);
  $('level-name').textContent=level.name;
  $('counter').textContent='Машин в колонне · '+level.cars;$('map').classList.remove('driving');
  $('status').textContent=level.guided?'Коснись дороги со стрелкой.':'Поворачивай дорогу до финиша.';
  $('hint').disabled=false;save();
}
function finish(){
  if(level.day)dailyWon=level.day;else {wins.add(current);stickersOwned.add(current);}
  save();chime([392,523,659,784]);$('sticker').textContent=level.day?'🌟':stickers[current];
  $('result').textContent='Все машинки на финише. Это твоя наклейка!';
  $('next').textContent=level.day?'К маршрутам':current===levels.length-1?'Карта маршрутов':'Дальше ▶';
  hideDialogs();$('victory').showModal();
}

// A top-down board keeps the same tiles, turns and car paths on devices without WebGL.
class FlatMap{
  constructor(){this.group=$('flat');new ResizeObserver(()=>{if(this.level)this.draw();}).observe($('controls'));}
  load(l){this.level=l;this.trip=null;this.draw();}
  point(x,z){if(this.across)[x,z]=[this.level.height-1-z,x];return [this.ox+(x+.5)*this.cell,this.oy+(z+.5)*this.cell];}
  draw(){
    const l=this.level,w=$('map').clientWidth,h=$('map').clientHeight;
    this.across=(w>=h)!==(l.width>l.height);
    const cols=this.across?l.height:l.width,rows=this.across?l.width:l.height,top=Math.max(h<450?51:65,document.querySelector('header').getBoundingClientRect().bottom+4);
    this.cell=Math.min((w-16)/cols,(h-top-8)/rows);
    this.ox=(w-cols*this.cell)/2;this.oy=top+(h-top-8-rows*this.cell)/2;
    this.group.replaceChildren();const projected=[];
    for(const t of l.tiles){
      const [x,y]=this.point(t.x,t.z),r=this.cell*.49;
      this.group.append(svg('rect',{x:x-r,y:y-r,width:r*2,height:r*2,rx:r*.13,fill:'#c4df99',stroke:'#76ab78'}));
      const sides=ports(t,turns[t.id]||0), ends=t.kind==='road'?sides:[null,sides[0]];
      const path=Array.from({length:19},(_,i)=>{const [a,b]=roadPoint(ends,i/18);return (i?'L':'M')+this.point(t.x+a,t.z+b).join(' ');}).join(' ');
      for(const [color,width,dash] of [['#efcb8d',.62,0],['#435365',.55,0],['#fff1c8',.025,this.cell*.13]]){
        const p=svg('path',{d:path,stroke:color,'stroke-width':this.cell*width,fill:'none'});if(dash)p.setAttribute('stroke-dasharray',dash);this.group.append(p);
      }
      if(t.kind==='finish'){const e=svg('text',{x,y:y+4,'text-anchor':'middle','font-size':r*.85});e.textContent='🏁';this.group.append(e);}
      projected.push({id:t.id,center:[x,y],points:[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>[x+a,y+b])});
    }
    const start=l.tiles[0],[x,y]=this.point(start.x,start.z);
    this.cars=Array.from({length:l.cars},(_,i)=>{
      const car=svg('text',{x:x+(i%3-1)*this.cell*.19,y:y+Math.floor(i/3)*this.cell*.18,'text-anchor':'middle','font-size':this.cell*.24});
      car.textContent=['🚕','🚗','🚙','🚐','🚘'][i];this.group.append(car);return car;
    });project(projected);
  }
  rotate(){this.draw();}
  drive(route,arrive,done){
    const track=makeTrack(route),end=track.at(-1).d,now=performance.now()+220,token={};
    this.trip=token;let arrived=0;
    const frame=time=>{
      if(this.trip!==token)return;
      for(const [i,car] of this.cars.entries()){
        const d=(time-now)/1000*(matchMedia('(prefers-reduced-motion: reduce)').matches?7:1.55)-i*.61;
        if(d<0)continue;
        if(d>=end){car.style.display='none';if(i>=arrived){arrived=i+1;arrive(arrived);}continue;}
        const p=sampleTrack(track,d),[x,y]=this.point(p.x,p.z);car.setAttribute('x',x);car.setAttribute('y',y);
      }
      if(arrived===this.cars.length){this.trip=null;done();}else requestAnimationFrame(frame);
    };requestAnimationFrame(frame);
  }
}

try{renderer=new TrafficScene($('board'),project);}
catch{ $('board').hidden=true;renderer=new FlatMap();}
// Use the adjacent catalog in a portal build. Standalone launches link to the public portal.
if(new URL('.',location.href).pathname.endsWith('/traffic/')){
  for(const link of document.querySelectorAll('a.portal-link'))link.href='../';
}
function syncSound(){$('sound').textContent=muted?'♫ Звук выкл.':'♫ Звук вкл.';$('sound').setAttribute('aria-pressed',String(muted));$('sound').setAttribute('aria-label',muted?'Включить звук':'Выключить звук');}
$('sound').onclick=()=>{muted=!muted;window.speechSynthesis?.cancel();syncSound();save();chime([540]);};
$('hint').onclick=()=>{
  const t=nextHint();if(!t||driving)return;showHint(t.id);$('status').textContent='Поверни подсвеченный участок.';speak('Коснись дороги со стрелкой.');
};
$('menu').onclick=()=>{levelsMenu();$('levels-dialog').showModal();};
$('close').onclick=()=>$('levels-dialog').close();
$('daily').onclick=()=>load(current,dailyPuzzle(new Date()));
$('reset').onclick=()=>load(current,level.day?level:null);
$('again').onclick=()=>load(current,level.day?level:null);
$('next').onclick=()=>{
  if(level.day){load(current);return;}
  if(current<levels.length-1){load(current+1);return;}
  load(current);levelsMenu();$('levels-dialog').showModal();
};
$('victory').addEventListener('cancel',e=>e.preventDefault());
if(document.fullscreenEnabled){
  $('full').hidden=false;
  $('full').onclick=()=>{(document.fullscreenElement?document.exitFullscreen():$('map').requestFullscreen()).catch(()=>{});};
  document.addEventListener('fullscreenchange',()=>{const text=document.fullscreenElement?'Выйти из полного экрана':'На весь экран';$('full').textContent=text;$('full').title=text;$('full').setAttribute('aria-label',text);});
}
syncSound();load(current);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
