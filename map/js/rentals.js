// Shared bikes and scooters that can be taken now, from the operators' open feeds, gathered by Transitous.
import { distance, safeUrl } from './util.js';
import { askTransit } from './transit.js';

/** Metres; nobody walks farther for a scooter. */
export const RENTAL_REACH = 3000;
const KINDS = { BICYCLE: 'bike', CARGO_BICYCLE: 'cargo bike', SCOOTER_STANDING: 'scooter', SCOOTER_SEATED: 'scooter', MOPED: 'moped' };
const BRANDS = ['Dott', 'Voi', 'Bolt', 'Lime', 'Ryde', 'Tier', 'Bird', 'Nextbike', 'Donkey'];

/** The name on the vehicle. A national collection of feeds does not say, but its ids and links do. */
function brandOf(vehicle, group) {
  const signs = [vehicle.typeId, vehicle.rentalUriWeb, vehicle.rentalUriAndroid, vehicle.providerId, group].join(' ').toLowerCase();
  return BRANDS.find((brand) => new RegExp(`(^|[^a-z])(ride)?${brand.toLowerCase()}`).test(signs)) || (/database|mobility/i.test(group) ? '' : group);
}
/** With most of an operator's bikes in one yard its season is over, though the feed calls them all free. */
const HEAP = 30;
function storedAway(vehicles) {
  const fleet = (v) => `${v.providerId}|${v.formFactor}`;
  const all = Map.groupBy(vehicles, fleet);
  const heaps = [...Map.groupBy(vehicles, (v) => `${fleet(v)}|${v.lat.toFixed(3)}|${v.lon.toFixed(3)}`).values()];
  const over = new Set(heaps.filter((heap) => heap.length >= HEAP && heap.length > all.get(fleet(heap[0])).length / 2).map(([one]) => fleet(one)));
  return (v) => over.has(fleet(v));
}
const title = (words) => words.replace(/^./, (letter) => letter.toUpperCase());

/** -> {vehicles, stations}, nearest first. */
export function normalizeRentals(data, center) {
  const groups = new Map((data.providerGroups || []).map((group) => [group.id, group.name]));
  const near = (list) => list.map((one) => ({ ...one, distance: distance(center, one) })).sort((a, b) => a.distance - b.distance);
  const listed = new Set(); // which operator's bikes are given one by one
  const stored = storedAway(data.vehicles || []);
  const vehicles = (data.vehicles || []).filter((v) => !stored(v)).flatMap((v) => {
    const kind = KINDS[v.formFactor];
    if (!kind) return [];
    if (kind.endsWith('bike')) listed.add(v.providerId);
    if (v.isReserved || v.isDisabled) return [];
    const brand = brandOf(v, groups.get(v.providerGroupId) || '');
    return [{ id: v.id, kind, brand, name: title(`${brand} ${kind}`.trim()), lat: v.lat, lon: v.lon, links: { web: safeUrl(v.rentalUriWeb), android: safeUrl(v.rentalUriAndroid), ios: safeUrl(v.rentalUriIOS) } }];
  });
  // A "station" for scooters is a place to park, and the number it gives is not of scooters that stand there. The same goes for bikes that are listed one by one.
  const stations = (data.stations || []).filter((s) => s.formFactors?.some((form) => KINDS[form]?.endsWith('bike')) && !listed.has(s.providerId)).map((s) => {
    const docks = Object.values(s.vehicleDocksAvailable || {});
    return { id: s.id, kind: 'station', name: s.name || 'Bike station', bikes: s.isRenting ? s.numVehiclesAvailable || 0 : 0, docks: docks.length && s.isReturning ? docks.reduce((sum, n) => sum + n, 0) : null, lat: s.lat, lon: s.lon };
  });
  return { vehicles: near(vehicles), stations: near(stations), stored: (data.vehicles || []).filter(stored).length };
}

/** Vehicles of one name together: [{name, count, nearest}], the nearest first. */
export function byName(vehicles) {
  const names = new Map();
  for (const one of vehicles) {
    if (!names.has(one.name)) names.set(one.name, { name: one.name, count: 0, nearest: one });
    names.get(one.name).count += 1;
  }
  return [...names.values()];
}

/** What can be taken or given back somewhere. A station that is empty for the winter is neither. */
export const takeable = ({ vehicles = [], stations = [] }) => [...vehicles, ...stations.filter((s) => s.bikes > 0 || s.docks > 0)].sort((a, b) => a.distance - b.distance);

export const stationText = ({ bikes, docks }) => [bikes ? `${bikes} bike${bikes === 1 ? '' : 's'}` : 'no bikes', docks !== null && `${docks} free place${docks === 1 ? '' : 's'}`].filter(Boolean).join(', ');

const AT = 25; // metres; the planner's vehicle has to stand this close to where it says
const MOST = 3;
/**
 * Trips -> those whose shared bikes and scooters are really there to take, with the vehicle in `leg.hire.one`.
 * found: what normalizeRentals gave, or null when it could not be read; then only the scooters that claim to stand
 * at a "station", which is a place to park, can be told apart.
 */
export function checkHires(trips, found) {
  return trips.flatMap((trip) => {
    const legs = trip.legs.map((leg) => {
      const { hire } = leg;
      if (!hire) return leg;
      if (!found) return hire.kind === 'scooter' && hire.station ? null : leg;
      const fits = (one) => (hire.kind === 'scooter' ? one.kind === 'scooter' : one.kind.endsWith('bike') || one.bikes > 0) && distance(one, hire) <= AT;
      const one = [...found.vehicles, ...found.stations].filter(fits).sort((a, b) => distance(a, hire) - distance(b, hire))[0];
      if (!one) return null;
      const name = one.kind === 'station' ? hire.name : one.name;
      return { ...leg, mode: name, hire: { ...hire, name, one, ...(hire.kind === 'scooter' && { station: '' }) } };
    });
    return legs.every(Boolean) ? [{ ...trip, legs }] : [];
  });
}
/** Of the trips by scooter or bike all the way: the fastest with each name. */
export function realHires(trips, found) {
  const nameOf = (trip) => trip.legs.find((leg) => leg.hire)?.hire.name;
  const real = checkHires(trips.filter(nameOf), found);
  return real.filter((trip, i) => real.findIndex((other) => nameOf(other) === nameOf(trip)) === i).slice(0, MOST);
}
const NEAR = 1500; // metres; vehicles this close to one another are asked for together
/** What can be taken around all the places where the trips start a ride. */
export async function rentalsFor(trips, signal) {
  const spots = trips.flatMap((trip) => trip.legs.flatMap((leg) => (leg.hire ? [leg.hire] : [])));
  const asked = spots.reduce((kept, spot) => (kept.some((one) => distance(one, spot) < NEAR) ? kept : [...kept, spot]), []);
  const parts = await Promise.all(asked.map((spot) => fetchRentals(spot, RENTAL_REACH, signal)));
  return { vehicles: parts.flatMap((part) => part.vehicles), stations: parts.flatMap((part) => part.stations) };
}
export const HIRE_FORMS = Object.keys(KINDS).filter((form) => form !== 'MOPED').join(',');
export const hireKind = (form) => KINDS[form] || 'bike';

export async function fetchRentals(center, radius, signal) {
  const reach = Math.min(radius, RENTAL_REACH);
  const data = await askTransit('v1/rentals', { point: `${center.lat.toFixed(4)},${center.lon.toFixed(4)}`, radius: reach, withProviders: false, withZones: false }, signal);
  return { ...normalizeRentals(data, center), reach };
}
