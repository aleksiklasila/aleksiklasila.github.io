// What somebody calls by its name: "Yliopiston apteekki", "Prisma Linnanmaa", "Raatin stadion". Everything with a name in
// OpenStreetMap counts, not only the kinds this page knows. One small question once the typing stops.
import { readFacts } from './facts.js';
import { findThings } from './find.js';
import { normalizeServices } from './services.js';
import { askMap, kindOf } from './sources.js';
import { boxAround, direction, distance, formatDistance, inTurn, safeUrl, validPoint } from './util.js';

/** How far around the centre, in metres. */
export const NAMED_WITHIN = 30000;
const MOST = 5;
const ROWS = 40;
const SHORTEST = 4; // letters: fewer fit half the town
const NAMES = ['name', 'name:en', 'name:fi', 'alt_name', 'brand'];
const WHERE = ['addr:street', 'addr:city']; // "Hesburger Kirkkokatu": more words, but no name on their own
const TYPES = { N: 'node', W: 'way', R: 'relation' };
/** The tags that tell what something is, the telling ones first. */
const SORTS = ['shop', 'amenity', 'tourism', 'leisure', 'office', 'craft', 'historic', 'healthcare', 'railway', 'aeroway', 'highway', 'public_transport', 'place', 'natural', 'man_made', 'landuse', 'building'];

/** The words to look for, or null when it is too short or no name. */
export function nameWords(query) {
  const words = String(query).replace(/[^\p{L}\p{N}\s'’&.-]/gu, ' ').split(/\s+/).filter(Boolean);
  return words.length <= 6 && words.join('').length >= SHORTEST && /\p{L}{3}/u.test(query) ? words : null;
}

export function namesSql(center, words, radius = NAMED_WITHIN) {
  const { west, south, east, north } = boxAround(center, radius);
  const all = (keys) => `concat_ws(' ', ${keys.map((key) => `tags->>'${key}'`).join(', ')})`;
  const like = (keys, some = words) => some.map((word) => `${all(keys)} ILIKE '%${word.replaceAll("'", "''")}%'`);
  return `SELECT type, id, tags, round(ST_X(spot)::numeric, 6) AS lon, round(ST_Y(spot)::numeric, 6) AS lat FROM (
    SELECT osm_type AS type, osm_id AS id, tags, ST_PointOnSurface(geom) AS spot FROM postpass_pointpolygon
    WHERE geom && ST_MakeEnvelope(${west},${south},${east},${north},4326) AND tags->>'name' IS NOT NULL
      AND ${like([...NAMES, ...WHERE]).join(' AND ')} AND (${like(NAMES, words.filter((word) => /\p{L}{2}/u.test(word))).join(' OR ')}) LIMIT 2000) AS found
    ORDER BY spot <-> ST_SetSRID(ST_MakePoint(${center.lon},${center.lat}),4326) LIMIT ${ROWS}`;
}

/** Rows -> places like those of services.js, also of kinds that have no list of their own. */
export function normalizeNamed(rows, query, center) {
  const known = new Map(normalizeServices(rows).map((place) => [place.id, place]));
  const wanted = (nameWords(query) || []).map((word) => word.toLowerCase());
  const places = rows.flatMap((row) => {
    const { tags = {} } = row;
    const [lat, lon] = [Number(row.lat), Number(row.lon)];
    const osm = `${TYPES[row.type] || row.type}/${row.id}`;
    if (!validPoint(lat, lon) || !tags.name) return [];
    const sort = SORTS.find((key) => tags[key] && tags[key] !== 'no');
    const kind = tags.public_transport === 'platform' && tags.bus === 'yes' ? 'bus stop' : sort ? kindOf(sort, tags[sort], tags[sort]) : 'place';
    // The name that was typed is the one to see: "Raatin stadion" rather than "Raatti Stadium".
    const own = [tags['name:en'], tags.name, tags['name:fi'], tags.alt_name].find((name) => name && wanted.every((word) => name.toLowerCase().includes(word))) || tags['name:en'] || tags.name;
    const place = known.get(`service/${osm}`) || {
      id: `named/${osm}`, lat, lon, category: '', kind: kind.replace(/^./, (c) => c.toUpperCase()), name: '', hours: String(tags.opening_hours || '').slice(0, 120),
      website: safeUrl(tags.website || tags['contact:website']), url: `https://www.openstreetmap.org/${osm}`, ...readFacts(tags, ''),
    };
    return [{ ...place, name: String(own).slice(0, 120), distance: distance(center, place), words: [...NAMES, ...WHERE].map((key) => tags[key]).filter(Boolean).join(' ') }];
  });
  // Both sides of a bus stop, and a shop drawn as a point and as a building, are one answer.
  const plainly = ({ name }) => name.replace(/ [A-Z]$/, '');
  const near = (one, other) => plainly(one) === plainly(other) && one.kind === other.kind && distance(one, other) < 250;
  const found = findThings(query, places, ROWS);
  return found.filter((one, i) => !found.slice(0, i).some((other) => near(one, other))).slice(0, MOST);
}

/** "Kirkkokatu 20", "Mannerheimintie 20 B 5" or "20 rue de Rivoli": {street, number, letter}, or null when it is no address. */
export function readAddress(query) {
  const text = String(query).replace(/[^\p{L}\p{N}\s'’.-]/gu, ' ').replace(/\s+/g, ' ').trim();
  const after = /^(\D*\p{L}{3}\D*?) (\d{1,5})(?:-\d+)? ?(\p{L})?(?: \d+)?$/u.exec(text);
  const before = !after && /^(\d{1,5}) ?(?:(\p{L}) )?(\D*\p{L}{3}\D*)$/u.exec(text);
  if (after) return { street: after[1], number: Number(after[2]), letter: (after[3] || '').toLowerCase() };
  return before ? { street: before[3], number: Number(before[1]), letter: (before[2] || '').toLowerCase() } : null;
}
const starts = (keys, words) => `(${keys.map((key) => `tags->>'${key}' ILIKE '${words.replaceAll("'", "''")}%'`).join(' OR ')})`;
const around = (center) => { const { west, south, east, north } = boxAround(center, NAMED_WITHIN); return `geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)`; };
const spotOf = ({ lat, lon }) => `ST_SetSRID(ST_MakePoint(${lon},${lat}),4326)`;
const LATLON = 'round(ST_X(spot)::numeric, 6) AS lon, round(ST_Y(spot)::numeric, 6) AS lat';

/** The houses of that street, those with the nearest numbers first. */
export function addressSql(center, { street, number }) {
  return `SELECT street, num, ${LATLON} FROM (
    SELECT tags->>'addr:street' AS street, tags->>'addr:housenumber' AS num, ST_PointOnSurface(geom) AS spot, abs(substring(tags->>'addr:housenumber' from '[0-9]{1,5}')::int - ${number}) AS off
    FROM postpass_pointpolygon WHERE ${around(center)} AND ${starts(['addr:street', 'addr:street:sv'], street)} AND tags->>'addr:housenumber' ~ '[0-9]' LIMIT 3000) AS found
    ORDER BY off, spot <-> ${spotOf(center)} LIMIT ${ROWS}`;
}
/** The nearest point of each street with that name. */
export function streetSql(center, street) {
  return `SELECT DISTINCT ON (name) name, ${LATLON} FROM (
    SELECT tags->>'name' AS name, ST_ClosestPoint(geom, ${spotOf(center)}) AS spot, geom <-> ${spotOf(center)} AS away
    FROM postpass_line WHERE ${around(center)} AND tags ? 'highway' AND ${starts(['name', 'name:sv'], street)} LIMIT 2000) AS found ORDER BY name, away LIMIT ${ROWS}`;
}
const bare = (row, name, kind, center) => { const [lat, lon] = [Number(row.lat), Number(row.lon)]; return { id: '', lat, lon, name, kind, category: '', facts: [], hours: '', distance: distance(center, { lat, lon }) }; };

/** One answer for each house, however many shops it has. When the number is not on the map, the nearest one that is. */
export function normalizeAddresses(rows, { number, letter }, center) {
  const houses = rows.filter((row) => validPoint(Number(row.lat), Number(row.lon))).map((row) => {
    const [, first, last, own] = /(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?\s*(\p{L})?/u.exec(row.num) || [];
    return { ...bare(row, `${row.street} ${row.num}`.slice(0, 120), 'Address', center), first: Number(first), last: Number(last || first), own: (own || '').toLowerCase() };
  });
  const there = houses.filter((house) => number >= house.first && number <= house.last);
  const wanted = there.filter(({ own }) => own === letter);
  const best = (wanted.length ? wanted : there).toSorted((a, b) => a.distance - b.distance);
  const found = best.length ? best : houses.slice(0, 1).map((house) => ({ ...house, kind: 'Nearest number on the map' }));
  return found.filter((one, i) => !found.slice(0, i).some((other) => other.name === one.name && distance(one, other) < 500)).slice(0, 3).map(({ first, last, own, ...house }) => house);
}
/** The world search lists the shops of a house before the house. */
export function addressFirst(query, places) {
  const address = readAddress(query);
  const isIt = ({ title, name }) => (title || name).toLowerCase().startsWith(`${address.street.toLowerCase()} ${address.number}`);
  return address ? [...places.filter(isIt), ...places.filter((place) => !isIt(place))] : places;
}
export const normalizeStreets = (rows, center) => rows.filter((row) => row.name && validPoint(Number(row.lat), Number(row.lon))).map((row) => bare(row, String(row.name).slice(0, 120), 'Street', center)).sort((a, b) => a.distance - b.distance).slice(0, MOST);

/** The things with that name around the centre, the best first: an address, or what is called so, or a street. */
export async function fetchNamed(query, center, signal = AbortSignal.timeout(12000)) {
  const words = nameWords(query);
  if (!words) return [];
  const streets = async (street) => normalizeStreets(await askMap(streetSql(center, street), signal), center);
  const address = readAddress(query);
  if (address) {
    const found = normalizeAddresses(await askMap(addressSql(center, address), signal), address, center);
    if (found.length) return found;
  }
  const things = normalizeNamed(await askMap(namesSql(center, words), signal), query, center);
  if (things.length > 1) return things;
  try {
    const more = await streets(address ? address.street : words.join(' '));
    return [...things, ...more.map((street) => (address ? { ...street, kind: `Street, number ${address.number} is not on the map` } : street))].slice(0, MOST);
  } catch (error) {
    if (things.length) return things; // it stays when the streets do not load
    throw error;
  }
}

const AT_HOUSE = 40; // metres: closer than this the spot is that house, further away it is near it
const HOUSE_WITHIN = 300;
const WIDEST = 5e8; // square metres: the Nordic countries are no answer to where something is
/** The nearest house, and what the spot lies in, the smallest first. */
export function spotSql(point) {
  const { west, south, east, north } = boxAround(point, HOUSE_WITHIN);
  const spot = spotOf(point);
  return `SELECT * FROM ((SELECT 'house' AS what, tags, round(ST_Distance(geom::geography, ${spot}::geography)) AS size FROM postpass_pointpolygon
      WHERE geom && ST_MakeEnvelope(${west},${south},${east},${north},4326) AND tags ? 'addr:housenumber' AND tags ? 'addr:street' ORDER BY geom <-> ${spot} LIMIT 1)
    UNION ALL (SELECT 'in' AS what, tags, round(ST_Area(geom::geography)) AS size FROM postpass_polygon
      WHERE geom && ${spot} AND ST_Contains(geom, ${spot}) AND tags ? 'name' AND ST_Area(geom::geography) < ${WIDEST} ORDER BY 3 LIMIT 5)) AS found`;
}
/** {name: "Torikatu 12, Oulu" | "Near Raatintie 7" | "", inside: "Kuusisaari, islet" | ""} */
export function normalizeSpot(rows) {
  const house = rows.find((row) => row.what === 'house' && Number(row.size) <= HOUSE_WITHIN);
  const area = rows.filter((row) => row.what === 'in' && row.tags?.name && !row.tags.boundary).sort((a, b) => a.size - b.size)[0];
  const words = ({ tags }) => String(tags['name:en'] || tags.name).slice(0, 80);
  const sort = area && SORTS.find((key) => area.tags[key] && area.tags[key] !== 'no');
  return {
    name: house ? `${house.size > AT_HOUSE ? 'Near ' : ''}${[`${house.tags['addr:street']} ${house.tags['addr:housenumber']}`, house.tags['addr:city']].filter(Boolean).join(', ')}`.slice(0, 120) : area ? words(area) : '',
    inside: area ? `${words(area)}${sort ? `, ${kindOf(sort, area.tags[sort], sort)}` : ''}` : '',
  };
}
const EMERGENCY_HOUSE = 3000; // metres
const ON_ROAD = 30;
/** For somebody who needs help: the nearest house also when it is far, the municipality, and the nearest road with a name or number. */
export function whereSql(point) {
  const spot = spotOf(point);
  const box = (radius) => { const { west, south, east, north } = boxAround(point, radius); return `geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)`; };
  const away = `round(ST_Distance(geom::geography, ${spot}::geography)) AS size`;
  return `SELECT * FROM ((SELECT 'house' AS what, tags, ${away}, ST_X(ST_PointOnSurface(geom)) AS lon, ST_Y(ST_PointOnSurface(geom)) AS lat FROM postpass_pointpolygon
      WHERE ${box(EMERGENCY_HOUSE)} AND tags ? 'addr:housenumber' AND tags ? 'addr:street' ORDER BY geom <-> ${spot} LIMIT 1)
    UNION ALL (SELECT 'town' AS what, jsonb_build_object('name', tags->>'name', 'level', tags->>'admin_level') AS tags, 0 AS size, 0 AS lon, 0 AS lat FROM postpass_polygon
      WHERE geom && ${spot} AND tags->>'boundary' = 'administrative' AND tags->>'admin_level' IN ('7', '8') AND ST_Contains(geom, ${spot}))
    UNION ALL (SELECT 'road' AS what, tags, ${away}, 0 AS lon, 0 AS lat FROM postpass_line
      WHERE ${box(100)} AND tags ? 'highway' AND (tags ? 'name' OR tags ? 'ref') ORDER BY geom <-> ${spot} LIMIT 1)) AS found`;
}
/** In words for the phone: "Torikatu 12, Oulu" or "By road 4, 720 m south of Linnunrata 21, Kempele". Empty when nothing is known. */
export function whereWords(rows, point) {
  const [house, road] = ['house', 'road'].map((what) => rows.find((row) => row.what === what));
  // Municipalities are of level 8 in most countries, and of 7 where there is no 8.
  const town = rows.filter((row) => row.what === 'town' && row.tags.name).sort((a, b) => b.tags.level - a.tags.level)[0]?.tags.name;
  const size = Number(house?.size);
  const address = house && `${house.tags['addr:street']} ${house.tags['addr:housenumber']}`;
  const at = size <= AT_HOUSE;
  const sure = !(point.accuracy > AT_HOUSE); // a rough position names no house or road as the one
  const name = [road?.tags.ref && `road ${road.tags.ref}`, road?.tags.name].filter(Boolean);
  return [
    !at && sure && road && Number(road.size) <= ON_ROAD && `By ${name[0]}${name[1] ? ` (${name[1]})` : ''}`,
    house && (at ? `${sure ? '' : 'Near '}${address}` : `${formatDistance(size)} ${direction({ lat: Number(house.lat), lon: Number(house.lon) }, point)} of ${address}`),
    town || house?.tags['addr:city'],
  ].filter(Boolean).join(', ').slice(0, 200);
}
export async function fetchWhere(point, signal) {
  const words = whereWords(await askMap(whereSql(point), signal), point);
  if (!words) throw new Error('nothing is known about this spot');
  return words;
}

export const fetchSpot = async (point, signal = AbortSignal.timeout(10000)) => normalizeSpot(await askMap(spotSql(point), signal));

/**
 * What is called so around here, or else the places of the world: when there is nothing near, or when that takes long. near, world: promise of a list, and what gives one.
 * {list, near: is it from around here, error}
 */
export function nearOrWorld(near, world, patience = 3000) {
  const here = async () => { const list = await near.catch(() => []); if (!list.length) throw new Error('nothing near'); return { list, near: true }; };
  return inTurn([here, async () => {
    try { return { list: await world(), near: false }; } catch (error) { return here().catch(() => ({ list: [], near: false, error })); }
  }], null, patience);
}

/** For a field: ask(query, center) gives {list, done}, where list is null until the typing has stopped and the answer is there. then: called at that moment. */
export function nameAsker(then) {
  let now = { query: null };
  let later = 0;
  let stop = null;
  return (query, center) => {
    if (now.query === query && now.center === center) return now;
    clearTimeout(later);
    stop?.abort();
    if (!nameWords(query)) return now = { query, center, list: [], done: Promise.resolve([]) };
    const mine = now = { query, center, list: null };
    const { signal } = stop = new AbortController();
    mine.done = new Promise((resolve) => {
      signal.addEventListener('abort', () => resolve([]));
      later = setTimeout(async () => {
        mine.list = await fetchNamed(query, center, AbortSignal.any([signal, AbortSignal.timeout(12000)])).catch(() => []); // the search everywhere is still there
        resolve(mine.list);
        if (now === mine && mine.list.length) then();
      }, 500);
    });
    return mine;
  };
}
