// The bus lines and the main roads that somebody uses every day, marked with a star. They come first in the Traffic tab.
// Kept in this browser only, as the numbers of kept cameras are. Pure functions.
import { groupRides } from './transit.js';
import { distance, validPoint } from './util.js';

const REACH = 25000; // metres: a line of another town says nothing here
const MOST = 12;
/** One line can have several ways to the same end: "Myyrmäki via Munkkivuori". */
const end = (to = '') => to.split(' via ')[0];
export const rideKey = ({ mode, line, to, stopId }) => [mode, line, end(to), stopId].join('|');
/** A long-distance train is another one every hour, so there is nothing to keep. */
export const canKeep = ({ line, stopId, name }) => Boolean(line && stopId && !name);
const packRide = ({ mode, line, to, stop, stopId, lat, lon }) => ({ mode, line, to: end(to), stop, stopId, lat, lon });

/** From a file or from storage: only what is a ride. */
export const cleanRides = (list) => (Array.isArray(list) ? list : []).filter((one) => one && validPoint(one.lat, one.lon)
  && ['mode', 'line', 'to', 'stop', 'stopId'].every((key) => typeof one[key] === 'string' && one[key].length < 120)).map(packRide).slice(0, MOST);
export const cleanIds = (list) => (Array.isArray(list) ? list : []).filter((id) => typeof id === 'string' && id.length < 40);

/** The newest first, or without it when it was there. */
export function toggleRide(kept, ride) {
  const key = rideKey(ride);
  return kept.some((one) => rideKey(one) === key) ? kept.filter((one) => rideKey(one) !== key) : [packRide(ride), ...kept].slice(0, MOST);
}
export const ridesHere = (kept, center) => kept.filter((one) => distance(center, one) < REACH);

/** The next departure of each kept line from its own stop, or with `time` null when none is known. list: departures */
export const myRides = (kept, list, now = Date.now()) => kept.map((one) => {
  const key = rideKey(one);
  const [next] = groupRides(list.filter((d) => rideKey(d) === key).map((d) => ({ ...d, to: end(d.to) })), now);
  return next || { ...one, time: null, late: null, later: [], dropped: [] };
});
