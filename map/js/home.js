// The way home: the last bus or train of the evening, and a reminder of it in the phone's own calendar.
import { legName, legTimes } from './directions.js';
import { departureTime } from './transit.js';
import { formatDistance } from './util.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const NIGHT_ENDS = 4; // o'clock, where the trip is
const THROUGH = HOUR; // rides that end this close to the end of the night go on after it
export const REMIND = 15; // minutes before it is time to go

/** When the night that is coming, or going on, is over. offset: of the local time, in ms. */
export function nightEnd(now, offset) {
  const local = now + offset;
  const end = Math.floor(local / DAY) * DAY + NIGHT_ENDS * HOUR;
  return (local < end ? end : end + DAY) - offset;
}

/** trips: those that are there by the end of the night -> {trip, gone, through}, or null without any. Of those that leave last, the fastest. */
export function lastOne(trips, now, end) {
  const trip = trips.filter((one) => one.legs.some((leg) => leg.ride && !leg.cancelled)).sort((a, b) => b.start - a.start || a.end - b.end)[0];
  return trip ? { trip, gone: trip.start < now, through: end - trip.end < THROUGH } : null;
}

export const ridesOf = (trip) => trip.legs.filter((leg) => leg.ride || leg.mode !== 'Walk').map((leg) => (leg.ride ? `${leg.mode} ${leg.line}`.trim() : leg.mode)).join(', then ');

/** For the calendar: when to go, and what to board where. */
export function tripEvent(trip, goal) {
  const zone = trip.legs[0].zone;
  const lines = trip.legs.map((leg) => (leg.ride
    ? `${legName(leg)}, ${legTimes(leg)}, from ${leg.from.name}${leg.from.track ? `, track ${leg.from.track}` : ''}, off at ${leg.until.name}`
    : `${leg.mode} ${formatDistance(leg.metres)}`));
  return {
    at: trip.start, until: trip.end, before: REMIND, title: `${departureTime({ time: trip.start, zone })} ${ridesOf(trip) || 'Leave'} to ${goal}`.replace(/^\w{3} /, ''),
    text: [`Leave at ${departureTime({ time: trip.start, zone })}, there at ${departureTime({ time: trip.end, zone })}.`, ...lines, 'Check the times before you go: this was planned earlier.'].join('\n'),
  };
}
