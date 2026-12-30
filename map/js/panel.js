// Renders the panel's tabs. Reads the app's data and calls back into its actions; keeps no data itself.
import { easternBorder, flightChecks } from './reserves.js';
import { EVERYWHERE, extrasHere, hasLayer, hasSection, missingText } from './coverage.js';
import { hasOulu } from './oulu.js';
import { sumPaths } from './upkeep.js';
import { inSeason } from './facilities.js';
import { LEVELS as ALERT_LEVELS } from './alerts.js';
import { createDirectionsPanel } from './directions-panel.js';
import { ACTIVITIES, DEFAULT_SPEED, NOTE_KINDS, OTHER_TOOLS, SHORT_KINDS, START_CITIES, PLACE_CATEGORIES, placeKind, placeName } from './config.js';
import { LEVELS, addKp, assessHour, bestWindow, describeLimits, goodFor, groundNote, hourText, kpNeeded, needsLamp, summarizeDays, summarizeHours, dayLabel, whyNot, windowText } from './conditions.js';
import { canWorkOffline, storedMaps } from './offline.js';
import { badge } from './alert-list.js';
import { DAY_PARTS, FILTERS, chosenDay, comingWeekday, isKnown, payNow, stateNow, stateOn, nearestOfKinds, apartPlaces, sortKey, sortsOf, usefulFilters } from './facts.js';
import { FAR, SERVICE_CAP, isService, reachOf } from './services.js';
import { stopFinder } from './stops-panel.js';
import { firstGood, lightText, wetWord } from './brief.js';
import { KINDS, addDays, chosenOnes, cityCalendars, isOver, weekendFrom } from './happenings.js';
import { whenText } from './happenings-panel.js';
import { ahead, cents, cheapest, span } from './power.js';
import { departureTime, lateness, rideName, trackOf } from './transit.js';
import { createJourneySections } from './journey-panel.js';
import { worksOnTheWay } from './way-facts.js';
import { withAloft } from './aloft.js';
import { createFlightSection } from './flight-panel.js';
import { createMoreSections } from './more-panel.js';
import { HOLD_MS, createHolds, createSteady, isWaiting } from './hold.js';
import { calm, createFolds, none } from './folds.js';
import { createNones } from './nones.js';
import { createTripPlan } from './trip-plan-panel.js';
import { createSafetySections } from './safety-panel.js';
import { lengthsFor } from './loops.js';
import { LOOK, PACK_REACH, packAt, packs } from './packs.js';
import { renderProfile, svg } from './profile.js';
import { keepFocus } from './keep-focus.js';
import { describeHour, renderHours } from './hour-chart.js';
import { closuresText, drivingText, pathsText, roadsInShort, sortNotices } from './roads-now.js';
import { isFresh, rainAhead, renderSoon, soonText, stepsAhead } from './nowcast.js';
import { renderStrip, skyIcon, skyNow, skyOf, skyOfDay, withRadar } from './sky.js';
import { noteName, noteOwner } from './share.js';
import { cutTrack, trackDay, trackFacts, trackTotals, trackWhen } from './tracks.js';
import { nearFirst, shapeOf } from './saved-routes.js';
import { ACCEPT, countItems, nameOfItem } from './map-files.js';
import { alongRoute, climb, formatHours, routeLength, travelHours } from './route.js';
import { SETTINGS } from './settings.js';
import { AIRFIELD_RADIUS, PLACE_CAP, cameraImage, localText } from './sources.js';
import { BESIDE } from './side-trips.js';
import { sunTimes } from './sun.js';
import { topStory } from './security.js';
import { compassPoint, direction, distance, el, formatDay, formatClock, formatAgo, formatDistance, formatReach, formatTemp, formatTime, formatWind, inFinland, within, store, wholeDegrees, formatMoment, finePrint } from './util.js';
import { KIND_TEXT, distanceToOutline, nearestOn, zoneHeights, zoneVerdict, zonesInArea } from './zones.js';

const SHORT = 4; // rows until somebody asks for all
const LONGEST = 100;
const SNOW_REACH = 40000; // metres to the station whose snow still says something
const NEAREST_KINDS = 4;
const ROUTE_REACH = 500;
const hint = (...text) => el('p', { class: 'hint' }, ...text);
/** Offered for every activity. */
/** What stands first in its tab and says by itself what it is: a phone needs no heading there. */
const SELF_EVIDENT = ['hazards', 'now', 'roadsnow', 'nearby', 'newsnow', 'flying', 'directions'];
const EVERYDAY = ['grocery', 'food', 'toilet', 'water'];
const kindOf = placeKind;
const inSentence = (text) => text.replace(/^(Today|Tomorrow)/, (day) => day.toLowerCase());
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const outside = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const button = (text, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, text);
const linkButton = (text, onclick) => el('button', { type: 'button', class: 'link', onclick }, text);
const row = (title, ...details) => el('li', {}, title, details.filter(Boolean).map((detail) => (typeof detail === 'string' ? el('span', { class: 'dim' }, detail) : detail)));
const clock = (time) => time.slice(11, 16);
const STRIP_HOURS = 24;

/** tab -> its sections, in order: [key, title, what it holds, where its heading has no fact to tell]. */
export const LAYOUT = {
  area: [['glance'], ['residents', 'People and homes'], ['daily', 'Everyday life nearby', 'shops, schools, health care'], ['extras', 'What is known here'], ['elsewhere', 'Open this area in', 'other maps and services'], ['saved', 'Saved areas', 'none yet'], ['offline', 'Offline use', 'save this area'], ['data', 'Your data', 'back it up or move it'], ['settings', 'Settings', 'panel, map and gestures'], ['about', 'About this page', 'contact and sources']],
  weather: [['now', 'Now'], ['conditions', 'Days and hours'], ['sun', 'Daylight'], ['air', 'Air quality'], ['measured', 'Measured nearby'], ['lakes', 'Lakes and rivers'], ['sea', 'Sea']],
  roads: [['roadsnow', 'Now'], ['departures', 'Departures'], ['rentals', 'Shared bikes and scooters'], ['garages', 'Free parking spaces'], ['cameras', 'Road cameras'], ['roadcond', 'Road conditions'], ['traffic', 'Traffic notices'], ['signs', 'Electronic road signs'], ['flow', 'Traffic speed'], ['maintenance', 'Ploughs and maintenance'], ['accidents', 'Road accidents'], ['transit', 'Trains and ships'], ['boating', 'Boating']],
  places: [['nearby', 'Nearest'], ['places', 'All places'], ['sports', 'Ski tracks, rinks and water'], ['charging', 'Car charging', 'which are free now'], ['articles', 'Wikipedia articles', 'about places here'], ['heritage', 'History and protected nature']],
  safety: [['hazards', 'Alerts'], ['emergency', 'Emergency', '112 and other numbers'], ['rescue', 'Help nearby'], ['security', 'Security and military', 'news, military areas'], ['power', 'Power cuts and electricity'], ['lightning', 'Lightning'], ['radiation', 'Radiation'], ['quakes', 'Earthquakes']],
  news: [['newsnow', 'Latest'], ['events', 'What’s on'], ['news', 'News', 'from the area'], ['images', 'Latest pictures', 'satellite, nature, streets'], ['posts', 'Public posts', 'from Mastodon'], ['radio', 'Radio', 'stations to listen to']],
  drone: [['flying', 'Weather for flying'], ['drone', 'Before you fly'], ['space', 'Solar activity', 'disturbs GPS'], ['imagery', 'Open aerial imagery']],
  plan: [['route', 'Route'], ['onway', 'Weather on the way'], ['underfoot', 'Underfoot'], ['risks', 'Accidents on the way'], ['along', 'Along the route'], ['past', 'History on the way'], ['loops', 'Round trips', 'suggested walks and rides'], ['tripplan', 'Send the trip', 'a plan or a summary'], ['directions', 'Directions', 'to any place'], ['myroutes', 'Saved routes', 'none yet'], ['tracks', 'Recorded tracks', 'none yet'], ['notes', 'Notes', 'none yet'], ['mapfiles', 'Map files', 'open your own']],
  team: [['team', 'Team'], ['people', 'People'], ['messages', 'Messages'], ['routes', 'Shared routes']],
};

const KEPT_REACH = 100000; // metres: a camera somebody has kept is listed from this far
/** Sections with a layer of their own, which they can show and hide: key -> {layer: name, where one word is not enough}. */
const ON_MAP = { departures: { stops: '' }, roadcond: { roadcond: '' }, traffic: { traffic: '' }, cameras: { cameras: '' }, maintenance: { maintenance: '' }, measured: { stations: '' }, imagery: { imagery: 'the outlines' }, transit: { trains: 'trains', ships: 'ships' } };
export const sectionsOnMap = (layer) => Object.keys(ON_MAP).filter((key) => layer in ON_MAP[key]);

/** What stands above the first section of a group: what somebody made after what the page tells, and kinds of traffic. */
const GROUPS = { emergency: 'Get help', security: 'Follow what happens', residents: 'About this area', saved: 'Yours', settings: 'This page', myroutes: 'Yours', departures: 'Getting around', cameras: 'On the road', transit: 'Rail and sea' };
/** Sections that say nothing before there is a route. */
export const NEED_ROUTE = ['underfoot', 'risks', 'onway', 'along', 'past'];

export function createPanel(app) {
  let uses = {}; // which sections show which source
  const bodies = {};
  // Lists from before there were two of them hold what was folded.
  const before = store.get('folded', []);
  const holds = createHolds(store.get('heights', {}), (saved) => store.set('heights', saved));
  const PART_OF = { pictures: 'newsnow', coming: 'newsnow', nearest: 'glance' }; // rows of a section with more than one
  const steady = createSteady((key, ms) => setTimeout(() => renderers[PART_OF[key] || key](), ms));
  /** Keeps a section as high as it will be, until its answers are there. The first tab has a place for each of its rows instead. */
  function hold(key) {
    if (key === 'glance') return;
    const { body } = bodies[key];
    const waits = isWaiting(Object.entries(uses).filter(([, names]) => names.includes(key)).map(([source]) => app.sources[source]?.state).filter(Boolean)) || (key === 'hazards' && (!app.watching.ready || app.watching.waiting?.length > 0));
    const before = body.style.minHeight;
    const room = folds.isFolded(key) ? 0 : holds.room(key, waits);
    body.style.minHeight = room ? `${room}px` : '';
    if (room && !before) setTimeout(() => { body.style.minHeight = ''; }, HOLD_MS);
    if (!waits && before) requestAnimationFrame(() => holds.settled(key, body.offsetHeight));
  }
  const folds = createFolds(Array.isArray(before) ? { closed: before, opened: [] } : before, (saved) => store.set('folded', saved));
  const nones = createNones(store.get('nones', []), (saved) => store.set('nones', saved));
  const tabOf = (key) => Object.keys(LAYOUT).find((tab) => LAYOUT[tab].some(([name]) => name === key));
  const gathering = {}; // tab -> timer
  /** Leaves out the rows with nothing to tell, once all of a tab has answered. */
  function gather(tab) {
    clearTimeout(gathering[tab]);
    gathering[tab] = setTimeout(() => {
      const keys = LAYOUT[tab].map(([key]) => key);
      if (Object.entries(uses).some(([source, names]) => app.sources[source]?.state === 'loading' && names.some((key) => keys.includes(key)))) return;
      const view = document.getElementById(`view-${tab}`);
      if (!view.hidden && view.scrollTop > 20) return; // somebody is reading further down
      nones.gather(keys, (key) => !folds.isFolded(key) || bodies[key].section.contains(document.activeElement));
      showNones(tab);
    }, 400);
  }
  function showNones(tab) {
    for (const [key] of LAYOUT[tab]) bodies[key].section.classList.toggle('is-none', nones.isAway(key));
    showGroups(tab);
    drawAway(tab);
  }
  /** The name of a group is there when something in it is, and when there is something to tell it apart from. */
  function showGroups(tab) {
    const labels = [...document.querySelectorAll(`#sections-${tab} > .group-label`)];
    if (!labels.length) return;
    const shown = new Map([[null, 0]]); // label -> how many sections stand under it
    let label = null;
    for (const [key] of LAYOUT[tab]) {
      label = labels.find((one) => one.dataset.group === key) || label;
      const { section } = bodies[key];
      if (!section.hidden && !nones.isAway(key) && !SELF_EVIDENT.includes(key)) shown.set(label, (shown.get(label) || 0) + 1);
    }
    const groups = [...shown.values()].filter(Boolean).length;
    for (const one of labels) one.hidden = !shown.get(one) || groups < 2;
  }
  function mapSwitch(key) {
    const layers = Object.entries(ON_MAP[key] || {}).filter(([layer]) => hasLayer(layer, app.center, app.radius));
    return layers.length ? [el('div', { class: 'actions' }, layers.map(([layer, name]) => {
      const on = app.layers.has(layer);
      return button(on ? `Hide ${name || ''}`.trim() + ' from the map' : `Show ${name || ''}`.trim() + ' on the map', () => app.toggleLayer(layer), { 'aria-pressed': String(on) });
    }))] : [];
  }
  const explained = new Set(); // sections whose small print is open, until the page is closed
  /** What ends a section: the switches for the map, and the small print behind a link on the same row. */
  function foot(key, title, small, row) {
    const switches = [row, ...mapSwitch(key)].filter(Boolean);
    if (!small.length) return switches;
    const text = el('div', { class: 'small-print' }, ...small);
    const about = el('button', { type: 'button', class: 'link about-this', 'aria-label': `About this: ${title}`, onclick: () => { if (!explained.delete(key)) explained.add(key); show(); } }, 'About this');
    const show = () => { text.hidden = !explained.has(key); about.setAttribute('aria-expanded', String(!text.hidden)); };
    show();
    return [el('div', { class: 'foot' }, ...switches, about), text];
  }
  function showFold(key) {
    const { heading, body } = bodies[key];
    if (!heading) return;
    heading.setAttribute('aria-expanded', String(!folds.isFolded(key)));
    body.hidden = folds.isFolded(key);
    if (key === 'conditions') showDay();
  }
  for (const [tab, sections] of Object.entries(LAYOUT)) {
    for (const [key, title, about] of sections) {
      const count = el('span', { class: 'count' });
      const body = el('div');
      const heading = title && el('button', { type: 'button', class: 'fold', onclick: () => { folds.turn(key); showFold(key); app.woken(); } }, el('span', {}, title), ' ', count);
      const say = (text) => { count.textContent = text || about || ''; count.classList.toggle('about', !text); };
      say('');
      if (GROUPS[key]) document.getElementById(`sections-${tab}`).append(el('p', { class: 'group-label', 'data-group': key }, GROUPS[key]));
      const section = el('section', { class: SELF_EVIDENT.includes(key) ? 'self-evident' : null }, title && el('h2', {}, heading), body);
      document.getElementById(`sections-${tab}`).append(section);
      bodies[key] = (label, ...content) => {
        const parts = content.flat(2).filter(Boolean);
        // A heading that stands alone also says when its answer is an old copy, kept for when there is no connection.
        const saved = Math.min(...Object.entries(uses).filter(([source, names]) => names.includes(key) && app.sources[source]?.oldFrom).map(([source]) => app.sources[source].oldFrom));
        const failed = parts.some((part) => part.className === 'error' && part.textContent);
        const text = folds.say(key, label, failed);
        count.classList.toggle('loud', folds.isLoud(key, label, failed));
        say(folds.isFolded(key) && Number.isFinite(saved) ? `${text}, read ${formatTime(saved)}` : text);
        const small = parts.filter((part) => part.classList?.contains('fine-print'));
        const main = parts.filter((part) => !small.includes(part));
        // A row of buttons that ends the section takes the link along.
        const row = small.length && main.at(-1)?.classList?.contains('actions') ? main.pop() : null;
        keepFocus(body, () => body.replaceChildren(...main, ...foot(key, title, small, row)));
        bodies[key].none = label?.none;
        const wasAway = nones.isAway(key);
        nones.tell(key, failed ? 'something' : label?.none ? 'none' : label ? 'something' : 'waiting');
        if (wasAway && !nones.isAway(key)) showNones(tab);
        gather(tab);
        showFold(key);
        hold(key);
      };
      Object.assign(bodies[key], { section, heading, body, say });
      showFold(key);
    }
  }

  const away = {}; // tab -> the lines about what there is not here
  function drawAway(tab) {
    const sections = LAYOUT[tab];
    const missing = tab === 'team' ? '' : missingText(sections, app.center, app.radius);
    const empty = nones.named(sections.map(([key]) => key)).filter((key) => !bodies[key].section.hidden);
    if ((missing || empty.length) && !away[tab]) document.getElementById(`sections-${tab}`).append(away[tab] = el('div', { class: 'hint away', tabindex: '-1' }));
    if (!away[tab]) return;
    away[tab].hidden = !missing && !empty.length;
    away[tab].replaceChildren(...[
      ...[['here', 'Nothing here now: '], ['yet', 'None yet: ']].map(([kind, words]) => [words, empty.filter((key) => bodies[key].none === kind)]).map(([words, keys]) => keys.length > 0 && el('p', {}, words, ...keys.flatMap((key, i) => [i > 0 && ', ', button(sections.find(([name]) => name === key)[1], () => { app.jump(tab, key); bodies[key].heading.focus({ preventScroll: true }); }, { class: 'link' })]))),
      missing && el('p', {}, missing)].filter(Boolean));
  }
  /** Key of the section at the top of an open tab, or null at its very top. */
  function sectionAt(tab) {
    const view = document.getElementById(`view-${tab}`);
    if (view.scrollTop < 20) return null;
    const { top } = view.getBoundingClientRect();
    return LAYOUT[tab].find(([key]) => bodies[key].section.getBoundingClientRect().bottom > top + 30)?.[0];
  }

  // Which long lists somebody has opened, until the page is closed.
  const opened = new Set();
  /** A list that starts short. draw(item) gives a row, or a picture when `kind` is 'thumbs'. `must` is there even when the list is short. */
  function shortList(section, items, draw, { limit = SHORT, kind = 'rows', id = section, must } = {}) {
    const all = opened.has(id);
    const shown = items.slice(0, all ? LONGEST : limit).map(draw);
    // One hidden row is not worth a button.
    if (items.length === limit + 1 && !all) shown.push(draw(items[limit]));
    else if (items.indexOf(must) >= shown.length) shown.push(draw(must));
    const turn = () => {
      opened[all ? 'delete' : 'add'](id);
      renderers[section]();
      const button = bodies[section].body.querySelector(`[data-list="${id}"]`);
      button?.focus({ preventScroll: true });
      if (all) button?.scrollIntoView({ block: 'nearest' });
    };
    return [
      shown.length > 0 && el(kind === 'rows' ? 'ul' : 'div', { class: kind }, shown),
      items.length > limit + 1 && el('button', { type: 'button', class: 'link show-all', 'data-list': id, 'aria-expanded': String(all), onclick: turn }, all ? 'Show fewer' : `Show ${items.length > LONGEST ? `the first ${LONGEST} of ${items.length}` : `all ${items.length}`}`),
    ];
  }
  /** Leaves out the sections that know nothing about this area, and names them at the end of the tab instead. */
  function showReach() {
    for (const [tab, sections] of Object.entries(LAYOUT)) {
      for (const [key] of sections) {
        if (NEED_ROUTE.includes(key) || tab === 'team') continue;
        const on = hasSection(key, app.center, app.radius);
        bodies[key].section.hidden = !on;
      }
      showNones(tab);
    }
  }
  /** Leaves out the sections about a route while there is none. */
  function showRouteSections() {
    const on = app.route.points.length > 1;
    for (const key of NEED_ROUTE) bodies[key].section.hidden = !on;
    folds.rest('directions', on && !app.trip.to);
    showFold('directions');
    // Without a route, most come here to get somewhere.
    const [first, second] = on || app.route.drawing ? [bodies.route.section, bodies.directions.section] : [bodies.directions.section, bodies.route.section];
    if (first.parentNode.firstElementChild === first) return;
    first.parentNode.prepend(first);
    if (first === bodies.route.section) bodies.tripplan.section.after(second); else first.after(second);
  }

  /** Placeholder for a source without data, or null when it is ready to show. */
  /** What stands in a section until its source has answered. A forecast that lies all in the past is no answer either, except for the `sun`. */
  function pending(key, sun = false) {
    const source = app.sources[key];
    if (source.state === 'error') return el('p', { class: 'error' }, `Could not load this: ${source.error}. `, button('Try again', () => app.load(key)));
    if (source.state !== 'ready') return hint(source.slow ? 'The server is slow to answer. Still trying…' : 'Loading…');
    return key === 'forecast' && !sun && !hoursLeft(source.data.hours).length ? el('p', {}, 'The forecast that was saved here is too old to tell about now.') : null;
  }

  let selectedDay = null;
  let readHour = null; // the hour of the strip that is read out under it
  const near = (list, radius = app.radius) => within(list, app.center, radius);
  const keptFirst = (list) => app.keptCameras.map((id) => list.find((camera) => camera.id === id)).filter(Boolean);
  const limits = () => ACTIVITIES[app.activity].limits;
  const allHours = (forecast = app.sources.forecast.data, point = app.center) => addKp(point === app.center ? withRadar(withAloft(hoursLeft(forecast.hours), app.sources.aloft.data), stepsAhead(app.sources.nowcast.data, Date.now())) : hoursLeft(forecast.hours), app.sources.kp.data, point);
  const stations = () => ['stations', 'observations'].flatMap((key) => app.sources[key].data || []);
  const imagesHere = () => app.sources.imagery.data.images.filter((image) => distanceToOutline(app.center, image.outline) <= app.radius);
  const airfieldRadius = () => Math.max(app.radius, AIRFIELD_RADIUS);

  const today = () => localText(Date.now(), app.localOffset()).slice(0, 10);
  const dayName = (date) => dayLabel(date, today());

  /** The longest good time in words, or null. withLamp: hours that are only too dark count too, if there are two or more in a row. */
  function bestText(hours, withLamp = false) {
    const best = bestWindow(hours.map((hour) => (withLamp && needsLamp(hour, limits()) ? 0 : assessHour(hour, limits()).level)));
    if (!best || (withLamp && best.end === best.start)) return null;
    const { offset } = app.sources.forecast.data;
    if (best.end - best.start === 23) return 'any time';
    const part = (time) => ({ day: dayName(time.slice(0, 10)), clock: clock(time) });
    return windowText(part(hours[best.start].time), part(localText(hours[best.end].t + 3600000, offset)), best.end - best.start + 1);
  }

  // --- In a few words, for the Area tab and the search box ---

  /** {temp, air, rain, sky} of right now in words, or null when the saved forecast is too old for that. */
  function weatherWords({ hours: all, offset }) {
    const hours = hoursLeft(all);
    if (!hours.length) return null;
    const at = (ms) => clock(localText(ms, offset));
    const now = weatherNow();
    return {
      temp: formatTemp(now.temp), sky: skyNow(hours, now.steps, Date.now()), rain: rainAhead(now.steps, hours, now.temp, Date.now(), offset)[0],
      air: [Number.isFinite(now.feels) && Math.abs(now.feels - now.temp) >= 2 && `feels like ${wholeDegrees(now.feels)}`, `wind ${wholeDegrees(now.wind)} m/s`].filter(Boolean).join(', '),
    };
  }
  function weatherText(data) {
    const said = weatherWords(data);
    return said ? [said.temp, said.air, said.rain].filter(Boolean).join(', ') : 'the saved forecast is too old';
  }
  function kpText(steps) {
    const now = steps.find((step) => Date.now() >= step.t && Date.now() < step.t + 3 * 3600000);
    const needed = kpNeeded(app.center);
    return now && `${now.kp.toFixed(1)}, ${app.activity === 'drone' ? now.kp > limits().kp ? 'can disturb GPS' : 'GPS should work normally' : now.kp >= needed ? 'enough for northern lights here' : `northern lights need about ${Math.ceil(needed)} here`}`;
  }

  /** When to go out for the activity: {level, text}. */
  function goodText() {
    const hours = allHours();
    const soon = bestText(hours.slice(0, 24));
    // Somebody ready to go wants to hear that it is good already, also when a longer time comes later.
    const open = soon && soon !== 'any time' && hours[0].t - Date.now() < 3600000 ? goodFor(hours.slice(0, 24).map((hour) => assessHour(hour, limits()).level)) : 0;
    if (open) {
      const until = clock(localText(hours[open - 1].t + 3600000, app.sources.forecast.data.offset));
      const later = bestText(hours.slice(open, 24));
      return { level: 0, text: `Good until ${until}${later ? ` and ${inSentence(later)}` : ''}` };
    }
    if (soon) return { level: 0, text: soon === 'any time' ? 'Good at any time in the next 24 hours' : `Best ${inSentence(soon)}` };
    const lamp = bestText(hours.slice(0, 24), true);
    if (lamp) return { level: 1, text: `Good with a lamp ${lamp === 'any time' ? 'at any time in the next 24 hours' : inSentence(lamp)}` };
    const later = firstGood(hours.map((hour) => assessHour(hour, limits()).level));
    const why = whyNot(hours.slice(0, later ? 24 : undefined), limits());
    const because = why ? ` (${why})` : '';
    return { level: 2, text: later ? `No good time in the next 24 hours${because}, then ${inSentence(dayName(hours[later[0]].time.slice(0, 10)))} ${clock(hours[later[0]].time)}–${clock(localText(hours[later[1]].t + 3600000, app.sources.forecast.data.offset))}` : `No good time in this forecast${because}` };
  }

  /** Answers for the search box, by what is asked: (day) => {title, text, note, run}, or null. day: days from today, null for now. */
  const inWords = (() => {
    const name = (day) => (day === null ? 'now' : ['today', 'tomorrow'][day] || new Date(`${addDays(today(), day)}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'long', ...(day > 6 && { day: 'numeric', month: 'long' }), timeZone: 'UTC' }));
    const at = (ms) => clock(localText(ms, app.localOffset()));
    const eventSpan = (day, weekend) => (weekend ? weekendFrom(today()) : { day: day === null ? null : addDays(today(), day), until: null });
    const partOf = (date, part) => ({ time }) => {
      const [from, to] = DAY_PARTS[part] || [0, 24];
      const hour = Number(time.slice(11, 13)) + (time.slice(0, 10) === date ? 0 : time.slice(0, 10) === addDays(date, 1) ? 24 : NaN);
      return hour >= from && hour < to;
    };
    const partName = (day, part) => (!part ? name(day) : day ? `${name(day)} ${part}` : { morning: 'this morning', afternoon: 'this afternoon', evening: 'tonight', night: 'in the coming night' }[part]);
    const clockOf = (offset) => (ms) => clock(localText(ms, offset));
    const wet = (hours, at) => {
      const some = hours.filter((hour) => hour.rain >= 0.1);
      if (!hours.every((hour) => Number.isFinite(hour.rain))) return 'rain not known for every hour';
      return some.length ? `${hours.reduce((sum, hour) => sum + hour.rain, 0).toFixed(1)} mm of ${wetWord(some)} between ${at(some[0].t)} and ${at(some.at(-1).t + 3600000)}` : 'dry';
    };
    return {
      /** The weather, rain or wind of a day, a part of it, a weekend or the days ahead, here or in another town: rows. */
      weatherOf({ topic, day, part, weekend, week }, town = null, data = app.sources.forecast.data) {
        const at = clockOf(data.offset);
        const first = localText(Date.now(), data.offset).slice(0, 10);
        const hours = hoursLeft(town ? data.hours : allHours());
        const where = town ? ` in ${town.name}` : '';
        const open = (section, date) => (town ? () => app.goToWeather(town) : () => { if (date) pickDay(date); app.jump('weather', section); });
        const what = { weather: 'Weather', rain: 'Rain', wind: 'Wind' }[topic];
        const read = {
          weather: (list) => { const { min, max, wind } = summarizeHours(list, limits()); return `${wholeDegrees(min) === wholeDegrees(max) ? '' : `${wholeDegrees(min)} to `}${wholeDegrees(max)} °C, wind up to ${wholeDegrees(wind)} m/s, ${wet(list, at)}`; },
          rain: (list) => wet(list, at),
          wind: (list) => { const top = list.reduce((x, y) => (y.wind > x.wind ? y : x)); return `up to ${formatWind(top.wind)} around ${at(top.t)}`; },
        }[topic];
        const ofDay = (n, more = part) => {
          const date = addDays(first, n);
          const list = hours.filter(partOf(date, more));
          return { title: `${what}${where} ${partName(n, more)}`, text: list.length ? read(list) : 'The forecast does not reach that day', run: open('conditions', list.length ? date : null) };
        };
        if (!hours.length) return [{ title: what, text: 'The saved forecast is too old', run: open('now') }];
        if (week) {
          const days = summarizeDays(hours, limits()).filter(({ date }) => date > first);
          const damp = days.filter(({ rain }) => rain >= 0.5);
          return [{
            title: `${what}${where}, the next ${days.length} days`, run: open('conditions'),
            text: topic === 'wind' ? `up to ${formatWind(Math.max(...days.map(({ wind }) => wind)))}` : `${wholeDegrees(Math.min(...days.map(({ min }) => min)))} to ${wholeDegrees(Math.max(...days.map(({ max }) => max)))} °C`,
            note: topic === 'wind' ? null : damp.length === days.length ? 'Rain or snow every day' : damp.length ? `Rain or snow on ${damp.map(({ date }) => new Date(`${date}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })).join(', ')}` : 'Dry',
          }];
        }
        if (weekend) {
          const weekday = new Date(`${first}T12:00Z`).getUTCDay();
          return (weekday === 0 ? [0] : [6 - weekday, 7 - weekday]).map((n) => ofDay(n));
        }
        // "In the morning" is the next one there is.
        if (part && day === null) return [ofDay(hours.some(partOf(first, part)) ? 0 : 1)];
        if (day !== null && (day > 0 || part || topic !== 'rain')) return [ofDay(day)];
        if (town) {
          const { temp, wind } = hours[0] === data.hours[0] ? { ...hours[0], ...data.now } : hours[0];
          return [{ title: `${what}${where}${topic === 'rain' ? '' : ' now'}`, text: topic === 'rain' ? rainAhead([], hours, temp, Date.now(), data.offset).filter(Boolean).join(', then ') : `${topic === 'wind' ? '' : `${formatTemp(temp)}, wind `}${formatWind(wind)}`, run: open('now') }, ...(topic === 'rain' ? [] : [ofDay(0)])];
        }
        const { steps, temp, wind, gust, from } = weatherNow();
        if (topic === 'rain') return [{ title: what, text: rainAhead(steps, hours, temp, Date.now(), data.offset).filter(Boolean).join(', then ') || 'Not known', run: open('now') }];
        if (topic === 'wind') return [{ title: 'Wind now', text: `${formatWind(wind)}${Number.isFinite(from) ? ` from the ${compassPoint(from)}` : ''}${Number.isFinite(gust) ? `, gusts ${wholeDegrees(gust)}` : ''}`, run: open('conditions') }];
        return [{ title: 'Weather now', text: weatherText(data), run: open('now') }];
      },
      snow: () => {
        const station = snowStation();
        return { title: 'Snow on the ground', text: station ? `${station.snow.toFixed(0)} cm, measured ${formatDistance(station.distance)} away` : 'Not measured near here', run: () => app.jump('weather', 'measured') };
      },
      sun: (day) => {
        const run = () => app.jump('weather', 'sun');
        const { always, rise, set } = sunTimes(Date.now() + (day || 0) * 86400000, app.center);
        if (always) return { title: `Sun ${day ? name(day) : 'today'}`, text: always === 'up' ? 'It does not set' : 'It does not rise', run };
        return { title: `Sun ${day ? name(day) : 'today'}`, text: `up ${at(rise)}, down ${at(set)}`, note: day ? null : lightText(Date.now(), app.center, app.localOffset(), at, formatHours), run };
      },
      price: (day) => {
        const all = ahead(app.sources.prices.data);
        if (!inFinland(app.center) || !all.length) return null;
        const [now] = all;
        const run = () => app.jump('safety', 'power');
        const hours = day ? all.filter((hour) => hour.day === addDays(now.day, day)) : all;
        if (!hours.length) return { title: `Electricity ${name(day)}`, text: day === 1 ? 'Tomorrow’s prices come out in the afternoon' : 'Not known yet', run };
        const best = cheapest(hours);
        return { title: `Electricity ${name(day || null)}`, text: day ? `${cents(Math.min(...hours.map((hour) => hour.price)))} to ${cents(Math.max(...hours.map((hour) => hour.price)))}/kWh` : `${cents(now.price)}/kWh`, note: best && `Cheapest three hours ${span(best.from, best.to, now.day)}, ${cents(best.price)}`, run };
      },
      aurora: () => { const text = kpText(app.sources.kp.data); return text ? { title: 'Solar activity (Kp)', text, run: () => app.jump('drone', 'space') } : null; },
      alerts: () => { const { level, text, more } = app.watching.head; return { title: level == null ? 'Alerts' : `Alerts: ${ALERT_LEVELS[level].name}`, text: `${text}${more > 0 ? ` and ${more} more` : ''}`, run: () => app.jump('safety', 'hazards') }; },
      eventDays({ day, weekend }) { const span = eventSpan(day, weekend); return app.hasDays(span.day, span.until); },
      eventsIn({ day, weekend, where }, again) { const span = eventSpan(day, weekend); return app.eventsIn(where, span.day, span.until, again); },
      /** The first few, then the way to all of them. town, known: see eventsIn() in app.js, when it is about another town. */
      events: ({ day, weekend, evening = false, kind = '' }, town = null, known = null) => {
        const first = eventSpan(day, weekend);
        const chosen = { ...first, evening, kind };
        const near = (known ? known.items : app.happeningsNear()).filter((item) => !item.cancelled && !isOver(item));
        const list = chosenOnes(near, chosen);
        const what = `${kind ? KINDS[kind].label : 'What’s on'}${weekend ? ' this weekend' : day === null ? '' : evening && day === 0 ? ' tonight' : ` ${name(day)}`}${evening && (weekend || day > 0) ? ' evening' : ''}${town ? ` in ${town.name}` : ''}`;
        const all = () => { if (town) app.setArea(town, app.radius, town.name); app.chooseCalendar({ ...chosen, month: (first.day || today()).slice(0, 7) }); app.jump('news', 'events'); };
        const one = (item, over) => ({
          title: over || [KINDS[item.kind].one, item.distance !== null && !(item.rough && item.distance < 10000) && `${formatDistance(item.distance)} ${town ? 'from the centre' : direction(app.center, item)}`].filter(Boolean).join(', '),
          text: item.name, note: whenText(item), place: item, run: item.lat === undefined ? all : () => (town ? app.showAway('events', item) : app.showHappening(item)),
        });
        const partial = known?.partial ? 'Part of the list did not load' : null;
        const [nearest] = cityCalendars(town || app.center);
        const city = nearest && { title: `The city’s own calendar, ${nearest.name}`, text: 'Look there too, it has more', run: () => window.open(nearest.url, '_blank', 'noopener') };
        if (list.length) return [...list.slice(0, 3).map((item) => one(item)), list.length < 3 && city, { title: what, text: `${list.length > 3 ? `All ${list.length}` : 'More'}${town ? `: go to ${town.name}` : ' in the News tab'}`, note: partial, run: all }].filter(Boolean);
        if (known?.unread) return [{ title: what, text: known.unread, run: all }];
        const next = first.day && near.find((item) => item.first > (first.until || first.day) && (!kind || item.kind === kind));
        return [{ title: what, text: `Nothing listed ${known ? 'within 50 km' : { area: 'in this area', near: 'within 50 km', far: 'within 100 km' }[app.calendar.reach] || ''}`.trim(), note: partial, run: all }, next && one(next, 'The next one'), city].filter(Boolean);
      },
      roads: (day) => { const said = drivingText(app.sources.roadcond.data, at, Date.now(), app.keptRoads); return said && { title: `Road conditions${day ? ' now' : ''}`, text: said.text, note: day ? 'They are known only for the coming hours' : null, run: () => app.jump('roads', 'roadcond') }; },
      // Where somebody wants to get off matters more than where the train ends.
      ride: (d, call) => ({ title: `${departureTime(d)} ${rideName(d)}`, text: `${call ? `${call.name} ${departureTime(call)}, from ` : ''}${d.stop}${trackOf(d)}, ${formatDistance(d.distance)}`, note: lateness(d), run: () => app.showHere('departure', d) }),
    };
  })();

  // --- Area ---

  /** The day in a few lines. What has nothing to say is left out, or is one of the links below. */
  function glance() {
    const { forecast, places: found, cameras: roads, traffic: notices, observations, kp } = app.sources;
    const go = (tab, section) => () => (section ? app.jump(tab, section) : app.openTab(tab));
    /** One fact to press. Two fit beside each other, and what is long gets the whole width. */
    const line = (label, value, tab, section) => el('button', { type: 'button', class: `brief-row brief-fact${value.length > 44 ? ' wide' : ''}`, 'data-pick': label, onclick: go(tab, section) }, el('span', { class: 'dim' }, label), ' ', el('span', {}, value));
    /** How old it is, when it is old and nothing newer has come: ', read yesterday 23:05'. */
    const age = (...sources) => {
      const read = Math.min(...sources.filter(({ state }) => state === 'ready').map((source) => source.oldFrom ?? source.read ?? Infinity));
      return Date.now() - read > 3600000 && app.isLate() ? `Old: read ${formatTime(read)}` : '';
    };
    const old = (text) => text && el('span', { class: 'dim old' }, text);
    /** Several things to press behind one word, in a row to swipe. */
    const swipe = (label, chips) => el('div', { class: 'brief-row brief-swipe' }, el('span', { class: 'dim' }, label), el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': label, 'data-swipe': label }, chips));
    const chip = (text, onclick, props) => el('button', { type: 'button', class: 'chip', 'data-pick': text, onclick, ...props }, text);
    /** A line for a source: what it says, or that it is on its way or missing. An empty answer leaves the line out. */
    const from = (source, label, read, tab, section) => {
      const value = source.state === 'ready' ? read(source.data) : source.state === 'error' ? 'did not load' : 'loading…';
      return value && line(label, value, tab, section);
    };
    const whole = (row) => { if (row) row.classList.add('wide'); return row; };
    const { label } = ACTIVITIES[app.activity];
    const isFlying = app.activity === 'drone';

    /** The weather and whether it suits the activity: the first thing to read. */
    const weatherNews = () => {
      const said = forecast.state === 'ready' && weatherWords(forecast.data);
      // While it is on its way both rows have their places already, so that nothing moves under a finger that is about to press.
      if (!said && !['ready', 'error'].includes(forecast.state)) {
        return [
          el('button', { type: 'button', class: 'brief-row brief-weather', 'data-pick': 'Weather', onclick: go('weather', 'now') }, el('span', { class: 'dim' }, 'Weather'), el('span', {}, 'loading…')),
          el('button', { type: 'button', class: 'brief-row brief-good', 'data-pick': 'Good', onclick: go('weather', 'conditions') }, el('span', { class: 'dim' }, label), ' ', el('span', {}, 'loading…')),
        ];
      }
      if (!said) return line('Weather', forecast.state === 'error' ? 'did not load' : 'the saved forecast is too old', 'weather', 'now');
      const { level, text } = goodText();
      return [
        el('button', { type: 'button', class: 'brief-row brief-weather', 'data-pick': 'Weather', onclick: go('weather', 'now') }, said.sky && skyIcon(said.sky, 38), el('b', {}, said.temp), el('span', {}, said.air.replace(/^./, (c) => c.toUpperCase()), said.rain && el('span', { class: 'dim' }, said.rain.replace(/^./, (c) => c.toUpperCase())), old(age(forecast)))),
        el('button', { type: 'button', class: `brief-row brief-good is-${level}`, 'data-pick': 'Good', onclick: go('weather', 'conditions') }, el('span', { class: 'dim' }, label), ' ', el('span', {}, text)),
        isFlying && flyLine(),
      ].filter(Boolean);
    };
    /** Whether one may fly here at all comes with the weather for it. */
    const flyLine = () => {
      const zone = mayFly();
      const words = zone ? `${zone.title}${zone.detail ? `, ${zone.detail}` : ''}` : { loading: 'loading…', error: 'did not load', none: 'see the official map of the country' }[zoneState()];
      return el('button', { type: 'button', class: `brief-row brief-good is-${zone?.level ?? 1}`, 'data-pick': 'Zones', onclick: go('drone', 'flying') }, el('span', { class: 'dim' }, 'Drone zones'), ' ', el('span', {}, words));
    };
    const snowMonth = app.center.lat > 59 && [10, 11, 0, 1, 2, 3].includes(new Date().getMonth());
    const snowText = () => {
      const station = snowStation();
      if (!station) return snowMonth && 'Not measured near here';
      return (station.snow > 0 || snowMonth || ACTIVITIES[app.activity].ground === 'snow') && `${station.snow.toFixed(0)} cm, measured ${formatDistance(station.distance)} away`;
    };
    const trackText = (items) => {
      const [kind, on] = app.activity === 'skiing' ? ['ski', (item) => item.state?.usable] : ['swim', (item) => item.water];
      if (items?.listed) {
        const all = inSeason(items.filter((item) => item.kind === kind));
        return all.length ? `${kind === 'ski' ? `${plural(all.length, 'track')}, nearest ${all[0].name}` : `${all[0].name} (${all[0].what})`}, ${formatDistance(all[0].distance)} away` : 'None registered near here';
      }
      const found = (items || []).filter((item) => item.kind === kind && on(item));
      if (!found.length) return kind === 'ski' ? 'No open track reported near here' : null;
      return `${kind === 'ski' ? `${plural(found.length, 'track')} open, nearest` : `${found[0].water.text} at`} ${found[0].name}, ${formatDistance(found[0].distance)} away`;
    };
    const pathText = (paths) => {
      if (!paths?.length) return null;
      const { share, latest } = sumPaths(paths);
      const station = near(app.sources.stations.data || []).find((s) => s.city && Number.isFinite(s.road));
      const shut = notices.state === 'ready' ? pathsText(sortNotices(near(notices.data), Date.now()), formatDistance) : { level: 0 };
      return [latest ? `${share} % maintained in 24 h, latest ${formatTime(latest)}` : 'No maintenance reported in 3 days', station && `surface ${formatTemp(station.road)}`, shut.level > 0 && shut.text].filter(Boolean).join('. ');
    };
    /** Notices and how the roads are to drive on. What is late or missing is said, so that the rest does not look like all there is. */
    const roadLine = () => {
      const { roadcond } = app.sources;
      const asked = hasSection('roadcond', app.center, app.radius);
      const waits = !['ready', 'error'].includes(notices.state) || (asked && !['ready', 'error'].includes(roadcond.state));
      if (waits) return whole(line('Roads', 'loading…', 'roads'));
      const news = near(notices.data || []);
      const said = roadsInShort(asked ? roadcond.data : null, closuresText(sortNotices(news, Date.now()), formatDistance), news.length, (ms) => clock(localText(ms, localOffset)), Date.now());
      const missing = [notices.state === 'error' && 'traffic notices', asked && roadcond.state === 'error' && 'road conditions'].filter(Boolean).join(' and ');
      if (!said && !missing) return null;
      const row = whole(line('Roads', [said?.text, missing && `${missing.replace(/^./, (c) => c.toUpperCase())} did not load`].filter(Boolean).join('. '), 'roads'));
      const late = age(notices, ...(asked ? [roadcond] : []));
      if (late) row.append(old(late));
      if (said?.level > 0) row.classList.add('brief-good', `is-${said.level}`);
      return row;
    };
    /** The one story that matters most for the country, and where it is from. */
    const newsLine = () => {
      const row = whole(from(app.sources.finland, 'News', (stories) => topStory(stories)?.title, 'news'));
      const top = app.sources.finland.state === 'ready' && topStory(app.sources.finland.data);
      if (row && top) row.firstChild.textContent = `News, ${top.site}, ${formatAgo(top.time)}`;
      return row;
    };
    /** The nearest cameras open at once: their pictures say more than any line. */
    const cameraLinks = () => {
      const all = near(roads.data || []);
      // The ones that somebody has chosen to keep come first, also from a little outside the area.
      const kept = keptFirst(near(roads.data || [], KEPT_REACH)).slice(0, 4);
      const cams = [...kept, ...all.filter(({ id }) => !kept.some((one) => one.id === id))];
      return cams.length > 0 && swipe('Cameras', [...cams.slice(0, Math.max(4, kept.length + 2)).map((camera) => chip(`${kept.includes(camera) ? '★ ' : ''}${camera.name} ${formatDistance(camera.distance)}`, () => app.openCamera(camera))),
        all.length > 4 && chip(`All ${all.length}`, () => app.jump('roads', 'cameras'), { 'aria-label': `All ${all.length} cameras` })]);
    };
    /** The nearest place of each chosen kind, as buttons of their own. */
    const nearest = () => {
      if (found.state === 'error') return line('Nearest places', 'did not load', 'places');
      const { services } = app.sources;
      if (steady.waits('nearest', app.center, found.state === 'loading' || found.data?.waiting || services.state === 'loading', app.isTab('area')) || found.state !== 'ready') return swipe('Nearest', [el('span', { class: 'dim' }, 'loading…')]);
      const chosen = near(app.allPlaces()).filter(app.isChosen);
      if (!chosen.length) return app.filters.size ? line('Nearest places', 'None passes the filters', 'places') : null;
      const first = nearestOfKinds(chosen, Date.now() + app.localOffset()).map(({ place }) => place);
      const shown = steady.order('nearest', first.slice(0, NEAREST_KINDS), ({ category }) => category, app.isTab('area'), first);
      return swipe('Nearest', [...shown.map((p) => chip(`${placeKind(p)} ${formatDistance(p.distance)}`, () => app.showPlace(p), { title: p.name || null })),
        chip(`All ${chosen.length}${app.filters.size ? ' that pass the filters' : ''}`, () => app.openTab('places'))]);
    };
    const airfieldText = ({ airfields, waiting: loading }) => (airfields ? `${plural(near(airfields, airfieldRadius()).length, 'airfield')} within ${airfieldRadius() / 1000} km` : loading ? 'loading…' : 'did not load');

    const { points } = app.route;
    const { team } = app.teamwork;
    const localOffset = app.localOffset();
    const leaving = tripPlan.card();
    const notesHere = app.allNotes().length;
    const link = (text, tab, section) => chip(text, go(tab, section));
    // This is drawn anew with every source that answers. The finger and the swiped rows stay where they are.
    const { body } = bodies.glance;
    const rows = () => [...body.querySelectorAll('[data-swipe]')];
    const swiped = new Map(rows().map((row) => [row.dataset.swipe, row.scrollLeft]));
    const held = body.contains(document.activeElement) && document.activeElement.dataset.pick;
    bodies.glance('',
      el('div', { class: 'brief' },
        leaving && line('Trip plan', leaving.join(', '), 'plan', 'tripplan'),
        ...[weatherNews()].flat(),
        app.isNew && swipe('What for?', Object.entries(ACTIVITIES).filter(([key]) => key !== app.activity).map(([key, { label: other }]) => chip(other, () => app.chooseActivity(key)))),
        app.activity === 'cycling' && hasOulu(app.center) && whole(from(app.sources.paths, 'Paths', pathText, 'roads', 'maintenance')),
        ['skiing', 'swimming'].includes(app.activity) && hasSection('sports', app.center, app.radius) && whole(from(app.sources.sports, app.activity === 'skiing' ? 'Tracks' : app.sources.sports.data?.listed ? 'Swim at' : 'Water', trackText, 'places', 'sports')),
        inFinland(app.center) && roadLine(),
        // The sun needs no server, only the local time: this device's (or Finland's) when the forecast has not told it.
        line('Light', lightText(Date.now(), app.center, localOffset, (ms) => clock(localText(ms, localOffset)), formatHours), 'weather', 'sun'),
        // Asked for in the months when there usually is some.
        (observations.state === 'ready' || (observations.state === 'loading' && snowMonth)) && from(observations, 'Snow', snowText, 'weather', 'measured'),
        (isFlying || app.activity === 'aurora') && from(kp, 'Kp index', kpText, 'drone', 'space'),
        isFlying && from(found, 'Airfields', airfieldText, 'drone', 'drone'),
        inFinland(app.center) && newsLine(),
        inFinland(app.center) && whole(from(app.sources.happenings, 'What’s on', () => app.nextHappening(), 'news', 'events')),
        nearest(),
        roads.state === 'error' ? line('Cameras', 'did not load', 'roads', 'cameras') : roads.state === 'loading' && inFinland(app.center) ? swipe('Cameras', [el('span', { class: 'dim' }, 'loading…')]) : cameraLinks()),
      el('div', { class: 'chips' },
        // What is somebody's own. Everything else has its tab.
        points.length > 1 && link(`Route, ${formatDistance(routeLength(points))}`, 'plan', 'route'),
        notesHere > 0 && link(plural(notesHere, 'note'), 'plan', 'notes'),
        team && link(`Team, ${1 + [...team.people.values()].filter((p) => p.online).length} here`, 'team'),
        link('Help nearby', 'safety', 'rescue')));
    for (const row of rows()) row.scrollLeft = swiped.get(row.dataset.swipe) || 0;
    if (held) [...body.querySelectorAll('[data-pick]')].find((one) => one.dataset.pick === held)?.focus({ preventScroll: true });
  }

  function notes() {
    const all = app.allNotes().map((note) => ({ ...note, away: distance(app.center, note) }));
    const [near, far] = [all.filter(({ away }) => away <= app.radius), all.filter(({ away }) => away > app.radius)];
    const list = [...near.sort((a, b) => b.at - a.at), ...far.sort((a, b) => a.away - b.away)];
    const facts = (note) => [note.text && NOTE_KINDS[note.kind].label, `${formatDistance(note.away)} ${direction(app.center, note)}`, (note.shared || note.fromLink || app.teamwork.team) && noteOwner(note), !note.fromLink && formatTime(note.at)].filter(Boolean).join(', ');
    bodies.notes(list.length ? String(list.length) : app.linkNotes.length ? '' : none('none yet', 'yet'),
      list.length > 0 && shortList('notes', list, (note) => el('li', { class: 'pinned' },
        el('span', { class: `pin pin-note${note.kind === 'hazard' ? ' pin-hazard' : ''}`, 'aria-hidden': 'true' }, NOTE_KINDS[note.kind].badge),
        linkButton(noteName(note), () => app.showNote(note)), el('span', { class: 'dim' }, facts(note)))),
      !list.length && hint('Hold the map, or right-click it, and choose “Save”.'),
      finePrint('Notes stay in this browser unless you share them with a team.'),
      el('div', { class: 'actions' }, button('Add a note at the centre', () => app.editNote(app.center)), app.linkNotes.length > 0 && button(`Keep the ${plural(app.linkNotes.length, 'note')} from the link`, () => app.keepLinkNotes()), list.length > 0 && button('Export notes (GPX)', () => app.exportNotes())));
  }

  /** A name and what it is for, in the place of what it names. finish(name), or finish() when it is left. */
  function askForName({ id, label, value, verb }, finish) {
    const name = el('input', { id, 'data-keep': '', type: 'text', maxlength: '60', value, placeholder: label, 'aria-label': label });
    return el('form', { class: 'inline', onsubmit: (event) => { event.preventDefault(); finish(name.value.trim()); } }, name, el('button', { type: 'submit', class: 'btn' }, verb), button('Cancel', () => finish()));
  }
  const focusIn = (key, find) => [...bodies[key].body.querySelectorAll('button, input')].find(find)?.focus({ preventScroll: true });

  let trackWork = null; // what is being done with the open track: {track, kind: 'name' or 'cut', node}
  function renameTrack(track) {
    const node = askForName({ id: 'track-name', label: 'Name for this track', value: track.name, verb: 'Rename' }, (name) => {
      trackWork = null;
      app.renameTrack(track, name);
      tracks();
      focusIn('tracks', (one) => one.textContent === 'Rename');
    });
    trackWork = { track, kind: 'name', node };
    tracks();
    const field = bodies.tracks.body.querySelector('#track-name');
    field.focus();
    field.select();
  }
  /** Two sliders that take away the beginning and the end, for when somebody forgot to stop. */
  function cutEnds(track) {
    const points = track.parts.flat();
    const last = points.length - 1;
    let left = track;
    const said = el('p', { 'aria-live': 'polite' });
    const save = button('Cut', () => { trackWork = null; app.cutTrack(track, left); });
    const slider = (label, value) => el('input', { type: 'range', min: '0', max: String(last), step: '1', value: String(value), 'aria-label': label, oninput: (event) => draw(event.target) });
    const [from, to] = [slider('New start', 0), slider('New end', last)];
    const texts = [el('span', { class: 'dim' }), el('span', { class: 'dim' })];
    function draw(moved) {
      if (moved === from && +from.value >= +to.value) from.value = to.value - 1;
      if (moved === to && +to.value <= +from.value) to.value = +from.value + 1;
      left = cutTrack(track, +from.value, +to.value);
      [from, to].forEach((one, i) => {
        const clock = formatClock(points[one.value].time);
        texts[i].textContent = clock;
        one.setAttribute('aria-valuetext', clock);
      });
      const same = left?.metres === track.metres;
      save.disabled = !left || same;
      said.textContent = !left ? 'Nothing is left.' : same ? 'Move the ends to what you want to keep.' : `Leaves ${trackFacts(left)}.`;
      if (moved) app.previewCut(track, left);
    }
    draw();
    const node = el('div', { class: 'cut-ends' }, el('label', {}, 'Start', from, texts[0]), el('label', {}, 'End', to, texts[1]), said,
      el('div', { class: 'actions' }, save, button('Cancel', () => { trackWork = null; app.previewCut(track); tracks(); focusIn('tracks', (one) => one.textContent === 'Cut the ends'); })));
    trackWork = { track, kind: 'cut', node };
    tracks();
    from.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest' });
  }
  function tracks() {
    const { recorder, track: shown } = app;
    if (!recorder) return;
    const left = recorder.unfinished;
    if (trackWork?.track !== shown) trackWork = null;
    if (trackWork?.kind === 'cut' && trackWork.node.isConnected) return; // drawing now would take the slider out of the hand
    const work = trackWork;
    const details = (track) => {
      const { elevation } = track;
      return el('div', { class: 'track-details' },
        el('p', { class: 'dim' }, trackWhen(track)),
        work?.node,
        track.gaps > 0 && hint(`${plural(track.gaps, 'gap')} without a position, drawn dashed. The distance does not include them.`),
        elevation?.state === 'ready' && [renderProfile(elevation.samples, (sample) => app.showRoutePoint(sample)), hint(`Up ${elevation.up.toFixed(0)} m, down ${elevation.down.toFixed(0)} m, from the height model and not from your phone.`)],
        elevation?.state === 'loading' && hint('Loading elevation…'),
        elevation?.state === 'error' && el('p', { class: 'error' }, `Could not load the elevation: ${elevation.error}.`),
        !work && el('div', { class: 'actions' },
          button('Rename', () => renameTrack(track)),
          track.parts.flat().length > 3 && button('Cut the ends', () => cutEnds(track)),
          button('Export GPX', () => app.exportTrack(track)),
          button('Use as route', () => app.trackToRoute(track)),
          button('Delete', () => app.deleteTrack(track))));
    };
    bodies.tracks(recorder.list.length ? String(recorder.list.length) : left || recorder.active ? '' : none('none yet', 'yet'),
      left && el('p', {}, `A recording from ${trackWhen(left)}, was cut off after ${formatDistance(left.metres)}.`),
      el('div', { class: 'actions' },
        left && [button('Continue it', () => app.record('goOn')), button('Save it as it is', () => recorder.finish())],
        !left && (recorder.active ? button('Finish recording', () => recorder.finish()) : button('Record my track', () => app.record('start'), { class: 'btn main' })),
        recorder.list.length > 1 && allOnMap('mytracks')),
      recorder.list.length > 0 && [trackTotals(recorder.list) && el('p', { class: 'dim' }, trackTotals(recorder.list)),
        ...shortList('tracks', recorder.list, (track) => el('li', {}, el('div', { class: 'shaped' }, shape(track),
          el('button', { type: 'button', class: 'link', 'aria-expanded': String(track === shown), onclick: () => app.showTrack(track === shown ? null : track) }, track.name),
          el('span', { class: 'dim' }, `${trackDay(track)}: ${trackFacts(track)}`)),
        track === shown && details(track)), { must: shown })],
      hint('Records only while this page is on your screen.'),
      finePrint('A web page gets no position in the background. Tracks stay in this browser.'));
  }

  function data() {
    const file = el('input', { type: 'file', accept: '.json', hidden: true, onchange: () => file.files[0] && app.importData(file.files[0]) });
    bodies.data('', hint('Saved areas, notes, your route and tracks are only in this browser. Export them as a backup, or for another device.'),
      el('div', { class: 'actions' }, file, button('Export', () => app.exportData()), button('Import', () => file.click())));
  }

  async function offline() {
    if (!canWorkOffline()) return bodies.offline('', hint('This browser, or this address, does not allow offline use.'));
    const { tiles } = await storedMaps().catch(() => ({ tiles: 0 }));
    const list = packs();
    const covered = packAt(app.center);
    const reach = Math.min(app.radius, PACK_REACH) / 1000;
    return bodies.offline(list.length ? `${list.length} saved` : '',
      hint(`Saves the map, paths, places and heights within ${reach} km of the centre${app.radius > PACK_REACH ? ' (the most at once)' : ''}, for use without a connection.`),
      finePrint('Routes and place search work there too. To save only the surroundings of a route, see Route on the Plan tab. '),
      savingBox, list.length > 0 && el('ul', { class: 'rows' }, list.map((pack) => el('li', { class: 'split' },
        linkButton(pack.name, () => app.openPack(pack)),
        el('span', { class: 'dim' }, `${pack.reach / 1000} km${pack.line ? ' around the route' : ''}, ${(pack.bytes / 1048576).toFixed(0)} MB, saved ${formatDay(pack.time)}${pack.look === LOOK ? '' : '. Save it again to add forests and buildings to its map'}`),
        button('Delete', () => app.removePack(pack), { 'aria-label': `Delete the saved area ${pack.name}` })))),
      finePrint(`Maps you have looked at (${plural(tiles, 'picture')}) and the latest data also stay for a while. On your home screen, this page opens like an app and is less likely to lose what it saved.`),
      tiles > 0 && el('div', { class: 'actions' }, button('Delete what I have viewed', () => app.clearStored())),
      saving(covered));
  }
  const savingBox = el('div', { class: 'actions', 'aria-live': 'polite' });
  /** The button, or how far the saving is. */
  function saving(covered = packAt(app.center)) {
    const { error, done, total, stop } = app.saving || {};
    savingBox.replaceChildren(...(stop
      ? [el('progress', { max: String(total), value: String(done), 'aria-label': 'Saving the area' }), el('span', { class: 'dim' }, `${done} of ${total}`), button('Stop', stop)]
      : [button(covered ? 'Save this area again' : 'Save this area', () => app.saveOffline()), error && el('p', { class: 'error' }, `Could not save it: ${error}.`)].filter(Boolean)));
    return null;
  }

  function saved() {
    const here = app.savedHere();
    const name = el('input', { id: 'save-name', 'data-keep': '', type: 'text', maxlength: '60', value: here?.name || app.placeName || '', placeholder: 'Name this area', 'aria-label': 'Name for this area' });
    const worst = (area) => Math.max(0, ...app.watching.all.filter((a) => a.places?.includes(area.name)).map((a) => a.level));
    const form = el('form', { class: 'inline', onsubmit: (event) => { event.preventDefault(); app.saveArea(name.value.trim()); } }, name, el('button', { type: 'submit', class: 'btn' }, here ? 'Rename' : 'Save'));
    bodies.saved(app.saved.length ? String(app.saved.length) : '', form,
      app.saved.length > 0 && el('ul', { class: 'rows' }, app.saved.map((area, i) => el('li', { class: 'split' },
        linkButton(area.name, () => app.openSaved(area)),
        worst(area) > 0 && badge(worst(area)),
        el('span', { class: 'dim' }, `${ACTIVITIES[area.activity]?.label || ''}, ${area.radius / 1000} km`),
        button('Delete', () => app.deleteSaved(i), { 'aria-label': `Delete ${area.name}` })))),
      app.saved.length > 1 && comparison(), sideBySide());
  }

  /** The areas next to each other: everyday places, people and accidents. */
  function sideBySide() {
    const { state, areas, tables, more, error } = app.sideBySide;
    if (app.areasToCompare().length < 2) return hint('Save an area and then move to another one to compare them: everyday places, people and roads.');
    if (state === 'loading') return hint('Comparing the areas…');
    if (state === 'error') return el('p', { class: 'error' }, `The comparison did not load: ${error}. `, button('Try again', () => app.compareLife()));
    if (state === 'idle') return el('p', {}, button('Compare places, people and roads', () => app.compareLife()));
    return [
      ...tables.flatMap(({ title, note, rows }) => [
        el('h3', {}, title),
        el('div', { class: 'hours', tabindex: '0', role: 'region', 'aria-label': `${title}, compared` }, el('table', { class: 'side-by-side' },
          el('thead', {}, el('tr', {}, el('td', {}), areas.map(({ name }) => el('th', { scope: 'col' }, name)))),
          el('tbody', {}, rows.map(({ label, cells, best }) => el('tr', {}, el('th', { scope: 'row' }, label), cells.map((cell, i) => el('td', { class: best.includes(i) && areas.length > 1 ? 'fit-0 top' : null }, cell))))))),
        hint(note)]),
      more && hint(`Only the first ${areas.length} areas are compared.`),
      el('div', { class: 'actions' }, button('Print or save as PDF', () => app.openReport('compare')), button('Compare again', () => app.compareLife())),
    ];
  }

  /** Good hours per day in every saved area, for the chosen activity. */
  function comparison() {
    const { state, forecasts } = app.comparison;
    if (state === 'idle') return button('Compare their weather', () => app.compareSaved());
    if (state === 'loading') return hint('Loading the forecasts…');
    const rows = forecasts.map(({ area, forecast }) => ({ area, days: forecast && summarizeDays(allHours(forecast, area), limits()) }));
    const dates = [...new Set(rows.flatMap((r) => (r.days || []).map((day) => day.date)))].sort().slice(0, 7);
    const most = (date) => Math.max(...rows.map((r) => r.days?.find((day) => day.date === date)?.good ?? 0));
    return [
      el('h3', {}, `Good hours for ${ACTIVITIES[app.activity].label.toLowerCase()}`),
      dates.length > 0 && el('div', { class: 'hours' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Area'), dates.map((date) => el('th', { scope: 'col' }, new Date(`${date}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }))))),
        el('tbody', {}, rows.map(({ area, days }) => el('tr', {}, el('th', { scope: 'row' }, area.name),
          days ? dates.map((date) => {
            const good = days.find((day) => day.date === date)?.good;
            return el('td', { class: good > 0 && good === most(date) ? 'fit-0 top' : null }, good == null ? '–' : String(good));
          }) : el('td', { colspan: String(dates.length) }, 'did not load')))))),
      hint('The best area of each day is highlighted. Today counts only the hours that are left.'),
      button('Update', () => app.compareSaved()),
    ];
  }

  /** For a first visit: one question, where. It can be passed by. What for is asked among the answers (`glance()`), so that nothing hides them. */
  function welcome() {
    const box = document.getElementById('welcome');
    box.hidden = app.welcomeStep !== 'open';
    document.body.classList.toggle('is-asking', !box.hidden);
    if (box.hidden) return box.replaceChildren();
    const held = box.contains(document.activeElement);
    const chips = (list) => el('div', { class: 'chips' }, list.map(([text, run]) => el('button', { type: 'button', class: 'chip', onclick: run }, text)));
    const head = (title, away) => el('div', { class: 'heading-row' }, el('h2', { tabindex: '-1' }, title), el('button', { type: 'button', class: 'link', onclick: () => app.welcome('done') }, away));
    const said = el('p', { role: 'status' }, 'Weather, warnings, roads, places and news of one area, on one map.');
    const mine = button('Use my location', async () => {
      mine.disabled = true;
      said.textContent = 'Finding where you are…';
      await app.locate((why) => { said.textContent = why; mine.disabled = false; });
    }, { class: 'btn main' });
    box.replaceChildren(head('Where do you want to look?', 'Not now'), said,
      el('div', { class: 'actions' }, mine, button('Search a place', () => document.getElementById('query').focus())),
      chips(START_CITIES.map((city) => [city.name, () => app.startAt(city)])));
    if (held) box.querySelector('h2').focus({ preventScroll: true });
  }
  /** Only what does something on this screen. */
  function settings() {
    const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    const shown = Object.entries(SETTINGS).filter(([, one]) => phone || !one.phone);
    const changed = Object.keys(app.settings.own).length;
    bodies.settings(changed ? `${changed} changed` : calm('the usual ones'),
      ...['Reading', 'Panel', 'Map'].map((group) => el('div', { class: 'settings' }, el('h3', {}, group), shown.filter(([, one]) => one.group === group).map(([key, { label, options }]) => el('label', {}, el('span', {}, label),
        el('select', { 'data-setting': key, onchange: (e) => { app.settings.set(key, e.target.value); bodies.settings.body.querySelector(`[data-setting="${key}"]`)?.focus({ preventScroll: true }); } },
          Object.entries(options).map(([value, words]) => el('option', { value, selected: app.settings.get(key) === value }, words))))))),
      changed > 0 && el('div', { class: 'actions' }, button('Back to the usual settings', () => app.settings.reset())));
  }
  function about() {
    bodies.about('', el('p', {}, 'A free hobby project with open source code (MIT licence). Data comes from many open services, so check anything important at its source.'),
      el('p', { class: 'links' }, outside('https://github.com/yxxxyyy889-art/yxxxyyy889-art.github.io/issues', 'Contact, questions and problems'), outside('https://github.com/yxxxyyy889-art/yxxxyyy889-art.github.io', 'Source code')));
  }
  /** What only few places have, so that a visitor learns of it. */
  function extras() {
    const here = extrasHere(app.center, app.radius);
    bodies.extras(here.length ? plural(here.length, 'local extra') : calm(hasSection('traffic', app.center, app.radius) ? 'the usual for Finland' : 'less than in Finland'),
      here.length > 0 && el('ul', { class: 'rows' }, here.map(([tab, key, title, about]) => row(linkButton(title, () => app.jump(tab, key)), about))),
      el(here.length ? 'details' : 'div', { class: here.length ? 'fold-out' : '' }, here.length > 0 && el('summary', {}, 'What is known where'),
        el('ul', { class: 'rows' }, EVERYWHERE.map(([place, what]) => row(el('b', {}, place), what)))));
  }
  function elsewhere() {
    const point = { lat: app.center.lat.toFixed(4), lon: app.center.lon.toFixed(4) };
    bodies.elsewhere('', el('p', { class: 'links' }, OTHER_TOOLS.map(([name, url]) => outside(url(point), name))));
  }

  // --- Weather ---

  const WORTH_DRAWING = 0.5; // mm an hour; below that the words say it all
  const hoursLeft = (hours) => hours.filter((hour) => hour.t > Date.now() - 3600000);
  /** The latest there is: what the radars and stations say where they reach, otherwise the forecast. */
  function weatherNow() {
    const { data } = app.sources.nowcast;
    const steps = stepsAhead(data, Date.now());
    const { now: first, hours } = app.sources.forecast.data;
    // A forecast that was read hours ago is about now further down its list.
    const [hour] = hoursLeft(hours);
    return { ...(hour === hours[0] ? first : { temp: hour?.temp, feels: null, wind: hour?.wind, gust: hour?.gust, from: hour?.from }), ...(isFresh(data, Date.now()) && { temp: data.temp, feels: data.feels, wind: data.wind, gust: data.gust, from: data.from }), steps };
  }
  function now() {
    const wait = pending('forecast');
    if (wait) return bodies.now('', wait);
    const { offset } = app.sources.forecast.data;
    const hours = hoursLeft(app.sources.forecast.data.hours);
    const { nowcast } = app.sources;
    const at = (ms) => clock(localText(ms, offset));
    const { temp, feels, wind, gust, from, steps } = weatherNow();
    const soon = soonText(steps, temp, at);
    const [rain, then] = rainAhead(steps, hours, temp, Date.now(), offset);
    const good = goodText();
    const radar = app.layers.has('radar');
    // Drawn again every few minutes, so whoever swiped or tabbed there stays where they were.
    const rows = ['#sections-weather .strip', '.next-days'];
    const swiped = rows.map((one) => document.querySelector(one)?.scrollLeft || 0);
    const focused = ['[data-kind="now-radar"]', '[data-kind="now-good"]', '#sections-weather .strip', ...(document.activeElement?.dataset.next ? [`[data-next="${document.activeElement.dataset.next}"]`] : [])].find((one) => document.activeElement?.matches(one));
    const coming = withRadar(hours.slice(0, STRIP_HOURS), steps);
    if (coming[0].t <= Date.now()) coming[0] = { ...coming[0], temp };
    const sky = skyNow(hours, steps, Date.now());
    const judged = new Map(allHours().map((hour) => [hour.t, hour]));
    const fits = ({ t }) => { const hour = judged.get(t); return !hour ? null : assessHour(hour, limits()).level === 0 ? good.level === 0 && 'good' : good.level === 1 && needsLamp(hour, limits()) && 'lamp'; };
    const temps = hours.slice(0, 24).map((hour) => hour.temp).filter(Number.isFinite);
    const span = temps.length > 0 && [...new Set([Math.min(...temps), Math.max(...temps)].map(wholeDegrees))].join(' to ');
    const next = summarizeDays(allHours(), limits()).filter((day) => day.date > today() && day.hours.at(-1).t - day.hours[0].t >= 12 * 3600000); // the last day can be a scrap
    bodies.now([formatTemp(temp), rain].filter(Boolean).join(', '),
      el('p', { class: 'now' }, sky && skyIcon(sky, 34), el('b', {}, formatTemp(temp)), el('span', {}, [Number.isFinite(feels) && `Feels like ${wholeDegrees(feels)}°`, span && `${span}° in 24 h`].filter(Boolean).join(', '),
        el('br'), `Wind ${wholeDegrees(wind)} m/s${Number.isFinite(from) ? ` from the ${compassPoint(from)}` : ''}${Number.isFinite(gust) ? `, gusts ${wholeDegrees(gust)}` : ''}`)),
      rain && el('p', { class: 'verdict' }, rain.replace(/^./, (c) => c.toUpperCase()), then && el('span', { class: 'then' }, `, then ${then}`)),
      el('button', { type: 'button', class: `good-line is-${good.level}`, 'data-kind': 'now-good', onclick: () => { pickDay(null); app.jump('weather', 'conditions'); } }, el('span', { class: 'dim' }, ACTIVITIES[app.activity].label), ` ${good.text}`),
      soon && steps.some((step) => step.rate >= WORTH_DRAWING) && renderSoon(steps, at),
      renderStrip(coming, Date.now(), (hour) => clock(hour.time), (hour) => dayName(hour.time.slice(0, 10)), fits, { chosen: readHour, choose: (t) => { readHour = t === readHour ? null : t; now(); document.querySelector('.strip-hour:not(:empty)')?.scrollIntoView({ block: 'nearest' }); } }),
      el('p', { class: 'strip-hour', 'aria-live': 'polite' }, readOut(coming.find((hour) => hour.t === readHour), judged)),
      next.length > 0 && el('div', { class: 'days next-days', role: 'group', 'aria-label': 'Coming days' }, next.map((day) => el('button', { type: 'button', 'data-next': day.date, onclick: () => { pickDay(day.date); app.jump('weather', 'conditions'); } },
        el('b', {}, dayName(day.date)), el('span', {}, skyOfDay(day.hours) && skyIcon(skyOfDay(day.hours), 20), ` ${[...new Set([day.min, day.max].map(wholeDegrees))].join('…')}°`), el('span', { class: 'wet' }, day.rain >= 0.1 ? `${day.rain.toFixed(1)} mm` : 'dry')))),
      el('div', { class: 'actions' }, button(radar ? 'Hide the rain radar' : 'Rain radar on the map', () => app.toggleLayer('radar'), { 'aria-pressed': String(radar), 'data-kind': 'now-radar' })),
      soon ? finePrint('The next hour and a half from weather radars by ', outside('https://www.met.no/en', 'MET Norway'), ' (CC BY 4.0). A small shower can still surprise.')
        : hint(nowcast.state === 'error' ? 'The rain of the next hour could not be read from the radars, so this is from the forecast.' : nowcast.data?.steps.length ? 'What the radars told has run out, so this is from the forecast.' : nowcast.state === 'ready' ? 'No radar reaches here for the next hour, so this is from the forecast.' : ''));
    rows.forEach((one, i) => { const node = swiped[i] && document.querySelector(one); if (node) node.scrollLeft = swiped[i]; });
    if (focused) document.querySelector(focused)?.focus({ preventScroll: true });
  }

  /** All about one hour of the strip, and how it suits the activity. */
  function readOut(hour, judged) {
    if (!hour) return null;
    const whole = { ...judged.get(hour.t), ...hour };
    return [el('b', {}, clock(hour.time)), ` ${describeHour(whole)}. `, el('span', { class: `fit-${assessHour(whole, limits()).level}` }, `${ACTIVITIES[app.activity].label}: ${inSentence(hourText(whole, limits()))}`)];
  }

  /** The nearest station that measures snow, or null. */
  const snowStation = () => within((app.sources.observations.data || []).filter((s) => Number.isFinite(s.snow)), app.center, SNOW_REACH)[0] || null;
  const noteOnGround = (hours) => groundNote(ACTIVITIES[app.activity].ground, hours, snowStation());

  function pickDay(date) {
    selectedDay = date;
    conditions();
    sun();
    summary();
  }
  /** The days to choose from, and the best of them in a few words. */
  function chooseDay(hours) {
    const days = summarizeDays(hours, limits());
    if (selectedDay && !days.some((day) => day.date === selectedDay)) selectedDay = null;
    const skyOf24 = (list) => { const sky = skyOfDay(list); return sky && skyIcon(sky, 22); };
    const facts = (day) => [
      el('span', {}, `${[...new Set([day.min, day.max].map(wholeDegrees))].join('…')} °C`), el('span', {}, `${day.rain?.toFixed(1) ?? '–'} mm`),
      el('span', {}, `${day.wind?.toFixed(0) ?? '–'} m/s`), el('span', { class: day.good ? 'fit-0' : day.lamp ? 'fit-1' : 'fit-2' }, day.good || !day.lamp ? `${day.good} good h` : 'none in light'), day.lamp > 0 && el('span', {}, `${day.good ? '+' : ''}${day.lamp} h with a lamp`)];
    // The day with the most good hours, or simply how warm it gets.
    const top = days.reduce((a, b) => ((b.good || 0) > (a.good || 0) ? b : a), days[0]);
    const say = top?.good ? `best ${inSentence(dayName(top.date))}, ${top.good} good h` : `no good day for ${ACTIVITIES[app.activity].label.toLowerCase()}`;
    return [say, el('div', { class: 'days', role: 'group', 'aria-label': 'Day' },
      el('button', { type: 'button', 'aria-pressed': String(!selectedDay), onclick: () => pickDay(null) }, el('b', {}, 'Next 24 hours', skyOf24(hours.slice(0, 24))), facts(summarizeHours(hours.slice(0, 24), limits()))),
      days.map((day) => el('button', { type: 'button', 'aria-pressed': String(selectedDay === day.date), onclick: () => pickDay(day.date) },
        el('b', {}, dayName(day.date), skyOf24(day.hours)), facts(day))))];
  }

  let tableOpen = false;
  function conditions() {
    const wait = pending('forecast');
    if (wait) return bodies.conditions(app.sources.forecast.state === 'ready' ? 'old' : '', wait);
    const { source, timezone } = app.sources.forecast.data;
    const all = allHours();
    const { label } = ACTIVITIES[app.activity];
    const [say, days] = chooseDay(all);
    const hours = selectedDay ? all.filter((hour) => hour.time.startsWith(selectedDay)) : all.slice(0, 24);
    const best = bestText(hours);
    const lamp = !best && bestText(hours, true);
    const swiped = bodies.conditions.body.querySelector('.days')?.scrollLeft || 0;
    bodies.conditions(say, days,
      el('p', { class: 'verdict' }, best ? `Best time for ${label.toLowerCase()}: ${best}` : lamp ? `No good hours for ${label.toLowerCase()} in daylight, but good with a lamp: ${lamp}` : `No good hours for ${label.toLowerCase()} in this period`),
      noteOnGround(hours) && el('p', { class: 'warn' }, noteOnGround(hours)),
      // Late in the evening today has too few hours left for lines.
      hours.length > 2 && renderHours(hours, limits(), label),
      el('details', { class: 'fold-out', open: tableOpen || hours.length < 3, ontoggle: (event) => { if (hours.length > 2) tableOpen = event.target.open; } }, el('summary', {}, 'All hours as a table'), el('div', { class: 'hours', tabindex: '0', role: 'region', 'aria-label': 'Hourly forecast' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Time', 'Temp', 'Wind (gusts)', 'Rain', label].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, hours.map((hour) => {
          const { level } = assessHour(hour, limits());
          return el('tr', {},
            el('th', { scope: 'row' }, clock(hour.time)),
            el('td', {}, formatTemp(hour.temp)),
            el('td', {}, Number.isFinite(hour.wind) ? `${hour.wind.toFixed(0)} (${hour.gust?.toFixed(0) ?? '–'}) m/s` : '–'),
            el('td', {}, Number.isFinite(hour.rain) ? `${hour.rain.toFixed(1)} mm` : '–'),
            el('td', { class: `fit-${level}` }, hourText(hour, limits())));
        }))))),
      finePrint(`Rule of thumb for ${label.toLowerCase()}: ${describeLimits(limits())}. Times: ${timezone}. Forecast: `, outside(source.url, source.name), ' (CC BY 4.0).'));
    days.scrollLeft = swiped;
    showDay();
  }
  /** Drawn again or opened, the row of days stays where it was, unless the chosen one would be out of sight. */
  function showDay() {
    const days = bodies.conditions.body.querySelector('.days');
    const chosen = days?.clientWidth && days.querySelector('[aria-pressed="true"]');
    if (!chosen) return;
    const { offsetLeft, offsetWidth } = chosen;
    if (offsetLeft < days.scrollLeft || offsetLeft + offsetWidth > days.scrollLeft + days.clientWidth) days.scrollLeft = offsetLeft - 8;
  }

  function sun() {
    const wait = pending('forecast', true);
    if (wait) return bodies.sun('', wait);
    const { offset } = app.sources.forecast.data;
    const day = selectedDay ? Date.parse(`${selectedDay}T12:00Z`) - offset : Date.now();
    const span = (altitude, up, down) => {
      const times = sunTimes(day, app.center, altitude);
      return times.always ? { text: times.always === 'up' ? up : down } : { rise: clock(localText(times.rise, offset)), set: clock(localText(times.set, offset)), hours: (times.set - times.rise) / 3600000 };
    };
    const sunUp = span(-0.833, 'The sun does not set.', 'The sun does not rise.');
    const light = span(-6, 'It does not get dark.', 'It stays dark all day.');
    const high = span(6, '', 'The sun stays low all day, so the light is soft whenever it is up.');
    return bodies.sun(calm(sunUp.text ? sunUp.text.toLowerCase().replace(/\.$/, '') : `${sunUp.rise}–${sunUp.set}`),
      el('p', {}, sunUp.text || `Sun up ${sunUp.rise}–${sunUp.set}, ${formatHours(sunUp.hours)}`),
      hint(light.text || `Light enough to see ${light.rise}–${light.set}.`, ' ', sunUp.rise ? high.text ?? `Golden light until ${high.rise} and from ${high.set}.` : ''));
  }

  function measured() {
    const list = stations();
    const known = { stations: 'The roadside stations', observations: 'The weather stations of the Finnish Meteorological Institute' };
    // One of the two is enough to tell something. What is missing is said below it.
    const waiting = Object.keys(known).map((key) => (list.length && app.sources[key].state === 'error' ? el('p', { class: 'dim' }, `${known[key]} did not load. `, linkButton('Try again', () => app.load(key))) : pending(key)));
    if (!list.length) return bodies.measured(waiting.some(Boolean) ? '' : none('none'), waiting.find(Boolean) || hint('No measurements available.'));
    const inside = near(list);
    const shown = inside.length ? inside : near(list, 100000).slice(0, 1);
    const [first] = shown;
    return bodies.measured(calm(first ? `${formatTemp(first.air)}, ${formatDistance(first.distance)} away${Date.now() - new Date(first.time) > 2 * 3600000 ? `, ${formatTime(first.time)}` : ''}` : 'none near'),
      !shown.length && hint('No weather station within 100 km. These cover Finland only.'),
      shown.length > 0 && !inside.length && hint('None inside the area. The nearest one is:'),
      shortList('measured', shown, (s) => row(linkButton(s.name, () => app.showHere('station', s)),
        el('span', {}, [`air ${formatTemp(s.air)}`, Number.isFinite(s.road) && `road ${formatTemp(s.road)}`, Number.isFinite(s.wind) && `wind ${formatWind(s.wind)}`, Number.isFinite(s.snow) && `snow ${s.snow.toFixed(0)} cm`, s.onPath > 0 && `${Math.round(s.onPath)} mm of snow on the cycleway`].filter(Boolean).join(', ')),
        `${s.fmi ? 'Weather station' : s.city ? 'Cycleway station' : 'Road station'}, ${formatDistance(s.distance)}, ${formatTime(s.time)}`)),
      waiting);
  }

  // --- Roads ---

  function cameras() {
    const wait = pending('cameras');
    if (wait) return bodies.cameras('', wait);
    const all = near(app.sources.cameras.data);
    const kept = keptFirst(all);
    const inside = [...kept, ...all.filter((camera) => !kept.includes(camera))];
    if (!inside.length) return bodies.cameras(none('none here'), hint('No road cameras in this area. These cover Finland only.'));
    return bodies.cameras(String(inside.length),
      shortList('cameras', inside, (camera) => el('button', { type: 'button', class: 'thumb', onclick: () => app.openCamera(camera) },
        el('img', { src: cameraImage(camera.presets[0], true), alt: '', loading: 'lazy' }),
        el('span', {}, `${kept.includes(camera) ? '★ ' : ''}${camera.name}`), el('span', { class: 'dim' }, formatDistance(camera.distance))), { kind: 'thumbs' }));
  }

  /** With the year when it is another one, as long roadworks last for years. */
  const dayOf = (time) => `${formatDay(time)}${new Date(time).getFullYear() === new Date().getFullYear() ? '' : ` ${new Date(time).getFullYear()}`}`;

  function traffic() {
    const wait = pending('traffic');
    if (wait) return bodies.traffic('', wait);
    const inside = sortNotices(near(app.sources.traffic.data), Date.now());
    const failed = app.sources.traffic.data.cityFailed && el('p', { class: 'warn' }, 'The city of Oulu’s own notices did not load. ', el('button', { type: 'button', class: 'link', onclick: () => app.load('traffic') }, 'Try again'));
    if (!inside.length) return bodies.traffic(failed ? 'city not read' : none(inFinland(app.center) ? 'none here' : 'not shown here'), failed, hint('No notices in this area. These cover Finland only.'));
    return bodies.traffic(String(inside.length), failed,
      hasOulu(app.center) && !failed && finePrint('Main roads from Fintraffic, streets and paths from the City of Oulu, in Finnish.'),
      shortList('traffic', inside, (n) => row(linkButton(n.notice?.name || n.title || n.type, () => app.showHere('traffic', n)),
        n.now?.words && el('span', n.now.finnish ? { lang: 'fi' } : {}, n.now.words.replace(/^./, (c) => c.toUpperCase())),
        [n.notice?.type || n.type, n.foot && 'walking and cycling', formatDistance(n.distance), !n.now && 'not now', new Date(n.start) > new Date() && `from ${dayOf(n.start)}`, n.end && `until ${dayOf(n.end)}`].filter(Boolean).join(', '))));
  }

  // --- Places ---

  /** A place in a list: what it is and whether it is open, and at the end how far away it is. */
  function placeRow(p, show, local, more) {
    const kind = p.offer || kindOf(p);
    return el('button', { type: 'button', class: 'near-place', onclick: () => show(p) },
      el('span', { class: 'place-is' }, el('b', {}, placeName(p)), el('span', { class: 'dim' }, [p.name && kind, `to the ${direction(app.center, p)}`, p.category === 'recycling' && p.facts?.find((fact) => fact.startsWith('Takes '))?.replace('Takes', 'takes'), more].filter(Boolean).join(', ').replace(/^t/, 'T')), placeState(p, local)),
      el('span', { class: 'ride-in' }, el('b', {}, formatDistance(p.distance))));
  }

  /** The kinds that suit the activity, the everyday ones and the chosen ones, to swipe through. A press shows only that kind. The rest is one press away. */
  function kindChips() {
    const { waiting, osmError } = app.sources.places.data;
    const { services } = app.sources;
    const totals = Object.groupBy(near(app.allPlaces()), (p) => p.category);
    const allKinds = Object.keys(PLACE_CATEGORIES);
    const more = opened.has('kinds');
    const suits = ACTIVITIES[app.activity].places;
    const offered = more ? allKinds : [...new Set([...EVERYDAY, ...suits, ...app.categories, app.kind])].filter((key) => allKinds.includes(key));
    // Services are only counted once they have been asked for.
    const isCounted = (key) => !isService(key) || (key === 'charging' && app.officialCharging() ? app.sources.charging : services).state === 'ready';
    const none = waiting || osmError || app.kind ? [] : offered.filter((key) => isCounted(key) && !totals[key]?.length).map((key) => PLACE_CATEGORIES[key].label.toLowerCase());
    // Everything here is drawn anew after a press, so the focus goes back to what was pressed.
    const chip = (id, label, change, props) => el('button', { type: 'button', class: 'chip', 'data-chip': id, ...props, onclick: () => {
      change();
      (bodies.nearby.body.querySelector(`[data-chip="${id}"]`) || bodies.nearby.body.querySelector('[data-chip]'))?.focus({ preventScroll: true });
    } }, label);
    // For all kinds a filter is chosen further down, but holds here too: so it is seen here and can be taken off.
    const filters = app.kind ? [] : [...app.filters].map((key) => chip(`on-${key}`, `${FILTERS[key].label} ✕`, () => app.toggleFilter(key), { 'aria-pressed': 'true', title: 'Take this filter off' }));
    const group = (keys, label, ...rest) => el('div', { class: more ? 'chips' : 'chips kind-chips', role: 'group', 'aria-label': label || 'Kinds of places' }, label && el('h3', { class: 'chips-label' }, label), keys === offered || keys[0] === offered[0] ? filters : null,
      keys.filter((key) => !isCounted(key) || totals[key]?.length || key === app.kind).map((key) => chip(key,
        [(!more && SHORT_KINDS[key]) || PLACE_CATEGORIES[key].label, isCounted(key) && el('span', { class: 'dim' }, ` ${howMany(key, totals[key]?.length || 0)}`), key === app.kind && ' ✕'].filter(Boolean),
        () => { opened.delete('kinds'); app.lookFor(key); }, { 'aria-pressed': String(key === app.kind), title: key === app.kind ? 'Back to all kinds' : null })), ...rest);
    const turner = chip('kinds', more ? 'Fewer kinds' : 'More kinds', () => { opened[more ? 'delete' : 'add']('kinds'); nearby(); }, { 'aria-expanded': String(more) });
    return { none, chips: more ? [group(offered.filter((key) => !isService(key)), 'Outdoors'), group(offered.filter(isService), 'Everyday', turner)] : [group(offered, null, turner)] };
  }

  /** For one kind of places: the filters that make a difference, in a row above the list. */
  function filterChips(kind, local) {
    const all = near(app.allPlaces()).filter((place) => place.category === kind);
    const sorts = sortsOf(all, placeKind);
    const places = app.sort ? all.filter((place) => sortKey(placeKind(place)) === app.sort) : all;
    const again = (id) => bodies.nearby.body.querySelector(`[data-chip="${id}"]`)?.focus({ preventScroll: true });
    const chips = usefulFilters(places, kind, app.filters, local).map((key) => {
      const on = app.filters.has(key);
      return el('button', { type: 'button', class: 'chip', 'data-chip': `filter-${key}`, 'aria-pressed': String(on), onclick: () => { app.toggleFilter(key); again(`filter-${key}`); } }, FILTERS[key].label);
    });
    const days = (places.some((place) => place.hours) || chosenDay(app.filters) !== null) && dayPicker(local, () => again('day'));
    // One that was chosen elsewhere can be missing here, and can still be taken off.
    const gone = app.sort && !places.length && el('option', { value: app.sort, selected: true }, `${app.sort.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())} (0)`);
    const sorter = (sorts.length > 1 || app.sort) && el('select', { 'aria-label': 'Which sort', 'data-chip': 'sort', class: app.sort ? 'on' : '', onchange: (event) => { app.chooseSort(event.target.value); again('sort'); } },
      el('option', { value: '' }, `All sorts (${howMany(kind, all.length)})`), gone, sorts.map(({ key, name, count }) => el('option', { value: key, selected: key === app.sort }, `${name} (${count})`)));
    return (sorter || chips.length > 0 || days) && el('div', { class: 'chips kind-chips filter-chips', role: 'group', 'aria-label': 'Filters' }, sorter, chips, days);
  }
  /** What the filters took away besides what they are for. */
  function filterNote(places, local) {
    const day = chosenDay(app.filters);
    const name = day !== null && comingWeekday(day, local);
    // Prices and access are only known for some places. Say so, or "no toilets" could be read as a fact.
    const silent = [...app.filters].filter((key) => FILTERS[key].missing).map((key) => [FILTERS[key].missing, places.filter((p) => !isKnown(p, key)).length]).filter(([, n]) => n);
    const parts = [
      app.filters.has('usable') && 'Hidden: known to be closed now, out of season, broken or private. Most places do not tell their hours, and stay.',
      name && `Hidden: known to be closed ${name.ahead > 1 ? 'on ' : ''}${name.name}, or out of season. Those that do not tell their hours stay.`,
      [...app.filters].some((key) => FILTERS[key].offer) && 'Only those known to have it.'].filter(Boolean);
    if (silent.length) parts.push(`${parts.some((part) => part.startsWith('Hidden')) ? 'Also hidden' : 'Hidden'}: ${silent.map(([what, n]) => `${n} that say nothing about ${what}`).join(' and ')}.`);
    return parts.length > 0 && hint(parts.join(' '));
  }
  function dayPicker(local, done) {
    const day = chosenDay(app.filters);
    const picker = el('select', { 'aria-label': 'Open on a day', 'data-chip': 'day', class: day === null ? '' : 'on', onchange: () => {
      app.toggleFilter(picker.value || Object.keys(FILTERS).find((key) => FILTERS[key].weekday === day));
      done();
    } }, el('option', { value: '' }, 'Open on any day'),
    Object.entries(FILTERS).filter(([, { weekday }]) => weekday !== undefined).map(([key, { weekday }]) => ({ key, weekday, ...comingWeekday(weekday, local) })).sort((a, b) => a.ahead - b.ahead)
      .map(({ key, weekday, ahead, name }) => el('option', { value: key, selected: weekday === day }, `Open ${ahead > 1 ? 'on ' : ''}${name}`)));
    return picker;
  }

  const mapButton = (n) => button(app.layers.has('places') ? 'Hide from the map' : `Show ${n > 1 ? `all ${n}` : 'it'} on the map`, () => app.toggleLayer('places'), { 'aria-pressed': String(app.layers.has('places')) });
  /** Of shops and other services only the nearest are read. */
  const howMany = (key, n) => `${n}${isService(key) ? (n >= SERVICE_CAP ? '+' : '') : app.sources.places.data?.capped?.includes(key) ? '+' : ''}`;
  const readAgain = (what, error, source) => el('p', { class: 'error' }, `${what} did not load (${error}). `, button('Try again', () => app.load(source)));
  /** One line for each chosen kind: the nearest one, and the way to all of that kind. Or the places of the one kind somebody looks for. */
  function nearby() {
    const wait = pending('places');
    if (wait) return bodies.nearby('', wait);
    const { waiting, osmError } = app.sources.places.data;
    const { services } = app.sources;
    const { kind } = app;
    const local = Date.now() + app.localOffset();
    const wanted = near(app.allPlaces()).filter(app.isWanted);
    const has = new Set(wanted.map((place) => place.category));
    const far = (services.data?.beyond || []).filter((p) => app.kinds().has(p.category) && !has.has(p.category) && !(p.category === 'charging' && app.officialCharging()));
    const farRow = (p) => placeRow(p, app.showBeyond, local, 'none nearer');
    const { chips, none } = kindChips();
    const swiped = [...bodies.nearby.body.querySelectorAll('.kind-chips')].map((strip) => strip.scrollLeft);
    const focused = bodies.nearby.body.contains(document.activeElement) && document.activeElement.dataset.chip;
    const isAsking = [...app.kinds()].some((key) => isService(key) && !has.has(key)) && services.state === 'loading';
    const onTheMap = wanted.length > 0 && el('div', { class: 'actions' }, mapButton(wanted.length));
    if (kind) {
      const what = PLACE_CATEGORIES[kind].label;
      const failed = isService(kind) ? services.state === 'error' && [what, services.error, 'services'] : osmError && ['OpenStreetMap', osmError, 'places'];
      const { saved } = services.data || {};
      const reach = isService(kind) && services.data && reachOf(services.data.places, app.center)[kind];
      const notes = [filterNote(near(app.allPlaces()).filter((place) => place.category === kind && (!app.sort || sortKey(placeKind(place)) === app.sort)), local), reach && hint(`Only the nearest ${SERVICE_CAP}, up to ${formatDistance(reach)} away.`),
        isService(kind) && saved && hint(`They did not load now, so these are from ${formatTime(saved)}.`)];
      bodies.nearby('', chips, filterChips(kind, local), shortList('nearby', apartPlaces(wanted), ({ place, beside }) => el('li', {}, placeRow(place, app.showPlace, local, beside > 0 && `${beside} more beside it`)), { limit: 6 }),
        ...notes, failed && readAgain(...failed),
        !wanted.length && (isAsking || (waiting && !isService(kind)) ? hint(`Looking for ${what.toLowerCase()}…`)
          : far.length ? far.map(farRow) : !failed && hint(app.filters.size || app.sort ? 'None passes the filters.' : `${what}: none mapped within ${formatReach(app.radius)}.`)),
        onTheMap);
    } else {
      bodies.nearby('', chips, isAsking && hint('Looking for shops and services…'),
        nearestOfKinds(wanted, local).map(({ place, count, nearer }) => el('div', { class: 'near-row' },
          placeRow(place, app.showPlace, local, nearer > 0 && `${nearer} nearer ${nearer === 1 ? 'one' : 'ones'} closed or private`),
          count > 1 && el('button', { type: 'button', class: 'near-all', 'aria-label': `All ${count}: ${PLACE_CATEGORIES[place.category].label.toLowerCase()}`, onclick: () => {
            app.lookFor(place.category);
            document.getElementById('view-places').scrollTop = 0;
            bodies.nearby.body.querySelector(`[data-chip="${place.category}"]`)?.focus({ preventScroll: true });
          } }, `All ${howMany(place.category, count)}`))),
        far.map((p) => el('div', { class: 'near-row' }, farRow(p))),
        !wanted.length && !far.length && services.state !== 'loading' && hint(app.filters.size ? 'No place passes the filters.' : app.categories.size ? 'Nothing found here for the chosen kinds.' : 'Choose what to look for.'),
        none.length > 0 && hint(`None mapped here: ${none.join(', ')}.`),
        onTheMap);
    }
    const strip = bodies.nearby.body.querySelector('.kind-chips');
    if (strip) {
      strip.scrollLeft = swiped[0] || 0;
      const filters = bodies.nearby.body.querySelector('.filter-chips');
      if (filters) filters.scrollLeft = swiped[1] || 0;
      // One that was chosen elsewhere can be out of sight.
      const chosen = kind && strip.querySelector(`[data-chip="${kind}"]`);
      if (chosen) {
        const [box, room] = [chosen.getBoundingClientRect(), strip.getBoundingClientRect()];
        if (box.left < room.left || box.right > room.right) strip.scrollLeft += box.left - room.left - 40;
      }
    }
    if (focused) bodies.nearby.body.querySelector(`[data-chip="${focused}"]`)?.focus({ preventScroll: true });
  }

  let listed = null; // the one kind that the list shows, or all chosen ones
  let choosing = false; // are the kinds for the list shown
  function places() {
    nearby();
    const wait = pending('places');
    if (wait) return bodies.places('', wait);
    const { truncated, capped = [], waiting, osmError, lipasError, saved: savedAt } = app.sources.places.data;
    const { services } = app.sources;
    const inside = near(app.allPlaces());
    const ofKinds = inside.filter((p) => app.kinds().has(p.category));
    const chosen = ofKinds.filter(app.isWanted);
    const totals = Object.groupBy(inside, (p) => p.category);
    const counts = Object.groupBy(chosen, (p) => p.category);
    // One that was asked for stays chosen until its answer comes.
    if (!counts[listed] && !(isService(listed) && services.state === 'loading')) listed = null;
    const inList = (listed ? counts[listed] : chosen) || [];
    const picker = el('select', { 'aria-label': 'Which kinds to list', 'data-chip': 'listed', onchange: () => { listed = picker.value || null; places(); bodies.places.body.querySelector('[data-chip="listed"]')?.focus({ preventScroll: true }); } },
      el('option', { value: '' }, `All kinds (${chosen.length})`), Object.entries(counts).sort(([a], [b]) => PLACE_CATEGORIES[a].label.localeCompare(PLACE_CATEGORIES[b].label)).map(([key, some]) => el('option', { value: key, selected: key === listed }, `${PLACE_CATEGORIES[key].label} (${some.length})`)));
    const local = Date.now() + app.localOffset();
    const days = dayPicker(local, () => bodies.places.body.querySelector('[data-chip="day"]')?.focus({ preventScroll: true }));
    // Services are only counted once they have been asked for.
    const official = app.officialCharging();
    const isCounted = (key) => !isService(key) || (key === 'charging' && official ? app.sources.charging : services).state === 'ready';
    const isMapped = (key) => !(key === 'charging' && official); // told by the operators instead
    // Everything here is drawn anew after a press, so the focus goes back to what was pressed.
    const chip = (id, label, change, props) => el('button', { type: 'button', class: 'chip', 'data-chip': id, ...props, onclick: () => {
      change();
      bodies.places.body.querySelector(`[data-chip="${id}"]`)?.focus({ preventScroll: true });
    } }, label);
    const beyond = (services.data?.beyond || []).filter((p) => app.kinds().has(p.category) && isMapped(p.category));
    const nothingFar = services.data?.beyond && !services.data.saved ? [...app.kinds()].filter((key) => isService(key) && isMapped(key) && !totals[key] && !beyond.some((p) => p.category === key)) : [];
    // One kind has its own list and filters at the top. The same again here would only be in the way.
    if (app.kind) return bodies.places(`only ${PLACE_CATEGORIES[app.kind].label.toLowerCase()} now`, el('div', { class: 'actions' }, button('Show all chosen kinds', () => app.lookFor(null))));
    return bodies.places(app.filters.size && ofKinds.length ? `${chosen.length} of ${ofKinds.length}` : String(chosen.length),
      el('details', { class: 'fold-out', open: choosing, ontoggle: (event) => { choosing = event.target.open; } }, el('summary', {}, `Kinds in this list: ${app.categories.size}`),
          el('div', { class: 'chips', role: 'group', 'aria-label': 'Kinds in this list' }, Object.entries(PLACE_CATEGORIES).map(([key, { label }]) => chip(`choose-${key}`, label, () => app.toggleCategory(key), { 'aria-pressed': String(app.categories.has(key)) })))),
      el('div', { class: 'chips filters', role: 'group', 'aria-label': 'Filters' }, el('span', { class: 'dim' }, 'Filters'),
        Object.entries(FILTERS).filter(([key, { offer, weekday }]) => key !== 'open' && !offer && weekday === undefined).map(([key, { label }]) => chip(`filter-${key}`, label, () => app.toggleFilter(key), { 'aria-pressed': String(app.filters.has(key)) })),
        app.filters.size > 0 && linkButton('Clear', () => app.toggleFilter(null))),
      ofKinds.length > 0 && el('div', { class: 'list-kind' }, Object.keys(counts).length > 1 && picker, days),
      filterNote(ofKinds, local),
      (waiting || services.state === 'loading') && hint('Some places are still loading…'),
      services.state === 'error' && [...app.kinds()].some(isService) && el('p', {}, `Shops and other services did not load (${services.error}). `, button('Try again', () => app.load('services'))),
      services.data?.saved && hint(`Shops and other services did not load now, so they are from ${formatTime(services.data.saved)}.`),
      ...Object.entries(services.data ? reachOf(services.data.places, app.center) : {}).filter(([key]) => app.kinds().has(key) && isMapped(key)).map(([key, metres]) => hint(`${PLACE_CATEGORIES[key].label}: only the nearest ${SERVICE_CAP}, up to ${formatDistance(metres)} away.`)),
      osmError && el('p', {}, `OpenStreetMap did not answer (${osmError}), so only Finland’s register of outdoor facilities is shown. `, button('Try again', () => app.load('places'))),
      lipasError && hint(`Finland’s register of outdoor facilities did not answer (${lipasError}), so some places may be missing.`),
      savedAt && hint(`OpenStreetMap did not answer, so its places are from ${formatTime(savedAt)}.`),
      capped.some((key) => counts[key]) && hint(`${capped.filter((key) => counts[key]).map((key) => PLACE_CATEGORIES[key].label).join(', ')}: only the nearest ${PLACE_CAP}${capped.filter((key) => counts[key]).length > 1 ? ' of each' : ''}.`),
      truncated && !capped.length && hint('There is more here than the search returns. Choose a smaller radius to see everything.'),
      inList.length
        ? [shortList('places', apartPlaces(inList), ({ place, beside }) => el('li', {}, placeRow(place, app.showPlace, local, beside > 0 && `${beside} more beside it`)), { limit: listed ? 8 : 5 }), el('div', { class: 'actions' }, mapButton(chosen.length))]
        : !beyond.length && !(nothingFar.length && !ofKinds.length) && (ofKinds.length || [...app.kinds()].every(isCounted)) && hint(ofKinds.length ? 'No place passes the filters.' : 'Nothing mapped here for the chosen types.'),
      beyond.length > 0 && [el('h3', {}, 'None here. The nearest further away'), el('ul', { class: 'rows' }, beyond.map((p) => el('li', {}, placeRow(p, app.showBeyond, local))))],
      nothingFar.length > 0 && hint(`${nothingFar.map((key) => PLACE_CATEGORIES[key].label).join(', ')}: none mapped within ${formatReach(Math.max(FAR, app.radius))} of the centre.`));
  }

  /** Only what a list needs: a warning, or when it closes. With a day chosen, the hours of that day. */
  function placeState(place, local) {
    const day = chosenDay(app.filters);
    const state = day === null ? stateNow(place, local) || payNow(place, local) : stateOn(place, day, local) || (place.service ? { open: null, text: 'Hours not known' } : null);
    if (day === null && place.live && place.live.open !== null) return el('span', { class: place.live.open ? 'open' : 'warn' }, place.live.text);
    const text = [place.warn, state && (place.service || state.text !== 'Open all the time') && state.text].filter(Boolean).join('. ');
    return text && el('span', { class: place.warn || state.open === false || state.soon ? 'warn' : state.open ? 'open' : 'dim' }, text);
  }

  // --- Drone ---

  /** Where the zone maps of the European countries are found. */
  const zoneMaps = () => app.center.lat > 34 && app.center.lat < 72 && app.center.lon > -25 && app.center.lon < 40
    && outside('https://www.easa.europa.eu/en/light/topics/geo-zones-know-where-fly-your-drone', 'EASA on zone maps in Europe');
  /** Which zones are known here: 'ready', 'loading', 'error' or 'none' where there is only the map of the country. */
  const zoneState = () => (!inFinland(app.center) ? (app.ownZones.length ? 'ready' : 'none') : ['ready', 'error'].includes(app.sources.zones.state) || app.zones.length ? (app.zones.length ? 'ready' : 'error') : 'loading');
  const officialZones = () => app.sources.zones.data?.[0]?.properties.official;
  const OLD_COPY = 60 * 86400000;
  /** The answer to "may I fly here", or null when no zones are known. */
  const mayFly = () => (zoneState() === 'ready' ? zoneVerdict(zonesInArea(app.zones, app.center, Math.max(app.radius, 1000)), formatDistance) : null);
  /** What to know of the place itself before flying, from what has been read so far. */
  function placeChecks() {
    const { places: osm, protected: guarded, military } = app.sources;
    const airfields = near(osm.data?.airfields || [], airfieldRadius());
    return flightChecks({ center: app.center, airfields, military: military.data || [], reserves: guarded.data?.areas || [] });
  }
  /** The same in one line under the verdict on the weather. */
  function flightRules() {
    const [first, ...others] = placeChecks();
    const { places: osm, protected: guarded, military } = app.sources;
    const stateOf = ({ state }) => (state === 'ready' || state === 'error' ? state : 'loading');
    const looked = [
      ['places', 'airfields', 'airfield or helipad within 5 km', osm.state !== 'ready' ? stateOf(osm) : osm.data.airfields ? 'ready' : osm.data.waiting ? 'loading' : 'error'],
      ['military', 'military areas', 'military area', stateOf(military)],
      ['protected', 'nature reserves', 'nature reserve', stateOf(guarded)],
    ];
    const those = (state) => looked.filter((one) => one[3] === state);
    const names = (list) => list.map((one) => one[1]).join(', ');
    const [read, lost, waiting] = ['ready', 'error', 'loading'].map(those);
    const clear = read.map((one) => `no ${one[2]}`).join(', ').replace(/, ([^,]+)$/, ' and $1');
    const official = inFinland(app.center) ? outside('https://www.droneinfo.fi/', 'Droneinfo') : ['the official map of the country', zoneMaps() && [' (', zoneMaps(), ')']];
    // A check that failed must not look like one that found nothing.
    const zone = mayFly();
    const state = zoneState();
    const edition = inFinland(app.center) && officialZones();
    return el('div', { class: 'fly-rules' },
      zone && zone.level < 2 && el('p', {}, el('strong', { class: zone.level ? 'warn' : 'open' }, zone.title), zone.detail && `, ${zone.detail}`, '. ', zone.zone && linkButton('See the zone', () => showZone(zone.zone))),
      state === 'loading' && el('p', { class: 'dim' }, 'Still reading: drone zones…'),
      state === 'error' && el('p', { class: 'error' }, 'The drone zones did not load, so check them on the official map. ', button('Try again', () => app.load('zones'))),
      first ? el('p', {}, el('strong', { class: 'warn' }, first), others.length > 0 && `, and ${plural(others.length, 'other thing')} to check`, '. ') : clear && el('p', {}, `On the map there is ${clear} here.`),
      lost.length > 0 && el('p', { class: 'error' }, `Not read: ${names(lost)}. `, button('Try again', () => lost.forEach(([key]) => app.load(key)))),
      waiting.length > 0 && el('p', { class: 'dim' }, `Still reading: ${names(waiting)}…`),
      edition && Date.now() - Date.parse(edition) > OLD_COPY && el('p', { class: 'warn' }, `The zones are from ${formatDay(Date.parse(edition))} and may have changed.`),
      el('p', {}, state === 'ready' ? `${edition ? `Zones of ${formatDay(Date.parse(edition))}. ` : ''}Temporary ones are only on ` : 'Drone zones are only on ', ...[official].flat(3).filter(Boolean), '. ', linkButton('More to check', () => app.jump('drone', 'drone'))));
  }

  const showZone = (zone) => app.showZone({ ...zone, ...(zone.distance ? nearestOn(app.center, zone.geometry) : app.center) });

  function drone() {
    const wait = pending('places');
    const radius = airfieldRadius();
    const airfields = wait ? [] : near(app.sources.places.data.airfields || [], radius);
    const unknown = !wait && !app.sources.places.data.airfields && (app.sources.places.data.waiting ? hint('Loading…')
      : el('p', { class: 'error' }, 'OpenStreetMap did not answer, so nearby airfields are unknown. ', button('Try again', () => app.load('places'))));
    const zones = zonesInArea(app.zones, app.center, app.radius).filter(({ kind }) => kind !== 'free');
    const may = mayFly();
    const edition = inFinland(app.center) && officialZones();
    const file = el('input', { type: 'file', accept: '.json,.geojson,application/json', hidden: true, id: 'zone-file', onchange: () => file.files[0] && app.importZones(file.files[0]) });
    const { protected: guarded, military } = app.sources;
    const reserves = guarded.data?.areas || [];
    const checks = [...(may?.level ? [`${may.title}${may.detail ? `, ${may.detail}` : ''}`] : []), ...placeChecks()];
    const month = new Date().getMonth();
    return bodies.drone(checks.length ? `${plural(checks.length, 'thing')} to check` : '',
      checks.length > 0 && el('ul', { class: 'checks' }, checks.map((line) => el('li', {}, line))),
      el('p', { class: 'warning' }, 'This is not a flight clearance. Check the official map before every flight',
        inFinland(app.center) ? [': ', outside('https://www.droneinfo.fi/', 'Droneinfo (Traficom)'), ' or ', outside('https://flyk.com/', 'Flyk'), '.'] : ['. Each country has its own', zoneMaps() && ': ', zoneMaps(), '.'].filter(Boolean)),
      el('h3', {}, 'Drone zones'),
      zoneState() === 'loading' ? hint('Loading…') : zoneState() === 'error' ? el('p', { class: 'error' }, 'The drone zones did not load. ', button('Try again', () => app.load('zones')))
        : zones.length ? shortList('drone', zones, (zone) => row(linkButton(zone.name, () => showZone(zone)), `${KIND_TEXT[zone.kind]}. ${zoneHeights(zone)}, ${zone.distance ? `${formatDistance(zone.distance)} away` : 'here'}`), { limit: 4, id: 'drone-zones' })
          : hint(app.zones.length ? `None within ${formatReach(app.radius)}.` : 'No zones are known here. You can open the zone file of the country below.'),
      edition && finePrint(`Official zones of Traficom, ${formatDay(Date.parse(edition))}. Changes and temporary zones since then are only on the official map.`),
      app.ownZones.length > 0 && hint(`${plural(app.ownZones.length, 'zone')} from ${app.zoneFile.name}, opened ${formatTime(app.zoneFile.time)}.`),
      el('h3', {}, `Airfields within ${radius / 1000} km`),
      wait || unknown || (airfields.length
        ? shortList('drone', airfields, (a) => row(linkButton(a.name || a.kind, () => app.showHere('airfield', a)), [a.name && a.kind, a.code, `${formatDistance(a.distance)} ${direction(app.center, a)}`].filter(Boolean).join(', ')))
        : hint('None mapped in OpenStreetMap.')),
      [
        el('h3', {}, 'Nature reserves'),
        pending('protected') || (reserves.length
          ? [...shortList('drone', reserves, (one) => row(linkButton(one.name, () => { if (!guarded.data.mapped && !app.layers.has('reserves')) app.toggleLayer('reserves'); app.focus(one); }), `${one.type}, ${one.distance ? `${formatDistance(one.distance)} ${direction(app.center, one)}` : 'around the centre'}`), { limit: 4, id: 'nature' }),
            hint(inFinland(app.center) ? 'Many reserves allow flying if it disturbs nobody. Some have rules of their own, and strict nature reserves are mostly closed. ' : 'Many reserves ban drones or have rules of their own. Look them up before you go. ', month >= 3 && month < 7 ? 'Birds are nesting now, so keep far from them. ' : '', inFinland(app.center) && [outside('https://www.luontoon.fi/en/articles/flying-drone-nature-reserve', 'Metsähallitus on drones'), '.'])]
          : hint(`None within ${formatReach(guarded.data.reach)}.`)),
        guarded.data?.mapped && hint(inFinland(app.center) ? 'The register of the Finnish Environment Institute did not answer, so these are from OpenStreetMap. Bird protection areas and some reserves are missing. ' : 'From OpenStreetMap, which does not have them all. ', inFinland(app.center) && button('Try again', () => app.load('protected'))),
      ],
      el('h3', {}, 'Military areas'),
      pending('military') || (military.data.length
        ? shortList('drone', military.data, (a) => row(linkButton(a.name, () => app.showMoving('military', a)), [a.what !== a.name && a.what, `${a.km2} km²`, `${formatDistance(a.distance)} ${direction(app.center, a)}`].filter(Boolean).join(', ')), { limit: 3, id: 'drone-military' })
        : hint('None on OpenStreetMap in this area.')),
      easternBorder(app.center) && hint('Along the eastern border every drone flight needs a flight plan in the ADIZ border zone, and the border zone itself needs a permit. Look up on the official map whether you are in one. ', outside('https://www.fintraffic.fi/en/ansfinland/lomakkeet/rpas', 'Fintraffic on drone flights'), '.'),
      app.zoneError && el('p', { class: 'error', role: 'alert' }, app.zoneError),
      el('div', { class: 'actions' }, file, button('Open a zone file', () => file.click()), app.ownZones.length > 0 && button('Remove the zones of the file', () => app.clearZones())));
  }

  function space() {
    const wait = pending('kp');
    if (wait) return bodies.space('', wait);
    const steps = app.sources.kp.data;
    const now = steps.find((step) => Date.now() >= step.t && Date.now() < step.t + 3 * 3600000);
    const coming = steps.filter((step) => step.t + 3 * 3600000 > Date.now() && step.t < Date.now() + 24 * 3600000);
    if (!now || !coming.length) return bodies.space('', hint('No current value available.'));
    const peak = coming.reduce((a, b) => (b.kp > a.kp ? b : a));
    const needed = kpNeeded(app.center);
    const limit = ACTIVITIES.drone.limits.kp;
    return bodies.space(`Kp ${now.kp.toFixed(1)}`,
      el('p', {}, `Kp ${now.kp.toFixed(1)} now, up to ${peak.kp.toFixed(1)} in the next 24 hours (${formatTime(peak.t)}). ${peak.kp > limit ? 'GPS and compass can be unreliable at the peak.' : 'GPS should work normally.'}`),
      hint(`Northern lights need about Kp ${needed.toFixed(0)} here.`),
      finePrint('Source: ', outside('https://www.swpc.noaa.gov/products/planetary-k-index', 'NOAA'), '.'),
      app.activity !== 'aurora' && button('Check the sky for northern lights', () => { app.setActivity('aurora'); app.openTab('weather'); }));
  }

  function imagery() {
    const wait = pending('imagery');
    if (wait) return bodies.imagery('', wait);
    const images = imagesHere();
    const source = finePrint('From ', outside('https://openaerialmap.org/', 'OpenAerialMap'), ` (CC BY 4.0), Finland only, list saved ${formatTime(app.sources.imagery.data.updated)}.`);
    if (!images.length) return bodies.imagery(none('none here'), hint('No open imagery in this area.'), source);
    return bodies.imagery(String(images.length),
      shortList('imagery', images, (image) => row(image.title,
        [image.drone ? 'Drone' : image.platform, image.date, Number.isFinite(image.gsd) && `${Math.max(1, Math.round(image.gsd * 100))} cm per pixel`, image.provider].filter(Boolean).join(', '),
        image.tiles && button(app.shownImage === image.id ? 'Hide from map' : 'Show on map', () => app.toggleImage(image)))), source);
  }

  // --- Plan ---

  let moreOpen = false; // the route's less used buttons, as somebody left them
  const routeWorks = () => {
    const { state, data, busy, problem } = app.route.works;
    if (!['ready', 'error'].includes(state)) return [];
    return worksOnTheWay(app, { button, hint }, { works: state === 'error' ? null : data, busy, problem }, { find: () => app.roundRouteWorks() });
  };
  function route() {
    showRouteSections();
    const { points, drawing, elevation, name } = app.route;
    const file = el('input', { type: 'file', accept: '.gpx', hidden: true, id: 'gpx-file', onchange: () => file.files[0] && app.importGpx(file.files[0]) });
    const long = points.length > 1;
    const kept = long && app.keptRoute();
    if (!long || Boolean(kept) !== (naming === 'rename')) naming = false;
    const source = long && app.changedRoute();
    const importing = button(long ? 'Import another GPX' : 'Import GPX', () => file.click());
    const actions = el('div', { class: 'actions' }, file,
      long && button(app.follower?.active ? 'Stop following' : 'Follow this route', () => (app.follower.active ? app.follower.stop() : app.follower.start()), { class: 'btn main' }),
      long && button('Show', () => app.fitRoute(), { 'aria-label': 'Show whole route' }),
      source && !naming && button('Save changes', () => app.saveChanges(), { 'aria-label': `Save changes to ${source.name}` }),
      long && !kept && !naming && button(source ? 'Save as new' : 'Save', () => askName('save'), source ? {} : { 'aria-label': 'Save this route' }),
      button(drawing ? 'Stop drawing' : long ? 'Change' : points.length ? 'Continue drawing' : 'Draw a route', () => app.setDrawing(!drawing), long && !drawing ? { 'aria-label': 'Change route' } : {}),
      !long && importing,
      !long && !drawing && app.recorder && !app.recorder.active && !app.recorder.unfinished && button('Record my track', () => app.record('start')),
      app.routeBefore && !app.isKept(app.routeBefore) && button('Bring back the route I had', () => app.restoreRoute()),
      points.length > 0 && button('Clear', () => app.clearRoute(), { 'aria-label': 'Clear the route' }));
    const more = long && el('details', { class: 'fold-out', open: moreOpen, ontoggle: (event) => { moreOpen = event.target.open; } }, el('summary', {}, `More: 3D flight, ${canWorkOffline() ? 'offline use, ' : ''}GPX files`),
      el('div', { class: 'actions' }, button('Fly along it in 3D', () => app.openModel({ flying: true })),
        canWorkOffline() && button('Save for offline use', () => app.saveRouteOffline()),
        button('Export GPX', () => app.exportGpx()), importing));
    const problem = app.route.error && el('p', { class: 'error', role: 'alert' }, app.route.error);
    if (points.length < 2) {
      return bodies.route('', drawing && hint('Tap or click the map to add points.'), problem, actions,
        !drawing && app.myRoutes.length > 0 && el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Saved routes' }, el('h3', { class: 'chips-label' }, 'Saved'),
          nearFirst(app.myRoutes, app.center, app.radius).slice(0, 6).map(({ route: one }) => el('button', { type: 'button', class: 'chip', onclick: () => app.openMyRoute(one) }, one.name, ' ', el('span', { class: 'dim' }, formatDistance(one.metres))))),
        !drawing && (bodies.loops.section.hidden || folds.isFolded('loops')) && el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Suggest a round trip of' }, el('h3', { class: 'chips-label' }, 'Round trip'),
          lengthsFor(app.activity).map((km) => el('button', { type: 'button', class: 'chip', onclick: () => { app.jump('plan', 'loops'); app.suggestLoops(km); } }, `${km} km`))));
    }
    const metres = routeLength(points);
    const { speed = DEFAULT_SPEED, label } = ACTIVITIES[app.activity];
    const slopes = elevation.state === 'ready' ? climb(elevation.samples.map((s) => s.height)) : null;
    return bodies.route(formatDistance(metres),
      (kept?.name || name) && naming !== 'rename' && el('p', { class: 'verdict' }, kept?.name || name, kept && [' ', button('Rename', () => askName('rename'), { class: 'link', 'aria-label': `Rename ${kept.name}` })]),
      naming === 'rename' && nameForm(),
      el('p', { class: 'route-sum' }, el('b', {}, `About ${formatHours(travelHours(metres, slopes?.up || 0, speed))}`),
        el('span', { class: 'dim' }, `${slopes ? `Up ${slopes.up.toFixed(0)} m, down ${slopes.down.toFixed(0)} m, ` : ''}${slopes ? 'at' : 'At'} ${speed} km/h (${label.toLowerCase()})`)),
      ...routeWorks(), problem, actions, naming === 'save' && nameForm(), journey.glance,
      elevation.state === 'ready' && [renderProfile(elevation.samples, (sample) => app.showRoutePoint(sample)), finePrint('Heights are read at 100 points along the route, so short hills can be missing.')],
      elevation.state === 'loading' && hint('Loading elevation…'),
      elevation.state === 'error' && el('p', { class: 'error' }, `Could not load the elevation: ${elevation.error}. `, button('Try again', () => app.loadElevation())),
      more);
  }

  let naming = false; // why a name is being asked for: to 'save' or to 'rename'
  function askName(why) {
    naming = why;
    route();
    const field = bodies.route.body.querySelector('#route-name');
    field?.focus();
    if (why === 'rename') field?.select();
  }
  function nameForm() {
    const isNew = naming === 'save';
    const done = (action) => {
      naming = false;
      action?.();
      route();
      const back = [...bodies.route.body.querySelectorAll('button')].find((one) => /^(Rename |Save as new|Save this)/.test(one.getAttribute('aria-label') || one.textContent));
      back?.focus({ preventScroll: true });
    };
    const { name } = app.route;
    return askForName({ id: 'route-name', label: 'Name for this route', value: name && isNew ? app.freeName(name) : name || '', verb: isNew ? 'Save' : 'Rename' },
      (given) => done(() => given !== undefined && (isNew ? app.saveRoute(given) : app.renameMyRoute(given))));
  }
  const shapes = new WeakMap();
  /** A small outline, by which a route is recognised faster than by its name. */
  function shape(one) {
    if (!shapes.has(one)) shapes.set(one, shapeOf(one.points || one.parts.flat(), 40));
    return svg('svg', { class: one.parts ? 'route-shape walked' : 'route-shape', viewBox: '0 0 40 40', width: 40, height: 40, 'aria-hidden': 'true' }, svg('path', { d: shapes.get(one) }));
  }
  /** The button for a layer with everything of yours. The words say what a press does, so there is no pressed state as well. */
  const allOnMap = (key) => button(app.layers.has(key) ? 'Hide from the map' : 'All on the map', () => app.showAll(key));
  /** The routes that were kept, to open again. */
  function myroutes() {
    const { myRoutes: list } = app;
    const open = list.length > 0 && app.keptRoute();
    bodies.myroutes(list.length ? String(list.length) : none('none yet', 'yet'),
      list.length > 1 && el('div', { class: 'actions' }, allOnMap('keptroutes')),
      list.length > 0 ? shortList('myroutes', nearFirst(list, app.center, app.radius), ({ route: one, away }) => el('li', { class: 'split shaped' }, shape(one), linkButton(one.name, () => app.openMyRoute(one)),
        el('span', { class: 'dim' }, [formatDistance(one.metres), one === open ? 'on the map' : away && `${formatDistance(away)} away`].filter(Boolean).join(', ')), button('Delete', () => app.deleteMyRoute(one), { 'aria-label': `Delete ${one.name}` })))
        : hint('Draw a route, take a round trip or import a GPX file, and then choose “Save”.'),
      list.length > 0 && hint('They are only in this browser. A backup (Area tab) takes them along.'));
  }

  /** Maps that somebody has as a file. */
  function mapfiles() {
    const { mapFiles: files } = app;
    const file = el('input', { type: 'file', accept: ACCEPT, multiple: true, hidden: true, id: 'map-file', onchange: () => app.addMapFiles([...file.files]) });
    const here = app.itemsHere();
    bodies.mapfiles(app.mapFileError ? 'not opened' : files.length ? String(files.length) : none('open your own', 'yet'),
      app.mapFileError && el('p', { class: 'error', role: 'alert' }, app.mapFileError),
      files.length > 0 && el('ul', { class: 'rows map-files' }, files.map((one) => el('li', { class: 'split' },
        el('span', {}, el('i', { class: 'dot', style: `background: ${one.color}`, 'aria-hidden': 'true' }), linkButton(one.name, () => app.showMapFile(one))),
        el('span', { class: 'dim' }, [countItems(one.items), one.left && `${one.left} more did not fit`].filter(Boolean).join(', ')),
        button(one.hidden ? 'Show' : 'Hide', () => app.hideMapFile(one, !one.hidden), { 'aria-label': `${one.hidden ? 'Show' : 'Hide'} ${one.name}` }),
        button('Delete', () => app.removeMapFile(one), { 'aria-label': `Delete ${one.name}` })))),
      here.length > 0 && [el('h3', {}, 'In this area'), shortList('mapfiles', here, (one) => row(linkButton(nameOfItem(one), () => app.showMapItem(one)), `${files.length > 1 ? `${one.file.name}, ` : ''}${one.distance ? formatDistance(one.distance) : 'covers the centre'}`))],
      files.length === 0 && hint('Open a KML, KMZ, GeoJSON or GPX file to see it on the map, such as one from Google My Maps.'),
      el('div', { class: 'actions' }, file, button(files.length ? 'Open another file' : 'Open a file', () => file.click(), { class: files.length ? 'btn' : 'btn main' }), files.length > 0 && allOnMap('mapfiles')),
      finePrint('Files stay in this browser: they are not sent anywhere, and not part of a shared link or a backup.'));
  }

  /** Chosen kinds of places near the route, in the order you pass them. Kept until something changes. */
  let onRoute = {};
  function placesOnRoute() {
    const { points } = app.route;
    const all = app.allPlaces();
    const kinds = [...app.categories, ...app.filters, app.sort].join();
    if (onRoute.points !== points || onRoute.all !== all || onRoute.kinds !== kinds) {
      const items = (all || []).filter(app.isChosen).map((p) => ({ ...p, name: placeName(p) }));
      onRoute = { points, all, kinds, found: points.length > 1 ? alongRoute(points, items, ROUTE_REACH) : [] };
    }
    return onRoute.found;
  }

  /** One press on a length looks for round trips of it. */
  const loopLengths = () => el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Length of the round trip' }, lengthsFor(app.activity).map((km) => el('button', {
    type: 'button', class: 'chip', 'data-km': km, 'aria-pressed': String(app.loops.km === km), onclick: () => {
      app.suggestLoops(km);
    } }, `${km} km`)));

  /** Suggestions for a walk or ride that ends where it starts. */
  let wantsLoops = false; // the row of lengths under Route is enough until one is pressed
  function loops() {
    if (!folds.isFolded('loops')) wantsLoops = true;
    bodies.loops.section.hidden = !wantsLoops && app.loops.state === 'idle';
    const { state, list = [], error, picked } = app.loops;
    const bike = app.activity === 'cycling';
    const { speed = DEFAULT_SPEED } = ACTIVITIES[app.activity];
    const { km } = document.activeElement?.dataset || {};
    bodies.loops(list.length ? String(list.length) : '',
      !list.length && state !== 'loading' && el('p', { class: 'hint' }, `A ${bike ? 'ride' : 'walk'} from the centre of the area and back, about:`),
      loopLengths(),
      state === 'loading' && el('p', { class: 'hint', role: 'status' }, 'Looking for paths…'),
      list.length > 0 && el('div', { class: 'actions' }, button('Suggest others', () => app.suggestLoops(app.loops.km), { id: 'loop-go' }), button('Clear', () => app.clearLoops())),
      state === 'error' && el('p', { class: 'error', role: 'alert' }, `Could not suggest any: ${error}.`),
      state === 'ready' && !list.length && el('p', {}, 'No good round trip of this length starts here. Try another length, or move the centre of the area.'),
      list.length > 0 && el('ul', { class: 'rows' }, list.map((loop, i) => el('li', { class: `split loop${picked === i ? ' picked' : ''}`, onmouseenter: () => app.pointAtLoop(i), onmouseleave: () => app.pointAtLoop(null) },
        el('span', {}, el('b', { class: 'loop-badge', style: `background:${loop.color}` }, String(i + 1)), ` ${formatDistance(loop.metres)}, about ${formatHours(travelHours(loop.metres, loop.up || 0, speed))}`),
        el('span', { class: 'dim' }, [loop.up != null && `up ${loop.up.toFixed(0)} m`, `${Math.round(loop.easy * 100)} % on ${bike ? 'cycleways and quiet roads' : 'paths and tracks'}`, loop.repeated > 0.05 && `${Math.round(loop.repeated * 100)} % walked twice`].filter(Boolean).join(', ')),
        button('Use this', () => app.takeLoop(i), { 'aria-label': `Use round trip ${i + 1} as the route`, onfocus: () => app.pointAtLoop(i) })))),
      finePrint('They start and end at the centre of the area. Paths are from OpenStreetMap, so check that they suit you and are open.'));
    if (km) bodies.loops.body.querySelector(`[data-km="${km}"]`)?.focus({ preventScroll: true });
  }

  /** How far a place is from the route: along the paths where that is known. */
  function besides({ distance: away, side, detour }) {
    if (away <= BESIDE) return 'next to the route';
    if (!side) return `${formatDistance(away)} off the route${side === null ? ' in a straight line, no short path found' : ''}`;
    if (side.back) {
      const skipped = side.back.at - side.at;
      return `${side.added < 20 ? 'no longer' : `${formatDistance(side.added)} longer (+${formatHours(detour / 3600)})`}, and on from there${skipped >= 50 ? `, skipping ${formatDistance(skipped)} of the route` : ''}`;
    }
    // Close, yet far by path: across a railway or a fence, or the path is missing from the map.
    if (side.metres > away * 4) return `${formatDistance(away)} off the route, but ${formatDistance(side.metres)} each way by path`;
    return `${formatDistance(side.metres)} each way (+${formatHours(detour / 3600)})${side.off > 60 ? `, ${side.off > side.metres * 0.8 ? 'without a path' : `the last ${formatDistance(side.off)} without a path`}` : ''}`;
  }
  function along() {
    const { points } = app.route;
    if (points.length < 2) return bodies.along('', hint('Draw or import a route to see the places and cameras on the way.'));
    const items = [
      ...app.allPlaces().filter(app.isWanted).map((p) => ({ ...p, label: kindOf(p), open: () => app.showPlace(p) })),
      ...(app.sources.cameras.data || []).map((c) => ({ ...c, label: 'Road camera', open: () => app.openCamera(c) })),
    ];
    const active = app.follower.active;
    const { ahead } = app;
    const focused = document.activeElement?.dataset?.kind;
    const { at } = app.follower;
    const finder = stopFinder({
      title: active ? 'Find ahead' : 'Find on the way', mode: app.pathMode(), found: ahead, find: app.findAhead, show: app.showStop, add: app.addAhead, redraw: along, offset: app.localOffset(), button, hint,
      where: (place) => [el('b', {}, !active ? `at ${formatDistance(place.at)}` : place.at < at - 20 ? `${formatDistance(at - place.at)} behind you` : `in ${formatDistance(Math.max(0, place.at - at))}`), `, ${besides(place)}`],
      note: `${ahead?.adding ? 'Looking for the way there…' : 'Add makes a side trip there and back, or on from there where that is shorter.'}${active || !(app.route.start > Date.now()) ? '' : ` Opening hours are for a start at ${formatTime(app.route.start)}.`}`,
    });
    // One list at a time: what was looked for, or else what is chosen in the Places tab.
    if (ahead) {
      bodies.along(ahead.state === 'ready' ? String(ahead.list.length) : '', finder);
      if (focused) document.querySelector(`.on-way [data-kind="${focused}"]`)?.focus({ preventScroll: true });
      return;
    }
    const found = alongRoute(points, items, ROUTE_REACH);
    const covered = points.every((p) => near([p]).length);
    bodies.along(String(found.length),
      finder, el('h3', {}, 'Chosen places and cameras'),
      !covered && el('div', {}, hint('Part of the route is outside the researched area, so places there are missing.'), el('p', {}, button('Move the area to the route', () => app.areaToRoute()))),
      pending('places'),
      found.length
        ? shortList('along', found, (item) => row(linkButton(item.name || item.label, item.open),
          `at ${formatDistance(item.at)}${item.name ? `, ${item.label}` : ''}, ${formatDistance(item.distance)} off the route`), { limit: 5 })
        : hint(`Nothing within ${ROUTE_REACH} m of the route.`));
    if (focused) document.querySelector(`#sections-plan .on-way [data-kind="${focused}"]`)?.focus({ preventScroll: true });
  }

  /** Plain text to send to the people coming along, line by line. */
  function summaryLines() {
    const { label } = ACTIVITIES[app.activity];
    const lines = [`${label}: ${app.placeName || `${app.center.lat.toFixed(4)}, ${app.center.lon.toFixed(4)}`}, within ${app.radius / 1000} km`];
    const { points, name, elevation } = app.route;
    if (points.length > 1) {
      const metres = routeLength(points);
      const up = elevation.state === 'ready' ? climb(elevation.samples.map((s) => s.height)).up : 0;
      lines.push(`Route${name ? ` "${name}"` : ''}: ${formatDistance(metres)}, about ${formatHours(travelHours(metres, up, ACTIVITIES[app.activity].speed || DEFAULT_SPEED))}`, ...journey.lines());
    }
    if (app.sources.forecast.state === 'ready' && hoursLeft(app.sources.forecast.data.hours).length) {
      const all = allHours();
      const { offset, source } = app.sources.forecast.data;
      const hours = selectedDay ? all.filter((hour) => hour.time.startsWith(selectedDay)) : all.slice(0, 24);
      const best = bestText(hours);
      const period = selectedDay ? new Date(`${selectedDay}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : 'Next 24 hours';
      const values = (key) => hours.map((hour) => hour[key]).filter(Number.isFinite);
      const [temps, winds, gusts] = ['temp', 'wind', 'gust'].map(values);
      lines.push(`${period}: ${Math.min(...temps).toFixed(0)} to ${Math.max(...temps).toFixed(0)} °C, wind up to ${Math.max(...winds).toFixed(0)} m/s${gusts.length ? ` (gusts ${Math.max(...gusts).toFixed(0)})` : ''}, rain or snow ${values('rain').reduce((a, b) => a + b, 0).toFixed(1)} mm`);
      const lamp = !best && bestText(hours, true);
      lines.push(best ? `Best time: ${best}` : lamp ? `Good with a lamp: ${lamp}` : 'No good hours in this period');
      const day = sunTimes(selectedDay ? Date.parse(`${selectedDay}T12:00Z`) - offset : Date.now(), app.center);
      lines.push(day.always ? (day.always === 'up' ? 'The sun does not set' : 'The sun does not rise') : `Sun up ${clock(localText(day.rise, offset))}–${clock(localText(day.set, offset))}`);
      lines.push(`Forecast: ${source.name}, ${formatMoment(Date.now())}`);
    }
    return lines;
  }
  function summary() {
    const text = summaryLines().join('\n');
    bodies.summary('', hint('For the day chosen on the Weather tab. A link to this view is added when you copy.'), el('div', { class: 'summary' }, text), el('div', { class: 'actions' }, button('Copy summary', () => app.copySummary(text)), button('Printable report', () => app.openReport())));
  }

  const renderers = { mapfiles, nearby, glance, offline, settings, about, extras, saved, elsewhere, data, notes, tracks, now, conditions, sun, measured, cameras, traffic, places, drone, space, imagery, route, loops, myroutes, along, summary };
  const more = createMoreSections(app, bodies, { pending, near, hint, button, linkButton, row, outside, shortList, placeState, steady });
  const journey = createJourneySections(app, bodies, { hint, button, outside, limits, noteOnGround });
  const safety = createSafetySections(app, bodies, { pending, near, hint, button, linkButton, row, outside, shortList });
  const flight = createFlightSection(app, bodies, { hint, button, linkButton, outside, pending, allHours, flightRules, mayFly, showZone });
  const ways = createDirectionsPanel({ app, bodies, button, linkButton, hint, outside });
  // The summary is a part of “Send the trip”.
  const companions = el('div');
  bodies.summary = (label, ...content) => companions.replaceChildren(...content);
  const tripPlan = createTripPlan(app, bodies, { hint, button, companions }, { link: app.planLink, download: app.download, flash: app.flash, tripHours: journey.tripHours });
  Object.assign(renderers, tripPlan.renderers, more.renderers, journey.renderers, safety.renderers, ways.renderers, flight.renderers);
  uses = {
    finland: ['glance'], nowcast: ['glance', 'now', 'conditions'], forecast: ['glance', 'now', 'conditions', 'sun', 'summary'], stations: ['measured', 'glance', 'roadsnow'], observations: ['glance', 'measured'], cameras: ['glance', 'cameras', 'along', 'roadsnow'], kp: ['glance', 'conditions', 'conditions', 'space', 'summary', 'onway'],
    protected: ['drone'], places: ['glance', 'nearby', 'places', 'drone', 'along'], services: ['glance', 'nearby', 'places', 'along', 'daily'], imagery: ['imagery'], traffic: ['glance', 'traffic', 'roadsnow'], ...more.uses,
  };
  for (const [source, names] of [...Object.entries(safety.uses), ...Object.entries(flight.uses)]) uses[source] = [...(uses[source] || []), ...names];
  return {
    bodies, inWords,
    get day() { return selectedDay; },
    set day(date) { selectedDay = date; },
    sectionAt, saving,
    gather,
    unfold: (key) => { folds.open(key); nones.bring(key); const tab = tabOf(key); if (tab) showNones(tab); showFold(key); if (key === 'loops') { loops(); renderers.route(); } app.woken(); },
    isOpen: (key) => !folds.isFolded(key),
    /** For the printed report. */
    tripPlan,
    facts: () => ({ lines: summaryLines(), days: app.sources.forecast.state === 'ready' ? summarizeDays(allHours(), limits()) : [] }),
    placesOnRoute, welcome,
    /** {temp, wind, …} at this moment, or null when it is not known. */
    weatherNow: () => (app.sources.forecast.state === 'ready' && hoursLeft(app.sources.forecast.data.hours).length ? weatherNow() : null),
    render: (...names) => { if (!names.length) showReach(); (names.length ? names : Object.keys(renderers)).forEach((name) => renderers[name]()); },
    /** Goes to the line that says why a section is not there. */
    showAway: (tab) => away[tab]?.scrollIntoView({ block: 'end' }),
    renderSource: (source) => uses[source]?.forEach((name) => renderers[name]()),
  };
}
