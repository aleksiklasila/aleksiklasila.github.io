// When was this walkway or cycleway last ploughed, gritted or brushed? Known for the main ones in and around Oulu, whose
// machines report where they work. What they did comes as numbers that are not explained anywhere, so only the time is told.
import { askOulu, hasOulu } from './oulu.js';
import { distance, fetchJson, nearestOnSegment } from './util.js';

const HOUR = 3600000;
const QUERY = 'query($b:GraphQLDateTime){maintenanceVehicleRouteEvents(routeType:NON_MOTORISED,begin:$b){measuredTime geometryId}}';
/** The service gives the newest of so many. */
const MOST = 9999;
export const PATH_HOURS = 72;
/** The newest first: [hours, colour, words]. */
export const PATH_AGES = [[6, '#5a1299', 'under 6 h'], [24, '#a44be6', 'under 24 h'], [PATH_HOURS, '#d3a2f7', 'under 3 days'], [Infinity, '#8a8f98', 'none in 3 days']];

export const pathAge = ({ time }, now = Date.now()) => PATH_AGES.find(([hours]) => !Number.isFinite(hours) || (time && now - time < hours * HOUR));

/** events: [{measuredTime, geometryId}], shapes: {id: [lat, lon, lat, lon...]} -> [{id, time or null, line, metres, distance}] within the radius, nearest first */
export function normalizePaths(events, shapes, center, radius) {
  const latest = new Map();
  for (const { geometryId, measuredTime } of events) {
    const time = Date.parse(measuredTime);
    if (time > (latest.get(geometryId) || 0)) latest.set(geometryId, time);
  }
  return Object.entries(shapes).flatMap(([id, flat]) => {
    const line = [];
    for (let i = 0; i < flat.length; i += 2) line.push({ lat: flat[i], lon: flat[i + 1] });
    let metres = 0;
    let near = Infinity;
    for (let i = 1; i < line.length; i++) {
      metres += distance(line[i - 1], line[i]);
      near = Math.min(near, nearestOnSegment(center, line[i - 1], line[i]).distance);
    }
    return near <= radius ? [{ id, time: latest.get(id) ?? null, line, metres, distance: near }] : [];
  }).sort((a, b) => a.distance - b.distance);
}

/** {share of the length worked on in the last 24 hours in %, km of all, latest: time or null} */
export function sumPaths(paths, now = Date.now()) {
  const length = (list) => list.reduce((sum, path) => sum + path.metres, 0);
  const all = length(paths);
  return {
    km: all / 1000, share: all ? Math.round((100 * length(paths.filter((path) => path.time && now - path.time < 24 * HOUR))) / all) : 0,
    latest: paths.reduce((last, path) => Math.max(last, path.time || 0), 0) || null,
  };
}

let shapes;
/** Null outside the Oulu region. */
export async function fetchPaths(center, radius, signal) {
  if (!hasOulu(center)) return null;
  const begin = new Date(Date.now() - PATH_HOURS * HOUR).toISOString();
  shapes ??= fetchJson(new URL('../data/oulu-paths.json', import.meta.url).href).catch((error) => { shapes = null; throw error; });
  const [known, { maintenanceVehicleRouteEvents: events }] = await Promise.all([shapes, askOulu(QUERY, { signal, variables: { b: begin } })]);
  // After heavy snow the oldest are cut off, and "none in 3 days" would not be true.
  if (events.length >= MOST) throw new Error('too much work to list at once');
  return normalizePaths(events, known, center, radius);
}
