// Car charging in Finland with what is free right now, from Digitraffic, where every public operator has to report.
// The files are large (42 MB once unpacked), so charging-worker.js reads them and hands over only what is asked for.
import { boxAround, finnishOffset, inFinland } from './util.js';

const text = (value, longest) => String(value ?? '').trim().slice(0, longest);

/** Pins and lists of an area look this far, in metres, so that a small area is not left without. */
export const CHARGING_REACH = 30000;
export const POWERS = { 0: 'Any power', 50: '50 kW or more', 150: '150 kW or more' };
const FAST = 50;
const PLUGS = { IEC_62196_T2: 'Type 2', IEC_62196_T2_COMBO: 'CCS', CHADEMO: 'CHAdeMO', DOMESTIC_F: 'household socket', MCS: 'MCS for lorries' };
/** F free, B busy, X out of order, ? not known. */
const STATES = { AVAILABLE: 'F', CHARGING: 'B', RESERVED: 'B', BLOCKED: 'B', OUTOFORDER: 'X', INOPERATIVE: 'X' };
const STALE = 30 * 86400000; // an operator that has said nothing for so long is not to be trusted
const DAYS = { MONDAY: 'Mo', TUESDAY: 'Tu', WEDNESDAY: 'We', THURSDAY: 'Th', FRIDAY: 'Fr', SATURDAY: 'Sa', SUNDAY: 'Su' };
const DAY_KEYS = Object.values(DAYS);

// --- For the worker: from the service's files to something a hundredth of the size ---

/** The hours in OpenStreetMap's notation, which facts.js reads. */
function hoursOf({ openingTimes, chargingWhenClosed }) {
  if (openingTimes?.twentyFourSeven || chargingWhenClosed) return '24/7';
  const times = new Map();
  for (const { weekday, periodBegin, periodEnd } of openingTimes?.regularHours || []) {
    if (!DAYS[weekday] || !periodBegin || !periodEnd) continue;
    const span = `${periodBegin}-${periodEnd}`;
    times.set(span, [...(times.get(span) || []), DAYS[weekday]]);
  }
  return [...times].map(([span, days]) => `${days.join(',')} ${span}`).join('; ');
}

/** Operators leave their own trial units among the rest. */
const TRIAL = /\b(demo|test|testing|testi)\b/i;
/** Named after the device it came with, not after a place. */
const UNNAMED = /\bvirta\b.*\bstock$|^(icu )?eve\b.*\bstock$/i;

/** GeoJSON features -> [{id, name, operator, lat, lon, street, hours, phone, groups: [{plugs, kw, tariffs, ids}]}] */
export function compactSites(features) {
  return features.flatMap(({ geometry, properties: p }) => {
    const [lon, lat] = geometry?.coordinates || [];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || TRIAL.test(p.name || '')) return [];
    const groups = new Map();
    for (const { id, connectors = [] } of p.evses || []) {
      const plugs = [...new Set(connectors.map((c) => PLUGS[c.standard] || 'other plug'))].sort().join(' or ');
      const kw = Math.round(Math.max(0, ...connectors.map((c) => c.maxElectricPower || 0)) / 1000);
      const tariffs = [...new Set(connectors.flatMap((c) => c.tariffIds || []))];
      const key = [plugs, kw, ...tariffs].join('|');
      if (!groups.has(key)) groups.set(key, { plugs, kw, tariffs, ids: [] });
      groups.get(key).ids.push(id);
    }
    if (!groups.size) return [];
    return [{
      id: p.id, name: UNNAMED.test(p.name || '') ? '' : text(p.name, 80).replace(/^(.+), Finland$/, `${text(p.operator?.details?.name, 60)} $1`.trim()), operator: text(p.operator?.details?.name, 60), lat, lon, street: text([p.address?.street, p.address?.city].filter(Boolean).join(', '), 100),
      hours: hoursOf(p), phone: text(p.helpPhone, 30), groups: [...groups.values()].sort((a, b) => b.kw - a.kw),
    }];
  });
}

/** Prices with VAT. -> {id: {adHoc, parts: [{kind, price, from, to, days, after}]}}; `after` in seconds. */
export function compactTariffs(tariffs) {
  const kinds = { ENERGY: 'energy', FLAT: 'start', TIME: 'time', PARKING_TIME: 'time', CONGESTION_TIME: 'time' };
  return Object.fromEntries(tariffs.filter((tariff) => tariff.currency === 'EUR').map((tariff) => [tariff.id, {
    adHoc: tariff.type === 'AD_HOC_PAYMENT',
    parts: (tariff.elements || []).flatMap(({ priceComponents = [], restrictions: r }) => priceComponents.filter((c) => kinds[c.type]).map((c) => ({
      kind: kinds[c.type], price: c.price * (tariff.taxIncluded === 'NO' ? 1 + (c.vat || 0) / 100 : 1),
      from: r?.startTime, to: r?.endTime, days: r?.dayOfWeek?.map((day) => DAYS[day]), after: r?.minDuration || 0,
    }))),
  }]));
}

/** Notes what has changed. known: Map of id -> {state, time}. */
export function noteStatuses(known, statuses) {
  for (const { evseId, status, lastUpdatedAt, modifiedAt } of statuses) known.set(evseId, { state: STATES[status] || '?', time: Date.parse(lastUpdatedAt || modifiedAt) });
}

const euros = (price) => `${price.toFixed(2)} €`;
/** What charging costs for somebody who starts now, or null when it is not told. */
export function priceOf(tariff, now = Date.now()) {
  const local = new Date(now + finnishOffset(Math.floor(now / 1000) * 1000));
  const clock = local.toISOString().slice(11, 16);
  const today = DAY_KEYS[(local.getUTCDay() + 6) % 7];
  const holds = ({ from, to, days }) => (!days?.length || days.includes(today)) && (!from || !to || (from < to ? clock >= from && clock <= to : clock >= from || clock < to));
  const parts = (tariff?.parts || []).filter(holds);
  const first = (kind) => parts.find((part) => part.kind === kind && !part.after && part.price > 0)?.price;
  const [energy, start, time] = [first('energy'), first('start'), first('time')];
  const later = parts.filter((part) => part.kind === 'time' && part.after && part.price > 0).sort((a, b) => a.after - b.after)[0];
  // Nothing but zeros is no promise that it is free of charge.
  if (!energy && !start && !time) return null;
  const wait = later && (later.after < 7200 ? `${Math.round(later.after / 60)} min` : `${Math.round(later.after / 360) / 10} h`);
  return { energy: energy || null, text: [energy && `${euros(energy)}/kWh`, start && `${euros(start)} to start`, time && `${euros(time)}/h`, later && `${euros(later.price)}/h more after ${wait}`].filter(Boolean).join(', ') };
}

/** A site as the page gets it: with the state of each point and today's prices in place of ids. */
export function viewSite({ groups, ...site }, known, tariffs, now = Date.now()) {
  return { ...site, groups: groups.map(({ plugs, kw, tariffs: ids, ids: points }) => {
    // Without a contract is what everybody can pay.
    const told = ids.map((id) => tariffs[id]).filter(Boolean);
    return { plugs, kw, price: priceOf(told.find((tariff) => tariff.adHoc) || told[0], now), states: points.map((id) => { const one = known.get(id); return one && now - one.time < STALE ? one.state : '?'; }).join('') };
  }) };
}
export const inBoxes = (boxes, { lat, lon }) => boxes.some((box) => lat >= box.south && lat <= box.north && lon >= box.west && lon <= box.east);

// --- For the page ---

const count = (states, letter) => states.split(letter).length - 1;
/** "3 of 4 free", as {open, text}; open is null when nobody knows. */
export function liveText(states) {
  const [free, busy, broken] = ['F', 'B', 'X'].map((letter) => count(states, letter));
  const works = free + busy;
  if (!works) return broken ? { open: false, text: 'Out of order' } : { open: null, text: 'Not known whether it is free' };
  const more = [broken && `${broken} out of order`, count(states, '?') && `${count(states, '?')} not known`].filter(Boolean).join(', ');
  return { open: free > 0, text: `${free ? `${free} of ${works} free now` : works === 1 ? 'In use now' : `All ${works} in use now`}${more ? `, ${more}` : ''}` };
}

/** A site as one of the places, counting only points of at least `least` kW; null when it has none. */
export function toPlace(site, least = 0) {
  const groups = site.groups.filter((group) => group.kw >= least);
  if (!groups.length) return null;
  const states = groups.map((group) => group.states).join('');
  const live = liveText(states);
  const prices = groups.map((group) => group.price?.energy).filter(Boolean);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return {
    id: `charging/${site.id}`, lat: site.lat, lon: site.lon, category: 'charging', service: true, kind: 'Charging station', name: site.name || site.operator, hours: site.hours, phone: site.phone,
    kw: groups[0].kw, live, shut: live.text === 'Out of order',
    offer: [`${groups[0].kw} kW`, prices.length && (high - low < 0.005 ? `${euros(low)}/kWh` : `${low.toFixed(2)}–${euros(high)}/kWh`)].filter(Boolean).join(', '),
    points: groups.map((group) => `${group.states.length} × ${group.plugs}, ${group.kw} kW${group.price ? `, ${group.price.text}` : ''}${groups.length > 1 && live.open !== null ? `: ${liveText(group.states).text.toLowerCase()}` : ''}`),
    facts: [site.operator && site.operator !== site.name && `Run by ${site.operator}`, site.street].filter(Boolean),
  };
}

/** For a trip by car: fast ones when there are enough of them, as nobody waits hours at a school's socket. */
export function forTrip(sites) {
  const all = sites.map((site) => toPlace(site)).filter((place) => !place.shut);
  const fast = sites.map((site) => toPlace(site, FAST)).filter((place) => place && !place.shut);
  return fast.length >= 3 ? fast : all;
}

let worker = null;
let asked = 0;
const waiting = new Map();
function ask(boxes, signal) {
  if (!worker) {
    worker = new Worker(new URL('./charging-worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => { waiting.get(data.id)?.(data); });
    // The script did not load, so a new one is needed next time.
    worker.addEventListener('error', () => { worker = null; for (const answer of waiting.values()) answer({ error: 'the reader did not start' }); });
  }
  return new Promise((resolve, reject) => {
    const id = ++asked;
    const done = (then) => (value) => { waiting.delete(id); then(value); };
    waiting.set(id, ({ error, ...answer }) => (error ? done(reject)(new Error(error)) : done(resolve)(answer)));
    signal?.addEventListener('abort', () => done(reject)(signal.reason), { once: true });
    worker.postMessage({ id, boxes });
  });
}
/** -> {sites, read: ms, noStatus?: why}, nothing outside Finland. */
export const fetchCharging = async (center, radius, signal) => (inFinland(center) ? ask([boxAround(center, Math.max(radius, CHARGING_REACH))], signal) : { sites: [], abroad: true });
export const chargingIn = (boxes, signal) => ask(boxes, signal);
