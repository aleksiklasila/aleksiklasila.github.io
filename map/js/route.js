// Route maths and GPX. No map code in here, so the tests can use it.
import { distance, widen, nearestOnSegment, validPoint } from './util.js';

export const routeLength = (points) => points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0);

/**
 * A route is a list of stops, the points that somebody placed. `leg` holds the points on the way there
 * from the stop before, when that way follows paths.
 */
export const flatten = (stops) => stops.flatMap(({ lat, lon, leg = [] }) => [...leg, { lat, lon }]);
/** Which of the points are stops, for storing. Null when all of them are. */
export function stopIndexes(stops) {
  let at = -1;
  const indexes = stops.map(({ leg = [] }) => (at += leg.length + 1));
  return at + 1 === stops.length ? null : indexes;
}
export function toStops(points, indexes) {
  const fits = Array.isArray(indexes) && indexes.at(-1) === points.length - 1 && indexes.every((at, i) => Number.isInteger(at) && at > (i ? indexes[i - 1] : -1));
  if (!fits) return points.map(({ lat, lon }) => ({ lat, lon }));
  return indexes.map((at, i) => ({ ...points[at], leg: points.slice(i ? indexes[i - 1] + 1 : 0, at) }));
}

/** The way from one stop to the next, both included. */
export const lineBetween = (from, to) => [{ lat: from.lat, lon: from.lon }, ...(to.leg || []), { lat: to.lat, lon: to.lon }];
/** The place `part` (0–1) of the way between two points of such a line: {lat, lon, before, after}, with the leg in two parts. */
export function divideAt(line, i, part) {
  const between = (key) => line[i][key] + (line[i + 1][key] - line[i][key]) * part;
  return { lat: between('lat'), lon: between('lon'), before: line.slice(1, i + 1), after: line.slice(i + 1, -1) };
}
/** Halfway along a line, as divideAt() gives it. */
export function middleOf(line) {
  let left = routeLength(line) / 2;
  let i = 1;
  while (i < line.length - 1 && distance(line[i - 1], line[i]) < left) { left -= distance(line[i - 1], line[i]); i += 1; }
  return divideAt(line, i - 1, left / (distance(line[i - 1], line[i]) || 1));
}

/** The same line with at most `max` stops, at its real corners. All other points stay in the legs. */
export function mergeStops(stops, max) {
  const kept = new Set(simplifyRoute(stops, max));
  let leg = [];
  return stops.flatMap((stop) => {
    leg.push(...(stop.leg || []));
    if (!kept.has(stop)) { leg.push({ lat: stop.lat, lon: stop.lon }); return []; }
    const whole = { ...stop, leg };
    leg = [];
    return [whole];
  });
}

/**
 * A stop pulled to `point`, or with `split` ({before, after}) a new one pulled out of the leg that ends at `index`. The ways on
 * both sides of it are straight then, but only as far as seen(point) says: the rest stays, with a stop where it begins.
 * Returns {stops, moved, next}: ways are to be looked for to `moved` and to `next`.
 */
export function pullStop(stops, index, point, seen, split = null) {
  const after = split ? stops[index] : stops[index + 1];
  const head = split ? split.before : stops[index].leg || [];
  const tail = split ? split.after : after?.leg || [];
  const from = head.findLastIndex((spot) => !seen(spot));
  const to = tail.findIndex((spot) => !seen(spot));
  const moved = { lat: point.lat, lon: point.lon, leg: [] };
  const rest = to >= 0 ? [{ ...tail[to], leg: [] }, { ...after, leg: tail.slice(to + 1) }] : after ? [{ ...after, leg: [] }] : [];
  return {
    stops: [...stops.slice(0, index), ...(from >= 0 ? [{ ...head[from], leg: head.slice(0, from) }] : []), moved, ...rest, ...stops.slice(index + (split ? 1 : 2))],
    moved, next: rest[0],
  };
}

/** Evenly spaced points along the route, ends included, each with its distance from the start. */
export function sampleRoute(points, count) {
  const total = routeLength(points);
  if (points.length < 2 || !total) return [];
  const samples = [];
  let leg = 0;
  let before = 0;
  let length = distance(points[0], points[1]);
  for (let i = 0; i < count; i++) {
    const at = (total * i) / (count - 1);
    while (leg < points.length - 2 && at > before + length) {
      before += length;
      leg += 1;
      length = distance(points[leg], points[leg + 1]);
    }
    const t = length ? Math.min(1, (at - before) / length) : 0;
    const [a, b] = [points[leg], points[leg + 1]];
    samples.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, at });
  }
  return samples;
}

/** Items within `reach` metres of the route, in the order you pass them: {...item, at, distance}. */
export function alongRoute(points, items, reach) {
  // Long recorded tracks have thousands of points; a few hundred are enough here.
  const line = points.length > 400 ? sampleRoute(points, 400) : points;
  const starts = [0];
  for (let i = 1; i < line.length; i++) starts.push(starts[i - 1] + distance(line[i - 1], line[i]));
  return items.flatMap((item) => {
    let best = { distance: Infinity };
    for (let i = 1; i < line.length; i++) {
      const spot = nearestOnSegment(item, line[i - 1], line[i]);
      if (spot.distance < best.distance) best = { distance: spot.distance, at: starts[i - 1] + (starts[i] - starts[i - 1]) * spot.t };
    }
    return best.distance <= reach ? [{ ...item, ...best }] : [];
  }).sort((a, b) => a.at - b.at);
}

/**
 * As alongRoute, for many items on long routes: all bends are kept, and each item is only compared with what is near it.
 */
export function itemsOnRoute(points, items, reach) {
  const size = Math.max(0.002, reach / 50000); // degrees of latitude, at least twice the reach; twice that of longitude
  const cells = new Map();
  const key = (lat, lon) => `${Math.floor(lat / size)},${Math.floor(lon / size / 2)}`;
  let at = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = distance(a, b);
    const piece = { a, b, at, length };
    const steps = Math.ceil(length / 80) || 1;
    for (let step = 0; step <= steps; step++) {
      const spot = key(a.lat + ((b.lat - a.lat) * step) / steps, a.lon + ((b.lon - a.lon) * step) / steps);
      if (!cells.has(spot)) cells.set(spot, new Set());
      cells.get(spot).add(piece);
    }
    at += length;
  }
  return items.flatMap((one) => {
    let best = { distance: Infinity };
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const { a, b, at: start, length } of cells.get(key(one.lat + i * size, one.lon + j * size * 2)) || []) {
      const spot = nearestOnSegment(one, a, b);
      if (spot.distance < best.distance) best = { distance: spot.distance, at: start + length * spot.t };
    }
    return best.distance <= reach ? [{ ...one, ...best }] : [];
  }).sort((a, b) => a.at - b.at);
}

/** Boxes that together cover the route and `reach` metres around it: [{west, south, east, north}]. Many small ones ask for less than one large. */
export function boxesAlong(points, reach, { length = 2000, most = 40 } = {}) {
  const step = Math.max(length, routeLength(points) / most);
  const boxes = [];
  let box;
  let left = step; // metres until the next cut
  const start = ({ lat, lon }) => { box = { west: lon, south: lat, east: lon, north: lat }; };
  const grow = ({ lat, lon }) => { box = { west: Math.min(box.west, lon), south: Math.min(box.south, lat), east: Math.max(box.east, lon), north: Math.max(box.north, lat) }; };
  start(points[0]);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const whole = distance(a, b);
    let gone = 0;
    while (whole - gone > left) {
      gone += left;
      const cut = { lat: a.lat + ((b.lat - a.lat) * gone) / whole, lon: a.lon + ((b.lon - a.lon) * gone) / whole };
      grow(cut);
      boxes.push(box);
      start(cut);
      left = step;
    }
    left -= whole - gone;
    grow(b);
  }
  boxes.push(box);
  return boxes.map((one) => widen(one, reach));
}

/** Middle of the route and the distance from there to its farthest point. */
export function routeCircle(points) {
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const [low, high] = [(list) => list.reduce((a, b) => Math.min(a, b)), (list) => list.reduce((a, b) => Math.max(a, b))];
  const center = { lat: (low(lats) + high(lats)) / 2, lon: (low(lons) + high(lons)) / 2 };
  return { center, radius: high(points.map((p) => distance(center, p))) };
}

/** The same shape with at most `max` points: leaves out those that change it least. */
export function simplifyRoute(points, max) {
  if (points.length <= max) return points;
  for (let tolerance = 5; ; tolerance *= 1.6) {
    const keep = new Set([0, points.length - 1]);
    const parts = [[0, points.length - 1]];
    while (parts.length) {
      const [first, last] = parts.pop();
      let far = { distance: tolerance, at: -1 };
      for (let i = first + 1; i < last; i++) {
        const spot = nearestOnSegment(points[i], points[first], points[last]);
        if (spot.distance > far.distance) far = { distance: spot.distance, at: i };
      }
      if (far.at < 0) continue;
      keep.add(far.at);
      parts.push([first, far.at], [far.at, last]);
    }
    if (keep.size <= max) return points.filter((_, i) => keep.has(i));
  }
}

/** Google's "encoded polyline" format: short enough to put a route in a link. */
export function encodeRoute(points) {
  let text = '';
  let last = [0, 0];
  for (const { lat, lon } of points) {
    const next = [Math.round(lat * 1e5), Math.round(lon * 1e5)];
    next.forEach((value, i) => {
      const delta = value - last[i];
      let bits = delta < 0 ? ~(delta << 1) : delta << 1;
      for (; bits >= 0x20; bits >>>= 5) text += String.fromCharCode((0x20 | (bits & 0x1f)) + 63);
      text += String.fromCharCode(bits + 63);
    });
    last = next;
  }
  return text;
}

/** Returns [] for text that is not an encoded route. */
export function decodeRoute(text, scale = 1e5) {
  const numbers = [];
  let bits = 0;
  let shift = 0;
  for (const char of text) {
    const code = char.charCodeAt(0) - 63;
    if (code < 0 || code > 63 || shift > 30) return [];
    bits |= (code & 0x1f) << shift;
    shift += 5;
    if (code >= 0x20) continue;
    numbers.push(bits & 1 ? ~(bits >> 1) : bits >> 1);
    bits = 0;
    shift = 0;
  }
  const points = [];
  let [lat, lon] = [0, 0];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    lat += numbers[i];
    lon += numbers[i + 1];
    if (!validPoint(lat / scale, lon / scale)) return [];
    points.push({ lat: lat / scale, lon: lon / scale });
  }
  return points.length > 1 ? points : [];
}

/** Metres up and down. Changes under `noise` are ignored, or every small error in the model would add up. */
export function climb(heights, noise = 5) {
  let up = 0;
  let down = 0;
  let level = heights[0];
  for (const height of heights) {
    const change = height - level;
    if (Math.abs(change) < noise) continue;
    if (change > 0) up += change;
    else down -= change;
    level = height;
  }
  return { up, down };
}

/** Naismith's rule: the flat pace plus an hour for every 600 m of climbing. */
export const travelHours = (metres, up, speed) => metres / 1000 / speed + up / 600;

export function formatHours(hours) {
  const minutes = Math.max(1, Math.round(hours * 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const escapeXml = (text) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const toGpx = (points, name) => tracksToGpx([points], name);
/** One track in parts, with times where the points have them. */
export function tracksToGpx(parts, name) {
  const point = (p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"${p.time ? `><time>${new Date(p.time).toISOString()}</time></trkpt>` : '/>'}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Area Research Map" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(name)}</name>
${parts.map((points) => `    <trkseg>\n${points.map(point).join('\n')}\n    </trkseg>`).join('\n')}
  </trk>
</gpx>
`;
}

/** Notes as GPX waypoints, for watches and other map apps. */
export function notesToGpx(notes) {
  const points = notes.map((n) => `  <wpt lat="${n.lat.toFixed(6)}" lon="${n.lon.toFixed(6)}">
    <time>${new Date(n.at).toISOString()}</time>
    <name>${escapeXml(n.title)}</name>${n.text ? `\n    <desc>${escapeXml(n.text)}</desc>` : ''}
  </wpt>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Area Research Map" xmlns="http://www.topografix.com/GPX/1/1">
${points.join('\n')}
</gpx>
`;
}

/** Track points of a GPX file, or its route points when it has no track. Browser only. */
export function parseGpx(text) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('it is not a GPX file');
  const read = (tag) => [...xml.getElementsByTagNameNS('*', tag)]
    .map((node) => ({ lat: parseFloat(node.getAttribute('lat')), lon: parseFloat(node.getAttribute('lon')) }))
    .filter((p) => validPoint(p.lat, p.lon));
  const track = read('trkpt');
  const points = track.length ? track : read('rtept');
  if (points.length < 2) throw new Error('it has no track or route in it');
  return points;
}
