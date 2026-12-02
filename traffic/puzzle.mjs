export const directions = {
  n: [0,-1,'север'], e: [1,0,'восток'], s: [0,1,'юг'], w: [-1,0,'запад'],
};
const headings = Object.keys(directions);
const key = (x,z) => x + ':' + z;
const inside = (x,z,n) => x >= 0 && z >= 0 && x < n && z < n;

export function cells(car) {
  const [dx,dz] = directions[car.dir];
  return Array.from({length:car.length}, (_,i) => key(car.x-dx*i,car.z-dz*i));
}

export function blockers(car, cars, cones, size) {
  const [dx,dz] = directions[car.dir], path = [];
  for (let x=car.x+dx,z=car.z+dz; inside(x,z,size); x+=dx,z+=dz) path.push(key(x,z));
  const result = cars.filter(other => other !== car && cells(other).some(cell => path.includes(cell)));
  if (!car.service) result.push(...cones.filter(cone => path.includes(key(cone.x,cone.z))));
  return result;
}

export function solve(level) {
  let cars = [...level.cars], cones = [...level.cones];
  const moves = [];
  while (cars.length) {
    const next = cars.find(car => !blockers(car,cars,cones,level.size).length);
    if (!next) return null;
    moves.push(next.id);
    cars = cars.filter(car => car !== next);
    if (next.service) cones = [];
  }
  return moves;
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeLevel(size,count,seed,works) {
  const rand = random(seed);
  let best, bestScore = -Infinity;
  for (let variant=0; variant<85; variant++) {
    const cars = [], occupied = new Set(), cones = [];
    for (let attempt=0; cars.length<count && attempt<280; attempt++) {
      const dir = headings[Math.floor(rand()*4)], [dx,dz] = directions[dir];
      const length = cars.length>2 && rand()<0.32 ? 2 : 1;
      const x=Math.floor(rand()*size), z=Math.floor(rand()*size);
      if (!inside(x-dx*(length-1),z-dz*(length-1),size)) continue;
      const car = {id:cars.length+1,x,z,dir,length,color:Math.floor(rand()*8)};
      const footprint = cells(car);
      if (footprint.some(cell => occupied.has(cell)) || blockers(car,cars,[],size).length) continue;
      cars.push(car);
      footprint.forEach(cell => occupied.add(cell));
    }
    if (cars.length !== count) continue;
    if (works) {
      // The service truck releases all cones after reaching an exit.
      const truck = [...cars].reverse().find(car => car.length === 2);
      if (!truck) continue;
      truck.service = true;
      for (let attempts=0; cones.length<2 && attempts<90; attempts++) {
        const x=Math.floor(rand()*size), z=Math.floor(rand()*size);
        if (occupied.has(key(x,z))) continue;
        const cone = {id:'cone-'+cones.length,x,z};
        if (blockers({...truck,service:false},[],[cone],size).length) continue;
        if (!cars.some(car => car!==truck && blockers(car,[],[cone],size).length)) continue;
        cones.push(cone); occupied.add(key(x,z));
      }
      if (cones.length!==2) continue;
    }
    const level = {size,cars,cones};
    if (!solve(level)) continue;
    const free = cars.filter(car => blockers(car,cars,cones,size).length === 0);
    const depth = new Map();
    for (const car of [...cars].reverse()) {
      // Reverse insertion guarantees every normal dependency points to a later car.
      const next = blockers(car,cars,[],size);
      depth.set(car, 1 + Math.max(0,...next.map(other=>depth.get(other)||0)));
    }
    const diversity = new Set(cars.map(car=>car.dir)).size;
    const score = Math.max(...depth.values())*4 + diversity*3 - Math.abs(free.length-(count>10 ? 4 : 3))*3;
    if (score>bestScore) {bestScore=score; best=level;}
  }
  if (!best) throw new Error('Головоломка не найдена');
  return best;
}

const specs = [
  ['Первый перекрёсток','city',5,0,0,false],
  ['Дворы и переулки','city',6,10,119,false],
  ['Дорожные работы','city',6,12,322,true],
  ['Утро у причала','harbor',6,13,761,false],
  ['Грузовой терминал','harbor',7,15,452,true],
  ['Фестиваль фонарей','festival',7,17,982,false],
  ['Парад на площади','festival',7,18,559,true],
  ['Вечерний час пик','festival',8,21,184,true],
];
const intro = [
  {id:1,x:2,z:1,dir:'e',length:1,color:2},
  {id:2,x:3,z:1,dir:'s',length:1,color:0},
  {id:3,x:3,z:3,dir:'w',length:1,color:4},
  {id:4,x:1,z:3,dir:'n',length:1,color:6},
  {id:5,x:1,z:0,dir:'w',length:1,color:3},
  {id:6,x:0,z:2,dir:'s',length:1,color:1},
  {id:7,x:4,z:3,dir:'n',length:1,color:5},
];

const firstRide = {
  name:'Поехали!', world:'city', size:3, guided:true, cones:[], cars:[
    {id:1,x:1,z:0,dir:'e',length:1,color:2},
    {id:2,x:1,z:2,dir:'n',length:1,color:0},
    {id:3,x:0,z:2,dir:'e',length:1,color:1},
  ],
};
const secondRide = {
  name:'Весёлый двор',world:'city',guided:true,...makeLevel(4,5,81,false),
};
export const levels = [firstRide,secondRide,...specs.map(([name,world,size,count,seed,works]) => ({
  name,world,...(count ? makeLevel(size,count,seed,works) : {size,cars:intro,cones:[]}),
}))];

export function dailyPuzzle(date) {
  const day = Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  const world = ['city','harbor','festival'][day%3];
  return {day, name:'Пробка дня', world, ...makeLevel(7,15,day,false)};
}
