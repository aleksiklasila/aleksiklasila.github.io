// The market price of electricity in Finland, hour by hour, from spot-hinta.fi.
import { svg, ticks } from './profile.js';
import { el, fetchJson, store } from './util.js';

const URL_PRICES = 'https://api.spot-hinta.fi/TodayAndDayForward?region=FI';
export const POWER_CUTS = 'https://sahkokatkokartta.fi/'; // every network company's power cuts, by Finnish Energy; no service that a page could read
const KEEP = 30 * 60000; // the service allows one request a minute, and prices come once a day
const HOUR = 3600000;

/** Quarters to hours: [{time: when it starts, day, clock, price}], cents with VAT. The clock is Finnish wherever one is. */
export function toHours(quarters) {
  const hours = new Map();
  for (const { DateTime: at, PriceWithTax: euros } of quarters) {
    if (!Number.isFinite(euros)) continue;
    const start = `${at.slice(0, 13)}:00:00${at.slice(19)}`;
    if (!hours.has(start)) hours.set(start, []);
    hours.get(start).push(euros * 100);
  }
  return [...hours].map(([start, prices]) => ({ time: Date.parse(start), day: start.slice(0, 10), clock: start.slice(11, 16), price: prices.reduce((sum, price) => sum + price, 0) / prices.length })).sort((a, b) => a.time - b.time);
}

/** The hours from now on, the present one first. Empty when the prices have run out. */
export const ahead = (hours, now = Date.now()) => hours.filter((hour) => hour.time + HOUR > now);

/** The cheapest `length` hours in a row: {from, to, price}, both ends hours, price their mean. Null when there are too few. */
export function cheapest(hours, length = 3) {
  let best = null;
  for (let i = 0; i + length <= hours.length; i++) {
    const part = hours.slice(i, i + length);
    if (part.at(-1).time - part[0].time !== (length - 1) * HOUR) continue;
    const price = part.reduce((sum, hour) => sum + hour.price, 0) / length;
    if (!best || price < best.price - 1e-9) best = { from: part[0], to: part.at(-1), price };
  }
  return best;
}

export const cents = (price) => `${price.toFixed(1).replace(/^-0\.0$/, '0.0')} c`;
/** "02:00–05:00 tomorrow", for hours that start at `from` and `to`. */
export function span(from, to, today) {
  const end = `${String((Number(to.clock.slice(0, 2)) + 1) % 24).padStart(2, '0')}:00`;
  return `${from.clock}–${end}${from.day === today ? '' : ' tomorrow'}`;
}

export async function fetchPrices(signal) {
  const kept = store.get('prices', null);
  if (kept && Date.now() - kept.time < KEEP && ahead(kept.hours).length) return kept.hours;
  const hours = toHours(await fetchJson(URL_PRICES, { signal }));
  store.set('prices', { time: Date.now(), hours });
  return hours;
}

const WIDTH = 360;
const LEFT = 26;
const TOP = 8;
const FLOOR = 92;

/** Columns for the coming hours, the present one lit. Pointer, touch or arrow keys read one out. rest: the text while none is chosen. */
export function renderPrices(hours, rest) {
  const [today] = hours;
  const low = Math.min(0, Math.floor(Math.min(...hours.map((hour) => hour.price))));
  const high = Math.max(low + 5, Math.ceil(Math.max(...hours.map((hour) => hour.price))));
  const y = (value) => FLOOR - ((value - low) / (high - low)) * (FLOOR - TOP);
  const band = (WIDTH - LEFT) / hours.length;
  const wide = Math.min(20, Math.max(2, band - 2));
  const x = (i) => LEFT + (i + 0.5) * band;
  const every = hours.length > 26 ? 6 : 3;
  const columns = hours.map(({ price }, i) => svg('rect', { class: 'bar', x: x(i) - wide / 2, width: wide, y: Math.min(y(price), y(0)), height: Math.max(1, Math.abs(y(price) - y(0))), rx: 1.5 }));
  const midnight = hours.findIndex((hour) => hour.day !== today.day);
  const box = svg('svg', { viewBox: `0 0 ${WIDTH} ${FLOOR + 18}`, class: 'profile hour-chart price-chart', tabindex: '0', role: 'img', 'aria-label': `Price of electricity, cents per kilowatt hour. ${rest} Arrow keys read out the hours.` },
    ...ticks(low, high, 3).flatMap((value) => [svg('line', { class: 'grid', x1: LEFT, x2: WIDTH, y1: y(value), y2: y(value) }), svg('text', { x: LEFT - 5, y: y(value) + 3, 'text-anchor': 'end' }, String(+value.toFixed(1)))]),
    ...(midnight > 0 ? [svg('line', { class: 'limit', x1: LEFT + midnight * band, x2: LEFT + midnight * band, y1: TOP, y2: FLOOR })] : []),
    ...columns,
    ...hours.flatMap((hour, i) => (Number(hour.clock.slice(0, 2)) % every ? [] : [svg('text', { x: x(i), y: FLOOR + 13, 'text-anchor': 'middle' }, hour.clock.slice(0, 2))])));
  const readout = el('p', { class: 'hour-readout', 'aria-live': 'polite' });
  let index = -1;
  function show(i) {
    index = i;
    columns.forEach((column, n) => column.classList.toggle('lit', n === (i < 0 ? 0 : i)));
    if (i < 0) readout.replaceChildren(rest);
    else readout.replaceChildren(el('b', {}, span(hours[i], hours[i], today.day)), ` ${cents(hours[i].price)}/kWh`);
  }
  const choose = (event) => {
    const area = box.getBoundingClientRect();
    show(Math.max(0, Math.min(hours.length - 1, Math.floor((((event.clientX - area.left) / area.width) * WIDTH - LEFT) / band))));
  };
  box.addEventListener('pointerdown', choose);
  box.addEventListener('pointermove', choose);
  box.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') show(-1); });
  box.addEventListener('blur', () => show(-1));
  box.addEventListener('keydown', (event) => {
    const to = { ArrowRight: index + 1, ArrowLeft: index < 0 ? hours.length - 1 : index - 1, Home: 0, End: hours.length - 1 }[event.key];
    if (to == null) return;
    event.preventDefault();
    show(Math.max(0, Math.min(hours.length - 1, to)));
  });
  show(-1);
  return el('div', {}, box, readout);
}
