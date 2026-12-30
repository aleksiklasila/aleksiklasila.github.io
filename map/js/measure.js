// Measuring on the map: distance, direction, area, and whether the ground hides one point from another.
import { routeLength, sampleRoute } from './route.js';
import { createSteps } from './steps.js';
import { direction, distance, el } from './util.js';

const EARTH = 6371000;
const RAD = Math.PI / 180;
const REFRACTION = 0.13; // light bends slightly along the ground: the usual surveying value
const EYE = 2;
const HEIGHT_ERROR = 3; // the height data is not better than this
const SAMPLES = 100;

/** Compass direction at a, in degrees from true north. */
export function bearing(a, b) {
  const [from, to, turn] = [a.lat * RAD, b.lat * RAD, (b.lon - a.lon) * RAD];
  const angle = Math.atan2(Math.sin(turn) * Math.cos(to), Math.cos(from) * Math.sin(to) - Math.sin(from) * Math.cos(to) * Math.cos(turn)) / RAD;
  return (angle + 360) % 360;
}

/** Square metres inside the points, joined in order and closed. */
export function areaInside(points) {
  const sum = points.reduce((total, a, i) => {
    const b = points[(i + 1) % points.length];
    return total + (b.lon - a.lon) * RAD * (2 + Math.sin(a.lat * RAD) + Math.sin(b.lat * RAD));
  }, 0);
  return Math.abs(sum) * EARTH * EARTH / 2;
}

/** Whether the closed shape crosses itself, which leaves it without one clear inside. */
export function crossesItself(points) {
  const side = (a, b, c) => Math.sign((b.lon - a.lon) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lon - a.lon));
  const edges = points.map((point, i) => [point, points[(i + 1) % points.length]]);
  return edges.some(([a, b], i) => edges.some(([c, d], k) => k > i + 1 && !(i === 0 && k === edges.length - 1)
    && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0));
}

/**
 * samples: [{at, height}] along a straight line. Returns the spot that rises highest over the straight view
 * between two people standing at the ends: {over: metres, negative when clear; index}.
 */
export function sightLine(samples, eye = EYE) {
  const [first, last] = [samples[0], samples.at(-1)];
  let worst = { over: -Infinity, index: 0 };
  samples.slice(1, -1).forEach(({ at, height }, i) => {
    const bulge = at * (last.at - at) * (1 - REFRACTION) / (2 * EARTH);
    const view = first.height + eye + (last.height - first.height) * at / last.at;
    const over = height + bulge - view;
    if (over > worst.over) worst = { over, index: i + 1 };
  });
  return worst;
}

const LENGTH = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 100000 ? 2 : 0)} km`);
export const formatArea = (m2) => (m2 < 10000 ? `${Math.round(m2)} m²` : m2 < 1e6 ? `${(m2 / 10000).toFixed(1)} ha` : `${(m2 / 1e6).toFixed(m2 < 1e8 ? 2 : 0)} km²`);

/** layer: {set(points, blocked)}; changed(active) runs when measuring starts or ends. */
export function createMeasure({ layer, bar, fetchHeights, changed }) {
  let active = false;
  let points = [];
  let chosen = -1;
  const steps = createSteps();
  let sight = null; // {text, blocked: point}
  let request;

  const button = (label, onclick, disabled = false) => el('button', { type: 'button', class: 'btn', disabled, onclick }, label);

  function draw() {
    bar.hidden = !active;
    layer.set(points, sight?.blocked, chosen);
    if (!active) return;
    const total = routeLength(points);
    const facts = [];
    if (points.length === 2) {
      const degrees = Math.round(bearing(points[0], points[1])) % 360;
      facts.push(`${degrees}° from true north (${direction(points[0], points[1])})`);
    }
    if (points.length > 2) facts.push(crossesItself(points) ? 'no area, because the lines cross' : `${formatArea(areaInside(points))} inside`);
    const again = bar.contains(document.activeElement) && document.activeElement.textContent;
    bar.replaceChildren(el('p', { class: 'edit-text', 'aria-live': 'polite' }, el('b', {}, points.length > 1 ? LENGTH(total) : `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} ${points.length ? 'the next point' : 'the map'}`), facts.map((fact) => ` · ${fact}`), sight && el('span', { class: 'sight' }, sight.text)),
    el('div', { class: 'edit-buttons' }, chosen >= 0 ? button(`Remove point ${chosen + 1}`, () => remove(chosen)) : points.length === 2 && total > 0 && !sight && button('Can you see it?', look),
      button('Undo', () => { chosen = -1; update(steps.back()?.items ?? points.slice(0, -1)); }, !points.length), button('Done', () => set(false))));
    // The keyboard stays on the button that was pressed.
    if (again) ([...bar.querySelectorAll('button:not([disabled])')].find((one) => one.textContent === again) || bar.querySelector('button:last-child')).focus({ preventScroll: true });
  }

  function update(next) {
    request?.abort();
    sight = null;
    points = next;
    draw();
  }
  /** A change made by hand, which Undo takes back. */
  function edit(next, pick = -1) {
    steps.keep(points);
    chosen = pick;
    update(next);
  }
  function move(index, point) {
    edit(points.map((old, i) => (i === index ? point : old)), index === chosen ? index : -1);
  }
  const remove = (index) => edit(points.filter((_, i) => i !== index));

  async function look() {
    const { signal } = request = new AbortController();
    const samples = sampleRoute(points, SAMPLES);
    sight = { text: 'Checking the ground between…' };
    draw();
    try {
      const heights = await fetchHeights(samples, signal);
      if (signal.aborted) return;
      if (!heights.every(Number.isFinite)) throw new Error('some heights are missing');
      const { over, index } = sightLine(samples.map(({ at }, i) => ({ at, height: heights[i] })));
      const rise = Math.round(heights.at(-1) - heights[0]);
      const level = rise ? `The end is ${Math.abs(rise)} m ${rise > 0 ? 'higher' : 'lower'}.` : 'Both ends are at the same height.';
      const verdict = over > HEIGHT_ERROR ? `No: the ground rises ${Math.round(over)} m over the line of sight, ${LENGTH(samples[index].at)} from the start.`
        : over > 0 ? 'Too close to tell: the ground just about reaches the line of sight.'
          : 'Yes, no hill is in the way.';
      sight = { text: `${verdict} ${level} Forests and buildings are not counted reliably.`, blocked: over > HEIGHT_ERROR ? samples[index] : null };
    } catch (error) {
      if (signal.aborted) return;
      console.error('Checking the line of sight failed', error);
      sight = { text: 'The heights did not load. Move a point to try again.' };
    }
    draw();
  }

  function set(on, start = []) {
    if (on === active) return;
    active = on;
    steps.clear();
    chosen = -1;
    update(on ? start : []);
    changed(on);
  }
  return { set, active: () => active, add: (point) => edit([...points, point]),
    move, remove,
    insert: (index, { lat, lon }) => edit(points.toSpliced(index, 0, { lat, lon }), index),
    pick(index) { chosen = index === chosen ? -1 : index; draw(); } };
}

/**
 * Where a device that stays still really is: readings {lat, lon, accuracy} weighed by how exact they are, without
 * the ones far off. Returns {lat, lon, count, spread}: two out of three readings lie within `spread` metres.
 */
export function averagePlace(readings) {
  const mean = (list) => {
    const weights = list.map(({ accuracy }) => 1 / Math.max(3, accuracy || 0) ** 2);
    const total = weights.reduce((a, b) => a + b, 0);
    const of = (key) => list.reduce((sum, reading, i) => sum + reading[key] * weights[i], 0) / total;
    return { lat: of('lat'), lon: of('lon') };
  };
  const away = (from, list) => list.map((reading) => distance(from, reading)).sort((a, b) => a - b);
  if (!readings.length) return null;
  const first = mean(readings);
  const usual = away(first, readings)[Math.floor(readings.length / 2)];
  const good = readings.filter((reading) => distance(first, reading) <= Math.max(5, 3 * usual));
  const place = mean(good.length ? good : readings);
  const far = away(place, good.length ? good : readings);
  return { ...place, count: far.length, spread: far[Math.min(far.length - 1, Math.floor(far.length * 0.68))] };
}
/** A note measured on `fixes` visits, with one more visit added. */
export const addFix = (note, place) => {
  const fixes = note.fixes || 1;
  const of = (key) => (note[key] * fixes + place[key]) / (fixes + 1);
  return { lat: of('lat'), lon: of('lon'), fixes: fixes + 1 };
};
