// The Emergency window: whom to call and where you are. Apart from the address, all of it works without a connection.
import { EMERGENCY_NUMBERS } from './config.js';
import { watchPosition } from './position.js';
import { coordinates } from './report.js';
import { fetchWhere } from './names.js';
import { RESCUE_KINDS, addressAt, degreesMinutes, helpMessage, nearestHelp } from './safety.js';
import { direction, distance, el, formatClock, formatDistance, inFinland, inTurn } from './util.js';

const PATIENCE = 2500; // ms: somebody is waiting for this, so the second service is asked early
const SURE = 200; // metres within which an address says something

const outside = (href, words) => el('a', { href, target: '_blank', rel: 'noopener' }, words);
const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);

/** The numbers besides 112, as a list. Also shown on the Safety tab. */
export function numberList(point) {
  if (!inFinland(point)) {
    return [el('p', { class: 'hint' }, '112 works in every EU country and in many others. Elsewhere, check the local number: ', outside('https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers', 'list on Wikipedia'), '.')];
  }
  return [
    el('p', { class: 'dim' }, 'Other numbers in Finland'),
    el('ul', { class: 'rows' }, EMERGENCY_NUMBERS.map(({ name, number, call, about }) => el('li', {}, el('span', {}, el('a', { href: `tel:${call}` }, number), ` ${name}`), el('span', { class: 'dim' }, about)))),
  ];
}

/** The same as buttons to press, for the window. */
const numberButtons = (point) => (!inFinland(point) ? numberList(point) : [
  el('h3', {}, 'Other numbers'),
  el('div', { class: 'number-grid' }, EMERGENCY_NUMBERS.map(({ name, number, call }) => el('a', { class: 'btn', href: `tel:${call}` }, el('span', {}, name), el('b', {}, number)))),
  el('details', { class: 'fold-out' }, el('summary', {}, 'What each number is for'),
    EMERGENCY_NUMBERS.map(({ name, about }) => el('p', {}, el('b', {}, name), ` ${about}`))),
]);

/** hooks: area() -> {center, radius, name}, rescue() -> [points], copy(text), show(point), showRescue(point) */
export function createEmergency(hooks) {
  let stop = null;
  let place = null;
  let request = null;
  const state = el('p', { class: 'hint', role: 'status' });
  const title = el('h3');
  const main = el('p', { class: 'where' });
  const other = el('p', { class: 'dim' });
  const address = el('p', { class: 'where-address', role: 'status' });
  const actions = el('div', { class: 'actions grid-actions' });
  const nearest = el('div');
  const numbers = el('div');
  const dialog = el('dialog', { class: 'camera emergency', 'aria-labelledby': 'emergency-title' },
    el('div', { class: 'camera-head' }, el('h2', { id: 'emergency-title', tabindex: '-1', autofocus: true }, 'Emergency'), button('Close', () => dialog.close())),
    el('a', { class: 'call', href: 'tel:112' }, 'Call 112'),
    el('p', {}, 'Say what has happened and where. Answer the questions and do as they tell you.'),
    title, address, main, other, state, actions, nearest, numbers,
    el('p', { class: 'hint' }, 'This page does not alert anybody by itself. Calling through the ', outside('https://112.fi/en/112-suomi-application', '112 Suomi app'), ' sends your location to the emergency centre by itself. Install it before you need it.'));
  document.body.append(dialog);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { stop?.(); stop = null; request?.abort(); });

  function drawNearest(point) {
    const { center, radius } = hooks.area();
    const inside = distance(center, point) <= radius;
    const list = !inside ? [] : ['aed', 'urgent', 'point'].flatMap((kind) => {
      const { list: sorted, first } = nearestHelp(hooks.rescue().filter((r) => r.kind === kind).map((r) => ({ ...r, away: distance(point, r) })).sort((a, b) => a.away - b.away));
      return sorted.slice(0, first);
    });
    nearest.replaceChildren(...(list.length ? [
      el('h3', {}, 'Nearest on the map'),
      el('ul', { class: 'rows' }, list.map((r) => el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => { dialog.close(); hooks.showRescue(r); } }, r.name && r.name !== r.what ? `${RESCUE_KINDS[r.kind].one}: ${r.name}` : RESCUE_KINDS[r.kind].one),
        el('span', { class: 'dim' }, [`${formatDistance(r.away)} ${direction(point, r)}`, r.about, r.hours].filter(Boolean).join(', '))))),
      el('p', { class: 'hint' }, 'The address and these are from OpenStreetMap and can be off. 112 can tell you the nearest one that works.'),
    ] : []));
  }
  /** `sure`: this is where the device is, not only the chosen area. */
  function draw(point, sure) {
    let said = '';
    const ask = async () => {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      address.textContent = 'Looking for the address…';
      try {
        const found = await inTurn([(stopped) => fetchWhere(point, stopped), async (stopped) => { const near = await addressAt(point, stopped); return near && `Near ${near}`; }], signal, PATIENCE);
        said = found;
        if (text) text.href = textLink();
        address.replaceChildren(...(found ? [found] : [el('span', { class: 'hint' }, 'No address near here. Say the coordinates.')]));
      } catch (error) {
        if (!signal.aborted) address.replaceChildren(el('span', { class: 'hint' }, `No address: ${error.message}. Say the coordinates. `), button('Try again', ask));
      }
    };
    title.textContent = sure ? 'Where you are' : 'The centre of the area you chose';
    main.textContent = degreesMinutes(point);
    other.textContent = coordinates(point);
    const words = () => helpMessage({ ...point, time: point.time || Date.now() }, formatClock, said);
    const textLink = () => `sms:?&body=${encodeURIComponent(words())}`;
    const text = sure && !navigator.share && el('a', { class: 'btn', href: textLink() }, 'Text to somebody');
    actions.replaceChildren(...[
      !(sure && point.accuracy <= SURE) && button('Find the address', ask),
      button('Show on the map', () => { dialog.close(); hooks.show(point); }),
      sure && button('Copy as a message', () => hooks.copy(words())),
      sure && (navigator.share ? button('Send to somebody…', () => navigator.share({ text: words() }).catch((error) => { if (error.name !== 'AbortError') hooks.copy(words()); })) : text),
    ].filter(Boolean));
    // Who opens this in a hurry should not have to ask for what the centre asks first.
    if (sure && point.accuracy <= SURE) ask();
    drawNearest(point);
  }
  function fallBack(reason) {
    const { center, name } = hooks.area();
    state.textContent = `${reason} This is only the area on the map${name ? `, ${name}` : ''}. You may be somewhere else.`;
    draw(center, false);
  }

  return {
    open() {
      place = null;
      address.textContent = '';
      numbers.replaceChildren(...numberButtons(hooks.area().center));
      fallBack('Looking for your location…');
      dialog.showModal();
      stop?.();
      stop = watchPosition({
        place(found) {
          // Buttons are only redrawn when the place changes enough to matter, so that a tap is never lost.
          const better = !place || found.accuracy < place.accuracy * 0.8 || distance(found, place) > Math.max(10, found.accuracy);
          if (better) {
            place = found;
            if (!(found.accuracy <= SURE)) address.textContent = '';
            draw(found, true);
            numbers.replaceChildren(...numberButtons(found));
          }
          state.textContent = `Within ${place.accuracy} m, measured ${formatClock(place.time)}.${place.accuracy > 200 ? ' That is rough. Go outdoors or wait a moment.' : ''}`;
        },
        failed: (reason) => fallBack(reason),
      });
    },
    refresh() { if (dialog.open) drawNearest(place || hooks.area().center); },
  };
}
