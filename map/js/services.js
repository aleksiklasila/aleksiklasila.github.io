// Everyday services from OpenStreetMap: food, fuel, charging, beds, cash. A town has thousands, so they are only
// asked for once somebody wants a kind of them, and only the nearest of each kind.
import { PLACE_CATEGORIES } from './config.js';
import { readFacts } from './facts.js';
import { savedPlaces } from './packs.js';
import { PRIVATE_COFFEE, askMap } from './sources.js';
import { boxAround, distance, fetchJson, inTurn, NEAR_FIRST, safeUrl, store, validPoint, within } from './util.js';

export const SERVICES = Object.keys(PLACE_CATEGORIES).filter((key) => PLACE_CATEGORIES[key].service);
export const isService = (key) => Boolean(PLACE_CATEGORIES[key]?.service);
/** The most of each kind. */
export const SERVICE_CAP = 400;
/** How far to look for the nearest of a kind that the area has none of, in metres. */
export const FAR = 30000;
/** So many of each kind are read from further away, because the nearest may have closed for good. */
const SPARE = 5;
const REUSE_MS = 12 * 3600000;
const KEPT_LENGTH = 450000; // characters: the browser keeps about 5 million for the whole page
/** What a kept answer can hold. An older one knows nothing of kinds that came later. */
const KINDS = SERVICES.join();
const TYPES = { N: 'node', W: 'way', R: 'relation' };
const KEYS = ['shop', 'amenity', 'tourism', 'leisure', 'sport', 'indoor', 'name', 'name:fi', 'name:en', 'brand', 'operator', 'opening_hours', 'phone', 'contact:phone', 'website', 'contact:website', 'building', 'access', 'wheelchair', 'fee', 'seasonal', 'description:en', 'cuisine', 'internet_access', 'capacity', 'check_date', 'automated', 'toilets', 'stars', 'motorcar', 'operational_status', 'description', 'takeaway', 'delivery', 'drive_through', 'lunch', 'outdoor_seating', 'reservation', 'diet:vegetarian', 'diet:vegan', 'diet:gluten_free', 'diet:halal', 'microbrewery',
  'payment:cash', 'payment:credit_cards', 'payment:debit_cards', 'cash_in', 'toilets:wheelchair', 'compressed_air', 'fuel:e10', 'fuel:octane_95', 'fuel:octane_98', 'fuel:diesel', 'fuel:e85', 'fuel:cng', 'fuel:biogas', 'fuel:lpg',
  'socket:type2', 'socket:type2_cable', 'socket:type2_combo', 'socket:chademo', 'socket:type2:output', 'socket:type2_cable:output', 'socket:type2_combo:output', 'socket:chademo:output', 'charging_station:output',
  'recycling_type', 'recycling:glass_bottles', 'recycling:glass', 'recycling:paper', 'recycling:cardboard', 'recycling:plastic', 'recycling:plastic_packaging', 'recycling:cans', 'recycling:scrap_metal', 'recycling:clothes', 'recycling:batteries', 'recycling:electrical_appliances', 'recycling:waste'];

/** The database takes at most 100 arguments in a call, so 50 tags. */
const TAGS = Array.from({ length: Math.ceil(KEYS.length / 45) }, (_, i) => `jsonb_build_object(${KEYS.slice(i * 45, (i + 1) * 45).map((key) => `'${key}', tags->>'${key}'`).join(', ')})`).join(' || ');
const quoted = (words) => words.map((word) => `'${word}'`).join(',');
/** named: these values count only with a name. */
const each = (then, kinds = SERVICES) => kinds.flatMap((kind) => {
  const { service, named = [] } = PLACE_CATEGORIES[kind];
  return Object.entries(service).flatMap(([key, values]) => [Object.keys(values).filter((value) => !named.includes(value)), named.filter((value) => values[value])].map((some, i) => some.length && then(kind, key, some, i === 1)).filter(Boolean));
});
const isOne = (key, values, named) => `(tags->>'${key}' IN (${quoted(values)})${named ? " AND tags->>'name' IS NOT NULL" : ''})`;
const SPORTS = [[/swimming/, 'Swimming hall'], [/ice_|hockey|skating/, 'Ice hall'], [/climbing|bouldering/, 'Climbing hall'], [/bowling|10pin/, 'Bowling alley'], [/fitness/, 'Gym']];
/** What it is, closer than its tag tells. own: its name. */
function closer(kind, category, tags, own) {
  if (kind === 'Market place' && (tags.building || /halli\b|\bhall\b/i.test(own))) return 'Market hall';
  if (tags.recycling_type === 'centre') return 'Recycling centre';
  if (category !== 'indoor') return kind;
  if (/uimahalli\b|uimastadion\b|swimming (hall|stadium)/i.test(own)) return 'Swimming hall';
  if (kind === 'Ice rink') return tags.building || tags.indoor === 'yes' || /halli\b|\bhall\b|aree?na\b/i.test(own) ? 'Ice hall' : kind;
  if (/kylpylä|\bspa\b/i.test(own)) return 'Spa';
  return (/^Sports /.test(kind) && SPORTS.find(([sport]) => sport.test(tags.sport || ''))?.[1]) || kind;
}

/** The nearest of each kind within the radius. area: only those within it, and of the rest the few nearest of a kind. */
export function servicesSql(center, radius, kinds = SERVICES, cap = SERVICE_CAP, area = radius) {
  const { west, south, east, north } = boxAround(center, radius);
  return `SELECT type, id, jsonb_strip_nulls(${TAGS}) AS tags, lon, lat FROM (SELECT *, row_number() OVER (PARTITION BY kind ORDER BY away) AS place FROM (
    SELECT osm_type AS type, osm_id AS id, CASE ${each((kind, key, values, named) => `WHEN ${isOne(key, values, named)} THEN '${kind}'`, kinds).join(' ')} END AS kind,
      tags,
      round(ST_X(ST_PointOnSurface(geom))::numeric, 6) AS lon, round(ST_Y(ST_PointOnSurface(geom))::numeric, 6) AS lat,
      ST_Distance(ST_PointOnSurface(geom)::geography, ST_SetSRID(ST_MakePoint(${center.lon},${center.lat}),4326)::geography) AS away
    FROM postpass_pointpolygon WHERE geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)
      AND (${each((kind, key, values, named) => isOne(key, values, named), kinds).join(' OR ')})) AS found) AS ranked WHERE place <= ${cap}${area < radius ? ` AND (away <= ${Math.ceil(area * 1.01)} OR place <= ${SPARE})` : ''}`;
}
export function servicesQuery({ lat, lon }, radius, kinds = SERVICES, cap = SERVICE_CAP) {
  const ask = (r) => {
    const around = `(around:${r},${lat.toFixed(5)},${lon.toFixed(5)})`;
    return each((kind, key, values, named) => `nwr["${key}"~"^(${values.join('|')})$"]${named ? '["name"]' : ''}${around};out center tags ${cap};`, kinds).join('');
  };
  return `[out:json][timeout:30];${radius > NEAR_FIRST ? ask(NEAR_FIRST) : ''}${ask(radius)}`;
}

const text = (value) => String(value ?? '').trim().slice(0, 120);
/** Rows of either server -> places like those of sources.js, with `service: true`. */
export function normalizeServices(rows) {
  const seen = new Set();
  return rows.flatMap((row) => {
    const tags = { ...row.tags };
    const lat = Number(row.lat ?? row.center?.lat);
    const lon = Number(row.lon ?? row.center?.lon);
    // A square is always open, but that says nothing about the stalls on it.
    if (tags.amenity === 'marketplace' && tags.opening_hours === '24/7') delete tags.opening_hours;
    const osm = `${TYPES[row.type] || row.type}/${row.id}`;
    const [category, , kind] = SERVICES.flatMap((name) => Object.entries(PLACE_CATEGORIES[name].service).map(([key, values]) => [name, key, values[tags[key]]])).find(([, , word]) => word) || [];
    if (!category || !validPoint(lat, lon) || seen.has(osm) || (!tags.name && Object.values(tags).some((value) => PLACE_CATEGORIES[category].named?.includes(value)))) return [];
    seen.add(osm);
    const own = text(tags['name:en'] || tags['name:fi'] || tags.name);
    const name = own || text(tags.brand || tags.operator);
    // The same thing can also be one of the outdoor places, so the id is not the same.
    return [{
      id: `service/${osm}`, lat, lon, category, service: true, kind: closer(kind, category, tags, own), name, hours: text(tags.opening_hours), website: safeUrl(tags.website || tags['contact:website']), url: `https://www.openstreetmap.org/${osm}`,
      ...readFacts({ ...tags, operator: tags.operator === name ? undefined : tags.operator }, category),
    }];
  });
}

/** How far the list reaches for each kind that had more than fits: {food: metres}. */
export function reachOf(places, center) {
  const kinds = Object.groupBy(places, (place) => place.category);
  return Object.fromEntries(Object.entries(kinds).filter(([, list]) => list.length >= SERVICE_CAP).map(([kind, list]) => [kind, Math.max(...list.map((place) => distance(center, place)))]));
}

/** Those in the area, and for the kinds it has none of, the nearest one further away. */
export function splitByArea(all, center, radius) {
  const near = within(all, center, Infinity);
  const places = near.filter((place) => place.distance <= radius);
  const beyond = SERVICES.filter((kind) => !places.some((place) => place.category === kind)).flatMap((kind) => near.find((place) => place.category === kind && !place.shut) || []);
  return { places: places.map(({ distance: _, ...place }) => place), beyond };
}

/** For keeping: without what is empty or can be made again from the rest. */
export const slim = ({ url, service, ...place }) => Object.fromEntries(Object.entries(place).filter(([, value]) => value !== '' && value !== null));
export const whole = (place) => ({ name: '', hours: '', website: null, ...place, service: true, url: `https://www.openstreetmap.org/${place.id.slice('service/'.length)}` });

/** From one server or else from the other. far: how far the first one, which is quicker, looks. */
const askBoth = (center, radius, far, kinds, cap, signal) => inTurn([
  (stop) => askMap(servicesSql(center, far, kinds, cap, radius), stop),
  async (stop) => (await fetchJson(PRIVATE_COFFEE, { method: 'POST', body: new URLSearchParams({ data: servicesQuery(center, radius, kinds, cap) }), signal: stop, timeout: 40000 })).elements,
], signal);
/** How far from the middle of a town its places are looked for, in metres. */
export const TOWN_REACH = 10000;
/** The nearest of one kind around the middle of another town, the nearest first. */
export async function fetchKindIn(kind, town) {
  const rows = await askBoth(town, TOWN_REACH, TOWN_REACH, [kind], 200);
  return within(normalizeServices(rows).filter((place) => place.category === kind), town, TOWN_REACH);
}

/** Only one kind in the area, which comes sooner than all of them: for a question that waits for it. */
export async function fetchKindHere(kind, center, radius) {
  const rows = await askMap(servicesSql(center, radius, [kind]), AbortSignal.timeout(15000));
  return within(normalizeServices(rows).filter((place) => place.category === kind), center, radius);
}

/** {places, beyond, saved?: ms} From two servers in turn, then from what this browser has kept. */
export async function fetchServices(center, radius, signal) {
  const kept = store.get('services', []);
  const same = kept.find((one) => one.radius === radius && distance(one.center, center) < 1);
  const earlier = same && { ...same, places: same.places.map(whole), beyond: same.beyond.map(whole) };
  if (earlier?.kinds === KINDS && Date.now() - earlier.time < REUSE_MS) return { places: earlier.places, beyond: earlier.beyond };
  let problem;
  try {
    const { places, beyond } = splitByArea(normalizeServices(await askBoth(center, radius, Math.max(radius, FAR), SERVICES, SERVICE_CAP, signal)), center, radius);
    const next = { kinds: KINDS, center, radius, places: places.map(slim), beyond: beyond.map(slim), time: Date.now() };
    if (JSON.stringify(next).length < KEPT_LENGTH) store.set('services', [next, ...kept.filter((one) => one !== same)].slice(0, 2));
    return { places, beyond };
  } catch (error) {
    if (signal?.aborted) throw error;
    problem = error;
  }
  if (earlier) return { places: earlier.places, beyond: earlier.beyond, saved: earlier.time };
  const pack = await savedPlaces(center, radius);
  if (pack?.services) return { places: pack.services.places, beyond: pack.services.beyond, saved: pack.time };
  throw problem;
}
