// What helps when something goes wrong, and what might: rescue and health points, lightning, radiation, earthquakes.
import { savedPlaces } from './packs.js';
import { FMI_WFS, PRIVATE_COFFEE, askMap, parseCoverage, readStations } from './sources.js';
import { isCovered } from './nordic.js';
import { boxAround, distance, fetchJson, fetchText, formatClock, formatDistance, inFinland, NEAR_FIRST, nearestFirst, safeUrl, store, validPoint } from './util.js';

const text = (value) => (value == null ? '' : String(value));

/** A place belongs to the first kind that matches its OpenStreetMap tags. */
/** A psychiatric clinic with its own emergency service is the wrong place for somebody who is hurt. */
const isMental = (t) => /psychiatr/.test(t['healthcare:speciality'] || '') && !/;/.test(t['healthcare:speciality']) || /ps[yi][ck]h?iat/i.test(t.name || '');
/** Offices of the police and a factory's own fire brigade, where nobody helps a passer-by. */
const NOT_FOR_HELP = /security intelligence|suojelupoliisi|skyddspolisen|keskusrikospoliisi|centralkriminalpolisen|bureau of investigation|asetarkastus|poliisiammattikorkeakoulu|tehdaspalokunta/i;
const helps = (t) => ![t.name, t['name:en'], t['name:fi']].some((name) => NOT_FOR_HELP.test(name || ''));
export const RESCUE_KINDS = {
  aed: { label: 'Defibrillators', one: 'Defibrillator', badge: 'AE', is: (t) => t.emergency === 'defibrillator' },
  urgent: { label: 'Emergency departments', one: 'Emergency department', badge: 'ED', is: (t) => t.emergency === 'emergency_ward_entrance' || (t.amenity === 'hospital' && t.emergency === 'yes' && !isMental(t)) },
  health: { label: 'Hospitals and health stations', one: 'Hospital or health station', badge: 'H', is: (t) => ['hospital', 'clinic'].includes(t.amenity) },
  pharmacy: { label: 'Pharmacies', one: 'Pharmacy', badge: 'Rx', is: (t) => t.amenity === 'pharmacy' },
  gear: { label: 'Life rings, ladders and first aid kits', one: 'Rescue equipment', badge: 'LR', is: (t) => ['life_ring', 'rescue_ladder', 'first_aid_kit'].includes(t.emergency) },
  station: { label: 'Police, fire and rescue stations', one: 'Station', badge: 'PF', is: (t) => (['police', 'fire_station'].includes(t.amenity) && helps(t)) || ['water_rescue', 'mountain_rescue', 'lifeguard'].includes(t.emergency) },
  point: { label: 'Emergency phones and meeting points', one: 'Emergency point', badge: 'EP', is: (t) => ['phone', 'assembly_point', 'access_point'].includes(t.emergency) || t.highway === 'emergency_access_point' },
};
const EMERGENCY = ['defibrillator', 'emergency_ward_entrance', 'life_ring', 'rescue_ladder', 'first_aid_kit', 'water_rescue', 'mountain_rescue', 'lifeguard', 'phone', 'assembly_point', 'access_point'];
const AMENITY = ['hospital', 'clinic', 'pharmacy', 'police', 'fire_station'];
const KEYS = ['emergency', 'amenity', 'highway', 'name', 'name:fi', 'name:en', 'ref', 'opening_hours', 'phone', 'contact:phone', 'website', 'description', 'access', 'indoor', 'defibrillator:location', 'operator'];
const CAP = 400; // of each kind, the nearest
const REUSE_MS = 12 * 3600000;
const TYPES = { N: 'node', W: 'way', R: 'relation' };

const quoted = (list) => list.map((word) => `'${word}'`).join(',');
export function rescueSql(center, radius) {
  const { west, south, east, north } = boxAround(center, radius);
  return `SELECT type, id, tags, lon, lat FROM (SELECT *, row_number() OVER (PARTITION BY kind ORDER BY away) AS place FROM (
    SELECT osm_type AS type, osm_id AS id, jsonb_strip_nulls(jsonb_build_object(${KEYS.map((key) => `'${key}', tags->>'${key}'`).join(', ')})) AS tags,
    round(ST_X(ST_PointOnSurface(geom))::numeric, 6) AS lon, round(ST_Y(ST_PointOnSurface(geom))::numeric, 6) AS lat,
    CASE WHEN tags->>'emergency' IN (${quoted(EMERGENCY)}) THEN tags->>'emergency' ELSE COALESCE(tags->>'amenity', 'point') END AS kind, ${nearestFirst(center)} AS away FROM postpass_pointpolygon
    WHERE (tags->>'emergency' IN (${quoted(EMERGENCY)}) OR tags->>'amenity' IN (${quoted(AMENITY)}) OR tags->>'highway' = 'emergency_access_point')
    AND geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)) AS found) AS ranked WHERE place <= ${CAP}`;
}
export function rescueQuery({ lat, lon }, radius) {
  const ask = (r) => {
    const around = `(around:${r},${lat.toFixed(5)},${lon.toFixed(5)})`;
    return `(nwr["emergency"~"^(${EMERGENCY.join('|')})$"]${around};nwr["amenity"~"^(${AMENITY.join('|')})$"]${around};nwr["highway"="emergency_access_point"]${around};);out center tags 3000;`;
  };
  return `[out:json][timeout:30];${radius > NEAR_FIRST ? ask(NEAR_FIRST) : ''}${ask(radius)}`;
}

const sentence = (word) => text(word).replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
/** Rows of either server -> [{id, lat, lon, kind, name, about, hours, phone, website, url}], nearest kind first. */
export function normalizeRescue(rows) {
  const seen = new Set();
  return rows.flatMap((row) => {
    const tags = row.tags || {};
    const lat = Number(row.lat ?? row.center?.lat);
    const lon = Number(row.lon ?? row.center?.lon);
    const id = `${TYPES[row.type] || row.type}/${row.id}`;
    const kind = Object.keys(RESCUE_KINDS).find((key) => RESCUE_KINDS[key].is(tags));
    if (!kind || !validPoint(lat, lon) || seen.has(id)) return [];
    seen.add(id);
    const what = kind === 'aed' ? 'Defibrillator' : sentence(tags.emergency === 'yes' || tags.emergency === 'no' || !tags.emergency ? tags.amenity || RESCUE_KINDS[kind].one : tags.emergency);
    const closed = ['private', 'no', 'customers'].includes(tags.access);
    const about = [
      tags['defibrillator:location'] || tags.description, tags.ref && kind === 'point' && `number ${tags.ref}`,
      tags.indoor === 'yes' && 'indoors', closed && 'not open to everybody',
    ].filter(Boolean).map(text).join(', ');
    return [{ id, lat, lon, kind, what, name: text(tags['name:en'] || tags['name:fi'] || tags.name), about, ...(closed && { closed }), hours: text(tags.opening_hours), phone: text(tags.phone || tags['contact:phone']), website: safeUrl(tags.website), url: `https://www.openstreetmap.org/${id}` }];
  });
}

/**
 * Points sorted by distance, with what to show first: the nearest, and when that is not open to everybody, also the
 * nearest one that is. Returns {list, first: how many}.
 */
export function nearestHelp(points) {
  const open = points.findIndex((point) => !point.closed);
  return open > 0 ? { list: [points[0], points[open], ...points.filter((_, i) => i > 0 && i !== open)], first: 2 } : { list: points, first: 1 };
}

/** {points, saved?: ms} From two servers in turn, then from what this browser has kept. */
export async function fetchRescue(center, radius, signal) {
  const kept = store.get('rescue', []);
  const earlier = kept.find((one) => one.radius === radius && distance(one.center, center) < 1);
  if (Date.now() - earlier?.time < REUSE_MS) return { points: earlier.points };
  let problem;
  for (const ask of [
    () => askMap(rescueSql(center, radius), signal),
    async () => (await fetchJson(PRIVATE_COFFEE, { method: 'POST', body: new URLSearchParams({ data: rescueQuery(center, radius) }), signal, timeout: 40000 })).elements,
  ]) {
    try {
      const points = normalizeRescue(await ask()).filter((point) => distance(point, center) <= radius);
      store.set('rescue', [{ center, radius, points, time: Date.now() }, ...kept.filter((one) => one !== earlier)].slice(0, 3));
      return { points };
    } catch (error) {
      if (signal?.aborted) throw error;
      problem = error;
    }
  }
  if (earlier) return { points: earlier.points, saved: earlier.time };
  const pack = await savedPlaces(center, radius);
  if (pack?.rescue) return { points: pack.rescue.points, saved: pack.time };
  throw problem;
}

// --- Lightning, from the Finnish Meteorological Institute --------------------------------------------

export const LIGHTNING = { reach: 100000, hours: 6 };
/** The detectors cover northern Europe. */
export const seesLightning = ({ lat, lon }) => lat > 54 && lat < 72 && lon > 3 && lon < 36;
/** [{lat, lon, time, cloud}], newest first. `cloud`: it did not reach the ground. */
export const normalizeLightning = (xml) => parseCoverage(xml, { cloud_indicator: 'cloud' })
  .filter((stroke) => validPoint(stroke.lat, stroke.lon) && stroke.time)
  .map(({ lat, lon, time, cloud }) => ({ lat, lon, time, cloud: cloud === 1 })).sort((a, b) => b.time - a.time);

export async function fetchLightning(center, signal) {
  if (!seesLightning(center)) return [];
  const { west, south, east, north } = boxAround(center, LIGHTNING.reach);
  const start = `${new Date(Date.now() - LIGHTNING.hours * 3600000).toISOString().slice(0, 19)}Z`;
  return normalizeLightning(await fetchText(`${FMI_WFS}fmi::observations::lightning::multipointcoverage&starttime=${start}&bbox=${[west, south, east, north].map((v) => v.toFixed(3))}`, { signal }));
}

// --- Radiation, from the Radiation and Nuclear Safety Authority (STUK) --------------------------------

/** Microsieverts an hour: what is usual in Finland, and when STUK's network raises an alarm by itself. */
/** µSv/h. At `alarm` a station of STUK reports, which is far from dangerous; `avoid` and `shelter` are where people should stay in. */
/** Metres to the farthest radiation station that still says something about a place. */
export const NEAR_RADIATION = 100000;
export const DOSE = { usual: [0.05, 0.3], alarm: 0.4, avoid: 10, shelter: 100 };
export const normalizeRadiation = (xml) => readStations(xml, { DR_PT10M_avg: 'dose' }, 'Radiation station').filter((s) => Number.isFinite(s.dose));
export const fetchRadiation = async (signal) => normalizeRadiation(await fetchText(`${FMI_WFS}stuk::observations::external-radiation::latest::multipointcoverage`, { signal }));

// --- Earthquakes, from the U.S. Geological Survey, which covers the world ------------------------------

export const QUAKES = { km: 500, days: 365, most: 200 };
export const normalizeQuakes = (data, center) => data.features.flatMap(({ id, geometry, properties: p }) => {
  const [lon, lat, depth] = geometry?.coordinates || [];
  if (!validPoint(lat, lon) || !Number.isFinite(p.mag)) return [];
  return [{ id: text(id), lat, lon, depth, magnitude: p.mag, place: text(p.place), time: p.time, url: safeUrl(p.url), distance: distance(center, { lat, lon }) }];
}).sort((a, b) => b.time - a.time);
export async function fetchQuakes(center, signal) {
  const query = new URLSearchParams({ format: 'geojson', latitude: center.lat.toFixed(2), longitude: center.lon.toFixed(2), maxradiuskm: QUAKES.km, starttime: new Date(Date.now() - QUAKES.days * 86400000).toISOString().slice(0, 10), orderby: 'time', limit: QUAKES.most });
  return normalizeQuakes(await fetchJson(`https://earthquake.usgs.gov/fdsnws/event/1/query?${query}`, { signal }), center);
}

// --- What stands out right now ------------------------------------------------------------------------

/** Rules of thumb, for the next 24 hours. Edit freely. */
const LIMITS = { gust: 20, cold: -20, hot: 27, rain: 7, visibility: 500 };
const NEAR_STROKES = 50000;
const OVERHEAD = 10000; // close enough for the next stroke to be here
/** A dose rate measured longer ago than this says nothing about now. */
const OLD_DOSE_MS = 3 * 3600000;
/** Whether every station has been silent for so long that the readings cannot be trusted. */
export const doseIsOld = (radiation, now = Date.now()) => radiation.length > 0 && radiation.every((s) => now - s.time >= OLD_DOSE_MS);
/**
 * [{id, kind, level, title, text, from?, until?, past?}] from whatever has loaded. The levels are those of alerts.js.
 * `past`: it happened at one moment, and is not going on.
 */
export function findHazards({ hours = [], strokes = [], radiation = [], quakes = [], center }, now = Date.now()) {
  const found = [];
  const coming = hours.filter((h) => h.t >= now - 3600000 && h.t < now + 86400000);
  /** From the first to the last hour that is over the limit, with the worst value in the title. */
  const forecast = (id, kind, level, key, over, worst, title) => {
    const hit = coming.filter((h) => Number.isFinite(h[key]) && over(h[key]));
    if (hit.length) found.push({ id, kind, level, title: title(worst(...hit.map((h) => h[key]))), text: 'From the forecast for the centre of the area, for the next 24 hours.', from: hit[0].t, until: hit.at(-1).t + 3600000 });
  };
  // Where an institute warns of wind and rain, its warning is the one that counts.
  const own = isCovered(center) ? 0 : 1;
  forecast('gust', 'wind', own, 'gust', (v) => v >= LIMITS.gust, Math.max, (v) => `Gusts up to ${Math.round(v)} m/s`);
  forecast('cold', 'cold', 0, 'temp', (v) => v <= LIMITS.cold, Math.min, (v) => `Cold, down to ${Math.round(v)} °C`);
  forecast('hot', 'heat', 0, 'temp', (v) => v >= LIMITS.hot, Math.max, (v) => `Hot, up to ${Math.round(v)} °C`);
  forecast('rain', 'rain', own, 'rain', (v) => v >= LIMITS.rain, Math.max, (v) => `Heavy rain, up to ${Math.round(v)} mm in an hour`);
  forecast('fog', 'weather', 0, 'visibility', (v) => v <= LIMITS.visibility, Math.min, (v) => `Fog, visibility down to ${Math.round(v / 50) * 50} m`);
  const close = strokes.map((s) => ({ ...s, distance: distance(center, s) })).filter((s) => s.distance <= NEAR_STROKES);
  if (close.length) {
    const last = Math.max(...close.map((s) => s.time));
    const nearest = close.reduce((a, b) => (b.distance < a.distance ? b : a));
    const fresh = now - last < 3600000;
    const over = close.some((s) => s.distance <= OVERHEAD && now - s.time < 1800000);
    found.push({
      id: 'lightning', kind: 'lightning', level: over ? 2 : fresh ? 1 : 0, title: `Lightning ${fresh ? '' : 'earlier '}within ${(over ? OVERHEAD : NEAR_STROKES) / 1000} km`,
      text: `${close.length} ${close.length === 1 ? 'stroke' : 'strokes'} in the last ${LIGHTNING.hours} hours. The last one was at ${formatClock(last)}, the closest one ${formatDistance(nearest.distance)} away.`, ...(!fresh && { from: last, past: true }),
    });
  }
  const high = radiation.filter((s) => s.dose >= DOSE.alarm && now - s.time < OLD_DOSE_MS && distance(center, s) <= 100000).sort((a, b) => b.dose - a.dose);
  if (high.length) {
    // One station alone is more often a fault or a source nearby than a cloud over the country.
    const at = (dose) => high.filter((s) => s.dose >= dose).length;
    const level = at(DOSE.shelter) > 1 ? 4 : at(DOSE.avoid) ? 3 : high.length > 1 ? 1 : 0;
    found.push({
      id: 'radiation', kind: 'radiation', level, title: ['Radiation reading above usual', 'Radiation above usual', '', 'High radiation', 'Dangerous radiation'][level],
      text: `${high.slice(0, 3).map((s) => `${s.name} ${s.dose.toFixed(2)} µSv/h`).join(', ')}${high.length > 3 ? ` and ${high.length - 3} more` : ''}. ${level < 3 ? `Usual is up to ${DOSE.usual[1]}. This is far below what is dangerous.` : high.length === 1 ? 'Only one station reports this, so it can be a fault.' : ''}`,
      advice: level === 4 ? 'Go indoors. Close the windows and doors and turn off the ventilation. Listen to the radio, and take iodine tablets only when the authorities say so.' : level === 3 ? 'Stay indoors if you can, and check stuk.fi for what the authorities say.' : undefined,
    });
  }
  // Under 4 is felt at most, from 5 on things break, and from 6 on buildings.
  const shaken = quakes.find((q) => now - q.time < 7 * 86400000 && (q.distance < 100000 || q.magnitude >= 5.5));
  if (shaken) {
    const [near, day] = [shaken.distance < 100000, now - shaken.time < 86400000];
    const level = !day ? 0 : !near ? (shaken.magnitude >= 6.5 ? 1 : 0) : shaken.magnitude >= 6 ? 4 : shaken.magnitude >= 5 ? 3 : shaken.magnitude >= 4 ? 1 : 0;
    found.push({ id: `quake-${shaken.id}`, kind: 'quake', level, title: `Earthquake, magnitude ${shaken.magnitude.toFixed(1)}`, text: `${shaken.place}, ${formatDistance(shaken.distance)} away.`, from: shaken.time, past: true });
  }
  return found;
}

// --- Saying where you are -------------------------------------------------------------------------------

/** Degrees and minutes, the way the 112 Suomi app shows them: N 60° 17.65′, E 24° 33.40′ */
export function degreesMinutes({ lat, lon }) {
  const part = (value, letters) => {
    const hundredths = Math.round(Math.abs(value) * 6000);
    return `${letters[value < 0 ? 1 : 0]} ${Math.floor(hundredths / 6000)}° ${((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')}′`;
  };
  return `${part(lat, 'NS')}, ${part(lon, 'EW')}`;
}
export function helpMessage({ lat, lon, accuracy, time }, clock, address = '') {
  const at = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  return `I need help. I am at ${at.replace(',', ', ')}${accuracy ? ` (within ${accuracy} m)` : ''}, ${clock(time)}.${address ? ` Address: ${address}.` : ''} Map: https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=16/${at.replace(',', '/')}`;
}
/** The nearest street address or name, or an empty text. */
export async function addressAt({ lat, lon }, signal) {
  const { address: a = {} } = await fetchJson(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ format: 'jsonv2', zoom: 18, lat: lat.toFixed(5), lon: lon.toFixed(5) })}`, { signal, timeout: 12000 });
  return [[a.road, a.house_number].filter(Boolean).join(' '), a.city || a.town || a.municipality || a.village].filter(Boolean).map(text).join(', ');
}

/** Where people can look for themselves when this page cannot read a source. */
const OFFICIAL = {
  warnings: ['the official warnings', 'https://en.ilmatieteenlaitos.fi/warnings'],
  lightning: ['lightning on the rain map', 'https://en.ilmatieteenlaitos.fi/rainmap'],
  radiation: ['radiation today', 'https://stuk.fi/en/radiation-today'],
  europe: ['warnings in Europe', 'https://meteoalarm.org/'],
};
/** keys: the sources that could not be read -> [[what, url]], without doubles. In Finland the warnings are the institute's, elsewhere those of the whole of Europe. */
export function officialPages(keys, center) {
  const finland = inFinland(center);
  const names = keys.map((key) => (['warnings', 'spot', 'away'].includes(key) ? (finland && key !== 'away' ? 'warnings' : 'europe') : key));
  return [...new Set(names)].filter((name) => Object.hasOwn(OFFICIAL, name) && (name !== 'radiation' || finland)).map((name) => OFFICIAL[name]);
}
