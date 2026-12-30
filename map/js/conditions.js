// Compares forecast hours with an activity's limits. Pure functions.

import { wetWord } from './brief.js';

/** Kp comes in thirds, and 4.7 is not yet the 5 of a solar storm. */
export const tenth = (value) => String(Math.round(value * 10) / 10);

export const LEVELS = ['Good', 'Marginal', 'Poor'];

/** Wind chill index, °C, from the air temperature and the wind in m/s at 10 m. The air temperature where the index does not apply. */
export function windChill(temp, wind) {
  const v = (wind * 3.6) ** 0.16;
  return temp <= 10 && wind >= 1.4 ? Math.min(temp, 13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * temp * v) : temp;
}
/** Degrees without "-0". */
const degrees = (value) => `${Math.round(value) + 0} °C`;

const [DARK, DAYLIGHT, MISSING] = ['darkness', 'daylight', 'missing data'];
const MAX_CHECKS = [
  ['wind', 'wind', 'm/s'],
  ['gust', 'gusts', 'm/s'],
  ['wind120', 'wind at 120 m', 'm/s'],
];

/** {level: 0 good | 1 marginal | 2 poor, reasons: [], causes: []}. A cause is a reason without its number. A missing value never counts as good. */
export function assessHour(hour, limits) {
  let level = 0;
  const found = [];
  const flag = (value, reason, cause) => { level = Math.max(level, value); found.push([value, reason, cause]); };
  const has = (key, name) => {
    if (Number.isFinite(hour[key])) return true;
    flag(1, `no ${name} data`, MISSING);
    return false;
  };

  if (limits.temp && has('temp', 'temperature')) {
    const { temp, ok = temp, chill, coldWhy } = limits;
    const felt = chill && Number.isFinite(hour.wind) ? windChill(hour.temp, hour.wind) : hour.temp;
    if (felt < ok[0]) flag(felt < temp[0] ? 2 : 1, coldWhy ? `${degrees(felt)}, ${coldWhy}` : hour.temp - felt >= 2 ? `feels like ${degrees(felt)}` : `${degrees(felt)} is cold`, 'cold');
    if (hour.temp > ok[1]) flag(hour.temp > temp[1] ? 2 : 1, `${degrees(hour.temp)} is ${ok[1] < 15 ? 'mild' : 'hot'}`, ok[1] < 15 ? 'mild weather' : 'heat');
  }
  for (const [key, name, unit] of MAX_CHECKS) {
    if (limits[key] == null || !has(key, name)) continue;
    if (hour[key] > limits[key]) flag(2, `${name} ${hour[key].toFixed(0)} ${unit}`, 'wind');
    else if (hour[key] > limits[key] * 0.8) flag(1, `${name} ${hour[key].toFixed(0)} ${unit}`, 'wind');
  }
  if (limits.rain != null && has('rain', 'rain')) {
    // Dry snow wets nobody, so it takes more of it, and a chance of some is no reason to stay in.
    const word = wetWord([hour]);
    const snow = word === 'snow' && limits.snow != null;
    const limit = snow ? limits.snow : limits.rain;
    if (hour.rain > limit) flag(2, hour.rain < 0.05 ? `a little ${word}` : `${hour.rain.toFixed(1)} mm/h ${word}`, word);
    else if (hour.rain > limit / 2) flag(1, `${hour.rain.toFixed(1)} mm/h ${word}`, word);
    else if (!snow && hour.rainChance > 50) flag(1, `${word} ${hour.rainChance} %`, word);
  }
  if (limits.visibility != null && (!limits.seen || has('visibility', 'visibility')) && hour.visibility != null && hour.visibility < limits.visibility) {
    flag(2, `visibility ${(hour.visibility / 1000).toFixed(1)} km`, 'poor visibility');
  }
  if (limits.cloud != null && has('cloud', 'cloud')) {
    if (hour.cloud > limits.cloud) flag(2, `${Math.round(hour.cloud)} % cloud`, 'clouds');
    else if (hour.cloud > limits.cloud * 0.6) flag(1, `${Math.round(hour.cloud)} % cloud`, 'clouds');
  }
  if (limits.icing) {
    if (hour.icing != null) flag(1, `icing possible at ${hour.icing} m`, 'risk of icing');
    if (hour.cloudBase != null && hour.cloudBase < 120) flag(1, `clouds from ${Math.round(hour.cloudBase / 10) * 10} m up`, 'low clouds');
  }
  // Kp is forecast for three days only, so a missing value says nothing about the hour.
  if (limits.kp != null && hour.kp > limits.kp) flag(2, `Kp ${tenth(hour.kp)} can disturb GPS`, 'GPS disturbance');
  if (limits.aurora && has('kp', 'Kp')) {
    if (hour.kp < hour.kpNeeded - 1) flag(2, `Kp ${tenth(hour.kp)}, needs about ${hour.kpNeeded.toFixed(0)}`, 'too little solar activity');
    else if (hour.kp < hour.kpNeeded) flag(1, `Kp ${tenth(hour.kp)}, needs about ${hour.kpNeeded.toFixed(0)}`, 'too little solar activity');
  }
  if (limits.dark && !hour.isDark) flag(2, 'not dark', DAYLIGHT);
  if (limits.daylight && !isLight(hour)) flag(limits.daylight === 'required' ? 2 : 1, 'dark', DARK);
  // What weighs most is said first.
  return { level, reasons: found.sort((a, b) => b[0] - a[0]).map(([, reason]) => reason), causes: [...new Set(found.map(([, , cause]) => cause))] };
}

/** What keeps hours from being good, in words: "clouds and wind". The light is named only when nothing else is in the way. Null when every hour is good. */
export function whyNot(hours, limits) {
  const bad = hours.map((hour) => assessHour(hour, limits).causes).filter((causes) => causes.length);
  // An hour at the wrong time of day says nothing about the weather that somebody waits for.
  const right = bad.filter((causes) => !causes.includes(DARK) && !causes.includes(DAYLIGHT));
  const list = right.length ? right : bad;
  const count = {};
  const known = list.flat().filter((cause) => cause !== MISSING);
  for (const cause of known.length ? known : list.flat()) count[cause] = (count[cause] || 0) + 1;
  const most = Object.entries(count).filter(([, n]) => n >= list.length / 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([cause]) => cause);
  return most.length ? most.join(' and ') : null;
}

/**
 * Kp at which the northern lights reach overhead here. Rule of thumb: Kp 0 reaches 66 degrees of
 * magnetic latitude, and every step brings them 2 degrees further south.
 */
export function kpNeeded({ lat, lon }) {
  const rad = Math.PI / 180;
  const pole = { lat: 80.8, lon: -72.8 };
  const magnetic = Math.asin(Math.sin(lat * rad) * Math.sin(pole.lat * rad) + Math.cos(lat * rad) * Math.cos(pole.lat * rad) * Math.cos((lon - pole.lon) * rad)) / rad;
  return Math.max(0, Math.min(9, (66 - Math.abs(magnetic)) / 2));
}

const THIN_SNOW = 10; // cm
/**
 * What the ground adds to the weather, or null. station: the nearest that measures snow, {snow, name}, or null. hours: of the outing.
 * wanted: 'snow' for skiing, 'grip' for those who can slip.
 */
export function groundNote(wanted, hours, station) {
  if (wanted === 'snow') {
    if (!station || station.snow >= THIN_SNOW) return null;
    return `${station.snow < 1 ? 'No snow on the ground' : `Only ${Math.round(station.snow)} cm of snow`} at ${station.name}, so check that tracks are open. Those made of artificial snow may be.`;
  }
  const temps = hours.map((hour) => hour.temp).filter(Number.isFinite);
  if (wanted !== 'grip' || !temps.length || Math.min(...temps) > 1 || Math.max(...temps) < -2) return null;
  return 'Around zero degrees, so paths and roads can be icy.';
}

/** Adds the Kp value of each hour's three-hour step, where there is one. */
export function addKp(hours, steps, point) {
  const needed = kpNeeded(point);
  return hours.map((hour) => ({ ...hour, kpNeeded: needed, kp: steps?.find((step) => hour.t >= step.t && hour.t < step.t + 3 * 3600000)?.kp ?? null }));
}

const isLight = (hour) => hour.isLight ?? hour.isDay;
/** Would the hour be good if one had a lamp? */
export const needsLamp = (hour, limits) => limits.daylight === 'lamp' && !isLight(hour) && assessHour({ ...hour, isLight: true }, limits).level === 0;

/** What an hour is like, in words: "Good", "Good with a lamp", "Marginal, rain or snow 70 %, dark". */
export function hourText(hour, limits) {
  if (needsLamp(hour, limits)) return 'Good with a lamp';
  const { level, reasons } = assessHour(hour, limits);
  return [LEVELS[level], ...reasons].join(', ');
}

/** Longest run of good hours as {start, end} indexes (inclusive), or null. */
export function bestWindow(levels) {
  let best = null;
  let start = -1;
  levels.concat(2).forEach((level, i) => {
    if (level === 0) {
      if (start < 0) start = i;
      return;
    }
    if (start >= 0 && (!best || i - start > best.end - best.start + 1)) best = { start, end: i - 1 };
    start = -1;
  });
  return best;
}

/** For how many hours from the first one it stays good. */
export const goodFor = (levels) => (levels.every((level) => level === 0) ? levels.length : levels.findIndex((level) => level !== 0));

/** "Today 09:00–16:00". A long time that ends on the next day names that too. from and to: {day, clock}. */
export function windowText(from, to, hours) {
  if (hours < 12 || from.day === to.day || to.clock === '00:00') return `${from.day} ${from.clock}–${to.clock}`;
  return `${from.day} ${from.clock} to ${to.day.replace(/^(Today|Tomorrow)$/, (day) => day.toLowerCase())} ${to.clock}`;
}

/** One entry per calendar day: extremes, rain total and how many hours suit the activity. */
/** The extremes of some hours, and how many of them suit the activity. */
export function summarizeHours(list, limits) {
  const range = (list, key, pick) => {
    const values = list.map((hour) => hour[key]).filter(Number.isFinite);
    return values.length ? pick(...values) : null;
  };
  return {
    min: range(list, 'temp', Math.min),
    max: range(list, 'temp', Math.max),
    wind: range(list, 'wind', Math.max),
    rain: list.some((hour) => Number.isFinite(hour.rain)) ? list.reduce((sum, hour) => sum + (hour.rain || 0), 0) : null,
    good: list.filter((hour) => assessHour(hour, limits).level === 0).length,
    lamp: list.filter((hour) => needsLamp(hour, limits)).length,
  };
}

/** "Today", "Tomorrow" or "Fri 1 Jan", for dates like 2026-12-31. By the calendar: late in the evening a forecast may begin with tomorrow. */
export const dayLabel = (date, today) => ['Today', 'Tomorrow'][(Date.parse(date) - Date.parse(today)) / 86400000]
  || new Date(`${date}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');

export const summarizeDays = (hours, limits) => Object.entries(Object.groupBy(hours, (hour) => hour.time.slice(0, 10))).map(([date, list]) => ({ date, hours: list, ...summarizeHours(list, limits) }));

export function describeLimits(limits) {
  const parts = [];
  if (limits.temp) parts.push(`${(limits.ok || limits.temp).join(' to ')} °C${limits.chill ? ' with wind chill' : ''}`);
  if (limits.wind != null) parts.push(`wind up to ${limits.wind} m/s`);
  if (limits.gust != null) parts.push(`gusts up to ${limits.gust} m/s`);
  if (limits.wind120 != null) parts.push(`wind at 120 m up to ${limits.wind120} m/s`);
  if (limits.rain != null) parts.push(!limits.rain ? 'no rain or snow' : limits.snow ? `rain up to ${limits.rain} or snow up to ${limits.snow} mm/h` : `rain or snow up to ${limits.rain} mm/h`);
  if (limits.visibility != null) parts.push(`visibility over ${limits.visibility / 1000} km`);
  if (limits.cloud != null) parts.push(`cloud up to ${limits.cloud} %`);
  if (limits.kp != null) parts.push(`Kp up to ${limits.kp}`);
  if (limits.aurora) parts.push('Kp high enough for this latitude');
  if (limits.dark) parts.push('dark');
  if (limits.daylight) parts.push(limits.daylight === 'lamp' ? 'daylight, else a lamp' : `daylight ${limits.daylight}`);
  return parts.join(', ');
}
