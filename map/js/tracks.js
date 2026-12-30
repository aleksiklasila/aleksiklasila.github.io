// Recording where you went: the track itself, how far and how long it was, and the tracks kept in this browser.
import { watchPosition } from './position.js';
import { decodeRoute, encodeRoute, formatHours, tracksToGpx } from './route.js';
import { distance, el, formatClock, formatDistance, store } from './util.js';

const MAX_ERROR = 50; // metres; positions less accurate than this are left out
const STEP = 8; // metres to move before a point is added, or standing still would add up to kilometres
const MAX_STEP = 30;
const GAP_MS = 60000;
const GAP = 100; // metres. Moving this far without a position means that nobody knows the way in between.
const RESTING = 0.8 / 3.6; // m/s, slower than this is a break
const TOO_FAST = 70; // m/s, a jump of the position
const SAVE_MS = 10000;

/** parts: [[{lat, lon, time}]], one for every stretch without a gap. */
export function createRecording(parts = []) {
  let last = null; // the latest usable position, also when it was too near to add
  let metres = 0;
  let moving = 0;
  const count = (a, b) => {
    const far = distance(a, b);
    metres += far;
    if (far / ((b.time - a.time) / 1000) >= RESTING) moving += b.time - a.time;
  };
  parts.forEach((part) => part.slice(1).forEach((point, i) => count(part[i], point)));
  last = parts.at(-1)?.at(-1) || null;

  return {
    parts,
    get metres() { return metres; },
    /** Milliseconds on the move. */
    get moving() { return moving; },
    get gaps() { return Math.max(0, parts.length - 1); },
    /** Returns whether the position became a new point. */
    add({ lat, lon, accuracy = 0, time }) {
      if (accuracy > MAX_ERROR || (last && time <= last.time)) return false;
      const point = { lat, lon, time };
      const before = parts.at(-1)?.at(-1);
      if (!before) { parts.push([point]); last = point; return true; }
      const far = distance(before, point);
      if (time - last.time > GAP_MS && far > GAP) {
        parts.push([point]);
      } else {
        if (far / ((time - before.time) / 1000) > TOO_FAST) return false;
        last = point;
        if (far < Math.min(MAX_STEP, Math.max(STEP, accuracy))) return false;
        parts.at(-1).push(point);
        count(before, point);
      }
      last = point;
      return true;
    },
  };
}

/** For storing: positions as short text, and seconds since the start. */
export const packTrack = ({ id, name, parts }) => ({
  id, name, start: parts[0][0].time,
  parts: parts.map((part) => ({ path: encodeRoute(part), times: part.map((point) => Math.round((point.time - parts[0][0].time) / 1000)) })),
});
/** Null when it is not a track. */
export function unpackTrack(data) {
  if (!data || typeof data.id !== 'string' || !Number.isFinite(data.start) || !Array.isArray(data.parts)) return null;
  const parts = data.parts.map((part) => {
    const points = decodeRoute(String(part?.path || ''));
    return Array.isArray(part?.times) && part.times.length === points.length && part.times.every(Number.isFinite) ? points.map((point, i) => ({ ...point, time: data.start + part.times[i] * 1000 })) : [];
  }).filter((part) => part.length);
  if (!parts.some((part) => part.length > 1)) return null;
  const { metres, moving, gaps } = createRecording(parts);
  return { id: data.id.slice(0, 40), name: String(data.name || 'Track').slice(0, 80), start: parts[0][0].time, end: parts.at(-1).at(-1).time, parts, metres, moving, gaps };
}
/** What is left of a track between two of its points, counted through all parts. Null when that is no track. */
export function cutTrack(track, from, to) {
  let at = 0;
  const parts = track.parts.map((part) => part.filter(() => { at += 1; return at - 1 >= from && at - 1 <= to; })).filter((part) => part.length);
  if (!parts.some((part) => part.length > 1)) return null;
  const { metres, moving, gaps } = createRecording(parts);
  return { id: track.id, name: track.name, start: parts[0][0].time, end: parts.at(-1).at(-1).time, parts, metres, moving, gaps };
}
/** "December: 3 tracks, 24 km. This year: 12 tracks, 140 km", as far as there is something to add up. */
export function trackTotals(list, now = Date.now()) {
  const month = (ms) => new Date(ms).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const sum = (tracks) => `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}, ${formatDistance(tracks.reduce((all, { metres }) => all + metres, 0))}`;
  const [name, year] = month(now).split(' ');
  const thisYear = list.filter(({ start }) => month(start).endsWith(year));
  const thisMonth = thisYear.filter(({ start }) => month(start) === month(now));
  if (thisYear.length < 2) return '';
  return [thisMonth.length > 0 && `${name}: ${sum(thisMonth)}.`, thisMonth.length < thisYear.length && `This year: ${sum(thisYear)}.`].filter(Boolean).join(' ');
}
export const trackGpx = (track) => tracksToGpx(track.parts, track.name);

/** "2.3 km in 34 min, 4.1 km/h on the move" */
export function trackFacts({ metres, moving, start, end }) {
  const speed = moving ? metres / 1000 / (moving / 3600000) : 0;
  return `${formatDistance(metres)} in ${formatHours((end - start) / 3600000)}${speed ? `, ${end - start - moving > 90000 ? `${formatHours(moving / 3600000)} of it on the move` : 'on the move'} at ${speed.toFixed(1)} km/h` : ''}`;
}

/** hooks: draw(parts), moved(place), changed(), stored() when the list is another one, title() -> name for a new track, say(message). */
export function createRecorder({ bar, hooks }) {
  let list = store.get('tracks', []).map(unpackTrack).filter(Boolean);
  let unwatch = null;
  let recording = null;
  let began = 0;
  let savedAt = 0;
  let clock = null;
  let latest = null;

  const main = el('b', { class: 'track-main' });
  const state = el('span', { class: 'hint', role: 'status' });
  bar.append(el('i', { class: 'track-light' }), main, state, el('button', { type: 'button', class: 'btn', onclick: finish }, 'Finish'));

  const unfinished = () => unpackTrack(store.get('track', null));
  const keep = () => {
    const kept = store.set('tracks', list.map(packTrack));
    if (kept) hooks.stored?.();
    return kept;
  };

  function save() {
    if (!recording?.parts.length) return;
    savedAt = Date.now();
    if (!store.set('track', packTrack({ id: String(began), name: hooks.title(), parts: recording.parts }))) state.textContent = 'This browser has no room to save the track. Export or delete older ones.';
  }
  function draw() {
    if (!unwatch) return;
    main.textContent = `Recording: ${formatDistance(recording.metres)}, ${formatHours((Date.now() - began) / 3600000)}`;
    const old = !latest || Date.now() - latest.time > GAP_MS;
    state.textContent = old ? 'Waiting for your position…' : latest.accuracy > MAX_ERROR ? `Your position is only accurate to ${formatDistance(latest.accuracy)}, too little to record.` : '';
  }
  function moved(place) {
    latest = place;
    if (recording.add(place)) {
      hooks.draw(recording.parts);
      if (Date.now() - savedAt > SAVE_MS) save();
    }
    hooks.moved(place);
    draw();
  }
  function start(parts = []) {
    if (unwatch) return;
    recording = createRecording(parts);
    began = parts[0]?.[0].time || Date.now();
    latest = null;
    savedAt = 0;
    unwatch = watchPosition({ place: moved, failed(message) { halt(); hooks.say(message); } });
    if (!unwatch) { recording = null; return; }
    store.tab.set('recording', '1');
    bar.hidden = false;
    clock = setInterval(draw, 5000);
    hooks.draw(parts);
    hooks.changed();
    draw();
  }
  /** Stops without finishing: what there is stays as an unfinished track. */
  function halt() {
    save();
    unwatch?.();
    unwatch = recording = null;
    clearInterval(clock);
    store.tab.set('recording', null);
    bar.hidden = true;
    hooks.draw([]);
    hooks.changed();
  }
  function finish() {
    if (unwatch) halt();
    const track = unfinished();
    if (!track) {
      store.set('track', null);
      hooks.changed();
      return hooks.say('Too short to keep: you moved less than 10 metres.');
    }
    list = [track, ...list.filter((other) => other.id !== track.id)];
    if (!keep()) {
      list = list.filter((other) => other !== track);
      hooks.changed();
      return hooks.say('This browser has no room for another track. Export and delete older ones, then finish this one on the Plan tab.');
    }
    store.set('track', null);
    hooks.changed(track);
    return hooks.say(`Track saved: ${trackFacts(track)}.`);
  }
  // Phones close pages in the background without asking.
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);

  return {
    get active() { return Boolean(unwatch); },
    get list() { return list; },
    /** A recording that was cut off, for example because the browser was closed. */
    get unfinished() { return unwatch ? null : unfinished(); },
    start() {
      if (this.unfinished) finish(); // or the new one would take its place
      start();
    },
    goOn: () => start(unfinished()?.parts),
    finish,
    /** After a reload in the same tab. */
    resume() {
      if (store.tab.get('recording')) start(unfinished()?.parts);
    },
    /** Puts a renamed or cut track in the place of the old one. False when there is no room for it. */
    replace(old, next) {
      const before = list;
      list = list.map((other) => (other === old ? next : other));
      if (keep()) return true;
      list = before;
      return false;
    },
    remove(track) { list = list.filter((other) => other !== track); keep(); },
    /** Tracks from a backup: returns how many were new. */
    take(tracks) {
      const added = tracks.filter((track) => !list.some((other) => other.id === track.id));
      const before = list;
      list = [...list, ...added].sort((a, b) => b.start - a.start);
      if (added.length && !keep()) { list = before; throw new Error('this browser has no room for the tracks in it'); }
      return added.length;
    },
  };
}

/** "Wed 30 Dec, 10:12", with the year when it is not this one. */
export const trackDay = ({ start }, now = Date.now()) => `${new Date(start).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(new Date(start).getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) }).replace(',', '')}, ${formatClock(start)}`;
export const trackWhen = ({ start, end }) => `${new Date(start).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}, ${formatClock(start)} to ${formatClock(end)}`;
