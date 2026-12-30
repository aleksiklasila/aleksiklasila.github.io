// Keeps the page usable without a connection. Stores:
//   app    the page's own files: from the network, or the saved copy when that fails
//   tiles  map pictures the user has looked at: reused for a week, and longer when offline
//   data   the last answer to each question: only when the source cannot be reached
// Nothing is fetched ahead except the page itself and the areas that the user saves (js/packs.js).
const APP = 'map-app-1';
const TILES = 'map-tiles-1';
const DATA = 'map-data-1';
// Areas the user has saved. js/packs.js fills this one, and it is never cleaned up here.
const PACKS = 'map-packs-1';
const WEEK = 7 * 24 * 3600 * 1000;
const MAX = { [TILES]: 4000, [DATA]: 400 };
const PATIENCE = 8000;

// tests/offline.test.mjs checks that this list is complete.
const FILES = [
  './', './style.css', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-512.png', './data/imagery.json', './data/zones.json', './data/regions.json', './data/charts.json', './data/oulu-lights.json', './data/happenings.json', './data/towns.json',
  ...['names', 'settings', 'holidays', 'kept', 'gestures', 'pinch', 'steps', 'keep-focus', 'nones', 'reveal', 'pages', 'hold', 'retry', 'towns', 'air', 'sky', 'answers', 'back', 'card', 'aloft', 'sports', 'facilities', 'road-signs', 'lights', 'transit-notices', 'trains', 'open-stop', 'switches', 'layer-sets', 'strengths', 'map-files', 'climbs', 'evidence', 'crowd', 'radio', 'upkeep', 'oulu', 'street-works', 'coverage', 'spot-warnings', 'daily', 'way-facts', 'long-drive', 'happenings', 'happenings-panel', 'side-by-side', 'heritage', 'reserves', 'people', 'accidents', 'charts', 'boating', 'flight-panel', 'around', 'alert-list', 'alerts', 'app', 'awake', 'backup', 'brief', 'facts', 'services', 'on-the-way', 'stops-panel', 'camera', 'conditions', 'compare', 'config', 'contours', 'directions', 'directions-panel', 'drive', 'drive-panel', 'emergency', 'find', 'follow', 'heading', 'instruments', 'journey', 'journey-panel', 'lakes', 'layers', 'live', 'log', 'look', 'loops', 'magnetism', 'measure', 'media', 'model', 'model-xr', 'more-panel', 'net', 'nordic', 'offline', 'packs', 'panel', 'paths', 'pins', 'player', 'popup', 'position', 'hour-chart', 'profile', 'qr', 'radar', 'relief', 'report', 'reroute', 'side-trips', 'route', 'saved-routes', 'safety', 'safety-panel', 'saved-map', 'scene', 'secret', 'security', 'charging', 'charging-worker', 'parking', 'ride', 'home', 'nowcast', 'rain-ahead', 'notices', 'roads-now', 'headlines', 'folds', 'power', 'rentals', 'share', 'sheet', 'share-dialog', 'sharing', 'sources', 'sun', 'team', 'team-panel', 'teamwork', 'terrain', 'tracks', 'transit', 'trip-plan', 'trip-plan-panel', 'util', 'watch', 'zones'].map((name) => `./js/${name}.js`),
  './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './vendor/markercluster/leaflet.markercluster.js', './vendor/markercluster/MarkerCluster.css',
  './vendor/peerjs/peerjs.min.js', './vendor/qrcode-generator/qrcode.js',
];
const TILE_HOSTS = /(^|\.)(tile\.openstreetmap\.org|opentopomap\.org|tile-cyclosm\.openstreetmap\.fr|arcgisonline\.com|tile\.waymarkedtrails\.org|avoin-karttakuva\.maanmittauslaitos\.fi)$|^lipas\.fi$|^julkinen\.traficom\.fi$|^s3\.amazonaws\.com$|^tiles\.mapterhorn\.com$/;
// These are read as numbers rather than shown as pictures.
const HEIGHTS = ['s3.amazonaws.com', 'tiles.mapterhorn.com'];
// An old position of a train is worse than none, an old “no lightning” or “no warnings” is dangerous, and team connections are nobody's business here.
const NEVER = /lightning|\/alert\/ows|gdacs|brightsky|maps\.dwd|zamg|metalerts|ibww|train-locations|transitous|\/ais\/|\/maintenance\/|peerjs|radio-browser|ticketmaster/;
// Times in a question would make every question a new one.
const TIMES = ['starttime', 'endtime', 'from', '_t', 'variables'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('map-') && ![APP, TILES, DATA, PACKS].includes(name)).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // A piece of a file must not be kept as if it were the whole file.
  if (request.method !== 'GET' || request.cache === 'no-store' || request.headers.has('range') || !url.protocol.startsWith('http')) return;
  if (url.origin === location.origin) {
    if (request.url.startsWith(self.registration.scope)) event.respondWith(appFile(event));
  } else if (TILE_HOSTS.test(url.hostname) && (request.destination === 'image' || HEIGHTS.includes(url.hostname))) event.respondWith(tile(event));
  else if (request.destination === '' && !NEVER.test(request.url)) event.respondWith(answer(event, url));
});

// A tap on an alarm goes to the open page, or opens it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((pages) => (pages[0] ? pages[0].focus() : self.clients.openWindow('./#o=safety&s=hazards'))));
});

/** A copy that says when it was saved. */
async function keep(name, key, response) {
  const headers = new Headers({ 'content-type': response.headers.get('content-type') || '', 'x-saved': String(Date.now()) });
  const cache = await caches.open(name);
  await cache.put(key, new Response(await response.blob(), { headers }));
  if (Math.random() > 0.05) return;
  const keys = await cache.keys();
  // Oldest first.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX[name])).map((old) => cache.delete(old)));
}

async function appFile(event) {
  const cache = await caches.open(APP);
  const key = event.request.url.split(/[?#]/)[0];
  const saved = await cache.match(key);
  const fresh = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(key, response.clone()));
    return response;
  });
  return saved ? orAfter(fresh, 4000, saved) : fresh;
}

async function tile(event) {
  const { request } = event;
  const cache = await caches.open(TILES);
  if (HEIGHTS.includes(new URL(request.url).hostname)) {
    const packed = await caches.open(PACKS).then((packs) => packs.match(request.url));
    if (packed) return packed;
  }
  const saved = await cache.match(request.url);
  if (saved && Date.now() - saved.headers.get('x-saved') < WEEK) return saved;
  try {
    // Asked for openly, so that the picture can be stored at its real size.
    const response = await fetch(request.url, { mode: 'cors', credentials: 'omit', referrer: request.referrer, signal: request.signal });
    if (response.ok) event.waitUntil(keep(TILES, request.url, response.clone()));
    return response.ok || !saved ? response : saved;
  } catch (error) {
    if (saved) return saved;
    if (request.signal.aborted) throw error;
    // A server that does not allow open requests still shows its pictures; they are just not stored.
    return fetch(request);
  }
}

async function answer(event, url) {
  for (const name of TIMES) url.searchParams.delete(name);
  const saved = await caches.open(DATA).then((cache) => cache.match(url.href));
  const fresh = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(keep(DATA, url.href, response.clone()).catch(() => {}));
    return response;
  });
  return saved ? orAfter(fresh, PATIENCE, saved) : fresh;
}

/** The fresh response, or the saved one when that fails or takes too long. */
function orAfter(fresh, ms, saved) {
  return Promise.race([fresh.catch(() => saved), new Promise((done) => setTimeout(() => done(saved), ms))]);
}
