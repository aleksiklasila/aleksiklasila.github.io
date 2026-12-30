// The next hour and a half: when rain or snow starts and stops, from the weather radars.
import { rainSpell, rainText, wetWord } from './brief.js';
import { svg } from './profile.js';
import { el, fetchJson } from './util.js';
import { localText } from './sources.js';

const MINUTE = 60000;
const STEP = 5 * MINUTE;
const WET = 0.1; // mm an hour
const DRY_STEPS = 3; // that many in a row count as its end
const MODERATE = 2.5; // mm an hour, as weather services divide them
const HEAVY = 10;
const FRESH = 30 * MINUTE; // how old "now" may be
/** Where MET Norway answers. Elsewhere it only gives an error. */
const reaches = ({ lat, lon }) => lat > 53.5 && lat < 72 && lon > -1 && lon < 33;

/** {time, temp, feels, wind, gust, from, steps: [{t, rate}]}. steps is empty where no radar sees. */
export function normalizeNowcast(data) {
  const { timeseries, meta } = data.properties;
  const now = timeseries[0].data.instant.details;
  const steps = timeseries.map((step) => ({ t: Date.parse(step.time), rate: step.data.instant.details.precipitation_rate })).filter((step) => Number.isFinite(step.rate));
  return {
    time: Date.parse(timeseries[0].time), temp: now.air_temperature ?? null, feels: now.apparent_air_temperature ?? null,
    wind: now.wind_speed ?? null, gust: now.wind_speed_of_gust ?? null, from: now.wind_from_direction ?? null,
    steps: meta.radar_coverage === 'ok' && steps.length > 1 ? steps : [],
  };
}

/** Null outside the Nordic countries. */
export const fetchNowcast = async (point, signal) => (reaches(point)
  ? normalizeNowcast(await fetchJson(`https://api.met.no/weatherapi/nowcast/2.0/complete?lat=${point.lat.toFixed(3)}&lon=${point.lon.toFixed(3)}`, { signal }))
  : null);

/** What of it still lies ahead, the running step included. */
export const stepsAhead = (nowcast, now) => (nowcast?.steps || []).filter((step) => step.t > now - STEP);
/** The forecast from where the radars stop. An hour that they see half of begins there, so that nothing is said about a time that has been told already. */
export function hoursAfter(hours, steps) {
  if (!steps.length) return hours;
  const end = steps.at(-1).t;
  return hours.filter((hour) => hour.t + 12 * STEP > end + STEP).map((hour) => (hour.t < end ? { ...hour, t: end } : hour));
}
export const isFresh = (nowcast, now) => Boolean(nowcast) && Math.abs(now - nowcast.time) < FRESH;

const strength = (rate) => (rate >= HEAVY ? 'heavy' : rate >= MODERATE ? 'moderate' : 'light');

/** Light rain, heavy snow and so on. */
export const rainWord = (rate, temp) => `${strength(rate)} ${wetWord([{ temp }])}`;

/** When it starts or stops, by the clock, so that the words stay true while they are on the screen. Null when nothing is known. */
export function soonText(steps, temp, clock) {
  if (steps.length < 4) return null;
  const isWet = (step) => step.rate >= WET;
  const until = clock(steps.at(-1).t);
  const first = steps.findIndex(isWet);
  if (first < 0) return `dry until at least ${until}`;
  const end = steps.findIndex((_, i) => i > first && steps.slice(i, i + DRY_STEPS).every((step) => !isWet(step)));
  const spell = steps.slice(first, end < 0 ? undefined : end);
  const word = rainWord(Math.max(...spell.map((step) => step.rate)), temp);
  if (first === 0) return end < 0 ? `${word} until at least ${until}` : `${word} until about ${clock(steps[end].t)}`;
  return `${word} from about ${clock(steps[first].t)}${end < 0 ? '' : ` to ${clock(steps[end].t)}`}`;
}

/** The radars and then the forecast, as one story: [what comes first, what comes then or null]. Both null when nothing is known. */
export function rainStory(steps, hours, temp, clock) {
  const soon = soonText(steps, temp, clock);
  if (!soon) return [rainText(hours, clock), null];
  const spell = rainSpell(hoursAfter(hours, steps));
  if (!spell) return [soon, null];
  const edge = steps.at(-1).t;
  if (soon.startsWith('dry')) {
    if (!spell.word) return [`dry for the next ${spell.hours} hours`, null];
    return [`dry until about ${clock(spell.from ?? edge)}`, `${spell.word}${spell.until ? ` until ${clock(spell.until)}` : ''}`];
  }
  const rest = rainText(hoursAfter(hours, steps), clock);
  const goesOn = steps.slice(-DRY_STEPS).some((step) => step.rate >= WET);
  if (!goesOn) return [soon, rest];
  const from = steps[0].rate >= WET ? '' : ` from about ${clock(steps.find((step) => step.rate >= WET).t)}`;
  // How strong it is, only the radars know: not said about hours beyond them.
  const word = spell.word && spell.from === null && spell.until - edge > 3600000 ? spell.word : rainWord(Math.max(...steps.map((step) => step.rate)), temp);
  if (!spell.word || spell.from !== null) return [`${word}${from ? `${from} to` : ' until about'} ${clock(edge)}`, rest];
  return [spell.until ? `${word}${from ? `${from} to` : ' until about'} ${clock(spell.until)}` : `${spell.word}${from || ` for the next ${spell.hours} hours`}`, null];
}

/** A time by the clock, with the day when somebody would take it for one that has been: at two o'clock "until 12:00" is about tomorrow. */
export const dayClock = (now, offset) => (ms) => {
  const time = localText(ms, offset);
  const days = Math.round((Date.parse(time.slice(0, 10)) - Date.parse(localText(now, offset).slice(0, 10))) / 86400000);
  return `${time.slice(11, 16)}${days === 1 && ms - now > 12 * 3600000 ? ' tomorrow' : ''}`;
};
/** rainStory with such times. */
export const rainAhead = (steps, hours, temp, now, offset) => rainStory(steps, hours, temp, dayClock(now, offset))
  .map((words) => words && words.replace(/(\d\d:\d\d) tomorrow to (\d\d:\d\d) tomorrow/, '$1 to $2 tomorrow'));

const WIDTH = 360;
const [LEFT, TOP, HEIGHT] = [30, 16, 44];
/** Five minutes a bar. The scale always reaches moderate rain, so that a drizzle does not look like a downpour. */
export function renderSoon(steps, clock) {
  const most = Math.max(MODERATE, ...steps.map((step) => step.rate));
  const wide = (WIDTH - LEFT - 8) / steps.length;
  const base = TOP + HEIGHT;
  const y = (rate) => base - (rate / most) * HEIGHT;
  const x = (i) => LEFT + i * wide;
  const text = (words, props) => { const node = svg('text', { fill: 'var(--text-muted)', 'font-size': 10, ...props }); node.append(words); return node; };
  const bar = ({ t, rate }, i) => {
    const node = svg('rect', { x: x(i) + 1, y: y(rate), width: wide - 2, height: base - y(rate), rx: 1.5, fill: 'var(--mark)' });
    const title = svg('title', {});
    title.append(`${clock(t)}: ${rate.toFixed(1)} mm an hour`);
    node.append(title);
    return node;
  };
  return el('figure', { class: 'soon' }, svg('svg', { viewBox: `0 0 ${WIDTH} ${base + 14}`, role: 'img', 'aria-label': `Rain or snow in the next ${Math.round((steps.at(-1).t - steps[0].t) / MINUTE)} minutes, at most ${Math.max(...steps.map((step) => step.rate)).toFixed(1)} mm an hour` },
    text('Rain or snow, mm an hour', { x: 0, y: 10 }),
    ...[0, MODERATE].flatMap((rate) => [svg('line', { x1: LEFT, x2: WIDTH - 8, y1: y(rate), y2: y(rate), stroke: 'var(--border)', 'stroke-width': 1, ...(rate && { 'stroke-dasharray': '4 3' }) }), text(String(rate), { x: LEFT - 5, y: y(rate) + 3, 'text-anchor': 'end' })]),
    ...steps.flatMap((step, i) => (step.rate > 0 ? [bar(step, i)] : [])),
    ...steps.flatMap(({ t }, i) => (new Date(t).getUTCMinutes() % 30 === 0 && i < steps.length - 1 ? [text(clock(t), { x: x(i), y: base + 12, 'text-anchor': i ? 'middle' : 'start' })] : []))));
}
