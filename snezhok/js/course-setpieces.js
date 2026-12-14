// Named, hand-laid breaks in the procedural pistes. Distances are measured downhill.
// A safe line is available through every section; the best rewards ask for steering,
// a jump, matching an item's lane, or bringing a shield into the next obstacle.
const packs = [
  [
    [385, 154, 'fir-slalom', 'Ёлочная змейка', 'Перестраивайся между зелёными арками'],
    [795, 168, 'snow-park', 'Парк трамплинов', 'Трамплины по краям, снежные бонусы по центру'],
    [1235, 151, 'meadow', 'Большая поляна', 'Выбери цепочку ускорителей или собери снег'],
  ],
  [
    [423, 157, 'crystal-gallery', 'Кристальная галерея', 'Объезжай ледяные выступы по меткам'],
    [922, 169, 'rolling-gorge', 'Грохочущее ущелье', 'Щит слева, катящиеся глыбы впереди'],
    [1501, 200, 'mirror-lake', 'Зеркальное озеро', 'Гладкий лёд в центре, цепкий снег у краёв', 'ice'],
  ],
  [
    [500, 177, 'double-flight', 'Два прыжка над перевалом', 'Лови звёзды в воздухе, меняй сторону после посадки'],
    [1100, 170, 'wind-ridge', 'Ветреный гребень', 'Снежные стрелки ведут через порывы ветра', 'wind'],
    [1710, 190, 'chute', 'Стремительный кулуар', 'Быстрый зигзаг или спокойный объезд'],
  ],
  [
    [555, 165, 'light-slalom', 'Световые ворота', 'Выбирай зелёные арки в меняющихся рядах'],
    [1250, 190, 'magnet-field', 'Звёздное поле', 'Возьми магнит перед россыпью звёзд'],
    [1980, 199, 'aurora-weave', 'Северное плетение', 'Следи за движением светящихся арок'],
  ],
  [
    [625, 176, 'outer-bastion', 'Внешний бастион', 'Круши стены рывком или обойди их сбоку'],
    [1460, 190, 'shield-court', 'Щитовой двор', 'Возьми щит и пройди через ледяную ловушку'],
    [2340, 229, 'royal-run', 'Путь к императору', 'Чередуй обход, прыжок и рывок'],
  ],
];

export const SNOW_SECTIONS = Object.freeze(packs.map(pack => Object.freeze(pack.map(
  ([start, length, id, label, tip, surface]) => Object.freeze({
    start, end: start + length, id, label, tip, surface,
  })
))));

export function sectionSurface(section, distance, lane) {
  if (!section?.surface) return { grip: 10.5, impulse: 0 };
  const strength = Math.max(0, Math.min(1, (distance - section.start) / 18, (section.end - distance) / 22));
  if (section.surface === 'ice') {
    const center = 1 - Math.max(0, Math.min(1, (Math.abs(lane) - 5.4) / 2.8));
    return { grip: 10.5 - 4.8 * strength * center, impulse: 0 };
  }
  return { grip: 10.5, impulse: Math.sin((distance - section.start) * 0.075) * 4.0 * strength };
}

export function layCourseSections(stage, groups) {
  const sections = SNOW_SECTIONS[stage.id];
  for (const list of Object.values(groups)) {
    // Replace the generic central rows here. Keep the powder branches as independent options.
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (!o.id.startsWith('powder') && sections.some(s => -o.z >= s.start - 4 && -o.z <= s.end + 4)) list.splice(i, 1);
    }
  }
  for (const s of sections) {
    let count = 0;
    const add = (group, distance, laneX, attrs) => {
      groups[group].push({ id: `${s.id}-${count++}`, z: -(s.start + distance), laneX, section: s.id, ...attrs });
    };
    const gate = (d, x, op, value, moveAmp = 0, movePhase = 0) => {
      const sign = { add: '+', sub: '−', mul: '×', div: '÷' }[op];
      add('gates', d, x, { baseLaneX: x, width: 7.6, op, value, label: sign + value, moveAmp,
        moveSpeed: moveAmp ? 1.65 : 0, movePhase, style: x < 0 ? 'pair-left' : x > 0 ? 'pair-right' : 'hero-arch', triggered: false });
    };
    const pad = (d, x, width = 4.8) => add('boosts', d, x, { width, length: 10, triggered: false });
    const pow = (d, x, kind) => add('powerups', d, x, { kind, collected: false });
    const star = (d, x, heightOffset = 1.45) => add('stars', d, x, { heightOffset, collected: false });
    const trail = (positions, value = 8) => positions.forEach(([d, x]) => add('clumps', d, x, { value, collected: false }));
    const obstacle = (d, x, kind, opts = {}) => add('obstacles', d, x, { kind, baseLaneX: x, radius: 1.6,
      strength: kind === 'fortress' ? 100 + stage.id * 42 : 40 + stage.id * 17, width: 8.6, hit: false, ...opts });
    const jump = (d, x, long = false) => {
      add('ramps', d, x, { width: long ? 6.4 : 5.0, launch: long ? 19 : 16.5, triggered: false });
      [14, 24, 35].forEach((dx, i) => star(d + dx, x, (long ? [6.8, 8.1, 7.1] : [5.4, 6.3, 5.4])[i]));
    };
    switch (s.id) {
      case 'fir-slalom':
        [32, 73, 113].forEach((d, i) => {
          const side = i % 2 ? 1 : -1;
          trail([[d - 13, side * 4], [d - 6, side * 4]]);
          gate(d, side * 4.6, i === 2 ? 'mul' : 'add', i === 2 ? 2 : 25);
          obstacle(d + 4, side * -4.7, 'log');
        });
        pad(138, 0, 6.4);
        break;
      case 'snow-park':
        jump(33, -5.7);
        jump(102, 5.7);
        trail([[29, 0], [42, 0], [54, 0], [89, 0], [106, 0], [130, 0]], 11);
        gate(151, 0, 'mul', 2);
        break;
      case 'meadow':
        [32, 60, 93].forEach(d => pad(d, -5.7));
        trail([[25, 5.9], [36, 5.6], [48, 5.1], [61, 4.5], [75, 4.9], [87, 5.1], [101, 5.7]], 14);
        star(108, 6.0);
        gate(132, 0, 'mul', 2);
        break;
      case 'crystal-gallery':
        [35, 75, 115].forEach((d, i) => {
          const sign = i % 2 ? -1 : 1;
          obstacle(d - 4, -sign * 5, 'boulder', { radius: 2.05 });
          gate(d, sign * 4.5, i === 2 ? 'mul' : 'add', i === 2 ? 2 : 32);
          star(d + 6, sign * 5);
        });
        pad(138, 0, 6);
        break;
      case 'rolling-gorge':
        pow(24, -6.5, 'shield');
        trail([[23, 6], [33, 6], [45, 6]], 15);
        [55, 87, 119].forEach((d, i) => obstacle(d, 0, 'roller', {
          radius: 2, rollAmp: 6.1, rollSpeed: 1.5 + i * .15, rollPhase: i * 2.3,
        }));
        gate(146, 0, 'mul', 2);
        break;
      case 'mirror-lake':
        pad(34, 0, 5);
        pad(81, 0, 5);
        pad(125, 0, 5);
        star(59, -4.0);
        star(108, 4.0);
        trail([[46, 8.4], [64, 8.5], [83, 8.6], [110, 8.6], [135, 8.4]], 15);
        gate(178, 0, 'mul', 2);
        break;
      case 'double-flight':
        jump(28, -5.4, true);
        jump(100, 5.4, true);
        trail([[32, 0], [48, 0], [61, 0], [89, 0], [108, 0], [130, 0]], 16);
        gate(157, 0, 'mul', 2);
        break;
      case 'wind-ridge':
        [36, 71, 108].forEach((d, i) => {
          const x = i % 2 ? -5.7 : 5.7;
          trail([[d - 12, x], [d - 5, x], [d + 4, x]]);
          pad(d, x, 5.2);
        });
        gate(147, 0, 'mul', 2);
        break;
      case 'chute':
        [39, 78, 118].forEach((d, i) => {
          const x = i % 2 ? 4.7 : -4.7;
          pad(d, x);
          obstacle(d + 10, -x, 'boulder', { radius: 1.85 });
        });
        trail([[36, 8.3], [59, 8.7], [81, 8.7], [105, 8.7], [129, 8.3], [147, 8.2]], 13);
        gate(169, 0, 'mul', 2);
        break;
      case 'light-slalom':
        [29, 64, 101, 136].forEach((d, i) => {
          const sign = i % 2 ? -1 : 1;
          gate(d, sign * 5.6, i === 3 ? 'mul' : 'add', i === 3 ? 3 : 55);
          gate(d, -sign * 5.6, 'sub', 36 + i * 8);
          star(d + 9, sign * 5.6);
        });
        break;
      case 'magnet-field':
        pow(28, -4.9, 'magnet');
        [55, 70, 85, 100, 115, 130, 145].forEach((d, i) => {
          star(d, i % 2 ? -7.5 : 7.5);
          star(d + 4, i % 2 ? 5.5 : -5.5);
        });
        pad(60, 5.6, 5.5);
        pad(119, 5.6, 5.5);
        gate(171, 0, 'mul', 2);
        break;
      case 'aurora-weave':
        [35, 73, 111, 149].forEach((d, i) => {
          gate(d, 0, 'mul', i === 3 ? 3 : 2, 4.4, i * Math.PI * .72);
          star(d + 10, i % 2 ? -6.8 : 6.8);
        });
        pow(177, 0, 'shield');
        break;
      case 'outer-bastion':
        [52, 107, 145].forEach((d, i) => {
          const x = i % 2 ? -6.7 : 6.7;
          pad(d - 22, -x, 5.4);
          obstacle(d, -x * .52, 'fortress', { width: 8.2 });
          gate(d + 1, x, 'add', 70);
        });
        break;
      case 'shield-court':
        pow(25, -5.5, 'shield');
        gate(56, -5.5, 'div', 2);
        trail([[55, 6.8], [65, 6.8], [75, 6.8]], 15);
        gate(91, -5.5, 'mul', 3);
        obstacle(115, 2.5, 'fortress', { width: 8.2 });
        pow(136, 5.3, 'shield');
        gate(169, 0, 'mul', 2);
        break;
      case 'royal-run':
        obstacle(41, -2.6, 'fortress');
        gate(41, 6.8, 'add', 80);
        jump(74, -5.3, true);
        obstacle(88, -5.3, 'log', { jumpable: true });
        trail([[80, 5.9], [91, 5.9], [104, 5.9]], 21);
        pow(133, 0, 'shield');
        pad(156, 0, 5.8);
        obstacle(181, 0, 'fortress', { width: 10.2 });
        gate(210, 0, 'mul', 3);
        break;
      default:
        throw Error('Unsupported snow set piece: ' + s.id);
    }
  }
  for (const list of Object.values(groups)) list.sort((a, b) => b.z - a.z);
  return sections;
}
