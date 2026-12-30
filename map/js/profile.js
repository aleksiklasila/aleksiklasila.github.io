// Elevation profile: one filled line, distance across, metres up. Hover or arrow keys read out a point.
import { el, formatDistance } from './util.js';

const WIDTH = 360;
const HEIGHT = 130;
const PAD = { left: 38, right: 8, top: 10, bottom: 20 };

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
export function ticks(min, max, count) {
  const raw = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw);
  const list = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) list.push(v);
  return list;
}

/** samples: [{at, height, lat, lon}]; onPoint gets the sample under the pointer, or null. */
export function renderProfile(samples, onPoint) {
  const total = samples.at(-1).at;
  const heights = samples.map((s) => s.height);
  const low = Math.min(...heights);
  // At least 20 m tall, so that flat ground does not look like mountains.
  const high = Math.max(...heights, low + 20);
  const x = (at) => PAD.left + (at / total) * (WIDTH - PAD.left - PAD.right);
  const y = (h) => HEIGHT - PAD.bottom - ((h - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = samples.map((s, i) => `${i ? 'L' : 'M'}${x(s.at).toFixed(1)},${y(s.height).toFixed(1)}`).join('');
  const floor = HEIGHT - PAD.bottom;

  const cursor = svg('g', { class: 'cursor', visibility: 'hidden' }, svg('line', { y1: PAD.top, y2: floor }), svg('circle', { r: 4 }));
  const readout = el('p', { class: 'hint', 'aria-live': 'polite' });
  const rest = `Lowest ${low.toFixed(0)} m, highest ${Math.max(...heights).toFixed(0)} m`;
  readout.textContent = rest;
  const km = total >= 2000;

  const chart = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'profile', tabindex: '0', role: 'img', 'aria-label': `Elevation profile. ${rest}. Use the arrow keys to read points.` },
    ...ticks(low, high, 4).flatMap((h) => [svg('line', { class: 'grid', x1: PAD.left, x2: WIDTH - PAD.right, y1: y(h), y2: y(h) }), svg('text', { x: PAD.left - 5, y: y(h) + 3, 'text-anchor': 'end' }, `${h} m`)]),
    ...ticks(0, total, 4).filter((at) => x(at) < WIDTH - 24).map((at) => svg('text', { x: x(at), y: HEIGHT - 6, 'text-anchor': 'middle' }, km ? `${+(at / 1000).toFixed(1)} km` : `${at} m`)),
    svg('path', { class: 'area', d: `${line}L${x(total)},${floor}L${x(0)},${floor}Z` }),
    svg('path', { class: 'line', d: line }), cursor);

  let index = -1;
  const show = (i) => {
    index = i;
    const s = samples[i];
    cursor.setAttribute('visibility', s ? 'visible' : 'hidden');
    if (s) cursor.setAttribute('transform', `translate(${x(s.at)},0)`);
    if (s) cursor.lastChild.setAttribute('cy', y(s.height));
    readout.textContent = s ? `${formatDistance(s.at)} from the start: ${s.height.toFixed(0)} m` : rest;
    onPoint(s || null);
  };
  chart.addEventListener('pointermove', (event) => {
    const box = chart.getBoundingClientRect();
    const share = (((event.clientX - box.left) / box.width) * WIDTH - PAD.left) / (WIDTH - PAD.left - PAD.right);
    show(Math.round(Math.max(0, Math.min(1, share)) * (samples.length - 1)));
  });
  chart.addEventListener('pointerleave', () => show(-1));
  chart.addEventListener('blur', () => show(-1));
  chart.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(Math.max(0, Math.min(samples.length - 1, index + step)));
  });
  return el('div', {}, chart, readout);
}
