// Sets of layers: one tap for everything a drive or a look at the weather needs. A few are ready, and what is on the map can be kept
// as one more, together with its map mode.
import { BASEMAPS } from './config.js';
import { hasLayer } from './coverage.js';
import { OVERLAYS } from './switches.js';
import { el } from './util.js';

/** Several in one place: the first that knows this area. */
const READY = [
  { name: 'Driving', layers: [['cameras'], ['stations', 'grid'], ['traffic'], ['flow'], ['roadcond']] },
  { name: 'Weather', layers: [['stations'], ['radar', 'rainWorld'], ['winds'], ['warnings'], ['lightning']] },
  { name: 'Outdoors', layers: [['places'], ['trails', 'hiking'], ['curves'], ['stations', 'grid']] },
];
/** One's own things and the team stay as they are, whatever is chosen. */
const APART = ['notes', 'team', 'zones', 'mytracks', 'keptroutes', 'mapfiles'];
const MOST = 12;
const LONGEST = 24;

const countable = (keys) => [...keys].filter((key) => OVERLAYS[key] && !APART.includes(key));
/** The ready ones for this area: [{name, layers}]. */
export const readySets = (center, radius) => READY
  .map(({ name, layers }) => ({ name, layers: layers.map((keys) => keys.find((key) => hasLayer(key, center, radius))).filter(Boolean) }))
  .filter(({ layers }) => layers.length > 1);
/** One's own, from the browser's storage or a file: only what this version knows. */
export const cleanSets = (raw) => (Array.isArray(raw) ? raw : []).filter((set) => typeof set?.name === 'string' && set.name.trim() && Array.isArray(set.layers))
  .map(({ name, layers, base }) => ({ name: name.trim().slice(0, LONGEST), layers: countable(new Set(layers)), ...(Object.hasOwn(BASEMAPS, base) ? { base } : {}) })).slice(0, MOST);
/** Is the map just like this? */
export function isShown({ layers, base }, on, baseNow) {
  const now = countable(on);
  return now.length === layers.length && layers.every((key) => now.includes(key)) && (!base || base === baseNow);
}
/** {off, on}: what to turn off and on to get there. */
export const changeTo = ({ layers }, on) => ({ off: countable(on).filter((key) => !layers.includes(key)), on: layers.filter((key) => !on.has(key)) });
/** The same name takes the place of the old one. null when there is no room. */
export function withSet(sets, set) {
  const [clean] = cleanSets([set]);
  const at = clean ? sets.findIndex(({ name }) => name.toLowerCase() === clean.name.toLowerCase()) : -1;
  return at >= 0 ? sets.with(at, clean) : clean && sets.length < MOST ? [...sets, clean] : null;
}

/**
 * `row` holds the sets, on one line that never grows, `tools` the saving and deleting, so that nothing moves under a finger.
 * hooks: {layers(), base(), center(), radius(), own(), choose(set), keep(name) -> done?, remove(set)}
 */
export function createLayerSets(row, tools, hooks) {
  let naming = false;
  let drawn = '';
  let offered = '';
  const name = el('input', { type: 'text', maxlength: LONGEST, autocomplete: 'off', placeholder: 'For example: Evening walk', 'aria-label': 'Name of the set' });
  const form = el('form', { onsubmit(event) { event.preventDefault(); if (name.value.trim() && hooks.keep(name.value)) { name.value = ''; show(false); } } },
    name, el('button', { type: 'submit', class: 'btn' }, 'Save'), el('button', { type: 'button', class: 'btn', onclick: () => show(false) }, 'Cancel'));
  const link = (text, onclick) => el('button', { type: 'button', class: 'link', onclick }, text);
  function show(on) {
    naming = on;
    update();
    (on ? name : tools.querySelector('.link') || row.querySelector('[aria-pressed="true"]'))?.focus({ preventScroll: true });
  }
  function update() {
    const [ready, own] = [readySets(hooks.center(), hooks.radius()), hooks.own()];
    const all = [...ready, ...own];
    const shown = all.map((set) => isShown(set, hooks.layers(), hooks.base()));
    const mine = own.find((set, i) => shown[ready.length + i]);
    const anything = countable(hooks.layers()).length > 0;
    if (JSON.stringify(all) !== offered) {
      offered = JSON.stringify(all);
      row.replaceChildren(...all.map((set) => el('button', { type: 'button', class: 'set', onclick: () => hooks.choose(set) }, set.name)));
    }
    [...row.children].forEach((one, i) => one.setAttribute('aria-pressed', String(shown[i])));
    const now = JSON.stringify([naming, mine?.name, anything, shown.includes(true)]);
    if (now === drawn) return;
    drawn = now;
    const had = tools.contains(document.activeElement);
    tools.replaceChildren(...(naming ? [form] : mine ? [link(`Delete “${mine.name}”`, () => hooks.remove(mine))] : anything && !shown.includes(true) ? [link('Save what is on now as a set', () => show(true))] : []));
    if (had && !naming) (tools.querySelector('.link') || row.firstElementChild)?.focus({ preventScroll: true });
  }
  return update;
}
