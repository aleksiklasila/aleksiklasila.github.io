// Nature reserves and bird areas around a point, from the Finnish Environment Institute, or from OpenStreetMap abroad and
// when the institute does not answer, and what else to know there before flying a drone. Without Leaflet, so that it can be tested by itself.
import { askMap } from './sources.js';
import { distance, fetchJson, inFinland, nearestOnSegment } from './util.js';
import { insideZone } from './zones.js';

const SERVER = 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_ps/wfs';
const LAYERS = ['ValtionOmistamaLuonnonsuojelualue', 'YksityistenMaillaOlevaLuonnonsuojelualue', 'EramaaAlue', 'SpecialProtectionArea'];
/** A drone has to stay in sight, so what is further away matters little, and the outlines are large. */
export const RESERVE_REACH = 5000;

const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const TYPES = {
  KPU: 'national park', KPM: 'national park', LPU: 'strict nature reserve', YSA: 'private nature reserve', SSA: 'mire reserve', VMA: 'old-growth forest reserve', LHA: 'herb-rich forest reserve', HYL: 'seal reserve',
  EMA: 'wilderness area', ERA: 'site of a protected species', LTA: 'protected habitat', MRA: 'reserve for a set time',
};
/** What the register's code stands for, in English. layer: the name or id of where it was found. */
export const reserveType = (code, layer = '') => TYPES[clean(code)] || (/EramaaAlue/.test(layer) ? 'wilderness area' : 'nature reserve');

const position = ([lon, lat]) => ({ lat, lon });
/** The spot of an outline that is nearest to the point: {lat, lon, distance}; the point itself when it is inside. */
export function nearestSpot(point, geometry) {
  if (insideZone(point, geometry)) return { lat: point.lat, lon: point.lon, distance: 0 };
  let best = { distance: Infinity };
  for (const ring of geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat()) {
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [position(ring[i - 1]), position(ring[i])];
      const spot = nearestOnSegment(point, a, b);
      if (spot.distance < best.distance) best = { lat: a.lat + (b.lat - a.lat) * spot.t, lon: a.lon + (b.lon - a.lon) * spot.t, distance: spot.distance };
    }
  }
  return best;
}

/** The register has some names in capitals only: "HARAKAN SAAREN LUONNONSUOJELUALUE" -> "Harakan Saaren luonnonsuojelualue" */
export const calmName = (name) => (name.length > 5 && name === name.toLocaleUpperCase('fi') && /\p{L}/u.test(name)
  ? name.toLocaleLowerCase('fi').replace(/\p{L}+/gu, (word, at) => (at > 0 && /^(ja|och|luonnonsuo|suojelu|alue)/.test(word) ? word : word[0].toLocaleUpperCase('fi') + word.slice(1))) : name);
/** answers: one per layer -> [{name, type, birds, lat, lon, distance}], the nearest first and those around the point before all */
export function normalizeAreas(answers, center, reach) {
  const all = answers.flatMap(({ features }, i) => {
    if (!Array.isArray(features)) throw new Error('the answer was not understood');
    const birds = LAYERS[i] === 'SpecialProtectionArea';
    return features.flatMap(({ geometry, properties: p }) => {
      if (!/Polygon$/.test(geometry?.type) || (p.olotila && p.olotila !== 'Voimassa')) return [];
      const spot = nearestSpot(center, geometry);
      return spot.distance > reach ? [] : [{ name: calmName(clean(p.nimi || p.nimisuomi) || 'Unnamed'), type: birds ? 'bird protection area' : reserveType(p.tyyppilyhenne, LAYERS[i]), birds, ...spot }];
    });
  });
  // One reserve is often registered in many pieces.
  const nearest = new Map();
  for (const one of all.sort((a, b) => a.distance - b.distance)) { const key = `${one.name}|${one.type}`; if (!nearest.has(key)) nearest.set(key, one); }
  return [...nearest.values()];
}

/** Reserves on OpenStreetMap, cut to a box a little wider than what is asked. Its classes above 19 are about culture and water, and 98 about whole regions. */
export function reservesSql({ lat, lon }, reach) {
  const dLat = (reach * 1.05) / 111000;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  const box = `ST_MakeEnvelope(${[lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((n) => n.toFixed(4)).join()},4326)`;
  return `SELECT tags->>'name' AS name, tags->>'boundary' AS boundary, tags->>'protect_class' AS class, ST_AsGeoJSON(ST_CollectionExtract(ST_Intersection(ST_SimplifyPreserveTopology(geom, 0.0002), ${box}), 3), 4) AS shape
    FROM postpass_polygon WHERE (tags->>'leisure' = 'nature_reserve' OR tags->>'boundary' IN ('national_park', 'protected_area')) AND geom && ${box} AND ST_Intersects(geom, ${box})
    AND coalesce(tags->>'protect_class', '1') ~ '^(1[ab]?|[2-7]|19|97)$' AND coalesce(tags->>'protection_title', '') <> 'Ulkoilualue'
    ORDER BY ST_Distance(geom, ST_SetSRID(ST_MakePoint(${lon.toFixed(5)}, ${lat.toFixed(5)}), 4326)) LIMIT 60`;
}
export function normalizeMapped(rows, center, reach) {
  const nearest = new Map();
  for (const { name, boundary, class: grade, shape } of rows) {
    const geometry = typeof shape === 'string' ? JSON.parse(shape) : shape;
    if (!/Polygon$/.test(geometry?.type) || !geometry.coordinates.length) continue;
    const spot = nearestSpot(center, geometry);
    const one = { name: clean(name) || 'Unnamed', type: boundary === 'national_park' ? 'national park' : /^1/.test(grade || '') ? 'strict nature reserve' : 'nature reserve', birds: false, ...spot };
    const key = `${one.name}|${one.type}`;
    if (spot.distance <= reach && !(nearest.get(key)?.distance <= spot.distance)) nearest.set(key, one);
  }
  return [...nearest.values()].sort((a, b) => a.distance - b.distance);
}

/** {areas, reach, mapped}: `mapped` when they are from OpenStreetMap */
export async function fetchReserves(center, radius, signal) {
  const reach = Math.min(radius, RESERVE_REACH);
  const mapped = async () => ({ areas: normalizeMapped(await askMap(reservesSql(center, reach), signal), center, reach), reach, mapped: true });
  if (!inFinland(center)) return mapped();
  try {
    return await fetchRegistered(center, reach, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    return mapped();
  }
}
async function fetchRegistered(center, reach, signal) {
  const dLat = reach / 111000;
  const dLon = dLat / Math.cos((center.lat * Math.PI) / 180);
  const bbox = `${[center.lon - dLon, center.lat - dLat, center.lon + dLon, center.lat + dLat].map((n) => n.toFixed(4)).join()},EPSG:4326`;
  const answers = await Promise.all(LAYERS.map((layer) => fetchJson(`${SERVER}?${new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:4326', typeNames: `inspire_ps:PS.ProtectedSites${layer}`,
    propertyName: layer === 'SpecialProtectionArea' ? 'nimisuomi,geom' : 'nimi,tyyppilyhenne,olotila,geom', bbox,
  })}`, { signal, timeout: 15000 })));
  return { areas: normalizeAreas(answers, center, reach), reach };
}

/** The border with Russia from OpenStreetMap, to about 2 km: [lat, lon] */
const EASTERN_BORDER = [[60.2, 27.29], [60.26, 27.5], [60.39, 27.73], [60.43, 27.69], [60.61, 27.88], [60.95, 28.52], [60.95, 28.66], [61.12, 28.83], [61.25, 29.18], [61.49, 29.5], [61.5, 29.59], [61.94, 30.3], [62.21, 30.66], [62.31, 30.94], [62.56, 31.27], [62.91, 31.59], [63.04, 31.44], [63.11, 31.27], [63.26, 31.15], [63.31, 30.98], [63.35, 30.93], [63.47, 30.48], [63.76, 29.97], [63.82, 30.26], [64.05, 30.53], [64.13, 30.55], [64.2, 30.47], [64.26, 30.48], [64.27, 30.39], [64.4, 30.05], [64.59, 29.99], [64.64, 30.13], [64.74, 30.04], [64.77, 30.09], [64.79, 29.74], [64.93, 29.61], [65.06, 29.63], [65.11, 29.9], [65.14, 29.82], [65.21, 29.89], [65.23, 29.63], [65.26, 29.6], [65.35, 29.75], [65.5, 29.75], [65.56, 29.86], [65.64, 29.72], [65.7, 30.02], [65.67, 30.14], [66.13, 29.92], [66.28, 29.7], [66.64, 29.35], [66.79, 29.11], [66.96, 29.04], [67.31, 29.52], [67.34, 29.64], [67.52, 29.93], [67.67, 30.02], [67.8, 29.66], [68.08, 29.33], [68.2, 28.65], [68.54, 28.43], [68.73, 28.71], [68.87, 28.8], [68.89, 28.47], [68.92, 28.42], [69.05, 28.93]].map(([lat, lon]) => ({ lat, lon }));
const NEAR_BORDER = 50000;
/** Metres to the eastern border when it is near enough to matter for flying, to the nearest 5 km, or null. */
export function easternBorder(point) {
  const metres = Math.min(...EASTERN_BORDER.slice(1).map((end, i) => nearestOnSegment(point, EASTERN_BORDER[i], end).distance));
  return metres <= NEAR_BORDER ? Math.max(1, Math.round(metres / 5000)) * 5000 : null;
}

const NEAR_AIRFIELD = 5000;
/** What to look into before flying right here, the weightiest first: short lines. What is not known yet is left out. */
export function flightChecks({ center, zones = [], airfields = [], military = [], reserves = [] }) {
  const lines = [];
  for (const zone of zones) if (!zone.distance) lines.push(`Drone zone ${zone.name}: ${zone.restriction}`);
  for (const area of military) if (insideZone(center, area.geometry)) lines.push(`Inside a military area: ${area.name}`);
  const landing = airfields.map((one) => ({ ...one, away: distance(center, one) })).filter((one) => one.away <= NEAR_AIRFIELD).sort((a, b) => a.away - b.away);
  // Helipads often have no name on the map, those of hospitals too. One with a name says more, so it goes first.
  const airfield = landing.find((one) => one.name || one.kind === 'Airfield') || landing[0];
  if (airfield) lines.push(`${airfield.name || (airfield.kind === 'Airfield' ? 'An airfield' : 'A helipad')} is only ${Math.max(0.1, airfield.away / 1000).toFixed(1)} km away${landing.length > 1 ? ` (${landing.length} airfields and helipads within ${NEAR_AIRFIELD / 1000} km)` : ''}`);
  for (const one of reserves) if (!one.distance) lines.push(`Inside a ${one.type}: ${one.name}`);
  const border = easternBorder(center);
  if (border) lines.push(`The eastern border is about ${border / 1000} km away`);
  return lines;
}
