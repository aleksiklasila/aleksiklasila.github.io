// What a route is like on the way: what is underfoot, and the weather when you get to each part of it.
import { assessHour, needsLamp } from './conditions.js';
import { decodeRoute, sampleRoute, simplifyRoute } from './route.js';
import { distance, nearestOnSegment } from './util.js';

const HOUR = 3600000;

// --- Underfoot ------------------------------------------------------------------------------------

/** Longer routes would ask too much of a free server. */
export const MAX_GROUND = 150000;
const STEP = 25; // metres between the spots that are looked at
const MAX_SPOTS = 3000;
const REACH = 25; // how far off a path the route may be drawn
const MAX_LINE = 1200;
const MAX_WAYS = 40000;
const CELL = 0.002; // degrees
export const GROUND_KEYS = ['highway', 'surface', 'tracktype', 'lit', 'sac_scale', 'bridge'];

export const SURFACES = {
  paved: { label: 'Paved', color: '#338ced' },
  gravel: { label: 'Gravel', color: '#e76624' },
  ground: { label: 'Natural ground', color: '#00a888' },
  boards: { label: 'Boards or metal', color: '#d28e05' },
  unknown: { label: 'Surface not recorded', color: '#7b8494' },
  off: { label: 'Not on a known path', color: '#3f4654' },
};
const SURFACE_OF = [
  [/^(asphalt|concrete|paved|paving_stones|sett|cobblestone|unhewn_cobblestone|bricks?|chipseal)/, 'paved'],
  [/^(gravel|fine_gravel|compacted|pebblestone)/, 'gravel'],
  [/^(wood|metal)/, 'boards'],
  [/^(ground|dirt|earth|grass|sand|mud|rock|stone|roots|woodchips|unpaved)/, 'ground'],
];
/** One of the SURFACES. A track's grade stands in for a missing surface where it says enough. */
export function surfaceOf({ surface, tracktype, bridge }) {
  if (!surface && bridge === 'boardwalk') return 'boards';
  return SURFACE_OF.find(([pattern]) => pattern.test(surface || ''))?.[1] || { grade2: 'gravel', grade3: 'gravel', grade4: 'ground', grade5: 'ground' }[tracktype] || 'unknown';
}

const WAY_KINDS = [
  [/^(path|footway|pedestrian|bridleway|corridor|platform)$/, 'paths'], [/^steps$/, 'steps'], [/^cycleway$/, 'cycleways'], [/^track$/, 'forest and field tracks'],
  [/^(residential|service|living_street|unclassified|road|busway)$/, 'streets and small roads'], [/^(tertiary|secondary|primary|trunk|motorway)(_link)?$/, 'bigger roads'],
];
const kindOf = ({ highway }) => WAY_KINDS.find(([pattern]) => pattern.test(highway || ''))?.[1];

const lineOf = (points) => simplifyRoute(points, MAX_LINE);
export const groundSql = (points) => `SELECT ST_AsEncodedPolyline(ST_GeometryN(geom, 1), 6) AS p, array_to_string(ARRAY[${GROUND_KEYS.map((key) => `tags->>'${key}'`).join(', ')}], '|', '') AS t FROM postpass_line WHERE tags ? 'highway' AND ST_DWithin(geom, ST_GeomFromText('LINESTRING(${lineOf(points).map((p) => `${p.lon.toFixed(5)} ${p.lat.toFixed(5)}`).join(',')})', 4326), 0.0005) LIMIT ${MAX_WAYS}`;
export const groundQuery = (points) => `[out:json][timeout:25];way[highway](around:40,${lineOf(points).map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join(',')});out tags geom;`;
export const groundFromPostpass = (data) => data.result.map(({ p, t }) => {
  const values = t.split('|');
  return { tags: Object.fromEntries(GROUND_KEYS.map((key, i) => [key, values[i] || undefined])), line: decodeRoute(p || '', 1e6) };
});

const heading = (a, b) => Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat);

/**
 * Follows the route in small steps and finds the way under each.
 * {surfaces: {key: metres}, kinds: {name: metres}, lit, demanding, pieces: {surface: [[points]]}}
 */
export function readGround(points, ways) {
  const total = sampleRoute(points, 2).at(-1)?.at || 0;
  const spots = sampleRoute(points, Math.min(MAX_SPOTS, Math.max(2, Math.ceil(total / STEP) + 1)));
  const cells = new Map();
  for (const { tags, line } of ways) {
    const kind = kindOf(tags);
    if (!kind) continue;
    for (let i = 1; i < line.length; i++) {
      const segment = { a: line[i - 1], b: line[i], tags, kind, heading: heading(line[i - 1], line[i]) };
      const [south, north] = [segment.a.lat, segment.b.lat].sort((a, b) => a - b).map((v) => Math.floor(v / CELL));
      const [west, east] = [segment.a.lon, segment.b.lon].sort((a, b) => a - b).map((v) => Math.floor(v / CELL));
      for (let y = south; y <= north; y++) for (let x = west; x <= east; x++) {
        const key = `${y},${x}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(segment);
      }
    }
  }
  const under = (spot, way) => {
    let best = { score: Infinity };
    const [y, x] = [Math.floor(spot.lat / CELL), Math.floor(spot.lon / CELL)];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const segment of cells.get(`${y + dy},${x + dx}`) || []) {
      const away = nearestOnSegment(spot, segment.a, segment.b).distance;
      // A road that only crosses the route is as near as the path along it, so the direction decides.
      const score = away + 20 * Math.abs(Math.sin(segment.heading - way));
      if (away <= REACH && score < best.score) best = { score, segment };
    }
    return best.segment;
  };
  const found = { total, surfaces: {}, kinds: {}, lit: 0, demanding: 0, pieces: {} };
  const add = (list, key, metres) => { list[key] = (list[key] || 0) + metres; };
  let last = null;
  for (let i = 1; i < spots.length; i++) {
    const [a, b] = [spots[i - 1], spots[i]];
    const metres = b.at - a.at;
    const segment = under({ lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 }, heading(a, b));
    const surface = segment ? surfaceOf(segment.tags) : 'off';
    add(found.surfaces, surface, metres);
    if (segment) add(found.kinds, segment.kind, metres);
    if (/^(yes|24\/7|automatic|dusk-dawn|limited)/.test(segment?.tags.lit)) found.lit += metres;
    if (/mountain|alpine/.test(segment?.tags.sac_scale)) found.demanding += metres;
    if (surface !== last) (found.pieces[surface] ??= []).push([a]);
    found.pieces[surface].at(-1).push(b);
    last = surface;
  }
  return found;
}

// --- Weather on the way ---------------------------------------------------------------------------

const APART = 10000; // metres between the places whose forecast is read
const MAX_PLACES = 5;

/** The spots along a route whose forecasts are needed: its middle when it is short. */
export function forecastSpots(points) {
  const total = sampleRoute(points, 2).at(-1)?.at || 0;
  if (total < APART) return sampleRoute(points, 3).slice(1, 2);
  return sampleRoute(points, Math.min(MAX_PLACES, Math.ceil(total / APART) + 1));
}

/** 'headwind', 'tailwind' or 'side wind'. `from` is where the wind comes from, in degrees. */
export function windOnRoute(a, b, from) {
  if (!Number.isFinite(from) || distance(a, b) < 50) return null;
  const angle = Math.cos((from * Math.PI) / 180 - heading(a, b));
  return angle > 0.7 ? 'headwind' : angle < -0.7 ? 'tailwind' : 'side wind';
}

/** The spots of a trip that takes `hours`: where you are at even steps of time, each with its closest forecast. */
function stops(points, places, hours) {
  const count = Math.max(2, Math.min(9, Math.ceil(hours) + 1));
  const spots = sampleRoute(points, count);
  return spots.map((spot, i) => ({
    ...spot, after: (hours * HOUR * i) / (count - 1),
    ends: i < count - 1 ? [spot, spots[i + 1]] : [spots[i - 1], spot],
    place: places.reduce((best, p) => (Math.abs(p.at - spot.at) < Math.abs(best.at - spot.at) ? p : best)),
  }));
}
function weatherAt(list, start, limits) {
  const rows = list.map(({ after, ends, place, ...spot }) => {
    const time = start + after;
    const hour = place.forecast.hours.find((h) => time >= h.t && time < h.t + HOUR);
    return hour && { ...spot, time, hour, wind: windOnRoute(...ends, hour.from), ...assessHour(hour, limits), lamp: needsLamp(hour, limits) };
  });
  return rows.every(Boolean) ? rows : null;
}

/**
 * The forecast at each hour of a trip that starts at `start` (ms) and takes `hours`.
 * places: [{at, forecast: {hours}}]. Null when the forecast does not reach that far.
 */
export const weatherOnWay = (points, places, start, hours, limits) => weatherAt(stops(points, places, hours), start, limits);

/** Starts are compared this far ahead. */
export const COMPARED_HOURS = 72;
const NOTICEABLE_WIND = 3; // m/s

/**
 * A trip in short: the worst level on it, the share of it that is as bad as that with the reasons there, how bad it is
 * altogether, rain in mm, the strongest wind, and how that blows on the last third when you feel it. `lamp`: it is good but for the dark.
 * A lamp mends the dark, so that weighs half of what a shower does.
 */
export function tripFit(rows, hours) {
  const known = (key) => rows.map(({ hour }) => hour[key]).filter(Number.isFinite);
  const level = Math.max(...rows.map((row) => row.level));
  const flawed = rows.filter((row) => row.level === level && !row.lamp);
  const worst = flawed.length ? flawed : rows.filter((row) => row.level === level);
  const last = rows.slice(-Math.ceil(rows.length / 3));
  const [rain, wind] = [known('rain'), known('wind')];
  return {
    level, share: worst.length / rows.length, reasons: worst.reduce((a, b) => (b.reasons.length > a.reasons.length ? b : a)).reasons,
    lamp: level === 1 && rows.every((row) => row.level === 0 || row.lamp),
    bad: rows.reduce((sum, row) => sum + (row.lamp ? 0.5 : row.level ** 2), 0), flaws: rows.reduce((sum, row) => sum + row.reasons.length, 0),
    rain: rain.length ? (rain.reduce((a, b) => a + b, 0) / rain.length) * hours : null,
    wind: wind.length ? Math.max(...wind) : null,
    end: ['headwind', 'tailwind'].find((name) => last.every((row) => row.wind === name && row.hour.wind >= NOTICEABLE_WIND)) || null,
  };
}

/** Every whole hour at which the trip can start, as far as the forecast reaches: [{start, ...tripFit}]. */
export function compareStarts(points, places, hours, limits, now = Date.now()) {
  const way = stops(points, places, hours);
  const list = [];
  for (const { t } of places[0].forecast.hours) {
    if (t < now || t > now + COMPARED_HOURS * HOUR) continue;
    const rows = weatherAt(way, t, limits);
    if (!rows) break;
    list.push({ start: t, ...tripFit(rows, hours) });
  }
  return list;
}

/** The first of the least bad starts, or null. Of two that are as bad, the one with fewer things wrong. */
export const bestStart = (starts) => starts.reduce((best, one) => (!best || one.bad < best.bad || (one.bad === best.bad && one.flaws < best.flaws) ? one : best), null);

/** A start worth changing to: it takes the trip out of its worst hours, or halves what is wrong with it. Or null. */
export const betterStart = (now, best) => (best && now.level > 0 && best.start !== now.start && (best.level < now.level || best.bad * 2 <= now.bad) ? best : null);

/** What the feet get, in a few words: "mostly gravel", "gravel and natural ground". */
export function groundText(surfaces, total) {
  const known = Object.entries(surfaces).filter(([key]) => !['unknown', 'off'].includes(key)).sort((a, b) => b[1] - a[1]);
  if (!known.length || known.reduce((sum, [, metres]) => sum + metres, 0) < total * 0.4) return 'mostly not recorded';
  const name = (key) => SURFACES[key].label.toLowerCase();
  if (known[0][1] > total * 0.6) return `mostly ${name(known[0][0])}`;
  return known.filter(([, metres], i) => !i || metres > total * 0.15).slice(0, 2).map(([key]) => name(key)).join(' and ');
}

/** The best start of each day, for days as `dayOf(ms)` names them. */
export function bestPerDay(starts, dayOf) {
  const days = new Map();
  for (const one of starts) days.set(dayOf(one.start), [...(days.get(dayOf(one.start)) || []), one]);
  return [...days.values()].map(bestStart);
}
