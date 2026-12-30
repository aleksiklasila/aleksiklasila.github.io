// The switches at the top of the layer menu: one tap turns the cameras, the temperatures, the rain and so on on or off.
// The usual ones come first. What somebody turns on in the menu joins them, so it can be turned off as easily.
import { DATA_OVERLAYS, STATION_METRICS, TILE_OVERLAYS } from './config.js';
import { hasLayer } from './coverage.js';
import { isSlow } from './live.js';
import { distance, el, formatDistance, within } from './util.js';
import { isFresh, stepsAhead } from './nowcast.js';

export const OVERLAYS = { ...DATA_OVERLAYS, ...TILE_OVERLAYS };
/** Names short enough for a switch, where the label without what is in brackets is not. */
const SHORT = {
  cameras: 'Cameras', traffic: 'Road notices', flow: 'Traffic speed', signs: 'Road signs', maintenance: 'Ploughs', paths: 'Cleared walkways', stops: 'Stops', rentals: 'Bikes and scooters', sports: 'Ski, skate, swim',
  boating: 'Boating warnings', radar: 'Rain', rainWorld: 'Rain, worldwide', rainDay: 'Rain, 24 h', winds: 'Wind', clouds: 'Clouds', daily: 'Satellite, yesterday', places: 'Places', articles: 'Wikipedia', accidents: 'Accidents',
  mytracks: 'My tracks', keptroutes: 'My routes', mapfiles: 'My map files', heritage: 'Old places', warnings: 'Warnings', military: 'Military', rescue: 'Rescue points', lightning: 'Lightning', team: 'Team', airfields: 'Airfields', zones: 'Drone zones', imagery: 'Drone pictures', fires: 'Fires', fireRisk: 'Fire danger',
};
/** Several in one place: the first that knows this area. */
const USUAL = [['cameras'], ['stations', 'grid'], ['radar', 'rainWorld'], ['places'], ['traffic'], ['flow'], ['stops'], ['events'], ['winds'], ['warnings']];
/** On from the start, but often with nothing to show, so they are not offered for that alone. */
const QUIET = ['notes', 'team', 'zones', 'imagery'];
const MOST_USED = 5;

export const shortName = (key, metric = 'air') => (key === 'stations' ? STATION_METRICS[metric].short : SHORT[key] || OVERLAYS[key].label.replace(/ \(.*\)$/, ''));

/** The keys to offer: only what is known in this area. on: a Set of layers, used: those somebody turned on beside the usual ones. */
export function offered(on, used, center, radius) {
  const here = (key) => hasLayer(key, center, radius);
  const usual = USUAL.map((keys) => keys.find(here)).filter(Boolean);
  const others = [...used.filter((key) => OVERLAYS[key]), ...[...on].filter((key) => !QUIET.includes(key))].filter(here);
  return [...new Set([...usual, ...others])];
}
/** The list of those used, with one more. The oldest makes room. */
export const keepUsed = (used, key) => (USUAL.flat().includes(key) || used.includes(key) ? used : [...used, key].slice(-MOST_USED));

/** Layers whose data is a list of things with a place: how many of them are in the area says what a tap would add. */
const COUNTED = ['cameras', 'traffic', 'stops', 'trains', 'ships', 'accidents', 'heritage'];
const number = (count) => count.toLocaleString('en-GB');
const degrees = (value) => `${Math.round(value) || 0}°`;
/**
 * What is there, in a word or two, or '' when nobody has looked yet: "37", "1°", "dry here".
 * now: {temp, wind} at this moment or null; places, events: how many are chosen, or null; warnings: how many hold here, or null
 */
export function factOf(key, sources, { center, radius, metric = 'air', now = null, places = null, events = null, warnings = null, at = Date.now() }) {
  const ready = (name) => (sources[name]?.state === 'ready' ? sources[name].data : null);
  if (COUNTED.includes(key)) return Array.isArray(ready(key)) ? number(within(ready(key), center, radius).length) : '';
  if (key === 'flow') {
    const near = within(ready('flow') || [], center, radius);
    const slow = near.filter(isSlow).length;
    return near.length ? (slow ? `${slow} slow` : 'normal') : '';
  }
  if (key === 'stations') {
    const [near] = within((ready('stations') || []).filter((station) => Number.isFinite(station[metric])), center, radius);
    return near ? { wind: `${Math.round(near.wind)} m/s`, snow: `${Math.round(near.snow)} cm` }[metric] || degrees(near[metric]) : '';
  }
  if (key === 'grid') return Number.isFinite(now?.temp) ? degrees(now.temp) : '';
  if (key === 'winds') return Number.isFinite(now?.wind) ? `${Math.round(now.wind)} m/s` : '';
  if (key === 'radar' || key === 'rainWorld') {
    const [step] = isFresh(ready('nowcast'), at) ? stepsAhead(ready('nowcast'), at) : [];
    return step ? (step.rate > 0 ? 'rain here' : 'dry here') : '';
  }
  const count = { places, events, warnings }[key];
  return count == null ? '' : number(count);
}

const LISTS = ['points', 'warnings', 'faults', 'vehicles', 'stations', 'images'];
/**
 * What a layer that is on says when it draws nothing in the area, or '' when it does or that is not known:
 * "did not load", "none here", "nearest 34 km". Without it the switch would look broken.
 */
export function lackOf(key, sources, { center, radius }) {
  const source = sources[key === 'airfields' ? 'places' : key];
  if (source?.state === 'error') return 'did not load';
  if (source?.state !== 'ready' || !source.data) return '';
  const list = key === 'airfields' ? source.data.airfields : Array.isArray(source.data) ? source.data : LISTS.some((name) => source.data[name]) ? LISTS.flatMap((name) => source.data[name] || []) : null;
  if (!list) return '';
  if (!list.length) return 'none here';
  const away = Math.min(...list.map((item) => (Number.isFinite(item.lat) && Number.isFinite(item.lon) ? distance(center, item) : 0)));
  return away <= radius ? '' : `nearest ${formatDistance(away)}`;
}

/** hooks: {fact(key), lack(key), layers, used, center, radius, metric, isBusy(key), hidden: how many can be shown again, toggle(key), drawn(any on, any hidden)} */
export function createSwitches(root, hooks) {
  let drawn = '';
  const button = (key, props) => el('button', { type: 'button', class: 'switch', 'data-layer': key, ...props });
  return function update() {
    const keys = offered(hooks.layers(), hooks.used(), hooks.center(), hooks.radius()).filter((key) => !hooks.isEmpty(key));
    if (keys.join() !== drawn) {
      drawn = keys.join();
      const focused = root.contains(document.activeElement) && document.activeElement.dataset.layer;
      root.replaceChildren(...keys.map((key) => button(key, { onclick: () => hooks.toggle(key) })));
      if (focused) root.querySelector(`[data-layer="${focused}"]`)?.focus({ preventScroll: true });
    }
    hooks.drawn(hooks.layers().size > 0, hooks.hidden());
    for (const one of root.children) {
      const key = one.dataset.layer;
      const on = hooks.layers().has(key);
      // Outside Finland the worldwide ones stand in for the Finnish ones, under the same name.
      const plain = { grid: 'Temperature', rainWorld: 'Rain' }[key];
      const fact = (on && hooks.lack(key)) || hooks.fact(key);
      one.replaceChildren(...[plain && !keys.includes(key === 'grid' ? 'stations' : 'radar') ? plain : shortName(key, hooks.metric()), fact && el('span', { class: 'fact' }, fact)].filter(Boolean));
      one.classList.toggle('empty', fact === '0' && !on);
      one.setAttribute('aria-pressed', String(on));
      one.classList.toggle('busy', on && hooks.isBusy(key));
    }
  };
}
