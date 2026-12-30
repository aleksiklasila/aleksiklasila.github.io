// A trip from or to another stop when the one it uses is announced as closed. The planner does not know of closed
// stops, so it is asked for the way between open ones close by, and the way to and from them (on foot, by bike or on a hired
// scooter) is put around it.
import { fetchTrips } from './directions.js';
import { fetchStops } from './transit.js';
import { hasClosedStop, noticesAlong, noticesAtStop, noticesOfRide } from './transit-notices.js';
import { distance } from './util.js';

const AROUND = 900; // metres from the closed stop
const APART = 120; // platforms closer together than this are one place to go to
const TRIES = 3; // places at an end, when the other end is fine
const speedOf = (access) => (access === 'bike' ? 4.2 : 1.2); // m/s
// Seconds the planner may take from there: to its platforms, but not back to the closed one.
export const toPlatform = (stop, closed, access) => Math.max(30, Math.min(120, Math.round(distance(stop, closed) / speedOf(access)) - 30));
const CHANGE = 5 * 60000; // what one more change is worth
const MUCH_LATER = 10 * 60000;
const SAVES_LITTLE = 3 * 60000;
const HIRE_SAVES = 120; // seconds: hiring costs money, so it has to be worth it
const wayTime = (metres, access) => metres * 1.3 / speedOf(access) * 1000; // ms, about, for a way that is not straight

/** What of a trip can be helped: {from: the first stop, or null, until: the last one, or null}. In between, the planner decides. */
export function closedEnds(trip) {
  const rides = trip.legs.filter((leg) => leg.ride);
  const at = (leg, end) => leg?.changes?.closed.some((one) => one.end === end);
  return { from: at(rides[0], 'from') ? rides[0].stops[0] : null, until: at(rides.at(-1), 'until') ? rides.at(-1).stops.at(-1) : null };
}

/** A trip passed over for its closed stop, when this one gets there much later: worth a try from an open stop. */
export const passedOver = (list, trip) => (trip.instead || hasClosedStop(trip) ? null : list.find((one) => {
  const { from, until } = closedEnds(one);
  return (from || until) && !one.legs.some((leg) => leg.cancelled) && trip.end - one.end > MUCH_LATER;
}) || null);

/** Open stops near a closed one, those with the least to walk first: person is where you start from or go to. onLine: the stop beside it on the same ride. */
export function openStops(stops, closed, person, notices, onLine = null, tries = TRIES) {
  const open = [...(onLine ? [onLine] : []), ...stops].filter((stop) => distance(stop, closed) > 30 && distance(stop, closed) < AROUND * (stop === onLine ? 2 : 1) && !noticesAtStop(notices, stop).length)
    .sort((a, b) => distance(a, person) - distance(b, person));
  const chosen = [];
  for (const stop of open) if (!chosen.some((one) => distance(one, stop) < APART)) chosen.push(stop);
  const best = chosen.slice(0, tries);
  // The one on the same line is the surest, so it is always among them.
  if (onLine && open.includes(onLine) && !best.some((one) => distance(one, onLine) < APART)) best.splice(tries - 1, 1, onLine);
  return best;
}

/** The first to arrive, or the last to leave, with little changing, that counts on no closed stop. found: [{trips, before, after: ms of walking at the ends}] */
export function bestOpen(found, notices, arrive = false) {
  const good = found.flatMap(({ trips, before = 0, after }) => trips.map((trip) => ({ trip, cost: (arrive ? before - trip.start : trip.end + after) + trip.legs.filter((leg) => leg.ride).length * CHANGE }))).filter(({ trip }) => {
    for (const leg of trip.legs) if (leg.ride) leg.changes = noticesOfRide(notices, leg);
    return trip.legs.some((leg) => leg.ride) && !trip.legs.some((leg) => leg.cancelled) && !hasClosedStop(trip);
  });
  return good.sort((a, b) => a.cost - b.cost)[0]?.trip || null;
}

/** How long the whole way takes by bike, about, in ms, when this trip with the bike along saves next to nothing. */
export function allByBike(trip, from, to) {
  const time = wayTime(distance(from, to), 'bike');
  return time <= trip.seconds * 1000 + SAVES_LITTLE ? time : null;
}

/** The way to or from a stop: by bike, or on foot unless hiring something saves enough time. */
export const quickest = (foot, hire) => (hire && (!foot || hire.seconds + HIRE_SAVES <= foot.seconds) ? hire : foot || null);

/** The rides of a trip with these ways around them, which end and begin when the rides do. */
export function withWalks(trip, before, after) {
  const first = trip.legs.findIndex((leg) => leg.ride);
  const last = trip.legs.findLastIndex((leg) => leg.ride);
  const length = (way) => way.legs.at(-1).end - way.legs[0].start;
  const moved = (way, start) => way.legs.map((leg) => ({ ...leg, start: leg.start - way.legs[0].start + start, end: leg.end - way.legs[0].start + start }));
  const legs = trip.legs.slice(before ? first : 0, after ? last + 1 : undefined);
  if (before) legs.unshift(...moved(before, legs[0].start - length(before)));
  if (after) legs.push(...moved(after, legs.at(-1).end));
  const [start, end] = [legs[0].start, legs.at(-1).end];
  return { ...trip, start, end, seconds: (end - start) / 1000, metres: legs.reduce((sum, leg) => sum + leg.metres, 0), legs };
}

/** trip: one with a closed end. when: as for fetchTrips, or null for now. access: a key of ACCESS. -> a trip with `instead`: [{closed, open}], or null */
export async function tripFromOpenStop(trip, from, to, when, access, signal) {
  const ends = closedEnds(trip);
  const rides = trip.legs.filter((leg) => leg.ride);
  const [notices, atStart, atEnd] = await Promise.all([noticesAlong([from, to]), ends.from ? fetchStops(ends.from, AROUND, signal) : [], ends.until ? fetchStops(ends.until, AROUND, signal) : []]);
  const tries = ends.from && ends.until ? 2 : TRIES;
  const starts = ends.from ? openStops(atStart, ends.from, from, notices, rides[0].stops[1], tries) : [from];
  const goals = ends.until ? openStops(atEnd, ends.until, to, notices, rides.at(-1).stops.at(-2), tries) : [to];
  const pairs = starts.flatMap((a) => goals.map((b) => [a, b]));
  const answers = await Promise.allSettled(pairs.map(async ([a, b]) => {
    const [before, after] = [wayTime(distance(from, a), access), wayTime(distance(b, to), access)];
    const time = when?.arrive ? when.time - after : Math.max(when?.time || 0, Date.now()) + before;
    const trips = await fetchTrips(a, b, 'transit', {
      time, arrive: when?.arrive, access: access === 'bike' || !(ends.from && ends.until) ? access : 'walk', // an end that is fine is reached as before
      nearStart: ends.from && toPlatform(a, ends.from, access), nearEnd: ends.until && toPlatform(b, ends.until, access),
    }, signal);
    return { trips, before, after };
  }));
  signal?.throwIfAborted();
  const found = answers.flatMap(({ value }) => value || []);
  if (!found.length && pairs.length) throw answers[0].reason;
  const best = bestOpen(found, notices, when?.arrive);
  if (!best) return null;
  const used = best.legs.filter((leg) => leg.ride);
  const [on, off] = [used[0].stops[0], used.at(-1).stops.at(-1)];
  const way = async (a, b, mode) => (await fetchTrips(a, b, mode, {}, signal))[0];
  const reach = async (a, b) => {
    if (access === 'bike') return way(a, b, 'bike');
    // Without an answer about what is for hire, one can still walk.
    return quickest(...await Promise.all([way(a, b, 'foot'), access === 'hire' && way(a, b, 'hire').catch((error) => { if (signal?.aborted) throw error; return null; })]));
  };
  const [before, after] = await Promise.all([ends.from && reach(from, on), ends.until && reach(off, to)]);
  if ((ends.from && !before) || (ends.until && !after)) return null;
  return { ...withWalks(best, before, after), instead: [ends.from && { closed: ends.from.name, open: on.name }, ends.until && { closed: ends.until.name, open: off.name }].filter(Boolean) };
}
