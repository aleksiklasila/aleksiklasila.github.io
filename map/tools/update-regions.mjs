// Saves the outlines that official Finnish warnings refer to (municipalities, counties, sea areas) to map/data/regions.json.
// The Finnish Meteorological Institute publishes them, but not for other web pages to read, and they are 1.4 MB.
// They change about once a year. Run with: node map/tools/update-regions.mjs [year]
import { writeFile } from 'node:fs/promises';
import { encodeRoute } from '../js/route.js';

const YEAR = process.argv[2] || new Date().getFullYear() - 1;
const TOLERANCE = 0.004; // degrees, about 300 m
const GRID = 1e3; // steps per degree, about 100 m; js/alerts.js reads the same
const SMALLEST = 0.0002; // square degrees, about 1 km2; an area's largest piece is always kept

const COUNTIES = { 1: 'Uusimaa', 2: 'Southwest Finland', 4: 'Satakunta', 5: 'Kanta-Häme', 6: 'Pirkanmaa', 7: 'Päijät-Häme', 8: 'Kymenlaakso', 9: 'South Karelia', 10: 'South Savo', 11: 'North Savo', 12: 'North Karelia', 13: 'Central Finland', 14: 'South Ostrobothnia', 15: 'Ostrobothnia', 16: 'Central Ostrobothnia', 17: 'North Ostrobothnia', 18: 'Kainuu', 19: 'Lapland', 21: 'Åland' };
const SEAS = { B1N: 'Bay of Bothnia, north', B1S: 'Bay of Bothnia, south', B2: 'Kvarken', B3N: 'Sea of Bothnia, north', B3S: 'Sea of Bothnia, south', B4E: 'Archipelago Sea', B4W: 'Sea of Åland', B5E: 'Gulf of Finland, east', B5W: 'Gulf of Finland, west', B7E: 'Northern Baltic, east', B7W: 'Northern Baltic, west', IM: 'Baltic Sea', south: 'Saimaa, south', north: 'Saimaa, north' };
const NO_OUTLINE = ['IM']; // the whole sea, coast by coast

/** Douglas-Peucker line simplification. */
function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const [dx, dy] = [b.lon - a.lon, b.lat - a.lat];
  const length = Math.hypot(dx, dy);
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const d = length ? Math.abs(dx * (a.lat - p.lat) - (a.lon - p.lon) * dy) / length : Math.hypot(p.lon - a.lon, p.lat - a.lat);
    if (d > far) [far, index] = [d, i];
  }
  return far <= TOLERANCE ? [a, b] : [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
}
const size = (ring) => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.lon * q.lat - q.lon * p.lat; }, 0) / 2);

const post = await fetch('https://postpass.geofabrik.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ 'options[geojson]': 'false', data: "SELECT DISTINCT tags->>'ref' AS ref, tags->>'name' AS name FROM postpass_polygon WHERE tags->>'boundary' = 'administrative' AND tags->>'admin_level' = '8' AND tags->>'ref' ~ '^[0-9]{3}$' AND geom && ST_MakeEnvelope(19, 59.3, 31.7, 70.2, 4326)" }) });
const towns = Object.fromEntries((await post.json()).result.map(({ ref, name }) => [Number(ref), name]));

const regions = {};
for (const kind of ['municipality', 'county', 'sea_region']) {
  const response = await fetch(`https://gml.fmi.fi/static/${YEAR}/FI/${kind}.xml`);
  if (!response.ok) throw new Error(`${kind}: the server answered ${response.status}`);
  for (const [, id, body] of (await response.text()).matchAll(/<gml:CompositeSurface gml:id="([^"]+)">([\s\S]*?)<\/gml:CompositeSurface>/g)) {
    const rings = [...body.matchAll(/<gml:exterior>[\s\S]*?<\/gml:exterior>/g)].map(([part]) => {
      const numbers = [...part.matchAll(/<gml:posList[^>]*>([^<]*)/g)].flatMap(([, list]) => list.trim().split(/\s+/).map(Number));
      return Array.from({ length: numbers.length / 2 }, (_, i) => ({ lon: numbers[i * 2], lat: numbers[i * 2 + 1] }));
    }).sort((a, b) => size(b) - size(a)).filter((ring, i) => i === 0 || size(ring) >= SMALLEST);
    // A closed ring starts and ends at the same point, so it is simplified as two halves.
    const outline = (ring) => { const half = ring.length >> 1; return [...simplify(ring.slice(0, half + 1)).slice(0, -1), ...simplify(ring.slice(half))]; };
    const code = id.split('.')[1];
    const name = { municipality: towns, county: COUNTIES, sea_region: SEAS }[kind][code] || code;
    if (name === code) console.warn(`No name for ${id}`);
    regions[id] = { n: name, p: NO_OUTLINE.includes(code) ? [] : rings.map((ring) => encodeRoute(outline(ring).map(({ lat, lon }) => ({ lat: lat * GRID / 1e5, lon: lon * GRID / 1e5 })))) };
  }
}
await writeFile(new URL('../data/regions.json', import.meta.url), `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), source: 'Finnish Meteorological Institute, CC BY 4.0', regions })}\n`);
console.log(`Saved ${Object.keys(regions).length} regions`);
