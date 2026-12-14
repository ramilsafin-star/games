// Named, hand-arranged sequences, rather than a single obstacle recipe for every course.
// In each sector at least one route remains open at every meter.
const B = {
  cityhill: ['#ffbd50', '#7c3d13', [
    [.19,'choice','Улица кафе',-1], [.51,'slalom','Рыночные ряды',1], [.82,'air','Прыжки над портом',-1]]],
  alpine: ['#82e5ff', '#124362', [
    [.20,'carve','Ледяная змейка',-1], [.55,'air','Снежные трамплины',1], [.83,'sprint','Финишный перевал',-1]]],
  canyon: ['#ffc46b', '#823c26', [
    [.20,'air','Красные уступы',1], [.49,'choice','Тропа старателей',-1], [.81,'slalom','Каменные ворота',-1]]],
  neon: ['#fd6adb', '#471974', [
    [.23,'sprint','Световая магистраль',-1], [.54,'slalom','Ночной квартал',1], [.81,'air','Прыжки под неоном',1]]],
  'bay-hills': ['#ff9974', '#743b42', [
    [.20,'air','Трамплины на холмах',-1], [.53,'choice','Верхняя набережная',1], [.78,'carve','Виражи у залива',1]]],
  'palm-coast': ['#5ef2c1', '#16564d', [
    [.22,'choice','Пальмовые аллеи',1], [.50,'sprint','Разгон у пляжа',1], [.84,'air','Прыжки у причала',-1]]],
  'sunset-canyon': ['#ff795a', '#762a4c', [
    [.20,'slalom','Красная теснина',1], [.49,'air','Уступы заката',-1], [.81,'sprint','Дорога к горизонту',1]]],
  'neon-downtown': ['#7df6ff', '#21417e', [
    [.22,'slalom','Киберзмейка',-1], [.55,'sprint','Импульсный проспект',1], [.82,'choice','Ночной обход',-1]]],
  'alpine-pass': ['#b2d8ff', '#284360', [
    [.23,'choice','Обход над ущельем',-1], [.51,'carve','Снежные связки',1], [.79,'air','Высокий карниз',1]]],
  sakura: ['#ffaee3', '#6b315d', [
    [.23,'carve','Аллея сакуры',1], [.54,'choice','Тропы у сада',1], [.84,'slalom','Садовые ворота',-1]]],
  aurora: ['#67ffc9', '#1d505c', [
    [.20,'sprint','Полярный разгон',1], [.48,'air','Прыжки под сиянием',-1], [.80,'carve','Ледяная дуга',-1]]],
  cape: ['#a9eeff', '#17526a', [
    [.22,'choice','Обход у маяка',1], [.54,'carve','Виражи над бухтой',-1], [.83,'sprint','Рывок вдоль берега',1]]],
};

const HINT = {
  air: 'Трамплины по краям · центр свободен',
  sprint: 'Держи линию из ускорителей',
  slalom: 'Петляй за монетами или объезжай конусы',
  carve: 'Веди дугу вслед за монетами',
  choice: 'Сверни за монетами и вернись на трассу',
};

export function courseSectors(spline, zones) {
  const [color, dark, blueprint] = B[spline.config.id] || B.cityhill;
  const reserved = [...spline.tunnels, ...spline.bridges];
  const sectors = [];
  for (const [fraction, kind, name, side] of blueprint) {
    const target = spline.length * fraction;
    const available = (start, end) => start >= 170 && end <= spline.length - 120 &&
      [...reserved, ...sectors].every(b => b.end + 38 < start || b.start - 38 > end);
    let s0, zone;
    if (kind === 'choice') {
      zone = zones.filter(z => available(z.start, z.end))
        .sort((a,b) => Math.abs(a.start-target) - Math.abs(b.start-target) + (a.side===side?-30:0) - (b.side===side?-30:0))[0];
      if (zone) s0 = zone.start;
    }
    const length = zone ? zone.end - zone.start : kind === 'sprint' ? 174 : kind === 'slalom' ? 166 : 146;
    if (!Number.isFinite(s0)) {
      for (let d=0; d<spline.length; d+=16) {
        const picked = [target-d,target+d].find(s=>available(s,s+length));
        if (picked !== undefined) {s0=picked;break;}
      }
    }
    if (!Number.isFinite(s0)) throw new Error('No safe sector slot on '+spline.config.id);
    const start = s0, end = s0 + length;
    sectors.push({name,kind,start,end,color,dark,side:zone?.side??side,zone,hint:HINT[kind]});
  }
  return sectors.sort((a,b)=>a.start-b.start);
}

export function sectorFeatures(segment, halfWidth, sidewalkWidth = 4.4) {
  const {start:s,end,kind,side:d,zone} = segment;
  const ramps=[],boosts=[],coins=[],cones=[],markers=[];
  const cv=(meter,x,y=1.05)=>coins.push({s:meter,x,y});
  if (kind==='air') {
    // Each wing has its own takeoff; the center is a reliable bypass.
    boosts.push({s:s+36,x:d*7},{s:s+73,x:-d*7});
    ramps.push({s:s+57,x:d*7,scale:1.2},{s:s+99,x:-d*7,scale:.88});
    markers.push([s+39,d*7],[s+86,-d*7]);
  } else if (kind==='sprint') {
    for(let i=0;i<5;i++){
      const x=d*(i<2?6.2:i<4?3.4:5.4);
      boosts.push({s:s+35+i*24,x});
      markers.push([s+29+i*24,x]);
      cv(s+46+i*24,x);
    }
  } else if (kind==='slalom' || kind==='carve') {
    const slalom=kind==='slalom';
    for(let i=0;i<(slalom?4:6);i++) {
      const meter=s+27+i*(slalom?33:18);
      const x=d*(slalom?(i%2===0?4.7:-4.7):7*Math.cos(i*.83));
      for(let j=0;j<3;j++)cv(meter+(j-1)*4,x);
      markers.push([meter,x]);
      if(kind==='slalom')for(const offset of [-2.4,2.4])cones.push({s:meter,x:x+offset});
    }
    boosts.push({s:end-21,x:kind==='slalom'?-d*4.7:d*7*Math.cos(5*.83)});
  } else if(zone){
    const edge=halfWidth+sidewalkWidth;
    // Coins explicitly steer out, along the side path, and back before the taper.
    for(let i=0;i<15;i++){
      const t=(i+1)/16;
      const x=d*(edge+9.2)*Math.sin(Math.PI*t)**2;
      cv(s+(end-s)*t,x,Math.abs(x)>halfWidth?1.27:1.05);
      if(i%3===0)markers.push([s+(end-s)*t,x]);
    }
    const padX=d*(edge+6.9);
    boosts.push({s:(s+end)/2,x:padX,raised:true});
    boosts.push({s:end-31,x:0});
  }
  return {ramps,boosts,coins,cones,markers};
}
