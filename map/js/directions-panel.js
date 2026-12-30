// The Directions section of the Plan tab.
import { spacesText } from './oulu.js';
import { payThen } from './facts.js';
import { ACCESS, TRAVEL, googleLink, legName, legTimes, turnArrow, turnText } from './directions.js';
import { routeRiskText } from './accidents.js';
import { hasSource } from './coverage.js';
import { createDrivePanel, driveHeadline, worstNotice } from './drive-panel.js';
import { ON_THE_WAY } from './on-the-way.js';
import { REMIND, ridesOf } from './home.js';
import { bestParking } from './parking.js';
import { rentalLink } from './layers.js';
import { stationText } from './rentals.js';
import { formatHours } from './route.js';
import { createWayFacts, oldPlacesText, worksOnTheWay } from './way-facts.js';
import { exactFirst, isNamed } from './find.js';
import { nameAsker } from './names.js';
import { stopFinder } from './stops-panel.js';
import { departureTime, lateness } from './transit.js';
import { allByBike, closedEnds, passedOver } from './open-stop.js';
import { closedStopText, hasClosedStop } from './transit-notices.js';
import { distance, el, formatDay, formatDistance, formatTime, finePrint } from './util.js';

const link = (href, words, props = {}) => el('a', { href, target: '_blank', rel: 'noopener', ...props }, words);
const FEW = 3; // trips to choose from at first

export function createDirectionsPanel({ app, bodies, button, linkButton, hint, outside }) {
  let when = 'now';
  let time = '';
  let more = false; // the seldom used buttons of the trip
  let steps = false; // the legs of the trip
  let whole = null; // the list of trips that is shown in full
  const onThisDrive = createDrivePanel({ app, button, linkButton, hint });

  const extra = (seconds) => (seconds < 60 ? 'About as fast as the closed way' : `${formatHours(seconds / 3600)} more than the closed way`);

  /** One leg: what it is, when, and the turns or stops on it. */
  function leg(part) {
    if (part.hire) {
      const { one, station } = part.hire;
      return el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.focus(one || part.hire) }, legName(part)),
        el('span', { class: 'dim' }, `${formatDistance(part.metres)}, ${formatHours((part.end - part.start) / 3600000)}${station ? `, from ${station}${one?.kind === 'station' ? ` (${stationText(one)})` : ''}` : ''}`),
        one && rentalLink(one), turns(part));
    }
    const track = part.from.track && `, track ${part.from.track}`;
    return el('li', {},
      el('b', {}, legName(part)), el('span', { class: 'dim' }, part.ride
        ? `${legTimes(part)}${part.cancelled || part.late !== null ? ` (${lateness(part)})` : ''}: ${part.from.name}${track || ''} to ${part.until.name}${part.stops?.length > 1 ? `, ${part.stops.length - 1} ${part.stops.length === 2 ? 'stop' : 'stops'}` : ''}`
        : `${formatDistance(part.metres)}, ${formatHours((part.end - part.start) / 3600000)}`),
      ...(part.notices || []).map((notice) => el('span', { class: 'dim' }, notice.url ? link(notice.url, notice.title) : notice.title)));
  }
  const turns = (part) => part.turns.length > 0 && el('details', { class: 'turns' }, el('summary', {}, `${part.turns.length} ${part.turns.length === 1 ? 'turn' : 'turns'}`),
    el('ol', {}, part.turns.map((turn) => el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.focus(turn) }, `${turnArrow(turn)} ${turnText(turn)}`), el('span', { class: 'dim' }, `at ${formatDistance(turn.at)}`)))));

  /** What there is of a kind along the trip, with the time each stop adds. */
  const onTheWay = () => {
    const { onWay, mode } = app.trip;
    return stopFinder({
      title: 'On the way', mode, found: onWay, find: app.findOnWay, show: app.showStop, add: app.addVia, redraw: directions, offset: app.localOffset(), button, hint,
      where: (place) => [el('b', {}, place.detour < 60 ? 'No real detour' : `${onWay.rough ? 'about ' : ''}+${formatHours(place.detour / 3600)}`), `, ${place.at < 50 ? 'at the start' : `after ${formatDistance(place.at)}`}`],
      note: onWay?.rough ? 'The trip planner did not answer, so the extra time is a guess from the distance.' : 'The extra time is for the way there and back on it, not for the stop itself.',
    });
  };

  const costOf = (place) => {
    const price = (place.facts || []).find((fact) => /^(Free$|Costs )/.test(fact));
    return price || 'Price not told';
  };
  /** Parking near the end of a drive, nearest on foot first. */
  function parkingList() {
    const { parking, onFoot, to } = app.trip;
    if (!parking) return null;
    const { state, list, rough, partial, error, all } = parking;
    const shown = all ? list : bestParking(list);
    return el('div', { class: 'on-way parking' },
      el('h3', {}, `Parking near ${(onFoot?.to || to).name}`),
      el('div', { role: 'status' }, state === 'loading' && hint('Looking for parking…'), state === 'ready' && !list.length && el('p', {}, 'No public parking is mapped within 3 km.')),
      state === 'error' && el('p', { class: 'error', role: 'alert' }, `Could not look for parking: ${error}. `, button('Try again', () => app.findParking())),
      list.length > 0 && [
        partial && hint('The map servers did not answer, so there may be more parking than this.'),
        el('ul', { class: 'rows stops' }, shown.map((place) => {
          const name = place.name || (place.street ? 'Parking along the street' : 'Parking');
          const pay = place.arrival && payThen(place, place.arrival + app.localOffset());
          const about = (place.facts || []).filter((fact) => !/^(Free$|Costs |Run by|Along the street)/.test(fact));
          return el('li', { class: 'split' },
            el('button', { type: 'button', class: 'link', onclick: () => app.showStop(place) }, name),
            button('Park here', () => app.parkAt(place), { 'aria-label': `Park here: ${name}` }),
            el('span', { class: 'dim' }, el('b', {}, `${rough ? 'about ' : ''}${formatHours(place.walk / 3600)}`), ` on foot, ${costOf(place).replace(/^./, (c) => c.toLowerCase()).replace(/EUR/g, '€')}`),
            pay && el('span', { class: pay.open ? 'open' : '' }, pay.text),
            Number.isFinite(place.free) && el('span', { class: place.free ? '' : 'warn' }, `${place.free ? 'Now ' : ''}${place.free ? spacesText(place) : 'Full now'}`),
            about.length > 0 && el('span', { class: 'dim' }, about.join(', ')),
            place.warn && el('span', { class: 'warn' }, place.warn));
        })),
        list.length > shown.length && button(`Show all ${list.length}`, () => { parking.all = true; directions(); }),
        hint(list.some((place) => Number.isFinite(place.free)) ? 'From OpenStreetMap, and free spaces from Oulunliikenne where a garage counts them. Signs on the spot come first.' : 'From OpenStreetMap. Nobody tells how full they are, and signs on the spot come first.'),
      ]);
  }
  /** Where the car was left, when nothing else is being looked for. */
  let drawOffers = null;
  const namesFor = nameAsker(() => drawOffers?.());
  /** While somebody types: what is known here already, and what else has that name around here. The rest of the world is asked with the last row. */
  function offers(text) {
    const name = text.trim();
    if (!name && app.trip.adding === 'start') return el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Start from' }, [app.home && { ...app.home, name: 'Home' }, ...app.targets].filter(Boolean).map((place) => chip(place.name, () => app.chooseTarget(place))));
    if (name.length < 3) return null;
    const known = app.targetsLike(name);
    const named = (namesFor(name, app.center).list || []).filter((one) => !known.some(({ place }) => distance(place, one) < 60 && !(isNamed(name, one.name) && !isNamed(name, place.name))));
    return el('ul', { class: 'rows' }, exactFirst(name, [...known, ...named.map((one) => ({ place: { lat: one.lat, lon: one.lon, name: one.name }, about: `${one.kind}, ${formatDistance(one.distance)}` }))], ({ place, about }) => ({ name: place.name, kind: about })).slice(0, 9).map(({ place, about }) => el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.chooseTarget(place) }, place.name), el('span', { class: 'dim' }, about))), el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.findTarget(name, true) }, `Search everywhere for “${name}”`)));
  }

  const chip = (label, go, more = {}) => el('button', { type: 'button', class: 'chip', onclick: go, ...more }, label);
  let lists = false; // are the buttons for forgetting shown
  /** Home, the car, where somebody went lately and the saved areas, to go to with one press. What can be forgotten is folded away. */
  function quickTargets() {
    const { home, car, targets } = app;
    const known = new Set(targets.map((place) => place.name));
    return [
      el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Go to' },
        home && chip('Take me home', () => app.goHome()), car && chip('Back to the car', () => app.backToCar()),
        targets.map((place) => chip(place.name, () => app.directionsTo(place), { title: 'You went there lately' })),
        app.saved.filter((area) => !known.has(area.name)).slice(0, 6).map((area) => chip(area.name, () => app.directionsTo(area), { title: 'A saved area' })),
        !home && chip('My home is here', () => app.homeIsHere(), { title: 'Saves where you are now as your home, in this browser' }),
        !car && chip('My car is here', () => app.carIsHere(), { title: 'Remembers where you are now, to find back to the car' })),
      (home || car || targets.length > 0) && el('details', { class: 'fold-out', open: lists, ontoggle: (event) => { lists = event.target.open; } },
        el('summary', {}, car ? `The car was left ${formatTime(car.time)}${car.name === 'The car' ? '' : `, ${car.name}`}` : 'What this browser remembers'),
        el('div', { class: 'actions' }, home && button('Forget home', () => app.setHome(null)), car && button('Forget the car', () => app.setCar(null)), targets.length > 0 && button('Forget where I went', () => app.forgetTargets()))),
    ];
  }
  /** The last bus or train of the night. */
  function lastRide() {
    const { last } = app.trip;
    if (last.state === 'loading') return hint('Looking for the last one tonight…');
    if (last.state === 'error') return el('p', { class: 'error' }, `The last one tonight could not be read: ${last.error}. `, button('Try again', () => app.lastTonight()));
    const { trip } = last;
    if (!trip) return el('p', {}, 'No bus or train gets there tonight.');
    const at = (time) => departureTime({ time, zone: trip.legs[0].zone });
    if (last.through) return el('p', {}, 'Buses or trains go through the night.');
    return el('div', { class: 'last-ride' },
      el('p', {}, last.gone ? 'The last one tonight has left, at ' : 'Last one tonight: leave at ', el('b', {}, at(trip.start)), last.gone ? '.' : `, there at ${at(trip.end)}. ${ridesOf(trip)}.`),
      !last.gone && el('div', { class: 'actions' }, button('Show it', () => app.showTrip(trip)), button('Remind me of it', () => app.tripToCalendar(trip))),
      !last.gone && hint(`The reminder goes to your calendar, ${REMIND} minutes before you need to leave.`));
  }

  /** The first thing to board, which has to be known at a glance. */
  function firstRide(trip) {
    const ride = trip.legs.find((part) => part.ride && !part.cancelled);
    const gone = trip.legs.filter((part) => part.cancelled);
    return [
      gone.length > 0 && el('p', { class: 'error' }, `Cancelled: ${gone.map(legName).join(', ')}.`),
      !gone.length && ride && el('p', { class: 'first-ride' }, el('b', {}, departureTime({ time: ride.start, zone: ride.zone })), ` ${legName(ride)}, from ${ride.from.name}${ride.from.track ? `, track ${ride.from.track}` : ''}${ride.late !== null ? ` (${lateness(ride)})` : ''}`),
    ];
  }
  /** A short way: with the bike along, the bus saves nothing. */
  function cycleInstead() {
    const { mode, access, via, list, picked, start, to } = app.trip;
    const time = mode === 'transit' && access === 'bike' && !via.length && list[picked] && start && allByBike(list[picked], start, to);
    return time ? [el('p', {}, `Cycling all the way takes about ${formatHours(time / 3600000)}, so the ride saves little. `, button('Cycle all the way', () => app.planTrip({ mode: 'bike' })))] : [];
  }
  /** The way out of a closed stop: a trip from one that is open. */
  function openStop(trip, closed) {
    if (trip.instead) return [el('p', {}, `Uses ${trip.instead.map(({ closed: shut, open }) => `${open} instead of ${shut}, which is not in use`).join(', and ')}.`)];
    const plain = !app.trip.via.length;
    const sooner = plain && passedOver(app.trip.list, trip);
    if (!closed.length && !sooner) return [];
    const { from, until } = closedEnds(trip);
    const canHelp = plain && (from || until || sooner);
    const { problem, seeking } = sooner || trip;
    return [
      hint(sooner ? 'Earlier ones use a stop that is closed.' : 'The timetable may not know of this.', !canHelp && ' Check another trip or the next stop.'),
      problem && el('p', { class: 'error', role: 'alert' }, problem),
      canHelp && (seeking ? el('p', { class: 'hint', role: 'status' }, 'Looking for an open stop…') : el('div', { class: 'actions' }, button('Use an open stop nearby', () => app.useOpenStop(sooner || trip)))),
    ];
  }
  /** What is announced about the lines and stops of this trip. The words of a notice open under its title. */
  function announced(trip) {
    const rides = trip.legs.filter((part) => part.changes);
    const closed = rides.flatMap((part) => part.changes.closed);
    const seen = new Set(closed.map((one) => one.notice.id));
    const about = rides.flatMap((part) => part.changes.notices.map((notice) => ({ notice, name: `${part.mode} ${part.line}` }))).filter(({ notice }) => !seen.has(notice.id) && seen.add(notice.id));
    const words = ({ text, title, url }) => [text && el('p', { lang: 'fi' }, text), url && el('p', {}, link(url, `More about “${title}”`))];
    const line = (kind, name, notice) => el('details', { class: 'turns' }, el('summary', {}, el('b', { class: kind }, name), ' ', el('span', { lang: 'fi' }, notice.title)), ...words(notice));
    return [
      ...closed.map((one) => line('error', `${closedStopText(one)}.`, one.notice)),
      ...about.map(({ notice, name }) => line(notice.weight > 1 ? 'error' : 'warn', `${name}, ${notice.weight > 1 ? 'serious disruption' : notice.effect || 'change'}:`, notice)),
      ...openStop(trip, closed),
      app.trip.changes === 'error' && hint('Announced changes to buses and trams could not be read now.'),
    ];
  }
  const google = (main) => {
    const { to, via, mode, from } = app.trip;
    return link(googleLink(to, mode, from === 'center' ? app.center : from === 'place' ? app.trip.origin : null, via), mode === 'car' ? 'Navigate in Google Maps' : 'Open in Google Maps', { class: main ? 'btn main' : 'btn' });
  };
  const facts = createWayFacts(app, { button, hint, outside, id: 'trip-past' });
  /** What happened on this way and what is old there, read when somebody opens it. */
  function besideWay(trip) {
    if (!['foot', 'bike', 'car'].includes(trip.mode) || !trip.legs.some(({ points }) => points.some((point) => hasSource('accidents', point)))) return null;
    const part = (key, title, short, content) => {
      const { state, data, error } = app.trip.beside[key];
      const open = app.besideOpen.has(key);
      return el('details', { class: 'turns', open, ontoggle: ({ currentTarget }) => { if (currentTarget.open !== app.besideOpen.has(key)) app.openBeside(key, currentTarget.open); } },
        el('summary', { 'data-kind': `beside-${key}` }, title, state === 'ready' && `: ${short(data)}`),
        state === 'loading' && hint('Loading…'),
        state === 'error' && el('p', { class: 'error', role: 'alert' }, `Could not load this: ${error}. `, button('Try again', () => app.loadBeside(key))),
        state === 'ready' && el('div', {}, content(data)));
    };
    return [
      part('risks', 'Accidents on the way', ({ accidents }) => routeRiskText(accidents, trip.mode), (data) => facts.accidentsOn(data, trip.mode, directions)),
      part('past', 'Old places on the way', oldPlacesText, (data) => facts.oldPlacesOn(data, directions)),
    ];
  }

  /** What most people came for, beside the time it takes, so that it shows without scrolling. */
  function setOff(trip) {
    const { mode } = app.trip;
    if (['foot', 'bike'].includes(mode)) return button('Guide me', () => app.followTrip(), { class: 'btn main' });
    return ['transit', 'hire'].includes(mode) && !app.ride?.active && !trip.legs.some((part) => part.cancelled) && button('Guide me', () => app.goAlong(), { class: 'btn main' });
  }
  /** The chosen trip opens in its own row: what to press first, then the steps. */
  function details(trip) {
    const { to, mode } = app.trip;
    const closed = worstNotice(app.trip.drive?.view);
    const warning = closed && driveHeadline(closed);
    const self = ['foot', 'bike'].includes(mode);
    const notices = trip.legs.reduce((sum, part) => sum + (part.notices?.length || 0), 0);
    const legs = trip.legs.length > 1 || trip.legs[0].ride;
    return el('div', { class: 'trip' },
      warning && el('p', { class: 'drive-warning' }, el('b', {}, warning), '. The way was found without knowing of it. ', onThisDrive.around(closed)),
      worksOnTheWay(app, { button, hint }, trip, { find: () => app.roundTripWorks(), back: () => app.oldTripWay() }),
      ...firstRide(trip),
      ...(mode === 'transit' ? announced(trip) : []),
      el('div', { class: 'actions' },
        mode === 'car' && google(true),
        button('Show on the map', () => app.fitTrip()),
        button('More', () => { more = !more; directions(); }, { 'aria-expanded': String(more), 'data-kind': 'trip-more' })),
      more && el('div', { class: 'actions' },
        self && button('Use as my route', () => app.useTrip()),
        mode === 'transit' && trip.start > Date.now() + 5 * 60000 && button('Add to calendar', () => app.tripToCalendar(trip)),
        button('Point the way', () => app.look(to)),
        !to.home && button('Set as home', () => app.setHome(to)),
        mode !== 'car' && google(false)),
      legs ? el('details', { class: 'steps', open: steps, ontoggle: ({ currentTarget }) => { steps = currentTarget.open; } },
        el('summary', {}, `${trip.legs.length} ${trip.legs.length === 1 ? 'step' : 'steps'}${notices ? `, ${notices} ${notices === 1 ? 'notice' : 'notices'}` : ''}`),
        el('ul', { class: 'rows' }, trip.legs.flatMap((part) => [leg(part), part.stop && el('li', {}, el('b', {}, `Stop: ${part.stop}`))]).filter(Boolean)))
        : turns(trip.legs[0]),
      ...(besideWay(trip) || []));
  }

  function directions() {
    const focused = document.activeElement?.dataset?.kind;
    const { to, via, adding, onFoot, mode, from, origin, state, list = [], picked, error, saved, known, asked } = app.trip;
    const input = el('input', { type: 'search', id: 'trip-to', placeholder: adding === 'start' ? 'Where to start from' : adding ? 'Where to stop on the way' : 'Where to?', 'aria-label': adding === 'start' ? 'Start from' : adding ? 'Stop on the way' : 'Where to', autocomplete: 'off', value: asked || (adding ? '' : to?.name || ''), oninput() { drawOffers(); if (clear) { clear.hidden = input.value !== shown; find.hidden = !clear.hidden; } } });
    const shown = input.value;
    // A place is chosen, or there are some to choose from: until something else is written there is nothing to find.
    const clear = (to || app.trip.found) && !adding && button('Clear', () => app.clearTrip(), { 'aria-label': 'Clear the directions', hidden: true });
    const find = el('button', { type: 'submit', class: 'btn' }, 'Find');
    if (clear && shown && !(asked && ['none', 'error'].includes(state))) { clear.hidden = false; find.hidden = true; }
    const offered = el('div', { class: 'offers' });
    drawOffers = () => offered.replaceChildren(...[offers(input.value)].filter(Boolean));
    if (adding === 'start' && !asked) drawOffers();
    const search = el('form', { class: 'trip-to', onsubmit(event) { event.preventDefault(); if (!input.value.trim()) return input.focus(); if (matchMedia('(pointer: coarse)').matches) input.blur(); /* the keyboard would cover the answers */ app.findTarget(input.value.trim()); } }, input, find, clear, adding && button('Cancel', () => app.addingStop(false)));
    const start = el('select', { 'aria-label': 'From', id: 'trip-from', onchange: () => (start.value === 'other' ? app.addingStop('start') : app.planTrip({ from: start.value })) },
      [['me', 'From me'], ['center', 'From centre'], ...(origin ? [['place', `From ${origin.name}`]] : []), ['other', 'From another place…']].map(([value, label]) => el('option', { value, selected: value === from }, label)));
    const at = el('input', { type: 'datetime-local', 'aria-label': 'Time', id: 'trip-time', value: time, hidden: when === 'now', onchange: () => { time = at.value; ask(); } });
    const ask = () => app.planTrip({ when: when === 'now' || !time ? null : { time: new Date(time).getTime(), arrive: when === 'arrive' } });
    const choice = el('select', { 'aria-label': 'When', id: 'trip-when', onchange: () => { when = choice.value; at.hidden = when === 'now'; if (when === 'now' || time) ask(); } },
      [['now', 'Leave now'], ['leave', 'Leave at'], ['arrive', 'Be there by']].map(([value, label]) => el('option', { value, selected: value === when }, label)));
    const chosen = list[picked];
    const access = el('select', { 'aria-label': 'Getting to the stop', id: 'trip-access', onchange: () => app.planTrip({ access: access.value }) },
      Object.entries(ACCESS).map(([value, { label }]) => el('option', { value, selected: value === app.trip.access }, label)));
    const later = when !== 'now' && time && new Date(time).getTime() - Date.now() > 3600000;

    // The chosen one always shows, also when it is further down.
    const few = whole === list || list.length <= FEW + 1 ? list : list.filter((trip, i) => i < FEW || i === picked);
    bodies.directions(chosen ? formatHours(chosen.seconds / 3600) : '',
      search, offered,
      !to && from === 'place' && el('div', { class: 'trip-options' }, start),
      app.trip.found && el('ul', { class: 'rows' }, app.trip.found.map((place) => el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.chooseTarget(place) }, place.title || place.name), el('span', { class: 'dim' }, [place.about, formatDistance(distance(app.center, place))].filter(Boolean).join(', ')))),
        app.trip.wider && el('li', {}, el('button', { type: 'button', class: 'link', onclick: () => app.findTarget(app.trip.wider, true) }, `Search places for “${app.trip.wider}”`), el('span', { class: 'dim' }, 'Everywhere'))),
      !to && !app.trip.found && [quickTargets(), app.route.points.length < 2 && [finePrint('You can also tap a pin on the map and choose Directions. ', !app.home && 'Not at home now? Tap your home on the map, choose More and then Set home. Home, the car and these lists stay in this browser.')]].flat(),
      to && via.length > 0 && el('ol', { class: 'rows via', 'aria-label': 'Stops on the way' }, via.map((stop, i) => (stop.around ? stop.around.id !== via[i - 1]?.around?.id && el('li', { class: 'split' },
        el('span', {}, el('b', {}, stop.name), stop.around.by && `, by ${stop.around.by}`),
        stop.around.extra !== null && el('span', { class: 'dim' }, extra(stop.around.extra)),
        el('span', { class: 'via-buttons' }, button('Remove', () => app.planTrip({ via: via.filter((one) => one.around?.id !== stop.around.id) }), { 'aria-label': `Remove the way around: ${stop.name}` }))) : el('li', { class: 'split' },
        el('span', {}, el('b', {}, `${via.slice(0, i + 1).filter((one) => !one.around).length} `), stop.name),
        el('span', { class: 'via-buttons' },
          i > 0 && !via.some((one) => one.around) && button('Earlier', () => app.planTrip({ via: via.with(i, via[i - 1]).with(i - 1, stop) }), { 'aria-label': `${stop.name}: earlier` }),
          button('Remove', () => app.planTrip({ via: via.toSpliced(i, 1) }), { 'aria-label': `Remove ${stop.name}` })))))),
      to && onFoot && el('p', { class: 'on-foot' }, `Then ${formatHours(onFoot.walk / 3600)} on foot to `, el('b', {}, onFoot.to.name), '. ',
        button('Parked, walk on', () => app.walkOn()), ' ', button('Drive to the door', () => app.planTrip({ to: onFoot.to }))),
      adding === 'start' && hint('Search, or tap a pin on the map and choose More, then From here.'),
      adding === true && hint('Search, or tap a pin on the map and choose “Add stop”.'),
      adding === true && state === 'ready' && ON_THE_WAY[mode] && list.length > 0 && onTheWay(),
      mode === 'car' && to && parkingList(),
      to && [
        el('div', { class: 'modes', role: 'group', 'aria-label': 'How to get there' }, Object.entries(TRAVEL).map(([key, { label }]) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(key === mode), onclick: () => app.planTrip({ mode: key }) }, label))),
        el('div', { class: 'trip-options' }, start, (from !== 'me' || app.trip.start) && button('Swap', () => app.swapTrip(), { class: 'btn swap', title: 'The way back', 'aria-label': 'Swap start and end' }), choice, mode === 'transit' && access, at),
      ],
      to && app.trip.blocked && from === 'center' && el('p', { class: 'blocked', role: 'status' }, 'Your location is blocked, so this starts from the centre.'),
      state === 'loading' && hint(asked ? 'Searching…' : from === 'me' && !app.trip.start ? 'Finding where you are…' : 'Looking for the way…'),
      state === 'none' && el('p', { role: 'alert' }, error),
      // A search is tried again with its own button.
      state === 'error' && [el('p', { class: 'error', role: 'alert' }, error),
        !asked && el('div', { class: 'actions' }, from === 'me' && !app.trip.start && button('Start from the centre', () => app.planTrip({ from: 'center' }), { class: 'btn main' }), from === 'me' && !app.trip.start && button('Start from another place', () => app.addingStop('start')), button('Try again', () => app.planTrip({})))],
      state === 'ready' && !list.length && el('p', {}, mode === 'transit' ? (app.trip.access === 'walk' ? 'No bus or train found for this time.' : 'No bus or train found this way. Try walking to the stop.') : mode === 'hire' ? 'No shared bike or scooter that can be taken now gets you there within an hour. Many city bikes are away for the winter.' : `No way found that takes less than ${TRAVEL[mode].hours} hours, the most the trip planner answers for. ${mode === 'car' ? 'Add a stop on the way' : 'Try another way of travelling'}.`),
      state === 'ready' && list.length > 0 && [
        ...cycleInstead(),
        el('ul', { class: 'rows trips' }, few.map((trip) => [trip, list.indexOf(trip)]).map(([trip, i]) => el('li', { class: `split${i === picked ? ' picked' : ''}` },
          el('span', {}, el('b', {}, formatHours(trip.seconds / 3600)), mode === 'transit'
            ? ` ${departureTime({ time: trip.start, zone: trip.legs[0].zone })} to ${departureTime({ time: trip.end, zone: trip.legs[0].zone })}`
            : `, ${formatDistance(trip.metres)}`),
          mode === 'transit' && el('span', { class: 'dim' }, trip.legs.some((part) => part.cancelled) && el('b', { class: 'warn' }, 'Cancelled '), hasClosedStop(trip) && el('b', { class: 'warn' }, 'Closed stop '), ridesOf(trip) || 'on foot',
            trip.legs.some((part) => part.changes?.notices.length) && el('span', { class: 'warn' }, ', changes')),
          mode === 'hire' && el('span', { class: 'dim' }, `${trip.legs.find((part) => part.hire).mode}, ${formatDistance(trip.legs[0].hire ? 0 : trip.legs[0].metres)} from the start`),
          list.length > 1 && i !== picked && button('Show', () => app.pickTrip(i), { 'aria-label': `Show trip ${i + 1}` }),
          i === picked && setOff(trip),
          i === picked && details(trip)))),
        el('div', { class: 'actions' },
          few.length < list.length && button(`Show all ${list.length}`, () => { whole = list; directions(); }, { 'aria-label': `Show all ${list.length} trips` }),
          mode === 'transit' && !via.length && !app.trip.last && button('Last one tonight', () => app.lastTonight())),
        app.trip.last && lastRide(),
        chosen && onThisDrive(),
      ],
      to && !adding && state !== 'error' && el('div', { class: 'actions' },
        button('Add a stop', () => app.addingStop()),
        mode === 'car' && state === 'ready' && list.length > 0 && !app.trip.parking && button(onFoot ? 'Other parking' : 'Find parking there', () => app.findParking()),
        via.length > 1 && !via.some((stop) => stop.around) && button('Shortest order', () => app.sortVia())),
      to && !list.length && ['ready', 'error'].includes(state) && el('div', { class: 'actions' }, google(false)),
      to && hint(saved ? 'From the paths of OpenStreetMap, because the trip planner did not answer.' : 'It does not know about closures, ice or snow.'),
      to && !saved && finePrint(`${known === 'me' ? 'Your location and the place were' : 'The two places were'} sent to Transitous to find the way.`),
      mode === 'transit' && app.trip.access === 'bike' && list.length > 0 && hint('Not every train or bus takes bikes at busy times, and some want a ticket or a booking for it. Check with the operator.'),
      chosen?.legs.some((part) => part.hire) && hint(`${later ? 'Scooters and bikes move, so look again closer to the time.' : chosen.legs.some((part) => part.hire?.one) ? 'Free a moment ago, so somebody else may take it first.' : 'Whether it is still there could not be checked.'} The operator’s app tells the price and where you may ride and park.`),
      to && via.length > 0 && ['transit', 'hire'].includes(mode) && hint('No time is kept for the stops themselves.'),
      to && !saved && finePrint('By ', link('https://transitous.org/sources/', 'Transitous and its sources'), ', with OpenStreetMap', mode === 'transit' && app.trip.changes === 'ready' && [', and announced changes by ', link('https://www.oulunliikenne.fi/', 'Oulunliikenne')], '.'));
    if (focused) document.querySelector(`[data-kind="${focused}"]`)?.focus({ preventScroll: true });
  }

  return { renderers: { directions }, uses: {} };
}
