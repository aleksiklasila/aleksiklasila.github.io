// Warnings and other things that matter now, from several sources, in one list with one scale:
// what they are, where they hold, how serious they are and what to look at first.
import { plainText } from './media.js';
import { isCovered, normalizeNorway, normalizeSweden, partsFor } from './nordic.js';
import { decodeRoute, routeLength, sampleRoute } from './route.js';
import { findHazards, seesLightning } from './safety.js';
import { comingDay, compassPoint, direction, distance, fetchJson, formatClock, formatComing, formatDistance, formatTime, inFinland, safeUrl, store, validPoint } from './util.js';
import { distanceToOutline } from './zones.js';

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const HOUR = 3600000;

/**
 * One scale for everything, by what it can do to people here. The words are those of the international alert format
 * (CAP), but not the grades of every institute: a red weather warning is the worst of its own kind, not of all kinds.
 * Extreme is kept for danger to life right here and now, and only that pops up.
 */
export const LEVELS = [
  { name: 'Info', color: '#93a4bd', about: 'good to know' },
  { name: 'Minor', color: '#8bb8ff', about: 'be aware' },
  { name: 'Moderate', color: '#facc15', about: 'plan around it' },
  { name: 'Severe', color: '#fb923c', about: 'be prepared' },
  { name: 'Extreme', color: '#ef4444', about: 'danger to life here, act now' },
];
export const EXTREME = 4;
const ROUTE_SPOTS = 40;

const GRADES = ['', 'yellow', 'orange', 'red'];
/** What yellow, orange and red warnings of a kind come to on the scale above. */
const WEIGHTS = {
  usual: [1, 2, 3],
  // Common, and little more than a nuisance to most people.
  traffic: [0, 1, 2], pavement: [0, 1, 2], cold: [0, 1, 2], heat: [0, 1, 2], drought: [0, 0, 1], uv: [0, 0, 1],
  // About lighting fires, not about a fire that burns.
  fire: [0, 1, 1],
  // They matter to people on the water, for whom they count as usual.
  'sea-wind': [0, 1, 2], waves: [0, 1, 2], icing: [0, 0, 1], lowsea: [0, 0, 1], sealevel: [0, 1, 2],
};
const AT_SEA = ['sea-wind', 'waves', 'icing', 'lowsea', 'sealevel'];
/** The level of an official warning with a colour, 1 yellow to 3 red. */
export const levelOf = (kind, grade, onWater = false) => (grade < 1 ? 0 : ((onWater && AT_SEA.includes(kind)) || !WEIGHTS[kind] ? WEIGHTS.usual : WEIGHTS[kind])[Math.min(grade, 3) - 1]);
/** "a red warning, the highest of three colours" */
export const gradeText = (grade) => (GRADES[grade] ? `${GRADES[grade]} warning${grade === 3 ? ', the highest of three colours' : grade === 1 ? ', the lowest of three colours' : ''}` : '');

/** What to do about an alert. */
export const adviceOn = (alert) => alert?.advice || (alert?.level >= EXTREME && KINDS[alert.kind]?.extreme) || KINDS[alert?.kind]?.advice || '';

/** What a kind of alert is called, what to do, and where in this page to read more. Edit freely. */
export const KINDS = {
  wind: { name: 'Wind warning', fi: 'myrsky', words: /wind/, advice: 'Stay away from trees and move loose things indoors. Trees can fall on roads and power lines.', section: ['weather', 'conditions'] },
  'sea-wind': { name: 'Wind warning at sea', fi: 'myrsky merellä', words: /sea-wind/, advice: 'Do not go out in a small boat.', section: ['weather', 'sea'] },
  traffic: { name: 'Bad driving conditions', fi: 'ajokeli', words: /traffic/, advice: 'Leave later or allow more time, slow down and keep a longer distance.', section: ['roads', 'roadcond'] },
  pavement: { name: 'Slippery pavements', fi: 'liukkaus', words: /pedestrian/, advice: 'Use shoes with studs or a good grip.', section: ['weather', 'conditions'] },
  thunder: { name: 'Severe thunderstorms', fi: 'ukkosmyrsky', words: /thunder/, advice: 'Go into a building or a car. Get off the water and away from open ground and tall trees.', section: ['safety', 'lightning'] },
  fire: { name: 'Wildfire warning', fi: 'maastopalo', words: /fire/, advice: 'No open fires. If you see smoke in the forest, call 112 and move away across the wind.', extreme: 'Get away from the smoke, across the wind, and call 112 if you are in danger. Indoors, close the windows and doors.', section: ['places', 'places'] },
  rain: { name: 'Heavy rain', fi: 'rankkasade', words: /rain/, advice: 'Keep away from streams and underpasses. Do not drive into water.', section: ['weather', 'conditions'] },
  heat: { name: 'Hot weather', fi: 'helle', words: /hot/, advice: 'Drink often, keep to the shade and look after old people and small children.', section: ['weather', 'conditions'] },
  cold: { name: 'Cold weather', fi: 'pakkanen', words: /cold/, advice: 'Cover your skin, dress in layers and keep trips short.', section: ['weather', 'conditions'] },
  uv: { name: 'Strong sun', words: /uv/, advice: 'Keep to the shade around midday and cover your skin.', section: ['weather', 'sun'] },
  sealevel: { name: 'High sea level', fi: 'merivesi', words: /sea-?water|height/, advice: 'Move boats, cars and other things away from the shore.', section: ['weather', 'sea'] },
  waves: { name: 'High waves', fi: 'aallokko', words: /wave/, advice: 'Do not go out in a small boat.', section: ['weather', 'sea'] },
  icing: { name: 'Ice on ships', words: /icing/, advice: 'Spray freezes on the vessel. Stay in port or in sheltered water.', section: ['weather', 'sea'] },
  lowsea: { name: 'Low sea level', fi: 'merivesi', words: /low-sea/, advice: 'Boats can hit rocks that are usually deep enough. Check the depth before you go.', section: ['weather', 'sea'] },
  snow: { name: 'Heavy or blowing snow', fi: 'lumimyrsky', words: /snow/, advice: 'Put off trips in the mountains and on the road. Take warm clothes, food and a full phone.', section: ['weather', 'conditions'] },
  landslide: { name: 'Landslide warning', fi: 'maanvyöry', words: /landslide/, advice: 'Keep away from steep slopes and streams.', section: ['weather', 'conditions'] },
  flood: { name: 'Flood warning', fi: 'tulva', words: /flood/, advice: 'Do not walk or drive into flowing water. Move things up from cellars and shores.', extreme: 'Get to higher ground now. Do not walk or drive into flowing water.', section: ['weather', 'lakes'] },
  quake: { name: 'Earthquake', fi: 'maanjäristys', advice: 'Indoors, get under a table. Outdoors, move away from buildings. Aftershocks can follow.', section: ['safety', 'quakes'] },
  radiation: { name: 'Radiation', fi: 'säteily', advice: 'Check stuk.fi for what the Radiation and Nuclear Safety Authority says.', section: ['safety', 'radiation'] },
  lightning: { name: 'Lightning', fi: 'ukkonen', advice: 'Go into a building or a car. Wait 30 minutes after the last thunder.', section: ['safety', 'lightning'] },
  solar: { name: 'Strong solar storm', fi: 'revontulet', advice: 'Satellite positioning and radio can be less reliable. Northern lights are likely.', section: ['drone', 'space'] },
  accident: { name: 'Traffic accident', fi: 'onnettomuus', advice: 'Avoid the road, and leave room for emergency vehicles.', section: ['roads', 'traffic'] },
  closed: { name: 'Road closed', fi: 'tie suljettu', advice: 'Look for a way around before you get there, and follow the signs on the road.', section: ['plan', 'directions'] },
  weather: { name: 'Weather', section: ['weather', 'conditions'] },
  storm: { name: 'Storm', fi: 'myrsky', section: ['weather', 'conditions'] },
  volcano: { name: 'Volcano', section: ['safety', 'hazards'] },
  drought: { name: 'Drought', section: ['safety', 'hazards'] },
  other: { name: 'Warning', section: ['safety', 'hazards'] },
};
const kindOf = (context) => ['sea-wind', 'thunder', 'traffic', 'pavement', 'fire', 'waves', 'sealevel', 'icing', 'flood', 'rain', 'heat', 'cold', 'uv', 'wind'].find((kind) => KINDS[kind].words.test(context)) || 'other';

// --- Finland: the Finnish Meteorological Institute and the Flood Centre ---------------------------------

/** The two addresses of the institute's site give the same answers. The second is asked when the first is silent. */
const MIRROR = (url) => url.replace('//www.', '//en.');
const ALERTS = 'https://www.ilmatieteenlaitos.fi/geoserver/alert/ows?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&maxFeatures=3000&typeName=';
export const FMI_WARNINGS = 'https://en.ilmatieteenlaitos.fi/warnings';
const regionsIn = (p) => [...`${text(p.reference)} ${text(p.coverage_references)}`.matchAll(/#([\w.-]+)/g)].map(([, id]) => id);

/** One row per region -> one alert per warning, with all its regions. */
function gather(rows) {
  const byKey = new Map();
  for (const { key, regions, ...row } of rows) {
    const known = byKey.get(key);
    if (known) known.regions = [...new Set([...known.regions, ...regions])];
    else byKey.set(key, { id: key, regions: [...new Set(regions)], ...row });
  }
  return [...byKey.values()].filter((a) => Number.isFinite(a.until));
}

export const normalizeWeather = (data) => gather(data.features.flatMap(({ properties: p }) => {
  // level-1 means that there is nothing to warn about.
  const level = Number(/level-(\d)/.exec(p.severity)?.[1]) - 1;
  if (!(level >= 1)) return [];
  const kind = kindOf(text(p.warning_context));
  const said = plainText(p.info_en) || plainText(p.info_fi);
  const from = Date.parse(p.effective_from);
  const until = Date.parse(p.effective_until);
  return [{
    key: ['fmi', p.warning_context, level, from, until, said].join('|'), regions: regionsIn(p), kind, grade: Math.min(level, 3), level: levelOf(kind, level), title: KINDS[kind].name,
    // "Traffic weather warning: Bad road conditions …" repeats the title.
    text: said.replace(/^[^:.]{0,60}warning[^:.]{0,30}:\s*/i, ''), from, until, sent: Date.parse(p.publication_time || p.creation_time) || null,
    chance: Number.isFinite(p.actualization_probability) ? p.actualization_probability : null, source: 'Finnish Meteorological Institute', url: FMI_WARNINGS, official: true,
  }];
}));

/** The flood texts are lists with only some characters escaped: [%22…%22,%22…%22] */
function listed(value) {
  try { return JSON.parse(text(value).replaceAll('%22', '"')).map(text); } catch { return [text(value)]; }
}
const FLOOD_LEVELS = { MINOR: 0, MODERATE: 1, SEVERE: 2, EXTREME: 3 };
export const normalizeFloods = (data) => gather(data.features.flatMap(({ properties: p }) => {
  const said = [...new Set(listed(p.description))].join(' ');
  // A warning that was called off stays in the list for a while.
  if (!/^en/i.test(p.language) || !Object.hasOwn(FLOOD_LEVELS, p.severity) || /warning has been (removed|cancel)/i.test(said)) return [];
  return [{
    key: `flood|${text(p.identifier)}`, regions: regionsIn(p), kind: 'flood', level: FLOOD_LEVELS[p.severity], title: KINDS.flood.name, area: [...new Set(listed(p.area_desc))].join(', '), text: said.replace(/^Flood cent(er|re)\/Syke:\s*/i, ''),
    from: Date.parse(p.onset), until: Date.parse(p.expires), sent: Date.parse(p.sent) || null, source: 'Flood Centre (Syke and FMI)', url: FMI_WARNINGS, official: true,
  }];
}));

// --- The world: GDACS, the disaster alert service of the UN and the European Commission ------------------

const GDACS_KINDS = { EQ: 'quake', FL: 'flood', TC: 'storm', WF: 'fire', VO: 'volcano', DR: 'drought' };
/** GDACS grades by how much help from abroad a country may need. Far away that is news; close by it is an emergency. */
const GDACS_LEVELS = { green: { near: 0, far: 0 }, orange: { near: 2, far: 0 }, red: { near: EXTREME, far: 1 } };
const DISASTER_NEAR = 150000;
export const normalizeDisasters = (data) => data.features.flatMap(({ geometry, properties: p }) => {
  const [lon, lat] = geometry?.coordinates || [];
  const colour = text(p.alertlevel).toLowerCase();
  if (!validPoint(lat, lon) || !Object.hasOwn(GDACS_LEVELS, colour)) return [];
  const kind = GDACS_KINDS[p.eventtype] || 'other';
  const time = (value) => Date.parse(`${text(value)}Z`);
  return [{
    id: `gdacs|${p.eventtype}|${p.eventid}`, regions: [], point: { lat, lon }, kind, colour, level: GDACS_LEVELS[colour].far, title: `${KINDS[kind].name.replace(' warning', '')}, ${text(p.country) || 'at sea'}`,
    text: text(p.severitydata?.severitytext), from: time(p.fromdate), until: time(p.todate) || null, sent: time(p.datemodified) || null, source: 'GDACS (UN and European Commission)', url: safeUrl(p.url?.report), official: true,
  }];
});

// --- Fetching --------------------------------------------------------------------------------------------

/** Gives the neighbours' warnings our names and levels. */
export const named = (rows) => rows.map(({ name, ...row }) => ({ ...row, grade: row.level, level: levelOf(row.kind, row.level), title: row.kind === 'other' && name ? name : KINDS[row.kind].name }));
const PARTS = {
  weather: { label: 'weather warnings', url: `${ALERTS}weather_finland_active_all`, read: normalizeWeather, mirrored: true },
  floods: { label: 'flood warnings', url: `${ALERTS}flood_finland_active_all`, read: normalizeFloods, mirrored: true },
  disasters: { label: 'disasters abroad', url: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP', read: normalizeDisasters },
  // Their servers say for how long an answer holds, and the browser follows that.
  norway: { label: 'warnings in Norway', url: 'https://api.met.no/weatherapi/metalerts/2.0/current.json?lang=en', read: (data) => named(normalizeNorway(data)) },
  sweden: { label: 'warnings in Sweden', url: 'https://opendata-download-warnings.smhi.se/ibww/api/version/1/warning.json', read: (data) => named(normalizeSweden(data)) },
};

/**
 * {alerts, parts: {weather: {time, error?}, …}}. `time` is when that part was last read for certain. A part that
 * cannot be read now keeps what was read before, and says so: silence must never look like "no warnings".
 * `show` gets what there is each time another part has been read, so that no part waits for a slow one. Until then
 * a part is `pending`, with what was read before.
 */
export async function fetchWarnings(signal, show = () => {}) {
  const kept = store.get('warningsRead', {});
  const parts = Object.fromEntries(Object.entries(PARTS).map(([key, { label }]) => [key, { label, time: kept[key]?.time ?? null, pending: true }]));
  const all = () => ({ alerts: Object.keys(PARTS).flatMap((key) => kept[key]?.alerts || []), parts: { ...parts } });
  await Promise.all(Object.entries(PARTS).map(async ([key, part]) => {
    try {
      const ask = async (url, timeout) => part.read(await fetchJson(url, { signal, fresh: true, timeout }));
      const alerts = await (part.mirrored ? ask(part.url, 12000).catch((error) => { if (signal?.aborted) throw error; return ask(MIRROR(part.url), 12000); }) : ask(part.url, 20000));
      parts[key] = { label: part.label, time: Date.now() };
      kept[key] = { alerts, time: Date.now() };
    } catch (error) {
      if (signal?.aborted) throw error;
      parts[key] = { label: part.label, time: kept[key]?.time ?? null, error: error.message };
    }
    show(all());
  }));
  store.set('warningsRead', kept);
  return all();
}

let regions = null;
/** Map: region id -> {name, geometry}. Outlines are GeoJSON polygons. */
export function readRegions(data) {
  return new Map(Object.entries(data.regions).map(([id, { n, p }]) => [id, {
    name: n, geometry: { type: 'MultiPolygon', coordinates: p.map((line) => [decodeRoute(line, 1e3).map(({ lat, lon }) => [lon, lat])]) },
  }]));
}
export async function loadRegions() {
  regions ??= fetchJson(new URL('../data/regions.json', import.meta.url).href).then(readRegions);
  try {
    return await regions;
  } catch (error) {
    regions = null;
    throw error;
  }
}

// --- What this page reads out of its other sources ---------------------------------------------------------

/** `data` holds what has loaded: hours, strokes, radiation, quakes, kp, traffic. */
export function ownAlerts(data, center, radius, now = Date.now()) {
  const alerts = findHazards({ ...data, center }, now).map((hazard) => ({
    id: `own|${hazard.id}`, kind: hazard.kind, level: hazard.level, title: hazard.title, text: hazard.text, advice: hazard.advice, from: hazard.from ?? null, until: hazard.until ?? null, past: hazard.past, sent: null, source: 'This page’s own reading of the data', here: true, regions: [],
  }));
  // NOAA's scale goes from G1 to G5. Even G4 does nothing to people; G5 can take down power grids and positioning.
  const storm = (data.kp || []).filter((step) => step.kp >= 7 && step.t > now - 3 * HOUR && step.t < now + 24 * HOUR).sort((a, b) => b.kp - a.kp)[0];
  if (storm) {
    const g = Math.min(5, Math.floor(storm.kp) - 4);
    alerts.push({ id: `own|kp|${storm.t}`, kind: 'solar', level: g === 5 ? 2 : 0, title: `Solar storm, G${g} of 5`, text: `Kp ${storm.kp.toFixed(0)}.${g === 5 ? ' Power cuts and long gaps in positioning are possible.' : ''}`, from: storm.t, until: null, sent: null, source: 'NOAA', url: 'https://www.swpc.noaa.gov/', here: true, regions: [] });
  }
  for (const notice of data.traffic || []) {
    if (!notice.accident || distance(center, notice) > radius || Date.parse(notice.end) < now) continue;
    alerts.push({ id: `traffic|${notice.id}`, kind: 'accident', level: 0, title: KINDS.accident.name, text: notice.title, point: { lat: notice.lat, lon: notice.lon }, from: Date.parse(notice.start) || null, until: null, sent: Date.parse(notice.start) || null, source: 'Fintraffic', url: 'https://liikennetilanne.fintraffic.fi/', here: true, regions: [] });
  }
  return alerts;
}

// --- Where, and what first -----------------------------------------------------------------------------------

/** From how far a disaster abroad is worth showing, by its colour. */
const REACH = { green: 500000, orange: 1000000, red: Infinity };
/** The same for a warning in a neighbouring country. */
const NEIGHBOUR_REACH = [30000, 150000, 500000, 1500000]; // by grade
/** Many alerts have no known end, and `null < now` is true. */
const isOver = (alert, now) => alert.until != null && alert.until < now;
export const isNow = (alert, now = Date.now()) => !(alert.from > now) && !isOver(alert, now);

/** Adds `here`, `distance` and `where` to each alert, and leaves out what is over or too far away to matter. `onWater`: warnings at sea count in full. */
export function placeAlerts(alerts, center, radius, known, now = Date.now(), onWater = false) {
  const finland = inFinland(center);
  const reach = new Map();
  const away = (id) => {
    if (!reach.has(id)) {
      const region = known?.get(id);
      reach.set(id, region?.geometry.coordinates.length ? distanceToOutline(center, region.geometry) : Infinity);
    }
    return reach.get(id);
  };
  const turned = (given) => (given.point ? { ...given, way: direction(center, given.point) } : given);
  return alerts.map(turned).flatMap((given) => {
    if (isOver(given, now)) return [];
    const alert = onWater && given.grade && !given.gradeWords ? { ...given, level: levelOf(given.kind, given.grade, true) } : given;
    // What concerns a saved area is shown however far it is.
    if (alert.onTrip) return [{ ...alert, here: false, distance: distance(center, alert.point), where: 'finland' }];
    const reaches = (far, limit) => far <= limit || alert.places;
    if (alert.here) return [{ ...alert, distance: alert.point ? distance(center, alert.point) : 0, where: 'here' }];
    if (alert.point) {
      const far = distance(center, alert.point);
      return !reaches(far, REACH[alert.colour] ?? Infinity) ? [] : [{ ...alert, ...(alert.colour && { level: GDACS_LEVELS[alert.colour][far <= DISASTER_NEAR || alert.places ? 'near' : 'far'] }), here: far <= Math.max(radius, 50000), distance: far, where: far <= radius ? 'here' : inFinland(alert.point) ? 'finland' : 'abroad' }];
    }
    if (alert.outline) {
      const far = distanceToOutline(center, alert.outline);
      return !reaches(far, NEIGHBOUR_REACH[alert.grade || 0]) && far > radius ? [] : [{ ...alert, here: far <= radius, distance: far, where: far <= radius ? 'here' : 'abroad' }];
    }
    const nearest = [...alert.regions].sort((a, b) => away(a) - away(b));
    const far = nearest.length ? away(nearest[0]) : Infinity;
    // `unsure`: without the outlines nobody can tell whether it holds here.
    return [{ ...alert, regions: nearest, here: far <= radius, distance: far, where: far <= radius ? 'here' : 'finland', remote: !finland && far > 300000, unsure: !known && alert.regions.length > 0 }];
  });
}

/** A route as a place for atPlaces(): what of it lies outside the open area. Null when nothing does. */
export function routePlace(name, points, center, radius) {
  const length = routeLength(points);
  const spots = sampleRoute(points, Math.min(ROUTE_SPOTS, Math.ceil(length / 1000) + 1));
  const outside = spots.filter((spot) => distance(spot, center) > radius).map(({ lat, lon }) => ({ lat, lon }));
  // Half the gap between two spots, so that nothing on the way slips through.
  return outside.length ? { ...outside[0], name, route: true, spots: outside, radius: Math.max(500, length / Math.max(1, spots.length - 1) / 2) } : null;
}
const touched = new WeakMap(); // place -> region -> whether the region reaches it
function touches(place, id, outline) {
  if (!touched.has(place)) touched.set(place, new Map());
  const seen = touched.get(place);
  if (!seen.has(id)) seen.set(id, isAt(place, (spot) => distanceToOutline(spot, outline)));
  return seen.get(id);
}
const isAt = (place, away, least = 0) => (place.spots || [place]).some((spot) => away(spot) <= Math.max(place.radius, least));

/** Adds the names of the saved areas where an official warning or a disaster holds. places: [{name, lat, lon, radius}], or a routePlace() */
export function atPlaces(alerts, places, known) {
  if (!places.length) return alerts;
  const names = (id) => {
    const outline = known?.get(id)?.geometry;
    return outline?.coordinates.length ? places.filter((place) => touches(place, id, outline)).map((place) => place.name) : [];
  };
  return alerts.map((alert) => {
    if (!alert.official) return alert; // the page's own readings are only about the open area
    const found = new Set(alert.point ? places.filter((p) => isAt(p, (spot) => distance(spot, alert.point), 50000)).map((p) => p.name) : alert.outline ? places.filter((p) => isAt(p, (spot) => distanceToOutline(spot, alert.outline))).map((p) => p.name) : alert.regions.flatMap(names));
    return found.size ? { ...alert, places: [...found], onRoute: places.some((place) => place.route && found.has(place.name)), underway: places.some((place) => place.underway && found.has(place.name)) } : alert;
  });
}

/** The worst level of each of the next days: here (no name), or in one saved area. */
export function dayLevels(alerts, name = null, days = 5, now = Date.now()) {
  const mine = alerts.filter((a) => (name == null ? a.here : a.places?.includes(name)));
  return Array.from({ length: days }, (_, i) => {
    const start = new Date(now);
    if (i) start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + i);
    const end = new Date(start);
    end.setHours(24, 0, 0, 0);
    const on = mine.filter((a) => (a.from ?? 0) < end.getTime() && (a.until ?? (a.from ?? now) + 1) > start.getTime());
    return { date: start.getTime(), level: Math.max(0, ...on.map((a) => a.level)), titles: [...new Set(on.filter((a) => a.level > 0).map((a) => a.title))] };
  });
}

/** How much an alert matters here and now: level first, then place, then time. */
export function weight(alert, now = Date.now()) {
  const place = alert.here ? 15 : alert.places ? 10 : alert.unsure ? 8 : alert.distance <= 100000 ? 4 : alert.where === 'abroad' || alert.remote ? -8 : 0;
  const time = isNow(alert, now) ? 3 : alert.from - now < 24 * HOUR ? 1 : -3;
  return alert.level * 10 + place + time;
}
export const SORTS = {
  weight: { label: 'Most important first', order: (a, b) => weight(b) - weight(a) || a.distance - b.distance || (a.from ?? 0) - (b.from ?? 0) },
  sent: { label: 'Newest first', order: (a, b) => (b.sent ?? b.from ?? 0) - (a.sent ?? a.from ?? 0) },
  from: { label: 'By starting time', order: (a, b) => (a.from ?? 0) - (b.from ?? 0) },
};
export const sortAlerts = (alerts, by = 'weight') => alerts.toSorted((SORTS[by] || SORTS.weight).order);

/** The list in parts, so that what is about you cannot be missed: [{key, title, list}], each with the most serious first. */
export function groupAlerts(alerts, finland = true) {
  const parts = {
    danger: { title: 'Danger to life, but not here', list: [] },
    here: { title: 'Here', list: [] },
    route: { title: 'On your way', list: [] },
    saved: { title: 'In your saved areas', list: [] },
    // Without the outlines nobody can say where these hold.
    unsure: { title: 'Somewhere in Finland, maybe here', list: [] },
    finland: { title: finland ? 'Elsewhere in Finland' : 'Elsewhere', list: [] },
    abroad: { title: 'Abroad', list: [] },
  };
  for (const alert of sortAlerts(alerts)) {
    const key = alert.here ? 'here' : alert.level >= EXTREME ? 'danger' : alert.onRoute ? 'route' : alert.places ? 'saved' : alert.unsure ? 'unsure' : alert.where === 'abroad' && finland ? 'abroad' : 'finland';
    parts[key].list.push(alert);
  }
  return Object.entries(parts).filter(([, { list }]) => list.length).map(([key, part]) => ({ key, ...part }));
}

/** Days of the same warning for here become one alert, with the other days under `also`. Expects a sorted list. */
export function joinAlerts(alerts) {
  const firsts = new Map();
  return alerts.flatMap((alert) => {
    const key = `${alert.kind}|${alert.grade ?? alert.level}|${alert.source}`;
    if (!alert.here || alert.point || !alert.official) return [alert];
    if (firsts.has(key)) { firsts.get(key).also.push(alert); return []; }
    const first = { ...alert, also: [] };
    firsts.set(key, first);
    return [first];
  });
}

// Midnight is easy to take for the wrong day, so what holds for whole days names the days alone.
const starts = (ms, now) => (formatClock(ms) === '00:00' ? comingDay(ms, now) : formatComing(ms, now));
const ends = (ms, now) => (['23:59', '00:00'].includes(formatClock(ms)) ? `the end of ${comingDay(ms - 60000, now)}` : formatComing(ms, now));
export function when(alert, now = Date.now()) {
  if (alert.past) return now - alert.from < 90 * 60000 ? `${Math.max(1, Math.round((now - alert.from) / 60000))} min ago` : formatComing(alert.from, now);
  if (alert.from > now) return alert.until ? `${starts(alert.from, now)} to ${ends(alert.until, now)}` : `from ${starts(alert.from, now)}`;
  return alert.until ? `now until ${ends(alert.until, now)}` : 'now';
}
/** Names of the regions: counties and sea areas first, as they say more than single towns. */
export function regionNames(alert, known) {
  const list = [...alert.regions].sort((a, b) => a.startsWith('municipality') - b.startsWith('municipality'));
  return [...new Set(list.map((id) => known?.get(id)?.name).filter(Boolean))];
}
export function placeText(alert, known) {
  const saved = alert.places ? alert.places.slice(0, 3).join(', ').replace(/^your/, alert.here ? 'your' : 'Your') : '';
  if (alert.here && !alert.point) return saved ? `Here and ${saved}` : 'Here';
  const names = regionNames(alert, known);
  const listed = names.length ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` and ${names.length - 2} more` : ''}` : '';
  // A route is long, so it matters where on it.
  if (saved && alert.onRoute && (alert.area || listed)) return `${saved}, ${alert.area || listed}`;
  if (saved) return saved;
  // Which way it is matters as much as how far. Across a continent the direction says little.
  if (alert.point) return alert.distance < 500 ? 'Here' : `${formatDistance(alert.distance)} ${alert.way && alert.distance < 1000000 ? `${alert.way} of here` : 'away'}`;
  return alert.area || listed || 'Finland';
}
/** For a fire that burns: which way the wind takes the smoke, from the forecast's hour that holds now. '' when nobody knows. */
export function smokeText(hours, now = Date.now()) {
  const hour = (hours || []).find((h) => h.t <= now && now < h.t + HOUR);
  if (!hour || !Number.isFinite(hour.from) || !(hour.wind >= 1)) return '';
  return `Wind from the ${compassPoint(hour.from)}, ${Math.round(hour.wind)} m/s: smoke moves ${compassPoint(hour.from + 180)}.`;
}
/** Serious enough, and here, so that what to do is seen without opening anything. */
export const tellsWhatToDo = (alert) => Boolean(alert.here && alert.level >= 2 && adviceOn(alert));
/** The worst level in each region over the next day, for the map: Map id -> {level, alerts}. */
export function regionLevels(alerts, now = Date.now()) {
  const levels = new Map();
  for (const alert of alerts) {
    if (!(alert.level > 0 || alert.grade > 0) || alert.from > now + 24 * HOUR || isOver(alert, now)) continue;
    for (const id of alert.regions) {
      const one = levels.get(id) || { level: 0, alerts: [] };
      one.level = Math.max(one.level, alert.level);
      one.alerts.push(alert);
      levels.set(id, one);
    }
  }
  return levels;
}

/** What deserves a window of its own: danger to life here, now or within the hour. */
export const extreme = (alerts, now = Date.now()) => alerts.filter((a) => a.level >= EXTREME && a.here && !isOver(a, now) && !(a.from > now + HOUR) && !(a.past && now - a.from > 6 * HOUR));

/** The parts that could not be read now: [{label, time, error}] */
/** Besides the official warnings: what else is looked through, and which alerts come from it. Everything that is not named here is the forecast's. */
const CHECKS = { lightning: ['lightning'], radiation: ['radiation'], quakes: ['quake'], kp: ['solar'], traffic: ['accident', 'closed'] };
/**
 * Which of them were read for this place and hold nothing serious here, and which are still on their way: {quiet: [key], waiting: [key]}.
 * What is not read here at all, or could not be, is in neither. states: key -> 'ready', 'waiting' or 'failed'. station: is radiation measured near here.
 */
export function quietChecks({ states, alerts, center, station }) {
  const finland = inFinland(center);
  const read = { forecast: true, lightning: seesLightning(center), radiation: finland && station, quakes: true, kp: true, traffic: finland };
  const named = Object.values(CHECKS).flat();
  const up = new Set(alerts.filter((a) => a.here && a.level > 0 && !a.official).map((a) => (named.includes(a.kind) ? Object.keys(CHECKS).find((key) => CHECKS[key].includes(a.kind)) : 'forecast')));
  const of = (state) => Object.keys(read).filter((key) => (read[key] || (key === 'radiation' && finland && state === 'waiting')) && states[key] === state && !up.has(key));
  return { quiet: of('ready'), waiting: of('waiting') };
}
export const unread = (warnings) => Object.values(warnings?.parts || {}).filter((part) => part.error);

/** What the bar at the top says. */
export function headline(all, now = Date.now()) {
  const saved = sortAlerts(all.alerts.filter((a) => !a.here && a.places && a.level > 0))[0];
  return { ...hereAndNow(all, now), saved: saved ? { level: saved.level, name: saved.onTrip ? saved.title.toLowerCase() : saved.places[0], title: saved.title } : null };
}
/** `placing`: the outlines, which tell where the warnings hold, are on their way. `spot`: {country, asked, loading, error} of js/spot-warnings.js, for the countries that answer for one place only. */
function hereAndNow({ alerts, warnings, state, center, spot = {}, placing = false }, now) {
  const covered = isCovered(center);
  const here = sortAlerts(alerts.filter((a) => a.here && a.level > 0));
  const worst = sortAlerts(alerts.filter((a) => a.level >= 2 && !a.here && !a.onTrip))[0];
  const failed = Boolean(spot.asked && spot.error) || covered && (state === 'error' || partsFor(center).some((key) => warnings?.parts[key]?.error));
  const [first, ...rest] = here;
  if (first) return { level: first.level, text: `${first.title}${first.past ? ',' : ''} ${first.past ? when(first, now) : isNow(first, now) ? 'now' : `from ${starts(first.from, now)}`}`, more: rest.length, failed };
  if (failed) return { level: null, text: 'Official warnings did not load', failed };
  // Something read long ago says nothing about now: a page that has slept over night must not say that all is calm.
  const oldest = covered ? Math.min(...partsFor(center).map((key) => warnings?.parts[key]?.time || Infinity)) : Infinity;
  if (now - oldest > HOUR / 2) return { level: null, text: `Checking warnings… Last read ${formatTime(oldest, now)}`, failed: false };
  if ((spot.asked && spot.loading) || !warnings || (covered && partsFor(center).some((key) => warnings.parts[key]?.pending && !(now - warnings.parts[key].time < HOUR / 4)))) return { level: null, text: 'Checking warnings…', failed: false };
  if (!covered && !spot.country) return { level: null, text: `This page has no official warnings for this country${worst ? `. Elsewhere: ${LEVELS[worst.level].name.toLowerCase()}, ${worst.title.toLowerCase()}` : ''}`, failed: false };
  // On the Swedish border what is nearby says more than the rest of Finland.
  const finland = inFinland(center) && !partsFor(center).includes('sweden');
  const elsewhere = alerts.filter((a) => !a.here && !a.onTrip && a.level > 0 && (finland ? a.where === 'finland' : a.official && a.distance <= 150000));
  const top = Math.max(0, ...elsewhere.map((a) => a.level));
  // Without the outlines nobody can say which of the warnings hold here.
  if (alerts.some((a) => a.unsure && (a.level > 0 || a.grade > 0))) return placing ? { level: null, text: 'Checking warnings…', failed: false } : { level: null, text: 'There are warnings in Finland, but the map of where did not load', failed: true };
  // Small official warnings are not worth the bar, but it must not say that there are none.
  const small = alerts.filter((a) => a.here && a.official && a.level === 0 && a.grade > 0);
  const what = small.length ? `Nothing serious here (${[...new Set(small.map((a) => a.title.toLowerCase()))].slice(0, 2).join(', ')})` : 'No official warnings here';
  return { level: null, text: top ? `${what}. ${finland ? 'Elsewhere in Finland' : 'Nearby'}: ${elsewhere.filter((a) => a.level === top).length} ${LEVELS[top].name.toLowerCase()}` : small.length || spot.country ? what : `${what} or ${finland ? 'elsewhere in Finland' : 'nearby'}`, failed: false };
}
