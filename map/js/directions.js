// Ways from one place to another: on foot, by bike, by car or by public transport, with the turns on the way.
import { bearing } from './measure.js';
import { decodeRoute, routeLength } from './route.js';
import { HIRE_FORMS, RENTAL_REACH, checkHires, fetchRentals, hireKind, realHires, rentalsFor } from './rentals.js';
import { askTransit, departureTime, modeOf } from './transit.js';
import { distance, formatDistance, safeUrl } from './util.js';

/** `hours`: longer trips than this are not looked for. `google`: the same way of travelling in Google Maps. */
export const TRAVEL = {
  foot: { label: 'Walk', ask: 'WALK', hours: 8, google: 'walking' },
  bike: { label: 'Cycle', ask: 'BIKE', hours: 8, google: 'bicycling' },
  transit: { label: 'Bus or train', google: 'transit' },
  hire: { label: 'Scooter or bike', ask: 'RENTAL', hours: 1, google: 'bicycling' },
  car: { label: 'Drive', ask: 'CAR', hours: 6, google: 'driving' },
};

const LEAST_TURN = 35; // degrees; gentler bends need no words
const LOOK = 15; // metres before and after a crossing that say which way it turns
const wrap = (angle) => ((angle + 540) % 360) - 180;

/** Turns at the crossings of a line. crossings: [{index, name}], `name` being that of the way after it. `gap`: closer turns count as one. */
export function turnsAlong(points, crossings, gap = 25) {
  const starts = [0];
  for (let i = 1; i < points.length; i++) starts.push(starts[i - 1] + distance(points[i - 1], points[i]));
  const total = starts.at(-1);
  const spotAt = (at) => {
    const i = Math.max(1, starts.findIndex((start) => start >= Math.min(total, Math.max(0, at))));
    const t = (Math.min(total, Math.max(0, at)) - starts[i - 1]) / (starts[i] - starts[i - 1] || 1);
    return { lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * t, lon: points[i - 1].lon + (points[i].lon - points[i - 1].lon) * t };
  };
  const turns = [];
  for (const { index, name = '' } of crossings) {
    const at = starts[index];
    if (!(at > 1 && at < total - 1)) continue;
    const before = bearing(spotAt(at - LOOK), points[index]);
    const after = bearing(points[index], spotAt(at + LOOK));
    const last = turns.at(-1);
    if (last && at - last.end < gap) {
      Object.assign(last, { after, end: at, name: name || last.name });
      last.angle = wrap(after - last.before);
    } else if (Math.abs(wrap(after - before)) >= LEAST_TURN) turns.push({ at, end: at, before, after, name, angle: wrap(after - before), lat: points[index].lat, lon: points[index].lon });
  }
  // Two that cancel each other out were only a jog, such as a crossing between two sides of a road.
  return turns.filter((turn) => Math.abs(turn.angle) >= LEAST_TURN).map(({ at, angle, name, lat, lon }) => ({ at, angle: Math.round(angle), name, lat, lon }));
}

/** The turns of a drawn route. Points where paths meet carry `fork`. */
export const turnsOnRoute = (points) => turnsAlong(points, points.flatMap((point, index) => (point.fork ? [{ index }] : [])));

/** "Turn left onto Nuuksiontie" */
export function turnText({ angle, name }) {
  const size = Math.abs(angle);
  const side = angle < 0 ? 'left' : 'right';
  const what = size > 160 ? 'Turn back' : size > 120 ? `Turn sharply ${side}` : size > 55 ? `Turn ${side}` : `Bear ${side}`;
  return name ? `${what} onto ${name}` : what;
}
/** How far it is to a turn, for reading at a glance. */
export const turnIn = (metres) => (metres > 15 ? formatDistance(metres).replace(' ', '\u00a0') : 'Now');
export const turnArrow = ({ angle }) => (Math.abs(angle) > 160 ? '↶' : Math.abs(angle) > 55 ? (angle < 0 ? '←' : '→') : (angle < 0 ? '↖' : '↗'));

const line = ({ points, precision }) => decodeRoute(points, 10 ** precision);
/** Where the pieces of a leg meet, as indexes into its line. */
function crossingsOf(steps, points) {
  const crossings = [];
  let index = 0;
  steps.forEach((step, i) => {
    if (i) crossings.push({ index: Math.min(index, points.length - 1), name: /^\d{1,2}$/.test(step.streetName) ? '' : step.streetName }); // a platform is no street
    index += Math.max(0, step.polyline.length - 1);
  });
  return crossings;
}

const stopOf = (stop, i) => ({ id: stop.stopId || '', name: stop.name, lat: stop.lat, lon: stop.lon, time: Date.parse(i ? stop.arrival || stop.departure : stop.departure || stop.arrival), track: stop.track || '' });
/** What the operator says about the line: diversions, extra services, strikes. */
const noticesOf = (alerts = []) => [...new Map(alerts.filter((alert) => alert.headerText).map((alert) => [alert.headerText, { title: alert.headerText, more: alert.descriptionText || '', url: safeUrl(alert.url) }])).values()].slice(0, 3);

export function normalizeTrips(data, mode) {
  return [...(data.direct || []), ...(data.itineraries || [])].map((trip) => {
    const legs = trip.legs.map((leg) => {
      const points = line(leg.legGeometry);
      const ride = !['WALK', 'BIKE', 'CAR', 'RENTAL'].includes(leg.mode);
      const hire = leg.mode === 'RENTAL' && { kind: hireKind(leg.rental?.formFactor), name: `Shared ${hireKind(leg.rental?.formFactor)}`, station: leg.rental?.fromStationName || '', lat: leg.from.lat, lon: leg.from.lon };
      const [start, end] = [Date.parse(leg.startTime), Date.parse(leg.endTime)];
      return {
        ride, ...(hire && { hire }), mode: hire ? hire.name : ride ? modeOf(leg.mode)[0] : { WALK: 'Walk', BIKE: 'Cycle', CAR: 'Drive' }[leg.mode], line: ride ? leg.routeShortName || leg.displayName || '' : '', to: leg.headsign || '',
        from: { name: leg.from.name, track: leg.from.track || '' }, until: { name: leg.to.name, track: leg.to.track || '' }, zone: leg.from.tz,
        ...(ride && { id: leg.tripId || '', stops: [leg.from, ...(leg.intermediateStops || []), leg.to].map(stopOf), notices: noticesOf(leg.alerts) }),
        start, end, late: ride && leg.realTime ? Math.round((start - Date.parse(leg.scheduledStartTime)) / 60000) : null, cancelled: Boolean(leg.cancelled),
        metres: leg.distance ?? routeLength(points), points, turns: ride || !leg.steps ? [] : turnsAlong(points, crossingsOf(leg.steps, points), leg.mode === 'CAR' ? 60 : 25),
      };
    }).filter((leg) => leg.ride || leg.metres > 1);
    return { mode, start: Date.parse(trip.startTime), end: Date.parse(trip.endTime), seconds: trip.duration, metres: legs.reduce((sum, leg) => sum + leg.metres, 0), changes: Math.max(0, legs.filter((leg) => leg.ride).length - 1), legs };
  }).filter((trip) => trip.legs.length && trip.legs.every((leg) => leg.points.length > 1));
}

/** Trips from stop to stop as one. via: the stops between them. On foot, by bike or car it stays one leg; `named` says where its stops are. */
export function joinTrips(trips, via) {
  const [first, last] = [trips[0], trips.at(-1)];
  const whole = { mode: first.mode, start: first.start, end: last.end, metres: trips.reduce((sum, trip) => sum + trip.metres, 0), changes: trips.reduce((sum, trip) => sum + trip.changes, 0) };
  const legs = trips.flatMap((trip, i) => trip.legs.map((leg, k) => ({ ...leg, stop: k === trip.legs.length - 1 && via[i]?.name })));
  if (['transit', 'hire'].includes(first.mode)) return { ...whole, seconds: (last.end - first.start) / 1000, legs };
  const joined = { ...legs[0], points: [], turns: [], named: [], stop: null, metres: whole.metres, until: legs.at(-1).until };
  for (const [i, leg] of legs.entries()) {
    const at = routeLength(joined.points);
    joined.points.push(...(i ? leg.points.slice(1) : leg.points));
    joined.turns.push(...leg.turns.map((turn) => ({ ...turn, at: turn.at + at })));
    if (via[i]) joined.named.push({ name: via[i].name, at: routeLength(joined.points), index: joined.points.length - 1 });
  }
  const seconds = trips.reduce((sum, trip) => sum + trip.seconds, 0);
  joined.end = joined.start + seconds * 1000;
  return { ...whole, end: joined.end, seconds, legs: [joined] };
}

/** How to get to the first stop and on from the last one. */
export const ACCESS = {
  walk: { label: 'Walk to stop' },
  hire: { label: 'Hire to stop', modes: 'WALK,RENTAL' },
  bike: { label: 'With my bike', modes: 'BIKE', most: 1800 },
};
function accessQuery(access) {
  const { modes, most } = ACCESS[access] || ACCESS.walk;
  if (!modes) return {};
  return {
    preTransitModes: modes, postTransitModes: modes,
    ...(access === 'hire' && { preTransitRentalFormFactors: HIRE_FORMS, postTransitRentalFormFactors: HIRE_FORMS }),
    ...(access === 'bike' && { requireBikeTransport: true, maxPreTransitTime: most, maxPostTransitTime: most }),
  };
}

const place = ({ lat, lon }) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
/** when: {time, arrive} for a trip that leaves, or gets there, at a time other than now. access: a key of ACCESS, for public transport. nearStart, nearEnd: the most seconds to walk there. */
export async function fetchTrips(from, to, mode, { time = null, arrive = false, access = 'walk', nearStart = null, nearEnd = null } = {}, signal) {
  const { ask, hours } = TRAVEL[mode];
  const query = { fromPlace: place(from), toPlace: place(to), ...(time && { time: new Date(time).toISOString(), arriveBy: arrive }), ...(ask ? { directModes: ask, transitModes: '', maxDirectTime: hours * 3600 } : { maxDirectTime: 0, ...accessQuery(access), ...(nearStart && { maxPreTransitTime: nearStart }), ...(nearEnd && { maxPostTransitTime: nearEnd }) }) };
  if (mode === 'hire') {
    // The planner knows of bikes in winter storage and of scooters that are gone, so what stands there is asked too.
    const [data, found] = await Promise.all([
      askTransit('v5/plan', { ...query, directRentalFormFactors: HIRE_FORMS }, signal),
      fetchRentals(from, RENTAL_REACH, signal).catch((error) => { if (signal?.aborted) throw error; return null; }),
    ]);
    return realHires(normalizeTrips(data, mode), found);
  }
  const trips = normalizeTrips(await askTransit('v5/plan', query, signal), mode);
  if (!trips.some((trip) => trip.legs.some((leg) => leg.hire))) return trips;
  return checkHires(trips, await rentalsFor(trips, signal).catch((error) => { if (signal?.aborted) throw error; return null; }));
}

/** "Bus 245 to Espoon keskus" */
export const legName = (leg) => (leg.ride ? `${leg.mode} ${leg.line}${leg.to ? ` to ${leg.to}` : ''}` : leg.mode);
export const legTimes = (leg) => `${departureTime({ time: leg.start, zone: leg.zone })} to ${departureTime({ time: leg.end, zone: leg.zone })}`;
export const googleLink = (to, mode, from, via = []) => `https://www.google.com/maps/dir/?${new URLSearchParams({ api: 1, ...(from && { origin: place(from) }), destination: place(to), ...(via.length && mode !== 'transit' && { waypoints: via.map(place).join('|') }), travelmode: TRAVEL[mode].google })}`;
