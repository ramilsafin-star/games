// Pick real inside lines and keep the side paths clear of bridges and tunnels.
export function routeDistance(spline, start, end, offset = 0) {
  let total = 0, prev = null;
  const steps = Math.ceil((end - start) / 3);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const frame = spline.sample(start + (end - start) * t);
    const p = frame.pos.addScaledVector(frame.right, offset * Math.sin(Math.PI * t) ** 2);
    if (prev) total += p.distanceTo(prev);
    prev = p;
  }
  return total;
}

export function openRoutes(spline) {
  const zones = [];
  const occupied = [...spline.tunnels, ...spline.bridges];
  const clear = (start, end) => start >= 100 && end <= spline.length - 135 &&
    !occupied.some(b => start < b.end + 30 && end > b.start - 30) &&
    !zones.some(z => start < z.end + 38 && end > z.start - 38);
  const add = (start, end, side, gain = 0) => {
    zones.push({ start, end, side, shortcut: gain > 2.5, gain,
      extraW: side < 0 ? 20 : 18, kind: side < 0 ? 'plaza' : 'boardwalk' });
  };
  const sectionSize = 620;
  for (let section = 0; section * sectionSize < spline.length; section++) {
    const begin = Math.max(130, section * sectionSize + 40);
    const bound = Math.min(spline.length - 145, (section + 1) * sectionSize - 35);
    let best = null;
    const length = section % 2 ? 248 : 216;
    for (let start = begin; start + length <= bound; start += 24) {
      const end = start + length;
      if (!clear(start, end)) continue;
      const center = routeDistance(spline, start, end);
      for (const side of [-1, 1]) {
        const gain = center - routeDistance(spline, start, end, side * (spline.halfWidth + 11));
        if (!best || gain > best.gain) best = { start, end, side, gain };
      }
    }
    if (best) add(best.start, best.end, best.gain > 2.5 ? best.side : (section % 2 ? 1 : -1), best.gain);
    for (let start = begin; start + 130 <= bound; start += 26) {
      if (!clear(start, start + 130)) continue;
      add(start, start + 130, section % 2 ? -1 : 1);
      break;
    }
  }
  return zones.sort((a, b) => a.start - b.start);
}

export function routeOpening(zone, s) {
  const t = Math.max(0, Math.min(1, (s - zone.start) / 26, (zone.end - s) / 32));
  return t * t * (3 - 2 * t);
}
