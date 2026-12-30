// Everything drawn on the map. Leaflet is loaded as a classic script and exposes the global `L`.
import { HARM_TEXT } from './accidents.js';
import { initials } from './log.js';
import { hasOulu, spacesText } from './oulu.js';
import { pathAge } from './upkeep.js';
import { createCrowd } from './crowd.js';
import { SPORTS, sportWords } from './sports.js';
import { heritageText } from './heritage.js';
import { loadSheets } from './charts.js';
import { CONDITIONS, roadsAt, speedsText } from './live.js';
import { BASEMAPS, NOTE_KINDS, PERSON_COLORS, PLACE_CATEGORIES, STATION_METRICS, STEEP_STEPS, TILE_OVERLAYS, placeKind, placeName } from './config.js';
import { decodeRoute, divideAt, flatten, lineBetween, middleOf, pullStop } from './route.js';
import { LEVELS, when } from './alerts.js';
import { hoursWords, payNow, payThen, readSeasons, stateNow, stateThen } from './facts.js';
import { DOSE } from './safety.js';
import { STATION_AIR } from './air.js';
import { noticeNow } from './notices.js';
import { boundsOf, nameOfItem } from './map-files.js';
import { paintSavedTile } from './saved-map.js';
import { noteOwner } from './share.js';
import { paintCurves } from './contours.js';
import { LIGHT_COLORS, LIGHT_WORDS, waitText } from './lights.js';
import { stationText } from './rentals.js';
import { KIND_TEXT, zoneHeights } from './zones.js';
import { departureTime, lateness, rideName, trackOf, walkMinutes } from './transit.js';
import { metresPerPixel, paintShade, paintSteepness, TERRAIN_ZOOM, terrainTile } from './terrain.js';
import { direction, distance, el, fetchJson, formatAgo, formatClock, formatDay, formatDistance, formatReach, formatTemp, formatTime, formatWind, safeUrl, formatComing } from './util.js';

const MAX_ZOOM = 20;
const MAPTERHORN = '<a href="https://mapterhorn.com/attribution">Mapterhorn</a>';

export function createBasemap(name, key, pane = 'tilePane') {
  const { label, url, needsKey, ...rest } = BASEMAPS[name];
  const options = { ...rest, pane };
  if (options.saved) return createDrawnLayer(paintSavedTile, options);
  return L.tileLayer(url, { maxZoom: MAX_ZOOM, key, ...options });
}

/** Squares that `paint(canvas, {x, y, z})` draws anew at every zoom level. */
function createDrawnLayer(paint, options) {
  const Layer = L.GridLayer.extend({
    createTile(at, done) {
      const canvas = el('canvas');
      paint(canvas, at).then(() => done(null, canvas), (error) => done(error, canvas));
      return canvas;
    },
  });
  return new Layer({ maxZoom: MAX_ZOOM, ...options });
}

export function createTileOverlay(key) {
  const { label, group, url, wms, refresh, terrain, rainviewer, days, today, chart, ...options } = TILE_OVERLAYS[key];
  if (chart) return createChart(url, { maxZoom: MAX_ZOOM, ...options });
  if (rainviewer) return createWorldRain({ maxZoom: MAX_ZOOM, zIndex: 5, ...options });
  if (terrain === 'curves') return createDrawnLayer(paintCurves, { minZoom: 10, className: 'curves', attribution: MAPTERHORN, ...options });
  if (terrain) return createTerrainLayer(terrain, options);
  const settings = { maxZoom: MAX_ZOOM, zIndex: 5, day: new Date(Date.now() - 86400000).toISOString().slice(0, 10), ...options };
  const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  if (today) settings.time = daysAgo(0);
  // One picture holds one day, so the last days are drawn on top of each other.
  if (days) return L.layerGroup(Array.from({ length: days }, (_, i) => L.tileLayer.wms(url, { ...settings, ...wms, time: daysAgo(i) })));
  return wms ? L.tileLayer.wms(url, { ...settings, ...wms }) : L.tileLayer(url, settings);
}

/** Asks for no squares outside the charts, where the server sends white ones that would hide the map. */
function createChart(url, options) {
  let sheets = null;
  const Chart = L.TileLayer.extend({
    getTileUrl(at) { return sheets?.covers({ ...at, z: this._getZoomForUrl() }) ? L.TileLayer.prototype.getTileUrl.call(this, at) : L.Util.emptyImageUrl; },
  });
  const layer = new Chart(url, options);
  layer.on('add', () => { if (!sheets) loadSheets().then((all) => { sheets = all; layer.redraw(); }, (error) => { console.error(error); layer.fire('tileerror'); }); });
  return layer;
}

/** The newest radar picture of the world. Its address has to be asked for first. */
function createWorldRain(options) {
  const layer = L.tileLayer('', options);
  let path = null;
  layer.getTileUrl = ({ x, y, z }) => (path ? `${path}/256/${z}/${x}/${y}/2/1_1.png` : L.Util.emptyImageUrl);
  layer.reload = async () => {
    try {
      const { host, radar } = await fetchJson('https://api.rainviewer.com/public/weather-maps.json', { fresh: true });
      const next = `${host}${radar.past.at(-1).path}`;
      if (next !== path) { path = next; layer.redraw(); }
    } catch (error) {
      console.error('The rain radar did not load', error);
      if (!path) layer.fire('tileerror');
    }
  };
  layer.on('add', layer.reload);
  return layer;
}

/** Regions with a warning in the next day, coloured by the worst one, and disasters as dots. */
export function createWarningLayer(map) {
  const group = L.layerGroup();
  // Under routes and pins, so that they can still be tapped.
  map.createPane('warnings').style.zIndex = 380;
  const lines = (alerts) => alerts.map((a) => el('div', {}, el('span', { class: `level level-${a.level}` }, LEVELS[a.level].name), ` ${a.title}, ${when(a)}`));
  return {
    layer: group,
    set(levels, known, points, outlines) {
      group.clearLayers();
      // Towns lie on top of their counties, and serious on top of mild.
      const order = [...levels].sort(([a, x], [b, y]) => x.level - y.level || b.startsWith('county') - a.startsWith('county'));
      for (const [id, { level, alerts }] of order) {
        const region = known?.get(id);
        if (!region?.geometry.coordinates.length) continue;
        group.addLayer(L.geoJSON(region.geometry, { pane: 'warnings', style: { color: LEVELS[level].color, weight: 1.5, fillColor: LEVELS[level].color, fillOpacity: 0.22 } })
          .bindPopup(() => plain(region.name, ...lines(alerts))));
      }
      for (const a of outlines.toSorted((x, y) => x.level - y.level)) {
        group.addLayer(L.geoJSON(a.outline, { pane: 'warnings', style: { color: LEVELS[a.level].color, weight: 1.5, fillColor: LEVELS[a.level].color, fillOpacity: 0.22 } })
          .bindPopup(() => plain(a.area, ...lines([a]), a.text, link(a.url, a.source))));
      }
      for (const a of points) {
        group.addLayer(L.circleMarker(a.point, { radius: 9, color: '#14171d', weight: 2, fillColor: LEVELS[a.level].color, fillOpacity: 0.95 }).bindPopup(() => plain(a.title, ...lines([a]), a.text, link(a.url, a.source))));
      }
    },
  };
}
export function createMilitaryLayer(map) {
  const group = L.layerGroup();
  map.createPane('military').style.zIndex = 385;
  const areas = new Map();
  const draw = (a) => L.geoJSON(a.geometry, { pane: 'military', style: { color: '#f472b6', weight: 2, dashArray: '6 4', fillColor: '#f472b6', fillOpacity: 0.12 } });
  const about = (a) => plain(a.name, a.what !== a.name && a.what, `${a.km2} km²`, 'Often closed to the public. Follow the signs.', 'From OpenStreetMap');
  return {
    layer: group,
    alone: (a) => openAlone(map, a, about(a), [draw(a)]),
    set(list) {
      group.clearLayers();
      areas.clear();
      for (const a of list) {
        const shape = draw(a).bindPopup(() => about(a));
        areas.set(a.id, shape);
        group.addLayer(shape);
      }
    },
    show: (id) => Boolean(areas.get(id)?.openPopup()),
  };
}

/** Hill shading or steepness, painted here from ground heights. */
function createTerrainLayer(kind, options) {
  const Layer = L.GridLayer.extend({
    createTile({ z, x, y }, done) {
      const canvas = el('canvas');
      terrainTile(z, x, y).then(({ heights, size }) => {
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');
        const image = context.createImageData(size, size);
        const metres = metresPerPixel(z, y, size);
        if (kind === 'steep') paintSteepness(heights, size, metres, STEEP_STEPS, image.data);
        else paintShade(heights, size, metres, z, image.data);
        context.putImageData(image, 0, 0);
        done(null, canvas);
      }).catch((error) => done(error, canvas));
      return canvas;
    },
  });
  return new Layer({ maxZoom: MAX_ZOOM, maxNativeZoom: TERRAIN_ZOOM, minZoom: 6, attribution: MAPTERHORN, ...options });
}

const badge = (text, kind) => L.divIcon({ className: `pin pin-${kind}`, html: el('span', {}, text), iconSize: [24, 24] });

const link = (href, text) => safeUrl(href) && el('a', { href: safeUrl(href), target: '_blank', rel: 'noopener' }, text);
// Every card reads the same way: what it is, what kind of thing, the one fact somebody taps for, the other facts, and small at the end how fresh it is and from whom.
const plain = (title, ...lines) => el('div', { class: 'popup' }, el('strong', { class: 'popup-title' }, title), ...lines.filter(Boolean).map((line) => (line instanceof Element && line.dataset.own !== undefined ? line : el('div', {}, line))));
const kindLine = (...words) => (words.some(Boolean) ? el('div', { class: 'popup-kind', 'data-own': '' }, words.filter(Boolean).join(', ')) : null);
/** tone: open, warn or bad */
const lead = (words, tone = '') => (words ? el('div', { class: `popup-lead ${tone}`, 'data-own': '' }, words) : null);
/** [name, value] pairs; one without a value is left out. */
const facts = (...pairs) => { const told = pairs.filter(([, value]) => value); return told.length ? el('dl', { class: 'popup-facts', 'data-own': '' }, told.flatMap(([name, value]) => [el('dt', {}, name), el('dd', {}, value)])) : null; };
const small = (...words) => el('div', { class: 'popup-small', 'data-own': '' }, words.filter(Boolean).join(' · '));
const number = (value, words) => Number.isFinite(value) && words(value);

/** whole: what it does in full, when the label is short. */
const goButton = ([what, label, more = '', whole]) => el('button', { type: 'button', class: `btn ${more}`, 'data-go': what, ...(whole && { 'aria-label': whole, title: whole }) }, label);
/** The same buttons for every pin and for an empty spot. app.js handles them for whichever popup is open. */
export function placeActions(...more) {
  const rest = el('div', { class: 'actions card-more', hidden: true }, [['from', 'From here', '', 'Directions from here'], ['look', 'Point to it', '', 'Point to it: an arrow over the camera'], ['research', 'Research', '', 'Research here: make this the area'], ['measure', 'Measure', '', 'Measure from here'], ['home', 'Set home', '', 'Set home: directions home start with one press'], ...more].map(goButton));
  const toggle = el('button', { type: 'button', class: 'btn', 'aria-expanded': 'false', onclick: () => {
    rest.hidden = !rest.hidden;
    toggle.setAttribute('aria-expanded', String(!rest.hidden));
    toggle.dispatchEvent(new CustomEvent('popupgrown', { bubbles: true }));
  } }, 'More');
  return [el('div', { class: 'card-foot', 'data-own': '' }, el('div', { class: 'actions' }, [['directions', 'Directions', 'main'], ['stop', 'Add stop', 'go-stop', 'Add stop: to the trip or the route'], ['save', 'Save'], ['share', 'Share']].map(goButton), toggle), rest)];
}
const popup = (...parts) => {
  const box = plain(...parts);
  box.append(...placeActions());
  return box;
};

/** The star of what somebody uses every day. */
const keepButton = (what, isOn, toggle) => {
  const star = el('span', { 'aria-hidden': 'true' });
  const button = el('button', { type: 'button', class: 'link', title: 'What you keep comes first in the Traffic tab', onclick: () => { toggle(); draw(); } }, star, ` Keep ${what} first`);
  const draw = () => { star.textContent = isOn() ? '★' : '☆'; button.setAttribute('aria-pressed', String(isOn())); };
  draw();
  return button;
};

export function createCameraLayer(onOpen) {
  const group = createCrowd('camera');
  return {
    layer: group,
    set(cameras) {
      group.clearLayers();
      group.addLayers(cameras.map((camera) => L.marker(camera, { icon: badge('C', 'camera'), title: `Camera: ${camera.name}`, alt: `Camera: ${camera.name}` })
        .on('click', () => onOpen(camera))));
    },
  };
}

/** What it means for a driver first, then the Finnish title and place as announced. */
export function trafficPopup(n) {
  const now = n.notice && noticeNow(n.notice, Date.now());
  return popup(n.notice?.name || n.title || n.type, kindLine(n.notice?.type || n.type), now?.words && lead(el('span', now.finnish ? { lang: 'fi' } : {}, upper(now.words)), 'warn'), n.notice && !now && new Date(n.start) <= new Date() && 'Not in force right now',
    new Date(n.start) > new Date() && `Starts ${formatComing(n.start)}`, n.end && `Until ${formatComing(n.end)}`, el('span', { class: 'dim', lang: 'fi' }, [!n.city && n.title, n.where].filter(Boolean).join(' ')), n.url && link(n.url, 'More about it'),
    n.city ? link('https://www.oulunliikenne.fi/', 'City of Oulu / Oulunliikenne') : link('https://liikennetilanne.fintraffic.fi/', 'Fintraffic’s traffic map'));
}
/** Draws where a notice holds or how a ski track goes, for as long as its popup is open. */
export function outlineNotice(n, box, map, color = '#fb923c') {
  const shapes = n.shapes || (n.notice?.lines || []).map((points) => ({ area: false, points }));
  const drawn = L.layerGroup(shapes.filter(({ points }) => points.length > 1).map(({ area, points }) => L[area ? 'polygon' : 'polyline'](points, { color, weight: area ? 3 : 6, opacity: 0.9, fillOpacity: 0.25, interactive: false }))).addTo(map);
  box.once('remove', () => drawn.remove());
}
/** One thing while its layer is off: its popup, and its shapes for as long as that is open. */
function openAlone(map, spot, content, shapes = []) {
  const drawn = L.layerGroup(shapes).addTo(map);
  L.popup().setLatLng(spot).setContent(content).on('remove', () => drawn.remove()).openOn(map);
}
export function createTrafficLayer() {
  const group = createCrowd('traffic');
  return {
    layer: group,
    set(notices) {
      group.clearLayers();
      group.addLayers(notices.map((n) => L.marker(n, { icon: badge('!', 'traffic'), title: n.title, alt: n.type })
        .bindPopup(() => trafficPopup(n)).on('popupopen', ({ popup: box, target }) => outlineNotice(n, box, target._map))));
    },
  };
}

/**
 * Number labels, thinned out so that they never overlap: only visible stations, and only those
 * that keep a minimum distance on the screen to the ones already placed.
 */
export function createLabelLayer(map, kind = '', spacing = 46) {
  const group = L.layerGroup();
  let items = [];
  let shown = new Map(); // place and name -> {marker, item}. Those that stay are kept, also with newer data, or their open popup would close.
  const nameOf = (item) => `${item.lat},${item.lon},${item.title}`;
  const draw = () => {
    if (!map.hasLayer(group)) return;
    const before = shown;
    shown = new Map();
    const bounds = map.getBounds().pad(0.1);
    const placed = [];
    // The one that somebody is reading has its place first.
    const read = [...before].find(([, { marker }]) => marker.isPopupOpen())?.[0];
    const inOrder = read ? [...items].sort((a, b) => (nameOf(b) === read) - (nameOf(a) === read)) : items;
    for (const item of inOrder) {
      const name = nameOf(item);
      if (name !== read && !bounds.contains(item)) continue;
      const point = map.latLngToLayerPoint(item);
      if (placed.some((other) => Math.abs(other.x - point.x) < spacing && Math.abs(other.y - point.y) < spacing / 2)) continue;
      placed.push(point);
      const icon = L.divIcon({ className: `value-label ${kind}${item.old ? ' is-old' : ''}`, html: el('span', { style: `border-color:${item.color}` }, item.label), iconSize: [42, 20] });
      const known = before.get(name);
      if (!known) { shown.set(name, { item, marker: L.marker(item, { icon, title: item.title, alt: item.title }).bindPopup(item.popup) }); continue; }
      const { marker } = known;
      shown.set(name, { item, marker });
      if (known.item === item) continue;
      if (!marker.isPopupOpen()) marker.getPopup().setContent(item.popup);
      if (known.item.label === item.label && known.item.color === item.color && !known.item.old === !item.old) continue;
      marker.setIcon(icon);
      marker.getElement()?.setAttribute('aria-label', `${item.title}, ${item.label}${item.old ? ', old' : ''}`);
    }
    before.forEach(({ marker }, name) => { if (!shown.has(name)) group.removeLayer(marker); });
    shown.forEach(({ marker }) => group.addLayer(marker));
  };
  map.on('moveend', draw);
  group.on('add', draw);
  return { layer: group, set(next) { items = next; draw(); } };
}

const TEMP_COLORS = [[-20, '#a855f7'], [-10, '#3b82f6'], [0, '#7dd3fc'], [10, '#4ade80'], [20, '#facc15'], [27, '#fb923c'], [Infinity, '#ef4444']];
export const tempColor = (t) => TEMP_COLORS.find(([limit]) => t < limit)[1];
const snowColor = (cm) => (cm < 1 ? '#8a93a3' : cm < 20 ? '#7dd3fc' : cm < 50 ? '#3b82f6' : '#a855f7');
const windColor = (w) => (w < 8 ? '#4ade80' : w < 14 ? '#facc15' : w < 21 ? '#fb923c' : '#ef4444');

/** now: when given, what was measured over an hour before it is marked as old. */
export function stationLabels(stations, metric, now = null) {
  return stations.filter((s) => Number.isFinite(s[metric])).map((s) => ({
    lat: s.lat, lon: s.lon, title: s.name,
    label: `${Math.round(s[metric]) + 0}${STATION_METRICS[metric].unit}`, old: now != null && now - new Date(s.time) > 3600000,
    color: (metric === 'wind' ? windColor : metric === 'snow' ? snowColor : tempColor)(s[metric]),
    popup: () => stationPopup(s),
  }));
}
export const stationPopup = (s) => popup(s.name, lead(upper([number(s.air, (t) => `air ${formatTemp(t)}`), number(s.road, (t) => `road ${formatTemp(t)}`)].filter(Boolean).join(', '))),
  facts(['Wind', number(s.wind, (w) => `${formatWind(w)}${Number.isFinite(s.gust) ? `, gusts ${formatWind(s.gust)}` : ''}`)], ['Snow', number(s.snow, (cm) => `${cm.toFixed(0)} cm`)], ['On the cycleway', s.onPath > 0 && `${Math.round(s.onPath)} mm of snow`],
    ['Visibility', number(s.visibility, (m) => `${(m / 1000).toFixed(0)} km`)], ['Humidity', number(s.humidity, (h) => `${h} %`)]),
  small(`Measured ${formatTime(s.time)}`, s.city && 'City of Oulu / Oulunliikenne (CC BY 4.0)'));

/** Speed as a share of free traffic: green flows, red crawls. */
export const flowColor = (free) => (free >= 80 ? '#4ade80' : free >= 50 ? '#facc15' : '#ef4444');
export const flowLabels = (counters) => counters.map((c) => ({
  lat: c.lat, lon: c.lon, title: `Traffic speed: ${c.name}`, label: String(Math.round(c.speed)), color: flowColor(c.free),
  popup: () => flowPopup(c),
}));
export const flowPopup = (c) => popup(c.name, lead(speedsText(c.speeds), c.free >= 80 ? 'open' : c.free >= 50 ? 'warn' : 'bad'), facts(['Of the speed on a clear road', `${c.free} %`], ['Traffic', `${c.cars} vehicles an hour`]), small(`Measured ${formatTime(c.time)}`));

const iceColor = ({ total }) => (total == null ? '#ef4444' : total < 10 ? '#fb923c' : total < 25 ? '#7dd3fc' : '#3b82f6');
export const describeIce = (ice) => (ice.total == null ? 'ice too weak to measure' : [`ice ${ice.total} cm`, ice.solid > 0 && ice.slush > 0 && `(${ice.solid} solid, ${ice.slush} slush ice)`, ice.snow > 0 && `under ${ice.snow} cm of snow`].filter(Boolean).join(' '));
export const iceLabels = (spots) => spots.filter((s) => s.ice).map((s) => ({
  lat: s.lat, lon: s.lon, title: `Lake ice: ${s.name}`, label: s.ice.total == null ? 'weak' : `${s.ice.total} cm`, color: iceColor(s.ice),
  popup: () => lakePopup(s),
}));
const upper = (words) => words.replace(/^./, (c) => c.toUpperCase());
export const describeLevel = ({ change, days }) => (change === 0 ? `level unchanged in ${days} days` : `${Math.abs(change)} cm ${change > 0 ? 'up' : 'down'} in ${days} days`);
export const lakePopup = (s) => popup(s.name, lead(s.ice ? upper(describeIce(s.ice)) : s.water != null ? `Surface water ${formatTemp(s.water)}` : s.days != null && upper(describeLevel(s))), s.ice && 'At one spot. Other places can be weaker.',
  facts(['Surface water', s.ice && s.water != null && formatTemp(s.water)], ['Water level', (s.ice || s.water != null) && s.days != null && describeLevel(s)]),
  small(`Measured ${formatDay(s.time)}`, 'Finnish Environment Institute (Syke), CC BY 4.0'));
export const seaWords = (s) => [Number.isFinite(s.water) && `water ${formatTemp(s.water)}`, Number.isFinite(s.level) && `level ${s.level > 0 ? '+' : ''}${s.level} cm from average`, Number.isFinite(s.waves) && `waves ${s.waves.toFixed(1)} m`].filter(Boolean);
export const seaPopup = (s) => popup(s.name, lead(upper(seaWords(s)[0] || '')), ...seaWords(s).slice(1).map(upper), small(`Measured ${formatTime(s.time)}`, 'Finnish Meteorological Institute'));
export const airPopup = (s) => popup(s.name, lead(`Air quality: ${STATION_AIR[s.index - 1].toLowerCase()}`), small('On the Finnish index', `measured ${formatTime(s.time)}`, 'Finnish Meteorological Institute'));

/** Roads coloured by their condition now. */
/** keep: {isOn(road), toggle(road)} */
export function createRoadLayer(map, keep) {
  const group = L.layerGroup();
  const lines = new Map();
  return {
    layer: group,
    set(roads) {
      group.clearLayers();
      lines.clear();
      for (const road of roads) {
        const line = L.polyline(road.line, { color: CONDITIONS[road.steps[0].condition].color, weight: 6, opacity: 0.8 }).bindPopup(() => plain(road.name, ...(roadsAt([road], Date.now())[0]?.steps || []).map((step) => (
          `${step.observed ? 'Now' : formatClock(new Date(step.time).getTime())}: ${CONDITIONS[step.condition].label.toLowerCase()}${step.surface ? `, ${step.surface}` : ''}, road ${formatTemp(step.road)}`)), keepButton('this road', () => keep.isOn(road), () => keep.toggle(road))));
        lines.set(road.id, line);
        group.addLayer(line);
      }
    },
    show(id) {
      const line = lines.get(id);
      if (!line) return;
      map.fitBounds(line.getBounds(), { padding: [30, 30] });
      line.openPopup();
    },
  };
}

const lightPopup = (l) => plain(l.name, kindLine(`Coming from the ${l.from}`), lead(`${LIGHT_WORDS[l.level]}, ${waitText(l)}`), small(`Measured ${formatTime(l.time)}`, 'City of Oulu / Oulunliikenne (CC BY 4.0), street names from OpenStreetMap'));
/** The ways to the traffic lights, coloured by how the traffic runs there. */
export function createLightLayer(map) {
  const group = L.featureGroup([], { attribution: '<a href="https://www.oulunliikenne.fi/">Oulunliikenne</a> (CC BY 4.0)' });
  const draw = (light) => L.polyline(light.line, { color: LIGHT_COLORS[light.level], weight: light.level ? 7 : 4, opacity: light.level ? 0.95 : 0.6 });
  let lines = new Map();
  let open = null;
  return {
    layer: group,
    alone(light) {
      const line = draw(light);
      map.fitBounds(line.getBounds(), { padding: [30, 30], maxZoom: 16, animate: false });
      openAlone(map, light.line[Math.floor(light.line.length / 2)], lightPopup(light), [line]);
    },
    set(lights) {
      const kept = open;
      group.clearLayers();
      // The busy ones last, on top.
      lines = new Map([...lights].sort((a, b) => a.level - b.level).map((light) => {
        const line = draw(light).bindPopup(() => lightPopup(light));
        line.on('popupopen', () => { open = light.id; }).on('popupclose', () => { open = null; });
        group.addLayer(line);
        return [light.id, line];
      }));
      // New numbers do not close what somebody is reading.
      if (kept) lines.get(kept)?.openPopup();
    },
    show(id) {
      const line = lines.get(id);
      if (!line) return;
      map.fitBounds(line.getBounds(), { padding: [30, 30], maxZoom: 16, animate: false });
      line.openPopup();
    },
  };
}

/** Walkways and cycleways, darker the later somebody worked on them. */
export function createPathLayer() {
  const group = L.featureGroup([], { attribution: '<a href="https://www.oulunliikenne.fi/">Oulunliikenne</a> (CC BY 4.0)' });
  return {
    layer: group,
    set(paths) {
      group.clearLayers();
      // All the edges first, or they would cut the lines of the neighbours. The latest last, on top.
      for (const path of paths) group.addLayer(L.polyline(path.line, { color: '#fff', weight: 7, interactive: false }));
      for (const path of [...paths].sort((a, b) => (a.time || 0) - (b.time || 0))) {
        const color = pathAge(path)[1];
        group.addLayer(L.polyline(path.line, { color, weight: 4, opacity: 1, dashArray: path.time ? null : '3 7' })
          .bindPopup(() => plain('Walkway or cycleway', path.time ? `Last maintained ${formatTime(path.time)}` : 'No maintenance reported in 3 days', path.time && 'The service does not say whether it was ploughing, gritting or something else.')));
      }
    },
  };
}

/** Things that move: a marker is moved, not replaced, so that its popup stays open. */
/** `grouped` things share a counter when they are close, for places where several are at one spot. */
export function createMovingLayer(kind, letter, titleOf, contentOf, grouped = false) {
  const group = grouped ? createCrowd(kind) : L.layerGroup();
  const markers = new Map();
  return {
    layer: group,
    set(items) {
      const now = new Set(items.map((item) => item.id));
      const gone = [...markers].filter(([id]) => !now.has(id));
      const added = [];
      gone.forEach(([id]) => markers.delete(id));
      for (const item of items) {
        let marker = markers.get(item.id);
        if (marker) marker.setLatLng(item);
        else {
          marker = L.marker(item, { icon: badge(typeof letter === 'function' ? letter(item) : letter, kind), title: titleOf(item), alt: titleOf(item), zIndexOffset: 500 });
          marker.bindPopup(() => contentOf(marker.item));
          marker.on('popupopen', ({ popup: box }) => { if (marker.item.shapes) outlineNotice(marker.item, box, marker._map, '#2563eb'); });
          markers.set(item.id, marker);
          added.push(marker);
        }
        marker.item = item;
      }
      if (grouped) { group.removeLayers(gone.map(([, marker]) => marker)); group.addLayers(added); }
      else { gone.forEach(([, marker]) => group.removeLayer(marker)); added.forEach((marker) => group.addLayer(marker)); }
    },
    show(id) {
      const marker = markers.get(id);
      if (marker && grouped) group.open(marker);
      else marker?.openPopup();
      return Boolean(marker);
    },
    alone(item, map) {
      const box = L.popup().setLatLng(item).setContent(contentOf(item));
      if (item.shapes) outlineNotice(item, box, map, '#2563eb');
      box.openOn(map);
    },
  };
}

/** A notice on a planned drive, with the words of the notice itself, which are Finnish. */
export const noticePopup = (n) => plain(`${n.type}: ${n.name}`, [...n.effects, ...n.other].join(', '), n.title, link('https://liikennetilanne.fintraffic.fi/', 'Fintraffic’s traffic map'));
export const signTitle = (s) => `Road sign: ${s.words || (s.limit ? `limit ${s.limit} km/h` : 'temperature')}`;
export const signPopup = (s) => popup(s.kind === 'message' ? s.words : s.limit ? `Limit ${s.limit} km/h` : 'Electronic road sign', kindLine(s.road && `Beside road ${s.road}, for one direction`), s.more, facts(['Air', s.air !== undefined && `${s.air} °C`], ['Road', s.surface !== undefined && `${s.surface} °C`], ['Wind', s.wind !== undefined && `${s.wind} m/s`]),
  small(s.since && `Shown since ${formatTime(s.since)}`, 'Fintraffic / digitraffic.fi (CC BY 4.0)'));
export const maintenancePopup = (m) => plain(m.tasks || 'Maintenance', lead(upper(formatAgo(new Date(m.time).getTime()))));
export const shipPopup = (s) => plain(s.name, lead(number(s.knots, (k) => (k > 0.5 ? `${k.toFixed(1)} knots` : 'At rest'))), s.destination && `To ${s.destination} (as the crew entered it)`, small(formatAgo(s.time)));
export function eventPopup(e, when, kind, keep) {
  const box = popup(e.name, kindLine(kind, e.place), e.cancelled && lead('Cancelled', 'bad'), lead(upper(when)), e.about, e.rough && el('span', { class: 'dim' }, 'The pin shows the town, not the exact spot.'), link(e.url, 'More about it'));
  if (!e.cancelled) box.querySelector('.card-foot')?.before(el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: keep }, 'Add to my calendar')));
  return box;
}
export const streetPopup = (s) => el('div', { class: 'popup' }, el('strong', {}, 'Street photo'), el('img', { src: s.picture, alt: '', class: 'popup-image' }), el('div', {}, s.date), el('div', {}, s.credit), link(s.large, 'Larger picture'));
export const rescuePopup = (r) => popup(r.name || r.what, kindLine(r.name && r.name !== r.what && r.what), r.about, r.hours && `Open ${hoursWords(r.hours)}`, r.phone && el('a', { href: `tel:${r.phone.replace(/[^+\d;,]/g, '').split(/[;,]/)[0]}` }, r.phone.split(';')[0]), link(r.website, 'Website'), link(r.url, 'Source: OpenStreetMap'));

const STROKE_AGES = [[1, '#fff06a'], [3, '#ff9d2e'], [Infinity, '#e0457b']]; // hours
/** Strokes as dots, the newest brightest and on top. A storm has thousands, so they go on one canvas. */
export function createLightningLayer(map) {
  const group = L.layerGroup();
  // Under the lines and areas, or the canvas would catch the clicks meant for them.
  map.createPane('lightning').style.zIndex = 390;
  const renderer = L.canvas({ padding: 0.3, pane: 'lightning' });
  return {
    layer: group,
    set(strokes) {
      group.clearLayers();
      for (const s of strokes.slice(0, 5000).reverse()) {
        const color = STROKE_AGES.find(([hours]) => Date.now() - s.time < hours * 3600000)[1];
        group.addLayer(L.circleMarker(s, { renderer, pane: 'lightning', radius: s.cloud ? 3 : 5, color: '#14171d', weight: 1, fillColor: color, fillOpacity: 0.9 })
          .bindPopup(() => strokePopup(s)));
      }
    },
  };
}
export const strokePopup = (s) => plain('Lightning', lead(`${formatTime(s.time)}, ${formatAgo(s.time)}`), s.cloud ? 'Between clouds' : 'Down to the ground');
export const radiationLabels = (list) => list.map((s) => ({
  lat: s.lat, lon: s.lon, title: `Radiation: ${s.name}`, label: s.dose.toFixed(2), color: s.dose >= DOSE.avoid ? '#ef4444' : s.dose > DOSE.usual[1] ? '#fb923c' : '#4ade80',
  popup: () => radiationPopup(s),
}));
export const radiationPopup = (s) => popup(s.name, lead(`${s.dose.toFixed(2)} µSv/h`, s.dose >= DOSE.avoid ? 'bad' : s.dose > DOSE.usual[1] ? 'warn' : 'open'), `Usual in Finland: ${DOSE.usual[0]} to ${DOSE.usual[1].toFixed(2)}`, small(`Measured ${formatTime(s.time)}`, 'Radiation and Nuclear Safety Authority (STUK)'));

/** Details of a train are fetched when somebody opens it. */
export function trainPopup(train, fetchTrain) {
  const details = el('div', {}, 'Loading…');
  fetchTrain(train.id).then((t) => details.replaceChildren(...[
    `${train.name.includes(' to ') ? 'From' : `${t.type}, from`} ${t.from} to ${t.to}`, Number.isFinite(t.late) && (t.late > 1 ? `${t.late} min late` : 'On time'), t.next && `Next: ${t.next.name} ${formatTime(t.next.time)}`,
  ].filter(Boolean).map((line) => el('div', {}, line))), (error) => details.replaceChildren(`No details: ${error.message}`));
  return plain(train.name, `${train.speed} km/h`, details);
}

/** notices: what is wrong with the stop now */
export function stopPopup(stop, fetchStopDepartures, open, notices = []) {
  const details = el('div', { class: 'departures' }, 'Loading departures…');
  fetchStopDepartures(stop.id).then((list) => details.replaceChildren(...(list.length ? list.map((d) => el('div', {}, el('button', { type: 'button', class: 'link', onclick: () => open(d) }, `${departureTime(d)} ${d.line}`), ` ${d.to} `, el('span', { class: 'dim' }, lateness(d)))) : ['No departures coming up'])),
    (error) => details.replaceChildren(`No departures: ${error.message}`));
  return popup(stop.name, kindLine([`${stop.mode[0]} stop`, stop.code].filter(Boolean).join(' ')), notices.length > 0 && el('div', { class: 'warn', lang: 'fi' }, notices.slice(0, 2).map(({ title, url }) => el('div', {}, url ? link(url, title) : title))), details);
}

/** Where a departure goes and when it is at each stop. `drawn(run)` is told once it is known, `whole()` shows all of the line. keep: {isOn(), toggle()} or null. later: a promise of those that leave after it, and `open(d)` shows one */
export function runPopup(d, fetchRun, { drawn, whole, keep, later, open }) {
  const details = el('div', { class: 'run' }, d.id ? 'Loading the stops…' : 'The timetable does not tell its stops.');
  const time = (stop) => (Number.isFinite(stop.time) ? departureTime(stop) : '');
  if (d.id) fetchRun(d).then((run) => {
    if (!run.stops.length) return details.replaceChildren('The timetable does not tell its stops.');
    const next = run.stops.slice(1);
    const last = next.at(-1);
    details.replaceChildren(...[
      ...run.notices.slice(0, 3).map((notice) => el('div', { class: 'warn' }, notice.url ? link(notice.url, notice.title) : notice.title)),
      last ? el('div', {}, `${last.name} ${time(last)}, ${next.length === 1 ? 'the next stop' : `${next.length} stops`}`) : el('div', {}, 'It ends here.'),
      next.length > 1 && el('ol', { class: 'run-stops', tabindex: '0', 'aria-label': 'Stops after this one' }, next.map((stop) => el('li', { class: stop.cancelled ? 'warn' : null }, el('b', {}, time(stop)), ` ${stop.name}${stop.cancelled ? ', does not stop' : ''}`))),
      run.onward && el('div', { class: 'dim' }, `Then it goes on as ${run.onward}`),
      (run.bikes || run.wheelchair) && el('div', { class: 'dim' }, [run.wheelchair && 'Wheelchair access', run.bikes && 'Bikes allowed'].filter(Boolean).join(', ')),
      next.length > 0 && el('button', { type: 'button', class: 'link', onclick: whole }, 'Show the whole way on the map'),
    ].filter(Boolean));
    drawn(run);
  }, (error) => { details.replaceChildren(`No stops: ${error.message}`); });
  // Its row is there from the start, so that nothing below it moves.
  const after = later && el('div', { class: 'popup-links later' }, el('span', { class: 'dim' }, 'Then…'));
  later?.then((list) => after.replaceChildren(...(list.length ? [el('span', {}, 'Then'), ...list.map((one) => el('button', { type: 'button', class: 'link', 'aria-label': `The one at ${departureTime(one)}`, onclick: () => open(one) }, departureTime(one)))] : [el('span', { class: 'dim' }, 'No later one known')])),
    () => after.replaceChildren(el('span', { class: 'dim' }, 'Later ones did not load')));
  const box = popup(rideName(d), el('span', { class: d.cancelled || d.late > 2 ? 'error' : null }, `${departureTime(d)} from ${d.stop}${trackOf(d)}, ${lateness(d)}`),
    Number.isFinite(d.distance) && el('span', { class: 'dim' }, `About ${walkMinutes(d)} min on foot from the centre`),
    after, keep && keepButton('this line', keep.isOn, keep.toggle), details);
  box.dataset.name = d.stop; // the buttons are about the stop
  return box;
}
export const runEndPopup = (d, last) => popup(last.name, `${rideName({ ...d, to: '' })} gets here at ${departureTime(last)}`);
/** The way of one departure from its stop on, with the stops. */
export function createRunLayer(map) {
  const group = L.layerGroup().addTo(map);
  return {
    clear: () => group.clearLayers(),
    set({ line, stops, straight }) {
      group.clearLayers();
      // The part before the stop is of no use to somebody who gets on there.
      const from = line.reduce((best, point, i) => { const off = distance(point, stops[0]); return off < best.off ? { i, off } : best; }, { i: 0, off: Infinity }).i;
      for (const [weight, color] of [[8, '#fff'], [4, '#1f6feb']]) group.addLayer(L.polyline(line.slice(from), { color, weight, interactive: false, dashArray: straight && weight === 4 ? '8 8' : null }));
      for (const stop of stops.slice(1)) group.addLayer(L.circleMarker(stop, { radius: 4, color: '#1f6feb', weight: 2, fillColor: '#fff', fillOpacity: 1, bubblingMouseEvents: false })
        // The map closes its popup, and this line with it, before a tap gets here.
        .on('preclick', L.DomEvent.stopPropagation).bindTooltip(`${departureTime(stop)} ${stop.name}`)
        // A finger leaves at once, and would take the name with it.
        .on('click', ({ target }) => setTimeout(() => target.openTooltip(), 60)));
    },
    // Room at the top for the popup at the last stop.
    fit: () => map.fitBounds(L.featureGroup(group.getLayers()).getBounds(), { paddingTopLeft: [40, 190], paddingBottomRight: [40, 40], animate: false }),
  };
}

/** The operator's app is where one pays. Phones have their own links, which open it straight at this vehicle. */
/** The operator's app, on the system this page runs on. */
export function rentalLink(one) {
  const system = /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad/i.test(navigator.userAgent) ? 'ios' : 'web';
  const href = one.links?.[system] || one.links?.web;
  return href ? link(href, one.brand ? `Open in ${one.brand}` : 'Open in the operator’s app') : null;
}
export const garagePopup = (garage) => popup(garage.name, kindLine('Parking garage'), lead(upper(spacesText(garage))), small('City of Oulu / Oulunliikenne'));
export const sportPopup = (s) => (s.listed ? popup(s.name, kindLine(upper(s.facts || SPORTS[s.kind].label)), s.about && el('span', { class: 'dim', lang: 'fi' }, s.about), 'Whether it is in use now is not known here',
  link(hasOulu(s) && ['ski', 'ice'].includes(s.kind) ? 'https://oulu.fluentprogress.fi/outdoors/' : '', 'Maintenance now (City of Oulu)'), link(s.url, 'Website'), link(`https://www.lipas.fi/liikuntapaikat/${s.lipasId}`, 'LIPAS')) : popup(s.name, kindLine(s.facts), lead(upper(sportWords(s, formatTime))), s.algae && `Blue-green algae: ${s.algae.toLowerCase()}`, s.notice && el('span', { lang: 'fi' }, s.notice), link(s.url, 'Website'), link('https://ulkoliikunta.fi/', 'Outdoor Exercise Map of the cities')));
export const boatingPopup = (b) => popup(b.title, kindLine(b.place, b.area), b.kind === 'fault' ? lead(upper(b.text), 'warn') : b.text, small(b.time && `${b.kind === 'fault' ? 'Reported' : `Warning ${b.number}, given`} ${formatDay(b.time)}`, b.kind === 'fault' ? 'Fintraffic / digitraffic.fi' : 'Traficom'));
export const accidentPopup = (a) => popup(HARM_TEXT[a.harm], upper(a.who), `${a.when}${a.hour == null ? '' : `, between ${a.hour} and ${a.hour + 1} o’clock`}`, small('Known to the police', 'Statistics Finland'));
/** All that happened at one place, newest first. */
export function accidentsPopup({ list }) {
  const most = 6;
  const word = { death: ', somebody died', serious: ', serious injury', injury: '' };
  return popup(`${list.length} accidents with injuries here`,
    el('ul', { class: 'plain-list' }, list.slice(0, most).map((a) => el('li', {}, `${a.when}: ${a.who || 'not told who'}${word[a.harm]}`)), list.length > most && el('li', {}, `and ${list.length - most} more`)), small('Known to the police', 'Statistics Finland'));
}
export const heritagePopup = (s) => popup(s.name, kindLine(`${upper(heritageText(s))}${s.years ? ` (${s.years})` : ''}`), s.ancient && 'Protected by law: do not dig, move stones or search it with a metal detector', link(s.url, 'In the register (in Finnish)'));
export const rentalPopup = (one) => popup(one.name, lead(one.kind === 'station' ? stationText(one) : 'Free to take'), rentalLink(one));

export function createArticleLayer() {
  const group = createCrowd('article');
  return {
    layer: group,
    set(articles) {
      group.clearLayers();
      group.addLayers(articles.map((a) => L.marker(a, { icon: badge('W', 'article'), title: a.name, alt: `Wikipedia: ${a.name}` })
        .bindPopup(() => el('div', { class: 'popup' }, el('strong', {}, a.name), a.about && el('div', {}, a.about), a.picture && el('img', { src: a.picture, alt: '', class: 'popup-image' }), link(a.url, `Wikipedia${a.language === 'fi' ? ' (in Finnish)' : ''}`)))));
    },
  };
}

export const gridLabels = (points) => points.filter((p) => Number.isFinite(p.temp)).map((p) => ({
  lat: p.lat, lon: p.lon, title: 'Modelled temperature', label: `${Math.round(p.temp) + 0}°`, color: tempColor(p.temp),
  popup: () => plain('Modelled temperature', formatTemp(p.temp), 'Weather model, not a measurement'),
}));

const ARROWS = ['↓', '↙', '←', '↖', '↑', '↗', '→', '↘'];
/** The arrow shows where the wind blows to. */
export const windLabels = (points) => points.filter((p) => Number.isFinite(p.wind)).map((p) => {
  const arrow = Number.isFinite(p.from) ? ARROWS[Math.round(p.from / 45) % 8] : '';
  return {
    lat: p.lat, lon: p.lon, title: 'Modelled wind', label: `${Math.round(p.wind)} ${arrow}`, color: p.gust >= 21 || p.wind >= 14 ? '#f87171' : p.wind >= 8 ? '#fbbf24' : '#a5d8ff',
    popup: () => plain('Modelled wind', formatWind(p.wind), Number.isFinite(p.gust) && `Gusts ${formatWind(p.gust)}`, 'Weather model, not a measurement'),
  };
});

/** here: {center, offset}: the middle of the area, and how far its clocks are ahead of UTC. */
export function placePopup(place, { center, offset, town, arrival = null }) {
  const local = (arrival ?? Date.now()) + offset;
  const state = arrival ? stateThen(place, local) : stateNow(place, local);
  const pay = arrival ? payThen(place, local) : payNow(place, local);
  const seasons = readSeasons(place.seasons, new Date(local).getUTCMonth() + 1);
  const kind = place.name && placeKind(place);
  const known = [...(place.facts || []).filter((fact) => fact !== placeName(place) && fact !== kind), seasons && !seasons.off && seasons.text].filter(Boolean);
  const box = popup(placeName(place), kindLine(upper(`${kind ? `${kind}, ` : ''}${formatDistance(distance(center, place))} ${direction(center, place)} of the centre${town ? ` of ${town}` : ''}`)),
    place.warn && el('b', { class: 'warn' }, place.warn),
    place.live && lead(place.live.text, place.live.open ? 'open' : place.live.open === false ? 'warn' : ''),
    ...(place.points || []),
    state && !(place.live && place.hours === '24/7') && lead(state.text, state.open ? 'open' : state.open === false ? 'warn' : ''),
    pay && lead(pay.text, pay.open ? 'open' : ''),
    place.hours && place.hours !== '24/7' && `Hours: ${hoursWords(place.hours)}`,
    known.length > 0 && known.join(' · '), place.about,
    el('span', { class: 'popup-links' }, place.phone && el('a', { href: `tel:${place.phone.replace(/[^+\d]/g, '')}` }, `Call ${place.phone}`), link(place.website, 'Website'), link(place.url, 'OpenStreetMap'), place.lipas && link(`https://www.lipas.fi/liikuntapaikat/${place.lipasId}`, 'LIPAS register')),
    place.checked && small(`Somebody checked this in ${new Date(`${place.checked}-15`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`));
  box.dataset.kind = place.category;
  return box;
}

export function createPlacesLayer(here) {
  const group = createCrowd('place');
  const markers = new Map(); // place id -> {marker, place, look}
  let wanted = null; // the place that is being zoomed to
  function show(id) {
    const marker = markers.get(id)?.marker;
    if (!marker) return;
    wanted = id;
    group.open(marker, () => { wanted = null; });
  }
  return {
    layer: group,
    /** Places come in two parts. Pins that stay are kept, so that whoever has one open can read on. */
    set(places) {
      const open = wanted ?? [...markers].find(([, { marker }]) => marker.isPopupOpen())?.[0];
      const added = [];
      const next = new Map();
      for (const place of places) {
        const category = PLACE_CATEGORIES[place.category];
        const title = place.name || category.label;
        const look = `${place.category}|${title}|${place.lat}|${place.lon}`;
        const old = markers.get(place.id);
        if (old?.look === look) { old.place = place; next.set(place.id, old); continue; }
        const entry = { place, look, marker: L.marker(place, { icon: badge(category.badge, 'place'), title, alt: title }) };
        entry.marker.bindPopup(() => placePopup(entry.place, here()));
        next.set(place.id, entry);
        added.push(entry.marker);
      }
      const gone = [...markers].filter(([id, entry]) => next.get(id) !== entry).map(([, entry]) => entry.marker);
      if (gone.length === markers.size) group.clearLayers();
      else if (gone.length) group.removeLayers(gone);
      markers.clear();
      for (const [id, entry] of next) markers.set(id, entry);
      group.addLayers(added);
      // Adding to the groups rebuilds them, which closes the popup of a pin that stayed.
      if (open && markers.has(open) && (added.length || gone.length)) setTimeout(() => show(open), 350);
    },
    /** Zoom to a place and open it, even when it is inside a cluster. */
    show,
  };
}

export function notePin(note, options) {
  const { label, badge: letters } = NOTE_KINDS[note.kind];
  const title = note.text ? `${label}: ${note.text.slice(0, 80)}` : label;
  return L.marker(note, { icon: badge(letters, note.kind === 'hazard' ? 'note pin-hazard' : 'note'), title, alt: title, zIndexOffset: 2500, ...options });
}
export function createNotesLayer(actions) {
  const group = L.layerGroup();
  const markers = new Map();
  let hidden = null;
  return {
    layer: group,
    /** The one that is being edited has a pin of its own. */
    hide(id = null) {
      if (markers.has(hidden)) group.addLayer(markers.get(hidden));
      hidden = id;
      if (markers.has(id)) group.removeLayer(markers.get(id));
    },
    set(notes) {
      group.clearLayers();
      markers.clear();
      for (const note of notes) {
        const { label } = NOTE_KINDS[note.kind];
        const marker = notePin(note);
        marker.bindPopup(() => el('div', { class: 'popup' }, el('strong', {}, label), note.text && el('div', { class: 'note-text' }, note.text),
          el('span', { class: 'dim' }, note.fromLink ? noteOwner(note) : `${noteOwner(note)}, ${formatTime(note.at)}`), el('div', { class: 'actions' }, actions(note))));
        markers.set(note.id, marker);
        if (note.id !== hidden) group.addLayer(marker);
      }
    },
    show: (id) => markers.get(id)?.openPopup(),
  };
}

const hash = (id) => [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
let colors = new Map();
/** Everybody works out the same colours from the same people, without two alike while there are enough. */
export function assignColors(ids) {
  colors = new Map();
  for (const id of [...ids].sort()) {
    const taken = [...colors.values()];
    const start = hash(id);
    const free = PERSON_COLORS.map((_, i) => PERSON_COLORS[(start + i) % PERSON_COLORS.length]).find((color) => !taken.includes(color));
    colors.set(id, free || PERSON_COLORS[start % PERSON_COLORS.length]);
  }
}
export const personColor = (id) => colors.get(id) || PERSON_COLORS[hash(id) % PERSON_COLORS.length];

/** Teammates at their last known place, the routes they share, and spots they point at. */
export function createTeamLayer(map) {
  const group = L.layerGroup();
  const people = L.layerGroup().addTo(group);
  const routes = L.layerGroup().addTo(group);
  const markers = new Map();
  return {
    layer: group,
    setPeople(list) {
      const here = new Set(list.map((person) => person.id));
      for (const [id, marker] of markers) {
        if (here.has(id)) continue;
        people.removeLayer(marker);
        markers.delete(id);
      }
      for (const person of list) {
        const { place, name } = person;
        const icon = L.divIcon({
          className: `person${person.online && Date.now() - place.time < 120000 ? '' : ' person-old'}`, iconSize: [30, 30],
          html: el('span', { style: `background:${personColor(person.id)}` }, initials(name)),
        });
        const content = () => popup(name, `Here ${formatAgo(place.time)}, within ${formatReach(Math.max(10, place.accuracy))}`, !person.online && 'Not connected now');
        // Moving a marker instead of replacing it keeps its popup open.
        const marker = markers.get(person.id);
        if (marker) marker.setLatLng(place).setIcon(icon).setPopupContent(content);
        else {
          const added = L.marker(place, { icon, title: name, alt: `Teammate ${name}`, zIndexOffset: 3000 }).bindPopup(content);
          markers.set(person.id, added);
          people.addLayer(added);
        }
      }
    },
    setRoutes(list) {
      routes.clearLayers();
      for (const route of list) {
        L.polyline(decodeRoute(route.path), { color: personColor(route.from), weight: 4, opacity: 0.9, dashArray: '8 6' })
          .bindPopup(() => popup(route.title || 'Route', `Shared by ${route.name}`)).addTo(routes);
      }
    },
    showPerson: (id) => markers.get(id)?.openPopup(),
    /** A ring that pulses for a few seconds where somebody pointed. */
    point({ lat, lon, name }) {
      const ring = L.marker([lat, lon], { icon: L.divIcon({ className: 'pointer', iconSize: [44, 44] }), interactive: false, zIndexOffset: 2000 })
        .bindTooltip(name, { permanent: true, direction: 'top', offset: [0, -18] }).addTo(map);
      setTimeout(() => ring.remove(), 9000);
    },
  };
}

export const airfieldPopup = (a) => popup(a.name || a.kind, kindLine(a.name && a.kind, a.code), link(a.url, 'OpenStreetMap'));
export function createAirfieldLayer() {
  const group = L.layerGroup();
  return {
    layer: group,
    set(airfields) {
      group.clearLayers();
      for (const a of airfields) {
        const title = a.name || a.kind;
        group.addLayer(L.marker(a, { icon: badge(a.kind === 'Airfield' ? 'A' : 'H', 'air'), title, alt: title })
          .bindPopup(() => airfieldPopup(a)));
      }
    },
  };
}

export const zonePopup = (p) => popup(p.name, lead(p.official || KIND_TEXT[p.kind] ? KIND_TEXT[p.kind] : `Restriction: ${p.restriction}`, p.kind === 'forbidden' ? 'bad' : 'warn'), zoneHeights(p),
  p.message && el('span', { class: 'dim', lang: p.official ? 'fi' : null }, p.message), small(p.official && `Traficom, ${formatDay(Date.parse(p.official))}`));
export function createZoneLayer() {
  const layer = L.geoJSON(null, {
    // Those that begin high up are fainter: they do not stop an ordinary flight.
    style: ({ properties: p }) => ({ color: p.kind === 'forbidden' ? '#ef4444' : '#fb923c', weight: 1.5, fillOpacity: p.start >= 120 ? 0.03 : 0.14, dashArray: p.start > 0 ? '4 4' : null }),
    onEachFeature: ({ properties: p }, shape) => shape.bindPopup(() => zonePopup(p)),
  });
  return {
    layer,
    set(zones) {
      layer.clearLayers();
      if (zones.length) layer.addData({ type: 'FeatureCollection', features: zones });
    },
  };
}

/** Outlines of open imagery, plus at most one image shown on the map at a time. */
/** toggle(image) is what the button in the card of a picture does. */
export function createImageryLayer(map, toggle) {
  const outlines = L.geoJSON(null, {
    style: ({ properties: p }) => ({ color: p.drone ? '#f0abfc' : '#a5b4fc', weight: 1.5, fillOpacity: 0.04 }),
    onEachFeature: ({ properties: p }, shape) => shape.bindPopup(() => {
      const image = p.tiles && all.find(({ id }) => id === p.id);
      const words = () => (shown?.id === p.id ? 'Hide from map' : 'Show on map');
      return popup(p.title, `${p.drone ? 'Drone' : p.platform || 'Unknown source'}, ${p.date}`, p.provider,
        image && el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: ({ currentTarget }) => { toggle(image); currentTarget.textContent = words(); } }, words())));
    }),
  });
  let shown = null;
  let all = [];
  let opacity = 1;
  return {
    layer: outlines,
    set(images) {
      all = images;
      outlines.clearLayers();
      if (images.length) outlines.addData({ type: 'FeatureCollection', features: images.map(({ outline, ...properties }) => ({ type: 'Feature', geometry: outline, properties })) });
    },
    get shownId() { return shown?.id ?? null; },
    setOpacity(value) { opacity = value; shown?.tiles.setOpacity(value); },
    toggle(image) {
      const wasShown = shown?.id === image.id;
      shown?.tiles.remove();
      shown = null;
      if (wasShown) return;
      const bounds = L.geoJSON(image.outline).getBounds();
      shown = {
        id: image.id,
        tiles: L.tileLayer(image.tiles, {
          maxZoom: MAX_ZOOM, zIndex: 3, bounds, opacity,
          attribution: '&copy; <a href="https://openaerialmap.org">OpenAerialMap</a> contributors',
        }).addTo(map),
      };
      map.fitBounds(bounds);
    },
  };
}

/** One satellite picture of the area, under routes and markers. */
export function createSceneLayer(map) {
  let shown = null;
  let opacity = 1;
  return {
    setOpacity(value) { opacity = value; shown?.layer.setOpacity(value); },
    get id() { return shown?.id ?? null; },
    set(id, picture) {
      shown?.layer.remove();
      shown = id ? { id, layer: L.imageOverlay(picture.url, picture.bounds, { pane: 'tilePane', zIndex: 3, opacity, attribution: 'Contains modified Copernicus Sentinel data' }).addTo(map) } : null;
    },
  };
}

/** The researched area: a circle and a draggable centre. */
export function createAreaLayer(map, onMove) {
  // A white line under a blue one stays visible on light maps, dark maps and photos.
  const ring = (color, weight, dashArray) => L.circle([0, 0], { radius: 1, color, weight, dashArray, fill: false, interactive: false });
  const rings = [ring('#fff', 5), ring('#1f5fc4', 3, '8 6')];
  const handle = L.marker([0, 0], {
    draggable: true, zIndexOffset: 1000, title: 'Drag to move the area', alt: 'Centre of the area',
    icon: L.divIcon({ className: 'area-handle', iconSize: [30, 30] }),
  });
  // It lies on top of everything. A tap is meant for what is under it.
  handle.on('click', ({ originalEvent: { clientX, clientY } }) => {
    const under = document.elementsFromPoint(clientX, clientY).map((one) => one.closest('.leaflet-interactive')).find((one) => one && one !== handle.getElement());
    under?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, view: window }));
  });
  handle.on('drag', () => rings.forEach((circle) => circle.setLatLng(handle.getLatLng())));
  handle.on('dragend', () => {
    const { lat, lng } = handle.getLatLng().wrap();
    onMove({ lat, lon: lng });
  });
  return {
    set({ lat, lon }, radius) {
      rings.forEach((circle) => circle.setLatLng([lat, lon]).setRadius(radius).addTo(map));
      handle.setLatLng([lat, lon]).addTo(map);
    },
    bounds: () => rings[0].getBounds(),
    fit: (options) => map.fitBounds(rings[0].getBounds(), options),
  };
}

/**
 * The points of a line that is being made. A tap chooses one, and a small dot halfway along each stretch adds one there.
 * move(index, point), add(index, point, split), pick(index), remove(index); drag(index, point, split) runs on the way.
 * `split` is where the stretch was divided, as from divideAt(). Of add() it is null when the dot was tapped, so `point` is that.
 */
function createHandles(map, { name, className = '', size, zIndexOffset, move, add, pick, remove, drag }) {
  const group = L.layerGroup().addTo(map);
  const between = L.layerGroup().addTo(map);
  const ROOM = 36; // px from a dot to the points beside it, so that a finger hits the right one
  let points = [];
  let lines = []; // the stretches between them
  let held = false; // a finger is dragging one: it is not taken away from it
  let grew = 0; // when a point was added: the second of two quick taps does not choose it
  const start = () => { held = true; };
  const drop = (done) => () => { held = false; done(); };
  const at = (marker) => { const { lat, lng } = marker.getLatLng(); return { lat, lon: lng }; };
  const marker = (point, title, classes, pixels, options) => L.marker(point, { icon: L.divIcon({ className: `route-handle ${className} ${classes}`, iconSize: [pixels, pixels] }), title, alt: title, ...options });
  /** Where the dot of a stretch goes: halfway, or when that is out of sight, on the part that is in the middle of the view. */
  function placeFor(line, view, centre) {
    const place = (point) => map.latLngToContainerPoint(point);
    const ends = [place(line[0]), place(line.at(-1))];
    const fits = (spot) => view.contains(spot) && ends.every((end) => end.distanceTo(spot) >= ROOM);
    const halfway = middleOf(line);
    if (fits(place(halfway))) return halfway;
    const spots = line.map(place);
    let best = null;
    for (let i = 0; i < spots.length - 1; i++) {
      const [a, b] = [spots[i], spots[i + 1]];
      const [from, to] = L.LineUtil.clipSegment(a, b, view) || [];
      if (!from) continue;
      const steps = Math.ceil(from.distanceTo(to) / 20) || 1;
      for (let step = 0; step <= steps; step++) {
        const spot = from.add(to.subtract(from).multiplyBy(step / steps));
        const away = spot.distanceTo(centre);
        if ((!best || away < best.away) && fits(spot)) best = { away, i, part: a.distanceTo(spot) / (a.distanceTo(b) || 1) };
      }
    }
    return best && divideAt(line, best.i, best.part);
  }
  let dots = [];
  function drawMiddles() {
    if (held) return;
    const focused = dots.findIndex((dot) => dot?.getElement() === document.activeElement);
    between.clearLayers();
    const size = map.getSize();
    const view = L.bounds([12, 12], [size.x - 12, size.y - 12]);
    dots = lines.map((line, i) => {
      const spot = placeFor(line, view, size.divideBy(2));
      if (!spot) return null;
      const dot = marker(spot, `Add a point between ${i + 1} and ${i + 2}`, 'route-middle', 10, { draggable: true, zIndexOffset: zIndexOffset - 50 });
      dot.on('click', () => add(i + 1, spot, null)).on('dragstart', start).on('drag', () => drag(i + 1, at(dot), spot)).on('dragend', drop(() => add(i + 1, at(dot), spot)));
      between.addLayer(dot);
      return dot;
    });
    dots[focused]?.getElement().focus({ preventScroll: true });
  }
  map.on('moveend', drawMiddles);
  return {
    set(next, { editable, chosen = -1 }) {
      if (held) return;
      if (next.length > points.length) grew = performance.now();
      const focused = group.getLayers().findIndex((layer) => layer.getElement() === document.activeElement);
      const added = between.getLayers().some((layer) => layer.getElement() === document.activeElement);
      points = next;
      lines = editable ? next.slice(1).map((stop, i) => lineBetween(next[i], stop)) : [];
      group.clearLayers();
      points.forEach((point, i) => {
        const handle = marker(point, `${name} ${i + 1}${i === chosen ? ', chosen' : ''}`, i === chosen ? 'chosen' : '', size, { draggable: editable, interactive: editable, zIndexOffset });
        handle.on('click', () => performance.now() - grew > 350 && pick(i)).on('dragstart', start).on('drag', () => drag(i, at(handle), null)).on('dragend', drop(() => move(i, at(handle))));
        group.addLayer(handle);
        if (editable) handle.getElement().addEventListener('keydown', (event) => { if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(i); } });
      });
      drawMiddles();
      const back = added ? chosen : Math.min(focused, points.length - 1);
      if (editable && back >= 0) group.getLayers()[back].getElement().focus({ preventScroll: true });
    },
  };
}

/** The planned route. */
export function createRouteLayer(map, edit) {
  const line = L.polyline([], { color: '#ff5fa2', weight: 4, interactive: false }).addTo(map);
  let preview = null;
  const handles = createHandles(map, { name: 'Route point', size: 14, zIndexOffset: 900, ...edit, drag: (...args) => preview(...args) });
  const cursor = L.circleMarker([0, 0], { radius: 6, color: '#fff', weight: 2, fillColor: '#ff5fa2', fillOpacity: 1, interactive: false });
  const marked = L.layerGroup().addTo(map);
  return {
    /** drawing: the points can be changed. Else a finger that moves the map could change the route unnoticed. */
    set(stops, drawing = false, chosen = -1) {
      marked.clearLayers();
      line.setLatLngs(flatten(stops));
      cursor.remove();
      const ends = stops.length > 1 ? [stops[0], stops.at(-1)] : stops;
      preview = (index, point, split) => line.setLatLngs(flatten(pullStop(stops, index, point, (spot) => map.getBounds().contains(spot), split).stops));
      handles.set(drawing ? stops : ends, { editable: drawing, chosen });
    },
    /** Marks parts of the route: lines of points, in one colour. */
    mark(lines, color) {
      marked.clearLayers();
      for (const [weight, shade] of [[10, '#fff'], [6, color]]) marked.addLayer(L.polyline(lines, { color: shade, weight, interactive: false }));
    },
    /** Being followed, it looks like the way that Directions showed. */
    guide(on) { line.setStyle(on ? { color: '#1f6feb', weight: 5 } : { color: '#ff5fa2', weight: 4 }); },
    showPoint(point) {
      if (point) cursor.setLatLng(point).addTo(map);
      else cursor.remove();
    },
    fit: () => line.getLatLngs().length > 1 && map.fitBounds(line.getBounds(), { padding: [30, 30] }),
  };
}

/** Suggested round trips, each in its colour and with its number. pick(index) runs on a click. */
export function createLoopLayer(map, pick) {
  const group = L.layerGroup().addTo(map);
  let lines = [];
  return {
    set(loops) {
      group.clearLayers();
      lines = loops.map(({ points, color }, i) => {
        group.addLayer(L.polyline(points, { color: '#fff', weight: 8, opacity: 0.8, interactive: false }));
        const line = L.polyline(points, { color, weight: 5, className: 'loop-line' }).on('click', (event) => { L.DomEvent.stop(event); pick(i); });
        // Farthest from the start, where the loops are farthest from each other.
        const far = points.reduce((a, b) => (distance(points[0], b) > distance(points[0], a) ? b : a));
        const badge = L.marker(far, { icon: L.divIcon({ className: 'loop-number', html: el('span', { style: `background:${color}` }, String(i + 1)), iconSize: [24, 24] }), title: `Round trip ${i + 1}`, alt: `Round trip ${i + 1}`, zIndexOffset: 700 }).on('click', () => pick(i));
        group.addLayer(line).addLayer(badge);
        return line;
      });
    },
    /** Brings one forward and fades the others; null shows all alike. */
    highlight(index) {
      lines.forEach((line, i) => line.setStyle({ opacity: index == null || i === index ? 1 : 0.25, weight: i === index ? 7 : 5 }));
      lines[index]?.bringToFront();
    },
    fit: () => lines.length && map.fitBounds(lines.reduce((bounds, line) => bounds.extend(line.getBounds()), L.latLngBounds([])), { padding: [30, 30] }),
  };
}

/** Recorded tracks: a line for every part, dashed where the way in between is not known. */
export function createTrackLayer(map, color) {
  const lines = L.layerGroup().addTo(map);
  return {
    set(parts) {
      lines.clearLayers();
      if (!parts.length) return;
      for (const [weight, shade] of [[7, '#fff'], [4, color]]) lines.addLayer(L.polyline(parts, { color: shade, weight, interactive: false }));
      const gaps = parts.slice(1).map((part, i) => [parts[i].at(-1), part[0]]);
      if (gaps.length) lines.addLayer(L.polyline(gaps, { color, weight: 3, dashArray: '2 7', interactive: false }));
    },
    fit: (parts) => map.fitBounds(L.latLngBounds(parts.flat()), { padding: [30, 30], maxZoom: 17 }),
  };
}

/** Every recorded track or saved route at once. The lines let each other through, so where you go often is the strongest. partsOf(one) -> its lines of points */
export function createAllLinesLayer(color, partsOf, popupOf) {
  const layer = L.layerGroup();
  return {
    layer,
    set(all) {
      layer.clearLayers();
      for (const one of all) {
        const faint = { color, weight: 4, opacity: 0.45 };
        const line = L.polyline(partsOf(one), { ...faint, interactive: false });
        layer.addLayer(line);
        // Wide enough for a finger. The one that was tapped stands out while its card is open.
        layer.addLayer(L.polyline(partsOf(one), { weight: 18, opacity: 0 }).bindPopup(() => popupOf(one))
          .on('popupopen', () => line.setStyle({ weight: 6, opacity: 1 })).on('popupclose', () => line.setStyle(faint)));
      }
    },
    bounds: (all) => L.latLngBounds(all.flatMap((one) => partsOf(one).flat())),
  };
}

/** What is in the map files somebody opened. On a canvas under the routes and pins, because a file can hold thousands of things. */
export function createMapFileLayer(map) {
  const layer = L.layerGroup();
  let renderer = null;
  const card = (item, file) => popup(nameOfItem(item), item.about, small(`From your file ${file.name}`), item.link && link(item.link, 'Link in the file'));
  return {
    layer,
    set(files) {
      if (!renderer) {
        map.createPane('mapfiles').style.zIndex = 388;
        renderer = L.canvas({ pane: 'mapfiles', tolerance: 8 });
      }
      layer.clearLayers();
      for (const file of files) {
        for (const item of file.items) {
          const color = item.color || file.color;
          const style = { renderer, pane: 'mapfiles', color, weight: item.kind === 'line' ? 4 : 2, opacity: 0.9, fillColor: color, fillOpacity: 0.2 };
          const shape = L.geoJSON(item.geometry, { pane: 'mapfiles', style: () => (item.kind === 'point' ? {} : style), pointToLayer: (_, at) => L.circleMarker(at, { ...style, radius: file.items.length > 500 ? 5 : 7, color: '#14171d', weight: 2, fillOpacity: 1 }) });
          shape.bindPopup(() => card(item, file));
          layer.addLayer(shape);
        }
      }
    },
    show: (item, file) => L.popup().setLatLng(item).setContent(card(item, file)).openOn(map),
    bounds: (files) => L.latLngBounds(files.flatMap((file) => boundsOf(file.items))),
  };
}

/** Yourself on the way: the part of the route behind you, how accurate the position is, and which way you go. */
export function createFollowLayer(map) {
  const done = L.polyline([], { color: '#14171d', weight: 5, opacity: 0.75, interactive: false });
  const around = L.circle([0, 0], { radius: 0, color: '#2f80ff', weight: 1, fillOpacity: 0.12, interactive: false });
  const arrow = el('i');
  const dot = L.marker([0, 0], { icon: L.divIcon({ className: 'follow-dot', iconSize: [20, 20], html: arrow }), interactive: false, keyboard: false, alt: 'You', zIndexOffset: 1200 });
  const all = L.layerGroup([done, around, dot]);
  return {
    set(place, points) {
      done.setLatLngs(points);
      around.setLatLng(place).setRadius(place.accuracy || 0);
      dot.setLatLng(place);
      all.addTo(map);
      arrow.hidden = place.heading == null;
      arrow.style.transform = `rotate(${place.heading || 0}deg)`;
    },
    show: (place) => map.setView(place, Math.max(map.getZoom(), 15)),
    clear: () => all.remove(),
  };
}

/** What is being measured: a line, its closing side and inside from three points on, and what blocks the view. */
export function createMeasureLayer(map, edit) {
  const shape = L.polygon([], { stroke: false, fillColor: '#ffb000', fillOpacity: 0.18, interactive: false }).addTo(map);
  const outline = L.polyline([], { color: '#14171d', weight: 6, interactive: false }).addTo(map);
  const line = L.polyline([], { color: '#ffb000', weight: 3, interactive: false }).addTo(map);
  const closing = L.polyline([], { color: '#ffb000', weight: 2, dashArray: '4 6', interactive: false }).addTo(map);
  const mark = L.layerGroup().addTo(map);
  let current = [];
  const drawLines = (points) => {
    [outline, line].forEach((path) => path.setLatLngs(points));
    shape.setLatLngs(points.length > 2 ? points : []);
    closing.setLatLngs(points.length > 2 ? [points.at(-1), points[0]] : []);
  };
  const handles = createHandles(map, {
    name: 'Measuring point', className: 'measure-handle', size: 16, zIndexOffset: 1100, ...edit,
    drag: (index, point, split) => drawLines(split ? current.toSpliced(index, 0, point) : current.with(index, point)),
  });
  return {
    set(points, blocked, chosen) {
      current = points;
      drawLines(points);
      handles.set(points, { editable: true, chosen });
      mark.clearLayers();
      if (blocked) mark.addLayer(L.circleMarker(blocked, { radius: 8, color: '#fff', weight: 2, fillColor: '#d92626', fillOpacity: 1, interactive: false }));
    },
  };
}

/** A planned trip: solid where you ride, dashed on foot. */
export function createTripLayer(map, popupOf) {
  const group = L.featureGroup().addTo(map);
  const offers = L.featureGroup().addTo(map);
  return {
    show(place) {
      const marker = offers.getLayers().find((one) => distance({ lat: one.getLatLng().lat, lon: one.getLatLng().lng }, place) < 1);
      if (!marker) return;
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14), { animate: false });
      marker.openPopup();
    },
    /** Close enough to tell the possible stops around a place apart. */
    around: (place, some) => map.fitBounds(L.latLngBounds([place, ...some].map(({ lat, lon }) => [lat, lon])), { padding: [40, 40], maxZoom: 17 }),
    /** Possible stops, to choose from. */
    offer(places) {
      offers.clearLayers();
      for (const place of places) offers.addLayer(L.marker(place, { icon: badge(PLACE_CATEGORIES[place.category].badge, 'offer'), title: placeName(place), alt: `Possible stop: ${placeName(place)}`, zIndexOffset: 2400 }).bindPopup(() => popupOf(place), { maxWidth: 290, autoPanPaddingTopLeft: [10, 60] }));
    },
    /** from: a chosen start. Where somebody is or the centre has its own mark. */
    set(trip, to, via = [], from = null) {
      group.clearLayers();
      if (from) group.addLayer(L.marker(from, { icon: badge('From', 'trip pin-from'), title: from.name, alt: `Start: ${from.name}`, zIndexOffset: 2450 }));
      via.filter((stop) => !stop.around).forEach((stop, i) => group.addLayer(L.marker(stop, { icon: badge(String(i + 1), 'trip'), title: stop.name, alt: `Stop ${i + 1}: ${stop.name}`, zIndexOffset: 2500 })));
      if (to) group.addLayer(L.marker(to, { icon: badge('To', 'trip'), title: to.name, alt: `Destination: ${to.name}`, zIndexOffset: 2600 }));
      for (const { hire } of trip?.legs || []) {
        if (hire) group.addLayer(L.marker(hire, { icon: badge(hire.kind === 'scooter' ? 'Sc' : 'Bi', 'trip'), title: hire.name, alt: `Take it here: ${hire.name}`, zIndexOffset: 2550 }).bindPopup(() => (hire.one ? rentalPopup(hire.one) : popup(hire.name, 'Could not be checked'))));
      }
      for (const leg of trip?.legs || []) {
        const dash = leg.mode !== 'Walk' || !['transit', 'hire'].includes(trip.mode) ? null : '2 9';
        for (const [weight, color] of [[9, '#fff'], [5, '#1f6feb']]) group.addLayer(L.polyline(leg.points, { color, weight, dashArray: dash, interactive: false }));
      }
    },
    fit: () => group.getLayers().length && map.fitBounds(group.getBounds(), { padding: [40, 40], maxZoom: 16 }),
  };
}
