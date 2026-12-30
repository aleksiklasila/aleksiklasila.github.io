// Fintraffic's notices: closures, accidents and roadworks, and what they mean for a driver.
import { validPoint } from './util.js';

/** What a notice means for a driver, the worst first. [words, how much it matters: 3 closed, 2 expect to wait, 1 slow down] */
const EFFECTS = {
  'road closed': ['road closed', 3], 'ferry suspended': ['ferry not running', 3], 'single carriageway closed': ['one carriageway closed', 2], 'multiple lanes closed': ['several lanes closed', 2],
  'estimated delay': ['delay about', 2], 'estimated delay during rush hour': ['in rush hour about', 2], 'single alternate line traffic': ['one lane for both directions in turns', 2],
  'intermittent stops and closure effective': ['traffic stopped at times', 2], 'intermittent short term stops': ['traffic stopped at times', 2], 'traffic lights': ['temporary traffic lights', 2],
  'contra flow traffic': ['both directions on one carriageway', 1], 'single lane closed': ['one lane closed', 1], detour: ['detour in place', 1], 'narrow lanes': ['narrow lanes', 1],
  'speed limit': ['limit', 1], 'road surface gravel': ['gravel surface', 1], 'slow moving maintenance vehicle': ['slow machines on the road', 1],
  'vehicle height limit': ['height at most', 1], 'vehicle width limit': ['width at most', 1], 'vehicle gross weight limit': ['weight at most', 1],
};
/** The same from the Finnish phrases of notices that are not roadworks. */
const PHRASES = {
  'Tie on suljettu liikenteeltä': 'road closed', 'Lauttaliikenne on keskeytetty': 'ferry suspended', 'Toinen ajorata on suljettu liikenteeltä': 'single carriageway closed', 'Ajokaistoja suljettu liikenteeltä': 'multiple lanes closed',
  'Ajokaista suljettu liikenteeltä': 'single lane closed', 'Liikenne ohjataan vuorotellen tapahtumapaikan ohi': 'single alternate line traffic', 'Liikenne pysäytetään ajoittain': 'intermittent short term stops',
  'Paikalla tilapäinen liikennevalo-ohjaus': 'traffic lights', 'Liikenne ohjataan kaksisuuntaisena toiselle ajoradalle': 'contra flow traffic', 'Tapahtumapaikalla on käytössä kiertotie': 'detour',
  'Paikalla on kiertotieopastus': 'detour', 'Ajokaistoja on kavennettu': 'narrow lanes', Nopeusrajoitus: 'speed limit',
  'Ajoneuvon suurin sallittu korkeus': 'vehicle height limit', 'Ajoneuvon suurin sallittu leveys': 'vehicle width limit', 'Ajoneuvon suurin sallittu massa': 'vehicle gross weight limit',
};
const HEADINGS = { pohjoiseen: 'the north', etelään: 'the south', itään: 'the east', länteen: 'the west' };
const ORDER = Object.keys(EFFECTS);
const code = (value) => String(value ?? '').toLowerCase().replaceAll('_', ' ');

function effectsOf(list) {
  const known = list.filter(({ kind }) => Object.hasOwn(EFFECTS, kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const words = known.map(({ kind, quantity, unit }) => `${EFFECTS[kind][0]}${Number.isFinite(quantity) ? ` ${quantity} ${unit || ''}`.trimEnd() : ''}`);
  return { effects: [...new Set(words)], weight: Math.max(0, ...known.map(({ kind }) => EFFECTS[kind][1])), other: [...new Set(list.filter(({ kind, name }) => !kind && name).map(({ name }) => name))] };
}

const linesOf = ({ type, coordinates = [] } = {}) => ({ Point: [[coordinates]], LineString: [coordinates], MultiLineString: coordinates }[type] || [])
  .map((line) => line.filter((spot) => Array.isArray(spot) && validPoint(spot[1], spot[0])).map(([lon, lat]) => ({ lat, lon }))).filter((line) => line.length);
const during = (span, time) => !(Date.parse(span?.startTime) > time) && !(Date.parse(span?.endTime) < time);

/** Notices of any kind: [{id, type, name, lines, start, end, phases, effects, weight, other}]. */
export function readNotices(data) {
  return data.features.flatMap(({ geometry, properties }) => {
    const notice = properties?.announcements?.[0];
    const lines = linesOf(geometry || {});
    if (!notice || !lines.length) return [];
    const spot = notice.locationDetails?.roadAddressLocation;
    const { roadAddress, roadName, municipality, alertCLocation } = spot?.primaryPoint || {};
    const work = code(properties.situationType) === 'road work';
    const type = work ? 'Roadworks' : code(properties.trafficAnnouncementType).includes('accident') ? 'Accident' : 'Notice';
    const road = roadAddress?.road ? `Road ${roadAddress.road}` : roadName || '';
    return [{
      id: String(properties.situationId), type, lines, title: String(notice.title || ''),
      name: [road, [alertCLocation?.name, municipality].filter(Boolean).join(', ')].filter(Boolean).join(', ') || String(notice.title || type),
      road, towards: HEADINGS[spot?.directionDescription] || spot?.directionDescription || '',
      span: notice.timeAndDuration || {},
      phases: (notice.roadWorkPhases || []).map((phase) => ({
        span: phase.timeAndDuration || {}, hours: phase.workingHours || [],
        ...effectsOf((phase.restrictions || []).map(({ type: kind, restriction }) => ({ kind: code(kind), quantity: restriction?.quantity, unit: restriction?.unit }))),
      })),
      ...effectsOf((notice.features || []).map(({ name, quantity, unit }) => ({ kind: PHRASES[name], name, quantity, unit }))),
    }];
  });
}

/** What a notice says at a time, or null when it is not in force then. `overdue`: it should have ended, but is still listed. */
export function noticeAt(notice, time) {
  if (!during(notice.span, time)) return null;
  const { phases } = notice;
  const shape = (some, span, hours = []) => ({ effects: [...new Set(some.flatMap((one) => one.effects))], weight: Math.max(0, ...some.map((one) => one.weight)), other: notice.other, end: span.endTime ? Date.parse(span.endTime) : null, hours });
  if (!phases.length) return shape([notice], notice.span);
  const now = phases.filter((phase) => during(phase.span, time));
  if (now.length) return shape(now, now[0].span, now[0].hours);
  if (phases.some((phase) => Date.parse(phase.span.startTime) > time)) return null;
  const last = phases.reduce((a, b) => (Date.parse(b.span.endTime) > Date.parse(a.span.endTime) ? b : a));
  return { ...shape([last], last.span), overdue: true };
}

const inHelsinki = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Helsinki', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Whether people are at work at a time: true, false, or null when no hours are given. A night shift belongs to the day it starts on. */
export function atWork(hours, time) {
  if (!hours.length) return null;
  const part = Object.fromEntries(inHelsinki.formatToParts(time).map(({ type, value }) => [type, value]));
  const today = DAYS.indexOf(part.weekday.toLowerCase());
  const clock = `${part.hour}:${part.minute}`;
  return hours.some(({ weekday, startTime, endTime }) => {
    const [day, start, end] = [DAYS.indexOf(code(weekday)), String(startTime).slice(0, 5), String(endTime).slice(0, 5)];
    if (start < end) return day === today && clock >= start && clock <= end;
    return (day === today && clock >= start) || ((day + 1) % 7 === today && clock <= end);
  });
}

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const dayName = (day) => DAYS[day][0].toUpperCase() + DAYS[day].slice(1, 3);
/** "Mon–Thu 06:00–18:00, Fri 06:00–15:00" */
export function hoursText(hours) {
  const shifts = new Map(); // time -> days
  for (const { weekday, startTime, endTime } of hours) {
    const [day, start, end] = [DAYS.indexOf(code(weekday)), String(startTime).slice(0, 5), String(endTime).slice(0, 5)];
    const time = start === '00:00' && ['23:59', '24:00', '00:00'].includes(end) ? 'all day' : `${start}–${end}`;
    if (day >= 0) shifts.set(time, [...new Set([...(shifts.get(time) || []), day])].sort());
  }
  return [...shifts].sort((a, b) => a[1][0] - b[1][0] || (a[0] < b[0] ? -1 : 1)).map(([time, days]) => {
    const runs = [];
    for (const day of days) if (runs.at(-1)?.at(-1) === day - 1) runs.at(-1).push(day); else runs.push([day]);
    return `${runs.map((run) => (run.length > 1 ? `${dayName(run[0])}–${dayName(run.at(-1))}` : dayName(run[0]))).join(', ')} ${time}`;
  }).join(', ');
}

/** What a notice says right now, for lists: {name, kind, words, weight, end, finnish}, or null while it is not in force. */
export function noticeNow(notice, now) {
  const state = noticeAt(notice, now);
  if (!state) return null;
  const { effects, other, weight, end } = state;
  return { name: notice.name, kind: notice.type, weight: notice.type === 'Accident' ? 3 : weight, end, words: (effects.length ? effects : other).join(', '), finnish: !effects.length && other.length > 0 };
}
