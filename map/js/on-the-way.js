// Stops along a trip: what there is of a kind near the way, how much longer each makes the trip, and whether it is
// open by the time you get there.
import { chargingIn, forTrip } from './charging.js';
import { PLACE_CATEGORIES } from './config.js';
import { TRAVEL } from './directions.js';
import { stateNow } from './facts.js';
import { savedStops } from './packs.js';
import { alongRoute, routeLength, sampleRoute, simplifyRoute } from './route.js';
import { isService, normalizeServices } from './services.js';
import { PRIVATE_COFFEE, askMap, normalizePlaces } from './sources.js';
import { askTransit } from './transit.js';
import { distance, fetchJson, inFinland } from './util.js';

/** What to look for on each kind of trip, and how far from the way in metres. */
export const ON_THE_WAY = {
  foot: { reach: 600, kinds: ['food', 'grocery', 'water', 'toilet', 'shelter', 'fire', 'sleep'] },
  bike: { reach: 1500, kinds: ['food', 'grocery', 'water', 'toilet', 'gear', 'shelter', 'sleep'] },
  car: { reach: 3000, kinds: ['fuel', 'charging', 'food', 'grocery', 'toilet', 'sleep', 'swim'] },
};
/** Names short enough for a row of buttons. */
export const SHORT = { food: 'Food', grocery: 'Shop', water: 'Water', toilet: 'Toilet', shelter: 'Shelter', fire: 'Fire spot', sleep: 'Bed', gear: 'Bike shop', fuel: 'Fuel', charging: 'Charging', swim: 'Beach' };
const STRETCHES = 8; // equal parts of the trip, so that the stops do not all come from the town it starts in
const PER_STRETCH = 8;
const ASKED = 24; // detours looked up at a time
const SHOWN = 8;
const PATIENCE = 12000; // it usually takes 1 to 2 seconds, but can get stuck
const BOXES = 24;
const MAX_LINE = 120;
const MAX_SECONDS = 21600; // the most the planner accepts here
const SPEED = { foot: 1.2, bike: 4.2, car: 14 }; // metres a second, for the rough detours

/** OpenStreetMap's tags of a kind: [{key: [values]}], all keys of one entry together. */
const tagsOf = (kind) => {
  const { service, match } = PLACE_CATEGORIES[kind];
  return service ? Object.entries(service).map(([key, values]) => ({ [key]: Object.keys(values) })) : match.map((tags) => Object.fromEntries(Object.entries(tags).map(([key, value]) => [key, [value]])));
};
const lineOf = (points) => simplifyRoute(points, MAX_LINE);

/** Boxes that together cover everything within `reach` metres of the line. */
export function boxesAlong(points, reach) {
  const parts = sampleRoute(points, BOXES + 1);
  // The line bends between the samples, so each box holds every point of its piece.
  const starts = [0];
  for (let i = 1; i < points.length; i++) starts.push(starts[i - 1] + distance(points[i - 1], points[i]));
  const south = reach / 111000;
  return parts.slice(1).map((end, i) => {
    const piece = [parts[i], end, ...points.filter((_, k) => starts[k] >= parts[i].at && starts[k] <= end.at)];
    const [lats, lons] = [piece.map((p) => p.lat), piece.map((p) => p.lon)];
    const east = south / Math.cos(Math.max(...lats.map(Math.abs)) * Math.PI / 180);
    return { south: Math.min(...lats) - south, north: Math.max(...lats) + south, west: Math.min(...lons) - east, east: Math.max(...lons) + east };
  });
}

const conditions = (kind) => tagsOf(kind).map((tags) => `(${Object.entries(tags).map(([key, values]) => `tags->>'${key}' IN (${values.map((value) => `'${value}'`).join(',')})`).join(' AND ')})`).join(' OR ');
/** The nearest of each kind on every stretch of the way. */
export function stopsSql(points, kinds, reach) {
  const line = lineOf(points).map((p) => `${p.lon.toFixed(5)} ${p.lat.toFixed(5)}`).join(',');
  const kindOf = `CASE ${kinds.map((kind) => `WHEN ${conditions(kind)} THEN '${kind}'`).join(' ')} END`;
  // Plain boxes along the way: with a computed corridor the database often picks a plan that takes minutes.
  const boxes = boxesAlong(points, reach).map((box) => `geom && ST_MakeEnvelope(${[box.west, box.south, box.east, box.north].map((n) => n.toFixed(4)).join(',')},4326)`).join(' OR ');
  return `WITH way AS (SELECT ST_GeomFromText('LINESTRING(${line})', 4326) AS line), found AS MATERIALIZED (SELECT osm_type, osm_id, tags, ST_PointOnSurface(geom) AS spot FROM postpass_pointpolygon WHERE (${boxes}) AND (${kinds.map(conditions).join(' OR ')}))
    SELECT type, id, tags, lon, lat FROM (SELECT *, row_number() OVER (PARTITION BY kind, least(${STRETCHES - 1}, floor(at * ${STRETCHES})) ORDER BY away) AS place FROM (
      SELECT ${kindOf} AS kind, osm_type AS type, osm_id AS id, tags, round(ST_X(spot)::numeric, 6) AS lon, round(ST_Y(spot)::numeric, 6) AS lat,
        ST_LineLocatePoint(line, spot) AS at, ST_Distance(spot::geography, line::geography) AS away
      FROM found CROSS JOIN way) AS near WHERE away <= ${reach}) AS ranked
    WHERE place <= ${PER_STRETCH * 2}`;
}
export function stopsQuery(points, kinds, reach) {
  const around = `(around:${reach},${lineOf(points).map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join(',')})`;
  return `[out:json][timeout:30];(${kinds.flatMap(tagsOf).map((tags) => `nwr${Object.entries(tags).map(([key, values]) => `["${key}"~"^(${values.join('|')})$"]`).join('')}${around};`).join('')});out center tags ${kinds.length > 1 ? 3000 : 600};`;
}

const TYPES = { N: 'node', W: 'way', R: 'relation' };
export function normalizeFound(rows, kinds) {
  const outdoors = () => normalizePlaces({ elements: rows.map((row) => ({ ...row, type: TYPES[row.type] || row.type, ...(row.lat && { lat: Number(row.lat), lon: Number(row.lon) }) })) }).places;
  return [...(kinds.some(isService) ? normalizeServices(rows) : []), ...(kinds.every(isService) ? [] : outdoors())].filter((place) => kinds.includes(place.category));
}

/** Up to `size` of them from all along the trip: the best of each stretch, then the second best and so on. Best first. */
export function spread(list, total, size, order) {
  const taken = new Map();
  return [...list].sort(order).map((item) => {
    const stretch = Math.min(STRETCHES - 1, Math.floor(item.at / total * STRETCHES));
    taken.set(stretch, (taken.get(stretch) || 0) + 1);
    return { item, turn: taken.get(stretch) };
  }).sort((a, b) => a.turn - b.turn).slice(0, size).map(({ item }) => item);
}

/** From two servers in turn. */
async function askStops(points, kinds, reach, signal, patience) {
  let problem;
  for (const ask of [
    () => askMap(stopsSql(points, kinds, reach), AbortSignal.any([signal, AbortSignal.timeout(patience)].filter(Boolean))),
    async () => (await fetchJson(PRIVATE_COFFEE, { method: 'POST', body: new URLSearchParams({ data: stopsQuery(points, kinds, reach) }), signal, timeout: 40000 })).elements,
  ]) {
    try {
      return normalizeFound(await ask(), kinds);
    } catch (error) {
      if (signal?.aborted) throw error;
      problem = error;
    }
  }
  throw problem;
}
/** Every kind that can be looked for on foot or by bike, to be kept with a route. */
const KEPT = [...new Set([...ON_THE_WAY.foot.kinds, ...ON_THE_WAY.bike.kinds])];
export const stopsToKeep = (points, signal) => askStops(points, KEPT, ON_THE_WAY.bike.reach, signal, 30000);

/**
 * The places of a kind near the line, those out of use left out: {places: [{...place, at, distance}]}, with
 * `saved` (ms) when they were kept with this route, or `partial` when they are only what happens to be known.
 */
export async function findStops(points, kind, mode, signal, loaded = []) {
  if (kind !== 'charging' || !points.some(inFinland)) return findMapped(points, kind, mode, signal, loaded);
  // The operators tell what works and what is free. OpenStreetMap is for the part of the way that is not in Finland.
  const { reach } = ON_THE_WAY[mode];
  const [own, mapped] = await Promise.allSettled([chargingIn(boxesAlong(points, reach), signal), findMapped(points, kind, mode, signal, loaded)]);
  if (signal?.aborted) throw signal.reason;
  if (own.status === 'rejected') { if (mapped.status === 'rejected') throw mapped.reason; return mapped.value; }
  const abroad = (mapped.value?.places || []).filter((place) => !inFinland(place));
  return { places: near(points, [...forTrip(own.value.sites), ...abroad], reach, mode) };
}
async function findMapped(points, kind, mode, signal, loaded) {
  const { reach } = ON_THE_WAY[mode];
  const of = (places) => near(points, places.filter((place) => place.category === kind), reach, mode);
  const kept = mode !== 'car' && KEPT.includes(kind) ? await savedStops(points).catch(() => null) : null;
  // Kept with the route: an answer at once, which matters most where the connection is weak.
  if (kept?.whole && kept.fresh) return { places: of(kept.places), saved: kept.time };
  try {
    return { places: near(points, await askStops(points, [kind], reach, signal, PATIENCE), reach, mode) };
  } catch (error) {
    if (signal?.aborted) throw error;
    if (kept?.whole) return { places: of(kept.places), saved: kept.time };
    const places = of([...new Map([...(kept?.places || []), ...loaded].map((place) => [place.id, place])).values()]);
    if (!places.length) throw error;
    return { places, partial: true };
  }
}
function near(points, places, reach, mode) {
  const usable = places.filter((place) => !place.shut && !(mode === 'car' && place.warn?.includes('Not for cars')));
  return spread(alongRoute(points, usable, reach), routeLength(points), ASKED, (a, b) => a.distance - b.distance);
}

const spot = ({ lat, lon }) => `${lat.toFixed(5)};${lon.toFixed(5)}`;
/** Seconds between one place and each of many, null where there is no way. */
async function secondsTo(one, many, mode, back, signal, matching = 250) {
  const { ask, hours } = TRAVEL[mode];
  const answer = await askTransit('v1/one-to-many', { one: spot(one), many: many.map(spot).join(','), mode: ask, max: Math.min(MAX_SECONDS, hours * 3600), maxMatchingDistance: matching, arriveBy: back }, signal);
  return many.map((_, i) => (Number.isFinite(answer[i]?.duration) ? answer[i].duration : null));
}

/** How long the walk to one place takes from each of many. */
export const walksTo = (one, many, signal) => secondsTo(one, many, 'foot', true, signal);
/** The same by car between spots that are on a road, so that the opposite carriageway is not taken for this one. */
export const roundTimes = (one, many, back, signal) => secondsTo(one, many, 'car', back, signal, 12);

/**
 * Adds to each place: `part`, after which of the trip's stops it comes; `detour` in seconds; `arrival` in ms.
 * spots: the start, the stops there already are and the end. Those that cannot be reached are left out.
 * rough: the planner did not answer, so the detours are only guessed from how far off the way they are.
 */
export async function addDetours(trip, spots, places, signal) {
  const [{ points, named = [] }] = trip.legs;
  const total = routeLength(points) || 1;
  const cuts = [0, ...named.map((stop) => stop.at), total];
  const timeAt = (at) => trip.start + trip.seconds * 1000 * at / total;
  const parted = places.map((place) => ({ ...place, part: named.filter((stop) => stop.at <= place.at).length }));
  try {
    const parts = await Promise.all([...new Set(parted.map((place) => place.part))].map(async (part) => {
      const group = parted.filter((place) => place.part === part);
      const [there, back] = await Promise.all([secondsTo(spots[part], [...group, spots[part + 1]], trip.mode, false, signal), secondsTo(spots[part + 1], group, trip.mode, true, signal)]);
      const straight = there.at(-1);
      if (straight === null) throw new Error('no way between the ends');
      return group.flatMap((place, i) => (there[i] === null || back[i] === null ? [] : [{ ...place, detour: Math.max(0, there[i] + back[i] - straight), arrival: timeAt(cuts[part]) + there[i] * 1000 }]));
    }));
    return { places: parts.flat(), rough: false };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { places: parted.map((place) => ({ ...place, detour: 2 * 1.3 * place.distance / SPEED[trip.mode], arrival: timeAt(place.at) })), rough: true };
  }
}

/** For a drawn route, which goes its own way: when you pass each place, at `speed` metres a second from `from` metres on. */
export const passing = (places, { from = 0, start, speed }) => places.map((place) => {
  // Measured along the paths, the best place to leave the route can be another than the nearest one.
  const { side } = place;
  const at = side?.at ?? place.at;
  const metres = side?.metres ?? place.distance;
  const moved = side && { side: { ...side, at: at + from, back: side.back && { ...side.back, at: side.back.at + from } } };
  return { ...place, ...moved, at: at + from, detour: side === null ? 1e9 : (side?.added ?? 2 * metres) / speed, arrival: start + (at + metres) / speed * 1000 };
});

/** The few to show first, in the order you pass them: open by then if possible, and with a short detour. */
export function bestStops(places, total, offset, size = SHOWN) {
  const closed = (place) => Number(stateNow(place, place.arrival + offset)?.open === false);
  return spread(places, total, size, (a, b) => closed(a) - closed(b) || a.detour - b.detour).sort((a, b) => a.at - b.at);
}
