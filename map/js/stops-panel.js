// The list of possible stops along a way, the same in Directions and in "Along the route".
import { PLACE_CATEGORIES, placeName } from './config.js';
import { stateThen } from './facts.js';
import { ON_THE_WAY, SHORT } from './on-the-way.js';
import { el, formatDistance, formatReach, formatTime } from './util.js';

const nameOf = (place) => placeName(place);

/**
 * found: null or {kind, state, list, best, all, partial, saved, error}. find(kind), show(place), add(place), redraw().
 * where(place) -> the words after its name. note: what the numbers mean.
 */
export function stopFinder({ title, mode, found, find, show, add, redraw, where, note, offset, button, hint }) {
  const { kinds, reach } = ON_THE_WAY[mode];
  const { kind, state, error, list = [], best = [], partial, saved } = found || {};
  const label = kind && PLACE_CATEGORIES[kind].label;
  const shown = found?.all ? list : best;
  return el('div', { class: 'on-way' },
    el('h3', {}, title),
    el('div', { class: 'chips', role: 'group', 'aria-label': title }, kinds.map((key) => el('button', { type: 'button', class: 'chip', 'data-kind': key, 'aria-pressed': String(key === kind), onclick() { find(key); } }, SHORT[key]))),
    el('div', { role: 'status' },
      state === 'loading' && hint(`Looking for ${label.replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase())}…`),
      state === 'ready' && !list.length && el('p', {}, `${label}: none found within ${formatReach(reach)} of the way.`)),
    state === 'error' && el('p', { class: 'error', role: 'alert' }, `Could not look for stops: ${error}. `, button('Try again', () => find(kind))),
    saved && state === 'ready' && hint(`From what this browser keeps for the route, read ${formatTime(saved)}.`),
    list.length > 0 && [
      partial && hint('The map servers did not answer, so only places that were already loaded or saved are here.'),
      el('ul', { class: 'rows stops' }, shown.map((place) => {
        const then = place.live && place.hours === '24/7' ? null : stateThen(place, place.arrival + offset);
        return el('li', { class: 'split' },
          el('button', { type: 'button', class: 'link', onclick: () => show(place) }, nameOf(place)),
          button('Add', () => add({ ...place, name: nameOf(place) }), { 'aria-label': `Add ${nameOf(place)} as a stop` }),
          el('span', { class: 'dim' }, where(place), place.kind && place.name ? `, ${place.offer || place.kind.toLowerCase()}` : ''),
          place.live && el('span', { class: place.live.open ? 'open' : place.live.open === false ? 'warn' : 'dim' }, place.live.text),
          place.warn && el('span', { class: 'warn' }, place.warn),
          then && el('span', { class: then.open ? 'open' : then.open === false ? 'warn' : 'dim' }, then.text));
      })),
      list.length > best.length && button(found.all ? 'Show fewer' : `Show all ${list.length}`, () => { found.all = !found.all; redraw(); }),
      hint(`In the order you pass them, up to ${formatDistance(reach)} off the way. ${note}`),
    ]);
}
