// Writes data/towns.json: the names that the search box knows by itself, from OpenStreetMap (ODbL) by way of Postpass.
// node map/tools/update-towns.mjs [folder]   With a folder, answers saved there earlier (fi.json, near.json, world.json) are used again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readRegions } from '../js/alerts.js';
import { distanceToOutline, insideZone } from '../js/zones.js';

const COLUMNS = "tags->>'place' AS p, tags->>'name' AS n, tags->>'name:en' AS en, tags->>'name:fi' AS fi, tags->>'name:sv' AS sv, tags->>'population' AS pop, (tags?'wikidata' OR tags?'wikipedia') AS w, round(ST_X(geom)::numeric,3) AS x, round(ST_Y(geom)::numeric,3) AS y FROM postpass_point";
const QUERIES = {
  fi: `SELECT ${COLUMNS} WHERE tags?'place' AND tags->>'place' IN ('city','town','village','suburb') AND geom && ST_MakeEnvelope(19,59.4,31.7,70.2,4326)`,
  near: `SELECT ${COLUMNS} WHERE tags?'place' AND tags->>'place' IN ('city','town') AND geom && ST_MakeEnvelope(4,54.5,28.3,71.3,4326)`,
  world: `SELECT ${COLUMNS} WHERE tags->>'place'='city' AND tags->>'population' ~ '^[0-9]{6,}$'`,
};
const BIG = 300000; // people: smaller cities far away are left to the search on the web
const NEAR = 5000; // and in the Nordic and Baltic countries, unless they are in the north

async function read(key) {
  const saved = process.argv[2] && `${process.argv[2]}/${key}.json`;
  if (saved && existsSync(saved)) return JSON.parse(readFileSync(saved, 'utf8')).result;
  const response = await fetch('https://postpass.geofabrik.de/api/interpreter', { method: 'POST', headers: { 'user-agent': 'area-research-map' }, body: new URLSearchParams({ 'options[geojson]': 'false', data: QUERIES[key] }) });
  if (!response.ok) throw new Error(`Postpass answered ${response.status} for ${key}`);
  return (await response.json()).result;
}
const readable = (name) => name && /^[\p{Script=Latin}\p{M}\d\s.,'’ʻ()/–-]+$/u.test(name);
const others = (row, name) => [...new Set([row.fi, row.en, row.sv, row.n].filter((other) => readable(other) && other !== name))].join('|');

const [fi, near, world] = [await read('fi'), await read('near'), await read('world')];
const towns = [...readRegions(JSON.parse(readFileSync(new URL('../data/regions.json', import.meta.url), 'utf8')))].filter(([id]) => id.startsWith('municipality.')).map(([, { name, geometry }]) => ({ name, geometry }));
const municipalityOf = ({ x, y }) => towns.find(({ geometry }) => insideZone({ lat: Number(y), lon: Number(x) }, geometry))?.name;
/** The outlines are rough, so a harbour town can lie outside its own. Not along the rivers in the north, where the other side is Sweden or Norway. */
function onCoast({ x, y }) {
  const point = { lat: Number(y), lon: Number(x) };
  if (point.lat > 65.7 || point.lon > 28 || (point.lat < 60.2 && point.lon < 19.3)) return undefined;
  const [nearest] = towns.map(({ name, geometry }) => ({ name, away: distanceToOutline(point, geometry) })).sort((a, b) => a.away - b.away);
  return nearest.away < 4000 ? nearest.name : undefined;
}
/** "Jakobstad" -> "Pietarsaari": the official list has only one of the two names. */
const finnish = (name) => (name === 'Raseborg' ? 'Raasepori' : fi.find((row) => row.fi && row.fi !== name && (row.sv === name || row.n === name) && row.p !== 'suburb')?.fi) || name;

const finland = {};
const KINDS = { city: 'c', town: 't', village: 'v', suburb: 's' };
for (const row of fi) {
  if (!row.n || (['village', 'suburb'].includes(row.p) && !row.w)) continue;
  const where = municipalityOf(row) || onCoast(row);
  if (!where) continue;
  const name = row.fi || row.n;
  (finland[finnish(where)] ??= []).push([name, others(row, name), Number(row.y), Number(row.x), KINDS[row.p], Number(row.pop) || 0]);
}
for (const [where, places] of Object.entries(finland)) {
  places.sort((a, b) => 'ctvs'.indexOf(a[4]) - 'ctvs'.indexOf(b[4]) || b[5] - a[5]);
  // A municipality that no town is named after: its largest one stands for it.
  if (!places.some(([name, more, , , kind]) => kind !== 's' && [name, ...more.split('|')].includes(where))) places.unshift([where, towns.find(({ name }) => name !== where && finnish(name) === where)?.name || '', places[0][2], places[0][3], 'm', 0]);
  finland[where] = places.map((place) => place.slice(0, 5));
}
const abroad = new Map();
for (const row of [...world.filter((one) => Number(one.pop) >= BIG), ...near.filter((one) => Number(one.pop) >= NEAR || Number(one.y) > 63)]) {
  if (municipalityOf(row) || onCoast(row)) continue;
  const name = [row.en, row.n].find(readable);
  if (name) abroad.set(`${row.x},${row.y}`, [name, others(row, name), Number(row.y), Number(row.x), Math.round((Number(row.pop) || 0) / 1000)]);
}
const all = { updated: new Date().toISOString(), finland, abroad: [...abroad.values()].sort((a, b) => b[4] - a[4]) };
writeFileSync(new URL('../data/towns.json', import.meta.url), JSON.stringify(all));
console.log(`${Object.keys(finland).length} municipalities, ${Object.values(finland).flat().length} places in Finland, ${all.abroad.length} elsewhere`);
