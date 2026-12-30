// Suggests round trips of a wanted length along paths: points on a circle through the start, joined by the
// easiest ways between them, where using the same path twice costs more.
import { buildNetwork, createQueue } from './paths.js';
import { boxAround, distance } from './util.js';

const REPEAT = 5; // how much longer a metre feels the second time
const CORNERS = 3; // points on the circle besides the start
const TRIES = 4; // attempts to get the length right
const CLOSE = 0.08;
const TOO_FAR_OFF = 0.35;
const SAME = 0.45; // suggestions sharing more than this are the same trip
const SNAP = 500;
const HEADINGS = 10;

/** One colour per suggestion; they carry a number as well. */
export const LOOP_COLORS = ['#d1480a', '#0b66c3', '#00806b'];
export const lengthsFor = (activity) => (activity === 'cycling' ? [10, 15, 20, 30] : [3, 5, 8, 10, 15, 20]);
/** A circle through the start reaches as far as its width, and paths wander outside it. */
export const loopBox = (start, metres) => boxAround(start, Math.max(1000, metres * 0.4));

/** The nearest point of the network that hangs together with `group`, when given. */
function nearestNode({ nodes, root, links }, point, group = null) {
  const kx = Math.cos(point.lat * Math.PI / 180);
  let best = { away: Infinity, id: -1 };
  for (let id = 0; id < nodes.length; id++) {
    const away = Math.hypot((nodes[id].lon - point.lon) * kx, nodes[id].lat - point.lat);
    if (away < best.away && links[id].length && (group == null || root(id) === group)) best = { away, id };
  }
  return best.id < 0 ? null : { id: best.id, metres: distance(nodes[best.id], point) };
}

/** The biggest connected set of paths near the start: a loop is not possible from a path that leads nowhere. */
function startNode(network, start) {
  const sizes = new Map();
  network.nodes.forEach((_, id) => { const group = network.root(id); sizes.set(group, (sizes.get(group) || 0) + 1); });
  return [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([group]) => ({ group, ...nearestNode(network, start, group) }))
    .filter(({ metres }) => metres <= SNAP).sort((a, b) => a.metres - b.metres)[0] || null;
}

const edgeOf = (a, b, count) => (a < b ? a * count + b : b * count + a);

function wayBetween({ nodes, links }, from, to, used, work) {
  const { cost, before, stamp } = work;
  const round = ++work.round;
  const target = nodes[to];
  const queue = createQueue();
  const set = (id, value, parent) => { stamp[id] = round; cost[id] = value; before[id] = parent; queue.push([value + distance(nodes[id], target), id, value]); };
  set(from, 0, -1);
  for (let next = queue.pop(); next; next = queue.pop()) {
    const [, id, value] = next;
    if (value > cost[id]) continue; // found a better way there since
    if (id === to) {
      const way = [];
      for (let at = to; at !== -1; at = before[at]) way.push(at);
      return way.reverse();
    }
    for (const [other, step] of links[id]) {
      const total = value + step * (used.has(edgeOf(id, other, nodes.length)) ? REPEAT : 1);
      if (stamp[other] !== round || total < cost[other]) set(other, total, id);
    }
  }
  return null;
}

/** Cuts out detours that go somewhere and come back the same way. The way out of a dead end at the start stays. */
export function withoutSpurs(way) {
  const kept = [];
  for (const id of way) {
    if (kept.length > 1 && kept.at(-2) === id) kept.pop();
    else if (kept.at(-1) !== id) kept.push(id);
  }
  return kept;
}

function measure({ nodes, links }, way) {
  const edges = new Map();
  let [metres, repeated, felt, easy] = [0, 0, 0, 0];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const length = distance(nodes[a], nodes[b]);
    const cost = links[a].reduce((least, [other, step]) => (other === b ? Math.min(least, step) : least), Infinity);
    const edge = edgeOf(a, b, nodes.length);
    metres += length;
    felt += cost;
    if (cost <= length * 1.21) easy += length;
    if (edges.has(edge)) repeated += length;
    edges.set(edge, length);
  }
  return { metres, edges, repeated: repeated / metres, easy: easy / metres, effort: felt / metres };
}

function shared(a, b) {
  let sum = 0;
  let all = 0;
  for (const [edge, length] of a.edges) { all += length; if (b.edges.has(edge)) sum += length; }
  return sum / all;
}

/**
 * Up to `count` round trips: [{points, metres, repeated, easy, stops}], the best first. `turn` (degrees) looks in
 * other directions. Runs a direction at a time, so that the page stays usable.
 */
export async function findLoops(network, start, wanted, { count = 3, turn = 0, signal } = {}) {
  const from = startNode(network, start);
  if (!from) throw new Error(`no connected paths within ${SNAP} m of the start`);
  const { nodes } = network;
  const home = nodes[from.id];
  const work = { cost: new Float64Array(nodes.length), before: new Int32Array(nodes.length), stamp: new Int32Array(nodes.length), round: 0 };
  const kx = 111195 * Math.cos(home.lat * Math.PI / 180);
  const found = [];
  for (let h = 0; h < HEADINGS; h++) {
    await new Promise((done) => { setTimeout(done); });
    signal?.throwIfAborted();
    const heading = (turn + (h * 360) / HEADINGS) * Math.PI / 180;
    let radius = wanted / (2 * Math.PI) / 1.25; // ways between points are about this much longer than the circle
    let best = null;
    for (let attempt = 0; attempt < TRIES; attempt++) {
      const middle = { x: Math.sin(heading) * radius, y: Math.cos(heading) * radius };
      const corners = Array.from({ length: CORNERS }, (_, i) => {
        const angle = heading + Math.PI + ((i + 1) * 2 * Math.PI) / (CORNERS + 1);
        return nearestNode(network, { lat: home.lat + (middle.y + Math.cos(angle) * radius) / 111195, lon: home.lon + (middle.x + Math.sin(angle) * radius) / kx }, from.group)?.id;
      });
      const used = new Set();
      let way = [from.id];
      for (const to of [...corners, from.id]) {
        if (to === way.at(-1)) continue;
        const leg = wayBetween(network, way.at(-1), to, used, work);
        if (!leg) { way = null; break; }
        for (let i = 1; i < leg.length; i++) used.add(edgeOf(leg[i - 1], leg[i], nodes.length));
        way = [...way, ...leg.slice(1)];
      }
      way &&= withoutSpurs(way);
      if (!way || way.length < 4) break;
      const loop = { way, ...measure(network, way) };
      const off = Math.abs(loop.metres - wanted) / wanted;
      loop.score = off * 1.5 + loop.repeated * 3 + (loop.effort - 1);
      if (off <= TOO_FAR_OFF && (!best || loop.score < best.score)) best = loop;
      if (off < CLOSE) break;
      radius *= Math.min(1.6, Math.max(0.6, wanted / loop.metres));
    }
    if (best) found.push(best);
  }
  found.sort((a, b) => a.score - b.score);
  const chosen = [];
  for (const loop of found) if (chosen.length < count && loop.repeated < 0.5 && !chosen.some((other) => shared(loop, other) > SAME)) chosen.push(loop);
  return chosen.map(({ way, metres, repeated, easy }) => {
    const points = way.map((id) => ({ lat: nodes[id].lat, lon: nodes[id].lon }));
    return { points, metres, repeated, easy, stops: thirds(points, metres) };
  });
}

/** Which points stay to drag when it becomes a route: the start, two on the way, and the end. */
function thirds(points, metres) {
  const stops = [0];
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    at += distance(points[i - 1], points[i]);
    if (stops.length < 3 && at >= (metres * stops.length) / 3) stops.push(i);
  }
  return [...stops, points.length - 1];
}

/** suggest(start, metres, mode, turn, signal) -> round trips. Keeps the last network for asking again. */
export function createLoopFinder(fetchWays, closures = async () => null, mark = (ways) => ways) {
  let last = null;
  return async function suggest(start, metres, mode, turn, signal) {
    const same = last && last.mode === mode && last.metres >= metres && distance(last.start, start) < 50;
    if (!same) {
      // In a big city the server leaves some ways out. That means fewer choices, but no wrong ones.
      const [ways, closed] = await Promise.all([fetchWays(loopBox(start, metres), signal, mode), closures(start)]);
      last = { start, metres, mode, network: buildNetwork(closed?.length ? mark(ways, closed, mode) : ways, mode) };
    }
    return findLoops(last.network, start, metres, { turn, signal });
  };
}
