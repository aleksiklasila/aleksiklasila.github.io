// What the city of Oulu tells openly about its streets (oulunliikenne.fi, CC BY 4.0): its own cameras and the free spaces
// in parking garages. js/upkeep.js asks the same service about the maintenance of paths.
import { distance, fetchJson } from './util.js';

const API = 'https://api.oulunliikenne.fi/proxy/graphql';
/** Some views have stood still for years. */
const STALE = 3 * 3600000;
const SAME_GARAGE = 120; // metres between a garage here and the same one in OpenStreetMap

export const hasOulu = ({ lat, lon }) => lat > 64.6 && lat < 65.25 && lon > 24.6 && lon < 26.5;

export async function askOulu(query, { signal, variables } = {}) {
  const { data } = await fetchJson(`${API}?${new URLSearchParams({ query, ...(variables && { variables: JSON.stringify(variables) }) })}`, { signal });
  if (!data) throw new Error('the service gave no answer');
  return data;
}

/** Like the cameras of js/sources.js, with `views`: {preset: {name, time}}, as there is no history to ask for. */
export function normalizeCityCameras({ trafficCameras = [] }, now = Date.now()) {
  return trafficCameras.flatMap((camera) => {
    const seen = {};
    const live = (camera.presets || []).filter((view) => now - Date.parse(view.measuredTime) < STALE);
    if (!live.length || !Number.isFinite(camera.lat) || !Number.isFinite(camera.lon)) return [];
    const views = Object.fromEntries(live.map((view) => {
      const name = view.presentationName || 'View';
      seen[name] = (seen[name] || 0) + 1;
      return [`${camera.cameraId}/${view.presetId}`, { name: seen[name] > 1 ? `${name} ${seen[name]}` : name, time: Date.parse(view.measuredTime) }];
    }));
    return [{ id: camera.cameraId, name: camera.name, lat: camera.lat, lon: camera.lon, presets: Object.keys(views), views }];
  });
}
export const fetchCityCameras = async (signal) => normalizeCityCameras(await askOulu('{trafficCameras{cameraId name lat lon presets{presetId presentationName measuredTime}}}', { signal }));

/** [{id, name, lat, lon, free, spaces}], only those that count their cars, each once. */
export function normalizeGarages({ carParks = [] }) {
  const seen = new Set();
  return carParks.flatMap(({ carParkId, name, lat, lon, spacesAvailable: free, maxCapacity: spaces, realtime }) => {
    if (!realtime || !Number.isFinite(free) || !(spaces > 0) || !Number.isFinite(lat) || !Number.isFinite(lon) || seen.has(name)) return [];
    seen.add(name);
    return [{ id: `oulu/${carParkId}`, name, lat, lon, free: Math.max(0, Math.min(free, spaces)), spaces }];
  });
}
export const fetchGarages = async (center, signal) => (hasOulu(center) ? normalizeGarages(await askOulu('{carParks{carParkId name lat lon maxCapacity spacesAvailable realtime}}', { signal })).map((one) => ({ ...one, distance: distance(center, one) })).sort((a, b) => a.distance - b.distance) : null);

export const spacesText = ({ free, spaces }) => (free ? `${free} of ${spaces} spaces free` : 'full now');

/** Parking near a destination, with the free spaces where they are known. A garage that is not among them is added. */
export function withSpaces(places, garages, target, reach) {
  const left = new Set(places.filter((place) => !place.street));
  const told = new Map();
  const added = [];
  for (const garage of garages) {
    const named = (place) => Boolean(place.name) && place.name.toLowerCase().includes(garage.name.toLowerCase());
    const near = [...left].map((place) => ({ place, metres: distance(garage, place) })).filter(({ place, metres }) => metres < (named(place) ? 3 : 1) * SAME_GARAGE)
      .sort((a, b) => named(b.place) - named(a.place) || a.metres - b.metres)
      // Without the name it has to be a building, not the yard next to it.
      .find(({ place }) => named(place) || place.facts?.some((fact) => /^(Underground|Parking house)$/.test(fact)));
    if (near) { left.delete(near.place); told.set(near.place, garage); } else if (distance(garage, target) <= reach) {
      added.push({ id: garage.id, category: 'parking', name: garage.name, lat: garage.lat, lon: garage.lon, facts: [], cost: '', street: false, distance: distance(garage, target), ...pick(garage) });
    }
  }
  return [...places.map((place) => (told.has(place) ? { ...place, name: place.name || told.get(place).name, ...pick(told.get(place)) } : place)), ...added].sort((a, b) => a.distance - b.distance);
}
const pick = ({ free, spaces }) => ({ free, spaces });
