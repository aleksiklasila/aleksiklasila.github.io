// The hourly forecast as small charts on one timeline: how well each hour suits, temperature, rain and wind.
// Pointer, touch or arrow keys choose an hour, and one line of text reads out everything about it.
import { LEVELS, assessHour, hourText } from './conditions.js';
import { svg, ticks } from './profile.js';
import { compassPoint, el, formatTemp, wholeDegrees } from './util.js';

const WIDTH = 360;
const PAD = { left: 30, right: 8 };
const TITLE = 17;
const GAP = 7;
const STRIP = 12;
/** Taller is better, so that the colour is not the only sign. */
const SUITS = [STRIP, STRIP * 0.6, STRIP * 0.3];

/** Consecutive hours for which test(hour) holds, as [first, last] indexes. */
export function runs(hours, test) {
  const list = [];
  hours.forEach((hour, i) => {
    if (!test(hour)) return;
    if (list.length && list.at(-1)[1] === i - 1) list.at(-1)[1] = i;
    else list.push([i, i]);
  });
  return list;
}

/** The range of an axis that holds all values, at least `span` wide. Null without any values. */
export function range(values, span, floor = null) {
  const known = values.filter(Number.isFinite);
  if (!known.length) return null;
  let [low, high] = [floor ?? Math.floor(Math.min(...known)), Math.ceil(Math.max(...known))];
  if (high - low < span) {
    const more = span - (high - low);
    if (floor == null) low -= Math.floor(more / 2);
    high = low + span;
  }
  return [low, high];
}

const clock = (hour) => hour.time.slice(11, 16);
const most = (hours, key, sign = 1) => hours.filter((hour) => Number.isFinite(hour[key])).sort((a, b) => sign * (b[key] - a[key]))[0];

/** What stands under the chart while no hour is chosen. */
export function summary(hours) {
  const [warm, cold, gust] = [most(hours, 'temp'), most(hours, 'temp', -1), most(hours, 'gust') || most(hours, 'wind')];
  const rain = hours.reduce((sum, hour) => sum + (hour.rain || 0), 0);
  return [
    warm && (wholeDegrees(cold.temp) === wholeDegrees(warm.temp) ? `${wholeDegrees(warm.temp)} °C all through` : `${wholeDegrees(cold.temp)} °C at ${clock(cold)} to ${wholeDegrees(warm.temp)} °C at ${clock(warm)}`),
    gust && `strongest ${Number.isFinite(gust.gust) ? 'gust' : 'wind'} ${(gust.gust ?? gust.wind).toFixed(0)} m/s at ${clock(gust)}`,
    hours.some((hour) => Number.isFinite(hour.rain)) && (rain >= 0.05 ? `${rain.toFixed(1)} mm of rain or snow` : 'no rain or snow'),
  ].filter(Boolean).join(', ');
}

/** One hour in words, without what the forecast does not have. */
export function describeHour(hour) {
  return [
    Number.isFinite(hour.temp) && formatTemp(hour.temp),
    Number.isFinite(hour.wind) && `wind ${hour.wind.toFixed(0)} m/s${Number.isFinite(hour.from) ? ` from the ${compassPoint(hour.from)}` : ''}${Number.isFinite(hour.gust) ? `, gusts ${hour.gust.toFixed(0)}` : ''}`,
    Number.isFinite(hour.rain) && `${hour.rain.toFixed(1)} mm${Number.isFinite(hour.rainChance) ? ` (${hour.rainChance} %)` : ''}`,
    Number.isFinite(hour.cloud) && `cloud ${Math.round(hour.cloud)} %`,
  ].filter(Boolean).join(', ');
}

/** hours: at least two of the forecast's hours; limits and label: of the activity. */
export function renderHours(hours, limits, label) {
  const band = (WIDTH - PAD.left - PAD.right) / hours.length;
  const x = (i) => PAD.left + (i + 0.5) * band;
  const suits = hours.map((hour) => assessHour(hour, limits));
  const nodes = [];
  const dots = [];
  let top = 0;

  const title = (text) => { nodes.push(svg('text', { x: 0, y: top + 10, class: 'title' }, text)); top += TITLE; };
  title(`How it suits ${label.toLowerCase()}`);
  nodes.push(...suits.map(({ level }, i) => svg('rect', { class: `suit-${level}`, x: x(i) - band / 2 + 1, width: Math.max(1, band - 2), y: top + STRIP - SUITS[level], height: SUITS[level], rx: 1.5 })));
  top += STRIP + GAP;
  const plotted = top;

  /** series: [{key, name}], drawn as lines, or as bars; marks: limits [[value, text]] */
  function chart({ name, series, height, limits: marks, domain, bars, limited = 'limit' }) {
    if (!domain) return;
    title(name);
    top += 5; // the highest number of the axis keeps clear of the title
    const [low, high] = domain;
    const floor = top + height;
    const y = (value) => floor - ((value - low) / (high - low)) * height;
    nodes.push(...ticks(low, high, 3).flatMap((value) => [
      svg('line', { class: 'grid', x1: PAD.left, x2: WIDTH - PAD.right, y1: y(value), y2: y(value) }),
      svg('text', { x: PAD.left - 5, y: y(value) + 3, 'text-anchor': 'end' }, String(+value.toFixed(1)))]));
    for (const { key, kind } of series) {
      if (bars) {
        const wide = Math.min(24, band - 2);
        nodes.push(...hours.flatMap((hour, i) => (hour[key] > 0 ? [svg('path', { class: 'bar', d: column(x(i) - wide / 2, wide, y(hour[key]), floor) })] : [])));
      } else {
        const line = hours.map((hour, i) => (Number.isFinite(hour[key]) ? `${i && Number.isFinite(hours[i - 1][key]) ? 'L' : 'M'}${x(i).toFixed(1)},${y(hour[key]).toFixed(1)}` : '')).join('');
        nodes.push(svg('path', { class: `line ${kind || ''}`, d: line }));
        if (!kind) dots.push({ key, y, node: svg('circle', { r: 4 }) });
      }
    }
    for (const value of marks.filter((mark) => mark > low && mark < high)) {
      nodes.push(svg('line', { class: 'limit', x1: PAD.left, x2: WIDTH - PAD.right, y1: y(value), y2: y(value) }),
        svg('text', { class: 'limit-name', x: WIDTH - PAD.right, y: y(value) - 3, 'text-anchor': 'end' }, `${limited} ${value}`));
    }
    top = floor + GAP;
  }
  const all = (...keys) => hours.flatMap((hour) => keys.map((key) => hour[key]));
  const winds = range(all('wind', 'gust'), 8, 0);
  chart({ name: 'Temperature, °C', series: [{ key: 'temp' }], height: 58, domain: range(all('temp'), 6), limits: limits.ok || limits.temp || [] });
  // Where the sky has to be clear, cloud says more than rain.
  if (limits.cloud != null) chart({ name: 'Cloud, %', series: [{ key: 'cloud' }], height: 42, domain: all('cloud').some(Number.isFinite) && [0, 100], limits: [limits.cloud] });
  else chart({ name: 'Rain or snow, mm an hour', series: [{ key: 'rain' }], height: 34, domain: range(all('rain'), 2, 0), limits: limits.rain ? [limits.rain] : [], bars: true });
  chart({ name: 'Wind and gusts, m/s, and where it blows', series: [{ key: 'gust', kind: 'second' }, { key: 'wind' }], height: 50, domain: winds, limits: limits.wind ? [limits.wind] : [], limited: 'wind limit' });
  // Whole hours that divide the day evenly, whatever hour comes first.
  const every = [1, 2, 3, 6].find((step) => hours.length / step <= 9) || 6;
  const marked = hours.map((hour, i) => [hour, i]).filter(([hour]) => Number(hour.time.slice(11, 13)) % every === 0);
  if (winds && marked.some(([hour]) => Number.isFinite(hour.from))) {
    top += 4;
    nodes.push(...marked.filter(([hour]) => Number.isFinite(hour.from)).map(([hour, i]) => svg('path', { class: 'arrow', d: 'M0,-5V5M-3,1.5L0,5L3,1.5', transform: `translate(${x(i).toFixed(1)},${top}) rotate(${Math.round(hour.from)})` })));
    top += 6 + GAP;
  }
  const end = top - GAP;
  nodes.push(...marked.map(([hour, i]) => svg('text', { x: x(i), y: end + 13, 'text-anchor': 'middle' }, hour.time.slice(11, 13))));
  const height = end + 17;

  const nights = runs(hours, (hour) => hour.isDay === false).map(([a, b]) => svg('rect', { class: 'night', x: x(a) - band / 2, width: (b - a + 1) * band, y: plotted, height: end - plotted }));
  const cursor = svg('g', { class: 'cursor', visibility: 'hidden' }, svg('line', { y1: TITLE, y2: end }), ...dots.map(({ node }) => node));
  const good = suits.filter(({ level }) => level === 0).length;
  const box = svg('svg', { viewBox: `0 0 ${WIDTH} ${height}`, class: 'profile hour-chart', tabindex: '0', role: 'img', 'aria-label': `Hourly forecast. ${summary(hours)}. ${good} of ${hours.length} hours are good for ${label.toLowerCase()}. Use the arrow keys to read the hours, or open the table below.` }, ...nights, ...nodes, cursor);
  const readout = el('p', { class: 'hour-readout', 'aria-live': 'polite' });

  let index = -1;
  function show(i) {
    index = i;
    const hour = hours[i];
    cursor.setAttribute('visibility', hour ? 'visible' : 'hidden');
    if (!hour) return readout.replaceChildren(`${summary(hours)}.`);
    cursor.setAttribute('transform', `translate(${x(i)},0)`);
    for (const { key, y, node } of dots) {
      node.setAttribute('visibility', Number.isFinite(hour[key]) ? 'inherit' : 'hidden');
      if (Number.isFinite(hour[key])) node.setAttribute('cy', y(hour[key]));
    }
    const { level } = suits[i];
    return readout.replaceChildren(el('b', {}, clock(hour)), ` ${describeHour(hour)}. `, el('span', { class: `fit-${level}` }, hourText(hour, limits)));
  }
  const choose = (event) => {
    const area = box.getBoundingClientRect();
    const at = ((event.clientX - area.left) / area.width) * WIDTH - PAD.left;
    show(Math.max(0, Math.min(hours.length - 1, Math.floor(at / band))));
  };
  box.addEventListener('pointerdown', choose);
  box.addEventListener('pointermove', choose);
  // A finger that lifts leaves its hour on, so that it can be read.
  box.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') show(-1); });
  box.addEventListener('blur', () => show(-1));
  box.addEventListener('keydown', (event) => {
    const to = { ArrowRight: index + 1, ArrowLeft: index < 0 ? hours.length - 1 : index - 1, Home: 0, End: hours.length - 1 }[event.key];
    if (to == null) return;
    event.preventDefault();
    show(Math.max(0, Math.min(hours.length - 1, to)));
  });
  show(-1);
  const key = (mark, text) => el('span', {}, el('i', { class: mark }), text);
  return el('div', {}, box,
    el('p', { class: 'chart-keys', 'aria-hidden': 'true' }, LEVELS.map((name, i) => key(`suit suit-${i}`, name)), key('stroke', 'Wind'), hours.some((hour) => Number.isFinite(hour.gust)) && key('stroke second', 'Gusts'), nights.length > 0 && key('night', 'Sun down')),
    readout);
}

/** A column with a rounded top on a square foot. */
function column(x, width, y, floor) {
  const r = Math.min(3, width / 2, floor - y);
  return `M${x},${floor}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${floor}Z`;
}
