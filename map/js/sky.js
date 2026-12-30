// The coming hours as a row to swipe through: the sky, how warm it is, rain or snow, and wind.
import { wetWord } from './brief.js';
import { svg } from './profile.js';
import { el, wholeDegrees } from './util.js';

const HOUR = 3600000;
const STEP = 5 * 60000; // between two radar answers
const WET = 0.1; // mm in an hour
const WET_DAY = 1; // mm in a day
const PLENTY = 1; // mm in an hour, from which the picture shows more of it
const [FEW, MANY] = [25, 75]; // % of the sky under clouds

/** {kind, night, plenty, name}, or null when neither rain nor clouds are known. */
export function skyOf({ rain, cloud, temp, isDay = true }) {
  if (rain >= WET) {
    const word = wetWord([{ temp }]);
    return { kind: { rain: 'rain', snow: 'snow' }[word] || 'mixed', night: false, plenty: rain >= PLENTY, name: word };
  }
  if (!Number.isFinite(cloud)) return null;
  const kind = cloud < FEW ? 'clear' : cloud <= MANY ? 'partly' : 'cloudy';
  return { kind, night: !isDay, plenty: false, name: { clear: isDay ? 'sunny' : 'clear', partly: 'partly cloudy', cloudy: 'cloudy' }[kind] };
}

/** One sky for a whole day: what falls if it is worth mentioning, otherwise the clouds while people are up. */
export function skyOfDay(hours) {
  const known = (list, key) => list.map((hour) => hour[key]).filter(Number.isFinite);
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const rain = known(hours, 'rain').reduce((a, b) => a + b, 0);
  const wet = hours.filter((hour) => hour.rain >= WET);
  if (rain >= WET_DAY && wet.length) return { ...skyOf({ rain: WET, temp: mean(known(wet, 'temp')) }), plenty: rain >= 5 * WET_DAY, name: wetWord(wet) };
  const awake = hours.filter((hour) => Number(hour.time.slice(11, 13)) >= 7 && Number(hour.time.slice(11, 13)) < 22);
  return skyOf({ rain: 0, cloud: mean(known(awake.length ? awake : hours, 'cloud')) });
}

/** The radars know better than the forecast what falls in the hours that they cover to the end. */
export function withRadar(hours, steps) {
  if (!steps.length) return hours;
  return hours.map((hour) => {
    const inside = steps.filter((step) => step.t + STEP > hour.t && step.t < hour.t + HOUR);
    if (!inside.length) return hour;
    // Of an hour that they see only the beginning of, at least what falls in that.
    if (steps.at(-1).t < hour.t + HOUR - STEP) return { ...hour, rain: Math.max(hour.rain ?? 0, inside.reduce((sum, step) => sum + step.rate, 0) * STEP / HOUR) };
    // What is seen on the radar is no longer a matter of chance.
    return { ...hour, rain: inside.reduce((sum, step) => sum + step.rate, 0) / inside.length, rainChance: null };
  });
}

/** Now, for the picture beside the temperature: what the radars see falling this minute, otherwise the forecast. */
export function skyNow(hours, steps, now) {
  const [first] = withRadar(hours, steps);
  const step = steps.findLast((one) => one.t <= now) || (steps[0]?.t < now + STEP ? steps[0] : null);
  return skyOf(step ? { ...first, rain: step.rate } : first);
}

const CLOUD = 'M7 18.5a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6-1 4.5 4.5 0 0 1-.4 9z';
const [SUN, GREY, WATER, SNOW] = ['#f5c84c', '#a9b3c4', 'var(--mark)', 'var(--snow)'];
const sun = (cx, cy, r) => [svg('circle', { cx, cy, r, fill: SUN }), svg('path', {
  d: [0, 45, 90, 135, 180, 225, 270, 315].map((turn) => { const [x, y] = [Math.cos(turn * Math.PI / 180), Math.sin(turn * Math.PI / 180)]; return `M${(cx + x * (r + 1.8)).toFixed(1)} ${(cy + y * (r + 1.8)).toFixed(1)}L${(cx + x * (r + 3.6)).toFixed(1)} ${(cy + y * (r + 3.6)).toFixed(1)}`; }).join(''),
  stroke: SUN, 'stroke-width': 1.6, 'stroke-linecap': 'round',
})];
const moon = (x, y, size) => svg('path', { d: 'M8 0a8 8 0 1 0 8 10.5A6.5 6.5 0 0 1 8 0z', transform: `translate(${x} ${y}) scale(${size})`, fill: '#d5dcea' });
const cloudAt = (y, props) => svg('path', { d: CLOUD, transform: `translate(0 ${y})`, fill: GREY, ...props });
const drop = (x) => svg('path', { d: `M${x} 18.5l-1.4 4`, stroke: WATER, 'stroke-width': 2, 'stroke-linecap': 'round' });
const flake = (x) => svg('circle', { cx: x, cy: 20.8, r: 1.6, fill: SNOW });

/** Drawn here, so that it works offline and needs no font. */
export function skyIcon({ kind, night, plenty, name }, size = 24) {
  const falling = { rain: [drop, drop], snow: [flake, flake], mixed: [drop, flake] }[kind];
  const spots = plenty ? [7, 12, 17] : [9, 15];
  return svg('svg', { viewBox: '0 0 24 24', width: size, height: size, role: 'img', 'aria-label': name, class: 'sky' },
    ...(falling ? [cloudAt(-3), ...spots.map((x, i) => falling[i % 2](x))]
      : kind === 'cloudy' ? [cloudAt(0)]
        : kind === 'partly' ? [...(night ? [moon(11, 2, 0.65)] : sun(15.5, 8.5, 3.6)), cloudAt(2.5, { stroke: 'var(--box-bg)', 'stroke-width': 1.2 })]
          : night ? [moon(4, 4, 1)] : sun(12, 12, 5)));
}

/** hours: those to show, the running one first. clock(hour) and dayName(hour) name them. fits(hour): 'good', 'lamp' or null for the activity. chosen: the time of the hour that is read out, choose(t): one was pressed. */
export function renderStrip(hours, now, clock, dayName, fits = () => null, { chosen, choose } = {}) {
  const cell = (hour) => {
    const sky = skyOf(hour);
    const midnight = hour.time.slice(11, 13) === '00';
    const fit = fits(hour);
    return el('li', { ...(choose && { onclick: () => choose(hour.t) }), class: [midnight && 'new-day', hour.t === chosen && 'chosen', fit && `for-${fit}`].filter(Boolean).join(' ') || null },
      el('span', { class: 'when' }, hour.t <= now ? 'Now' : midnight ? dayName(hour) : clock(hour)),
      sky ? skyIcon(sky) : el('span', { class: 'sky' }, '–'),
      el('b', {}, Number.isFinite(hour.temp) ? `${wholeDegrees(hour.temp)}°` : '–'),
      el('span', { class: 'wet' }, hour.rain >= WET ? `${hour.rain.toFixed(1)} mm` : ''),
      el('span', {}, Number.isFinite(hour.wind) ? `${wholeDegrees(hour.wind)} m/s` : '–'),
      fit && el('span', { class: 'unseen' }, fit === 'good' ? ', good' : ', good with a lamp'));
  };
  return el('div', { class: 'strip', tabindex: '0', role: 'region', 'aria-label': `The next ${hours.length} hours` }, el('ol', {}, hours.map(cell)));
}
