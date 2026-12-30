// Where one can ski, skate, sledge and swim in Finland, from the national register of sports facilities (LIPAS, CC BY 4.0).
// It tells where they are and what they are like, but not whether they are in use now: js/sports.js knows that near Helsinki.
import { boxAround, distance, fetchJson, nearestOnSegment, safeUrl, validPoint } from './util.js';

const WFS = 'https://lipas.fi/geoserver/lipas/ows';
const LEAST = 15000, MOST = 30000; // metres looked at around the centre
const CAP = 4000;
const SHARED = 'the_geom,id,nimi_fi,lisatieto_fi,www,kunta_nimi_fi';
/** What is asked: [type name, its own fields, type codes or null for all]. The common table does not tell of lights. */
const TABLES = [
  ['lipas_4402_latu', 'reitin_pituus_km,valaistua_km_reitti,latu_perinteinen,latu_vapaa', null],
  ['lipas_1510_tekojaakentta', 'valaistus,pukukopit', null], ['lipas_1520_luistelukentta', 'valaistus,pukukopit', null], ['lipas_1530_kaukalo', 'valaistus,pukukopit', null],
  ['lipas_kaikki_pisteet', 'tyyppikoodi', [1190, 1540, 1550, 3220, 3230, 3240]],
];
const POINTS = {
  1510: ['ice', 'artificial ice'], 1520: ['ice', 'skating field'], 1530: ['ice', 'ice hockey rink'], 1540: ['ice', 'speed-skating track'], 1550: ['ice', 'long skating track'],
  1190: ['sled', 'sledding hill'], 3220: ['swim', 'public beach'], 3230: ['swim', 'swimming place'], 3240: ['swim', 'winter swimming'],
};
const yes = (value) => value === true || value === 'true';
const number = (value) => { const n = Number.parseFloat(String(value ?? '').replace(',', '.')); return n > 0 ? n : null; };
const words = (value, most = 300) => { const text = String(value ?? '').replace(/\s+/g, ' ').trim(); return text.length > most ? `${text.slice(0, most).replace(/\s\S*$/, '')}…` : text; };
const site = (value) => { const url = String(value ?? '').trim(); return safeUrl(url && !/^https?:/i.test(url) ? `https://${url}` : url); };

/** "8.8 km, lit, classic and free style" */
export function trackFacts({ reitin_pituus_km: length, valaistua_km_reitti: lit, latu_perinteinen: classic, latu_vapaa: free }) {
  const [km, light] = [length, lit].map((value) => { const n = number(value); return n && (Math.round(n * 10) / 10 || n); });
  return [km && `${km} km`, light && (km && light < km * 0.9 ? `${light} km of it lit` : 'lit'), yes(classic) && yes(free) ? 'classic and free style' : yes(classic) ? 'classic' : yes(free) && 'free style'].filter(Boolean).join(', ');
}

const item = (p, kind, more) => ({ id: `lipas/${p.id}`, listed: true, kind, name: words(p.nimi_fi, 120), about: words(p.lisatieto_fi), town: words(p.kunta_nimi_fi), url: site(p.www), lipasId: p.id, state: null, groomed: null, water: null, algae: '', notice: '', ...more });

/** The pieces of each track together. Its pin and its distance are those of the spot nearest to the centre. */
export function joinTracks(features, center) {
  return [...Map.groupBy(features.filter(({ properties, geometry }) => properties?.id && geometry?.coordinates), ({ properties }) => properties.id).values()].flatMap((parts) => {
    const lines = parts.flatMap(({ geometry: { type, coordinates } }) => (type === 'MultiLineString' ? coordinates : type === 'LineString' ? [coordinates] : []))
      .map((line) => line.filter(([lon, lat]) => validPoint(lat, lon)).map(([lon, lat]) => ({ lat, lon }))).filter((line) => line.length > 1);
    let best = null;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const spot = nearestOnSegment(center, a, b);
        if (!best || spot.distance < best.distance) best = { distance: spot.distance, lat: a.lat + (b.lat - a.lat) * spot.t, lon: a.lon + (b.lon - a.lon) * spot.t };
      }
    }
    return best ? [item(parts[0].properties, 'ski', { ...best, facts: trackFacts(parts[0].properties), shapes: lines.map((points) => ({ area: false, points })) })] : [];
  });
}

/** code: the type of a table that holds only one. */
export function readPoints(features, center, code) {
  return features.flatMap(({ properties: p, geometry }) => {
    const [lon, lat] = geometry?.coordinates || [];
    const [kind, what] = POINTS[code ?? p?.tyyppikoodi] || [];
    if (!kind || !validPoint(lat, lon)) return [];
    return [item(p, kind, { lat, lon, distance: distance(center, { lat, lon }), what, facts: [what, yes(p.valaistus) && 'lit', yes(p.pukukopit) && 'changing rooms'].filter(Boolean).join(', ') })];
  });
}

/** Skating places registered twice, as a field and as the rink on it, stay two: they are two things to skate on. */
export async function fetchFacilities(center, radius, signal) {
  const reach = Math.min(MOST, Math.max(LEAST, radius));
  const { west, south, east, north } = boxAround(center, reach);
  const ask = ([table, fields, codes]) => fetchJson(`${WFS}?${new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:4326', typeNames: `lipas:${table}`, count: CAP, propertyName: `${SHARED},${fields}`,
    cql_filter: `BBOX(the_geom,${[west, south, east, north].map((n) => n.toFixed(4)).join(',')},'EPSG:4326')${codes ? ` AND tyyppikoodi IN (${codes.join(',')})` : ''}`,
  })}`, { signal });
  const answers = await Promise.allSettled(TABLES.map(ask));
  if (answers.every(({ status }) => status === 'rejected')) throw answers[0].reason;
  const items = answers.flatMap(({ value }, i) => (value ? (i ? readPoints(value.features, center, TABLES[i][2] ? undefined : Number(TABLES[i][0].slice(6, 10))) : joinTracks(value.features, center)) : []))
    .filter((one) => one.name && one.distance <= reach).sort((a, b) => a.distance - b.distance);
  return Object.assign(items, { listed: true, reach, partly: answers.some(({ status }) => status === 'rejected') });
}

const isWinter = (now) => [9, 10, 11, 0, 1, 2, 3].includes(new Date(now).getMonth());
/** Those to swim at in this season first, then by distance. */
export const inSeason = (items, now = Date.now()) => [...items].sort((a, b) => (isWinter(now) ? (b.what === 'winter swimming') - (a.what === 'winter swimming') : (a.what === 'winter swimming') - (b.what === 'winter swimming')) || a.distance - b.distance);

/** "62 ski tracks, 97 rinks" */
export function facilitiesText(items) {
  const some = [['ski', 'ski track'], ['ice', 'rink'], ['swim', 'place to swim', 'places to swim']].map(([kind, one, many = `${one}s`]) => [items.filter((x) => x.kind === kind).length, one, many]).filter(([n]) => n);
  return some.length ? some.slice(0, 2).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(', ') : 'none registered here';
}
