// Areas saved for use without a connection: paths, water, names, places and ground heights.
// The page draws its own map from them (saved-map.js), because the map servers do not allow bulk downloads.
import { PLACE_CATEGORIES } from './config.js';
import { GROUND_KEYS } from './journey.js';
import { WAY_KEYS } from './paths.js';
import { alongRoute, decodeRoute, routeLength, sampleRoute, simplifyRoute } from './route.js';
import { terrainUrls } from './terrain.js';
import { boxAround, direction, distance, formatDistance, store, widen } from './util.js';

// sw.js knows this name too.
const CACHE = 'map-packs-1';
/** Farther out than this, a town would be too much for a phone. */
export const PACK_REACH = 10000;
/** What is saved along a route: this far on both sides, for routes up to this long. */
export const ROUTE_REACH = 1000;
export const MAX_ROUTE = 80000;
const LINE_POINTS = 150;
const TRAIL = 'trail';
const FRESH = 30 * 24 * 3600 * 1000;
const KEYS = [...new Set([...WAY_KEYS, ...GROUND_KEYS])];
/** Raised when saved areas hold more for the map than before. Older ones still work, only plainer. */
export const LOOK = 2;
const CELL = { lat: 0.01, lon: 0.02 };

const fileOf = (id) => new URL(`../packs/${id}.json`, import.meta.url).href;
export const packs = () => store.get('packs', []);
/** `line` is only there for what was saved along a route. */
export const packBox = (pack) => (pack.line ? widen(boxOf(pack.line), pack.reach) : boxAround(pack, pack.reach));
export const packAt = (point) => packs().find((pack) => !pack.line && distance(pack, point) < pack.reach);
export const lineOf = (points) => simplifyRoute(points, LINE_POINTS).map(({ lat, lon }) => ({ lat, lon }));
const heightsOf = (pack) => (pack.line
  ? [...new Set(sampleRoute(pack.line, Math.ceil(routeLength(pack.line) / ROUTE_REACH) + 2).flatMap((point) => terrainUrls(boxAround(point, pack.reach))))]
  : terrainUrls(packBox(pack)));

const env = ({ west, south, east, north }) => `ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)`;
// What covers the ground, from OpenStreetMap's many tags down to the few kinds that the map draws.
const COVER = `CASE WHEN tags->>'landuse' = 'forest' OR tags->>'natural' = 'wood' THEN 'forest' WHEN tags->>'natural' = 'wetland' THEN 'wetland'
  WHEN tags->>'natural' IN ('bare_rock', 'scree', 'shingle') THEN 'rock' WHEN tags->>'natural' IN ('beach', 'sand') THEN 'sand' WHEN tags->>'landuse' = 'farmland' THEN 'field'
  WHEN tags->>'landuse' IN ('meadow', 'grass', 'recreation_ground', 'cemetery', 'orchard') OR tags->>'natural' IN ('grassland', 'heath', 'scrub', 'fell') OR tags->>'leisure' IN ('park', 'golf_course', 'pitch', 'garden') THEN 'open'
  WHEN tags->>'landuse' IN ('residential', 'commercial', 'retail', 'industrial', 'railway', 'quarry', 'construction', 'farmyard') THEN 'built' END`;
/** Only what is near the line. The box comes first, as the database finds that quickly. */
const near = (line) => (line ? ` AND ST_Intersects(geom, (SELECT ST_Buffer(ST_GeomFromText('LINESTRING(${line.map((p) => `${p.lon.toFixed(5)} ${p.lat.toFixed(5)}`).join(',')})', 4326)::geography, ${ROUTE_REACH})::geometry))` : '');
const waysSql = (box, line) => `SELECT ST_AsEncodedPolyline(ST_GeometryN(geom, 1), 6) AS p, array_to_string(ARRAY[${KEYS.map((key) => `tags->>'${key}'`).join(', ')}], '|', '') AS t FROM postpass_line WHERE tags ? 'highway' AND coalesce(tags->>'service', '') NOT IN ('driveway', 'parking_aisle') AND geom && ${env(box)}${near(line)} LIMIT 250000`;
/** What to ask the map database for, one question per kind of thing. */
export const packQueries = (box, line = null) => ({
  ways: waysSql(box, line),
  lines: `SELECT ST_AsEncodedPolyline(ST_GeometryN(ST_Simplify(geom, 0.00004), 1), 5) AS p, coalesce(tags->>'waterway', tags->>'natural', tags->>'railway', tags->>'power') AS k FROM postpass_line WHERE (tags->>'waterway' IN ('river', 'stream', 'canal') OR tags->>'natural' = 'coastline' OR tags->>'railway' IN ('rail', 'light_rail') OR tags->>'power' = 'line') AND geom && ${env(box)}${near(line)} LIMIT 30000`,
  water: `SELECT ST_AsGeoJSON(ST_Simplify(ST_Intersection(geom, ${env(box)}), 0.00004), 5) AS g, tags->>'name' AS n FROM postpass_polygon WHERE tags->>'natural' = 'water' AND geom && ${env(box)} AND ST_Area(geom) > 0.00000008${near(line)} LIMIT 5000`,
  cover: `SELECT ST_AsGeoJSON(ST_Simplify(ST_Intersection(geom, ${env(box)}), 0.00005), 5) AS g, k FROM (SELECT geom, ${COVER} AS k FROM postpass_polygon WHERE (tags ? 'landuse' OR tags ? 'natural' OR tags ? 'leisure') AND geom && ${env(box)} AND ST_Area(geom) > 0.0000002${near(line)}) AS found WHERE k IS NOT NULL LIMIT 30000`,
  buildings: `SELECT ST_AsEncodedPolyline(ST_ExteriorRing(ST_GeometryN(ST_Simplify(geom, 0.00001), 1)), 5) AS p FROM postpass_polygon WHERE tags ? 'building' AND geom && ${env(box)} AND ST_Area(geom) > 0.000000005${near(line)} LIMIT 150000`,
  // The database has no sea, only coastlines with the water on their right. So: cut the box along them, and keep the pieces to their right.
  sea: `WITH c AS (SELECT (ST_Dump(ST_Intersection(geom, ${env(box)}))).geom AS g FROM postpass_line WHERE tags->>'natural' = 'coastline' AND geom && ${env(box)}),
    lines AS (SELECT g FROM c WHERE ST_GeometryType(g) = 'ST_LineString'),
    faces AS (SELECT (ST_Dump(ST_Polygonize(u))).geom AS g FROM (SELECT ST_Union(ST_Collect(g), ST_Boundary(${env(box)})) AS u FROM lines) AS cut),
    ends AS (SELECT ST_PointN(g, 1) AS a, ST_PointN(g, 2) AS b FROM lines),
    right_of AS (SELECT ST_SetSRID(ST_MakePoint((ST_X(a) + ST_X(b)) / 2 + (ST_Y(b) - ST_Y(a)) / 1000, (ST_Y(a) + ST_Y(b)) / 2 - (ST_X(b) - ST_X(a)) / 1000), 4326) AS p FROM ends)
    SELECT ST_AsGeoJSON(ST_Simplify(g, 0.00004), 5) AS g, NULL AS n FROM faces WHERE EXISTS (SELECT 1 FROM right_of WHERE ST_Contains(g, p))`,
  names: `SELECT tags->>'name' AS n, tags->>'place' AS k, round(ST_Y(geom)::numeric, 5) AS lat, round(ST_X(geom)::numeric, 5) AS lon FROM postpass_point WHERE tags->>'place' IN ('city', 'town', 'suburb', 'village', 'hamlet', 'neighbourhood', 'locality', 'island') AND tags ? 'name' AND geom && ${env(box)}${near(line)} LIMIT 3000`,
});

/**
 * Saves an area. area: {lat, lon, name, radius}, with {line, route: {points, stops, name}} for what lies along a route; ask(sql) -> rows; places() -> what fetchPlaces gives.
 * progress(done, total) runs after each part.
 */
export async function savePack({ route = null, ...area }, { ask, extras, progress, signal }) {
  const pack = { ...area, id: Date.now().toString(36), reach: area.line ? ROUTE_REACH : Math.min(area.radius, PACK_REACH), time: Date.now(), look: LOOK };
  const box = packBox(pack);
  const cache = await caches.open(CACHE);
  const heights = heightsOf(pack);
  const queries = Object.entries(packQueries(box, area.line));
  const total = heights.length + queries.length + Object.keys(extras).length;
  let done = 0;
  let bytes = 0;
  const step = () => progress(++done, total);
  progress(0, total);
  const content = { route };
  try {
    navigator.storage?.persist?.().catch(() => {});
    // One question at a time: the server is free and shared.
    for (const [key, sql] of queries) { content[key] = await ask(sql, signal); step(); }
    // Places, rescue points and so on are nice to have; the rest of the pack works without them.
    for (const [key, get] of Object.entries(extras)) { content[key] = await get().catch(() => null); step(); }
    signal.throwIfAborted();
    pack.name ||= nearestName(content.names, pack) || `${pack.lat.toFixed(3)}, ${pack.lon.toFixed(3)}`;
    const queue = [...heights];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let url = queue.pop(); url; url = queue.pop()) {
        // no-store tells sw.js to stay out of it, or every picture would be stored twice.
        const found = await caches.match(url) || await fetch(url, { signal, cache: 'no-store' });
        if (!found.ok) throw new Error(`the terrain server answered ${found.status}`);
        const picture = await found.blob();
        bytes += picture.size;
        await cache.put(url, new Response(picture, { headers: { 'content-type': picture.type, 'x-saved': String(Date.now()) } }));
        step();
      }
    }));
    const file = new Blob([JSON.stringify(content)], { type: 'application/json' });
    bytes += file.size;
    await cache.put(fileOf(pack.id), new Response(file));
  } catch (error) {
    await tidy();
    if (signal.aborted) throw signal.reason;
    if (error.name === 'QuotaExceededError') throw new Error('this browser has no room for it');
    throw error instanceof TypeError ? new Error('could not reach the server') : error;
  }
  const others = packs().filter((other) => (pack.line || other.line ? JSON.stringify(other.line) !== JSON.stringify(pack.line) : distance(other, pack) > 500 || other.radius > pack.radius));
  if (content.stops) pack.stops = true;
  if (!store.set('packs', [{ ...pack, bytes }, ...others])) throw new Error('this browser does not allow storage');
  await tidy();
  return pack;
}

/** A bigger place may be farther away and still be the better name. */
const NAME_PULL = { city: 4, town: 4, village: 2, suburb: 1, hamlet: 1 };
export const nearestName = (names, point) => names.filter(({ k }) => NAME_PULL[k])
  .map(({ n, k, lat, lon }) => ({ n, away: distance(point, { lat: Number(lat), lon: Number(lon) }) / NAME_PULL[k] })).sort((a, b) => a.away - b.away)[0]?.n;

export async function deletePack(id) {
  store.set('packs', packs().filter((pack) => pack.id !== id));
  await tidy();
}
/** Removes files that no saved area needs. */
async function tidy() {
  const wanted = new Set([...(store.get('trail', null) ? [fileOf(TRAIL)] : []), ...packs().flatMap((pack) => [fileOf(pack.id), ...heightsOf(pack)])]);
  const cache = await caches.open(CACHE);
  await Promise.all((await cache.keys()).filter(({ url }) => !wanted.has(url)).map((request) => cache.delete(request)));
  for (const id of opened.keys()) if (!wanted.has(fileOf(id))) opened.delete(id);
}

// --- Reading ------------------------------------------------------------------------------------------

export const boxOf = (points) => points.reduce((box, { lat, lon }) => ({ west: Math.min(box.west, lon), east: Math.max(box.east, lon), south: Math.min(box.south, lat), north: Math.max(box.north, lat) }), { west: 180, east: -180, south: 90, north: -90 });
export const meets = (a, b) => a.west <= b.east && a.east >= b.west && a.south <= b.north && a.north >= b.south;
const holds = (outer, inner) => outer.west <= inner.west && outer.east >= inner.east && outer.south <= inner.south && outer.north >= inner.north;

/** Lines stay packed until they are needed; a town has far too many to keep unpacked. */
export function createLineIndex(rows, scale, tagsOf) {
  const cells = new Map();
  const boxes = rows.map(({ p }, i) => {
    const box = boxOf(decodeRoute(p || '', scale));
    for (let y = Math.floor(box.south / CELL.lat); y <= Math.floor(box.north / CELL.lat); y++) for (let x = Math.floor(box.west / CELL.lon); x <= Math.floor(box.east / CELL.lon); x++) {
      const key = `${y},${x}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
    return box;
  });
  /** Unpacks the lines that meet the box and pass `wanted(tags)`. */
  return (box, wanted = () => true) => {
    const found = new Set();
    for (let y = Math.floor(box.south / CELL.lat); y <= Math.floor(box.north / CELL.lat); y++) for (let x = Math.floor(box.west / CELL.lon); x <= Math.floor(box.east / CELL.lon); x++) for (const i of cells.get(`${y},${x}`) || []) if (meets(boxes[i], box)) found.add(i);
    return [...found].flatMap((i) => {
      const tags = tagsOf(rows[i]);
      return wanted(tags) ? [{ tags, line: decodeRoute(rows[i].p, scale) }] : [];
    });
  };
}
const tagsOfWay = ({ t }) => { const values = t.split('|'); return Object.fromEntries(KEYS.map((key, i) => [key, values[i] || undefined])); };

function unpack(content) {
  const shapes = (rows) => rows.flatMap(({ g, n, k }) => {
    const shape = g && JSON.parse(g);
    const polygons = { Polygon: [shape?.coordinates], MultiPolygon: shape?.coordinates }[shape?.type];
    if (!polygons?.length || !polygons[0]?.length) return [];
    return [{ name: n, kind: k, rings: polygons.flat(), box: boxOf(polygons.map(([outer]) => outer).flat().map(([lon, lat]) => ({ lat, lon }))) }];
  });
  const size = ({ box }) => (box.east - box.west) * (box.north - box.south);
  return {
    // The small ones last, so that a clearing is not under its forest.
    cover: shapes(content.cover || []).sort((a, b) => size(b) - size(a)), buildings: createLineIndex(content.buildings || [], 1e5, () => null),
    ways: createLineIndex(content.ways, 1e6, tagsOfWay), lines: createLineIndex(content.lines, 1e5, ({ k }) => ({ kind: k })), water: shapes([...content.sea, ...content.water]),
    names: content.names.map(({ n, k, lat, lon }) => ({ name: n, kind: k, lat: Number(lat), lon: Number(lon) })), places: content.places, lipas: content.lipas, rescue: content.rescue, services: content.services, stops: content.stops, route: content.route,
  };
}
const opened = new Map(); // id -> Promise
export function openPack(id) {
  if (!opened.has(id)) {
    const content = caches.open(CACHE).then((cache) => cache.match(fileOf(id))).then((file) => {
      if (!file) throw new Error('the browser has deleted this saved area');
      return file.json();
    }).then(unpack);
    content.catch(() => opened.delete(id));
    opened.set(id, content);
  }
  return opened.get(id);
}

const plain = (words) => String(words).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** Places, waters and villages in the saved areas whose name fits: [{lat, lon, name}], the best first. */
export function searchContent({ names, water, places, lipas, services }, query) {
  const wanted = plain(query).trim();
  const all = [
    ...names, ...water.filter(({ name }) => name).map(({ name, box }) => ({ name, kind: 'water', lat: (box.north + box.south) / 2, lon: (box.west + box.east) / 2 })),
    ...[...(places?.places || []), ...(lipas || []), ...(services?.places || [])].filter(({ name }) => name).map((place) => ({ ...place, kind: PLACE_CATEGORIES[place.category]?.one.toLowerCase() })),
  ];
  const rank = (name) => { const text = plain(name); return text === wanted ? 0 : text.startsWith(wanted) ? 1 : text.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(wanted)) ? 2 : text.includes(wanted) ? 3 : 9; };
  return wanted.length < 2 ? [] : all.map((one) => ({ lat: one.lat, lon: one.lon, title: one.name, about: one.kind || '', name: [one.name, one.kind].filter(Boolean).join(', '), rank: rank(one.name) })).filter((one) => one.rank < 9).sort((a, b) => a.rank - b.rank);
}
export async function searchSaved(query, limit = 6) {
  const found = (await Promise.all(packs().map((pack) => openPack(pack.id).then((content) => searchContent(content, query).map((one) => ({ ...one, name: `${one.name}, ${formatDistance(distance(pack, one))} ${direction(pack, one)} (saved area ${pack.name})` })), () => [])))).flat().sort((a, b) => a.rank - b.rank);
  // Two sources often know the same place.
  return found.filter((one, i) => !found.slice(0, i).some((other) => other.title === one.title && distance(other, one) < 300)).slice(0, limit);
}

/**
 * The paths around a route that is being followed and the stops along it, so that both are found when the connection
 * drops. Only the last route is kept. getStops() -> places. Returns {ways, stops}: what is there.
 */
export async function saveTrail(points, ask, getStops, signal) {
  if (typeof caches === 'undefined' || routeLength(points) > MAX_ROUTE) return { ways: false, stops: false };
  const line = lineOf(points);
  const key = JSON.stringify(line);
  const same = packs().filter((pack) => (pack.line ? JSON.stringify(pack.line) === key : holds(packBox(pack), boxOf(line))));
  const last = store.get('trail', null);
  const kept = last?.key === key && Date.now() - last.time < FRESH;
  const have = { ways: same.length > 0 || (kept && last.ways !== false), stops: same.some((pack) => pack.stops) || (kept && Boolean(last.stops)) };
  if (have.ways && have.stops) return have;
  const box = widen(boxOf(line), ROUTE_REACH);
  const [ways, stops] = await Promise.allSettled([same.length ? [] : ask(waysSql(box, line), signal), getStops(line, signal)]);
  if (signal?.aborted) return { ways: false, stops: false };
  const found = { ways: ways.status === 'fulfilled', stops: stops.status === 'fulfilled' };
  // An older copy of the paths is better than none.
  if (!found.ways && have.ways) return have;
  // The route changed out there, such as by a stop: what was kept still holds where it runs as before.
  if (!found.ways && !found.stops) {
    if (last && follows(points, JSON.parse(last.key))) return { ways: last.ways !== false, stops: Boolean(last.stops) };
    throw ways.reason;
  }
  const file = new Blob([JSON.stringify({ ways: ways.value || [], stops: stops.value, lines: [], sea: [], water: [], names: [] })], { type: 'application/json' });
  await (await caches.open(CACHE)).put(fileOf(TRAIL), new Response(file));
  opened.delete(TRAIL);
  return store.set('trail', { key, box, time: Date.now(), ways: ways.value?.length > 0, stops: found.stops }) ? found : { ways: false, stops: false };
}
/** Does the way stay close to the line that something was saved along? */
const follows = (points, line) => sampleRoute(points, 40).every((point) => alongRoute(line, [point], 250).length);
/**
 * Places kept for use without a connection near these points: {places, time, fresh, whole}, or null. whole: they
 * were kept for this very route, so what is not there does not exist as far as the map knows.
 */
export async function savedStops(points) {
  if (points.length < 2) return null;
  const trail = store.get('trail', null);
  const routes = [...(trail?.stops ? [{ id: TRAIL, line: JSON.parse(trail.key), time: trail.time }] : []), ...packs().filter((pack) => pack.line && pack.stops)].sort((a, b) => b.time - a.time);
  for (const { id, line, time } of routes) {
    const content = follows(points, line) && await openPack(id).catch(() => null);
    if (content?.stops) return { places: content.stops, time, fresh: Date.now() - time < FRESH, whole: true };
  }
  const box = boxOf(points);
  const contents = await Promise.all(packs().filter((pack) => meets(packBox(pack), box)).map((pack) => openPack(pack.id).catch(() => null)));
  const places = contents.flatMap((content) => [content?.stops, content?.places?.places, content?.services?.places, content?.lipas].flatMap((list) => list || []));
  return places.length ? { places, time: null, fresh: false, whole: false } : null;
}
/** Whatever saved paths there are in the box, which may have gaps. For when nothing else answers. Null when there are none. */
export async function savedWaysNear(box) {
  const trail = store.get('trail', null);
  const ids = [...packs().filter((pack) => meets(packBox(pack), box)).map((pack) => pack.id), ...(trail && meets(trail.box, box) ? [TRAIL] : [])];
  const ways = (await Promise.all(ids.map((id) => openPack(id).then((content) => content.ways(box), () => [])))).flat();
  return ways.length ? Object.assign(ways, { partial: true }) : null;
}

/** Paths saved around this very route, or in an area that holds it: {ways(box), fresh, reach} or null. */
export async function savedWaysAlong(points) {
  const trail = store.get('trail', null);
  const box = boxOf(points);
  const known = [
    ...packs().filter((pack) => (pack.line ? follows(points, pack.line) : holds(packBox(pack), box))),
    ...(trail && trail.ways !== false && follows(points, JSON.parse(trail.key)) ? [{ id: TRAIL, line: true, time: trail.time }] : []),
  ].sort((a, b) => b.time - a.time);
  for (const { id, line, time } of known) {
    const content = await openPack(id).catch(() => null);
    if (content) return { ways: content.ways, fresh: Date.now() - time < FRESH, reach: line ? ROUTE_REACH : 0 };
  }
  return null;
}

/** {ways, fresh} when a saved area covers the whole box, or null. */
export async function savedWays(box) {
  const pack = packs().find((one) => !one.line && holds(packBox(one), box));
  const content = pack && await openPack(pack.id).catch(() => null);
  return content ? { ways: content.ways(box), fresh: Date.now() - pack.time < FRESH } : null;
}
/** {places, lipas, rescue, services, time} saved for exactly this area, or null. */
export async function savedPlaces(center, radius) {
  const pack = packs().find((one) => one.radius === radius && distance(one, center) < 20);
  const content = pack && await openPack(pack.id).catch(() => null);
  return content && { places: content.places, lipas: content.lipas, rescue: content.rescue, services: content.services, time: pack.time };
}
