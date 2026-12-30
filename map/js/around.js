// A way around a closed road. The trip planner cannot be told to avoid one, so real spots on the roads near
// it are tried as a stop on the way: travel times tell which of them are reached without the closed part.
import { fetchTrips } from './directions.js';
import { boxOf, lineOf, shared } from './drive.js';
import { roundTimes } from './on-the-way.js';
import { alongRoute } from './route.js';
import { askMap } from './sources.js';
import { distance, widen } from './util.js';

const REACHES = [6000, 25000]; // metres around the closed part to look in: near first
const ASKED = 40; // spots per request
const TRIES = 3; // ways that are looked at for real
const SAME = 3; // seconds; travel times that differ less are the same way
const ALIKE = 30; // seconds; ways around that differ less are not worth looking at both
const FIRST = 4; // spots that are tried as the first of two
const ON_WAY = 40; // metres
const FAST = 22; // metres a second, about the most a small road gives

/** Roads between towns and through them, not motorways, which cannot be turned onto everywhere, and no small roads. */
export const roadsSql = ({ west, south, east, north }) => `SELECT round(ST_X(spot)::numeric, 5) AS lon, round(ST_Y(spot)::numeric, 5) AS lat, name, ref, size FROM (
  SELECT ST_LineInterpolatePoint(ST_GeometryN(geom, 1), 0.5) AS spot, tags->>'name' AS name, tags->>'ref' AS ref, CASE WHEN tags->>'highway' IN ('trunk', 'primary', 'secondary') THEN 1 ELSE 2 END AS size,
    row_number() OVER (PARTITION BY floor(ST_X(ST_StartPoint(ST_GeometryN(geom, 1))) * ${(30 / (east - west)).toFixed(3)}), floor(ST_Y(ST_StartPoint(ST_GeometryN(geom, 1))) * ${(30 / (north - south)).toFixed(3)}), tags->>'ref' ORDER BY ST_Length(geom) DESC) AS place
  FROM postpass_line WHERE geom && ST_MakeEnvelope(${[west, south, east, north].map((n) => n.toFixed(4)).join(',')},4326) AND tags->>'highway' IN ('trunk', 'primary', 'secondary', 'tertiary')
    AND COALESCE(tags->>'access', 'yes') NOT IN ('no', 'private') AND COALESCE(tags->>'motor_vehicle', 'yes') NOT IN ('no', 'private')) AS roads WHERE place = 1 LIMIT 600`;

/** Up to `size` of them, spread out: always the one farthest from those already taken. */
export function scatter(spots, size) {
  const left = spots.map((spot) => ({ spot, gap: Infinity }));
  const taken = [];
  while (taken.length < size && left.length) {
    const next = left.reduce((a, b) => (b.gap > a.gap ? b : a));
    left.splice(left.indexOf(next), 1);
    taken.push(next.spot);
    for (const one of left) one.gap = Math.min(one.gap, distance(one.spot, next.spot));
  }
  return taken;
}

/**
 * Which spots are reached without the closed part, and which are left without it. A way leads through a place when
 * going by way of it takes no longer. Times in seconds, a list with one for each spot: there (start to spot), on (spot
 * to end). inside: places in the closed part, each {past: start to it, from: it to the end, after: [it to spot], before: [spot to it]}.
 */
export function freeOf({ there, on, inside }) {
  const avoids = (whole, a, b) => a === null || b === null || whole < a + b - SAME;
  return {
    reached: there.map((seconds, i) => seconds !== null && inside.every(({ past, after }) => avoids(seconds, past, after[i]))),
    left: on.map((seconds, i) => seconds !== null && inside.every(({ from, before }) => avoids(seconds, before[i], from))),
    between: (seconds, i, k) => seconds !== null && inside.every(({ before, after }) => avoids(seconds, before[i], after[k])),
  };
}

const at = (points, metres) => {
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const step = distance(points[i - 1], points[i]);
    if (gone + step >= metres) { const t = step ? (metres - gone) / step : 0; return { lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * t, lon: points[i - 1].lon + (points[i].lon - points[i - 1].lon) * t }; }
    gone += step;
  }
  return points.at(-1);
};

/**
 * closed: {lines, from, to}, metres along `points`; part: [from, to], the metres between which a new stop would go.
 * -> {stops: [{lat, lon}], road, extra}: one or two stops that lead around, and how many seconds longer it takes, or null when none was found.
 */
export async function findAround(points, closed, part, signal) {
  if (closed.from < part[0] + 150 || closed.to > part[1] - 150) throw new Error('The closed part is where the drive starts, stops or ends');
  const length = closed.to - closed.from;
  const inside = [...new Set(length < 150 ? [closed.from + length / 2] : [closed.from + 40, ...(length > 1500 ? [closed.from + length / 2] : []), closed.to - 40])].map((metres) => at(points, metres));
  // As spots of the way itself they are on a road, which the place somebody chose need not be.
  const [start, end] = part.map((metres) => at(points, metres));
  const box = boxOf([...closed.lines.flat(), ...inside]);
  for (const reach of REACHES) {
    const roads = (await askMap(roadsSql(widen(box, reach)), signal)).map((row) => ({ ...row, lat: Number(row.lat), lon: Number(row.lon) }));
    // On the way itself there is nothing to gain.
    const beside = new Set(alongRoute(points, roads, ON_WAY).map(({ lat, lon }) => `${lat},${lon}`));
    const spots = scatter(roads.filter(({ lat, lon }) => !beside.has(`${lat},${lon}`)), ASKED);
    if (!spots.length) continue;
    const [there, on, ...each] = await Promise.all([
      roundTimes(start, [...spots, ...inside], false, signal), roundTimes(end, [...spots, ...inside], true, signal),
      ...inside.flatMap((one) => [roundTimes(one, spots, false, signal), roundTimes(one, spots, true, signal)]),
    ]);
    const count = spots.length;
    const straight = there[count] === null || on[count] === null ? null : there[count] + on[count]; // through the closed part
    const free = freeOf({ there: there.slice(0, count), on: on.slice(0, count), inside: inside.map((_, n) => ({ past: there[count + n], from: on[count + n], after: each[2 * n], before: each[2 * n + 1] })) });
    const all = spots.map((_, i) => i);
    const ways = all.filter((i) => free.reached[i] && free.left[i]).map((i) => ({ via: [i], seconds: there[i] + on[i] }));
    // The fastest way to every single spot may lead through the closed part, even where small roads go around it.
    // Then two spots after each other: one that is reached without it, and one that is left without it.
    const last = all.filter((i) => free.left[i]);
    const first = !last.length ? [] : all.filter((i) => free.reached[i] && !free.left[i])
      .map((i) => ({ i, least: Math.min(...last.map((k) => there[i] + distance(spots[i], spots[k]) / FAST + on[k])) })).sort((a, b) => a.least - b.least).slice(0, FIRST).map(({ i }) => i);
    if (ways.length < 3 && first.length) {
      const times = await Promise.all(first.map((i) => roundTimes(spots[i], last.map((k) => spots[k]), false, signal)));
      first.forEach((i, row) => last.forEach((k, column) => {
        const seconds = times[row][column];
        if (free.between(seconds, i, k)) ways.push({ via: [i, k], seconds: there[i] + seconds + on[k] });
      }));
    }
    ways.sort((a, b) => a.seconds - b.seconds);
    // Several spots on the same way around take equally long; one of them is enough.
    const tries = ways.filter((one, i) => !i || one.seconds - ways[i - 1].seconds > ALIKE).slice(0, TRIES);
    for (const { via, seconds } of tries) {
      const stops = via.map((i) => spots[i]);
      const legs = [start, ...stops, end];
      const trips = await Promise.all(legs.slice(1).map((to, i) => fetchTrips(legs[i], to, 'car', {}, signal)));
      if (trips.some((list) => !list.length)) continue;
      const met = shared(lineOf(trips.flatMap(([trip]) => trip.legs[0].points)), closed.lines, 25);
      if (met && !(met.along === 0 && met.away > 15)) continue;
      return { stops: stops.map(({ lat, lon }) => ({ lat, lon })), road: [...new Set(stops.map((spot) => (spot.ref ? `road ${spot.ref}` : spot.name)).filter(Boolean))].join(' and '), extra: straight === null ? null : seconds - straight };
    }
  }
  return null;
}
