// What boaters should know: official navigational warnings (Traficom), and buoys, lights and other sea marks that do not
// work or are not where the chart has them (Fintraffic).
import { distance, fetchJson, validPoint } from './util.js';

const WARNINGS = 'https://julkinen.traficom.fi/inspirepalvelu/avoin/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeNames=avoin:navigational_warnings_';
const FAULTS = 'https://meri.digitraffic.fi/api/aton/v1/faults';
/** Boats move, so what is a little outside a small area is listed too. */
export const BOATING_REACH = 30000;

const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const upper = (words) => words && words[0].toUpperCase() + words.slice(1);
const nameCase = (words) => clean(words).toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase()).replace(/ (Fairway|Boat Route|Ferry|Channel|Bridge|Canal|Northern|Southern|Eastern|Western)\b/g, (word) => word.toLowerCase());
const KEEP = new Set(['VTS', 'RACON', 'NR', 'NO', 'AIS', 'GPS', 'DGPS', 'VHF', 'MHZ', 'UTC', 'M', 'N', 'E', 'S', 'W']);

/** How names of islands, straits, bays and the like end in Finnish and Swedish. */
const PLACE = /^(\p{L}{2,}(SAARI|SAAREN|SALMI|SALMEN|LAHTI|LAHDEN|LUOTO|KARI|SELKÄ|NIEMI|JÄRVI|KOSKI|VIRTA|VIRRAN|KIVI|MATALA|GRUND|SKÄR|SKÄRET|HOLM|HOLMEN|SUND|FJÄRDEN|KANTA)|SAIMAA|HELSINKI|TURKU|KOTKA|HANKO|PORVOO|VAASA|OULU|KEMI|RAUMA|PORI|JANUARY|FEBRUARY|MARCH|APRIL|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|ÅLAND|MARIEHAMN)$/u;
/** The warnings are in capitals, which nobody reads with ease. Names that the warning itself gives keep their capital. */
export function calmText(words, names = '') {
  const known = new Set(clean(names).toUpperCase().split(/[\s(),/-]+/).filter((word) => word.length > 3 && !/^(FAIRWAY|BOAT|ROUTE|FERRY|CHANNEL|BRIDGE|CANAL|NORTHERN|SOUTHERN|EASTERN|WESTERN|WATERCOURSE|GULF|SITE)$/.test(word)));
  // A new line starts a new sentence there, with or without a full stop.
  const said = clean(String(words ?? '').trim().replace(/([^.!?:;,\s])[ \t]*\r?\n\s*(?=\p{Lu})(?!(?:IN|NO|NR|AT)\b)/gu, '$1. '));
  if (said !== said.toUpperCase()) return said;
  // “SECTOR LIGHT SOTTUNGA RÖDGRUND NR 6284”: what comes before the number is a name.
  for (const [, one, two] of said.matchAll(/(?:(\p{L}+) )?(\p{L}+)(?: (?:FRONT|REAR|LOWER|UPPER))? N[RO]\.? ?\d/gu)) for (const word of [one, two]) if (word && !/^(SECTOR|SECTORLIGHT|LIGHT|LIGHTHOUSE|LEADING|LINE|EDGE|RADAR|MARK|BUOY|SPAR|BEACON|CHANNELS?|WARNING|FRONT|REAR)$/.test(word)) known.add(word);
  const lower = said.replace(/\p{L}+/gu, (word, at) => (KEEP.has(word) && (word.length > 1 || /[\d.]\s?$/.test(said.slice(0, at))) ? (word === 'M' ? 'm' : word === 'NR' || word === 'NO' ? word.toLowerCase() : word) : known.has(word) || PLACE.test(word) ? word[0] + word.slice(1).toLowerCase() : word.toLowerCase()));
  return lower.replace(/(^|[.!?] )(\p{L})/gu, (all, before, letter) => before + letter.toUpperCase());
}

const points = (g) => (g?.type === 'GeometryCollection' ? g.geometries.flatMap(points) : typeof g?.coordinates?.[0] === 'number' ? [g.coordinates] : (g?.coordinates || []).flat(Infinity).reduce((all, n, i, flat) => (i % 2 ? [...all, [flat[i - 1], n]] : all), []));

export function normalizeWarnings(collections, center) {
  return collections.flatMap(({ features }) => { if (!Array.isArray(features)) throw new Error('the answer was not understood'); return features; }).flatMap(({ geometry, properties: p }) => {
    const spots = points(geometry).map(([lon, lat]) => ({ lat, lon })).filter(({ lat, lon }) => validPoint(lat, lon));
    if (!spots.length) return [];
    // Long ones reach from the nearest point of theirs; a pin needs one place, so it goes there as well.
    const nearest = spots.map((spot) => ({ ...spot, distance: distance(spot, center) })).sort((a, b) => a.distance - b.distance)[0];
    const [where, area] = [clean(p.LOCALITYLOCATIONNAME_EN || p.LOCALITYLOCATIONNAME_FI), clean(p.GENERALAREALOCATIONNAME_EN)];
    // Whoever writes them puts booms and the like under this one.
    const kind = clean(p.WARNINGINFORMATIONNAVWARNTYPEDETAILS_EN || p.NAVWARNTYPEGENERAL_EN).replace(/^waterway recommended or not.*$/i, 'waterway notice');
    return [{ id: `nav-${p.ID}`, kind: 'warning', title: upper(kind) || 'Navigational warning', place: nameCase(where), area, text: calmText(p.WARNINGINFORMATION_EN || p.WARNINGINFORMATION_FI, `${where} ${area}`), number: `${p.MESSAGESERIESIDENTIFIERWARNINGNUMBER}/${p.MESSAGESERIESIDENTIFIERYEAR}`, time: Date.parse(p.PUBLICATIONTIME) || null, ...nearest }];
  }).sort((a, b) => a.distance - b.distance);
}

const FAULT_WORDS = { unlit: 'not lit', 'off station': 'out of its place', 'destroyed/missing': 'broken or missing', damaged: 'damaged', 'limited visibility': 'hard to see', 'maintenance works': 'being repaired', 'light unreliable': 'light not reliable' };
export function normalizeFaults({ features }, center) {
  if (!Array.isArray(features)) throw new Error('the answer was not understood');
  return features.flatMap(({ geometry, properties: p }) => {
    const [lon, lat] = geometry?.coordinates || [];
    if (p.fixed || p.state !== 'Open' || !validPoint(lat, lon)) return [];
    const type = clean(p.type);
    return [{ id: `mark-${p.id}`, kind: 'fault', title: `${clean(p.aton_type) || 'Sea mark'} ${clean(p.aton_name_fi || p.aton_name_sv) || p.aton_id}`, text: FAULT_WORDS[type.toLowerCase()] || type.toLowerCase(), place: clean(p.fairway_name_fi || p.fairway_name_sv), area: clean(p.area_description), time: Date.parse(p.entry_timestamp) || null, lat, lon, distance: distance({ lat, lon }, center) }];
  }).sort((a, b) => a.distance - b.distance);
}

/** {warnings, faults, failed: ['navigational warnings']}. One that does not answer does not hide the other. */
export async function fetchBoating(center, signal) {
  const failed = [];
  const ask = (name, answer) => answer.catch((error) => { if (signal?.aborted) throw error; failed.push(name); console.error(`Loading ${name} failed`, error); return []; });
  const [warnings, faults] = await Promise.all([
    ask('navigational warnings', Promise.all(['a', 'l', 'p'].map((shape) => fetchJson(WARNINGS + shape, { signal }))).then((all) => normalizeWarnings(all, center))),
    ask('faulty sea marks', fetchJson(FAULTS, { signal, headers: { 'Digitraffic-User': 'area-research-map' } }).then((all) => normalizeFaults(all, center))),
  ]);
  if (failed.length === 2) throw new Error('could not reach the servers');
  return { warnings, faults, failed };
}
