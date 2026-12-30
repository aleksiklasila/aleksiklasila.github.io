// A report of the area on white paper: preview it, choose what goes in, then print it or save it as PDF.
// The live map itself moves into the page, so the paper shows the layers that are on.
import { STATION_AIR, airStep } from './air.js';
import { ACTIVITIES, NOTE_KINDS, PLACE_CATEGORIES } from './config.js';
import { FILTERS } from './facts.js';
import { YEARS, harmText } from './accidents.js';
import { hasSource } from './coverage.js';
import { dailyNeeds, walkText } from './daily.js';
import { describeIce } from './layers.js';
import { peopleText, thousands } from './people.js';
import { climb, routeLength } from './route.js';
import { drawQr } from './qr.js';
import { toUtm } from './scene.js';
import { direction, distance, el, formatDay, formatDistance, formatReach, formatTemp, formatMoment, inFinland, store, within, wholeDegrees } from './util.js';

const PAGE_WIDTH = 703; // A4 with 12 mm margins, in CSS pixels
const PARTS = { weather: 'Weather', places: 'Places', articles: 'Wikipedia', traffic: 'Traffic', route: 'Route', notes: 'Notes', living: 'Living here', compare: 'Compared areas' };
const ON_REQUEST = ['living', 'compare']; // about choosing where to live or stay, not about a day out
const SOURCES = { living: ['services', 'residents', 'accidents'], route: ['journey'], weather: ['air', 'ice'], articles: ['articles'] };
const PER_KIND = 4;

/** Degrees, and in Finland also the ETRS-TM35FIN metres that its paper maps use. */
export function coordinates(point) {
  const degrees = `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`;
  if (!inFinland(point)) return degrees;
  const { x, y } = toUtm(point, 32635);
  return `${degrees} (ETRS-TM35FIN N ${Math.round(y)}, E ${Math.round(x)})`;
}

/** page: {head, body, bar, map: the element around the map}; actions: {facts, makeLink, resized, closed} */
export function createReport(app, page, { facts, makeLink, resized, closed }) {
  let isOpen = false;
  const usual = () => new Set(store.get('report', Object.keys(PARTS).filter((key) => !ON_REQUEST.includes(key))).filter((key) => Object.hasOwn(PARTS, key)));
  let chosen = usual();
  let once = false; // opened for one part: what is ticked now is not for the next time
  const code = el('div', { class: 'qr' });

  const boxes = Object.fromEntries(Object.keys(PARTS).map((key) => [key, el('input', {
    type: 'checkbox', onchange: (event) => { chosen[event.target.checked ? 'add' : 'delete'](key); if (!once) store.set('report', [...chosen]); ready(); draw(); },
  })]));
  /** Reads what the chosen parts need and nobody has asked for yet. */
  function ready() {
    const { state, areas } = app.sideBySide;
    const old = state === 'idle' || (!once && state === 'ready' && !areas.some((area) => distance(area, app.center) < 100));
    if (chosen.has('compare') && old && app.areasToCompare().length > 1) app.compareLife();
    app.woken();
  }
  page.bar.append(...Object.entries(PARTS).map(([key, label]) => el('label', { class: 'check' }, boxes[key], label)), el('span', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: () => window.print() }, 'Print or save as PDF'), el('button', { type: 'button', class: 'btn', onclick: close }, 'Close')));

  const list = (items) => el('ul', {}, items.map((item) => el('li', {}, item)));
  const part = (title, ...content) => content.flat().some(Boolean) && el('section', {}, el('h2', {}, title), ...content);
  const away = (point) => { const metres = distance(app.center, point); return metres < 50 ? 'at the centre' : `${formatDistance(metres)} ${direction(app.center, point)}`; };
  const missing = (key, what) => {
    const { state } = app.sources[key];
    return state !== 'ready' && el('p', {}, state === 'error' ? `${what} did not load.` : `${what}: loading…`);
  };

  const parts = {
    weather() {
      const { lines, days } = facts();
      const { model, station } = app.sources.air.data || {};
      const ice = within(app.sources.ice.data || [], app.center, 100000).filter((s) => s.ice).slice(0, 2);
      return part('Weather', list(lines.slice(1).filter((line) => !line.startsWith('Route'))), missing('forecast', 'The forecast'),
        days.length > 0 && el('table', {}, el('thead', {}, el('tr', {}, ['Day', 'Temperature', 'Rain or snow', 'Wind up to', `Good hours for ${ACTIVITIES[app.activity].label.toLowerCase()}`].map((h) => el('th', { scope: 'col' }, h)))),
          el('tbody', {}, days.map((day) => el('tr', {}, el('th', { scope: 'row' }, new Date(`${day.date}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })),
            el('td', {}, `${wholeDegrees(day.min)} to ${wholeDegrees(day.max)} °C`), el('td', {}, `${day.rain?.toFixed(1) ?? '–'} mm`), el('td', {}, `${day.wind?.toFixed(0) ?? '–'} m/s`), el('td', {}, `${day.good}${day.lamp ? `, ${day.lamp} more with a lamp` : ''}`))))),
        (model || station) && el('p', {}, `Air quality: ${(model ? airStep(model.index).label : STATION_AIR[station.index - 1]).toLowerCase()}.`),
        ice.length > 0 && el('p', {}, `Lake ice, one spot per lake: ${ice.map((s) => `${s.name} ${describeIce(s.ice)} (${formatDay(s.time)}, ${away(s)})`).join('; ')}. Measure it yourself before you step on it.`));
    },
    places() {
      const { osmError, lipasError, saved, waiting, truncated, airfields } = app.sources.places.data || {};
      const found = within(app.allPlaces(), app.center, app.radius).filter(app.isChosen);
      const kinds = Object.entries(PLACE_CATEGORIES).filter(([key]) => app.categories.has(key)).map(([key, { label }]) => ({ label, items: found.filter((place) => place.category === key) })).filter(({ items }) => items.length);
      const fields = app.activity === 'drone' ? airfields || [] : [];
      return part('Nearest places', missing('places', 'Places'),
        osmError && el('p', {}, 'This list is incomplete: OpenStreetMap did not answer, so it holds only Finland’s register of outdoor facilities.'),
        lipasError && el('p', {}, 'Some places may be missing: Finland’s register of outdoor facilities did not answer.'),
        saved && el('p', {}, `Places from OpenStreetMap are from ${formatMoment(saved)}.`),
        app.sort && el('p', {}, `Only one sort of them: ${app.sort.replace(/-/g, ' ')}.`),
        app.filters.size > 0 && el('p', {}, `Only places that pass these filters: ${[...app.filters].map((key) => FILTERS[key].label.toLowerCase()).join(', ')}.`),
        waiting && el('p', {}, 'Some places are still loading…'),
        truncated && el('p', {}, 'There are more places than could be loaded, so some are missing.'),
        app.activity === 'drone' && app.sources.places.state === 'ready' && !waiting && !airfields && el('p', {}, 'Nearby airfields are unknown, because OpenStreetMap did not answer. Check them before you fly.'),
        kinds.length > 0 && el('table', {}, el('tbody', {}, kinds.map(({ label, items }) => el('tr', {}, el('th', { scope: 'row' }, `${label} (${items.length})`),
          el('td', {}, items.slice(0, PER_KIND).map((place) => `${place.name ? `${place.name}, ` : ''}${away(place)}`).join('; ')))))),
        fields.length > 0 && el('p', {}, `Airfields and helipads: ${within(fields, app.center, Infinity).slice(0, 8).map((a) => `${a.name || a.kind}, ${away(a)}`).join('; ')}. This is not a flight clearance.`));
    },
    articles() {
      const found = within(app.sources.articles.data || [], app.center, app.radius).slice(0, 8);
      return part('Worth knowing (Wikipedia)', missing('articles', 'Articles'), found.length > 0 && list(found.map((a) => `${a.name}${a.about ? `: ${a.about}` : ''}, ${away(a)}`)));
    },
    traffic() {
      const found = within(app.sources.traffic.data || [], app.center, app.radius).slice(0, 6);
      return part('Traffic notices', missing('traffic', 'Traffic notices'), found.length > 0 && list(found.map((n) => `${n.notice?.name || n.title || n.type}${n.notice?.effects.length ? `: ${n.notice.effects.join(', ')}` : ''}${n.end ? `, until ${formatMoment(n.end)}` : ''}`)));
    },
    route() {
      const { points, name, elevation } = app.route;
      if (points.length < 2) return null;
      const slopes = elevation.state === 'ready' ? climb(elevation.samples.map((s) => s.height)) : null;
      return part(`Route${name ? `: ${name}` : ''}`, el('p', {}, `${formatDistance(routeLength(points))}${slopes ? `, up ${slopes.up.toFixed(0)} m, down ${slopes.down.toFixed(0)} m` : ''}. ${facts().lines.find((line) => line.startsWith('Route'))?.replace(/^.*?, about/, 'About') || ''}`),
        list([...facts().lines.filter((line) => /^(Underfoot|On the way):/.test(line)), ...[['Start', points[0]], ['End', points.at(-1)]].map(([label, point]) => `${label}: ${coordinates(point)}`)]));
    },
    notes() {
      const found = app.allNotes().map((note) => ({ ...note, away: distance(app.center, note) })).filter((note) => note.away <= app.radius * 1.5).sort((a, b) => a.away - b.away);
      return part('Notes', found.length > 0 && list(found.map((note) => `${NOTE_KINDS[note.kind].label}${note.text ? `: ${note.text}` : ''}. ${coordinates(note)}`)));
    },
  };

  Object.assign(parts, {
    living() {
      const { residents, services, accidents } = app.sources;
      const known = hasSource('residents', app.center, app.radius);
      const { people, postal, failed = [] } = known && residents.data || {};
      const crashes = known && accidents.data;
      const needs = services.data ? dailyNeeds(within(services.data.places, app.center, app.radius), services.data.beyond) : [];
      const of = (value, words) => value > 0 && `${value} % ${words}`;
      return part('Living here', missing('services', 'Everyday places'),
        services.data?.saved && el('p', {}, `Everyday places are from ${formatMoment(services.data.saved)}.`),
        needs.length > 0 && el('table', {}, el('tbody', {}, needs.map(({ label, place, count }) => el('tr', {}, el('th', { scope: 'row' }, label),
          el('td', {}, place ? [place.name, away(place), walkText(place.distance), count > 1 && `${count >= 400 ? 'at least ' : ''}${count} within 1 km`].filter(Boolean).join(', ') : 'None mapped here'))))),
        known && missing('residents', 'The number of residents'), failed.length > 0 && el('p', {}, `Did not load: ${failed.join(' and ')}.`),
        people && el('p', {}, `${peopleText(people)}.${people.children != null && people.old != null ? ` ${people.children} % are under 15 and ${people.old} % are 65 or older.` : ''}`),
        postal && el('p', {}, `${postal.code} ${postal.name}: ${[postal.income && `median income ${thousands(postal.income)} € a year`, of(postal.rented, 'live in a rented home'), of(postal.flats, 'of homes are flats'), postal.cottages > 0 && `${thousands(postal.cottages)} holiday home${postal.cottages === 1 ? '' : 's'}`].filter(Boolean).join(', ')}.`),
        known && missing('accidents', 'Road accidents'),
        crashes && el('p', {}, `Road accidents with injuries within ${formatReach(crashes.reach)} in ${YEARS[0]}–${YEARS.at(-1)}: ${thousands(crashes.accidents.length)}. ${crashes.accidents.length ? harmText(crashes.accidents) : ''}${crashes.missing.length ? ` Not read: ${crashes.missing.join(', ')}.` : ''}`));
    },
    compare() {
      const { state, areas, tables, error } = app.sideBySide;
      if (state === 'loading') return part('Compared areas', el('p', {}, 'Comparing the areas…'));
      if (state === 'error') return part('Compared areas', el('p', {}, `The comparison did not load: ${error}.`));
      if (state !== 'ready') return null;
      return part('Compared areas', tables.map(({ title, note, rows }) => el('div', { class: 'compared' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, title), areas.map(({ name }) => el('th', { scope: 'col' }, name)))),
        el('tbody', {}, rows.map(({ label, cells, best }) => el('tr', {}, el('th', { scope: 'row' }, label), cells.map((cell, i) => el('td', { class: best.includes(i) ? 'best' : null }, cell)))))), el('p', { class: 'small' }, note))));
    },
  });

  function draw() {
    if (!isOpen) return;
    for (const [key, box] of Object.entries(boxes)) box.checked = chosen.has(key);
    boxes.compare.parentElement.hidden = app.areasToCompare().length < 2;
    page.head.replaceChildren(el('div', {}, el('h1', {}, app.placeName || 'Area report'), el('p', {}, `${ACTIVITIES[app.activity].label}, within ${app.radius / 1000} km of ${coordinates(app.center)}`), el('p', {}, `Made ${formatMoment(Date.now())}. Conditions change, so check them again before you go.`)), code);
    page.body.replaceChildren(...Object.keys(PARTS).filter((key) => chosen.has(key)).map((key) => parts[key]()).filter(Boolean),
      el('p', { class: 'small' }, 'Sources: © OpenStreetMap contributors, LIPAS (University of Jyväskylä), Finnish Meteorological Institute, Fintraffic / digitraffic.fi, Finnish Environment Institute (Syke), Open-Meteo, MET Norway, Mapterhorn, Statistics Finland, Wikipedia.'));
  }

  /** only: the one part to begin with, for this time; else what was chosen before. */
  function open(only) {
    if (isOpen) return;
    isOpen = true;
    once = Boolean(only);
    chosen = once ? new Set([only]) : usual();
    ready();
    document.body.classList.add('reporting');
    page.map.style.width = `${Math.min(PAGE_WIDTH, document.documentElement.clientWidth - 24)}px`;
    draw();
    resized(true);
    window.scrollTo(0, 0);
    code.replaceChildren();
    drawQr(makeLink(), 'QR code that opens this view', 'L').then((image) => code.replaceChildren(image, el('span', {}, 'Open the live map')), (error) => console.error('Drawing the QR code failed', error));
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove('reporting');
    page.map.style.width = '';
    resized(false);
    closed();
  }
  return { open, close, draw, wants: (source) => isOpen && [...chosen].some((key) => SOURCES[key]?.includes(source)) };
}
