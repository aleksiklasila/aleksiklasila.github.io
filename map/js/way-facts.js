// What happened and what is old along a way: the same for a route in the Plan tab and for a trip in Directions.
import { BESIDE_ROUTE, HERITAGE, heritageText, ofHeritage } from './heritage.js';
import { ACCIDENT_KINDS, YEARS, harmText, ofAccidents, ownKind, repeatedPlaces } from './accidents.js';
import { isClosed } from './street-works.js';
import { el, formatDay, formatDistance } from './util.js';

const MOST = 5; // shown at first

/**
 * Closed paths and street works that a way runs into. way: {works: a list, or null when the city did not answer, mode,
 * around: {metres, names} once the way goes around them, busy, problem}.
 */
export function worksOnTheWay(app, { button, hint }, { works, mode, around, busy, problem }, { find, back }) {
  const year = new Date().getFullYear();
  const closed = works?.some(isClosed);
  return [
    around && el('p', {}, el('b', {}, 'Goes around what is closed'), `, ${around.metres < 10 ? 'about as long' : `${formatDistance(Math.abs(around.metres))} ${around.metres > 0 ? 'longer' : 'shorter'}`}: `, el('span', { lang: 'fi' }, around.names.join('; ')), '. ', button('Bring the old way back', back)),
    works === null && hint('The city of Oulu’s notices of closed paths did not load, so there may be some on the way.'),
    works?.length > 0 && el('div', { class: closed ? 'drive-warning' : '' },
      el('p', {}, el('b', {}, closed ? 'Closed on the way' : 'Street works on the way'), closed ? '. Go another way, or follow the signs there.' : '. Follow the signs there.'),
      el('ul', { class: 'rows' }, works.slice(0, MOST).map((one) => el('li', {},
        el('button', { type: 'button', class: 'link', lang: 'fi', onclick: () => app.showHere('traffic', one) }, one.notice.name),
        el('span', {}, one.crosses ? 'Closed, but the way only crosses it' : one.notice.effects.join(', ').replace(/^./, (c) => c.toUpperCase())),
        el('span', { class: 'dim' }, `${one.at < 100 ? 'At the start' : `After ${formatDistance(one.at)}`}${one.end ? `, until ${formatDay(Date.parse(one.end))}${new Date(one.end).getFullYear() === year ? '' : ` ${new Date(one.end).getFullYear()}`}` : ''}`)))),
      works.length > MOST && hint(`And ${works.length - MOST} more.`),
      closed && mode !== 'car' && el('div', { class: 'actions' }, button(busy ? 'Looking…' : 'Find a way around', find, { disabled: Boolean(busy), 'data-kind': 'round-works' })),
      problem && el('p', { class: 'error', role: 'alert' }, `Could not go around it: ${problem}.`)),
  ];
}

export const oldPlacesText = ({ sites, more }) => (sites.length ? `${sites.length}${more ? ' or more' : ''} old ${sites.length === 1 ? 'place' : 'places'}` : 'none known');

/** id: a name of its own for each place that shows them, so that the keyboard finds its way back after a redraw. */
export function createWayFacts(app, { button, hint, outside, id }) {
  let allPlaces = false;
  /** data: {accidents, missing} as in accidents.js */
  function accidentsOn({ accidents, missing }, mode, redraw) {
    const kind = ownKind(mode);
    const own = ofAccidents(accidents, kind);
    const years = YEARS.filter((year) => !missing.includes(year));
    // Few accidents with walkers or cyclists are known, so two in one place already tell something.
    const places = kind ? repeatedPlaces(own, 2) : repeatedPlaces(accidents);
    const shown = app.layers.has('accidents');
    return [
      missing.length > 0 && el('p', { class: 'warning' }, `Not read now: ${missing.join(', ')}.`),
      el('p', {}, accidents.length
        ? `${accidents.length} ${accidents.length === 1 ? 'accident' : 'accidents'} with injuries on this way in ${years[0]}–${years.at(-1)}${kind ? `, ${own.length || 'none'} of them ${ACCIDENT_KINDS[kind].label.toLowerCase()}` : ''}. ${harmText(accidents)}`
        : `The police know of no accidents with injuries on this way in ${years[0]}–${years.at(-1)}.`),
      accidents.length > 0 && el('div', { class: 'actions' }, button(shown ? 'Hide accidents from the map' : 'Show accidents on the map', () => app.toggleLayer('accidents'), { 'aria-pressed': String(shown) })),
      places.length > 0 && el('h3', {}, kind ? `More than one ${ACCIDENT_KINDS[kind].label.toLowerCase()}` : 'Where they repeat'),
      places.length > 0 && el('ul', { class: 'rows' }, places.slice(0, allPlaces ? places.length : MOST).map((place) => el('li', {},
        el('button', { type: 'button', class: 'link', onclick: () => app.showHere('accidents', place) }, place.at < 500 ? `${formatDistance(place.at)} from the start` : `After ${formatDistance(place.at)}`),
        el('span', { class: 'dim' }, [`${place.count} accidents`, place.bad > 0 && `${place.bad} with death or serious injury`].filter(Boolean).join(', '))))),
      places.length > MOST && el('button', { type: 'button', class: 'link', onclick: () => { allPlaces = !allPlaces; redraw(); } }, allPlaces ? 'Show fewer' : `Show all ${places.length}`),
      hint('Busy roads have more accidents because more people pass. Source: ', outside('https://stat.fi/en/statistics/ton', 'Statistics Finland'), ' (CC BY 4.0).'),
    ];
  }

  let [oldKind, allOld] = ['', false];
  /** data: {sites, more} as in heritage.js */
  function oldPlacesOn({ sites, more }, redraw) {
    const count = (kind) => ofHeritage(sites, kind).length;
    if (oldKind && !count(oldKind)) oldKind = '';
    const chosen = ofHeritage(sites, oldKind);
    const shown = app.layers.has('heritage');
    const picker = el('select', { 'data-kind': id, 'aria-label': 'Which kinds of old places on the way', onchange: () => { oldKind = picker.value; redraw(); document.querySelector(`[data-kind="${id}"]`)?.focus({ preventScroll: true }); } },
      el('option', { value: '' }, `All kinds (${sites.length})`),
      Object.entries(HERITAGE).filter(([kind]) => count(kind)).map(([kind, { label }]) => el('option', { value: kind }, `${label} (${count(kind)})`)));
    picker.value = oldKind;
    return [
      sites.length ? el('div', { class: 'actions' }, picker.options.length > 2 && picker, button(shown ? 'Hide old places from the map' : 'Show old places on the map', () => app.toggleLayer('heritage'), { 'aria-pressed': String(shown) }))
        : hint(`No ancient sites or protected buildings are registered within ${BESIDE_ROUTE} m of this way.`),
      sites.length > 0 && el('ul', { class: 'rows' }, chosen.slice(0, allOld ? chosen.length : MOST).map((site) => el('li', {},
        el('button', { type: 'button', class: 'link', onclick: () => app.showHere('heritage', site) }, site.name),
        el('span', { class: 'dim' }, `at ${formatDistance(site.at)}, ${heritageText(site)}, ${site.distance < 20 ? 'right by it' : `${formatDistance(site.distance)} off it`}`)))),
      chosen.length > MOST && el('button', { type: 'button', class: 'link', onclick: () => { allOld = !allOld; redraw(); } }, allOld ? 'Show fewer' : `Show all ${chosen.length}`),
      more && hint('The way is long, so some places are missing.'),
      sites.some((site) => site.ancient) && hint('Ancient sites are protected by law: look, but do not dig, move stones or use a metal detector. Many are hard to see on the ground, and some are in private yards.'),
      hint('Source: ', outside('https://www.museovirasto.fi/en/', 'Finnish Heritage Agency'), ' (CC BY 4.0).'),
    ];
  }
  return { accidentsOn, oldPlacesOn };
}
