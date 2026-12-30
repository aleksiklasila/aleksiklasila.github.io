// "What is on the screen" as a plain link: everything is in the part of the address after #, which
// browsers do not send to any server. app.js applies what readShare() returns.
import { NOTE_KINDS } from './config.js';
import { MAX_TEXT, cleanNote, newId } from './log.js';
import { decodeRoute, encodeRoute, simplifyRoute } from './route.js';
import { packPlan, unpackPlan } from './trip-plan.js';
import { validPoint } from './util.js';

const MAX_ROUTE_POINTS = 150;
const BRIEF_ROUTE_POINTS = 40;
const MAX_NOTES = 50;

const toBase64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64 = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0)));

/** The extras that go after the address's own state. Leaves out whatever is not set. */
export function writeShare({ view, tab, section, hidden, day, name, categories, filters, camera, image, scene, compare, route, notes, plan, brief = false }) {
  const params = {
    v: view?.map((value) => value.toFixed(4)).join(','), o: tab, s: section, h: hidden && '1', d: day, w: name, k: categories?.join(','), f: filters?.join(','),
    cam: camera?.preset, ct: camera?.time && Math.round(camera.time / 60000), i: image, sat: scene, x: compare,
    p: route?.length > 1 && encodeRoute(simplifyRoute(route, brief ? BRIEF_ROUTE_POINTS : MAX_ROUTE_POINTS)),
    t: plan && toBase64(JSON.stringify(packPlan(plan))),
    n: notes?.length > 0 && toBase64(JSON.stringify(notes.slice(0, MAX_NOTES).map(({ lat, lon, kind, text }) => [Number(lat.toFixed(5)), Number(lon.toFixed(5)), kind, text]))),
  };
  return Object.entries(params).filter(([, value]) => value != null && value !== false && value !== '').map(([key, value]) => `&${key}=${encodeURIComponent(value)}`).join('');
}

function readNotes(text) {
  try {
    return JSON.parse(fromBase64(text)).slice(0, MAX_NOTES).map(([lat, lon, kind, words]) => cleanNote({ id: newId(), lat, lon, kind, text: String(words ?? '').slice(0, MAX_TEXT), at: Date.now() })).filter(Boolean);
  } catch {
    return [];
  }
}

function readPlan(text) {
  try {
    return unpackPlan(JSON.parse(fromBase64(text)));
  } catch {
    return null;
  }
}

/** Anybody can write a link, so only well-formed values come out. */
export function readShare(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const like = (key, pattern) => (pattern.test(params.get(key) || '') ? params.get(key) : null);
  const [south, west, north, east] = (params.get('v') || '').split(',').map(Number);
  const word = /^[\w-]{1,80}$/;
  const [, at, other] = (params.get('x') || '').match(/^(\d{1,2})\.([\w-]{1,80})$/) || [];
  return {
    view: validPoint(south, west) && validPoint(north, east) && south < north && west < east ? [[south, west], [north, east]] : null,
    tab: like('o', word), section: like('s', word) === 'outlook' ? 'conditions' : like('s', word), // its name in links from before 2027
    hidden: params.get('h') === '1', day: like('d', /^\d{4}-\d\d-\d\d$/), name: (params.get('w') || '').trim().slice(0, 60) || null,
    categories: params.has('k') ? params.get('k').split(',') : null, filters: (params.get('f') || '').split(',').filter(Boolean),
    camera: like('cam', /^(C\d{4,12}|CT\d{4,12}\/P\d{4,12})$/) && { preset: params.get('cam'), time: Number(like('ct', /^\d{7,9}$/) || 0) * 60000 },
    image: like('i', word), scene: like('sat', word), compare: other ? { right: other, at: Number(at) / 100 } : null,
    route: decodeRoute(params.get('p') || ''), plan: params.has('t') ? readPlan(params.get('t')) : null, notes: params.has('n') ? readNotes(params.get('n')) : [],
  };
}

/** What a note is called: its first line, or what kind it is. */
export const noteName = ({ text, kind }) => text?.trim().split('\n')[0].slice(0, 60) || NOTE_KINDS[kind].label;
export const noteOwner = (note) => (note.fromLink ? 'From the link' : note.shared ? `Team, by ${note.name}` : 'Only you');
