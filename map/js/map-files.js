// Maps that somebody has as a file: KML and KMZ (Google My Maps, Google Earth), GeoJSON and GPX.
// What is in them stays in this browser. Everything in a file is text by others: it is only ever shown as plain text.
import { plainText } from './media.js';
import { distance, nearestOnSegment, safeUrl, store, validPoint } from './util.js';
import { insideZone } from './zones.js';

/** Files larger than this would make a phone stop. */
export const MAX_BYTES = 20e6;
const MAX_TEXT = 80e6; // of a packed file, once it is open
export const MAX_ITEMS = 5000;
export const ACCEPT = '.kml,.kmz,.geojson,.json,.gpx';
export const isMapFile = (name) => /\.(kml|kmz|geojson|json|gpx)$/i.test(name);
/** For what has no colour of its own: one for each file. */
const COLORS = ['#ffd166', '#5eead4', '#f472b6', '#a5b4fc', '#fb923c'];

const short = (words, most) => (words.length > most ? `${words.slice(0, most).replace(/\s\S*$/, '')}…` : words);
const isColor = (value) => typeof value === 'string' && /^#([\da-f]{3}|[\da-f]{6})$/i.test(value);
const KINDS = { Point: 'point', MultiPoint: 'point', LineString: 'line', MultiLineString: 'line', Polygon: 'area', MultiPolygon: 'area' };
const DEPTH = { Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3 };

/** The coordinates with nothing but numbers in them, or null when they are not places on Earth. */
function clean(coordinates, depth) {
  if (!Array.isArray(coordinates)) return null;
  if (!depth) return validPoint(coordinates[1], coordinates[0]) ? [coordinates[0], coordinates[1]] : null;
  const parts = coordinates.map((part) => clean(part, depth - 1)).filter(Boolean);
  return parts.length ? parts : null;
}
const flat = (coordinates) => (typeof coordinates[0] === 'number' ? [coordinates] : coordinates.flatMap(flat));

/** One thing on the map, or null when it has no usable shape. */
function toItem({ geometry, name, about, link, color }) {
  const kind = KINDS[geometry?.type];
  const coordinates = kind && clean(geometry.coordinates, DEPTH[geometry.type]);
  if (!coordinates) return null;
  const points = flat(coordinates);
  const [lons, lats] = [points.map(([lon]) => lon), points.map(([, lat]) => lat)];
  const middle = (list) => { let [low, high] = [Infinity, -Infinity]; for (const one of list) { low = Math.min(low, one); high = Math.max(high, one); } return (low + high) / 2; };
  // The card of a line opens on the line, not beside it.
  const [lon, lat] = kind === 'area' ? [middle(lons), middle(lats)] : points[Math.floor(points.length / 2)];
  return { kind, name: short(String(name ?? '').trim(), 120), about: short(String(about ?? '').trim(), 600), link: safeUrl(link) || null, color: isColor(color) ? color : null, lat, lon, geometry: { type: geometry.type, coordinates } };
}

const NAMES = ['name', 'title', 'nimi', 'nimi_fi', 'name_fi', 'label'];
const ABOUTS = ['description', 'desc', 'about', 'kuvaus', 'comment', 'notes'];
const COLOR_NAMES = ['marker-color', 'stroke', 'fill', 'color'];
/** Any GeoJSON -> items. */
export function itemsFromGeoJson(data) {
  const features = data?.type === 'FeatureCollection' && Array.isArray(data.features) ? data.features : data?.type === 'Feature' ? [data] : data?.type in DEPTH || data?.type === 'GeometryCollection' ? [{ geometry: data }] : null;
  if (!features) throw new Error('it is not a GeoJSON file');
  return features.flatMap((feature) => {
    const all = feature?.properties && typeof feature.properties === 'object' ? feature.properties : {};
    const plain = Object.entries(all).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value) && value !== '');
    const find = (names) => plain.find(([key]) => names.includes(key.toLowerCase()));
    const [name, about] = [find(NAMES), find(ABOUTS)];
    // Without a description, the first of what else is known.
    const rest = plain.filter((pair) => pair !== name && !COLOR_NAMES.includes(pair[0]) && !/^(stroke|fill|marker|styleUrl|id$|fid$|objectid$)/i.test(pair[0]) && !safeUrl(pair[1]));
    const link = plain.find(([, value]) => typeof value === 'string' && safeUrl(value));
    const color = COLOR_NAMES.map((key) => all[key]).find(isColor);
    const shapes = feature?.geometry?.type === 'GeometryCollection' ? feature.geometry.geometries || [] : [feature?.geometry];
    return shapes.map((geometry) => toItem({ geometry, color, name: name?.[1], link: link?.[1], about: about ? plainText(String(about[1])) : rest.slice(0, 6).map(([key, value]) => `${key}: ${value}`).join(', ') }));
  }).filter(Boolean);
}

/** KML writes colours as aabbggrr. */
export const kmlColor = (text) => { const [, b, g, r] = /^\s*#?[\da-f]{2}([\da-f]{2})([\da-f]{2})([\da-f]{2})\s*$/i.exec(text || '') || []; return r ? `#${r}${g}${b}`.toLowerCase() : null; };
/** "lon,lat,height lon,lat" -> [[lon, lat]] */
export const kmlPoints = (text) => (text || '').trim().split(/\s+/).map((one) => one.split(',').slice(0, 2).map(Number)).filter(([lon, lat]) => validPoint(lat, lon));

const kids = (node, tag) => [...node.children].filter((child) => child.localName === tag);
const within = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];
const textOf = (node, tag) => kids(node, tag)[0]?.textContent.trim() || '';
const firstLink = (html) => /https?:\/\/[^\s"'<>]+/.exec(html)?.[0];

function fromKml(xml) {
  const colorIn = (style) => ['IconStyle', 'LineStyle', 'PolyStyle'].map((part) => within(style, part)[0]).map((part) => part && kmlColor(textOf(part, 'color'))).filter(Boolean);
  const styles = new Map(within(xml, 'Style').filter((style) => style.id).map((style) => [`#${style.id}`, colorIn(style)]));
  for (const map of within(xml, 'StyleMap')) styles.set(`#${map.id}`, styles.get(within(map, 'styleUrl')[0]?.textContent.trim()) || []);
  const shapesOf = (node) => [...node.children].flatMap((part) => {
    if (part.localName === 'MultiGeometry') return shapesOf(part);
    if (part.localName === 'Point') return [{ type: 'Point', coordinates: kmlPoints(within(part, 'coordinates')[0]?.textContent)[0] }];
    if (part.localName === 'LineString' || part.localName === 'LinearRing') return [{ type: 'LineString', coordinates: kmlPoints(within(part, 'coordinates')[0]?.textContent) }];
    if (part.localName === 'Track') return [{ type: 'LineString', coordinates: kmlPoints(within(part, 'coord').map((one) => one.textContent.trim().split(/\s+/).join(',')).join(' ')) }];
    if (part.localName === 'MultiTrack') return shapesOf(part);
    if (part.localName === 'Polygon') return [{ type: 'Polygon', coordinates: [...within(part, 'outerBoundaryIs'), ...within(part, 'innerBoundaryIs')].map((ring) => kmlPoints(within(ring, 'coordinates')[0]?.textContent)) }];
    return [];
  });
  const marks = within(xml, 'Placemark');
  if (!marks.length && within(xml, 'NetworkLink').length) throw new Error('it only points to a map online. Export it again with everything in the file');
  return marks.flatMap((mark) => {
    const html = textOf(mark, 'description');
    const more = within(mark, 'Data').map((one) => [one.getAttribute('name'), textOf(one, 'value')]).filter(([name, value]) => value && !/^gx_/.test(name));
    const about = plainText(html) || more.slice(0, 6).map(([name, value]) => `${name}: ${plainText(value)}`).join(', ');
    const [own] = kids(mark, 'Style').flatMap(colorIn);
    return shapesOf(mark).map((geometry) => toItem({ geometry, name: textOf(mark, 'name'), about, link: firstLink(html), color: own || (styles.get(textOf(mark, 'styleUrl')) || [])[0] }));
  });
}
function fromGpx(xml) {
  const points = (nodes) => nodes.map((node) => [parseFloat(node.getAttribute('lon')), parseFloat(node.getAttribute('lat'))]);
  const words = (node) => ({ name: textOf(node, 'name'), about: plainText(textOf(node, 'desc') || textOf(node, 'cmt')), link: kids(node, 'link')[0]?.getAttribute('href') });
  return [
    ...within(xml, 'wpt').map((node) => toItem({ ...words(node), geometry: { type: 'Point', coordinates: points([node])[0] } })),
    ...within(xml, 'trk').map((node) => toItem({ ...words(node), geometry: { type: 'MultiLineString', coordinates: within(node, 'trkseg').map((part) => points(within(part, 'trkpt'))) } })),
    ...within(xml, 'rte').map((node) => toItem({ ...words(node), geometry: { type: 'LineString', coordinates: points(within(node, 'rtept')) } })),
  ];
}
/** KML or GPX -> items. Browser only. */
function itemsFromXml(text) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('it is damaged, or not a map file');
  const kind = xml.documentElement.localName;
  if (kind !== 'kml' && kind !== 'gpx') throw new Error('it is not a map file');
  return (kind === 'kml' ? fromKml(xml) : fromGpx(xml)).filter(Boolean);
}

/** The map inside a packed KMZ file, as bytes. */
export async function unpackKmz(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('the packed file is damaged');
  const names = new TextDecoder();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) break;
    const [method, size, nameLength, extra, comment, head] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
    if (names.decode(bytes.subarray(at + 46, at + 46 + nameLength)).toLowerCase().endsWith('.kml')) {
      const start = head + 30 + view.getUint16(head + 26, true) + view.getUint16(head + 28, true);
      const packed = bytes.subarray(start, start + size);
      if (method === 0) return packed;
      if (method !== 8) throw new Error('it is packed in a way that is not known here');
      // Read piece by piece, because a small file can unpack to an endless one.
      const parts = [];
      let total = 0;
      for await (const part of new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))) {
        total += part.length;
        if (total > MAX_TEXT) throw new Error('it is too big');
        parts.push(part);
      }
      return new Uint8Array(await new Blob(parts).arrayBuffer());
    }
    at += 46 + nameLength + extra + comment;
  }
  throw new Error('there is no map in the packed file');
}

/** A file -> {name, items, left}. left: how many did not fit. Throws with what is wrong, in words that follow "because". */
export async function readMapFile(file) {
  if (file.size > MAX_BYTES) throw new Error(`it is over ${MAX_BYTES / 1e6} MB`);
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) bytes = await unpackKmz(bytes);
  const [, encoding = 'utf-8'] = /encoding=["']([\w-]+)/.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 200))) || [];
  let text;
  try { text = new TextDecoder(encoding).decode(bytes); } catch { text = new TextDecoder().decode(bytes); }
  let items;
  if (/^\s*[{[]/.test(text)) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('it is damaged'); }
    items = itemsFromGeoJson(data);
  } else items = itemsFromXml(text.trimStart());
  if (!items.length) throw new Error('it has nothing with a place on the map');
  return { name: file.name.replace(/\.\w+$/, '').slice(0, 60) || 'Map', items: items.slice(0, MAX_ITEMS), left: Math.max(0, items.length - MAX_ITEMS) };
}

/** [[south, west], [north, east]] around items. */
export function boundsOf(items) {
  let [south, west, north, east] = [90, 180, -90, -180];
  for (const { geometry } of items) for (const [lon, lat] of flat(geometry.coordinates)) { south = Math.min(south, lat); north = Math.max(north, lat); west = Math.min(west, lon); east = Math.max(east, lon); }
  return [[south, west], [north, east]];
}
const NAMES_OF = { point: ['place', 'places'], line: ['line', 'lines'], area: ['area', 'areas'] };
/** "12 places, 3 lines" */
export const countItems = (items) => Object.entries(NAMES_OF).map(([kind, [one, many]]) => [items.filter((item) => item.kind === kind).length, one, many]).filter(([count]) => count).map(([count, one, many]) => `${count} ${count === 1 ? one : many}`).join(', ');
export const nameOfItem = (item) => item.name || { point: 'Place', line: 'Line', area: 'Area' }[item.kind];

/** Metres from the point to the nearest part of it, 0 inside an area. */
export function awayFrom(point, { kind, geometry }) {
  if (kind === 'point') return Math.min(...flat(geometry.coordinates).map(([lon, lat]) => distance(point, { lat, lon })));
  if (kind === 'area' && insideZone(point, geometry)) return 0;
  const lines = { LineString: (all) => [all], MultiLineString: (all) => all, Polygon: (all) => all, MultiPolygon: (all) => all.flat() }[geometry.type](geometry.coordinates);
  let nearest = Infinity;
  for (const line of lines) {
    if (line.length === 1) nearest = Math.min(nearest, distance(point, { lat: line[0][1], lon: line[0][0] }));
    for (let i = 1; i < line.length; i += 1) nearest = Math.min(nearest, nearestOnSegment(point, { lat: line[i - 1][1], lon: line[i - 1][0] }, { lat: line[i][1], lon: line[i][0] }).distance);
  }
  return nearest;
}
/** What reaches into the circle, nearest first, with its file and how far it is. */
export const itemsAround = (files, center, radius) => files.flatMap((file) => file.items.map((item) => ({ ...item, item, file, distance: awayFrom(center, item) })))
  .filter((one) => one.distance <= radius).sort((a, b) => a.distance - b.distance);

export const freeColor = (files) => COLORS.find((color) => !files.some((file) => file.color === color)) || COLORS[files.length % COLORS.length];

// --- Kept in this browser: a list of the files, and what is in each -------------------------------------
const CACHE = 'own-maps-1'; // sw.js only tidies away names that start with "map-"
const addressOf = (id) => `./own-maps/${id}.json`;
/** All kept files with what is in them. One that the browser has thrown away is left out. */
export async function openFiles() {
  const list = store.get('mapFiles', []);
  if (!Array.isArray(list) || !list.length || !globalThis.caches) return [];
  const cache = await caches.open(CACHE);
  const files = await Promise.all(list.map(async (one) => { try { return { ...one, items: await (await cache.match(addressOf(one.id))).json() }; } catch { return null; } }));
  return files.filter(Boolean);
}
/** Whether the browser took it. */
export async function keepFile(file) {
  try {
    await (await caches.open(CACHE)).put(addressOf(file.id), new Response(JSON.stringify(file.items), { headers: { 'Content-Type': 'application/json' } }));
    return true;
  } catch { return false; }
}
export const keepList = (files) => store.set('mapFiles', files.map(({ id, name, color, time, hidden, left }) => ({ id, name, color, time, hidden, left })));
export const dropFile = async (file) => { try { await (await caches.open(CACHE)).delete(addressOf(file.id)); } catch { /* it is gone either way */ } };
