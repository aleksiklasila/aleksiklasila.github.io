// The Plan tab's sections about the way itself: what is underfoot, where accidents happened, what is old there, and the weather when you get there.
import { routeRiskText } from './accidents.js';
import { createWayFacts, oldPlacesText } from './way-facts.js';
import { hasSource } from './coverage.js';
import { calm, none } from './folds.js';
import { ACTIVITIES, DEFAULT_SPEED } from './config.js';
import { LEVELS, addKp, hourText } from './conditions.js';
import { COMPARED_HOURS, SURFACES, bestPerDay, bestStart, betterStart, compareStarts, groundText, tripFit, weatherOnWay } from './journey.js';
import { climb, formatHours, routeLength, travelHours } from './route.js';
import { localText } from './sources.js';
import { isSunUp, sunTimes } from './sun.js';
import { el, formatDistance, formatTemp, finePrint } from './util.js';

const HOUR = 3600000;
const WAKING = [6, 21]; // starts worth suggesting for anything that does not need the dark
const MIN_SHARE = 0.005; // smaller parts are drawing errors more often than real

export function createJourneySections(app, bodies, { hint, button, outside, limits, noteOnGround }) {
  const NO_ROUTE = 'Draw or import a route first.';
  /** What to show while something is not there yet, or null. */
  const waiting = (part, reload) => {
    if (app.route.points.length < 2) return hint(NO_ROUTE);
    if (part.state === 'error') return el('p', { class: 'error' }, `Could not load this: ${part.error}. `, button('Try again', reload));
    return part.state === 'ready' ? null : hint('Loading…');
  };
  const percent = (share) => (share < 0.01 ? 'under 1 %' : `${Math.round(share * 100)} %`);
  /** [[key, metres, share]], in the fixed order of `keys` or longest first. */
  const parts = (list, total, keys) => (keys || Object.keys(list).sort((a, b) => list[b] - list[a])).filter((key) => list[key] / total > MIN_SHARE).map((key) => [key, list[key], list[key] / total]);

  // What matters most about the route, for the top of its section. Each part fills in when it is known.
  const glance = el('ul', { class: 'rows route-glance' });
  const told = { way: [], ground: [] };
  const drawGlance = (part, rows) => {
    told[part] = rows.filter(Boolean);
    glance.replaceChildren(...told.way, ...told.ground);
    glance.hidden = !glance.childElementCount;
  };
  const goTo = (section, text) => el('button', { type: 'button', class: 'link', onclick: () => app.jump('plan', section) }, text);

  function underfoot() {
    const wait = waiting(app.route.ground, () => app.loadJourney('ground'));
    if (wait) {
      drawGlance('ground', []);
      return bodies.underfoot('', wait);
    }
    const { total, surfaces, kinds, lit, demanding } = app.route.ground.data;
    const feel = groundText(surfaces, total);
    const hard = demanding / total > MIN_SHARE;
    drawGlance('ground', [hard && el('li', {}, goTo('underfoot', `Demanding mountain path: ${formatDistance(demanding)}`))]);
    const shares = parts(surfaces, total, Object.keys(SURFACES));
    const { shown } = app.route.ground;
    return bodies.underfoot(feel,
      el('div', { class: 'share-bar', role: 'img', 'aria-label': shares.map(([key, , share]) => `${SURFACES[key].label} ${percent(share)}`).join(', ') }, shares.map(([key, metres]) => el('i', { style: `flex-grow:${metres};background:${SURFACES[key].color}`, title: `${SURFACES[key].label}, ${formatDistance(metres)}` }))),
      el('ul', { class: 'rows' }, shares.map(([key, metres, share]) => el('li', { class: 'split' },
        el('span', {}, el('i', { class: 'dot', style: `background:${SURFACES[key].color}` }), el('button', { type: 'button', class: 'link', 'aria-pressed': String(shown === key), title: 'Show or hide on the map', onclick: () => app.showSurface(shown === key ? null : key) }, SURFACES[key].label), shown === key && ' (on the map)'),
        el('span', { class: 'dim' }, `${formatDistance(metres)}, ${percent(share)}`)))),
      Object.keys(kinds).length > 0 && el('p', {}, `Ways: ${parts(kinds, total).map(([name, metres]) => `${name} ${formatDistance(metres)}`).join(', ')}.`),
      el('p', {}, lit / total > MIN_SHARE ? `Lit: ${formatDistance(lit)}, ${percent(lit / total)}. The rest is unlit or not recorded.` : 'No lighting is recorded on this route.'),
      hard && el('p', { class: 'error' }, `Demanding mountain path: ${formatDistance(demanding)}.`),
      hint('Choose a surface to see it on the map.'),
      finePrint('From OpenStreetMap, so it can be out of date. It does not know about snow, ice or mud.'));
  }

  // --- Accidents and history on the way ---

  const facts = createWayFacts(app, { button, hint, outside, id: 'route-past' });
  function risks() {
    const { points } = app.route;
    if (points.length > 1 && !points.some((point) => hasSource('accidents', point))) return bodies.risks(calm('only in Finland'), hint('Road accidents are known only in Finland.'));
    const wait = waiting(app.route.risks, () => app.loadJourney('risks'));
    if (wait) return bodies.risks('', wait);
    const { data } = app.route.risks;
    const mode = app.pathMode();
    return bodies.risks(calm(routeRiskText(data.accidents, mode)), ...facts.accidentsOn(data, mode, risks));
  }
  function past() {
    const { points } = app.route;
    if (points.length > 1 && !points.some((point) => hasSource('heritage', point))) return bodies.past(calm('only in Finland'), hint('Old places are known only in Finland.'));
    const wait = waiting(app.route.past, () => app.loadJourney('past'));
    if (wait) return bodies.past('', wait);
    const { data } = app.route.past;
    return bodies.past(data.sites.length ? calm(oldPlacesText(data)) : none(oldPlacesText(data)), ...facts.oldPlacesOn(data, past));
  }

  // --- Weather on the way ---

  const input = el('input', { type: 'datetime-local', id: 'route-start', step: '900' });
  const results = el('div');
  const slider = el('input', { type: 'range', min: '0', step: '1', 'aria-label': 'Start, compared by the hour', oninput: () => app.setRouteStart(compared.list[slider.value].start) });
  const strip = el('div', { class: 'start-strip', 'aria-hidden': 'true' });
  const days = el('div', { class: 'start-days', 'aria-hidden': 'true' });
  const chooser = el('div', { class: 'start-chooser' }, strip, slider, days, el('p', { class: 'chart-keys', 'aria-hidden': 'true' }, ['Good all the way', 'Marginal at worst', 'Poor at worst'].map((name, i) => el('span', {}, el('i', { class: `suit suit-${i}` }), name))));
  const frame = el('div', {}, el('div', { class: 'start-row' }, el('label', { for: 'route-start' }, 'Start'), input), chooser, results);
  input.addEventListener('change', () => {
    const { offset } = app.route.ahead.places[0].forecast;
    const start = Date.parse(`${input.value}Z`) - offset;
    if (Number.isFinite(start)) app.setRouteStart(start);
  });

  const tripHours = () => {
    const { points, elevation } = app.route;
    const up = elevation.state === 'ready' ? climb(elevation.samples.map((s) => s.height)).up : 0;
    return travelHours(routeLength(points), up, ACTIVITIES[app.activity].speed || DEFAULT_SPEED);
  };
  /** The forecasts on the way, with the Kp index, which comes from elsewhere and maybe later. */
  let known = {};
  function placesAhead() {
    const { places } = app.route.ahead;
    const { data } = app.sources.kp;
    if (known.places !== places || known.kp !== data) known = { places, kp: data, list: places.map((place) => ({ ...place, forecast: { ...place.forecast, hours: addKp(place.forecast.hours, data, place) } })) };
    return known.list;
  }
  const nextHour = () => Math.ceil(Date.now() / HOUR) * HOUR;
  /** The chosen start, or the next hour. Never before the forecast begins. */
  const startTime = () => Math.max(app.route.start || nextHour(), app.route.ahead.places[0].forecast.hours[0].t);
  /** "15:40", or with the weekday when it is not the day of `than`. */
  function clock(ms, offset, than = Date.now()) {
    const [day, time] = localText(ms, offset).split('T');
    return day === localText(than, offset).slice(0, 10) ? time : `${new Date(`${day}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${time}`;
  }
  /** How long it is too dark to see without a lamp, in hours. */
  function darkHours(start, hours, point) {
    const count = 60;
    let dark = 0;
    for (let i = 0; i < count; i++) if (!isSunUp(start + ((i + 0.5) / count) * hours * HOUR, point, -6)) dark += hours / count;
    return dark;
  }

  // Comparing all starts takes a moment, so it is done again only when something in it has changed.
  let compared = { list: [] };
  function starts(hours) {
    const { points } = app.route;
    const places = placesAhead();
    const from = nextHour();
    const same = compared.points === points && compared.places === places && compared.hours === hours && compared.limits === limits() && compared.from === from;
    if (!same) compared = { points, places, hours, limits: limits(), from, list: compareStarts(points, places, hours, limits(), from) };
    return compared.list;
  }

  /** "Good all the way", or how much of the way is as bad as it gets, and why. */
  const fitText = ({ level, share, reasons, lamp }) => (level === 0 ? 'Good all the way' : lamp ? 'Good all the way with a lamp' : `${LEVELS[level]} ${share > 0.99 ? 'all the way' : `for ${Math.round(share * 10) * 10 || 10} % of the way`}: ${reasons.join(', ')}`);
  const factsText = ({ rain, wind, end }, dark) => [
    rain != null && (rain < 0.05 ? 'dry' : `${rain.toFixed(1)} mm of rain or snow`),
    wind != null && `wind up to ${wind.toFixed(0)} m/s${end === 'headwind' ? ', against you at the end' : end === 'tailwind' ? ', behind you at the end' : ''}`,
    dark < 0.05 ? 'light all the way' : `${formatHours(dark)} in the dark`,
  ].filter(Boolean).join(', ');

  /** The strip of all starts with its slider. Hidden when there is nothing to compare or the start is later than that. */
  function drawStrip(list, start, offset) {
    chooser.hidden = list.length < 2 || start > list.at(-1).start + HOUR / 2;
    if (chooser.hidden) return;
    const at = list.reduce((best, one, i) => (Math.abs(one.start - start) < Math.abs(list[best].start - start) ? i : best), 0);
    if (strip.shown !== list) {
      strip.shown = list;
      chooser.style.setProperty('--gaps', list.length - 1);
      strip.replaceChildren(...list.map(({ level }) => el('i', { class: `suit-${level}` })));
      days.replaceChildren(...list.flatMap((one, i) => {
        const [day, time] = localText(one.start, offset).split('T');
        const label = time === '00:00' ? new Date(`${day}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) : time === '12:00' && '12';
        return label ? [el('span', { style: `--at:${i}` }, label)] : [];
      }));
      slider.max = String(list.length - 1);
    }
    strip.querySelector('.chosen')?.classList.remove('chosen');
    strip.children[at].classList.add('chosen');
    slider.value = String(at);
    slider.setAttribute('aria-valuetext', `${clock(list[at].start, offset)}, ${fitText(list[at])}`);
  }

  function onway() {
    const wait = waiting(app.route.ahead, () => app.loadJourney('ahead'));
    if (wait) {
      drawGlance('way', []);
      return bodies.onway('', wait);
    }
    const places = placesAhead();
    const { offset, source, timezone } = places[0].forecast;
    const { points } = app.route;
    const { label } = ACTIVITIES[app.activity];
    const hours = tripHours();
    const start = startTime();
    const end = start + hours * HOUR;
    const rows = weatherOnWay(points, places, start, hours, limits());
    const list = starts(hours);
    // Nobody plans a walk for three at night because it rains a little less then.
    const usual = limits().dark ? list : list.filter((one) => { const hour = Number(localText(one.start, offset).slice(11, 13)); return hour >= WAKING[0] && hour <= WAKING[1]; });
    const best = bestStart(usual);
    const options = bestPerDay(usual, (ms) => localText(ms, offset).slice(0, 10)).filter((one) => one.start !== start);
    const span = `the next ${Math.min(COMPARED_HOURS, list.length)} hours${usual === list ? '' : `, from ${WAKING.join(' to ')} o’clock`}`;
    const dark = darkHours(start, hours, points[0]);
    const day = sunTimes(start, points[0]);
    const { ground } = app.route;
    if (document.activeElement !== input) input.value = localText(start, offset);
    input.min = localText(Date.now(), offset);
    input.max = localText(places[0].forecast.hours.at(-1).t, offset);
    drawStrip(list, start, offset);
    results.replaceChildren(...[
      app.route.start && app.route.start < start && hint(`That time has passed. This is for ${clock(start, offset)}.`),
      el('p', { class: 'verdict' }, `Finish about ${clock(end, offset, start)}, after ${formatHours(hours)} without breaks`),
      el('p', {}, dark < 0.05 ? 'Light enough to see all the way.' : `${dark > hours - 0.05 ? 'Dark all the way' : `About ${formatHours(dark)} of it in the dark`}, so bring a lamp.${ground.state === 'ready' && ground.data.lit > 100 ? ` Lighting is recorded on ${formatDistance(ground.data.lit)}.` : ''}`,
        !day.always && ` Sunset ${clock(day.set, offset, start)}.`),
      rows ? el('div', { class: 'hours', tabindex: '0', role: 'region', 'aria-label': 'Weather along the route' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Time', 'At', 'Temp', 'Wind', 'Rain', label].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, rows.map(({ time, at, hour, wind, level, lat, lon }) => el('tr', { onpointerenter: () => app.showRoutePoint({ lat, lon }), onpointerleave: () => app.showRoutePoint(null) },
          el('th', { scope: 'row' }, clock(time, offset, start)), el('td', {}, at ? formatDistance(at) : 'Start'), el('td', {}, formatTemp(hour.temp)),
          el('td', {}, Number.isFinite(hour.wind) ? `${hour.wind.toFixed(0)} m/s${wind && hour.wind >= 3 ? `, ${wind}` : ''}` : '–'),
          el('td', {}, Number.isFinite(hour.rain) ? `${hour.rain.toFixed(1)} mm` : '–'), el('td', { class: `fit-${level}` }, hourText(hour, limits())))))))
        : hint('The hourly forecast does not reach that far. Choose an earlier start.'),
      best?.start === start && el('p', {}, `This is the ${best.bad ? 'least bad' : 'first good'} start in ${span} for ${label.toLowerCase()}.`),
      options.length > 0 && el('h3', {}, `${best.start === start ? 'Best on other days' : 'Best start each day'}${usual === list ? '' : `, from ${WAKING.join(' to ')} o’clock`}`),
      options.length > 0 && el('ul', { class: 'rows' }, options.map((one) => el('li', { class: 'split' },
        el('span', { class: `fit-${one.level}` }, fitText(one)), button(clock(one.start, offset), () => app.setRouteStart(one.start)),
        el('span', { class: 'dim' }, factsText(one, darkHours(one.start, hours, points[0])))))),
      finePrint(`Read at ${places.length === 1 ? 'the middle of the route' : `${places.length} places along the route`}. Times: ${timezone}. Forecast: `, outside(source.url, source.name), '.'),
    ].filter(Boolean));
    // The field stays in the page, so that typing in it is not cut short.
    if (!frame.isConnected) bodies.onway('', frame);
    const now = rows && { start, ...tripFit(rows, hours) };
    const better = now && betterStart(now, best);
    const lower = (text) => text[0].toLowerCase() + text.slice(1);
    bodies.onway.say(now ? `${now.lamp ? 'good with a lamp' : LEVELS[now.level].toLowerCase()} from ${clock(start, offset)}` : '');
    drawGlance('way', [
      now && el('li', {}, goTo('onway', `Start ${clock(start, offset)}, finish about ${clock(end, offset, start)}`), el('span', { class: `fit-${now.level}` }, fitText(now)), el('span', { class: 'dim' }, factsText(now, dark)),
        noteOnGround(rows.map(({ hour }) => hour)) && el('span', { class: 'warn' }, noteOnGround(rows.map(({ hour }) => hour)))),
      better && el('li', { class: 'split' }, el('span', { class: `fit-${better.level}` }, `${now.lamp && !better.lamp ? 'In daylight' : 'Better'} ${clock(better.start, offset)}: ${lower(fitText(better))}`),
        button('Start then', () => app.setRouteStart(better.start), { 'aria-label': `Start then, ${clock(better.start, offset)}` }),
        el('span', { class: 'dim' }, factsText(better, darkHours(better.start, hours, points[0])))),
    ]);
  }

  /** For the trip summary and the report: only what is already known. */
  function lines() {
    const { points, ground, ahead } = app.route;
    if (points.length < 2) return [];
    const list = [];
    if (ground.state === 'ready') list.push(`Underfoot: ${parts(ground.data.surfaces, ground.data.total).map(([key, , share]) => `${SURFACES[key].label.toLowerCase()} ${percent(share)}`).join(', ')}`);
    if (ahead.state === 'ready') {
      const hours = tripHours();
      const start = startTime();
      const { offset } = ahead.places[0].forecast;
      const rows = weatherOnWay(points, placesAhead(), start, hours, limits());
      const range = (key) => rows.map(({ hour }) => hour[key]).filter(Number.isFinite);
      const temps = rows && [...new Set([Math.min(...range('temp')), Math.max(...range('temp'))].map((t) => (Math.round(t) + 0).toFixed(0)))].join(' to ');
      if (rows) list.push(`On the way: start ${clock(start, offset)}, finish about ${clock(start + hours * HOUR, offset)}, ${temps} °C, wind up to ${Math.max(...range('wind')).toFixed(0)} m/s`);
    }
    return list;
  }
  return { renderers: { underfoot, risks, past, onway }, glance, lines, tripHours: () => (app.route.points.length > 1 ? tripHours() : 0) };
}
