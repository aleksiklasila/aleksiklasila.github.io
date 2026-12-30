// Drives in Finland that take longer than the six hours the trip planner answers for: planned in parts by the main roads.
import { fetchTrips, joinTrips } from './directions.js';
import { routeLength } from './route.js';
import { distance, inFinland } from './util.js';

/** Towns where the main roads meet: [lat, lon] */
const TOWNS = [
  [60.2, 24.93], [60.45, 22.27], [61.49, 23.78], [60.98, 25.66], [61.06, 28.19], [61.69, 27.27], [61.48, 21.79], [62.79, 22.84], [63.09, 21.62], [62.24, 25.75], [62.89, 27.68], [62.6, 29.76],
  [63.84, 23.13], [63.07, 25.86], [64.22, 27.73], [65.01, 25.47], [65.74, 24.56], [66.5, 25.73], [65.97, 29.18], [67.42, 26.59], [68.66, 27.54], [67.95, 23.68],
].map(([lat, lon]) => ({ lat, lon }));
const HOP = 340000; // metres as the crow flies that surely take less than six hours
const STOP = 8000; // what one more part counts for, so that there are few
const PAST = 15000; // metres past a town where the way is on the main road again

/** The towns that make the shortest chain from one end to the other, or null. */
export function townsBetween(from, to) {
  const spots = [from, ...TOWNS, to];
  const best = spots.map((_, i) => ({ cost: i ? Infinity : 0, before: null, done: false }));
  for (;;) {
    const at = best.reduce((least, one, i) => (!one.done && one.cost < (best[least]?.cost ?? Infinity) ? i : least), -1);
    if (at < 0) return null;
    if (at === spots.length - 1) break;
    best[at].done = true;
    spots.forEach((spot, i) => {
      const hop = distance(spots[at], spot);
      const cost = best[at].cost + hop + STOP;
      if (hop <= HOP && cost < best[i].cost) Object.assign(best[i], { cost, before: at });
    });
  }
  const chain = [];
  for (let i = best.at(-1).before; i; i = best[i].before) chain.unshift(spots[i]);
  return chain;
}

/** The point that is that far along the line. */
function pointAt(points, metres) {
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    gone += distance(points[i - 1], points[i]);
    if (gone >= metres) return points[i];
  }
  return points.at(-1);
}

/** The drive as one trip, or null when it cannot be put together. when: as in fetchTrips. */
export async function longDrive(from, to, when, signal) {
  const towns = inFinland(from) && inFinland(to) && townsBetween(from, to);
  if (!towns?.length) return null;
  const part = async (a, b) => (await fetchTrips(a, b, 'car', {}, signal))[0];
  // A way through the towns themselves would leave the main road at each. So the parts meet where the way on from the town is on it again.
  const onwards = await Promise.all(towns.map((town, i) => part(town, towns[i + 1] || to)));
  if (onwards.some((one) => !one)) return null;
  const spots = [from, ...onwards.map(({ legs: [{ points }] }) => pointAt(points, Math.min(PAST, routeLength(points) / 2))), to];
  const parts = await Promise.all(spots.slice(1).map((spot, i) => part(spots[i], spot)));
  if (parts.some((one) => !one)) return null;
  const trip = joinTrips(parts, []);
  const start = when?.arrive ? when.time - trip.seconds * 1000 : when?.time || trip.start;
  const [leg] = trip.legs;
  const end = start + trip.seconds * 1000;
  // Where two parts meet is no turn.
  return { ...trip, start, end, legs: [{ ...leg, start, end, named: undefined }] };
}
