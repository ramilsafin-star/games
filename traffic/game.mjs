import {blockers,dailyPuzzle,directions,levels} from './puzzle.mjs';
import {TrafficScene,paints,worlds} from './scene.mjs';

const $ = id => document.getElementById(id);
const saveKey='bibika-traffic-v1';
let saved;
try { saved=JSON.parse(localStorage.getItem(saveKey)); } catch {}
const isIndex = n => Number.isInteger(n) && n>=0 && n<levels.length;
const wins=new Set(Array.isArray(saved?.wins) ? saved.wins.filter(isIndex) : []);
let current=isIndex(saved?.current) ? saved.current : 0;
let daily, dailyWon=saved?.dailyWon;
let muted=saved?.muted===true, audio, level, cars, cones, moving=false, revision=0, scene;
const victory=$('victory'), board=$('board'), status=$('board-status');
const marks={free:'#c9ff6e',blocked:'#ff6870',obstacle:'#ffc96a'};
const stickers=[['🌞','Солнышко'],['🐞','Божья коровка'],['🌈','Радуга'],['🦋','Бабочка'],['🛠️','Инструменты'],['⛵','Парусник'],['⚓','Якорь'],['🏮','Фонарик'],['🎈','Воздушный шар'],['🎡','Колесо обозрения']];
if (location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean).length) $('portal-link').hidden=false;

function save() {
  try { localStorage.setItem(saveKey,JSON.stringify({current,wins:[...wins],muted,dailyWon})); } catch {}
}

function chime(notes) {
  if (muted) return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ||= new Audio();
    if (audio.state==='suspended') audio.resume().catch(()=>{});
    for (const [i,f] of notes.entries()) {
      const o=audio.createOscillator(), gain=audio.createGain(), start=audio.currentTime+i*.088;
      o.type='sine';o.frequency.value=f;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.085,start+.023);
      gain.gain.exponentialRampToValueAtTime(.001,start+.21);
      o.connect(gain);gain.connect(audio.destination);
      o.start(start);o.stop(start+.22);
    }
  } catch {}
}

function speak(words) {
  if(muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const voice=new SpeechSynthesisUtterance(words);
  voice.lang='ru-RU';voice.rate=.9;
  const russian=window.speechSynthesis.getVoices().find(v=>v.lang.startsWith('ru'));
  if(russian) voice.voice=russian;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(voice);
}
function guide() {
  if(!level.guided) return;
  const next=cars.find(car=>!blockers(car,cars,cones,level.size).length);
  if(next) scene?.mark(next.id,marks.free,Infinity);
}
function setStatus(message) {
  if(status.textContent!==message) status.textContent=message;
}
function nameOf(car) {
  if(car.service) return 'Ремонтная машина';
  return paints[car.color][0]+(car.length===2 ? ' грузовая машина' : ' машина');
}
function updateBoard() {
  const count=level.cars.length-cars.length;
  $('counter').textContent=count+' из '+level.cars.length;
  $('progress').value=count;
  $('progress').max=level.cars.length;
  $('hint').disabled=!cars.length || moving;
}
function setupCarList() {
  $('car-list').replaceChildren(...level.cars.map(car => {
    const button=document.createElement('button');
    button.type='button';button.dataset.car=car.id;
    button.textContent=nameOf(car)+' '+car.id+' · '+directions[car.dir][2];
    button.addEventListener('click',()=>select(car.id));
    return button;
  }));
}
function showLevels() {
  for (const [i,b] of [...$('level-list').children].entries()) {
    b.setAttribute('aria-current',String(!daily && i===current));
    b.dataset.won=String(wins.has(i));
    b.textContent=wins.has(i)?stickers[i][0]:String(i+1);
    b.setAttribute('aria-label',(i+1)+'. '+levels[i].name+(wins.has(i)?', пройден':''));
  }
  const now=new Date();
  const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
  const label=now.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
  $('daily').textContent='Пробка дня · '+label+(dailyWon===day?' ✓':'');
  $('daily').setAttribute('aria-current',String(!!daily));
}
function load(index, challenge=null) {
  revision++;
  daily=challenge;current=index;level=daily||levels[index];cars=[...level.cars];cones=[...level.cones];moving=false;
  if(victory.open) victory.close();
  scene?.setLevel(level);
  $('world-chip').textContent=worlds[level.world].name;
  $('level-index').textContent=daily?'ЕЖЕДНЕВНЫЙ ЗАЕЗД':'УРОВЕНЬ '+String(index+1).padStart(2,'0')+' / '+String(levels.length).padStart(2,'0');
  $('level-name').textContent=level.name;
  $('level-desc').textContent=cones.length
    ? 'Оранжевая ремонтная машина уберёт ограждения, когда выедет.'
    : level.guided ? (current===0?'Помоги трём машинкам добраться домой.':'Ещё пять машинок хотят домой.')
    : daily ? 'Каждый день новая расстановка. Освободи все 15 машин.' : index ? 'Найди свободные выезды и выпусти все машины.' : 'Стрелка показывает направление. Нажми на машину со свободным выездом.';
  setStatus(level.guided?'Нажми на машинку с зелёной дорожкой.':cones.length ? 'Освободи выезд ремонтной машине.' : 'Нажми на машину, у которой свободен выезд.');
  setupCarList();showLevels();updateBoard();guide();save();
}
function finish() {
  if(daily) dailyWon=daily.day;
  else wins.add(current);
  save();showLevels();
  chime([392,523,659,784]);
  setStatus('Дорога свободна!');
  const [icon,name]=daily?['🌟','Звезда дня']:stickers[current];
  $('sticker').textContent=icon;
  $('result').textContent='Твоя наклейка «'+name+'»!';
  if(level.guided) speak('Ура! Твоя наклейка — '+name+'!');
  $('next').textContent=daily?'К основным уровням':'Дальше ▶';
  $('next').hidden=!daily && current===levels.length-1;
  victory.showModal();
}
async function select(id) {
  if(moving || !cars.length) return;
  const car=cars.find(other=>other.id===id);
  if(!car) return;
  const blocked=blockers(car,cars,cones,level.size);
  if(blocked.length) {
    scene?.mark(id,marks.blocked,800);
    for(const item of blocked) scene?.mark(item.id,marks.obstacle,1200);
    setStatus(blocked.some(item=>!item.dir) ? 'На пути ограждение. Сначала выпусти ремонтную машину.' : 'Путь занят. Выпусти машину впереди.');
    if(level.guided){guide();speak('Попробуй машинку с зелёной дорожкой.');}
    chime([198,164]);
    return;
  }
  const token=revision;
  moving=true;
  const button=$('car-list').querySelector('[data-car="'+id+'"]');
  button.disabled=true;
  $('hint').disabled=true;
  chime([320,475]);
  if(scene) await scene.depart(car);
  if(token!==revision) return;
  cars=cars.filter(other=>other!==car);
  if(car.service && cones.length) {
    scene?.clearCones(cones);cones=[];
    setStatus('Бригада убрала ограждения.');
    chime([440,660,880]);
  } else {
    setStatus(cars.length===1 ? 'Осталась одна машина!' : 'Выезд свободен. Кого выпустим дальше?');
  }
  moving=false;updateBoard();
  if(!cars.length) finish();
  else if(level.guided){guide();setStatus('А теперь — следующая машинка!');}
}
function hint() {
  if(moving || !cars.length) return;
  const car=cars.find(other=>!blockers(other,cars,cones,level.size).length);
  if(!car) return;
  scene?.mark(car.id,marks.free,level.guided?Infinity:2500);
  setStatus('Свободный выезд: '+nameOf(car).toLowerCase()+'.');
  speak(car.service?'Нажми на ремонтную машину.':'Нажми на машину с зелёной дорожкой.');
  if(!scene){
    $('car-access').open=true;
    $('car-list').querySelector('[data-car="'+car.id+'"]').focus();
  }
  chime([540,640]);
}
for(const [i] of levels.entries()) {
  const button=document.createElement('button');
  button.type='button';button.textContent=String(i+1);
  button.addEventListener('click',()=>load(i));
  $('level-list').append(button);
}
try {
  scene=new TrafficScene(board,select);
} catch(error) {
  console.warn('WebGL',error);
  board.hidden=true;$('rotate').hidden=true;$('scene-error').hidden=false;
  $('car-access').open=true;
}
function syncSound() {
  $('sound').setAttribute('aria-pressed',String(muted));
  $('sound').setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
  $('sound-state').textContent=muted?'выкл.':'вкл.';
}
$('sound').addEventListener('click',()=>{muted=!muted;window.speechSynthesis?.cancel();syncSound();save();chime([540]);});
$('rotate').addEventListener('click',()=>scene?.rotate());
$('daily').addEventListener('click',()=>load(current,dailyPuzzle(new Date())));
$('reset').addEventListener('click',()=>load(current,daily));
$('next').addEventListener('click',()=>load(daily?current:Math.min(current+1,levels.length-1)));
$('again').addEventListener('click',()=>load(current,daily));
$('hint').addEventListener('click',hint);
victory.addEventListener('cancel',e=>e.preventDefault());
syncSound();load(current);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
