// Saves the outlines of Traficom's chart sheets in data/charts.json. Outside them the chart server sends white squares,
// which would hide the map. Run it about once a year: node map/tools/update-charts.mjs
import { writeFile } from 'node:fs/promises';

const URL_ = 'https://julkinen.traficom.fi/inspirepalvelu/avoin/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeNames=avoin:tuotejako_merikarttasarjat';
const response = await fetch(URL_, { headers: { 'User-Agent': 'area-research-map' } });
if (!response.ok) throw new Error(`The server answered ${response.status}`);
const { features } = await response.json();
const rings = (g) => ({ GeometryCollection: () => g.geometries.flatMap(rings), Polygon: () => [g.coordinates[0]], MultiPolygon: () => g.coordinates.map(([outer]) => outer) })[g?.type]?.() || [];
const round = (n) => Math.round(n * 1e4) / 1e4;
/** Points on a straight line between their neighbours say nothing. */
const thin = (ring) => ring.filter(([x, y], i) => {
  if (!i || i === ring.length - 1) return true;
  const [[a, b], [c, d]] = [ring[i - 1], ring[i + 1]];
  return Math.abs((c - a) * (y - b) - (d - b) * (x - a)) > 1e-9;
});
const sheets = features.flatMap(({ geometry }) => rings(geometry)).map((ring) => thin(ring.map(([lon, lat]) => [round(lon), round(lat)]))).filter((ring) => ring.length > 3);
await writeFile(new URL('../data/charts.json', import.meta.url), `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), sheets })}\n`);
console.log(`${sheets.length} sheets, ${sheets.reduce((sum, ring) => sum + ring.length, 0)} points`);
