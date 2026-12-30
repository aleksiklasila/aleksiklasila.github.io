// Official warnings of countries whose weather service answers for one place at a time: Germany and Austria. Their servers
// say themselves when a place is not theirs, so no border has to be drawn here. A page about safety must not take an
// answer it does not understand for "no warnings", so anything unexpected is an error.
import { KINDS, levelOf } from './alerts.js';
import { outlineOf } from './nordic.js';
import { fetchJson } from './util.js';

const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');
const upper = (words) => words && words[0].toUpperCase() + words.slice(1);
const inBox = ({ lat, lon }, [south, north, west, east]) => lat > south && lat < north && lon > west && lon < east;
/** Up to a whole sentence. */
const short = (words, most = 420) => (words.length <= most ? words : words.slice(0, words.lastIndexOf('. ', most) + 1) || `${words.slice(0, most)}…`);

/** Our own advice is short enough to read in a hurry, so the official one comes after it, unless there is no other. */
const said = (kind, about, todo) => (KINDS[kind].advice ? { text: [about, todo].filter(Boolean).join(' ') } : { text: about, ...(todo && { advice: todo }) });

/** The first code from which each kind counts, by the list of the German weather service. */
const GERMAN_KINDS = [[11, 'sea-wind'], [22, 'cold'], [24, 'traffic'], [31, 'thunder'], [51, 'wind'], [59, 'other'], [61, 'rain'], [70, 'snow'], [79, 'other'], [82, 'cold'], [84, 'traffic'], [88, 'flood'], [90, 'thunder'], [97, 'other'], [246, 'uv'], [247, 'heat'], [249, 'other']];
/**
 * Four levels, by the names the service gives them. Its first, gusts from 14 m/s, is below the first Finnish warning; its
 * third, from 29 m/s, is about the Finnish red one; its fourth, from 39 m/s, is rare and a danger to life.
 */
const GERMAN_LEVELS = { minor: [1, 0], moderate: [2, 1], severe: [3, 3], extreme: [4, 4] };
const NUISANCE = ['cold', 'heat', 'uv'];

/** The service gives one warning another id in each of its lists, so it goes by what it says. */
function germanId(code, from, until, words) {
  let sum = 0;
  for (const letter of text(words)) sum = (sum * 31 + letter.codePointAt(0)) % 4294967296;
  return `dwd|${code}|${from}|${until}|${sum.toString(36)}`;
}
/** Some hold only in the mountains, which matters to whoever is in the valley. */
function heights(a) {
  const [, side, metres] = /Height range: ([<>]) (\d+) m/.exec(a.description_en || '') || [];
  const [above, below] = [side === '>' ? Number(metres) : Math.round((a.floor || 0) * FOOT), side === '<' ? Number(metres) : a.ceiling < 9842 ? Math.round(a.ceiling * FOOT) : 0];
  return above ? ` above ${above} m` : below ? ` below ${below} m` : '';
}
const FOOT = 0.3048; // the map server gives heights in feet, and 9,842 of them for "no upper limit"
const isReal = (a) => a.status === 'actual' && a.response_type !== 'allclear';
function germanAlert(a) {
  const [step, level] = GERMAN_LEVELS[a.severity] || GERMAN_LEVELS.severe;
  const kind = GERMAN_KINDS.findLast(([first]) => a.event_code >= first)?.[1] || 'other';
  const event = text(a.event_en) || text(a.event_de);
  const todo = text(a.instruction_en).split(/what to do: ?/i).at(-1) || text(a.instruction_de);
  const [from, until] = [Date.parse(a.onset) || Date.parse(a.effective) || null, Date.parse(a.expires) || null];
  return {
    id: germanId(a.event_code, from, until, a.description_de), kind, level: NUISANCE.includes(kind) ? Math.max(0, level - 1) : level, grade: Math.min(step, 3), gradeWords: `level ${step} of 4${event ? `, ${event}` : ''}`,
    title: `${kind === 'other' && event ? upper(event) : KINDS[kind].name}${heights(a)}`, ...said(kind, short(text(a.description_en) || text(a.description_de)), short(todo)),
    from, until, sent: Date.parse(a.effective) || null,
  };
}
/** The answer of Bright Sky for one place. */
export function readGermany({ alerts, location }) {
  if (!Array.isArray(alerts) || !location) throw new Error('the answer was not understood');
  return { place: text(location.name), alerts: alerts.filter(isReal).map(germanAlert) };
}
/**
 * All of Germany with outlines, from the map server of the weather service, and in English where Bright Sky's list has
 * the same warning. One warning comes in several rows.
 */
export function readAllGermany({ features }, english) {
  if (!Array.isArray(features)) throw new Error('the answer was not understood');
  const words = new Map((english || []).map((a) => { const alert = germanAlert(a); return [alert.id, alert]; }));
  const found = new Map();
  for (const { geometry, properties: p } of features) {
    const outline = outlineOf(geometry);
    const row = { status: text(p.STATUS).toLowerCase(), response_type: text(p.RESPONSETYPE).toLowerCase(), severity: text(p.SEVERITY).toLowerCase(), event_code: Number(p.EC_II), event_de: text(p.EVENT).toLowerCase(), description_de: p.DESCRIPTION, instruction_de: p.INSTRUCTION, onset: p.ONSET, effective: p.EFFECTIVE, expires: p.EXPIRES, floor: p.ALTITUDE, ceiling: p.CEILING };
    if (!outline || !isReal(row)) continue;
    const alert = germanAlert(row);
    const known = found.get(alert.id);
    if (known) known.outline.coordinates.push(...outline.coordinates);
    else found.set(alert.id, { ...alert, ...words.get(alert.id), regions: [], outline, area: 'Germany', ...from(GERMANY) });
  }
  return [...found.values()];
}

const AUSTRIAN_KINDS = { 1: 'wind', 2: 'rain', 3: 'snow', 4: 'traffic', 5: 'thunder', 6: 'heat', 7: 'cold' };
export function readAustria({ properties }) {
  const place = text(properties?.location?.properties?.name);
  if (!place || !Array.isArray(properties.warnings)) throw new Error('the answer was not understood');
  return {
    place,
    alerts: properties.warnings.map(({ properties: w }) => {
      const grade = Number(w?.warnstufeid);
      const [from, until] = [w?.rawinfo?.start, w?.rawinfo?.end].map((seconds) => Number(seconds) * 1000 || null);
      if (!(grade >= 1 && grade <= 3) || !until) throw new Error('a warning was not understood');
      const kind = AUSTRIAN_KINDS[w.warntypid] || 'other';
      return {
        id: `geosphere|${w.warnid}|${w.verlaufid ?? ''}`, kind, grade, level: levelOf(kind, grade), title: KINDS[kind].name, ...said(kind, short([w.text, w.auswirkungen].map(text).filter(Boolean).join(' ')), short(text(w.empfehlungen))),
        from, until, sent: Date.parse(text(w.create).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')) || null,
      };
    }),
  };
}

const at = ({ lat, lon }) => `lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
/** The boxes only say whom to ask; the answer says whether the place is theirs. */
const GERMANY = { name: 'Germany', box: [47.2, 55.1, 5.8, 15.1], url: (point) => `https://api.brightsky.dev/alerts?${at(point)}`, read: readGermany, source: 'Deutscher Wetterdienst, through Bright Sky', web: 'https://www.dwd.de/EN/weather/warnings/warnings_node.html' };
const AUSTRIA = { name: 'Austria', box: [46.3, 49.1, 9.5, 17.2], url: (point) => `https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lang=en&${at(point)}`, read: readAustria, source: 'GeoSphere Austria, CC BY 4.0', web: 'https://warnungen.zamg.at/' };
const COUNTRIES = [GERMANY, AUSTRIA];
const from = ({ name, source, web }) => ({ official: true, country: name, source, url: web });
export const asksSpot = (point) => COUNTRIES.some(({ box }) => inBox(point, box));

/** {country, place, alerts}: country is null where neither service is at home. */
export async function fetchSpotWarnings(point, signal) {
  const answers = await Promise.all(COUNTRIES.filter(({ box }) => inBox(point, box)).map(async ({ name, url, read, source, web }) => {
    try {
      const { place, alerts } = read(await fetchJson(url(point), { signal, fresh: true, timeout: 20000 }));
      return { country: name, place, source, web, alerts: alerts.map((alert) => ({ ...alert, regions: [], here: true, area: `${place}, ${name}`, ...from({ name, source, web }) })) };
    } catch (error) {
      if (signal?.aborted) throw error;
      return error.status === 404 ? null : { error };
    }
  }));
  const found = answers.find((answer) => answer?.country);
  if (found) return found;
  const failed = answers.find((answer) => answer?.error);
  if (failed) throw failed.error;
  return { country: null, place: '', alerts: [] };
}

// --- Saved areas, the route and the trip ------------------------------------------------------------------

const OUTLINES = 'https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=dwd:Warnungen_Gemeinden_vereinigt&outputFormat=application/json';
async function fetchAllGermany(signal) {
  const [outlines, english] = await Promise.all([
    fetchJson(OUTLINES, { signal, fresh: true, timeout: 30000 }),
    // Without it the texts are in German, which is better than nothing.
    fetchJson('https://api.brightsky.dev/alerts', { signal, fresh: true, timeout: 20000 }).then(({ alerts }) => alerts, () => []),
  ]);
  return readAllGermany(outlines, english);
}

const ROUTE_ASKS = 10;
const KEEP = 4 * 60000;
const asked = new Map(); // 'lat,lon' -> {time, found}
/** Austria answers for single places only, so a route is asked about at a few of them. */
async function fetchAustria(spots, signal) {
  const all = new Map();
  await Promise.all(spots.map(async (spot) => {
    const key = at(spot);
    let found = asked.get(key);
    if (!found || Date.now() - found.time > KEEP) {
      const answer = await fetchJson(AUSTRIA.url(spot), { signal, fresh: true, timeout: 20000 }).then(readAustria, (error) => { if (error.status === 404) return { alerts: [] }; throw error; });
      asked.set(key, found = { time: Date.now(), ...answer });
    }
    // A small square around the place, as there is no outline.
    const [s, n, w, e] = [spot.lat - 0.02, spot.lat + 0.02, spot.lon - 0.03, spot.lon + 0.03];
    for (const alert of found.alerts) {
      const known = all.get(alert.id) || { ...alert, regions: [], outline: { type: 'MultiPolygon', coordinates: [] }, area: `${found.place}, Austria`, ...from(AUSTRIA) };
      known.outline.coordinates.push([[[w, s], [e, s], [e, n], [w, n], [w, s]]]);
      all.set(alert.id, known);
    }
  }));
  return [...all.values()];
}

/** What to ask for: whether Germany, and where in Austria. places: those of atPlaces() in js/alerts.js. */
export function plansAway(center, places) {
  const spots = places.map((place) => place.spots || [place]);
  const austria = spots.flatMap((list) => {
    const inside = list.filter((spot) => inBox(spot, AUSTRIA.box));
    const step = Math.max(1, (inside.length - 1) / (ROUTE_ASKS - 1));
    return Array.from({ length: Math.min(ROUTE_ASKS, inside.length) }, (_, i) => inside[Math.round(i * step)]);
  }).slice(0, 3 * ROUTE_ASKS).map(({ lat, lon }) => ({ lat, lon }));
  const germany = [center, ...spots.flat()].some((spot) => inBox(spot, GERMANY.box));
  return { germany, austria, key: `${germany}|${austria.map(at).join()}` };
}
/** {alerts, failed: [country], key}. One country that does not answer does not hide the other. */
export async function fetchAway({ germany, austria, key }, signal) {
  const failed = [];
  const ask = (name, answer) => answer.catch((error) => { if (signal?.aborted) throw error; failed.push(name); return []; });
  const lists = await Promise.all([germany && ask('Germany', fetchAllGermany(signal)), austria.length > 0 && ask('Austria', fetchAustria(austria, signal))]);
  return { alerts: lists.filter(Boolean).flat(), failed, key, germany: germany && !failed.includes('Germany') };
}
/** What was read for the centre says for certain that it holds there; the outline of the same warning comes along. */
export function joinSpot(here = [], away = []) {
  const outlined = new Map(away.map((alert) => [alert.id, alert]));
  const certain = here.map((alert) => ({ ...outlined.get(alert.id), ...alert }));
  const told = new Set(here.map((alert) => alert.id));
  return [...certain, ...away.filter((alert) => !told.has(alert.id))];
}
