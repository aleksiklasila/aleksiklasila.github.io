// "Weather for flying" on the Drone tab: can one fly now, when is better, and what the air is like higher up.
import { ACTIVITIES } from './config.js';
import { factorRules, factorTurn, flightFactors, hasAloft, isIcing, nextFlight, whyNot } from './aloft.js';
import { LEVELS, assessHour, describeLimits } from './conditions.js';
import { localText } from './sources.js';
import { compassPoint, el, formatTemp, finePrint } from './util.js';

const HOUR = 3600000;
const AHEAD = 72; // hours looked through for a better time
const MARKS = ['✓', '!', '✕'];

export function createFlightSection(app, bodies, { hint, button, linkButton, outside, pending, allHours, flightRules, mayFly, showZone }) {
  const { limits } = ACTIVITIES.drone;
  let chosen = null; // ms, or null for now
  let byHeight = false; // is the table open
  let asked = null; // the name of the box that is explained

  function flying() {
    const wait = pending('forecast');
    if (wait) return bodies.flying('', wait);
    const { offset, source } = app.sources.forecast.data;
    const { aloft } = app.sources;
    const hours = allHours().slice(0, AHEAD);
    // The first hour of the forecast may still be ahead, but the solar activity of this very moment is known.
    const active = app.sources.kp.data?.find((step) => Date.now() >= step.t && Date.now() < step.t + 3 * 3600000);
    if (active && hours.length) hours[0] = { ...hours[0], kp: active.kp };
    const clock = (ms, than = Date.now()) => {
      const [day, time] = localText(ms, offset).split('T');
      return day === localText(than, offset).slice(0, 10) ? time : `${new Date(`${day}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${time}`;
    };
    const hour = hours.find((one) => one.t === chosen) || hours[0];
    const isNow = hour === hours[0];
    const { level, reasons } = assessHour(hour, limits);
    const next = nextFlight(hours, limits);
    const pick = (t) => {
      chosen = t;
      flying();
      bodies.flying.body.querySelector('.fly-hours [aria-pressed="true"]')?.focus({ preventScroll: true });
    };
    // Those in the dark are left out, as nobody may choose them.
    const shown = hours.filter((one, i) => !i || one === hour || one.isLight);
    const cell = (one, i) => {
      const how = assessHour(one, limits).level;
      const [day, time] = localText(one.t, offset).split('T');
      const newDay = i > 0 && day !== localText(shown[i - 1].t, offset).slice(0, 10);
      return el('li', { class: newDay ? 'new-day' : null }, el('button', { type: 'button', 'aria-pressed': String(one === hour), onclick: () => pick(one.t) },
        el('span', { class: 'at' }, !i ? 'Now' : newDay ? clock(one.t) : time), el('i', { class: `fit-${how}`, role: 'img', 'aria-label': LEVELS[how] }), el('span', {}, Number.isFinite(one.wind120 ?? one.wind) ? `${(one.wind120 ?? one.wind).toFixed(0)} m/s` : '–')));
    };
    const row = (height, wind, from, temp, ice) => el('tr', {}, el('th', { scope: 'row' }, height),
      el('td', { class: ice || wind > limits.wind120 ? 'fit-2' : null }, Number.isFinite(wind) ? `${wind.toFixed(0)} m/s` : '–'),
      el('td', {}, Number.isFinite(from) ? compassPoint(from) : '–'), el('td', {}, formatTemp(temp), ice && ', icing'));
    const levels = hour.levels || [];
    const explain = (name) => { asked = name === asked ? null : name; flying(); bodies.flying.body.querySelector(`[data-factor="${name}"]`)?.focus({ preventScroll: true }); bodies.flying.body.querySelector('.factor-why:not(:empty)')?.scrollIntoView({ block: 'nearest' }); };
    /** What the limit is, and when it turns. */
    const why = ({ name, level: how } = {}) => {
      if (!name) return null;
      const { from, until, level: then } = how === null ? {} : factorTurn(hours, hour, limits, name);
      return [el('b', {}, `${name}. `), factorRules(limits)[name], from ? ` ${how ? 'Good again from' : `${LEVELS[then]} from`} ${clock(from)}.` : until && until > hour.t + HOUR ? ` ${how ? 'No better' : 'Good'} until at least ${clock(until)}.` : ''];
    };
    const factors = flightFactors(hour, limits);
    const better = next && !(isNow && next.from <= hour.t && next.level === level);
    const strip = () => bodies.flying.body.querySelector('.fly-hours');
    const swiped = strip()?.scrollLeft;
    // Good weather is no answer where one may not fly at all.
    const zone = mayFly();
    const stop = zone?.level === 2;
    bodies.flying(stop ? zone.title.replace(/ here$/, '').toLowerCase() : `${LEVELS[assessHour(hours[0], limits).level].toLowerCase()} now`,
      stop && el('p', { class: 'verdict fly-verdict fit-2' }, zone.title),
      stop && el('p', { class: 'fly-why' }, `${zone.detail}. `, linkButton('See the zone', () => showZone(zone.zone))),
      el('p', { class: `verdict ${stop ? '' : 'fly-verdict '}fit-${level}` }, `${LEVELS[level]} ${level > 1 ? '' : 'weather '}for flying ${isNow ? 'now' : clock(hour.t)}`),
      level > 0 && el('p', { class: 'fly-why' }, `${whyNot(reasons)}.`),
      next ? better && next.from !== hour.t && el('p', { class: 'flight-next' }, `Longest ${next.level ? 'marginal' : 'good'} time within ${Math.round(hours.length / 24)} days: `, linkButton(`${clock(next.from)} to ${clock(next.to, next.from)}`, () => pick(next.from)))
        : el('p', {}, `Poor all through the next ${hours.length} hours.`),
      flightRules(),
      el('div', { class: 'strip fly-hours', role: 'group', 'aria-label': 'Hours to choose from, with the wind higher up' }, el('ol', {}, shown.map(cell))),
      el('ul', { class: 'factors' }, factors.map((one) => el('li', { class: one.level ? `is-${one.level}` : null }, el('button', { type: 'button', 'data-factor': one.name, 'aria-expanded': String(one.name === asked), onclick: () => explain(one.name) },
        el('span', { class: 'dim' }, one.name), el('b', {}, one.value), one.level !== null && el('i', { class: `fit-${one.level}`, role: 'img', 'aria-label': LEVELS[one.level] }, MARKS[one.level]))))),
      el('p', { class: 'strip-hour factor-why', 'aria-live': 'polite' }, why(factors.find(({ name }) => name === asked))),
      hasAloft(app.center) && el('details', { class: 'fold-out', open: byHeight, ontoggle: (event) => { byHeight = event.target.open; } }, el('summary', {}, 'Wind by height'), el('div', { class: 'hours' }, el('table', {}, el('caption', { class: 'unseen' }, 'Wind and temperature by height above the ground'),
        el('thead', {}, el('tr', {}, ['Height', 'Wind', 'From', 'Temp'].map((name) => el('th', { scope: 'col' }, name)))),
        el('tbody', {}, levels.toReversed().map((one) => row(`${one.height} m`, one.wind, one.from, one.temp, isIcing(one))),
          !levels.length && Number.isFinite(hour.wind120) && row('120 m', hour.wind120, null, null), row('10 m', hour.wind, hour.from, hour.temp))))),
      aloft.state === 'loading' && hint('Loading the air higher up…'),
      aloft.state === 'error' && el('p', { class: 'error' }, `The air higher up did not load: ${aloft.error}. `, button('Try again', () => app.load('aloft'))),
      aloft.state === 'ready' && !hasAloft(app.center) && hint('Wind by height is known for the Nordic countries only.'),
      el('div', { class: 'actions' }, button('Hour by hour', () => { app.setActivity('drone'); app.jump('weather', 'conditions'); })),
      hint('Your drone’s own limits come first.'),
      finePrint(`Rule of thumb: ${describeLimits(limits)}. Forecast: `, outside(source.url, source.name), levels.length > 0 && ', and higher up the Harmonie model of the Finnish Meteorological Institute', '. Buildings, trees and hills make gusts it does not know about.'));
    if (swiped !== undefined) strip().scrollLeft = swiped;
    // Chosen by the button for the longest time, it can be out of sight.
    const on = strip().querySelector('[aria-pressed="true"]').parentNode;
    if (chosen !== null && (on.offsetLeft < strip().scrollLeft || on.offsetLeft + on.offsetWidth > strip().scrollLeft + strip().clientWidth)) strip().scrollLeft = on.offsetLeft - 60;
  }
  return { renderers: { flying }, uses: { aloft: ['flying', 'conditions', 'glance'], forecast: ['flying'], kp: ['flying'], places: ['flying'], protected: ['flying'], military: ['flying'], zones: ['flying', 'drone', 'glance'] } };
}
