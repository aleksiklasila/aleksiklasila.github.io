// Works and closures on the streets, walkways and cycleways of Oulu, as the city announces them (oulunliikenne.fi, CC BY 4.0).
// Fintraffic's notices are about highways, and do not have these.
import { askOulu, hasOulu } from './oulu.js';
import { spotAt, splice } from './reroute.js';
import { routeLength } from './route.js';
import { distance, finnishOffset, formatDistance, nearestOnSegment, validPoint } from './util.js';

const QUERY = '{trafficAnnouncements{announcementId startTime endTime title{fi} description{fi} class{class subclass} modesOfTransport temporarySpeedLimit url geojson}}';
const KNOWN_MS = 5 * 60000;
const REACH = 12; // metres beside a way that still count as on it, as the shapes are drawn by hand
const STEP = 8; // metres between the spots of a way that are looked at

/** Times come as Finnish clock time without a zone. */
export function finnishTime(text) {
  const asUtc = Date.parse(`${String(text ?? '').slice(0, 19)}Z`);
  return Number.isFinite(asUtc) ? asUtc - finnishOffset(asUtc) : NaN;
}

/** GeoJSON -> [{area, points}] */
function shapesOf(geojson) {
  const spots = (list) => (list || []).filter((spot) => Array.isArray(spot) && validPoint(spot[1], spot[0])).map(([lon, lat]) => ({ lat, lon }));
  return (geojson?.features || []).flatMap(({ geometry }) => {
    const { type, coordinates: c } = geometry || {};
    const all = { Point: () => [[false, [c]]], LineString: () => [[false, c]], MultiLineString: () => c.map((line) => [false, line]), Polygon: () => [[true, c[0]]], MultiPolygon: () => c.map((one) => [true, one[0]]) }[type]?.() || [];
    return all.map(([area, list]) => ({ area, points: spots(list) })).filter(({ points }) => points.length);
  });
}

const CLOSED = new Set(['RCD', 'BRC', 'TUC']); // a street, a bridge, a tunnel
const LESS = { LC1: ['one lane closed', 1], RNL: ['narrowed', 1], DO: ['detour marked', 1] };
// "suljettu", "sulkevat", "poikki": without it in the title the closure is only a part of the works, or only at times.
const SAYS_CLOSED = /sulje|sulke|poikki|katkais/i;
const IN_PART = /osittain|ajoittain/i;

/** Only what is certain from the codes and the title. The rest is in the Finnish text. */
function meaning(codes, title, foot) {
  const what = codes.includes('BRC') ? 'bridge' : codes.includes('TUC') ? 'tunnel' : foot ? 'path' : 'street';
  const coded = codes.some((code) => CLOSED.has(code));
  const said = SAYS_CLOSED.test(title);
  const whole = coded && said && !IN_PART.test(title);
  // A closed lane of a street is not a closed street.
  const closed = coded || (said && (foot || !codes.includes('LC1')));
  const effects = [closed && (whole ? `${what} closed` : `${what} closed in part or at times`), ...Object.keys(LESS).filter((code) => codes.includes(code)).map((code) => LESS[code][0])].filter(Boolean);
  return { effects: effects.length ? effects : ['may slow you down'], weight: whole ? 3 : 1 };
}

/** "Pyörätie suljettu 25.10.2026 alkaen" -> "Pyörätie suljettu", as the dates are told in their own place. */
export const shortTitle = (title) => title.replace(/\s*\d{1,2}\.(\s*(\d{1,2}\.)?(\d{4})?\s*[-–]\s*\d{1,2}\.)?\s*\d{1,2}\.\s*(\d{4})?\.?\s*(alkaen|ajaksi|aikana|(välise[nk]\S*|olevan)\s+(ajan|aikana|yönä))?[\s.]*$/i, '').trim() || title;

/** Like the notices of js/sources.js. `foot`: only about walkways and cycleways, so nothing for a driver. */
export function normalizeStreetWorks({ trafficAnnouncements = [] }, now = Date.now()) {
  return trafficAnnouncements.flatMap((one) => {
    const [start, end] = [finnishTime(one.startTime), finnishTime(one.endTime)];
    const shapes = shapesOf(one.geojson);
    const title = String(one.title?.fi || '').trim();
    if (!title || !shapes.length || !Number.isFinite(start) || end < now) return [];
    const ways = one.modesOfTransport || [];
    const foot = ways.length > 0 && !ways.includes('CAR') && !ways.includes('PUBLIC_TRANSPORT');
    const codes = (one.class || []).map(({ subclass }) => subclass);
    const { points } = shapes[0];
    const span = { startTime: new Date(start).toISOString(), endTime: Number.isFinite(end) ? new Date(end).toISOString() : undefined };
    const about = String(one.description?.fi || '').trim();
    const { effects, weight } = meaning(codes, title, foot);
    const event = codes.some((code) => ['EVM', 'EFA'].includes(code)) && !codes.some((code) => ['WBS', 'RWK'].includes(code));
    if (one.temporarySpeedLimit > 0) effects.push(`limit ${one.temporarySpeedLimit} km/h`);
    return [{
      id: `oulu/${one.announcementId}`, city: true, foot, ways, shapes, accident: false,
      lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length, lon: points.reduce((sum, p) => sum + p.lon, 0) / points.length,
      type: event ? 'Event' : 'Street works', title, where: about.startsWith(title) ? about.slice(title.length).replace(/^[\s.]+/, '') : about,
      url: one.url || '', start: span.startTime, end: span.endTime,
      notice: { id: one.announcementId, type: event ? 'Event' : 'Street works', name: shortTitle(title), lines: shapes.map((shape) => shape.points), title, road: '', towards: '', span, phases: [], other: [], effects, weight },
    }];
  });
}

let known = null; // {time, list}
/** [] outside the Oulu region. */
export async function fetchStreetWorks(center, signal) {
  if (!hasOulu(center)) return [];
  if (!(known && Date.now() - known.time < KNOWN_MS)) known = { time: Date.now(), list: normalizeStreetWorks(await askOulu(QUERY, { signal })) };
  return known.list;
}

const STATIONS = '{cityWeatherStations{weatherStationId name lat lon sensorValues{name sensorValue measuredTime}}}';
const SENSORS = { AIR_TEMPERATURE: 'air', ROAD_SURFACE_TEMPERATURE: 'road', AIR_RELATIVE_HUMIDITY: 'humidity', SNOW_DEPTH: 'onPath' };
const STALE = 2 * 3600000;
/** The city's weather stations beside its main cycleways, like the road stations of js/sources.js. onPath: snow on the way in mm. Their wind is left out: one of the three says 51 m/s on a calm day. */
export function normalizePathStations({ cityWeatherStations = [] }, now = Date.now()) {
  return cityWeatherStations.flatMap(({ weatherStationId, name, lat, lon, sensorValues }) => {
    const values = {};
    for (const { name: sensor, sensorValue, measuredTime } of sensorValues || []) {
      if (!Object.hasOwn(SENSORS, sensor) || !Number.isFinite(sensorValue) || !(now - Date.parse(measuredTime) < STALE)) continue;
      values[SENSORS[sensor]] = sensorValue;
      if (!values.time || measuredTime > values.time) values.time = measuredTime;
    }
    return values.time && validPoint(lat, lon) ? [{ id: `oulu/${weatherStationId}`, city: true, name, lat, lon, ...values }] : [];
  });
}
export const fetchPathStations = async (signal) => normalizePathStations(await askOulu(STATIONS, { signal }));

function inside({ lat, lon }, ring) {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.lat > lat !== b.lat > lat && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) is = !is;
  }
  return is;
}
const away = (spot, line) => (line.length < 2 ? distance(spot, line[0]) : Math.min(...line.slice(1).map((b, i) => nearestOnSegment(spot, line[i], b).distance)));

const WAYS = { foot: 'PEDESTRIAN', bike: 'BICYCLE', car: 'CAR' };
const holding = (items, mode, now) => items.filter((one) => one.city && one.ways.includes(WAYS[mode]) && Date.parse(one.start) <= now && !(Date.parse(one.end) < now));
const CROSSING = 60; // metres, as the shapes are wider than what they mean
/** Of a notice, or of one that a way runs into. */
export const isClosed = (one) => one.notice.weight === 3 && !one.crosses;
/**
 * Works and closures a trip runs into, in the order they are met: [{...item, at, gone, crosses}] with the first and
 * last metres from the start. crosses: the way only goes over something closed, not along it.
 */
export function worksOnWay(points, items, mode, now = Date.now()) {
  const mine = holding(items, mode, now);
  const met = new Map();
  if (!mine.length) return [];
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const length = distance(a, b);
    const parts = Math.max(1, Math.ceil(length / STEP));
    for (let k = 0; k <= parts; k++) {
      const spot = { lat: a.lat + ((b.lat - a.lat) * k) / parts, lon: a.lon + ((b.lon - a.lon) * k) / parts };
      for (const one of mine) {
        if (Math.abs(one.lat - spot.lat) > 0.1 || Math.abs(one.lon - spot.lon) > 0.2) continue;
        if (one.shapes.some(({ area, points: line }) => (area && inside(spot, line)) || away(spot, line) < REACH)) {
          const at = gone + (length * k) / parts;
          const { at: first = at, inside: before = 0 } = met.get(one) || {};
          met.set(one, { at: first, gone: at, inside: before + (k ? length / parts : 0) });
        }
      }
    }
    gone += length;
  }
  return [...met].map(([one, { at, gone: until, inside: metres }]) => ({ ...one, at, gone: until, crosses: one.notice.weight === 3 && metres < CROSSING })).sort((a, b) => a.at - b.at);
}

/** What is closed on the rest of a way that is being followed, `at` metres of it done: the next one, or null. */
export const closedAhead = (works, at) => works?.filter(isClosed).find(({ gone }) => gone > at) || null;
const SEEN_FROM = 2000; // metres
/** How early somebody hears of it: in time to choose another way. speed in km/h */
export const heardFrom = (speed) => Math.max(300, (speed / 3.6) * 90);
/** For the bar of the followed way: words, or '' while it is far away. */
export function closedWords(one, at) {
  if (!one || one.at - at > SEEN_FROM) return '';
  return one.at - at < 20 ? 'The way is closed here' : `The way is closed in ${formatDistance(one.at - at)}`;
}

const FOR_FEET = /^(path|footway|cycleway|pedestrian|steps|track|bridleway)$/;
const PIECE = 10; // metres
const ALONG = 30; // a way with less than this inside a closure only crosses it
const BESIDE = 3; // metres a way may lie outside the drawn shape
/**
 * Marks what is closed for js/paths.js: ways that run along a closure are cut into short pieces, and `shut` says
 * which of them are closed. A closed walkway does not close the street beside it.
 */
export function shutWays(ways, items, mode, now = Date.now()) {
  const closures = holding(items, mode, now).filter(isClosed).map((one) => {
    const spots = one.shapes.flatMap(({ points }) => points);
    const [lats, lons] = [spots.map(({ lat }) => lat), spots.map(({ lon }) => lon)];
    return { ...one, south: Math.min(...lats) - 0.0001, north: Math.max(...lats) + 0.0001, west: Math.min(...lons) - 0.0002, east: Math.max(...lons) + 0.0002 };
  });
  if (!closures.length) return ways;
  const marked = ways.map((way) => {
    const near = closures.filter((one) => (!one.foot || FOR_FEET.test(way.tags.highway)) && way.line.some((b, i) => {
      const a = way.line[i - 1] || b;
      return Math.max(a.lat, b.lat) > one.south && Math.min(a.lat, b.lat) < one.north && Math.max(a.lon, b.lon) > one.west && Math.min(a.lon, b.lon) < one.east;
    }));
    if (!near.length) return way;
    const line = [way.line[0]];
    const shut = [];
    let metres = 0;
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1], way.line[i]];
      const length = distance(a, b);
      const parts = Math.max(1, Math.ceil(length / PIECE));
      const on = (t) => ({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
      for (let k = 1; k <= parts; k++) {
        const middle = on((k - 0.5) / parts);
        const closed = near.some((one) => one.shapes.some(({ area, points }) => (area && inside(middle, points)) || away(middle, points) < BESIDE));
        if (closed) metres += length / parts;
        shut.push(closed);
        line.push(k === parts ? b : on(k / parts));
      }
    }
    return metres < ALONG ? way : { ...way, line, shut };
  });
  if (ways.partial) marked.partial = ways.partial;
  return marked;
}

/** Metres from the start to each point. */
const along = (points) => { let sum = 0; return points.map((point, i) => (sum += i ? distance(points[i - 1], point) : 0)); };
const ROOM = 800; // metres before and after a closure where the way may leave and come back
/**
 * A way on foot or by bike with its closed parts gone around. route: {points, indexes, turns, named}, where indexes are
 * the stops that somebody chose, and are kept unless they lie on the closed part;
 * between(from, to, mode) finds a way that knows what is closed.
 */
export async function goAround(route, items, mode, between, now = Date.now()) {
  const total = routeLength(route.points);
  const metres = along(route.points);
  const stops = [0, total, ...(route.indexes || []).map((i) => metres[i]), ...(route.named || []).map((stop) => stop.at)];
  const parts = [];
  for (const { at, gone } of worksOnWay(route.points, items, mode, now).filter(isClosed)) {
    const last = parts.at(-1);
    if (last && at - last.gone < 2 * ROOM) last.gone = Math.max(last.gone, gone); else parts.push({ at, gone });
  }
  let next = route;
  // From the end, so that what comes before stays where it was measured.
  for (const { at, gone } of parts.toReversed()) {
    const [from, to] = [Math.max(at - ROOM, ...stops.filter((stop) => stop <= at)), Math.min(gone + ROOM, ...stops.filter((stop) => stop >= gone))].map((where) => spotAt(next.points, where));
    next = splice(next, from, to, await between(from, to, mode));
  }
  if (worksOnWay(next.points, items, mode, now).some(isClosed)) throw new Error('no other way was found close by');
  const ends = along(next.points);
  return { ...next, named: (next.named || []).map((stop) => ({ ...stop, index: ends.reduce((best, end, i) => (Math.abs(end - stop.at) < Math.abs(ends[best] - stop.at) ? i : best), 0) })) };
}
