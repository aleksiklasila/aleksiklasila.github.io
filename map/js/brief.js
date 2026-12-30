// Turns the forecast and the sun into the few words the Area tab starts with. Pure functions.
import { sunTimes } from './sun.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const WET = 0.1; // mm in an hour
const DRY_BREAK = 2; // hours without rain that count as its end
const CIVIL = -6; // the sun's height at which it is too dark to see without a lamp

const isWet = (hour) => hour.rain >= WET;
/** Rain, snow or either, by the temperature. */
export const wetWord = (hours) => {
  const temps = hours.map((hour) => hour.temp).filter(Number.isFinite);
  if (!temps.length) return 'rain or snow';
  if (Math.max(...temps) <= 0) return 'snow';
  return Math.min(...temps) >= 3 ? 'rain' : 'rain or snow';
};

/** The next rain of the coming `ahead` hours: {word, from, until, hours}, without `from` when it rains already and without `until` when no end is in sight; `word` is null when it stays dry. */
export function rainSpell(hours, ahead = 24) {
  const list = hours.slice(0, ahead);
  if (!list.length || !list.every((hour) => Number.isFinite(hour.rain))) return null;
  const first = list.findIndex(isWet);
  if (first < 0) return { word: null, hours: list.length };
  const end = list.findIndex((_, i) => i > first && list.slice(i, i + DRY_BREAK).every((hour) => !isWet(hour)));
  return { word: wetWord(list.slice(first, end < 0 ? undefined : end)), from: first === 0 ? null : list[first].t, until: end < 0 ? null : list[end].t, hours: list.length };
}

/** When it starts or stops raining in the coming `ahead` hours. clock(ms) names a time. Null without rain data. */
export function rainText(hours, clock, ahead = 24) {
  const spell = rainSpell(hours, ahead);
  if (!spell) return null;
  const { word, from, until } = spell;
  if (!word) return `dry for the next ${spell.hours} hours`;
  if (from === null) return until ? `${word} until ${clock(until)}` : `${word} for the next ${spell.hours} hours`;
  return `${word} from ${clock(from)}${until ? ` to ${clock(until)}` : ''}`;
}

/** How long it is light, in words for right now. offset: ms from UTC to the local time there. duration(hours) names a length of time. */
export function lightText(now, point, offset, clock, duration) {
  const noon = Math.floor((now + offset) / DAY) * DAY + DAY / 2 - offset;
  const on = (day) => ({ sun: sunTimes(day, point), light: sunTimes(day, point, CIVIL) });
  const { sun, light } = on(noon);
  if (sun.always === 'up') return 'The sun does not set';
  if (light.always === 'down') return 'Dark all day';
  if (!light.always && now < light.rise) return `Dark until ${clock(light.rise)}${sun.always ? ', and the sun stays down' : `, sun up ${clock(sun.rise)}`}`;
  if (!sun.always && now < sun.rise) return `Light enough to see, sun up ${clock(sun.rise)}`;
  if (!sun.always && now < sun.set) return `${duration((sun.set - now) / HOUR)} of sun left, sets ${clock(sun.set)}`;
  if (light.always === 'up') return 'The sun is down, but it does not get dark';
  if (now < light.set) return `Light enough to see until ${clock(light.set)}`;
  const next = on(noon + DAY);
  return next.light.always === 'down' ? 'Dark, also tomorrow' : `Dark until ${clock(next.light.rise ?? next.sun.rise)} tomorrow`;
}

/** The first `least` or more good hours in a row, as [first, last] indexes, or null. levels: as assessHour gives them. */
export function firstGood(levels, least = 2) {
  for (let i = 0; i < levels.length; i++) {
    let end = i;
    while (levels[end] === 0) end += 1;
    if (end - i >= least) return [i, end - 1];
    i = end;
  }
  return null;
}
