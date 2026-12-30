// Rain that is about to reach somebody on the move: the radar nowcast, read where they will be at each time.
import { fetchNowcast, soonText, stepsAhead, isFresh } from './nowcast.js';
import { distance } from './util.js';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const EVERY = 5 * MINUTE;
const AGAIN = MINUTE; // after it failed
const REACH = 105 * MINUTE; // how far ahead the radars tell
const APART = 2000; // metres; nearer than this the answer is the same
const SOON = 30 * MINUTE; // rain that starts later than this is shown, but not told
const WET = 0.1;

/** Where somebody on a route is now and every half an hour from now. left: {metres, hours} to the end. at: metres from the start. spotAt(metres) -> place. */
export function spotsAhead(now, at, left, spotAt) {
  const times = [0, 0.5, 1, 1.5].filter((hours) => !hours || hours < left.hours);
  return times.map((hours) => ({ ...spotAt(at + (left.hours ? left.metres * Math.min(1, hours / left.hours) : 0)), t: now + hours * HOUR }));
}

/** The times outdoors on a trip by bus or train, from leg `index` on: [{lat, lon, name, t, end}]. */
export function outdoors(legs, index = 0) {
  const real = (...names) => names.find((name) => name && !/^(START|END)$/.test(name)) || '';
  return legs.flatMap((leg, i) => {
    const next = legs[i + 1];
    if (i < index || (leg.ride && !next?.ride)) return [];
    const { lat, lon } = leg.ride ? leg.points.at(-1) : leg.points[0];
    // Waiting for the next one is outdoors as well.
    return [{ lat, lon, name: leg.ride ? leg.until.name : real(leg.from.name, leg.until.name), t: leg.ride ? leg.end : leg.start, end: Math.max(leg.end, next?.ride ? next.start : 0) }];
  }).filter((one) => one.end > one.t);
}

/** One line of rain over time, each step from the place one is nearest to in time. It ends where the radars do not reach. spots: [{t, nowcast}] */
export function rainAlong(spots, now, end = Infinity) {
  const times = [...new Set(spots.flatMap(({ nowcast }) => stepsAhead(nowcast, now).map((step) => step.t)))].sort((a, b) => a - b).filter((t) => t <= end);
  const steps = [];
  for (const t of times) {
    const spot = spots.reduce((best, one) => (Math.abs(one.t - t) < Math.abs(best.t - t) ? one : best));
    const step = spot.nowcast?.steps.find((one) => one.t === t);
    if (!step) break;
    steps.push(step);
  }
  return steps;
}

/** The first time outdoors that is wet: {place, steps, start}, or null. */
export function firstWet(times, now) {
  for (const place of times) {
    const steps = stepsAhead(place.nowcast, now).filter((step) => step.t > place.t - EVERY && step.t < place.end);
    const wet = steps.find((step) => step.rate >= WET);
    if (wet) return { place, start: Math.max(wet.t, place.t), rate: Math.max(...steps.map((step) => step.rate)) };
  }
  return null;
}

/**
 * Keeps the nowcast of the places ahead. plan(now) -> [{lat, lon, t}], asked for when it is time to read again.
 * changed() is called when there is something new.
 */
export function createRainWatch({ plan, changed, read = fetchNowcast }) {
  let known = []; // [{lat, lon, nowcast}]
  let next = 0;
  let request = null;
  let state = 'loading';
  return {
    /** 'loading', 'ready' or 'error' */
    get state() { return state; },
    /** The nowcast nearest to a place, or null when none is near or fresh. */
    at(place, now) {
      const near = known.filter((one) => isFresh(one.nowcast, now)).map((one) => ({ one, far: distance(one, place) })).sort((a, b) => a.far - b.far)[0];
      return near && near.far < 2 * APART ? near.one.nowcast : null;
    },
    async tick(now = Date.now()) {
      if (now < next || globalThis.document?.hidden || globalThis.navigator?.onLine === false) return;
      const spots = [];
      for (const spot of plan(now)) if (spot.t < now + REACH && !spots.some((other) => distance(other, spot) < APART)) spots.push(spot);
      if (!spots.length) return;
      next = now + EVERY;
      const { signal } = request = new AbortController();
      try {
        const answers = await Promise.all(spots.slice(0, 4).map(async ({ lat, lon }) => ({ lat, lon, nowcast: await read({ lat, lon }, signal) })));
        if (signal.aborted) return;
        known = answers.filter((one) => one.nowcast);
        state = 'ready';
      } catch {
        if (signal.aborted) return;
        state = 'error';
        next = now + AGAIN;
      }
      changed();
    },
    stop() {
      request?.abort();
      known = [];
      next = 0;
      state = 'loading';
    },
  };
}

/** {text, wet, soon, now}. text is null when nothing is known, soon when it is worth saying aloud, now when it has begun. */
export function rainWords(steps, temp, clock, now) {
  const text = soonText(steps, temp, clock);
  const wet = steps.find((step) => step.rate >= WET);
  const known = Boolean(text && wet);
  return { text, wet: known, soon: known && wet.t - now < SOON, now: known && wet.t - now < EVERY };
}
