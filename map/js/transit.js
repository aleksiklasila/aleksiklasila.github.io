// Public transport stops and departures from Transitous, which gathers the open timetables of the world.
// Its rules: open source, not commercial, contact details on the page, and a link to its sources.
import { decodeRoute } from './route.js';
import { boxAround, distance, fetchJson } from './util.js';

const API = 'https://api.transitous.org/api';
const ROWS = 120; // in a busy centre 40 are gone in eight minutes, and nobody would see when a line comes again
/** Tried in turn, in metres, until enough departures turn up: a city block, a walk, a ride. */
const REACHES = [250, 1000, 5000, 15000];
const ENOUGH = 3;
const STOPS_REACH = 10000;

const MODES = { BUS: ['Bus', 'B'], COACH: ['Coach', 'B'], TRAM: ['Tram', 'Tr'], SUBWAY: ['Metro', 'M'], FERRY: ['Ferry', 'F'], AIRPLANE: ['Flight', 'A'], FUNICULAR: ['Funicular', 'L'], AERIAL_LIFT: ['Cable car', 'L'] };
export const modeOf = (mode) => MODES[mode] || (/RAIL|SUBURBAN|DISTANCE/.test(mode) ? ['Train', 'R'] : ['Line', 'S']);

/** Leaves out trips that end here, and the second copy of a train that two timetables both know. */
export function normalizeDepartures(data, center) {
  const seen = new Set();
  return (data.stopTimes || []).flatMap((trip) => {
    const { place } = trip;
    const planned = Date.parse(place.scheduledDeparture);
    const time = Date.parse(place.departure || place.scheduledDeparture);
    if (!Number.isFinite(time) || place.pickupType === 'NOT_ALLOWED') return [];
    const track = place.track || place.scheduledTrack || '';
    const copy = [trip.routeShortName, planned, modeOf(trip.mode)[0], track || place.stopId].join('|');
    if (seen.has(copy)) return [];
    seen.add(copy);
    return [{
      line: trip.routeShortName || trip.displayName || '', mode: modeOf(trip.mode)[0], to: trip.headsign || trip.tripTo?.name || '', time, zone: place.tz,
      late: trip.realTime ? Math.round((time - planned) / 60000) : null, cancelled: Boolean(trip.cancelled || place.cancelled || trip.tripCancelled),
      id: trip.tripId || '', stop: place.name, stopId: place.stopId, track, lat: place.lat, lon: place.lon, distance: center ? distance(center, place) : null,
    }];
  });
}

export const askTransit = (path, query, signal) => fetchJson(`${API}/${path}?${new URLSearchParams(query)}`, { signal });

export async function fetchDepartures(center, radius, signal) {
  const reaches = REACHES.filter((reach, i) => !i || REACHES[i - 1] < radius);
  for (const reach of reaches) {
    const list = normalizeDepartures(await askTransit('v5/stoptimes', { center: `${center.lat.toFixed(4)},${center.lon.toFixed(4)}`, radius: reach, n: ROWS }, signal), center);
    // One bus tomorrow is no reason to stop looking further.
    const soon = list.filter((d) => d.time - Date.now() < 3 * 3600000);
    if (soon.length >= ENOUGH || reach === reaches.at(-1)) return { list, reach };
  }
}
/** Departures of some lines from their own stops, for those that the list around the centre lacks: {list, failed: stop ids}. */
export async function fetchFromStops(stopIds, center, signal) {
  const [list, failed] = [[], []];
  for (const stopId of stopIds.slice(0, 4)) {
    try {
      list.push(...normalizeDepartures(await askTransit('v5/stoptimes', { stopId, n: ROWS }, signal), center));
    } catch (error) {
      if (signal?.aborted) throw error;
      failed.push(stopId);
    }
  }
  return { list, failed };
}
/** For a line or a train that does not stop close by: {list, reach}, soonest first. Between them they cover a long walk, and a ride to a station. */
const ride = (reach, query, keep) => async (center, signal) => ({
  list: normalizeDepartures(await askTransit('v5/stoptimes', { center: `${center.lat.toFixed(4)},${center.lon.toFixed(4)}`, radius: reach, ...query }, signal), center).filter(keep), reach,
});
export const fetchWiderRides = ride(2000, { n: 300 }, Boolean);
export const fetchTransitTrains = ride(15000, { n: 150, mode: 'RAIL' }, (d) => d.mode === 'Train'); // the service counts metros as rail
export const fetchStopDepartures = async (stopId, signal) => normalizeDepartures(await askTransit('v5/stoptimes', { stopId, n: 8 }, signal), null).slice(0, 6);
/** The next ones of the same line from the same stop, asked from the stop itself: at a busy one the list of the area ends within minutes. */
export async function fetchLater(d, signal) {
  const list = normalizeDepartures(await askTransit('v5/stoptimes', { stopId: d.stopId, n: 80, time: new Date(d.time).toISOString() }, signal), null);
  return laterOf({ ...d, distance: null }, list);
}

/** Two timetables often know the same stop; one copy is enough, because either gives all its departures. */
export const normalizeStops = (list) => [...new Map(list.filter((stop) => stop.vertexType === 'TRANSIT' && stop.modes?.length)
  .map((stop) => [`${stop.name}|${stop.stopCode || `${stop.lat.toFixed(4)}|${stop.lon.toFixed(4)}`}`, stop])).values()]
  .map((stop) => ({ id: stop.stopId, name: stop.name, code: stop.stopCode || '', lat: stop.lat, lon: stop.lon, mode: modeOf(stop.modes[0]) }));
export async function fetchStops(center, radius, signal) {
  const { west, south, east, north } = boxAround(center, Math.min(radius, STOPS_REACH));
  return normalizeStops(await askTransit('v1/map/stops', { min: `${south.toFixed(4)},${west.toFixed(4)}`, max: `${north.toFixed(4)},${east.toFixed(4)}` }, signal));
}

/** "18:47", with the weekday when it is not today, in the time of the place. */
export function departureTime({ time, zone }, now = Date.now()) {
  const say = (options, at = time) => new Date(at).toLocaleString('en-GB', { timeZone: zone, ...options });
  const day = { day: 'numeric', month: 'numeric' };
  return `${say(day) === say(day, now) ? '' : `${say({ weekday: 'short' })} `}${say({ hour: '2-digit', minute: '2-digit' })}`;
}
/** "Bus 10 to Ruskonselkä", "IC 28 to Helsinki" */
export const rideName = ({ name, mode, line, to }) => `${name || `${mode} ${line}`}${to ? ` to ${to}` : ''}`;
/** A train's is a number, a bus stop's a letter that people know it by. */
export const trackOf = ({ track, mode }) => (track ? `${mode === 'Train' ? ', track' : ''} ${track}` : '');
/** One row for each line and direction, from its nearest stop: the next departure, with those after it as `later`. The soonest first. */
export function groupRides(list, now = Date.now()) {
  const lines = Map.groupBy(list.filter((d) => d.time > now - 60000), (d) => [d.mode, d.line || d.number, d.to].join('|'));
  return [...lines.values()].map((same) => {
    const nearest = Math.min(...same.map((d) => d.distance));
    const here = same.filter((d) => d.distance === nearest).sort((a, b) => a.time - b.time);
    const next = here.find((d) => !d.cancelled) || here[0];
    return { ...next, later: here.filter((d) => d.time > next.time && !d.cancelled), dropped: here.filter((d) => d.cancelled && d !== next && d.time <= next.time) };
  }).sort((a, b) => a.time - b.time);
}
const WALK = 75; // metres in a minute
const canCatch = (d, now) => d.time - now >= (d.distance / WALK) * 60000;
export const walkMinutes = ({ distance: metres }) => Math.max(1, Math.ceil(metres / WALK));
/** Each line with the next departure that somebody at the centre can still walk to, the soonest first. `before` is the one it skipped. After those the lines of which all leave too soon, as `tooSoon`. rides: from groupRides */
export function inReach(rides, now = Date.now()) {
  const shifted = rides.map((d) => {
    if (canCatch(d, now)) return d;
    const next = d.later.find((one) => canCatch(one, now));
    return next ? { ...next, later: d.later.filter((one) => one.time > next.time), dropped: d.dropped, before: [d, ...d.later].filter((one) => !one.cancelled && one.time < next.time).at(-1) } : { ...d, tooSoon: true };
  });
  return shifted.sort((a, b) => Boolean(a.tooSoon) - Boolean(b.tooSoon) || a.time - b.time);
}
/** The lines that leave here, for choosing one: [{key, mode, line}], by kind and number. */
export const linesOf = (list) => [...new Map(list.filter((d) => d.line).map(({ mode, line }) => [`${mode}|${line}`, { key: `${mode}|${line}`, mode, line }])).values()]
  .sort((a, b) => a.mode.localeCompare(b.mode) || a.line.localeCompare(b.line, 'en', { numeric: true }));
/** The first that somebody at the centre can still walk to, or else the first of all. rides: from groupRides */
export function nextRide(rides, now = Date.now()) {
  const all = rides.flatMap((d) => [d, ...d.later]).filter((d) => !d.cancelled).sort((a, b) => a.time - b.time);
  return all.find((d) => canCatch(d, now)) || all[0];
}
/** The next departure of each line that somebody can still walk to, the first one first. rides: from groupRides */
export const nextRides = (rides, now = Date.now(), most = 8) => rides.map((d) => nextRide([d], now)).filter(Boolean)
  .filter((d) => canCatch(d, now)).sort((a, b) => a.time - b.time).slice(0, most);
/** The next ones of the same line from the same stop. list: what leaves in the area */
export const laterOf = (d, list, most = 3) => list.filter((one) => one.time > d.time && !one.cancelled && ['mode', 'line', 'to', 'stop', 'track', 'distance'].every((key) => one[key] === d[key]))
  .sort((a, b) => a.time - b.time).slice(0, most);
/** "now", "3 min" or, from an hour on, the time by the clock. */
export function leavesIn(d, now = Date.now()) {
  const minutes = Math.floor((d.time - now) / 60000);
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes} min` : departureTime(d, now);
}
export function lateness({ late, cancelled }) {
  if (cancelled) return 'cancelled';
  if (late === null) return 'timetable';
  return Math.abs(late) < 1 ? 'on time' : `${Math.abs(late)} min ${late > 0 ? 'late' : 'early'}`;
}

/**
 * Where a departure goes after its stop: {stops, line, notices, bikes, wheelchair, url}. The first of the stops is the one it was
 * looked up at. A bus may drive back and forth all day as one chain of legs: this is the one leg of the departure, and `onward`
 * says when it goes on as another line.
 */
export function normalizeRun({ legs: chain = [] }, departure) {
  const read = (stop) => {
    const planned = Date.parse(stop.scheduledDeparture || stop.scheduledArrival);
    const time = Date.parse(stop.arrival || stop.departure || stop.scheduledArrival || stop.scheduledDeparture);
    return { name: stop.name, id: stop.stopId, lat: stop.lat, lon: stop.lon, time, planned, zone: stop.tz, cancelled: Boolean(stop.cancelled) };
  };
  // Nobody gets on at the last stop of a leg: there the next one begins.
  const offBy = (leg) => Math.min(...[leg.from, ...(leg.intermediateStops || [])].map(read).map((stop) => (stop.id === departure.stopId ? Math.abs(stop.time - departure.time) : Infinity)));
  const index = chain.reduce((best, leg, i) => (offBy(leg) < offBy(chain[best]) ? i : best), 0);
  const legs = chain.slice(index, index + 1);
  const next = chain[index + 1];
  const all = legs.flatMap((leg) => [leg.from, ...(leg.intermediateStops || []), leg.to]).map(read);
  // A round trip comes by twice, so of the same stops the one at the time of the departure.
  const here = all.map((stop, i) => ({ i, off: stop.id === departure.stopId ? Math.abs(stop.time - departure.time) : Infinity })).reduce((a, b) => (b.off < a.off ? b : a), { i: 0, off: Infinity }).i;
  const line = legs.flatMap((leg) => (leg.legGeometry?.points ? decodeRoute(leg.legGeometry.points, 10 ** (leg.legGeometry.precision ?? 5)) : []));
  const [first] = legs;
  const notices = new Map(legs.flatMap((leg) => leg.alerts || []).filter((alert) => alert.headerText).map((alert) => [alert.headerText, { title: alert.headerText, url: alert.url || '' }]));
  return {
    stops: all.slice(here), line: line.length > 1 ? line : all.map(({ lat, lon }) => ({ lat, lon })), notices: [...notices.values()],
    bikes: legs.length > 0 && legs.every((leg) => leg.bikesAllowed === true), wheelchair: legs.length > 0 && legs.every((leg) => leg.wheelchairAccessible === 'ACCESSIBLE'), url: first?.routeUrl || '', agency: first?.agencyName || '',
    onward: next && next.routeShortName !== first.routeShortName ? [next.routeShortName, next.headsign && `to ${next.headsign}`].filter(Boolean).join(' ') : '',
  };
}
/** A train whose stops are known needs no second question. The way between them is only drawn straight. */
const runOf = ({ stop, stopId, lat, lon, time, zone, calls }) => { const stops = [{ id: stopId, name: stop, lat, lon, time, zone }, ...calls]; return { stops, line: stops, straight: true, notices: [], onward: '' }; };
export const fetchRun = async (departure) => departure.calls ? runOf(departure) : normalizeRun(await askTransit('v5/trip', { tripId: departure.id, joinInterlinedLegs: 'false' }), departure);
