// Changing course on the way: back to a route that was left, back to the start, stops in between, and when to turn back.
import { turnsOnRoute } from './directions.js';
import { routeLength } from './route.js';
import { distance, formatClock, nearestOnSegment } from './util.js';

const HOUR = 3600000;
const DETOUR = 1.4; // paths are about this much longer than a straight line
const SKIP = 0.2; // what a metre of the route left out counts for, in metres of walking
const JOIN = 30; // metres around the place where old and new turns meet
const RESERVE = [HOUR / 6, 0.1]; // time to spare: at least 10 minutes, or a tenth of the way

/**
 * Where to return to a route: near `place`, not before `since` metres along it, and without skipping much.
 * {at, segment, lat, lon, distance}
 */
export function rejoinSpot(points, place, since = 0) {
  let best = { cost: Infinity };
  let start = 0;
  for (let segment = 0; segment < points.length - 1; segment++) {
    const [a, b] = [points[segment], points[segment + 1]];
    const length = distance(a, b);
    if (start + length >= since) {
      const near = nearestOnSegment(place, a, b);
      const t = Math.max(near.t, length ? (since - start) / length : 0);
      const spot = { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
      const at = start + length * t;
      const away = distance(place, spot);
      const cost = away * DETOUR + (at - since) * SKIP;
      if (cost < best.cost) best = { cost, at, segment, ...spot, distance: away };
    }
    start += length;
  }
  return best;
}

/**
 * A new beginning for a route. lead: points from where you are to `spot`, which is on the route.
 * route: {points, indexes: which points are stops, turns, named: [{name, at}]}. Gives the same for the new route.
 */
export function joinRoute(lead, spot, { points, indexes = null, turns = null, named = [] }) {
  const start = [...lead.slice(0, -1), { ...lead.at(-1), fork: true }];
  const skipped = spot.segment + 1 + (distance(points[spot.segment + 1], spot) < 0.5 ? 1 : 0);
  const rest = points.slice(skipped);
  const all = [...start, ...rest];
  const length = routeLength(start);
  const move = length - spot.at;
  const moved = (list) => list.map((one) => ({ ...one, at: one.at + move }));
  const kept = (indexes || points.map((_, i) => i)).filter((i) => i >= skipped).map((i) => i - skipped + start.length);
  return {
    points: all,
    indexes: [...new Set([0, start.length - 1, ...kept, all.length - 1])].sort((a, b) => a - b),
    turns: turns && [...turnsOnRoute(all).filter((turn) => turn.at <= length + JOIN), ...moved(turns.filter((turn) => turn.at > spot.at + JOIN))],
    named: moved(named.filter((stop) => stop.at > spot.at + 1)),
  };
}

/** The place `at` metres along a route: {at, segment, lat, lon}. */
export function spotAt(points, at) {
  let start = 0;
  for (let segment = 0; segment < points.length - 1; segment++) {
    const [a, b] = [points[segment], points[segment + 1]];
    const length = distance(a, b);
    if (start + length >= at || segment === points.length - 2) {
      const t = length ? Math.min(1, Math.max(0, (at - start) / length)) : 0;
      return { at: start + length * t, segment, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
    }
    start += length;
  }
}
/** Puts another way, both ends included, between two spots of a route. route and answer as in joinRoute(). */
export function splice(route, from, to, way) {
  const line = [from, ...way, to].map(({ lat, lon, fork }) => ({ lat, lon, ...(fork && { fork }) }));
  const next = sideTrip(route, from, line.slice(0, -1), '', { spot: to, way: line.slice(-2) });
  // A stop right where the new way begins stays one. What was only a corner of the new way is none.
  const starts = route.indexes?.some((i) => distance(route.points[i], from) < 0.5);
  const stop = next.named.find((one) => one.name === '');
  const corner = spotAt(next.points, stop.at);
  return { ...next, named: next.named.filter((one) => one !== stop), indexes: [...new Set([...next.indexes.filter((i) => distance(next.points[i], corner) > 0.5 || i === 0 || i === next.points.length - 1), ...(starts ? [from.segment + 1] : [])])].sort((a, b) => a - b) };
}
/** What is left of a route from `at` metres on. route and answer as in joinRoute(). */
export function routeFrom(route, at) {
  const spot = spotAt(route.points, at);
  return joinRoute([{ lat: spot.lat, lon: spot.lon }], spot, route);
}
/**
 * A side trip: leaves the route at `spot` along `way`, whose last point is the stop, and comes back the same way. Or
 * back: {spot, way}: goes on from the stop along another way to a later spot, and the route in between is left out.
 */
export function sideTrip({ points, indexes = [0, points.length - 1], turns = null, named = [] }, spot, way, name, back = null) {
  const end = back?.spot || spot;
  const before = points.slice(0, spot.segment + 1);
  const rest = points.slice(end.segment + 1);
  const exit = { lat: spot.lat, lon: spot.lon, fork: true };
  const inner = way.slice(1, -1);
  const stop = { lat: way.at(-1).lat, lon: way.at(-1).lon, fork: true };
  const entry = { lat: end.lat, lon: end.lon, fork: true };
  const onward = back ? back.way.slice(1, -1) : inner.toReversed();
  const all = [...before, exit, ...inner, stop, ...onward, entry, ...rest];
  const there = routeLength([exit, ...inner, stop]);
  const added = all.length - points.length;
  const whole = there + routeLength([stop, ...onward, entry]);
  const moved = (one) => ({ ...one, at: one.at + whole - (end.at - spot.at) });
  return {
    points: all,
    indexes: [...new Set([...indexes.flatMap((i) => (i <= spot.segment ? i : i > end.segment ? i + added : [])), before.length + 1 + inner.length])].sort((a, b) => a - b),
    turns: turns && [
      ...turns.filter((turn) => turn.at < spot.at - JOIN),
      ...turnsOnRoute(all).filter((turn) => turn.at >= spot.at - JOIN && turn.at <= spot.at + whole + JOIN),
      ...turns.filter((turn) => turn.at > end.at + JOIN).map(moved),
    ],
    named: [...named.filter((one) => one.at <= spot.at), { name, at: spot.at + there }, ...named.filter((one) => one.at > end.at).map(moved)],
  };
}

/**
 * Whether there is still time. goal: 'end' of the route or back at its 'start'; times in ms, the rest in hours:
 * left to the end, back to the start the way you came, whole from the end to the start.
 * state: ok, tight, turn (back by `turn`), now (turn back now) or late.
 */
export function timeLimit({ goal, deadline, now, left, back = 0, whole = 0 }) {
  const reserve = (hours) => Math.max(RESERVE[0], hours * HOUR * RESERVE[1]);
  if (goal === 'end') {
    const there = now + left * HOUR;
    return { goal, deadline, there, state: there > deadline ? 'late' : there + reserve(left) > deadline ? 'tight' : 'ok' };
  }
  const planned = now + (left + whole) * HOUR;
  if (planned + reserve(left + whole) <= deadline) return { goal, deadline, there: planned, state: 'ok' };
  const there = now + back * HOUR;
  const spare = deadline - reserve(back) - there;
  // Every minute further out costs one more on the way back.
  return { goal, deadline, there, state: there > deadline ? 'late' : spare <= 0 ? 'now' : 'turn', turn: now + spare / 2 };
}

export function limitText({ goal, deadline, there, state, turn }) {
  const by = formatClock(deadline);
  const over = Math.max(1, Math.round((there - deadline) / 60000));
  if (goal === 'end') return { ok: `In time for ${by}`, tight: `Only just in time for ${by}`, late: `About ${over} min too late for ${by}` }[state];
  return {
    ok: `Back at the start about ${formatClock(there)}, in time for ${by}`,
    turn: `Turn back by ${formatClock(turn)} to be at the start by ${by}`,
    now: `Turn back now to be at the start by ${by}`,
    late: `Back at the start about ${formatClock(there)} at best, ${over} min after ${by}`,
  }[state];
}

/** For a time field, whatever way the reader writes clocks. */
export const clockValue = (time) => { const at = new Date(time); return [at.getHours(), at.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':'); };
/** "14:30" as the next time the clock shows that. */
export function nextTime(clock, now = Date.now()) {
  const [hours, minutes] = clock.split(':').map(Number);
  const time = new Date(now);
  time.setHours(hours, minutes, 0, 0);
  if (time <= now) time.setDate(time.getDate() + 1);
  return time.getTime();
}

/** The order of stops that makes the way from start to end shortest in straight lines. Few enough stops to try all. */
export function bestOrder(from, stops, to) {
  let best = { length: Infinity, order: stops };
  const go = (here, left, order, length) => {
    if (length >= best.length) return;
    if (!left.length) {
      const whole = length + distance(here, to);
      if (whole < best.length - 1) best = { length: whole, order };
      return;
    }
    left.forEach((stop, i) => go(stop, left.toSpliced(i, 1), [...order, stop], length + distance(here, stop)));
  };
  go(from, stops, [], 0);
  return best.order;
}
