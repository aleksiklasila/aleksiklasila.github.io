// Gives the traffic lights of Oulu names for js/lights.js, as the city's service knows them only by codes like OULU51.
// The streets are the nearest named ones of OpenStreetMap. Run now and then: node map/tools/update-lights.mjs
// Behind a proxy: NODE_USE_ENV_PROXY=1.
import { writeFileSync } from 'node:fs';
import { bearing } from '../js/measure.js';
import { decodeRoute } from '../js/route.js';
import { distance, nearestOnSegment } from '../js/util.js';

const HEADERS = { 'User-Agent': 'area-research-map' };
const answer = async (response) => { if (!response.ok) throw new Error(`${response.url}: ${response.status}`); return response.json(); };
const { data } = await answer(await fetch(`https://api.oulunliikenne.fi/proxy/graphql?${new URLSearchParams({ query: '{trafficFluencyFeatureCollection{features{geometry properties{id type name}}}}' })}`, { headers: HEADERS }));
const approaches = data.trafficFluencyFeatureCollection.features.filter(({ properties }) => properties.type === 'TpmKpi' && properties.id)
  .map(({ geometry, properties }) => ({ id: properties.id, light: properties.name, line: geometry.coordinates.flat().map(([lon, lat]) => ({ lat, lon })) }));

const all = approaches.flatMap(({ line }) => line);
const box = [Math.min(...all.map((p) => p.lon)), Math.min(...all.map((p) => p.lat)), Math.max(...all.map((p) => p.lon)), Math.max(...all.map((p) => p.lat))].map((n) => n.toFixed(4)).join(', ');
const sql = `SELECT tags->>'name' AS n, ST_AsEncodedPolyline(ST_GeometryN(geom, 1), 6) AS p FROM postpass_line WHERE tags ? 'name' AND tags->>'highway' IN ('motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link') AND geom && ST_MakeEnvelope(${box}, 4326)`;
const streets = (await answer(await fetch('https://postpass.geofabrik.de/api/interpreter', { method: 'POST', headers: HEADERS, body: new URLSearchParams({ 'options[geojson]': 'false', data: sql }) }))).result
  .map(({ n, p }) => ({ name: n, line: decodeRoute(p, 1e6) }));
const pieces = streets.flatMap(({ name, line }) => line.slice(1).map((b, i) => ({ name, a: line[i], b })));

const REACH = 18; // metres
/** The names of the streets near a spot, nearest first. along: only those that run about this way (degrees). */
function near(spot, along = null, reach = REACH) {
  const found = new Map();
  for (const { name, a, b } of pieces) {
    if (Math.min(a.lat, b.lat) > spot.lat + 0.001 || Math.max(a.lat, b.lat) < spot.lat - 0.001 || Math.min(a.lon, b.lon) > spot.lon + 0.002 || Math.max(a.lon, b.lon) < spot.lon - 0.002) continue;
    const { distance: away } = nearestOnSegment(spot, a, b);
    if (away > reach || away >= (found.get(name) ?? Infinity)) continue;
    if (along !== null) { const turn = Math.abs(((bearing(a, b) - along + 270) % 180) - 90); if (turn > 30) continue; }
    found.set(name, away);
  }
  return [...found].sort((a, b) => a[1] - b[1]).map(([name]) => name);
}
/** The street that an approach runs on, by the part before the light. */
function streetOf({ line }) {
  const votes = new Map();
  let metres = 0;
  for (let i = line.length - 1; i > 0 && metres < 250; i--) {
    const [a, b] = [line[i - 1], line[i]];
    const length = distance(a, b);
    const parts = Math.max(1, Math.round(length / 15));
    for (let k = 0; k < parts; k++) {
      const [name] = near({ lat: a.lat + ((b.lat - a.lat) * (k + 0.5)) / parts, lon: a.lon + ((b.lon - a.lon) * (k + 0.5)) / parts }, bearing(a, b));
      if (name) votes.set(name, (votes.get(name) || 0) + length / parts);
    }
    metres += length;
  }
  const [best] = [...votes].sort((a, b) => b[1] - a[1]);
  return best && best[1] > Math.min(metres, 250) * 0.3 ? best[0] : null;
}

const lights = {};
for (const [, group] of Map.groupBy(approaches, ({ light }) => light)) {
  for (const one of group) one.street = streetOf(one);
  for (const one of group) {
    const others = group.map(({ street }) => street).filter((street) => street && street !== one.street);
    // A light with one measured approach: the nearest other street where the approach ends.
    const cross = others[0] || near(one.line.at(-1), null, 45).find((name) => name !== one.street) || null;
    if (one.street || cross) lights[one.id] = cross ? [one.street, cross] : [one.street];
  }
}
const named = Object.values(lights);
if (named.length < approaches.length / 2) throw new Error(`only ${named.length} of ${approaches.length} got a name, so the file was left as it is`);
writeFileSync(new URL('../data/oulu-lights.json', import.meta.url), `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), source: 'OpenStreetMap contributors (ODbL), codes from Oulunliikenne (CC BY 4.0)', lights: Object.fromEntries(Object.entries(lights).sort()) })}\n`);
console.log(`${approaches.length} approaches: ${named.filter(([street, cross]) => street && cross).length} with both streets, ${named.filter(([street]) => !street).length} without their own`);
