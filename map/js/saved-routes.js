// Routes somebody wants to keep, each with a name. They stay in this browser.
import { decodeRoute, encodeRoute, routeLength, simplifyRoute } from './route.js';
import { distance } from './util.js';

export const MOST_ROUTES = 40;

/** For storing: the line as short text. stops: which of its points were put there by hand. */
export const packRoute = ({ name, points, stops }) => ({ name: String(name || 'Route').slice(0, 60), path: encodeRoute(points), stops });

/** Checks what was stored or imported: {name, path, stops, points, metres}, or null. */
export function openRoute(data) {
  if (typeof data?.path !== 'string') return null;
  const points = decodeRoute(data.path);
  if (points.length < 2) return null;
  const last = points.length - 1;
  const stops = [...new Set([0, ...(Array.isArray(data.stops) ? data.stops.filter((i) => Number.isInteger(i) && i > 0 && i < last) : []), last])].sort((a, b) => a - b);
  return { name: String(data.name || 'Route').slice(0, 60), path: data.path, stops, points, metres: routeLength(points) };
}

/** A name that none of them has: “Evening walk 2” when there is an “Evening walk”. */
export function freeName(name, list) {
  const taken = new Set(list.map((one) => one.name));
  const [, stem] = name.match(/^(.*?)(?: \d{1,2})?$/);
  let free = name;
  for (let i = 2; taken.has(free); i++) free = `${stem} ${i}`;
  return free;
}
/** The changed one in the place of the one it was made of, whose line is `path`. */
export const replaceRoute = (list, path, route) => list.filter((one) => one.path === path || one.path !== route.path).map((one) => (one.path === path ? route : one));

/** The ones that come into this area first, as they stand in the list; then the others, the nearest first: [{route, away}]. */
export function nearFirst(list, center, radius) {
  const all = list.map((route) => ({ route, away: Math.min(...route.points.map((point) => distance(center, point))) }));
  const isHere = ({ away }) => away <= radius;
  return [...all.filter(isHere).map(({ route }) => ({ route, away: 0 })), ...all.filter((one) => !isHere(one)).sort((a, b) => a.away - b.away)];
}

/** The outline of a route as the path of an SVG that is `size` wide and high, north up. */
export function shapeOf(points, size) {
  const line = simplifyRoute(points, 60);
  const shrink = Math.cos(line[0].lat * Math.PI / 180);
  const [xs, ys] = [line.map(({ lon }) => lon * shrink), line.map(({ lat }) => -lat)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const room = size - 6;
  const scale = room / (Math.max(wide, high) || 1);
  const spot = (i) => `${(3 + (room - wide * scale) / 2 + (xs[i] - left) * scale).toFixed(1)} ${(3 + (room - high * scale) / 2 + (ys[i] - top) * scale).toFixed(1)}`;
  return `M${line.map((_, i) => spot(i)).join('L')}`;
}

/** Puts one first. The same line is there only once, under the newest name. */
export const withRoute = (list, route) => [route, ...list.filter((one) => one.path !== route.path)].slice(0, MOST_ROUTES);
