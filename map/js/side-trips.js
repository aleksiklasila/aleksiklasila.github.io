// How far it really is to a place beside the route: along the paths, from where it is best to leave the route.
import { buildNetwork, findSide } from './paths.js';
import { routeLength, sampleRoute } from './route.js';
import { boxAround, distance } from './util.js';
import { spotAt } from './reroute.js';

/** Closer than this, a place is right beside the route. */
export const BESIDE = 25;
const STEP = 15;
const ROOM = 400;

/** Room for the path to the place, which is seldom straight. */
export function boxBeside(points, place) {
  const margin = Math.max(ROOM, place.distance);
  const [one, other] = [boxAround(place, margin), boxAround(spotAt(points, place.at), margin)];
  return { west: Math.min(one.west, other.west), east: Math.max(one.east, other.east), south: Math.min(one.south, other.south), north: Math.max(one.north, other.north) };
}
const inside = ({ west, south, east, north }, { lat, lon }) => lat >= south && lat <= north && lon >= west && lon <= east;
/** Spots of the route no closer together than STEP, with every fork, as paths part there. */
function spotsOf(points) {
  const spots = [];
  const samples = sampleRoute(points, Math.min(6000, Math.ceil(routeLength(points) / STEP) + 1));
  let at = 0;
  let next = 0;
  points.forEach((point, i) => {
    if (i) at += distance(points[i - 1], point);
    for (; next < samples.length && samples[next].at < at; next++) spots.push(samples[next]);
    if (point.fork) spots.push({ lat: point.lat, lon: point.lon, at });
  });
  return spots;
}

/**
 * places: [{...place, at, distance}]; getWays(boxes) -> {ways, reach}: paths and roads, which are only whole within
 * `reach` metres of the route. keep: metres along the route of stops that must stay on it. Adds `side`, see findSide(),
 * or null when no path leads there. Places right
 * beside the route, and those that the ways do not cover, stay without it.
 */
export async function measureSides(points, places, mode, getWays, keep = []) {
  const boxes = new Map(places.filter((place) => place.distance > BESIDE).map((place) => [place, boxBeside(points, place)]));
  if (!boxes.size) return places;
  const { ways, reach = Infinity } = await getWays([...boxes.values()]);
  const spots = spotsOf(points);
  const network = buildNetwork(ways, mode);
  return places.map((place) => {
    const box = boxes.get(place);
    if (!box) return place;
    const near = (id) => inside(box, network.nodes[id]);
    const side = findSide({ ...network, segments: network.segments.filter(({ a, b }) => near(a) || near(b)) }, spots.filter((spot) => inside(box, spot)), place, keep, near);
    return side || place.distance + ROOM <= reach ? { ...place, side } : place;
  });
}
