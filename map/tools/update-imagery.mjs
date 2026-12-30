// Saves the OpenAerialMap catalogue for Finland to map/data/imagery.json.
// The map cannot ask OpenAerialMap directly: its API only allows browsers on its own site.
// Run with: node map/tools/update-imagery.mjs
import { writeFile } from 'node:fs/promises';

const FINLAND = '19,59.4,31.7,70.2';
const LIMIT = 1000;
const TOLERANCE = 0.0001; // degrees, about 10 m: plenty for an outline

/** Douglas-Peucker line simplification. */
function simplify(points) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points.at(-1);
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const d = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
    if (d > far) [far, index] = [d, i];
  }
  if (far <= TOLERANCE) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
}

/** Outer ring only, simplified; the original is kept when too little would be left of it. */
function outline([ring]) {
  const short = simplify(ring);
  return [(short.length >= 4 ? short : ring).map(([lon, lat]) => [Number(lon.toFixed(5)), Number(lat.toFixed(5))])];
}

const response = await fetch(`https://api.openaerialmap.org/meta?bbox=${FINLAND}&limit=${LIMIT}`);
if (!response.ok) throw new Error(`OpenAerialMap answered ${response.status}`);
const { meta, results } = await response.json();
if (!results.length || meta.found > results.length) throw new Error(`Got ${results.length} of ${meta.found} images, nothing saved`);

const catalogue = {
  source: 'OpenAerialMap contributors, CC BY 4.0, https://openaerialmap.org',
  updated: new Date().toISOString(),
  // Contact details in the source are left out on purpose.
  results: results.map((r) => ({
    _id: r._id, title: r.title, platform: r.platform, provider: r.provider, acquisition_end: r.acquisition_end, gsd: r.gsd,
    properties: { tms: r.properties?.tms },
    geojson: r.geojson.type === 'MultiPolygon'
      ? { type: 'MultiPolygon', coordinates: r.geojson.coordinates.map(outline) }
      : { type: 'Polygon', coordinates: outline(r.geojson.coordinates) },
  })),
};
const text = JSON.stringify(catalogue).replaceAll('{"_id"', '\n{"_id"');
await writeFile(new URL('../data/imagery.json', import.meta.url), `${text}\n`);
console.log(`Saved ${results.length} images, ${Math.round(text.length / 1024)} kB`);
