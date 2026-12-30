// Draws a plain outdoor map from saved areas, one square at a time.
import { meets, openPack, packBox, packs } from './packs.js';
import { METRES_PER_DEGREE } from './util.js';

const SIZE = 256;
const LAND = '#f3f0e6';
const ELSEWHERE = '#d9d6cc';
const WATER = '#a8cfe8';
const LABEL_MARGIN = 160;
const COVER = { forest: '#cde2b6', open: '#e3edc3', field: '#f7edc6', built: '#e7e1d9', rock: '#d9d6d1', sand: '#f6e6b0' };
const MARSH = '#7fb0cf';
const BUILDING = '#b9aca0';
const BUILDINGS_FROM = 14;

/** From wide roads to narrow paths: colour, width close in, dashes, and the zoom from which it is drawn. */
const WAYS = [
  { of: /^(path|bridleway|steps)$/, color: '#a8322d', width: 1.6, dash: [5, 3], from: 12 },
  { of: /^(footway|pedestrian)$/, color: '#a8322d', width: 1.3, dash: [2, 2.5], from: 14 },
  { of: /^cycleway$/, color: '#2f62ad', width: 1.6, dash: [6, 2], from: 13 },
  { of: /^track$/, color: '#7d5f2c', width: 1.8, dash: [8, 3], from: 12 },
  { of: /^(residential|unclassified|living_street|road|service)$/, color: '#ffffff', edge: '#a9a393', width: 3.5, from: 12 },
  { of: /^(secondary|tertiary)(_link)?$/, color: '#f8dc7c', edge: '#a38b3a', width: 5, from: 9 },
  { of: /^(motorway|trunk|primary)(_link)?$/, color: '#f0a35c', edge: '#9c6129', width: 6, from: 5 },
];
const LINES = { stream: { color: '#6aa9d2', width: 1, from: 13 }, canal: { color: '#6aa9d2', width: 2, from: 11 }, river: { color: '#6aa9d2', width: 2.4, from: 10 }, coastline: { color: '#3c7fae', width: 1.6, from: 5 }, power: { color: '#9a96a6', width: 0.8, from: 13 }, line: { color: '#9a96a6', width: 0.8, from: 13 }, rail: { color: '#66666e', width: 0.9, from: 9 }, light_rail: { color: '#66666e', width: 0.9, from: 12 } };
const NAMES = { city: [15, 5], town: [14, 8], suburb: [12, 11], village: [12, 11], island: [11, 13], hamlet: [11, 13], neighbourhood: [11, 14], locality: [10, 14] };

/** World pixels at a zoom level. */
const spot = ({ lat, lon }, z) => {
  const n = SIZE * 2 ** z;
  return { x: ((lon + 180) / 360) * n, y: ((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2) * n };
};
/** The names that fit at a zoom level without touching each other: the most important ones win. The same for every square. */
export function placeNames({ names, water }, z) {
  const wanted = [
    ...names.filter(({ kind }) => NAMES[kind]?.[1] <= z).map((name) => ({ ...name, size: NAMES[name.kind][0], rank: NAMES[name.kind][1] })),
    ...water.filter(({ name }) => name).map(({ name, box }) => ({ name, lat: (box.north + box.south) / 2, lon: (box.west + box.east) / 2, size: 11, rank: 13, lake: true, room: spot({ lat: 0, lon: box.east }, z).x - spot({ lat: 0, lon: box.west }, z).x }))
      .filter(({ name, room }) => room > name.length * 5).sort((a, b) => b.room - a.room),
  ].sort((a, b) => a.rank - b.rank);
  const taken = [];
  return wanted.filter(({ name, size, ...point }) => {
    const { x, y } = spot(point, z);
    const [w, h] = [name.length * size * 0.33 + 3, size * 0.7 + 2];
    if (taken.some((t) => Math.abs(t.x - x) < t.w + w && Math.abs(t.y - y) < t.h + h)) return false;
    taken.push({ x, y, w, h });
    return true;
  });
}
const placed = new WeakMap(); // saved area -> {zoom: names}
function namesAt(content, z) {
  if (!placed.has(content.names)) placed.set(content.names, {});
  return placed.get(content.names)[z] ??= placeNames(content, z);
}

export const styleOf = (highway) => WAYS.find(({ of }) => of.test(highway || ''));

const lonOf = (x, n) => (x / n) * 360 - 180;
const latOf = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180 / Math.PI;
/** The ground that a square covers, with `margin` pixels around it. */
export function tileBox({ x, y, z }, margin = 0) {
  const n = 2 ** z;
  const m = margin / SIZE;
  return { west: lonOf(x - m, n), east: lonOf(x + 1 + m, n), north: latOf(y - m, n), south: latOf(y + 1 + m, n) };
}

/** Short blue dashes in rows, the usual sign for marsh. Its size divides that of a square, so the rows go on in the next one. */
function marshPattern(pen) {
  const picture = document.createElement('canvas');
  picture.width = picture.height = 16;
  const mark = picture.getContext('2d');
  mark.fillStyle = MARSH;
  mark.fillRect(1, 3, 9, 1);
  mark.fillRect(9, 11, 7, 1);
  mark.fillRect(0, 11, 2, 1);
  return pen.createPattern(picture, 'repeat');
}

/** Adds everything within `reach` of a line, in pixels: a circle at each point and a box along each step. */
function band(path, points, reach) {
  points.forEach(([x, y], i) => {
    path.moveTo(x + reach, y);
    path.arc(x, y, reach, 0, 2 * Math.PI);
    if (!i) return;
    const [a, b] = points[i - 1];
    const length = Math.hypot(x - a, y - b);
    if (!length) return;
    const [u, v] = [(b - y) / length * reach, (x - a) / length * reach];
    path.moveTo(a - u, b - v);
    path.lineTo(x - u, y - v);
    path.lineTo(x + u, y + v);
    path.lineTo(a + u, b + v);
    path.closePath();
  });
}

export async function paintSavedTile(canvas, { x, y, z }) {
  const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = canvas.height = SIZE * ratio;
  const pen = canvas.getContext('2d');
  pen.scale(ratio, ratio);
  pen.fillStyle = ELSEWHERE;
  pen.fillRect(0, 0, SIZE, SIZE);
  const box = tileBox({ x, y, z }, 8);
  const wide = tileBox({ x, y, z }, LABEL_MARGIN);
  const n = 2 ** z;
  const px = (lon) => (((lon + 180) / 360) * n - x) * SIZE;
  const py = (lat) => (((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2) * n - y) * SIZE;
  const trace = (line) => line.forEach(({ lat, lon }, i) => pen[i ? 'lineTo' : 'moveTo'](px(lon), py(lat)));
  const stroke = (lines, color, width, dash = []) => {
    if (!lines.length) return;
    pen.beginPath();
    lines.forEach(trace);
    Object.assign(pen, { strokeStyle: color, lineWidth: width });
    pen.setLineDash(dash);
    pen.stroke();
  };
  Object.assign(pen, { lineJoin: 'round', lineCap: 'butt' });

  const areas = packs().filter((pack) => meets(packBox(pack), wide));
  // Only what was saved is drawn; along a route that is a band. All shapes turn the same way, so that they add up.
  const saved = new Path2D();
  for (const pack of areas) {
    if (pack.line) band(saved, pack.line.map((p) => [px(p.lon), py(p.lat)]), pack.reach / METRES_PER_DEGREE / Math.cos(pack.lat * Math.PI / 180) / 360 * n * SIZE);
    else { const land = packBox(pack); saved.rect(px(land.west), py(land.north), px(land.east) - px(land.west), py(land.south) - py(land.north)); }
  }
  const contents = (await Promise.all(areas.map((pack) => openPack(pack.id).catch(() => null)))).filter(Boolean);
  pen.fillStyle = LAND;
  pen.clip(saved);
  pen.fillRect(0, 0, SIZE, SIZE);
  const fill = (shape, color) => {
    if (!meets(shape.box, box) || px(shape.box.east) - px(shape.box.west) < 1.5) return;
    pen.beginPath();
    for (const ring of shape.rings) { ring.forEach(([lon, lat], i) => pen[i ? 'lineTo' : 'moveTo'](px(lon), py(lat))); pen.closePath(); }
    pen.fillStyle = color;
    pen.fill('evenodd');
  };
  const marsh = marshPattern(pen);
  for (const { cover } of contents) {
    for (const shape of cover) if (COVER[shape.kind]) fill(shape, COVER[shape.kind]);
    // Marsh is drawn over what grows on it.
    if (z >= 12) for (const shape of cover) if (shape.kind === 'wetland') fill(shape, marsh);
  }
  for (const { water } of contents) for (const lake of water) fill(lake, WATER);
  const scale = Math.max(0.45, Math.min(1.6, 2 ** ((z - 15) / 2.5)));
  const lines = contents.flatMap((content) => content.lines(box, ({ kind }) => LINES[kind]?.from <= z));
  for (const [kind, { color, width }] of Object.entries(LINES)) stroke(lines.filter(({ tags }) => tags.kind === kind).map(({ line }) => line), color, width);
  const ways = contents.flatMap((content) => content.ways(box, ({ highway }) => styleOf(highway)?.from <= z));
  const groups = WAYS.map((style) => ({ ...style, lines: ways.filter(({ tags }) => styleOf(tags.highway) === style).map(({ line }) => line) }));
  for (const { lines: list, edge, width } of groups) if (edge) stroke(list, edge, width * scale + 1.4);
  for (const { lines: list, color, width, dash } of groups) stroke(list, color, dash ? width : width * scale, dash);
  pen.setLineDash([]);
  if (z >= BUILDINGS_FROM) {
    pen.beginPath();
    for (const { line } of contents.flatMap((content) => content.buildings(box))) { trace(line); pen.closePath(); }
    pen.fillStyle = BUILDING;
    pen.fill();
  }

  // Names reach into the squares next door, so each square writes every name that may touch it.
  Object.assign(pen, { textAlign: 'center', textBaseline: 'middle', lineWidth: 3, strokeStyle: 'rgba(255,255,255,.85)' });
  const write = (text, lat, lon, size, color, style = '') => {
    pen.font = `${style} ${size}px Verdana, Tahoma, sans-serif`;
    pen.fillStyle = color;
    pen.strokeText(text, px(lon), py(lat));
    pen.fillText(text, px(lon), py(lat));
  };
  for (const content of contents) for (const { name, lat, lon, size, lake } of namesAt(content, z)) {
    if (lat < wide.north && lat > wide.south && lon > wide.west && lon < wide.east) write(name, lat, lon, size, lake ? '#2c6690' : '#3b3630', lake ? 'italic' : size > 11 ? 'bold' : '');
  }
}
