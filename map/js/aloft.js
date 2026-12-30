// The air a drone flies in: wind, temperature and moisture at some heights, how far one can see and where the clouds
// begin. From the Harmonie model of the Finnish Meteorological Institute, for the Nordic countries, 66 hours ahead.
import { assessHour, bestWindow, tenth } from './conditions.js';
import { parseCoverage } from './sources.js';
import { fetchText } from './util.js';

const HOUR = 3600000;
const HARMONIE = 'https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature&storedquery_id=fmi::forecast::harmonie::';
export const HEIGHTS = [30, 60, 120];
const AT_HEIGHT = { WindSpeedMS: 'wind', WindDirection: 'from', Temperature: 'temp', Humidity: 'humidity' };
const BELOW = { Visibility: 'visibility', CloudBase: 'cloudBase' };
/** Farther out the model has nothing, and the question would only take time. */
export const hasAloft = ({ lat, lon }) => lat > 54 && lat < 72 && lon > 4 && lon < 32;

/** Moisture freezes on the propellers in air this cold and this damp. */
export const isIcing = ({ temp, humidity }) => temp != null && humidity != null && temp <= 0 && humidity > 95;

/** levels: [[height, xml]] -> [{t, levels: [{height, wind, from, temp, humidity}], visibility, cloudBase}] */
export function normalizeAloft(levels, surface) {
  const hours = new Map();
  const at = (t) => hours.get(t) || hours.set(t, { t, levels: [], visibility: null, cloudBase: null }).get(t);
  for (const { time, visibility, cloudBase } of parseCoverage(surface, BELOW)) if (visibility != null) Object.assign(at(time), { visibility, cloudBase });
  for (const [height, xml] of levels) {
    for (const { time, wind, from, temp, humidity } of parseCoverage(xml, AT_HEIGHT)) if (wind != null) at(time).levels.push({ height, wind, from, temp, humidity });
  }
  return [...hours.values()].sort((a, b) => a.t - b.t);
}

export async function fetchAloft(point, signal, now = Date.now()) {
  if (!hasAloft(point)) return [];
  const iso = (ms) => `${new Date(ms).toISOString().slice(0, 13)}:00:00Z`;
  const ask = (query, names) => fetchText(`${HARMONIE}${query}&latlon=${point.lat.toFixed(4)},${point.lon.toFixed(4)}&timestep=60&starttime=${iso(now)}&endtime=${iso(now + 66 * HOUR)}&parameters=${Object.keys(names)}`, { signal, timeout: 20000 });
  const [surface, ...levels] = await Promise.all([
    ask('surface::point::multipointcoverage', BELOW),
    ...HEIGHTS.map((height) => ask(`hybrid::point::multipointcoverage&height=${height}`, AT_HEIGHT)),
  ]);
  return normalizeAloft(levels.map((xml, i) => [HEIGHTS[i], xml]), surface);
}

/** The forecast's hours with what is known about the air above. What the forecast tells itself stays. */
export function withAloft(hours, aloft) {
  if (!aloft?.length) return hours;
  const known = new Map(aloft.map((hour) => [hour.t, hour]));
  return hours.map((hour) => {
    const above = known.get(hour.t);
    if (!above) return hour;
    const top = above.levels.find((level) => level.height === 120);
    return { ...hour, levels: above.levels, cloudBase: above.cloudBase, wind120: hour.wind120 ?? top?.wind ?? null, visibility: hour.visibility ?? above.visibility, icing: above.levels.find(isIcing)?.height ?? null };
  });
}

/**
 * Each thing that decides about flying in an hour, judged alone: [{name, value, level}], level null where nothing is known.
 * The worst of them is the level of the hour.
 */
export function flightFactors(hour, limits) {
  const unit = (value, digits, word) => (Number.isFinite(value) ? `${value.toFixed(digits)} ${word}` : '');
  const { temp, ok, coldWhy, wind, gust, wind120, rain, visibility, seen, daylight, icing, kp } = limits;
  const clouds = hour.icing != null ? `Ice at ${hour.icing} m` : hour.cloudBase != null ? `From ${Math.round(hour.cloudBase / 10) * 10} m` : hour.levels ? 'None low' : '';
  return [
    ['Light', hour.isDay ? 'Daylight' : hour.isLight ? 'Twilight' : 'Dark', { daylight }],
    ['Rain or snow', hour.rain > 0 ? (hour.rain < 0.05 ? 'A little' : unit(hour.rain, 1, 'mm')) : Number.isFinite(hour.rainChance) ? `${hour.rainChance} %` : unit(hour.rain, 1, 'mm'), { rain }],
    ['Visibility', Number.isFinite(hour.visibility) ? `${(Math.min(hour.visibility, 50000) / 1000).toFixed(hour.visibility < 10000 ? 1 : 0)} km` : '', { visibility, seen }],
    ['Wind, ground', unit(hour.wind, 0, 'm/s'), { wind }],
    ['Gusts', unit(hour.gust, 0, 'm/s'), { gust }],
    ['Wind, 120 m', unit(hour.wind120, 0, 'm/s'), { wind120 }],
    ['Temperature', Number.isFinite(hour.temp) ? `${Math.round(hour.temp) + 0} °C` : '', { temp, ok, coldWhy }],
    ['Clouds, ice', clouds, { icing }],
    ['GPS', Number.isFinite(hour.kp) ? `Kp ${tenth(hour.kp)}` : '', { kp }],
  ].map(([name, value, only]) => ({ name, value: value || 'Not known', level: value ? assessHour(hour, only).level : null }));
}

/** What each of those has to be, in words. */
export function factorRules({ temp, ok, coldWhy, wind, gust, wind120, visibility, kp }) {
  const upTo = (most) => `Too much over ${most} m/s, marginal over ${+(most * 0.8).toFixed(1)}.`;
  return {
    Light: 'It has to be daylight or twilight.', 'Rain or snow': 'It has to be dry, and is marginal when the chance of rain or snow is over 50 %.', Visibility: `Over ${visibility / 1000} km is needed to see the drone and what flies near it.`,
    'Wind, ground': upTo(wind), Gusts: upTo(gust), 'Wind, 120 m': upTo(wind120), Temperature: `Good from ${ok[0]} to ${ok[1]} °C, too much below ${temp[0]} (${coldWhy}) or over ${temp[1]}.`,
    'Clouds, ice': 'Marginal when clouds are below 120 m, or where ice can gather on the propellers.', GPS: `Kp over ${kp} can disturb GPS.`,
  };
}
/** When one of them turns: {from, level} of the first hour after `hour` that is good when it is not good now, or the other way round. {until} when it stays as it is for as long as is known. */
export function factorTurn(hours, hour, limits, name) {
  const levelOf = (one) => flightFactors(one, limits).find((factor) => factor.name === name).level;
  const now = levelOf(hour);
  let until = hour.t + HOUR;
  for (const one of hours.slice(hours.indexOf(hour) + 1)) {
    const level = levelOf(one);
    if (level === null) break;
    if ((level === 0) !== (now === 0)) return { from: one.t, level };
    until = one.t + HOUR;
  }
  return { until };
}

/** Why an hour is less than good, in words, the worst first; what is not known at the end. '' when nothing is wrong. */
export function whyNot(reasons) {
  const unknown = reasons.map((one) => one.match(/^no (.+) data$/)?.[1]).filter(Boolean);
  const text = [...reasons.filter((one) => !/^no .+ data$/.test(one)), unknown.length > 0 && `not known: ${unknown.join(', ')}`].filter(Boolean).join(', ');
  return text.replace(/^./, (c) => c.toUpperCase());
}

/** The next run of hours that are good, or else marginal, for flying: {level, from, to} in ms, or null. */
export function nextFlight(hours, limits) {
  const levels = hours.map((hour) => assessHour(hour, limits).level);
  for (const level of [0, 1]) {
    const best = bestWindow(levels.map((one) => (one <= level ? 0 : 2)));
    if (best) return { level, from: hours[best.start].t, to: hours[best.end].t + HOUR };
  }
  return null;
}
