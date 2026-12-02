// North, east, south, west in map coordinates. A positive turn is clockwise.
export const steps = [[0,-1],[1,0],[0,1],[-1,0]];
export const opposite = side => (side+2)%4;
const key = (x,z) => x+','+z;
const sideTo = (a,b) => steps.findIndex(([dx,dz])=>a.x+dx===b.x && a.z+dz===b.z);
export function ports(tile,turn=0) {
  return tile.sides.map(side=>(side+turn)%4);
}
export function fits(tile,turn) {
  return ports(tile,turn).every(side=>tile.sides.includes(side));
}

function makeLevel(name,world,cars,coords,changes,guided=false) {
  const tiles=coords.map(([x,z])=>({x,z,id:key(x,z)}));
  for(const [i,tile] of tiles.entries()) {
    tile.sides=[tiles[i-1],tiles[i+1]].filter(Boolean).map(n=>sideTo(tile,n));
    if(tile.sides.includes(-1)) throw Error('Разрыв в маршруте '+name);
    tile.kind=i===0?'start':i===tiles.length-1?'finish':'road';
    tile.movable=tile.kind==='road' && (!guided || changes.some(([j])=>i===j));
    tile.initial=changes.find(([j])=>i===j)?.[1]||0;
  }
  if(new Set(tiles.map(t=>t.id)).size!==tiles.length) throw Error('Повтор клетки '+name);
  return {name,world,cars,guided,tiles,width:1+Math.max(...tiles.map(t=>t.x)),height:1+Math.max(...tiles.map(t=>t.z))};
}

const layouts=[
  ['Домой к солнышку','city',3,'03 02 12 11 10',[[2,3]]],
  ['Поворот у клумбы','city',3,'04 03 13 12 02 01 00',[[2,3],[4,3]]],
  ['Вдоль бульвара','city',3,'04 03 13 14 24 23 22 12 11 10',[[2,2],[4,3],[6,1]]],
  ['К почтовому домику','city',4,'05 04 14 15 25 24 23 13 12 02 01 00',[[1,3],[3,2],[5,1],[6,3]]],
  ['Дорога к маяку','harbor',3,'05 04 14 13 03 02 12 22 21 11 10',[[1,1],[3,3],[6,2],[8,3]]],
  ['У синей бухты','harbor',4,'00 10 11 01 02 12 22 23 13 14 24 25',[[2,1],[4,3],[5,1],[7,2],[9,1]]],
  ['Портовый экспресс','harbor',4,'06 05 15 14 04 03 13 23 22 12 11 21 20',[[1,2],[3,3],[5,1],[7,1],[9,2]]],
  ['Аллея фонарей','festival',4,'06 16 15 05 04 14 24 23 13 12 02 01 11 10',[[1,3],[3,2],[5,1],[6,1],[8,3],[10,1]]],
  ['На праздник','festival',5,'00 10 20 21 11 01 02 12 13 23 24 14 04 05 15 16',[[2,1],[4,3],[6,2],[8,3],[10,1],[12,3]]],
  ['Большой парад','festival',5,'06 05 15 16 26 25 24 14 13 03 02 12 22 21 11 10',[[1,1],[3,2],[5,1],[7,3],[9,1],[11,2],[13,1]]],
];
const coordsOf=s=>s.split(' ').map(pair=>[Number(pair[0]),Number(pair[1])]);
export const levels=layouts.map(([name,world,cars,path,changes],i)=>makeLevel(name,world,cars,coordsOf(path),changes,i<2));

export function trace(level,turns) {
  const byCell=new Map(level.tiles.map(tile=>[tile.id,tile]));
  const route=[level.tiles[0]], visited=new Set([route[0].id]);
  let exit=route[0].sides[0];
  while(route.length<=level.tiles.length) {
    const current=route.at(-1), [dx,dz]=steps[exit];
    const next=byCell.get(key(current.x+dx,current.z+dz));
    if(!next || visited.has(next.id)) break;
    const ends=ports(next,turns[next.id]||0);
    if(!ends.includes(opposite(exit))) break;
    visited.add(next.id);route.push(next);
    if(next.kind==='finish') return {complete:true,route};
    exit=ends.find(side=>side!==opposite(exit));
    if(exit===undefined) break;
  }
  return {complete:false,route};
}

export function dailyPuzzle(date) {
  const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  let seed=day;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const source=levels[2+day%(levels.length-2)];
  const mirror=rand()<.5, swap=rand()<.5;
  const coords=source.tiles.map(t=>{
    const x=mirror?source.width-1-t.x:t.x;
    return swap?[t.z,x]:[x,t.z];
  });
  const changes=source.tiles.flatMap((t,i)=>t.kind==='road' && (i===1 || rand()<.6)?[[i,rand()<.5?1:3]]:[]);
  return {...makeLevel('Маршрут дня',source.world,source.cars,coords,changes),day};
}

// The same quadratic defines the visible asphalt and the centreline followed by cars.
export function roadPoint(sides,t) {
  const [a,b]=sides.map(side=>side==null?[0,0]:steps[side]);
  if(sides.includes(null)) return [(a[0]*(1-t)+b[0]*t)/2,(a[1]*(1-t)+b[1]*t)/2];
  return [(a[0]*(1-t)**2+b[0]*t*t)/2,(a[1]*(1-t)**2+b[1]*t*t)/2];
}
export function driveSegments(route) {
  return route.map((tile,i)=>({tile,sides:[i?sideTo(tile,route[i-1]):null,i+1<route.length?sideTo(tile,route[i+1]):null]}));
}

export function makeTrack(route) {
  const track=[];
  for(const {tile,sides} of driveSegments(route)){
    for(let i=track.length?1:0;i<=24;i++){
      const [x,z]=roadPoint(sides,i/24), point={x:tile.x+x,z:tile.z+z};
      const prev=track.at(-1);
      point.d=prev?prev.d+Math.hypot(point.x-prev.x,point.z-prev.z):0;
      track.push(point);
    }
  }
  return track;
}
export function sampleTrack(track,distance) {
  let i=1;
  while(i<track.length-1 && track[i].d<distance)i++;
  const a=track[i-1],b=track[i],t=Math.min(1,Math.max(0,(distance-a.d)/(b.d-a.d||1)));
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,angle:Math.atan2(a.x-b.x,a.z-b.z)};
}
