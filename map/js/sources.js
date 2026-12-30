// One function per outside source: fetch, then normalise to plain objects with lat/lon.
// The normalise* functions are pure and covered by the tests.
import { groundFromPostpass, groundQuery, groundSql } from './journey.js';
import { PLACE_CATEGORIES } from './config.js';
import { isSunUp } from './sun.js';
import { boxOf, meets, savedPlaces, savedWays, savedWaysAlong, savedWaysNear, searchSaved } from './packs.js';
import { fromOverpassWays, fromPostpassLines, pathsQuery, pathsSql } from './paths.js';
import { kindFromTags, readFacts } from './facts.js';
import { readNotices } from './notices.js';
import { readBackupHeights, readHeights } from './terrain.js';
import { fetchPathStations, fetchStreetWorks } from './street-works.js';
import { hasOulu } from './oulu.js';
import { boxAround, distance, fetchJson, fetchText, inFinland, inTurn, isTrial, NEAR_FIRST, nearestFirst, roadName, safeUrl, store, validPoint, within } from './util.js';

const ROAD = 'https://tie.digitraffic.fi/api';
export const roadJson = (path, options) => fetchJson(ROAD + path, { ...options, headers: { 'Digitraffic-User': 'area-research-map' } });

const text = (value) => (value == null ? '' : String(value));

function pointOf(feature) {
  const [lon, lat] = feature?.geometry?.type === 'Point' ? feature.geometry.coordinates : [];
  return validPoint(lat, lon) ? { lat, lon } : null;
}

const MOST = 25; // stations to ask for one by one; for more, one answer with all of them costs less
const KNOWN_MS = 4 * 60000;

/**
 * Readings of measuring stations by the road. Those of all stations are 7 MB to unpack, so a few are asked for one
 * by one. -> ask(wanted, signal) with wanted(point), giving [list of stations, {stations: [{id, sensorValues}]}].
 */
export function createReadings(path, needs, ask = roadJson) {
  let list;
  const known = new Map(); // id -> {id, sensorValues, at}
  const learn = ({ id, sensorValues = [] }) => known.set(id, { id, sensorValues: sensorValues.filter(({ name }) => needs(name)), at: Date.now() });
  return async function readings(wanted, signal) {
    list ??= ask(path).catch((error) => {
      list = undefined;
      throw error;
    });
    const stations = await list;
    const near = stations.features.filter((feature) => { const point = pointOf(feature); return point && wanted(point); }).map((feature) => feature.properties.id);
    const missing = near.filter((id) => !(Date.now() - known.get(id)?.at < KNOWN_MS));
    if (missing.length > MOST) (await ask(`${path}/data`, { signal })).stations.forEach(learn);
    else {
      const answers = await Promise.allSettled(missing.map((id) => ask(`${path}/${id}/data`, { signal })));
      answers.forEach(({ value }) => value && learn(value));
      if (missing.length && missing.length === near.length && answers.every(({ status }) => status === 'rejected')) throw answers[0].reason;
    }
    return [stations, { stations: [...known.values()] }];
  };
}

// --- Road cameras -----------------------------------------------------------------------------

export function normalizeCameras(data) {
  return data.features.flatMap((feature) => {
    const point = pointOf(feature);
    const p = feature.properties;
    const presets = (p.presets || []).filter((preset) => preset.inCollection !== false).map((preset) => text(preset.id));
    if (!point || !presets.length || (p.collectionStatus && p.collectionStatus !== 'GATHERING')) return [];
    if (isTrial(p.name)) return [];
    return [{ ...point, id: text(p.id ?? feature.id), name: roadName(p.name), presets }];
  });
}

export const fetchCameras = async () => normalizeCameras(await roadJson('/weathercam/v1/stations'));
/** A view of the city of Oulu has the camera in its id too, and comes in one size. */
export const cameraImage = (presetId, thumbnail) => (presetId.includes('/') ? `https://d2gakb5f3pwfh0.cloudfront.net/images/cameras/${presetId.split('/').map(encodeURIComponent).join('/')}.jpg` : `https://weathercam.digitraffic.fi/${encodeURIComponent(presetId)}.jpg${thumbnail ? '?thumbnail=true' : ''}`);

/** Names of the camera's views, by preset id. */
export async function fetchCameraViews(stationId, signal) {
  const data = await roadJson(`/weathercam/v1/stations/${encodeURIComponent(stationId)}`, { signal });
  return Object.fromEntries((data.properties?.presets || []).map((p) => [p.id, text(p.presentationName)]));
}

/** Last 24 h of images by preset id, oldest first: [{time, url}]. */
export async function fetchCameraHistory(stationId, signal) {
  const data = await roadJson(`/weathercam/v1/stations/${encodeURIComponent(stationId)}/history`, { signal });
  return Object.fromEntries((data.presets || []).map((preset) => [
    preset.id,
    (preset.history || [])
      .map((h) => ({ time: h.lastModified, url: safeUrl(h.imageUrl) }))
      .filter((h) => h.url)
      .sort((a, b) => new Date(a.time) - new Date(b.time)),
  ]));
}

// --- Road weather stations --------------------------------------------------------------------

const SENSORS = { ILMA: 'air', TIE_1: 'road', KESKITUULI: 'wind', MAKSIMITUULI: 'gust', ILMAN_KOSTEUS: 'humidity' };
const STALE_MS = 2 * 3600 * 1000;

export function normalizeStations(list, data, now = Date.now()) {
  const readings = new Map(data.stations.map((station) => {
    const values = {};
    for (const sensor of station.sensorValues || []) {
      const key = SENSORS[sensor.name];
      // Broken sensors keep reporting their last value for months, so old readings are dropped.
      if (!key || !Number.isFinite(sensor.value) || !(now - new Date(sensor.measuredTime) < STALE_MS)) continue;
      values[key] = sensor.value;
      if (!values.time || sensor.measuredTime > values.time) values.time = sensor.measuredTime;
    }
    return [String(station.id), values];
  }));
  return list.features.flatMap((feature) => {
    const point = pointOf(feature);
    const id = String(feature.properties.id ?? feature.id);
    const values = readings.get(id);
    return point && values?.time && !isTrial(feature.properties.name) ? [{ ...point, id, name: roadName(feature.properties.name), ...values }] : [];
  });
}

const roadStations = createReadings('/weather/v2/stations', (name) => Object.hasOwn(SENSORS, name));
/** Those of the roads, and around Oulu those beside the cycleways too. */
export async function fetchStations(wanted, center, signal) {
  const [roads, city] = await Promise.all([roadStations(wanted, signal), hasOulu(center) ? fetchPathStations(signal).catch(() => []) : []]);
  return [...normalizeStations(...roads), ...city];
}

// --- Traffic notices --------------------------------------------------------------------------

/** First coordinate of any GeoJSON geometry. */
function firstPosition(coordinates) {
  while (Array.isArray(coordinates?.[0])) coordinates = coordinates[0];
  return coordinates || [];
}

export function normalizeTraffic(data) {
  return data.features.flatMap((feature) => {
    const [lon, lat] = firstPosition(feature.geometry?.coordinates);
    const notice = feature.properties?.announcements?.[0];
    if (!validPoint(lat, lon) || !notice) return [];
    return [{
      lat, lon,
      id: text(feature.properties.situationId),
      type: /road.work/i.test(feature.properties.situationType) ? 'Road work' : 'Traffic notice',
      accident: /accident/i.test(feature.properties.trafficAnnouncementType),
      title: text(notice.title),
      notice: readNotices({ features: [feature] })[0] || null,
      where: text(notice.location?.description),
      start: notice.timeAndDuration?.startTime,
      end: notice.timeAndDuration?.endTime,
    }];
  });
}

const WORKS_REACH = 30000; // roadworks this far around are on the map too
/** Announcements of all Finland, which are few, and the roadworks around here. Around Oulu the city's own too; `cityFailed` tells when those did not come. */
export async function fetchTraffic(center, radius, signal) {
  if (!inFinland(center)) return [];
  const { west, south, east, north } = boxAround(center, Math.max(radius * 1.2, WORKS_REACH));
  const box = new URLSearchParams({ xMin: west.toFixed(3), yMin: south.toFixed(3), xMax: east.toFixed(3), yMax: north.toFixed(3) });
  let cityFailed = false;
  const [works, ...answers] = await Promise.all([
    fetchStreetWorks(center, signal).catch(() => { cityFailed = true; return []; }),
    roadJson('/traffic-message/v2/traffic-announcements', { signal }), roadJson(`/traffic-message/v2/roadworks?${box}`, { signal }),
  ]);
  return Object.assign([...answers.flatMap(normalizeTraffic), ...works], { cityFailed });
}

// --- Finnish Meteorological Institute -----------------------------------------------------------

export const FMI_WFS = 'https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature&storedquery_id=';
const FMI = `${FMI_WFS}fmi::`;

/**
 * FMI's "multipointcoverage" XML: a block of "lat lon time" lines and a block of value lines in the
 * same order. Returns [{lat, lon, time, <field>: number | null}].
 */
export function parseCoverage(xml, names) {
  const block = (tag) => (new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1] || '').trim().split('\n').filter(Boolean).map((line) => line.trim().split(/\s+/).map(Number));
  const fields = [...xml.matchAll(/<swe:field name="([^"]+)"/g)].map((match) => match[1]);
  const values = block('gml:doubleOrNilReasonTupleList');
  return block('gmlcov:positions').map(([lat, lon, time], i) => {
    const row = { lat, lon, time: time * 1000 };
    fields.forEach((field, k) => { if (names[field]) row[names[field]] = Number.isFinite(values[i]?.[k]) ? values[i][k] : null; });
    return row;
  });
}

const OBSERVED = { t2m: 'air', ws_10min: 'wind', wg_10min: 'gust', rh: 'humidity', snow_aws: 'snow', vis: 'visibility' };

/** The newest reading of each quantity at every station: [{lat, lon, id, name, time, <field>: number}]. */
export function readStations(xml, fields, unnamed) {
  const names = new Map();
  for (const [, id, body] of xml.matchAll(/<gml:Point gml:id="point-(\d+)"[^>]*>([\s\S]*?)<\/gml:Point>/g)) {
    const position = /<gml:pos>\s*(\S+)\s+(\S+)/.exec(body);
    if (position) names.set(position.slice(1).map((v) => Number(v).toFixed(4)).join(), { id, name: /<gml:name>([^<]*)/.exec(body)?.[1] || unnamed });
  }
  const stations = new Map();
  for (const { time, lat, lon, ...values } of parseCoverage(xml, fields)) {
    const key = [lat, lon].map((v) => v.toFixed(4)).join();
    // Rows are oldest first, so the newest reading of each quantity wins.
    const station = stations.get(key) || { lat, lon, id: `fmi-${names.get(key)?.id || key}`, name: names.get(key)?.name || unnamed };
    for (const [field, value] of Object.entries(values)) if (value != null) Object.assign(station, { [field]: value, time });
    stations.set(key, station);
  }
  return [...stations.values()].filter((s) => s.time);
}

// Snow depth -1 means bare ground.
export const normalizeObservations = (xml) => readStations(xml, OBSERVED, 'Weather station').map((s) => ({ ...s, fmi: true, ...(s.snow < 0 && { snow: 0 }) }));

export async function fetchObservations() {
  const start = `${new Date(Date.now() - 40 * 60000).toISOString().slice(0, 16)}:00Z`;
  return normalizeObservations(await fetchText(`${FMI}observations::weather::multipointcoverage&bbox=19,59.4,31.7,70.2&timestep=10&starttime=${start}&parameters=${Object.keys(OBSERVED)}`));
}

// --- Forecast ---------------------------------------------------------------------------------

const HOURLY = {
  temp: 'temperature_2m', rain: 'precipitation', rainChance: 'precipitation_probability', wind: 'wind_speed_10m',
  gust: 'wind_gusts_10m', wind120: 'wind_speed_120m', cloud: 'cloud_cover', visibility: 'visibility', from: 'wind_direction_10m',
};
const METEO = 'https://api.open-meteo.com/v1/forecast';
const HOUR = 3600000;

/** "2026-01-31T13:00" as the clock shows it at the place. */
export const localText = (ms, offset) => new Date(ms + offset).toISOString().slice(0, 16);

const withDaylight = (hours, point) => hours.map((hour) => ({
  ...hour, isDay: isSunUp(hour.t + HOUR / 2, point), isLight: isSunUp(hour.t + HOUR / 2, point, -6), isDark: !isSunUp(hour.t + HOUR / 2, point, -9),
}));

export function normalizeForecast(data, point) {
  const offset = (data.utc_offset_seconds || 0) * 1000;
  const toMs = (time) => Date.parse(`${time}Z`) - offset;
  const from = Math.floor(toMs(data.current.time) / HOUR) * HOUR;
  const hours = data.hourly.time.map((time, i) => ({
    time, t: toMs(time), ...Object.fromEntries(Object.entries(HOURLY).map(([key, name]) => [key, data.hourly[name]?.[i] ?? null])),
  }));
  return {
    now: { temp: data.current.temperature_2m, feels: data.current.apparent_temperature, wind: data.current.wind_speed_10m },
    hours: withDaylight(hours.filter((hour) => hour.t >= from), point),
    offset, timezone: text(data.timezone), source: { name: 'Open-Meteo', url: 'https://open-meteo.com/' },
  };
}

const FMI_HOURLY = { Temperature: 'temp', WindSpeedMS: 'wind', HourlyMaximumGust: 'gust', Precipitation1h: 'rain', PoP: 'rainChance', TotalCloudCover: 'cloud', Visibility: 'visibility', WindDirection: 'from' };

export function normalizeFmiForecast(xml, point) {
  const rows = parseCoverage(xml, FMI_HOURLY).filter((row) => row.temp != null);
  if (!rows.length) throw new Error('no forecast for this place');
  const timezone = 'Europe/Helsinki';
  const clock = new Date(rows[0].time).toLocaleString('sv-SE', { timeZone: timezone }).replace(' ', 'T');
  const offset = Date.parse(`${clock}Z`) - rows[0].time;
  const hours = rows.map(({ time, lat, lon, ...values }) => ({ time: localText(time, offset), t: time, wind120: null, ...values, rainChance: values.rainChance == null ? null : Math.round(values.rainChance) }));
  return {
    now: { temp: hours[0].temp, feels: null, wind: hours[0].wind },
    hours: withDaylight(hours, point), offset, timezone,
    source: { name: 'Finnish Meteorological Institute', url: 'https://en.ilmatieteenlaitos.fi/open-data' },
  };
}

async function fetchOpenMeteo(point, signal, fresh) {
  const query = new URLSearchParams({
    latitude: point.lat.toFixed(4), longitude: point.lon.toFixed(4), timezone: 'auto', forecast_days: 7, wind_speed_unit: 'ms',
    current: 'temperature_2m,apparent_temperature,wind_speed_10m', hourly: Object.values(HOURLY).join(','),
  });
  return normalizeForecast(await fetchJson(`${METEO}?${query}`, { signal, fresh }), point);
}

async function fetchFmiForecast(point, signal, fresh) {
  const until = `${new Date(Date.now() + 7 * 24 * HOUR).toISOString().slice(0, 13)}:00:00Z`;
  return normalizeFmiForecast(await fetchText(`${FMI}forecast::edited::weather::scandinavia::point::multipointcoverage&latlon=${point.lat.toFixed(4)},${point.lon.toFixed(4)}&timestep=60&endtime=${until}&parameters=${Object.keys(FMI_HOURLY)}`, { signal, fresh }), point);
}

/** MET Norway: hourly for two to three days, then every six hours, which is left out here. */
export function normalizeMetForecast(data, point) {
  const timezone = inFinland(point) ? 'Europe/Helsinki' : Intl.DateTimeFormat().resolvedOptions().timeZone;
  const steps = data.properties.timeseries.filter((step) => step.data.next_1_hours);
  if (!steps.length) throw new Error('no forecast for this place');
  const first = Date.parse(steps[0].time);
  const offset = Date.parse(`${new Date(first).toLocaleString('sv-SE', { timeZone: timezone }).replace(' ', 'T')}Z`) - first;
  const hours = steps.map((step) => {
    const now = step.data.instant.details;
    const next = step.data.next_1_hours.details;
    const t = Date.parse(step.time);
    return {
      time: localText(t, offset), t, temp: now.air_temperature ?? null, wind: now.wind_speed ?? null, from: now.wind_from_direction ?? null, gust: now.wind_speed_of_gust ?? null, cloud: now.cloud_area_fraction ?? null,
      rain: next.precipitation_amount ?? null, rainChance: next.probability_of_precipitation == null ? null : Math.round(next.probability_of_precipitation), wind120: null, visibility: null,
    };
  });
  const { details } = steps[0].data.instant;
  return {
    now: { temp: hours[0].temp, feels: details.apparent_air_temperature ?? null, wind: hours[0].wind },
    hours: withDaylight(hours, point), offset, timezone, source: { name: 'MET Norway', url: 'https://www.met.no/en' },
  };
}
// They ask for at most four decimals, so that answers can be shared between users.
const fetchMetForecast = async (point, signal, fresh) => normalizeMetForecast(await fetchJson(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${point.lat.toFixed(3)}&lon=${point.lon.toFixed(3)}`, { signal, fresh }), point);

/**
 * Asks the sources in turn for a fresh answer, the next one also when the one before takes long, and only then
 * settles for one that was saved earlier. attempts: [(fresh, signal) -> promise]. Gives the first error when none works.
 */
export async function firstOf(attempts, signal, patience = 6000) {
  const saved = new Set();
  try {
    return await inTurn(attempts.map((attempt) => async (stop) => {
      try {
        return await attempt(true, stop);
      } catch (error) {
        if (error.saved) saved.add(attempt);
        throw error;
      }
    }), signal, patience);
  } catch (problem) {
    if (signal?.aborted) throw problem;
    for (const attempt of attempts.filter((one) => saved.has(one))) {
      try {
        return await attempt(false, signal);
      } catch (error) {
        if (signal?.aborted) throw error;
      }
    }
    throw problem;
  }
}

/** A forecast that was saved some hours ago starts in the past: drop that part. */
export function fromNow(forecast, now = Date.now()) {
  const start = Math.floor(now / HOUR) * HOUR;
  if (forecast.hours[0]?.t >= start) return forecast;
  const hours = forecast.hours.filter((hour) => hour.t >= start);
  if (!hours.length) throw new Error('the saved forecast is too old');
  return { ...forecast, hours, now: { temp: hours[0].temp, feels: null, wind: hours[0].wind } };
}

/** Open-Meteo covers the world and has the most detail. FMI is next for the Nordic area, then MET Norway for the world. */
export const fetchForecast = (point, signal) => firstOf([fetchOpenMeteo, fetchFmiForecast, fetchMetForecast].map((source) => async (fresh, stop) => fromNow(await source(point, stop, fresh))), signal);

/** Ground height in metres for up to 100 points. */
/** For tens of thousands of points: only from pictures of the ground, which answer them all at once. */
export const fetchGridHeights = (points, signal) => firstOf([readHeights, readBackupHeights].map((source) => (fresh, stop) => source(points, stop)), signal);
export const fetchElevations = (points, signal) => firstOf([readHeights, fetchMeteoHeights, readBackupHeights].map((source) => (fresh, stop) => source(points, stop)), signal);

async function fetchMeteoHeights(points, signal) {
  const query = new URLSearchParams({ latitude: points.map((p) => p.lat.toFixed(5)).join(','), longitude: points.map((p) => p.lon.toFixed(5)).join(',') });
  const { elevation } = await fetchJson(`https://api.open-meteo.com/v1/elevation?${query}`, { signal });
  if (elevation?.length !== points.length) throw new Error('the server sent an unreadable answer');
  return elevation;
}

/** Current temperature and wind at several points at once, also from FMI for the Nordic area. */
export const fetchTemperatures = (points, signal) => firstOf([meteoTemperatures, fmiTemperatures].map((source) => (fresh, stop) => source(points, stop, fresh)), signal);
async function meteoTemperatures(points, signal, fresh) {
  const query = new URLSearchParams({
    latitude: points.map((p) => p.lat).join(','), longitude: points.map((p) => p.lon).join(','), current: 'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m', wind_speed_unit: 'ms',
  });
  const data = [await fetchJson(`${METEO}?${query}`, { signal, fresh })].flat();
  return points.map((point, i) => {
    const now = data[i]?.current || {};
    return { ...point, temp: now.temperature_2m, wind: now.wind_speed_10m, from: now.wind_direction_10m, gust: now.wind_gusts_10m };
  });
}
/** Every point with what the coverage has for it, without those it does not know. */
export function normalizeFmiTemperatures(xml, points) {
  const known = new Map(parseCoverage(xml, FMI_HOURLY).filter((row) => row.temp != null).map((row) => [`${row.lat.toFixed(3)},${row.lon.toFixed(3)}`, row]));
  const found = points.flatMap((point) => { const row = known.get(`${point.lat.toFixed(3)},${point.lon.toFixed(3)}`); return row ? [{ ...point, temp: row.temp, wind: row.wind, from: row.from, gust: row.gust }] : []; });
  if (!found.length) throw new Error('no forecast for this place');
  return found;
}
async function fmiTemperatures(points, signal, fresh) {
  const hour = `${new Date().toISOString().slice(0, 13)}:00:00Z`;
  return normalizeFmiTemperatures(await fetchText(`${FMI}forecast::edited::weather::scandinavia::point::multipointcoverage&timestep=60&starttime=${hour}&endtime=${hour}&parameters=Temperature,WindSpeedMS,WindDirection,HourlyMaximumGust${points.map(({ lat, lon }) => `&latlon=${lat},${lon}`).join('')}`, { signal, fresh }), points);
}

// --- Geomagnetic activity -----------------------------------------------------------------------

/** NOAA's Kp index in three-hour steps, about a week back and three days ahead: [{t, kp}]. */
export const normalizeKp = (data) => data
  .map((row) => ({ t: Date.parse(`${row.time_tag}Z`), kp: Number(row.kp) }))
  .filter((row) => Number.isFinite(row.t) && Number.isFinite(row.kp));

export const fetchKp = async () => normalizeKp(await fetchJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'));

// --- OpenStreetMap places and airfields ---------------------------------------------------------

/** Without the everyday services, which services.js fetches. */
const OUTDOORS = Object.fromEntries(Object.entries(PLACE_CATEGORIES).filter(([, category]) => !category.service));
export const PLACE_CAP = 150; // of each kind, the nearest
/** Airfields matter for drones well outside a small area. */
export const AIRFIELD_RADIUS = 15000;

const selector = (tags) => Object.entries(tags).map(([k, v]) => `["${k}"="${v}"]`).join('');
const SAME_PAD = 60; // metres
const isAirfield = (tags) => ['aerodrome', 'heliport', 'helipad'].includes(tags.aeroway);
const matches = (tags, wanted) => Object.entries(wanted).every(([k, v]) => tags[k] === v);

/** Those of the outdoor kinds that OpenStreetMap knows, or only one of them. */
const mapped = (only) => Object.entries(OUTDOORS).filter(([key, { match }]) => match.length && (!only || key === only));

/** only: one kind, without the airfields. */
export function placesQuery({ lat, lon }, radius, only = null) {
  const around = (r) => `(around:${Math.round(r)},${lat.toFixed(5)},${lon.toFixed(5)})`;
  const kinds = mapped(only).map(([key, { match }]) => (r) => `(${match.map((tags) => `nwr${selector(tags)}${key === 'parking' ? '["access"!~"^(private|no|customers|permit)$"]' : ''}${around(r)};`).join('')});out center ${PLACE_CAP};`);
  return `[out:json][timeout:25];
${only ? '' : `nwr["aeroway"~"^(aerodrome|heliport|helipad)$"]${around(Math.max(radius, AIRFIELD_RADIUS))};out center 200;
`}${[...(radius > NEAR_FIRST ? [NEAR_FIRST] : []), radius].flatMap((r) => kinds.map((ask) => ask(r))).join('\n')}`;
}

export function normalizePlaces(data) {
  // Overpass reports its own timeouts inside a successful answer.
  if (data.remark && /error|timed out/i.test(data.remark)) throw new Error('the place search ran out of time, try a smaller radius');
  const places = [];
  const airfields = [];
  const seen = new Set();
  for (const item of data.elements) {
    const tags = item.tags || {};
    const lat = item.lat ?? item.center?.lat;
    const lon = item.lon ?? item.center?.lon;
    const id = `${item.type}/${item.id}`;
    if (!validPoint(lat, lon) || seen.has(id)) continue;
    seen.add(id);
    const base = { lat, lon, id, name: text(tags['name:en'] || tags.name), url: `https://www.openstreetmap.org/${id}` };
    if (isAirfield(tags)) {
      airfields.push({ ...base, code: text(tags.icao), kind: tags.aeroway === 'aerodrome' ? 'Airfield' : 'Helipad' });
      continue;
    }
    const category = Object.keys(OUTDOORS).find((key) => PLACE_CATEGORIES[key].match.some((wanted) => matches(tags, wanted)));
    if (category) places.push({ ...base, category, kind: kindFromTags(tags, category), hours: text(tags.opening_hours), website: safeUrl(tags.website || tags['contact:website']), ...readFacts(tags, category) });
  }
  // Some helipads are drawn twice, as the pad and as its middle.
  const landing = airfields.filter((one, i) => one.name || !airfields.some((other, j) => j !== i && (other.name || j < i) && distance(one, other) < SAME_PAD));
  // The kinds there is more of than was asked for.
  const capped = Object.entries(Object.groupBy(places, (p) => p.category)).filter(([, some]) => some.length >= PLACE_CAP).map(([key]) => key);
  return { places, airfields: landing, capped, truncated: capped.length > 0 };
}

const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
/** The same question as placesQuery, for Postpass, which takes SQL. It searches a box, so the corners are cut off later. */
export function placesSql(center, radius, only = null) {
  const inBox = (r) => {
    const { west, south, east, north } = boxAround(center, r);
    return `geom && ST_MakeEnvelope(${west},${south},${east},${north},4326)`;
  };
  const has = (tags) => `(${Object.entries(tags).map(([k, v]) => `tags->>${quote(k)}=${quote(v)}`).join(' AND ')})`;
  const kinds = mapped(only).map(([key, { match }]) => [key, `(${match.map(has).join(' OR ')})`]);
  const open = `NOT (COALESCE(tags->>'amenity','')='parking' AND COALESCE(tags->>'access','') IN ('private','no','customers','permit'))`;
  const airfields = `(SELECT osm_type, osm_id, tags, ST_PointOnSurface(geom) AS geom FROM postpass_pointpolygon WHERE ${inBox(Math.max(radius, AIRFIELD_RADIUS))} AND tags->>'aeroway' IN ('aerodrome','heliport','helipad') ORDER BY ${nearestFirst(center)} LIMIT 200)
    UNION ALL `;
  return `${only ? '' : airfields}(SELECT osm_type, osm_id, tags, ST_PointOnSurface(geom) AS geom FROM (SELECT *, row_number() OVER (PARTITION BY kind ORDER BY away) AS place FROM (
      SELECT osm_type, osm_id, tags, geom, CASE ${kinds.map(([key, is]) => `WHEN ${is} THEN ${quote(key)}`).join(' ')} END AS kind, ${nearestFirst(center)} AS away
      FROM postpass_pointpolygon WHERE ${inBox(radius)} AND (${kinds.map(([, is]) => is).join(' OR ')}) AND ${open}) AS found) AS ranked WHERE place <= ${PLACE_CAP})`;
}

const OSM_TYPES = { N: 'node', W: 'way', R: 'relation' };
/** Postpass's answer in the shape Overpass uses. */
export const fromPostpass = (data, center, radius) => ({
  elements: data.features.flatMap((feature) => {
    const point = pointOf(feature);
    const { osm_type: type, osm_id: id, tags } = feature.properties;
    const reach = tags?.aeroway ? Math.max(radius, AIRFIELD_RADIUS) : radius;
    return point && OSM_TYPES[type] && distance(center, point) <= reach ? [{ type: OSM_TYPES[type], id, tags, ...point }] : [];
  }),
});

const overpass = (url, timeout) => ({ url, ask: (center, radius, signal) => fetchJson(url, { method: 'POST', body: new URLSearchParams({ data: placesQuery(center, radius) }), signal, timeout }) });
const POSTPASS = 'https://postpass.geofabrik.de/api/interpreter';
export const PRIVATE_COFFEE = 'https://overpass.private.coffee/api/interpreter';
// Not overpass-api.de: its owner asks every site that uses it to show an e-mail address.
const PLACE_SERVERS = [
  { url: POSTPASS, ask: async (center, radius, signal) => fromPostpass(await fetchJson(POSTPASS, { method: 'POST', body: new URLSearchParams({ data: placesSql(center, radius) }), signal, timeout: 25000 }), center, radius) },
  overpass(PRIVATE_COFFEE, 40000),
];

const ask = async (url, body, signal) => fetchJson(url, { method: 'POST', body: new URLSearchParams(body), signal, timeout: 25000 });
/** Rows from the map database. */
export const askMap = async (sql, signal) => (await fetchJson(POSTPASS, { method: 'POST', body: new URLSearchParams({ 'options[geojson]': 'false', data: sql }), signal, timeout: 60000 })).result;

/** A saved area answers at once and without a connection; when it is old, it is only the last resort. */
async function savedOr(box, signal, live) {
  const saved = await savedWays(box);
  if (saved?.fresh) return saved.ways;
  try {
    return await live();
  } catch (error) {
    if (signal?.aborted) throw error;
    const ways = saved?.ways || await savedWaysNear(box).catch(() => null);
    if (ways) return ways;
    throw error;
  }
}
/** Paths and roads in a box, for routes that follow them. */
export const fetchWays = (box, signal, fewer) => savedOr(box, signal, () => firstOf([
  async (fresh, stop) => fromPostpassLines(await ask(POSTPASS, { 'options[geojson]': 'false', data: pathsSql(box, fewer) }, stop)),
  async (fresh, stop) => fromOverpassWays(await ask(PRIVATE_COFFEE, { data: pathsQuery(box) }, stop)),
], signal, 8000));
/** Paths and roads in several boxes beside a route: {ways, reach}, whole within `reach` metres of the route. */
export async function fetchWaysBeside(points, boxes, signal) {
  const saved = await savedWaysAlong(points).catch(() => null);
  const all = boxes.reduce((a, b) => ({ west: Math.min(a.west, b.west), east: Math.max(a.east, b.east), south: Math.min(a.south, b.south), north: Math.max(a.north, b.north) }));
  const within = (ways) => ways.filter(({ line }) => { const box = boxOf(line); return boxes.some((one) => meets(one, box)); });
  if (saved?.fresh) return { ways: within(saved.ways(all)), reach: saved.reach };
  try {
    return { ways: await firstOf([
      async (fresh, stop) => fromPostpassLines(await ask(POSTPASS, { 'options[geojson]': 'false', data: pathsSql(boxes) }, stop)),
      async (fresh, stop) => fromOverpassWays(await ask(PRIVATE_COFFEE, { data: pathsQuery(boxes) }, stop)),
    ], signal, 8000) };
  } catch (error) {
    if (signal?.aborted) throw error;
    const ways = saved?.ways(all) || await savedWaysNear(all).catch(() => null);
    if (ways) return { ways: within(ways), reach: saved?.reach || 0 };
    throw error;
  }
}
/** The paths and roads that a route follows or touches, with what they are made of. */
export const fetchGround = (points, signal) => savedOr(boxOf(points), signal, () => firstOf([
  async (fresh, stop) => groundFromPostpass(await ask(POSTPASS, { 'options[geojson]': 'false', data: groundSql(points) }, stop)),
  async (fresh, stop) => fromOverpassWays(await ask(PRIVATE_COFFEE, { data: groundQuery(points) }, stop)),
], signal, 8000));

/**
 * The place servers are free and shared, and lock out anyone who keeps asking. So: remember recent
 * answers, and leave a server alone for as long as it is busy (504) or has had enough of us (429).
 */
const recentPlaces = [];
const REUSE_MS = 12 * 3600000;
const WAIT_MS = { 429: 30 * 60000, 504: 60000 };

export async function fetchPlaces(center, radius, signal) {
  // An answer for a bigger circle around this one will do, unless it was cut short.
  const reach = (r) => Math.max(r, AIRFIELD_RADIUS);
  const known = recentPlaces.find((r) => {
    const shift = distance(r.center, center);
    return r.data.truncated ? r.radius === radius && shift < 1 : shift + radius <= r.radius && shift + reach(radius) <= reach(r.radius);
  });
  if (known) return known.data;

  const pauses = store.get('pauses', {});
  let lastError;
  const saved = store.get('places', []);
  // The same area as earlier today: nothing has changed that is worth another 200 kB.
  const earlier = saved.find((s) => s.radius === radius && distance(s.center, center) < 1);
  // An answer without `capped` is from a version that did not ask for the nearest.
  if (Date.now() - earlier?.time < REUSE_MS && earlier.data.capped) return earlier.data;
  const free = PLACE_SERVERS.filter(({ url }) => !(pauses[url] > Date.now()));
  try {
    // The second server is asked as well when the first one takes long.
    const data = free.length > 0 && await inTurn(free.map(({ url, ask }) => async (stop) => {
      try {
        return normalizePlaces(await ask(center, radius, stop));
      } catch (error) {
        if (WAIT_MS[error.status]) store.set('pauses', { ...store.get('pauses', {}), [url]: Date.now() + WAIT_MS[error.status] });
        throw error;
      }
    }), signal);
    if (data) {
      recentPlaces.unshift({ center, radius, data });
      recentPlaces.length = Math.min(recentPlaces.length, 10);
      store.set('places', [{ center, radius, data, time: Date.now() }, ...saved.filter((s) => distance(s.center, center) > 1 || s.radius !== radius)].slice(0, 4));
      return data;
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    lastError = error;
  }
  // Places do not change much, so an older answer for the same area beats none.
  if (earlier) return { ...earlier.data, saved: earlier.time };
  const pack = await savedPlaces(center, radius);
  if (pack?.places) return { ...pack.places, saved: pack.time };
  const minutes = Math.ceil((Math.min(...PLACE_SERVERS.map(({ url }) => store.get('pauses', {})[url] || 0)) - Date.now()) / 60000);
  if (minutes > 0) throw new Error(`the place servers are busy and ask for a pause of ${minutes} min`);
  throw lastError || new Error('the place servers are busy');
}

// --- LIPAS: Finland's national register of sports and outdoor facilities -----------------------------

const LIPAS_CAP = 3000;
const LIPAS = 'https://lipas.fi/geoserver/lipas/ows';
const LIPAS_CATEGORY = new Map(Object.entries(PLACE_CATEGORIES).flatMap(([key, { lipas = [] }]) => lipas.map((code) => [code, key])));

/** Shorter than the register's own words. */
const LIPAS_KINDS = { 202: 'Camp site', 204: 'Observation tower', 206: 'Cooking shelter', 301: 'Lean-to or kota', 302: 'Hut', 304: 'Outdoor lodge' };
export const normalizeLipas = (data) => data.features.flatMap((feature) => {
  const point = pointOf(feature);
  const p = feature.properties;
  const category = LIPAS_CATEGORY.get(p.tyyppikoodi);
  return point && category ? [{ ...point, id: `lipas/${p.id}`, lipasId: p.id, category, name: text(p.nimi_fi), kind: LIPAS_KINDS[p.tyyppikoodi] || text(p.tyyppi_nimi_en).trim(), about: text(p.lisatieto_fi).trim().replace(/^([\s\S]{300}\S*)\s[\s\S]+$/, '$1…'), website: safeUrl(p.www), town: text(p.kunta_nimi_fi), lipas: true }] : [];
});

export async function fetchLipas(center, radius, signal, codes = [...LIPAS_CATEGORY.keys()]) {
  if (!inFinland(center)) return [];
  const { west, south, east, north } = boxAround(center, radius);
  const query = new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:4326', typeNames: 'lipas:lipas_kaikki_pisteet', count: LIPAS_CAP,
    propertyName: 'the_geom,id,tyyppikoodi,tyyppi_nimi_en,nimi_fi,lisatieto_fi,www,kunta_nimi_fi',
    cql_filter: `BBOX(the_geom,${west},${south},${east},${north},'EPSG:4326') AND tyyppikoodi IN (${codes})`,
  });
  return normalizeLipas(await fetchJson(`${LIPAS}?${query}`, { signal }));
}

/** One list from both sources. A place that both know is kept once, with what either says about it. */
export function mergePlaces(osm, lipas) {
  const merged = osm.map((place) => ({ ...place }));
  const byCategory = Object.groupBy(merged, (place) => place.category);
  for (const place of lipas) {
    const twin = (byCategory[place.category] || []).find((other) => !other.lipas && distance(other, place) < 120);
    if (twin) Object.assign(twin, { lipas: true, lipasId: place.lipasId, kind: place.kind, name: twin.name || place.name, about: place.about || twin.about, website: twin.website || place.website });
    else merged.push(place);
  }
  return merged;
}

/**
 * Both place sources together. `show` gets the first one's places while the other is still working.
 * airfields is null when OpenStreetMap, the only source for them, did not answer.
 */
export async function fetchAllPlaces(center, radius, signal, show) {
  let osm = null;
  let lipas = null;
  const combine = (more) => ({ places: mergePlaces(osm?.places || [], lipas || []), airfields: osm?.airfields ?? null, capped: osm?.capped || [], truncated: osm?.truncated || lipas?.length >= LIPAS_CAP, saved: osm?.saved, ...more });
  const problems = {};
  await Promise.all([
    fetchPlaces(center, radius, signal).then((data) => { osm = data; if (!lipas && !problems.lipas) show(combine({ waiting: true })); }, (error) => { problems.osm = error; }),
    fetchLipas(center, radius, signal).catch(async (error) => (await savedPlaces(center, radius))?.lipas || Promise.reject(error)).then((data) => { lipas = data; if (data.length && !osm && !problems.osm) show(combine({ waiting: true })); }, (error) => { problems.lipas = error; }),
  ]);
  if (!osm && !lipas?.length) throw problems.osm;
  return combine({ osmError: problems.osm?.message, lipasError: problems.lipas?.message });
}

/** One outdoor kind around the middle of another town, from both. `partial`: one of them did not answer. */
export async function fetchOutdoorIn(kind, town, radius) {
  const { match, lipas: codes } = PLACE_CATEGORIES[kind];
  const body = (data) => ({ method: 'POST', body: new URLSearchParams({ data }) });
  const [osm, lipas] = await Promise.allSettled([
    match.length ? inTurn([
      async (signal) => fromPostpass(await fetchJson(POSTPASS, { ...body(placesSql(town, radius, kind)), signal, timeout: 40000 }), town, radius),
      (signal) => fetchJson(PRIVATE_COFFEE, { ...body(placesQuery(town, radius, kind)), signal, timeout: 40000 }),
    ]).then((data) => normalizePlaces(data).places) : [],
    codes ? fetchLipas(town, radius, undefined, codes) : [],
  ]);
  const known = [osm, lipas].filter(({ status, value }) => status === 'fulfilled' && value.length);
  const failed = [osm, lipas].find(({ status }) => status === 'rejected');
  if (failed && !known.length) throw failed.reason;
  return { places: within(mergePlaces(osm.value || [], lipas.value || []).filter(({ category }) => category === kind), town, radius), partial: Boolean(failed) };
}

// --- OpenAerialMap: openly licensed drone and other aerial imagery --------------------------------

/** Reads the saved catalogue; see tools/update-imagery.mjs for why it is saved. */
export function normalizeImagery(data) {
  const images = data.results.flatMap((item) => {
    if (!['Polygon', 'MultiPolygon'].includes(item.geojson?.type)) return [];
    const tiles = text(item.properties?.tms).replace(/^http:/, 'https:');
    return [{
      id: text(item._id), title: text(item.title) || 'Untitled',
      outline: { type: item.geojson.type, coordinates: item.geojson.coordinates },
      drone: item.platform === 'uav', platform: text(item.platform), provider: text(item.provider),
      date: text(item.acquisition_end).slice(0, 10), gsd: item.gsd,
      tiles: safeUrl(tiles) && ['{z}', '{x}', '{y}'].every((part) => tiles.includes(part)) ? tiles : null,
    }];
  });
  return { updated: data.updated, images: images.sort((a, b) => b.drone - a.drone || b.date.localeCompare(a.date)) };
}

export const fetchImagery = async () => normalizeImagery(await fetchJson(new URL('../data/imagery.json', import.meta.url).href, { priority: 'low' }));

// --- Place search -----------------------------------------------------------------------------

const NEARBY = 0.3; // degrees of latitude to each side in which a place is preferred: about 33 km
const MOST_FOUND = 6;
/** title, then what and where it is. name joins the title and the town, for lists that have room for one line. */
function namedPlace(point, title, kind, town, country, center) {
  const where = [...new Set([town, !(center && inFinland(center) && country === 'Finland') && country])].filter((part) => part && part !== title);
  return { lat: point.lat, lon: point.lon, name: [title, town !== title && town].filter(Boolean).join(', '), title, kind, about: [kind, ...where].filter(Boolean).join(', ') };
}
const countries = new Intl.DisplayNames(['en'], { type: 'region' });
/** In English like the page: the services answer in the languages of the country, such as "Suomi / Finland". */
const countryOf = (code, name) => (/^[a-z]{2}$/i.test(code || '') ? countries.of(code.toUpperCase()) : text(name));
const ROADS = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|road)(_link)?$/;
/** What it is, from the key and value of its OpenStreetMap tag. */
export function kindOf(key, value, wider) {
  if (key === 'highway' && ROADS.test(value)) return 'street';
  if (key === 'shop') return value === 'yes' ? 'shop' : `${text(value).replaceAll('_', ' ')} shop`.replace(/(store|market|agency|agent|kiosk|bakery|boutique|mall|hairdresser|optician) shop$/, '$1');
  return text(['administrative', 'yes'].includes(value) ? wider || key : value).replaceAll('_', ' ');
}
/** The same street or stop can come in several pieces, and a city also as its municipality, suburb and district. */
const PARTS = new Set(['suburb', 'city district', 'municipality', 'county', 'state']);
const withoutTwins = (places) => places.filter((place, i) => !places.some((other, j) => other !== place && other.title === place.title
  && ((j < i && other.about === place.about && distance(place, other) < 2000) || (PARTS.has(place.kind) && ['city', 'town'].includes(other.kind) && distance(place, other) < 10000))))
  .slice(0, MOST_FOUND).map(({ kind, ...place }) => place);
export const normalizeNominatim = (results, center) => withoutTwins(results.flatMap((r) => {
  const point = { lat: Number(r.lat), lon: Number(r.lon) };
  const a = r.address || {};
  const title = text(r.name) || [a.road, a.house_number].filter(Boolean).join(' ') || text(r.display_name).split(',')[0];
  const kind = r.name ? kindOf(r.category, r.type, r.addresstype) : '';
  // A village can lie in a town of the same name, so the wider names come after the narrow ones.
  const town = [a.city, a.town, a.village, a.municipality, a.county].map((name) => text(name)).find((name) => name && name !== title) || '';
  return validPoint(point.lat, point.lon) && title ? [namedPlace(point, title, kind, town, countryOf(a.country_code, a.country), center)] : [];
}));
/** Only roughly where the area is, as the service needs no more than that to prefer what is near. */
async function searchNominatim(query, center, signal) {
  const params = new URLSearchParams({ format: 'jsonv2', addressdetails: 1, limit: 10, q: query });
  if (center) {
    const [lat, lon] = [center.lat, center.lon].map((degree) => Math.round(degree * 10) / 10);
    const wide = NEARBY / Math.max(0.1, Math.cos(lat * Math.PI / 180));
    params.set('viewbox', [lon - wide, lat + NEARBY, lon + wide, lat - NEARBY].map((degree) => degree.toFixed(2)).join());
  }
  return normalizeNominatim(await fetchJson(`https://nominatim.openstreetmap.org/search?${params}`, { signal, timeout: 9000 }), center);
}
export const normalizePhoton = (data, center) => withoutTwins(data.features.flatMap((feature) => {
  const point = pointOf(feature);
  const { name, street, housenumber, city, state, country, countrycode, osm_key: key, osm_value: value } = feature.properties;
  const title = text(name) || [street, housenumber].filter(Boolean).map((part) => text(part)).join(' ') || text(city);
  return point && title ? [namedPlace(point, title, name && value ? kindOf(key, value) : '', text(city) || text(state), countryOf(countrycode, country), center)] : [];
}));
const searchPhoton = async (query, center, signal) => normalizePhoton(await fetchJson(`https://photon.komoot.io/api/?${new URLSearchParams({ q: query, limit: 10, ...(center && { lat: center.lat.toFixed(1), lon: center.lon.toFixed(1) }) })}`, { signal, timeout: 9000 }), center);
/** [{lat, lon, name, title, about}], those near the center before others that fit as well. The world's place names, or those of the saved areas when no search service can be reached. */
export async function searchPlace(query, center = null) {
  try {
    const attempts = [(signal) => searchNominatim(query, center, signal), (signal) => searchPhoton(query, center, signal)];
    // Both can fail for a moment. The first allows one question per second.
    if (navigator.onLine !== false) attempts.push((signal) => new Promise((resolve) => { setTimeout(resolve, 1500); }).then(() => searchNominatim(query, center, signal)));
    const found = await inTurn(attempts, null, 4000);
    return found.length ? found : await searchSaved(query);
  } catch (error) {
    const saved = await searchSaved(query);
    if (saved.length) return saved;
    throw error;
  }
}
