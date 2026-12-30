// Saves the shapes of Oulu's maintained walkways and cycleways to data/oulu-paths.json, so that the page needs to ask only
// for the times: the service cannot give the shapes of a whole snowy day at once. Run: node map/tools/update-paths.mjs
// Paths that nobody worked on in the last week are kept from the file as it was. Data: City of Oulu, CC BY 4.0.
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../data/oulu-paths.json', import.meta.url);
const API = 'https://api.oulunliikenne.fi/proxy/graphql';
const AT_ONCE = 15;
const TOLERANCE = 0.00004; // degrees of latitude, about 4 m

/** Douglas-Peucker line simplification. points: [[lon, lat]] */
function simplify(points) {
  if (points.length < 3) return points;
  const flat = ([x, y]) => [x * Math.cos((65 * Math.PI) / 180), y];
  const [ax, ay] = flat(points[0]);
  const [bx, by] = flat(points.at(-1));
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = flat(points[i]);
    const d = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
    if (d > far) [far, index] = [d, i];
  }
  return far <= TOLERANCE ? [points[0], points.at(-1)] : [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
}

async function ask(query) {
  const answer = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'area-research-map' }, body: JSON.stringify({ query }) });
  const { data, errors } = await answer.json();
  if (!data) throw new Error(errors?.[0]?.message || `status ${answer.status}`);
  return data;
}

const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{}'));
const { maintenanceVehicleRouteEvents: events } = await ask(`{maintenanceVehicleRouteEvents(routeType:NON_MOTORISED,begin:"${new Date(Date.now() - 6.9 * 86400000).toISOString()}",end:"${new Date().toISOString()}"){geometryId}}`);
const ids = [...new Set(events.map((event) => event.geometryId))].filter((id) => /^[0-9a-f]{32}$/.test(id));
console.log(`${ids.length} paths worked on in a week, ${Object.keys(saved).length} in the file`);
const missing = ids.filter((id) => !saved[id]);
for (let i = 0; i < missing.length; i += AT_ONCE) {
  const part = missing.slice(i, i + AT_ONCE);
  const data = await ask(`{${part.map((id, k) => `p${k}:maintenanceVehicleRouteEventByGeometryId(geometryId:"${id}"){geojson}`).join(' ')}}`);
  part.forEach((id, k) => {
    const line = data[`p${k}`]?.geojson?.geometry?.coordinates;
    if (line?.length > 1) saved[id] = simplify(line).flatMap(([lon, lat]) => [Number(lat.toFixed(5)), Number(lon.toFixed(5))]);
  });
}
await writeFile(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(saved).sort(([a], [b]) => a.localeCompare(b))))}\n`);
console.log(`${Object.keys(saved).length} saved`);
