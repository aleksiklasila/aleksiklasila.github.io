// Small helpers shared by every module. No Leaflet in here, so it also runs under Node for the tests.

/** Build a DOM element. Strings become text nodes, so text from outside sources is never parsed as HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
/** Sources and method: a section shows this only behind its "About this". What somebody must know stays in plain sight, in a hint. */
export const finePrint = (...text) => el('p', { class: 'hint fine-print' }, ...text);

/** Only let http(s) links from outside sources through. */
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Distance in metres between two {lat, lon} points. */
export function distance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The spot on the line a-b nearest to `point`: how far away, and how far along (0 to 1). Flat-plane maths. */
export function nearestOnSegment(point, a, b) {
  const kx = Math.cos(point.lat * Math.PI / 180);
  const ax = (a.lon - point.lon) * kx, ay = a.lat - point.lat;
  const dx = (b.lon - a.lon) * kx, dy = b.lat - a.lat;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
  return { t, distance: distance(point, { lon: a.lon + (b.lon - a.lon) * t, lat: a.lat + (b.lat - a.lat) * t }) };
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way b is from a, in words. */
export function direction(a, b) {
  const angle = Math.atan2((b.lon - a.lon) * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), b.lat - a.lat);
  return COMPASS[Math.round(angle / (Math.PI / 4) + 8) % 8];
}

/** The compass point nearest to a bearing in degrees. */
export const compassPoint = (degrees) => COMPASS[((Math.round(degrees / 45) % 8) + 8) % 8];

/** Items inside the circle, nearest first, each with a `distance` in metres. */
export function within(items, center, radius) {
  return items
    .map((item) => ({ ...item, distance: distance(center, item) }))
    .filter((item) => item.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
}

export const METRES_PER_DEGREE = 111320; // of latitude
/** A box around the circle: {west, south, east, north}. */
export function boxAround({ lat, lon }, radius) {
  const dLat = radius / METRES_PER_DEGREE;
  const dLon = dLat / Math.max(0.05, Math.cos(lat * Math.PI / 180));
  const round = (value) => Number(value.toFixed(4));
  return { west: round(lon - dLon), south: round(lat - dLat), east: round(lon + dLon), north: round(lat + dLat) };
}
/** The box with `metres` more on every side. */
export function widen(box, metres) {
  const [low, high] = [boxAround({ lat: box.south, lon: box.west }, metres), boxAround({ lat: box.north, lon: box.east }, metres)];
  return { west: low.west, south: low.south, east: high.east, north: high.north };
}
export const inFinland = ({ lat, lon }) => lat > 59.3 && lat < 70.2 && lon > 19 && lon < 31.7;

export function parseCoordinates(text) {
  const match = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*$/.exec(text);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  return validPoint(lat, lon) ? { lat, lon } : null;
}

export function validPoint(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180;
}

/** SQL that puts the nearest first, cheaply: by the middle of the box around each shape. */
export const nearestFirst = ({ lat, lon }) => `power((ST_X(ST_Centroid(ST_Envelope(geom))) - ${lon.toFixed(5)}) * ${Math.cos(lat * Math.PI / 180).toFixed(4)}, 2) + power(ST_Y(ST_Centroid(ST_Envelope(geom))) - ${lat.toFixed(5)}, 2)`;
/** Overpass cuts long answers short anywhere, so it is asked first for what is this near, in metres. */
export const NEAR_FIRST = 2000;
export const formatDistance = (m) => (m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`);
/** A round distance that somebody or the page chose: "3 km", not "3.0 km". */
export const formatReach = (m) => formatDistance(m).replace('.0 km', ' km');
export const formatTemp = (t) => (Number.isFinite(t) ? `${(Math.round(t * 10) / 10 + 0).toFixed(1)} °C` : '–');
/** Whole degrees without a unit, and never "-0". */
export const wholeDegrees = (t) => (Number.isFinite(t) ? String(Math.round(t) + 0) : '–');
export const formatWind = (w) => (Number.isFinite(w) ? `${w.toFixed(1)} m/s` : '–');

/** Put together by hand: the browser's own formatter is slow, and lists ask for hundreds of times. */
export function formatClock(ms) {
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? 'unknown time' : `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
const calendarDay = (date, now, options) => date.toLocaleDateString('en-GB', { ...options, day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' }).replace(',', '');
/** "yesterday", "today", "tomorrow", or null. */
const dayWord = (date, now) => ['yesterday', 'today', 'tomorrow'].find((_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i - 1).toDateString() === date.toDateString()) || null;

/** "05:02" today, "yesterday 14:05", else "28 Dec 14:05". For the screen: a text that is kept or sent needs formatMoment. */
export function formatTime(value, now = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown time';
  const word = dayWord(date, new Date(now));
  return `${word === 'today' ? '' : `${word || calendarDay(date, new Date(now))} `}${formatClock(date)}`;
}
/** The weekday tells enough about the coming weeks, so the year is there only for what is months away. */
export function comingDay(value, now = Date.now()) {
  const date = new Date(value);
  const isClose = Math.abs(date - now) < 60 * 86400000;
  return dayWord(date, new Date(now)) || calendarDay(date, isClose ? date : new Date(now), { weekday: 'short' });
}
/** "today 18:00" or "Fri 1 Jan 22:00": for what is ahead. */
export function formatComing(value, now = Date.now()) {
  const date = new Date(value);
  return `${comingDay(date, now)} ${formatClock(date)}`;
}
/** "29 Dec 2026 05:02", which still tells the day when it is read later. */
export const formatMoment = (value) => `${new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ${formatClock(value)}`;

/** The day as 2026-12-29, where this device is. */
export function calendarDayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export const formatDay = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

export function formatAgo(ms) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

export function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function loadScript(path) {
  return new Promise((resolve, reject) => {
    const script = el('script', { src: new URL(path, import.meta.url).href });
    script.addEventListener('load', resolve);
    script.addEventListener('error', () => { script.remove(); reject(new Error('a part of this page did not load')); });
    document.head.append(script);
  });
}

/**
 * The answer of the first server, or of the next when that one fails or takes long: then both are asked, and the
 * first to answer counts. asks: [(signal) -> promise]
 */
export function inTurn(asks, signal, patience = 8000) {
  return new Promise((resolve, reject) => {
    const stop = new AbortController();
    const forward = () => stop.abort();
    signal?.addEventListener('abort', forward, { once: true });
    let [next, running, timer, problem] = [0, 0, null, null];
    const finish = (settle, value) => { clearTimeout(timer); signal?.removeEventListener('abort', forward); settle(value); stop.abort(); };
    const start = async () => {
      clearTimeout(timer);
      const ask = asks[next++];
      running++;
      if (next < asks.length) timer = setTimeout(start, patience);
      try {
        finish(resolve, await ask(stop.signal));
      } catch (error) {
        running--;
        problem ??= error;
        if (signal?.aborted || (next >= asks.length && !running)) finish(reject, problem);
        else if (next < asks.length && !running) start();
      }
    };
    start();
  });
}

/** fetch with a timeout. Rejects with a readable message on any failure. */
async function request(url, read, { signal, timeout = 30000, fresh = false, ...options } = {}) {
  const limit = AbortSignal.timeout(timeout);
  try {
    const response = await fetch(url, { ...options, signal: signal ? AbortSignal.any([signal, limit]) : limit });
    if (!response.ok) {
      const message = response.status === 429 ? 'the service is over its request limit for now' : response.status >= 500 ? 'the service is not working right now' : `the server answered ${response.status}`;
      throw Object.assign(new Error(message), { status: response.status });
    }
    // sw.js answers with the last saved copy when the source cannot be reached.
    const saved = Number(response.headers.get('x-saved'));
    if (saved && fresh) throw Object.assign(new Error('could not reach the server'), { saved: true });
    if (saved) window.dispatchEvent(new CustomEvent('saved-answer', { detail: { time: saved, url, signal } }));
    return await response[read]();
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (limit.aborted) throw new Error('the server took too long to answer');
    if (error instanceof TypeError) throw new Error('could not reach the server');
    if (error instanceof SyntaxError) throw new Error('the server sent an unreadable answer');
    throw error;
  }
}
/** "vt4_Oulu_Intiö" and "Vt 4: Oulu - Muhos" -> "Road 4, Oulu Intiö" and "Road 4, Oulu – Muhos" */
export const roadName = (value) => String(value ?? '').replaceAll('_', ' ').trim()
  .replace(/^(?:vt|kt|st|yt|mt|tie) ?(\d+)[:,]? *(?=(.?))/i, (whole, number, more) => `Road ${number}${more ? ', ' : ''}`).replace(/ - /g, ' – ');
/** Stations that the road authority only tries out. Their readings may be anything. */
export const isTrial = (name) => /^TEST[ _]|[ _]testi$/i.test(name ?? '');

export const fetchJson = (url, options) => request(url, 'json', options);
export const fetchText = (url, options) => request(url, 'text', options);

export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(`map_${key}`);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  /** For as long as this tab is open. */
  tab: {
    get: (key) => { try { return sessionStorage.getItem(`map_${key}`); } catch { return null; } },
    set(key, value) {
      try {
        if (value == null) sessionStorage.removeItem(`map_${key}`);
        else sessionStorage.setItem(`map_${key}`, value);
      } catch { /* The browser allows no storage: a reload forgets this. */ }
    },
  },
  /** Returns false when the browser refused (private mode, quota). */
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(`map_${key}`);
      else localStorage.setItem(`map_${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

const HOUR = 3600000;
const offsets = new Map(); // hour -> ms
/** How far the clocks in Finland are ahead of UTC now, in milliseconds. Asked for every place in a list, so each hour is worked out only once: clocks are turned on the hour. */
export function finnishOffset(now = Date.now()) {
  const hour = Math.floor(now / HOUR) * HOUR;
  if (!offsets.has(hour)) offsets.set(hour, Date.parse(`${new Date(hour).toLocaleString('sv-SE', { timeZone: 'Europe/Helsinki' }).replace(' ', 'T')}Z`) - hour);
  return offsets.get(hour);
}
