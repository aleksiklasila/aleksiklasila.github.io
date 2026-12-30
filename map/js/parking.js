// Where to leave the car near a destination, from OpenStreetMap: what it costs, how long one may stay and how far the walk is.
import { fetchGarages, withSpaces } from './oulu.js';
import { PRIVATE_COFFEE, askMap } from './sources.js';
import { normalizeFound, walksTo } from './on-the-way.js';
import { boxAround, distance, fetchJson } from './util.js';

const REACH = 3000; // metres; at a trailhead the nearest one can be far
const ROWS = 120;
const ASKED = 24;
export const SHOWN = 6;
const SHUT = ['private', 'no', 'permit', 'employees', 'residents', 'disabled', 'delivery'];
const STREET = ['lane', 'street_side', 'on_kerb', 'half_on_kerb', 'shoulder'];
const SAME_STREET = 90; // metres between pieces of the same row of cars
const PACE = 1.2; // metres a second
const BEND = 1.3; // how much longer a walk is than the straight line

export function parkingSql(point) {
  const { west, south, east, north } = boxAround(point, REACH);
  return `SELECT osm_type AS type, osm_id AS id, tags, round(ST_X(spot)::numeric, 6) AS lon, round(ST_Y(spot)::numeric, 6) AS lat FROM (
    SELECT osm_type, osm_id, tags, ST_PointOnSurface(geom) AS spot FROM postpass_pointpolygon WHERE geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)
      AND tags->>'amenity' = 'parking' AND COALESCE(tags->>'access', '') NOT IN (${SHUT.map((word) => `'${word}'`).join(',')})) AS found
    ORDER BY spot::geography <-> ST_SetSRID(ST_MakePoint(${point.lon},${point.lat}),4326)::geography LIMIT ${ROWS}`;
}
export const parkingQuery = ({ lat, lon }) => `[out:json][timeout:25];nwr["amenity"="parking"]["access"!~"^(${SHUT.join('|')})$"](around:${REACH},${lat.toFixed(5)},${lon.toFixed(5)});out center tags 400;`;

/** Rows of either server -> places with `street` for rows of cars along a street, nearest first, one for each such row. */
export function readParking(rows, target) {
  const tagsOf = new Map(rows.map((row) => [`${{ N: 'node', W: 'way', R: 'relation' }[row.type] || row.type}/${row.id}`, row.tags || {}]));
  const all = normalizeFound(rows, ['parking']).flatMap((place) => {
    const tags = tagsOf.get(place.id) || {};
    if (place.shut || SHUT.includes(tags.access)) return [];
    const street = STREET.includes(tags.parking);
    // Along a street the hours are mostly those of the fee or the time limit, not of a gate.
    return [{ ...place, ...(street && { hours: '' }), street, cost: tags.fee === 'no' ? 'free' : tags.fee ? 'paid' : '', limit: tags['maxstay:conditional'] || tags.maxstay || '', distance: distance(target, place) }];
  }).sort((a, b) => a.distance - b.distance);
  return all.reduce((kept, place) => {
    const again = place.street && !place.name && kept.some((one) => one.street && one.cost === place.cost && one.limit === place.limit && distance(one, place) < SAME_STREET);
    return again ? kept : [...kept, place];
  }, []);
}

/** The first few by walking time, with the nearest free one always among them. */
export function bestParking(list, size = SHOWN) {
  const best = list.slice(0, size);
  const free = list.find((place) => place.cost === 'free');
  return !free || best.includes(free) || best.some((place) => place.cost === 'free') ? best : [...best.slice(0, size - 1), free];
}

/** -> {list: [{...place, walk: seconds}], rough, partial}: `rough` when the walks are only guessed, `partial` when the servers did not answer. */
export async function findParking(target, loaded = [], signal) {
  // How full they are is known in Oulu only, and is not worth failing for.
  const counted = fetchGarages(target, AbortSignal.any([signal, AbortSignal.timeout(8000)])).catch(() => null);
  let found = null;
  let problem;
  for (const ask of [
    () => askMap(parkingSql(target), AbortSignal.any([signal, AbortSignal.timeout(12000)])),
    async () => (await fetchJson(PRIVATE_COFFEE, { method: 'POST', body: new URLSearchParams({ data: parkingQuery(target) }), signal, timeout: 30000 })).elements,
  ]) {
    try { found = readParking(await ask(), target); break; } catch (error) { if (signal.aborted) throw error; problem = error; }
  }
  const partial = !found;
  if (partial) {
    found = loaded.filter((place) => place.category === 'parking' && !place.shut).map((place) => ({ ...place, cost: place.facts?.includes('Free') ? 'free' : place.facts?.some((fact) => fact.startsWith('Costs')) ? 'paid' : '', distance: distance(target, place) }))
      .filter((place) => place.distance <= REACH).sort((a, b) => a.distance - b.distance);
  }
  const garages = await counted;
  if (garages) found = withSpaces(found, garages, target, REACH);
  if (signal.aborted) throw signal.reason;
  if (partial && !found.length) throw problem;
  const near = found.slice(0, ASKED);
  const free = found.find((place) => place.cost === 'free');
  if (free && !near.includes(free)) near.push(free);
  const walks = near.length ? await walksTo(target, near, signal).catch((error) => { if (signal.aborted) throw error; return null; }) : [];
  const list = near.flatMap((place, i) => (walks && walks[i] === null ? [] : [{ ...place, walk: walks ? walks[i] : place.distance * BEND / PACE }])).sort((a, b) => (a.free === 0) - (b.free === 0) || a.walk - b.walk);
  return { list, rough: !walks, partial };
}
