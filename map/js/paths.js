// Finds the way along paths and roads, in the browser. The paths come from OpenStreetMap, one small box at a time.
import { decodeRoute, routeLength } from './route.js';
import { boxAround, distance, nearestOnSegment } from './util.js';

/** Longer steps would need too many paths at once. */
export const MAX_LEG = 8000;
const REACH = 300; // how far from a path a point may be
export const MAX_WAYS = 80000;
export const WAY_KEYS = ['highway', 'foot', 'bicycle', 'access', 'surface', 'oneway', 'oneway:bicycle', 'junction'];
const CLOSED = ['no', 'private', 'customers', 'delivery', 'agricultural', 'forestry'];
const ALLOWED = ['yes', 'designated', 'permissive', 'official'];
const ROUGH = /sand|mud|grass|ground|dirt|earth|rock|pebble|cobble|roots|unpaved/;

/** How much longer a metre feels on each kind of way. What is missing cannot be used. */
const FEEL = {
  foot: { path: 1, footway: 1, pedestrian: 1, track: 1, bridleway: 1, steps: 1.1, living_street: 1.1, cycleway: 1.05, residential: 1.25, service: 1.25, unclassified: 1.25, road: 1.4, tertiary: 1.8, tertiary_link: 1.8, secondary: 2.6, secondary_link: 2.6, primary: 4, primary_link: 4, trunk: 8, trunk_link: 8 },
  bike: { cycleway: 1, living_street: 1.1, residential: 1.15, service: 1.2, unclassified: 1.15, tertiary: 1.4, tertiary_link: 1.4, secondary: 2, secondary_link: 2, road: 1.4, track: 1.4, path: 2.2, pedestrian: 2.5, footway: 4, primary: 3.2, primary_link: 3.2, steps: 15 },
};

/** {forward, back}: the cost of a metre each way, 0 where it is not allowed. */
export function costOf(tags, mode) {
  const own = tags[mode === 'bike' ? 'bicycle' : 'foot'];
  let feel = FEEL[mode][tags.highway];
  if (!feel || CLOSED.includes(own) || (CLOSED.includes(tags.access) && !ALLOWED.includes(own))) return { forward: 0, back: 0 };
  if (own === 'use_sidepath') feel *= 3;
  if (mode === 'foot') return { forward: feel, back: feel };
  if (own === 'designated') feel = Math.min(feel, 1.05);
  else if (own === 'yes') feel = Math.min(feel, 1.6);
  if (ROUGH.test(tags.surface)) feel *= 1.3;
  const oneway = tags['oneway:bicycle'] || (tags.junction === 'roundabout' ? 'yes' : tags.oneway);
  return { forward: oneway === '-1' ? 0 : feel, back: oneway === 'yes' ? 0 : feel };
}

const SHUT = 1000; // a closed piece is used only when nothing else leads there
/** ways: [{tags, line: [{lat, lon}], shut: [whether each piece is closed now]}]. Ways meet where they share a point. */
export function buildNetwork(ways, mode) {
  const nodes = [];
  const links = [];
  // The same links backwards. On foot they do not differ.
  const into = mode === 'foot' ? links : [];
  const segments = [];
  const ids = new Map();
  const idOf = (point) => {
    const key = `${point.lat.toFixed(6)},${point.lon.toFixed(6)}`;
    if (!ids.has(key)) { ids.set(key, nodes.length); nodes.push(point); links.push([]); if (into !== links) into.push([]); }
    return ids.get(key);
  };
  for (const { tags, line, shut } of ways) {
    const cost = costOf(tags, mode);
    if (!cost.forward && !cost.back) continue;
    for (let i = 1; i < line.length; i++) {
      const [forward, back] = [cost.forward, cost.back].map((feel) => feel * (shut?.[i - 1] ? SHUT : 1));
      const [a, b] = [idOf(line[i - 1]), idOf(line[i])];
      const metres = distance(line[i - 1], line[i]);
      if (forward) links[a].push([b, metres * forward, metres]);
      if (back) links[b].push([a, metres * back, metres]);
      if (into !== links) {
        if (forward) into[b].push([a, metres * forward, metres]);
        if (back) into[a].push([b, metres * back, metres]);
      }
      segments.push({ a, b, metres, forward, back });
    }
  }
  // Which nodes hang together, so that a point is not tied to a path that leads nowhere.
  const group = nodes.map((_, i) => i);
  const root = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  segments.forEach(({ a, b }) => { group[root(a)] = root(b); });
  return { nodes, links, into, segments, root };
}

/** The closest spot on each connected set of paths within reach. */
function nearby({ nodes, segments, root }, point, reach = REACH) {
  const best = new Map();
  const reachLat = reach / 111000;
  const reachLon = reachLat / Math.cos(point.lat * Math.PI / 180);
  for (const segment of segments) {
    const [a, b] = [nodes[segment.a], nodes[segment.b]];
    if (Math.min(a.lat, b.lat) > point.lat + reachLat || Math.max(a.lat, b.lat) < point.lat - reachLat || Math.min(a.lon, b.lon) > point.lon + reachLon || Math.max(a.lon, b.lon) < point.lon - reachLon) continue;
    const { t, distance: away } = nearestOnSegment(point, a, b);
    const key = root(segment.a);
    if (away <= reach && away < (best.get(key)?.away ?? Infinity)) best.set(key, { segment, t, away, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
  }
  return best;
}

/** A small heap of [cost, node], cheapest first. */
export function createQueue() {
  const heap = [];
  const swap = (i, k) => { [heap[i], heap[k]] = [heap[k], heap[i]]; };
  return {
    push(item) {
      let i = heap.push(item) - 1;
      while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { swap(i, (i - 1) >> 1); i = (i - 1) >> 1; }
    },
    pop() {
      const [top] = heap;
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          const [left, right] = [2 * i + 1, 2 * i + 2];
          let least = i;
          if (left < heap.length && heap[left][0] < heap[least][0]) least = left;
          if (right < heap.length && heap[right][0] < heap[least][0]) least = right;
          if (least === i) break;
          swap(i, least);
          i = least;
        }
      }
      return top;
    },
  };
}

/** The easiest way from one point to another, as points along the paths, or null when there is none. */
export function findWay(network, from, to) {
  const [starts, ends] = [nearby(network, from), nearby(network, to)];
  const shared = [...starts].filter(([key]) => ends.has(key)).map(([key, start]) => ({ start, end: ends.get(key) }))
    .sort((a, b) => a.start.away + a.end.away - b.start.away - b.end.away);
  for (const { start, end } of shared) {
    const way = search(network, start, end);
    if (way) return way;
  }
  return null;
}

function search({ nodes, links }, start, end) {
  const spot = ({ lat, lon }) => ({ lat, lon });
  const cost = new Map();
  const before = new Map();
  const done = new Set();
  const queue = createQueue();
  const guess = (id) => distance(nodes[id], end);
  const reach = (id, total, parent) => {
    if (total >= (cost.get(id) ?? Infinity)) return;
    cost.set(id, total);
    before.set(id, parent);
    queue.push([total + guess(id), id]);
  };
  const { segment: s } = start;
  const { segment: e } = end;
  if (s === e && (end.t >= start.t ? s.forward : s.back)) return [spot(start), spot(end)];
  if (s.forward) reach(s.b, s.metres * (1 - start.t) * s.forward, -1);
  if (s.back) reach(s.a, s.metres * start.t * s.back, -1);
  let finish = { total: Infinity, id: -1 };
  for (let next = queue.pop(); next; next = queue.pop()) {
    const [estimate, id] = next;
    if (estimate >= finish.total) break;
    if (done.has(id)) continue;
    done.add(id);
    const total = cost.get(id);
    if (id === e.a && e.forward) finish = [finish, { total: total + e.metres * end.t * e.forward, id }].sort((a, b) => a.total - b.total)[0];
    if (id === e.b && e.back) finish = [finish, { total: total + e.metres * (1 - end.t) * e.back, id }].sort((a, b) => a.total - b.total)[0];
    for (const [other, step] of links[id]) if (!done.has(other)) reach(other, total + step, id);
  }
  if (finish.id < 0) return null;
  const way = [spot(end)];
  for (let id = finish.id; id !== -1; id = before.get(id)) way.push(links[id].length > 2 ? { ...nodes[id], fork: true } : nodes[id]);
  way.push(spot(start));
  return way.reverse();
}

const ON_ROUTE = 25; // how far a path may run from the line of the route and still be the same
// When to go on from a place instead of back the same way: what it must save, and what a metre of the route left out counts for.
const THROUGH = { save: 50, share: 0.8, bend: 2, missed: 0.25 };

/** The easiest way between one spot and every node: {cost, metres, before}. `to`: towards the spot, for one-way streets. */
function reachAll({ links, into }, { segment, t }, to, inside) {
  const [cost, metres, before, done] = [new Map(), new Map(), new Map(), new Set()];
  const queue = createQueue();
  const reach = (id, total, length, parent) => {
    if (total >= (cost.get(id) ?? Infinity) || !inside(id)) return;
    cost.set(id, total);
    metres.set(id, length);
    before.set(id, parent);
    queue.push([total, id]);
  };
  const [ahead, astern] = to ? [segment.back, segment.forward] : [segment.forward, segment.back];
  const [first, last] = [segment.metres * t, segment.metres * (1 - t)];
  if (ahead) reach(segment.b, last * ahead, last, -1);
  if (astern) reach(segment.a, first * astern, first, -1);
  for (let next = queue.pop(); next; next = queue.pop()) {
    const [total, id] = next;
    if (done.has(id)) continue;
    done.add(id);
    for (const [other, step, length] of (to ? into : links)[id]) if (!done.has(other)) reach(other, total + step, metres.get(id) + length, id);
  }
  return { cost, metres, before };
}
/** From there on to a spot on the paths: {cost, metres, via}, where via -1 is straight along the same piece. Null when it cannot be reached. */
function leadTo({ cost, metres }, origin, { segment: s, t }, to) {
  const [up, down] = to ? [s.back, s.forward] : [s.forward, s.back];
  const ways = [];
  if (up && cost.has(s.a)) ways.push({ cost: cost.get(s.a) + s.metres * t * up, metres: metres.get(s.a) + s.metres * t, via: s.a });
  if (down && cost.has(s.b)) ways.push({ cost: cost.get(s.b) + s.metres * (1 - t) * down, metres: metres.get(s.b) + s.metres * (1 - t), via: s.b });
  const along = s === origin.segment && (t >= origin.t ? up : down);
  if (along) { const length = s.metres * Math.abs(t - origin.t); ways.push({ cost: length * along, metres: length, via: -1 }); }
  return ways.reduce((best, one) => (!best || one.cost < best.cost ? one : best), null);
}

/**
 * The best side trip from a route to a place. line: spots of the route close to the place, [{lat, lon, at}] in order.
 * keep: metres along the route that must not be left out; inside(node id): where to look.
 * Gives {at: where to leave the route, way: from there to the place, metres, off: how much of it has no path, added:
 * how much longer the route gets, back: null, or {at, way, metres} when it is shorter to go on from the place than to
 * return the same way}. Null when there is no path.
 */
export function findSide(network, line, place, keep = [], inside = () => true) {
  const { nodes, links } = network;
  const spots = new Map();
  for (const { lat, lon, at } of line) for (const [key, near] of nearby(network, { lat, lon }, ON_ROUTE)) {
    if (!spots.has(key)) spots.set(key, []);
    spots.get(key).push({ ...near, at, from: { lat, lon } });
  }
  const [origin] = [...nearby(network, place)].filter(([key]) => spots.has(key)).map(([key, near]) => ({ ...near, key })).sort((a, b) => a.away - b.away);
  if (!origin) return null;
  const trees = { go: reachAll(network, origin, true, inside) };
  // On foot every way can be walked back.
  trees.back = links === network.into ? trees.go : reachAll(network, origin, false, inside);
  const known = spots.get(origin.key).map((spot) => ({ ...spot, go: leadTo(trees.go, origin, spot, true), back: leadTo(trees.back, origin, spot, false) }));
  const exits = known.filter((spot) => spot.go);
  if (!exits.length) return null;
  /** From the place to the spot of the route. */
  const trace = ({ from, lat, lon, ...spot }, sense) => {
    const way = [from, { lat, lon }];
    for (let id = spot[sense].via; id >= 0; id = trees[sense].before.get(id)) way.push(links[id].length > 2 ? { ...nodes[id], fork: true } : nodes[id]);
    return [...way, { lat: origin.lat, lon: origin.lon }, { lat: place.lat, lon: place.lon }].reverse();
  };
  const exit = exits.reduce((best, one) => (one.go.cost < best.go.cost ? one : best));
  const total = (spot, sense) => spot[sense].metres + spot.away + origin.away;
  let [leave, join, added] = [exit, null, 2 * total(exit, 'go')];
  let limit = Math.min(added - THROUGH.save, added * THROUGH.share);
  for (const a of exits) for (const b of known) {
    if (!b.back || b.at <= a.at) continue;
    const skipped = b.at - a.at;
    const longer = total(a, 'go') + total(b, 'back') - skipped;
    // Never a shortcut, and only a piece that runs straight on: a loop or a spur is there for a reason.
    const score = longer + THROUGH.missed * skipped;
    if (longer < 0 || score >= limit || skipped > THROUGH.bend * distance(a.from, b.from) + ON_ROUTE || keep.some((at) => at > a.at && at < b.at)) continue;
    [leave, join, added, limit] = [a, b, longer, score];
  }
  const way = trace(leave, 'go').reverse();
  const back = join && trace(join, 'back');
  return { at: leave.at, way, metres: routeLength(way), off: origin.away, added, back: back && { at: join.at, way: back, metres: routeLength(back) } };
}

// --- Loading the paths -------------------------------------------------------------------------------

/** The box that a step between two points may wander in. `spare` leaves room for the next steps. */
function boxAroundLeg(a, b, spare = 0) {
  const margin = Math.max(400, distance(a, b) * 0.25) + spare;
  const [one, other] = [boxAround(a, margin), boxAround(b, margin)];
  return { west: Math.min(one.west, other.west), east: Math.max(one.east, other.east), south: Math.min(one.south, other.south), north: Math.max(one.north, other.north) };
}
const holds = (outer, inner) => outer.west <= inner.west && outer.east >= inner.east && outer.south <= inner.south && outer.north >= inner.north;

// For round trips, which need a much wider box: without the small ways that no round trip needs.
const FEWER = { foot: " AND coalesce(tags->>'service', '') NOT IN ('driveway', 'parking_aisle')" };
FEWER.bike = `${FEWER.foot} AND tags->>'highway' NOT IN ('footway', 'steps', 'pedestrian', 'corridor')`;
/** For one box or several. */
export const pathsSql = (boxes, fewer) => `SELECT ST_AsEncodedPolyline(ST_GeometryN(geom, 1), 6) AS p, array_to_string(ARRAY[${WAY_KEYS.map((key) => `tags->>'${key}'`).join(', ')}], '|', '') AS t FROM postpass_line WHERE tags ? 'highway'${FEWER[fewer] || ''} AND (${[].concat(boxes).map(({ west, south, east, north }) => `geom && ST_MakeEnvelope(${[west, south, east, north].map((n) => n.toFixed(5)).join(', ')}, 4326)`).join(' OR ')}) LIMIT ${MAX_WAYS}`;
export const pathsQuery = (boxes) => `[out:json][timeout:25];(${[].concat(boxes).map(({ west, south, east, north }) => `way[highway](${[south, west, north, east].map((n) => n.toFixed(5)).join(',')});`).join('')});out tags geom;`;

export const fromPostpassLines = (data) => data.result.map(({ p, t }) => {
  const values = t.split('|');
  return { tags: Object.fromEntries(WAY_KEYS.map((key, i) => [key, values[i] || undefined])), line: decodeRoute(p || '', 1e6) };
});
export const fromOverpassWays = (data) => data.elements.map(({ tags, geometry = [] }) => ({ tags, line: geometry.filter(Boolean).map(({ lat, lon }) => ({ lat, lon })) }));

/**
 * fetchWays(box, signal) -> ways; isSaved(box): whether a long step costs no server anything. Remembers the last boxes, so that moving a point a little needs no new ones.
 * closures(point) -> what is closed around it, and mark(ways, closures, mode) puts it on the ways. */
export function createPathfinder(fetchWays, isSaved = async () => false, closures = async () => null, mark = (ways) => ways) {
  const recent = []; // {box, ways: Promise, networks: {mode: network}}
  return async function between(from, to, mode, signal) {
    const box = boxAroundLeg(from, to);
    if (distance(from, to) > MAX_LEG && !await isSaved(box)) throw new Error(`over ${MAX_LEG / 1000} km apart, add a point between`);
    let area = recent.find((known) => holds(known.box, box));
    if (!area) {
      const wide = boxAroundLeg(from, to, 400);
      area = { box: wide, networks: {}, ways: fetchWays(wide, signal) };
      recent.unshift(area);
      recent.length = Math.min(recent.length, 5);
      area.ways.catch(() => recent.splice(recent.indexOf(area), 1));
    }
    const [ways, closed] = await Promise.all([area.ways, closures(from)]);
    if (closed !== area.closed) Object.assign(area, { closed, networks: {} });
    // Saved paths with gaps are only for now.
    if (ways.partial && recent.includes(area)) recent.splice(recent.indexOf(area), 1);
    if (ways.length >= MAX_WAYS) throw new Error('too many paths here, add a closer point');
    const way = findWay(area.networks[mode] ??= buildNetwork(closed?.length ? mark(ways, closed, mode) : ways, mode), from, to);
    if (!way) throw new Error(ways.partial ? 'offline, and no saved path leads there' : 'no path was found');
    return way;
  };
}
