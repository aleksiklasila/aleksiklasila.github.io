// What the air and the sea are like: air quality, pollen, sea level, waves and water temperature.
import { readStations } from './sources.js';
import { distance, fetchJson, fetchText, inFinland } from './util.js';

const HOUR = 3600000;
const FMI = 'https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature&storedquery_id=';
const since = (hours) => `${new Date(Date.now() - hours * HOUR).toISOString().slice(0, 13)}:00:00Z`;
const orNull = (value) => (Number.isFinite(value) ? value : null);

// --- Air ------------------------------------------------------------------------------------------

/** European air quality index, 0 is best. */
export const AIR_STEPS = [[20, 'Good', '#4ade80'], [40, 'Fair', '#a3e635'], [60, 'Moderate', '#facc15'], [80, 'Poor', '#fb923c'], [100, 'Very poor', '#ef4444'], [Infinity, 'Extremely poor', '#c084fc']];
export const airStep = (index) => { const [, label, color] = AIR_STEPS.find(([limit]) => index <= limit); return { label, color }; };
/** The Finnish index that stations report, 1 to 5. */
export const STATION_AIR = ['Good', 'Satisfactory', 'Fair', 'Poor', 'Very poor'];

const POLLEN = { alder_pollen: 'alder', birch_pollen: 'birch', grass_pollen: 'grass', mugwort_pollen: 'mugwort' };

export function normalizeAir(data, now = Date.now()) {
  const offset = (data.utc_offset_seconds || 0) * 1000;
  const { current } = data;
  if (!Number.isFinite(current?.european_aqi)) throw new Error('there is no air quality model for this place');
  const hours = data.hourly.time.map((time, i) => ({ time, t: Date.parse(`${time}Z`) - offset, index: data.hourly.european_aqi[i] }))
    .filter((hour) => Number.isFinite(hour.index) && hour.t > now - HOUR && hour.t < now + 24 * HOUR);
  return {
    index: current.european_aqi, pm25: orNull(current.pm2_5), pm10: orNull(current.pm10), no2: orNull(current.nitrogen_dioxide), ozone: orNull(current.ozone),
    // Only Europe has a pollen model, and only for the season.
    pollen: Object.entries(POLLEN).flatMap(([key, name]) => (current[key] > 0 ? [{ name, amount: current[key] }] : [])).sort((a, b) => b.amount - a.amount),
    worst: hours.length ? hours.reduce((a, b) => (b.index > a.index ? b : a)) : null,
  };
}

export const normalizeAirStations = (xml) => readStations(xml, { AQINDEX_PT1H_avg: 'index', PM25_PT1H_avg: 'pm25' }, 'Air quality station')
  .filter((s) => s.index >= 1).map((s) => ({ ...s, index: Math.min(5, Math.round(s.index)) }));

async function fetchModel(center, signal) {
  const query = new URLSearchParams({
    latitude: center.lat.toFixed(3), longitude: center.lon.toFixed(3), timezone: 'auto', forecast_days: 2,
    current: ['european_aqi', 'pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone', ...Object.keys(POLLEN)].join(), hourly: 'european_aqi',
  });
  return normalizeAir(await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${query}`, { signal, timeout: 15000 }));
}
const fetchAirStations = async (signal) => normalizeAirStations(await fetchText(`${FMI}urban::observations::airquality::hourly::multipointcoverage&bbox=19,59.4,31.7,70.2&starttime=${since(3)}&parameters=AQINDEX_PT1H_avg,PM25_PT1H_avg`, { signal, timeout: 20000 }));

/** {model, station}: a model for the exact place, and the nearest station within 50 km. Either may be null. */
export async function fetchAir(center, signal) {
  const [model, stations] = await Promise.allSettled([fetchModel(center, signal), inFinland(center) ? fetchAirStations(signal) : []]);
  if (signal?.aborted) throw signal.reason;
  const near = (stations.value || []).map((s) => ({ ...s, distance: distance(center, s) })).filter((s) => s.distance < 50000).sort((a, b) => a.distance - b.distance);
  if (!model.value && !near.length) throw model.reason;
  return { model: model.value || null, station: near[0] || null };
}

// --- Sea ------------------------------------------------------------------------------------------

/** Tide gauges and wave buoys. Level is in cm from the average, waves in metres. */
export const normalizeSea = (xml, name) => readStations(xml, { WATLEV: 'level', TW_PT1H_AVG: 'water', TWATER: 'water', WaveHs: 'waves' }, name)
  .map((s) => (Number.isFinite(s.level) ? { ...s, level: Math.round(s.level / 10) } : s));

export async function fetchSea(signal) {
  const read = async (query, name) => normalizeSea(await fetchText(`${FMI}fmi::observations::${query}::multipointcoverage&starttime=${since(3)}`, { signal }), name);
  const results = await Promise.allSettled([read('mareograph', 'Tide gauge'), read('wave', 'Wave buoy')]);
  const found = results.flatMap((r) => r.value || []);
  if (!found.length) throw results.find((r) => r.reason)?.reason || new Error('there are no readings now');
  return found;
}

/** Where MET Norway's sea forecast may have something. On land far from the sea it comes back empty. */
const hasSeaForecast = ({ lat, lon }) => lat > 53.5 && lat < 72 && lon > -1 && lon < 33;
/** -> {lat, lon, hours: [{t, waves, from, water}]} for the nearest water, or null */
export function normalizeSeaForecast({ geometry, properties }) {
  const [lon, lat] = geometry.coordinates;
  const hours = properties.timeseries.map(({ time, data }) => {
    const now = data.instant.details;
    return { t: Date.parse(time), waves: now.sea_surface_wave_height ?? null, from: now.sea_surface_wave_from_direction ?? null, water: now.sea_water_temperature ?? null };
  }).filter((hour) => Number.isFinite(hour.t) && (hour.waves !== null || hour.water !== null));
  return hours.length ? { lat, lon, hours } : null;
}
export const fetchSeaForecast = async (point, signal) => (hasSeaForecast(point)
  ? normalizeSeaForecast(await fetchJson(`https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${point.lat.toFixed(3)}&lon=${point.lon.toFixed(3)}`, { signal }))
  : null);
/** What it is like now and how high the waves get on each of the coming days: {now, days: [{date, waves}]}, or null when the forecast is over. dateOf: time -> '2026-12-30' */
export function seaAhead(forecast, dateOf, now = Date.now(), most = 5) {
  const ahead = (forecast?.hours || []).filter((hour) => hour.t > now - HOUR);
  if (!ahead.length) return null;
  const days = Map.groupBy(ahead.filter((hour) => hour.waves !== null), (hour) => dateOf(hour.t));
  return { now: ahead[0], days: [...days].slice(0, most).map(([date, hours]) => ({ date, waves: Math.max(...hours.map((hour) => hour.waves)) })) };
}
