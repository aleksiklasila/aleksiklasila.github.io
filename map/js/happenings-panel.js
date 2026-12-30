// "What's on" in the News tab: a month to tap, the list under it, and where more can be added.
import { KINDS, REACHES, addDays, addMonths, chosenOnes, cityCalendars, countByDay, isLong, monthWeeks, weekendFrom } from './happenings.js';
import { hasSource } from './coverage.js';
import { calendarDayKey, comingDay, el, formatClock, formatComing, formatDistance, inFinland, finePrint } from './util.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const at = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };

/** 'Fri 15 Jan to Sat 16 Jan', 'today 18:00 to 20:00' */
export function whenText(item, now = Date.now()) {
  const day = (key) => comingDay(at(key), now);
  if (item.allDay) return item.first === item.last ? day(item.first) : item.start <= now ? `until ${day(item.last)}` : `${day(item.first).replace(item.first.slice(0, 4) === item.last.slice(0, 4) ? / \d{4}$/ : /$^/, '')} to ${day(item.last)}`;
  if (item.start < now) return item.end ? `on now, until ${item.last === calendarDayKey(now) ? formatClock(item.end) : formatComing(item.end, now)}` : `began ${formatClock(item.start)}`;
  return `${formatComing(item.start, now)}${item.end ? ` to ${item.first === item.last ? formatClock(item.end) : formatComing(item.end, now)}` : ''}`;
}

/** The same for a list, where the day or the time stands in front: {top, big, rest}. from: the first day the list is about, if one was chosen. */
export function whenParts(item, now = Date.now(), from = null) {
  const today = calendarDayKey(now);
  const short = (key) => at(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const day = { top: item.first === today ? 'Today' : at(item.first).toLocaleDateString('en-GB', { weekday: 'short' }), big: short(item.first) };
  const several = item.first !== item.last;
  if (item.allDay ? several && item.first <= today : item.start <= now) {
    const rest = item.allDay || (item.end && item.last !== today) ? `Until ${short(item.last)}` : item.end ? `Until ${formatClock(item.end)}` : `Began ${formatClock(item.start)}`;
    return { top: '', big: 'Now', rest };
  }
  if (item.allDay && from > item.first) return { top: 'Since', big: short(item.first), rest: `Until ${short(item.last)}` };
  if (item.allDay) return { ...day, rest: several ? `Until ${short(item.last)}` : '' };
  const end = item.end && (several ? `${short(item.last)} ${formatClock(item.end)}` : formatClock(item.end));
  return item.first === today ? { top: 'Today', big: formatClock(item.start), rest: end ? `Until ${end}` : '' } : { ...day, rest: `${formatClock(item.start)}${end ? ` to ${end}` : ''}` };
}

export function createHappeningsSection(app, bodies, { hint, button, linkButton, row, outside, shortList }) {
  let adding = false;
  const calendar = () => app.calendar;
  /** The section is drawn anew after a tap, so the keyboard goes back to where it was. */
  function choose(change, focus) {
    app.chooseCalendar(change);
    bodies.events.body.querySelector(focus)?.focus({ preventScroll: true });
  }

  function month(all) {
    const { month: shown, day: chosen, until } = calendar();
    const counts = countByDay(all);
    const today = calendarDayKey(Date.now());
    const weeks = monthWeeks(shown, today);
    const rolling = shown === today.slice(0, 7);
    const monthName = (day) => at(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const title = [...new Set(rolling ? [today, weeks.at(-1)[6]].map(monthName) : [monthName(`${shown}-01`)])].join(' to ');
    const step = (n, label, sign) => el('button', { type: 'button', class: 'btn', 'data-step': n, 'aria-label': label, disabled: n < 0 && shown <= today.slice(0, 7), onclick: () => choose({ month: addMonths(shown, n), day: null }, `[data-step="${n}"]`) }, sign);
    const cell = (day) => {
      const n = counts.get(day) || 0;
      const words = `${at(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${n ? plural(n, 'happening') : 'nothing listed'}`;
      return el('td', {}, el('button', {
        type: 'button', class: ['day', !rolling && day.slice(0, 7) !== shown && 'outside', day === today && 'today', n && 'busy'].filter(Boolean).join(' '), 'data-day': day, disabled: day < today, 'aria-label': words, 'aria-pressed': String(chosen !== null && day >= chosen && day <= (until || chosen)),
        onclick: () => choose({ day: day === chosen && !until ? null : day }, `[data-day="${day}"]`),
      }, el('span', {}, day.endsWith('-01') ? at(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : String(Number(day.slice(8)))), el('span', { class: 'many' }, n ? String(n) : '')));
    };
    return el('div', { class: 'calendar' },
      el('div', { class: 'calendar-head' }, step(-1, 'The month before', '‹'), el('strong', { 'aria-live': 'polite' }, title), step(1, 'The next month', '›')),
      el('table', { 'aria-label': title }, el('thead', {}, el('tr', {}, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => el('th', { scope: 'col' }, name)))),
        el('tbody', {}, weeks.map((week) => el('tr', {}, week.map(cell))))));
  }

  const chips = (label, options, chosen, pick) => el('div', { class: 'chips', role: 'group', 'aria-label': label }, options.map(([key, text]) => el('button', { type: 'button', class: 'chip', 'data-pick': `${label}/${key}`, 'aria-pressed': String(key === chosen), onclick: () => pick(key) }, text)));

  /** When in front, then what and where, and at the end how far away. */
  function line(item) {
    const { top, big, rest } = whenParts(item, Date.now(), calendar().day);
    const inside = [
      el('span', { class: 'when' }, top && el('span', {}, top), el('b', {}, big)),
      el('span', { class: 'ride-to' }, el('b', {}, item.name), item.cancelled && el('strong', { class: 'warn' }, 'Cancelled'), el('span', { class: 'dim' }, [rest, KINDS[item.kind].one, item.place].filter(Boolean).join(', '))),
      el('span', { class: 'ride-in' }, item.distance != null && !(item.rough && item.distance < 10000) && el('b', {}, formatDistance(item.distance))),
    ];
    return el('li', {}, item.lat === undefined ? el('div', { class: 'ride happening' }, inside) : el('button', { type: 'button', class: 'ride happening', onclick: () => app.showHappening(item) }, inside));
  }

  const pickChip = (id, pressed, change, ...label) => el('button', { type: 'button', class: 'chip', 'data-pick': id, 'aria-pressed': String(pressed), onclick: () => choose(change, `[data-pick="${id}"]`) }, ...label);
  /** The days people ask for most. The calendar has the others. */
  function quickDays(today) {
    const { day, until, evening } = calendar();
    const { day: saturday, until: sunday } = weekendFrom(today);
    const days = [['any', 'Any day', null, null], ['today', 'Today', today, null], ['tonight', 'Tonight', today, null], ['tomorrow', 'Tomorrow', addDays(today, 1), null], ['weekend', at(today).getDay() % 6 ? 'Weekend' : 'This weekend', saturday, sunday]];
    return el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'When' }, days.map(([key, label, first, last]) => pickChip(`When/${key}`, day === first && until === last && Boolean(evening) === (key === 'tonight'), { day: first, until: last, evening: key === 'tonight', month: (first || today).slice(0, 7) }, label)));
  }
  /** The calendar and the distance behind one press, and then the kinds that there are on the chosen days. */
  function kindRow(items) {
    const { kind, reach } = calendar();
    const counts = Object.groupBy(items, (item) => item.kind);
    const known = Object.keys(KINDS).filter((key) => counts[key] || key === kind);
    return el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Calendar, distance and kind' },
      el('button', { type: 'button', class: 'chip', 'data-pick': 'more', 'aria-expanded': String(picking), onclick: () => { picking = !picking; events(); bodies.events.body.querySelector('[data-pick="more"]').focus({ preventScroll: true }); } }, `Calendar, ${REACHES[reach][0].toLowerCase()} ${picking ? '▴' : '▾'}`),
      (known.length > 1 || kind) && known.map((key) => pickChip(`What kind/${key}`, key === kind, { kind: key === kind ? '' : key }, KINDS[key].label, el('span', { class: 'dim' }, ` ${counts[key]?.length || 0}`))));
  }

  /** What each source has to say about itself: on its way, missing or cut short. */
  function notes() {
    const { events: city, happenings: list, tickets } = app.sources;
    const failed = (key, what) => app.sources[key].state === 'error' && el('p', { class: 'error' }, `${what} did not load. `, button('Try again', () => app.load(key)));
    const loading = [[list, 'the list of Finland'], [city, 'city events'], [tickets, 'Ticketmaster']].filter(([source]) => source.state === 'loading').map(([, name]) => name);
    return { state: [
      loading.length > 0 && hint(`Loading ${loading.join(' and ')}…`),
      failed('happenings', 'The list of Finland'), failed('events', 'The cities’ events'), failed('tickets', 'Ticketmaster (is the key right?)'),
    ], limits: [
      city.state === 'ready' && city.data.total > city.data.read && hint(`${city.data.total} city events on ${calendar().day && !calendar().until ? 'this day' : 'these days'}: the first ${city.data.read} by time were read. A smaller area shows the rest.`),
      !calendar().day && hasSource('events', app.center, app.radius) && hint('City events here are read for three days. Choose a later day to read its own.'),
      tickets.state === 'ready' && tickets.data.total > tickets.data.items.length && hint('Ticketmaster has more than could be read at once. Choose a shorter distance.'),
    ] };
  }

  function more() {
    const file = el('input', { type: 'file', accept: '.ics,text/calendar', hidden: true, onchange: () => file.files[0] && app.importCalendar(file.files[0]) });
    const key = el('input', { type: 'text', id: 'ticket-key', 'data-keep': '', autocomplete: 'off', spellcheck: false, value: app.ticketKey, placeholder: 'Consumer key' });
    const toggle = el('button', { type: 'button', class: 'link', 'data-more': '', 'aria-expanded': String(adding), onclick: () => { adding = !adding; events(); bodies.events.body.querySelector('[data-more]').focus({ preventScroll: true }); } }, adding ? 'Hide other calendars' : 'Add concerts, sports or your own calendar');
    return [toggle, adding && el('div', { class: 'more-calendars' },
      el('p', {}, el('strong', {}, 'Concerts, sports and theatre. '), 'Ticketmaster lists them in Finland and many other countries. It needs a ', outside('https://developer.ticketmaster.com/products-and-docs/apis/getting-started/', 'free key of your own'), ', which stays in this browser.'),
      el('form', { class: 'actions', onsubmit: (event) => { event.preventDefault(); app.setTicketKey(key.value); } }, el('label', { for: 'ticket-key', class: 'unseen' }, 'Ticketmaster key'), key, el('button', { type: 'submit', class: 'btn' }, 'Save the key')),
      el('p', {}, el('strong', {}, 'Any calendar file. '), 'Clubs, teams and event calendars often offer an .ics file. Only the first time of a repeating event is shown.'),
      el('div', { class: 'actions' }, file, button('Import a calendar file', () => file.click())),
      app.calendars.length > 0 && el('ul', { class: 'rows' }, app.calendars.map(({ name, items }, i) => row(name, plural(items.length, 'event'), button('Remove', () => app.removeCalendar(i))))))];
  }

  let picking = Boolean(calendar().day);
  function events() {
    const { day, until, kind, reach, evening } = calendar();
    const swiped = [...bodies.events.body.querySelectorAll('.kind-chips')].map((strip) => strip.scrollLeft);
    const all = app.happeningsNear();
    const wanted = all.filter((item) => !kind || item.kind === kind);
    const chosen = chosenOnes(all, calendar());
    const after = day ? wanted.filter((item) => item.first > (until || day) && !item.cancelled).slice(0, 3) : [];
    const cities = cityCalendars(app.center);
    const nothing = day ? `Nothing listed for ${evening ? 'this evening' : until && until !== day ? 'these days' : 'this day'}${kind ? ` under “${KINDS[kind].label}”` : ''}.` : 'Nothing listed ahead within this distance.';
    const settled = ['happenings', 'events', 'tickets'].every((key) => !['loading', 'error'].includes(app.sources[key].state));
    const week = wanted.filter((item) => !isLong(item) && !item.cancelled && item.start < Date.now() + 7 * 86400000).length;
    const { state, limits } = notes();
    const dayName = (key) => at(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    // What is on its way arrives while somebody is choosing.
    const { pick, day: picked } = (bodies.events.body.contains(document.activeElement) && document.activeElement.dataset) || {};
    const [next] = wanted.filter((item) => !item.cancelled);
    bodies.events(day ? '' : week ? `${week} in 7 days` : next ? 'none this week' : settled ? 'nothing listed' : '',
      quickDays(calendarDayKey(Date.now())),
      kindRow(chosenOnes(all, { ...calendar(), kind: '' })),
      picking && el('div', { class: 'picker' }, month(wanted), chips('How far', Object.entries(REACHES).map(([key, [label]]) => [key, label]), reach, (key) => choose({ reach: key }, `[data-pick="How far/${key}"]`))),
      day && el('h3', {}, until && until !== day ? `${dayName(day)} and ${dayName(until)}` : `${dayName(day)}${evening ? ', evening' : ''}`),
      ...state,
      chosen.length ? shortList('events', chosen, line, { limit: 6 }) : settled && [hint(nothing), after.length > 0 && [el('h3', {}, 'After that'), el('ul', { class: 'rows' }, after.map(line))]],
      ...limits,
      chosen.length > 0 && el('div', { class: 'actions' }, button(app.layers.has('events') ? 'Hide from the map' : 'Show on the map', () => app.toggleLayer('events'), { 'aria-pressed': String(app.layers.has('events')) })),
      el('p', {}, 'Open every week: ', linkButton('market places, flea markets and farm shops', () => app.showServices('market')), '.'),
      cities.length > 0 && el('p', {}, 'The city’s own full calendar: ', cities.map(({ name, url }, i) => [i ? ', ' : '', outside(url, name)]).flat(), '.'),
      ...more(),
      hint(inFinland(app.center) ? 'Only part of what goes on. Check the date at the source before you go.' : 'The built-in list covers Finland. Elsewhere, add Ticketmaster or a calendar file.'),
      inFinland(app.center) && finePrint(`${app.sources.happenings.data ? `The list of Finland was read on ${at(app.sources.happenings.data.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. ` : ''}From `,
        outside('https://festivals.fi/en/festivals/', 'Finland Festivals'), ', ', outside('https://www.autourheilu.fi/kalenterit/kilpailukalenteri/', 'AKK (all races)'), ', ', outside('https://www.eurooppamarkkinat.fi/', 'International Grand Markets'), ', ', outside('https://www.ouka.fi/tapahtumat', 'City of Oulu'),
        ' and, by day in the Helsinki region, ', outside('https://api.hel.fi/linkedevents/v1/', 'Linked Events'), ' (CC BY 4.0).'));
    bodies.events.body.querySelectorAll('.kind-chips').forEach((strip, i) => { strip.scrollLeft = swiped[i] || 0; });
    if (pick || picked) bodies.events.body.querySelector(pick ? `[data-pick="${pick}"]` : `[data-day="${picked}"]`)?.focus({ preventScroll: true });
  }
  return { renderers: { events }, uses: { events: ['events', 'newsnow'], happenings: ['events', 'newsnow', 'glance'], tickets: ['events', 'newsnow'] } };
}
