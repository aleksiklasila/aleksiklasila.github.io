// Is the ski track groomed, the rink frozen, the water warm? As the cities of the Helsinki region tell it themselves, in
// their service map. Elsewhere in Finland the state is the municipalities' own and not free to use: js/facilities.js tells only where they are.
import { fetchJson, safeUrl } from './util.js';

const DAY = 86400000;
const API = 'https://api.hel.fi/servicemap/v2/unit/';
const SERVICES = { 191: 'ski', 318: 'ski', 406: 'ice', 407: 'ice', 695: 'ice', 235: 'ice', 1083: 'sled', 731: 'swim', 684: 'swim' };
export const SPORTS = {
  ski: { label: 'Ski tracks', many: 'ski tracks', badge: 'Sk' }, ice: { label: 'Ice rinks', many: 'ice rinks', badge: 'Ic' },
  sled: { label: 'Sledding hills', many: 'sledding hills', badge: 'Sl' }, swim: { label: 'Water temperature', many: 'swimming places', badge: 'Wa' },
};
const REACH = 15000;
/** Nobody tells when a track melts as eagerly as when it opens, so what is this old is not taken for the state now. */
const TOLD_DAYS = 14;
const LIVE_DAYS = 2;

/** From Kirkkonummi to Sipoo. */
export const hasSports = ({ lat, lon }) => lat > 59.9 && lat < 60.5 && lon > 23.8 && lon < 25.5;

/** "Oittaa (5km/p+v/ei valaistu)" -> {name: "Oittaa", facts: "5 km, classic and free style, not lit"} */
export function readTrackName(full) {
  const [, name, told] = /^(.*?)\s*(?:\(([^()]*)\)?)?\s*$/.exec(full);
  const inside = told && /km|valais|^\s*[pv](\s*\+\s*v)?\s*$/i.test(told) ? told : '';
  const km = /(\d+(?:[.,]\d+)?)\s*km/i.exec(inside)?.[1];
  const style = inside.split(/[/,;]/).map((part) => part.trim().toLowerCase().replace(/\s/g, '')).map((part) => ({ p: 'classic', v: 'free style', 'p+v': 'classic and free style', 'v+p': 'classic and free style' })[part]).find(Boolean);
  const lit = /ei valais|valaisematon/i.test(inside) ? 'not lit' : /valais/i.test(inside) && 'lit';
  return { name: inside ? name : full.trim(), facts: [km && `${km.replace(',', '.')} km`, style, lit].filter(Boolean).join(', ') };
}

/** units -> [{id, kind, name, facts, lat, lon, distance, state: {text, usable, starting, time}, groomed, water: {text, time}, algae, notice, url}] */
export function normalizeSports({ results = [] }, now = Date.now()) {
  return results.flatMap((unit) => {
    const kind = unit.services?.map((service) => SERVICES[service?.id ?? service]).find(Boolean);
    const [lon, lat] = unit.location?.coordinates || [];
    const full = unit.name?.fi || unit.name?.en;
    if (!kind || !full || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    const all = (unit.observations || []).map((one) => ({ ...one, time: Date.parse(one.time) })).filter((one) => one.time <= now + DAY).sort((a, b) => b.time - a.time);
    const isFresh = (one, days) => now - one.time < days * DAY;
    const words = (one) => one.name?.en || one.name?.fi || String(one.value);
    const told = all.find((one) => one.property.endsWith('_condition'));
    const usable = Boolean(told) && !['unusable', 'unknown', undefined].includes(told.quality);
    const water = all.find((one) => one.property.endsWith('water_temperature') && isFresh(one, typeof one.value === 'number' ? LIVE_DAYS : TOLD_DAYS));
    const algae = all.find((one) => one.property.includes('cyanobacteria') && isFresh(one, TOLD_DAYS / 2));
    const notice = all.find((one) => one.property === 'notice' && one.value?.fi?.trim() && isFresh(one, TOLD_DAYS));
    const groomed = all.find((one) => one.property.endsWith('_maintenance') && one.value === 'maintenance_finished' && isFresh(one, TOLD_DAYS));
    return [{
      id: unit.id, kind, ...(kind === 'ski' ? readTrackName(full) : { name: full, facts: '' }), lat, lon, distance: unit.distance ?? null,
      state: told ? { text: words(told).toLowerCase(), usable: usable && isFresh(told, TOLD_DAYS), starting: ['freezing_started', 'snowmaking'].includes(told.value) && isFresh(told, TOLD_DAYS), time: told.time } : null,
      groomed: groomed?.time ?? null, algae: algae ? words(algae) : '',
      water: water ? { text: typeof water.value === 'number' ? `${water.value.toFixed(1)} °C` : `${String(water.value).replace('-', ' to ')} °C`, time: water.time } : null,
      notice: notice ? notice.value.fi.trim().replace(/\s+/g, ' ') : '', url: safeUrl(unit.www?.fi),
    }];
  }).sort((a, b) => a.distance - b.distance);
}

/** Worth going to look at: one can ski or skate there, or soon can, or the water has been measured. */
export const isOn = ({ state, water }) => Boolean(state?.usable || state?.starting || water);
export const sportWords = ({ state, water, groomed }, when) => [
  state && (state.usable || state.starting) && `${state.text}, reported ${when(state.time)}`, groomed && `groomed ${when(groomed)}`, water && `${water.text}, ${when(water.time)}`,
].filter(Boolean).join(', ');

/** "1 ski track and 12 ice rinks open". Null when nothing is known. */
export function sportsText(items) {
  const count = (kind) => items.filter((item) => item.kind === kind && item.state?.usable).length;
  const parts = ['ski', 'ice', 'sled'].map((kind) => [count(kind), SPORTS[kind].many]).filter(([n]) => n).map(([n, many]) => `${n} ${n === 1 ? many.slice(0, -1) : many}`);
  const water = items.find((item) => item.water);
  if (parts.length) return `${parts.join(', ')} open`;
  return water ? `water ${water.water.text}` : 'none open';
}

/** Null outside the Helsinki region. */
export async function fetchSports(center, radius, signal) {
  if (!hasSports(center)) return null;
  const query = new URLSearchParams({
    service: Object.keys(SERVICES).join(','), lat: center.lat.toFixed(4), lon: center.lon.toFixed(4), distance: Math.max(radius, REACH),
    include: 'observations', only: 'name,location,services,observations,www', page_size: 1000,
  });
  return normalizeSports(await fetchJson(`${API}?${query}`, { signal }));
}
