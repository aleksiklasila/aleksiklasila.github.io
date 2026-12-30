// What a team shares: messages, notes and routes. Everybody keeps a full copy. For each id the newest
// version wins, so copies that were apart end up the same whatever order things arrive in.
import { NOTE_KINDS, RADII_KM } from './config.js';
import { validPoint } from './util.js';

const KEEP = { msg: 500, note: 300, route: 40 };
export const MAX_TEXT = 2000;
const DAY_MS = 86400000;

const isId = (value) => typeof value === 'string' && /^[\w-]{1,60}$/.test(value);
export const tidyName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 24) : '');
const text = (value, max = MAX_TEXT) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');

/** A note the way it is kept, or null when it is not one. Also used for notes from files. */
/** `fixes`: on how many visits its place was measured, when it was. */
export function cleanNote(raw) {
  if (!raw || !isId(raw.id) || !validPoint(raw.lat, raw.lon) || !Number.isFinite(raw.at)) return null;
  return { id: raw.id, lat: raw.lat, lon: raw.lon, kind: Object.hasOwn(NOTE_KINDS, raw.kind) ? raw.kind : 'note', text: text(raw.text), at: raw.at, ...(Number.isInteger(raw.fixes) && raw.fixes > 0 && raw.fixes < 1000 && { fixes: raw.fixes }) };
}

/** Copies only what is known and well-formed; anything else from another browser is dropped. */
export function cleanItem(raw, now = Date.now()) {
  if (!raw || !isId(raw.id) || !isId(raw.from) || !Object.hasOwn(KEEP, raw.type)) return null;
  // A time far ahead would win over every later change.
  if (!Number.isFinite(raw.at) || raw.at < 0 || raw.at > now + DAY_MS) return null;
  const item = { id: raw.id, type: raw.type, from: raw.from, name: tidyName(raw.name) || 'Guest', at: raw.at };
  if (raw.gone === true && raw.type !== 'msg') return { ...item, gone: true };
  if (raw.type === 'note') {
    const note = cleanNote(raw);
    return note && { ...note, ...item };
  }
  if (raw.type === 'route') {
    const path = typeof raw.path === 'string' && raw.path.length <= 8000 ? raw.path : '';
    return path ? { ...item, title: text(raw.title, 80), path } : null;
  }
  const area = raw.area && validPoint(raw.area.lat, raw.area.lon) && RADII_KM.includes(raw.area.radius / 1000)
    ? { lat: raw.area.lat, lon: raw.area.lon, radius: raw.area.radius } : null;
  const body = text(raw.text);
  return body ? { ...item, text: body, ...(area && { area }), ...(raw.help === true && { help: true }), ...(isId(raw.ask) && { ask: raw.ask }) } : null;
}

/** Two letters for a pin. Guests have a number, and only that tells them apart. */
export const initials = (name) => /^Guest (\d+)$/.exec(name)?.[1] || [...name].slice(0, 2).join('');

const ASK_LASTS = 30 * 60000;
/** The newest message that asks `id` where they are, or null. */
export const lastAsk = (messages, id, now = Date.now()) => messages.findLast((item) => item.ask === id && now - item.at < ASK_LASTS) || null;

export const OK_NOW = 'I am OK now';
const HELP_LASTS = 6 * 3600000;
/** The calls for help that nobody has taken back: the newest of each person, unless they said later that they are OK. */
export function openCalls(messages, now = Date.now()) {
  const calls = new Map();
  for (const item of messages) {
    if (item.help) calls.set(item.from, item);
    else if (item.text === OK_NOW) calls.delete(item.from);
  }
  return [...calls.values()].filter((item) => now - item.at < HELP_LASTS);
}

const newer = (a, b) => a.at > b.at || (a.at === b.at && JSON.stringify(a) > JSON.stringify(b));

export class TeamLog {
  constructor(items = []) {
    this.items = new Map();
    this.merge(items);
  }

  /** Returns the items that were new or changed something. */
  merge(list) {
    if (!Array.isArray(list)) return [];
    const changed = [];
    for (const raw of list.slice(0, 2000)) {
      const item = cleanItem(raw);
      const old = item && this.items.get(item.id);
      if (!item || (old && (old.type !== item.type || !newer(item, old)))) continue;
      this.items.set(item.id, item);
      changed.push(item);
    }
    if (changed.length) this.trim();
    return changed;
  }

  trim() {
    const kept = Object.entries(KEEP).flatMap(([type, count]) => this.sorted(type).slice(-count));
    this.items = new Map(kept.map((item) => [item.id, item]));
  }

  sorted(type) {
    return [...this.items.values()].filter((item) => item.type === type).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  }

  all() { return [...this.items.values()]; }
  list(type) { return this.sorted(type).filter((item) => !item.gone); }

  /** A time later than everything here, even when the clocks differ. */
  stamp() { return this.all().reduce((latest, item) => Math.max(latest, item.at + 1), Date.now()); }
}
