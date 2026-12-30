// The trip plan to leave with somebody: who, where, back when, and what to do if nothing is heard.
// A plan: {who, car, other, start, back, wait}. Times in ms, wait in hours after `back`.
import { formatDistance, inFinland } from './util.js';

const HOUR = 3600000;
const MINUTE = 60000;
export const WAITS = [1, 2, 3, 6, 12];
export const MAX_PLAN_TEXT = { who: 80, car: 100, other: 300 };
const LONGEST = 60 * 24 * HOUR;

const oneLine = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
/** Only well-formed plans come out, as anybody can write a link. Null for the rest. */
export function cleanPlan({ who, car, other, start, back, wait } = {}) {
  if (![start, back].every((time) => Number.isFinite(time) && time > 0 && time < 4e12) || back <= start || back - start > LONGEST || !WAITS.includes(wait)) return null;
  return { who: oneLine(who, MAX_PLAN_TEXT.who), car: oneLine(car, MAX_PLAN_TEXT.car), other: oneLine(other, MAX_PLAN_TEXT.other), start, back, wait };
}
export const packPlan = ({ who, car, other, start, back, wait }) => [who, Math.round(start / MINUTE), Math.round(back / MINUTE), wait, car, other];
export const unpackPlan = (list) => (Array.isArray(list) ? cleanPlan({ who: list[0], start: list[1] * MINUTE, back: list[2] * MINUTE, wait: list[3], car: list[4], other: list[5] }) : null);

export const callTime = (plan) => plan.back + plan.wait * HOUR;
/** 'before' the start, 'out', 'late', or 'call' when it is time to get help. */
export function planState(plan, now = Date.now()) {
  if (now >= callTime(plan)) return 'call';
  if (now >= plan.back) return 'late';
  return now >= plan.start ? 'out' : 'before';
}
/** A first guess for `back`: the walking time and a quarter more for breaks, on the next half hour. */
export const guessBack = (start, hours) => Math.ceil((start + hours * 1.25 * HOUR) / (HOUR / 2)) * (HOUR / 2);

const LOCALES = { en: 'en-GB', fi: 'fi-FI' };
export function planTime(ms, lang = 'en') {
  const date = new Date(ms);
  const day = date.toLocaleDateString(LOCALES[lang], { weekday: 'short', day: 'numeric', month: lang === 'fi' ? 'numeric' : 'short' });
  const clock = date.toLocaleTimeString(LOCALES[lang], { hour: '2-digit', minute: '2-digit' });
  return lang === 'fi' ? `${day} klo ${clock}` : `${day}, ${clock}`;
}

const at = ({ lat, lon }) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
const WORDS = {
  en: {
    title: 'Trip plan', who: 'Who', area: 'Where', start: 'Starts from', end: 'Ends at', back: 'Back by', leave: 'Leaves', route: 'Route', car: 'Getting there', other: 'Good to know',
    help: (when, number) => `If you have heard nothing by ${when}: call me first. If I do not answer, call ${number} and tell them what is in this plan.`,
    number: 'the emergency number (112 in Europe)', link: 'The route on a map, and what to do if I am late',
    home: 'I am back and all is well. You can forget the trip plan.',
  },
  fi: {
    title: 'Retkisuunnitelma', who: 'Ketkä', area: 'Missä', start: 'Lähtöpaikka', end: 'Päätepaikka', back: 'Takaisin viimeistään', leave: 'Lähtö', route: 'Reitti', car: 'Kulkupeli', other: 'Hyvä tietää',
    help: (when, number) => `Jos minusta ei ole kuulunut ${when} mennessä: soita ensin minulle. Jos en vastaa, soita ${number} ja kerro, mitä tässä suunnitelmassa lukee.`,
    number: 'hätänumeroon (Euroopassa 112)', link: 'Reitti kartalla ja ohjeet, jos olen myöhässä',
    home: 'Olen takaisin ja kaikki on hyvin. Voit unohtaa retkisuunnitelman.',
  },
};
export const LANGUAGES = { en: 'English', fi: 'Suomi' };

/** trip: {name, metres, start, end}: the area's name, the route's length and its ends (end is null for a round trip). */
export function planText(plan, trip, lang = 'en') {
  const words = WORDS[lang];
  const rows = [
    ['who', plan.who], ['area', trip.name], ['leave', planTime(plan.start, lang)], ['back', planTime(plan.back, lang)],
    ['route', trip.metres > 0 && (lang === 'fi' ? formatDistance(trip.metres).replace('.', ',') : formatDistance(trip.metres))],
    ['start', at(trip.start)], ['end', trip.end && at(trip.end)], ['car', plan.car], ['other', plan.other],
  ];
  return [words.title, ...rows.filter(([, value]) => value).map(([key, value]) => `${words[key]}: ${value}`), '',
    words.help(planTime(callTime(plan), lang), inFinland(trip.start) ? '112' : words.number)].join('\n');
}
export const linkText = (lang) => WORDS[lang].link;
export const homeText = (lang) => WORDS[lang].home;

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** Calendar lines may hold 75 bytes; longer ones go on after a line break and a space. */
function foldLine(line) {
  const parts = [''];
  let bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (bytes + size > 74) { parts.push(' '); bytes = 1; }
    parts[parts.length - 1] += char;
    bytes += size;
  }
  return parts.join('\r\n');
}
/** Reminders for a phone's own calendar, which also ring when this page is closed. events: [{at, title, text}], and `until` (ms), `before` (minutes from the reminder to the start), `place`, and for whole days `days` [first, the one after the last] as 2027-01-15 and no reminder */
export function calendarFile(events, now = Date.now()) {
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Area Research Map//Trip plan//EN',
    ...events.flatMap(({ at: time, title, text, until = time + 15 * MINUTE, before = 0, place, days }) => ['BEGIN:VEVENT', `UID:${stamp(time)}-${Math.random().toString(36).slice(2)}@area-research-map`, `DTSTAMP:${stamp(now)}`, ...(days ? days.map((day, i) => `${i ? 'DTEND' : 'DTSTART'};VALUE=DATE:${day.replaceAll('-', '')}`) : [`DTSTART:${stamp(time)}`, `DTEND:${stamp(until)}`]),
      ...(place ? [`LOCATION:${escapeText(place)}`] : []),
      `SUMMARY:${escapeText(title)}`, `DESCRIPTION:${escapeText(text)}`, ...(days ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(title)}`, before ? `TRIGGER:-PT${before}M` : 'TRIGGER:PT0M', 'END:VALARM']), 'END:VEVENT']),
    'END:VCALENDAR'].map(foldLine).join('\r\n')}\r\n`;
}
