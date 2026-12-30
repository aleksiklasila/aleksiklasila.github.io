// Going with a trip by bus or train: which part of it you are on, how many stops are left and when to get off.
import { keepAwake } from './awake.js';
import { turnArrow, turnIn, turnText } from './directions.js';
import { beep, speakAloud } from './follow.js';
import { rainWord } from './nowcast.js';
import { watchPosition } from './position.js';
import { createRainWatch, firstWet, outdoors } from './rain-ahead.js';
import { formatHours } from './route.js';
import { askTransit, departureTime, lateness } from './transit.js';
import { closedStopText } from './transit-notices.js';
import { el, distance, formatDistance, nearestOnSegment, store } from './util.js';

const MINUTE = 60000;
const FRESH = MINUTE; // a position older than this is not where you are any more
const VAGUE = 300; // metres; less accurate ones say too little
const THERE = 60; // metres from the end of a walk
const ABOARD = 200; // metres along the line before you are taken to be on board
const BESIDE = 120; // metres from the line at most, to be taken to be on board
const ASTRAY = 700;
const ARRIVING = 80;
const SOON = 120; // seconds before the stop
const PACE = 1.2; // metres a second on foot
const REFRESH = MINUTE;

const startsOf = (points) => points.reduce((starts, point, i) => (i ? [...starts, starts[i - 1] + distance(points[i - 1], point)] : [0]), []);
/** The nearest spot of a line from `from` metres on: {at, distance}. */
function along(points, starts, place, from = 0) {
  let best = { at: from, distance: Infinity };
  for (let i = 1; i < points.length; i++) {
    if (starts[i] < from) continue;
    const spot = nearestOnSegment(place, points[i - 1], points[i]);
    if (spot.distance < best.distance) best = { at: starts[i - 1] + (starts[i] - starts[i - 1]) * spot.t, distance: spot.distance };
  }
  return best;
}
/** Where on the line the timetable says it is now, from the stops before and after. */
function byTimetable(stops, now) {
  const next = stops.findIndex((stop) => stop.time > now);
  if (next < 0) return stops.at(-1).at;
  if (!next) return 0;
  const [a, b] = [stops[next - 1], stops[next]];
  return a.at + (b.at - a.at) * (now - a.time) / (b.time - a.time || 1);
}

/** Follows the legs of a trip, forwards only. place: {lat, lon, accuracy, seen}, or null when there is none. */
export function createGuide(legs, index = 0) {
  const lines = legs.map(({ points, stops = [] }) => {
    const starts = startsOf(points);
    let from = 0;
    return { points, starts, total: starts.at(-1), at: stops.map((stop, i) => (from = !i ? 0 : i === stops.length - 1 ? starts.at(-1) : along(points, starts, stop, from).at)) };
  });
  let aboard = false;
  let at = 0;
  const go = (on) => { index += 1; aboard = on; at = 0; };

  function update(place, now) {
    const known = place && now - place.seen < FRESH && !(place.accuracy > VAGUE);
    const slack = known ? place.accuracy || 0 : 0;
    for (;;) {
      const leg = legs[index];
      if (!leg) return { phase: 'done', index };
      const line = lines[index];
      if (!leg.ride) {
        const next = legs[index + 1];
        if (known) {
          const spot = along(line.points, line.starts, place);
          at = spot.at;
          if (distance(place, line.points.at(-1)) <= Math.max(THERE, Math.min(slack, 100))) { go(false); continue; }
          // The way to the stop was another one, and you are already on your way.
          if (next?.ride && now > next.start) {
            const ahead = along(lines[index + 1].points, lines[index + 1].starts, place);
            if (ahead.at > ABOARD + slack && ahead.distance < BESIDE && ahead.distance < spot.distance) { go(true); at = ahead.at; continue; }
          }
          return { phase: 'walk', index, leg, next, at, metres: line.total - at + (spot.distance > 100 ? spot.distance : 0), turn: spot.distance < 100 ? leg.turns.find((turn) => turn.at > at - 8) : null };
        }
        // Without a position, for example underground, the timetable has to do once the next one has left.
        if (next?.ride && now > next.start + MINUTE) { go(true); continue; }
        return { phase: 'walk', index, leg, next, at, metres: line.total - at, guessed: true };
      }
      const stops = leg.stops.map((stop, i) => ({ ...stop, at: line.at[i] }));
      const spot = known && along(line.points, line.starts, place, Math.max(0, at - 300));
      if (!aboard || (spot && at < ABOARD)) {
        aboard = known ? spot.at > ABOARD + slack && spot.distance < BESIDE + slack && now > leg.start - 3 * MINUTE : now > leg.start + MINUTE;
        if (!aboard) return { phase: 'wait', index, leg, late: known && now > leg.start + 3 * MINUTE, guessed: !known };
      }
      const astray = known && spot.distance > ASTRAY + slack;
      const guessed = !known || astray;
      at = guessed ? Math.max(at, byTimetable(stops, now)) : spot.at;
      const metres = line.total - at;
      if (guessed && !known ? now > leg.end + MINUTE / 2 : metres < ARRIVING) { go(false); continue; }
      const ahead = stops.slice(1).filter((stop, i, all) => i === all.length - 1 || stop.at > at + 40);
      const seconds = guessed ? (leg.end - now) / 1000 : metres / (line.total / ((leg.end - leg.start) / 1000 || 1));
      return { phase: 'ride', index, leg, next: legs[index + 1], at, metres, stopsLeft: ahead.length, stop: ahead[0], seconds, off: ahead.length === 1 && (seconds <= SOON || metres < 1000), guessed, astray };
    }
  }
  return { update, get index() { return index; }, /** The same trip with newer times. */ legs(newer) { legs = newer; } };
}

/** What the timetable now says about a ride, put into its leg. data: the answer about the whole line. */
export function refreshLeg(leg, data) {
  const [whole] = data.legs || [];
  if (!whole) return leg;
  const all = new Map([whole.from, ...(whole.intermediateStops || []), whole.to].map((stop) => [stop.stopId, stop]));
  const stops = leg.stops.map((stop, i) => {
    const now = all.get(stop.id);
    if (!now) return stop;
    const time = Date.parse(i ? now.arrival || now.departure : now.departure || now.arrival);
    return { ...stop, time: Number.isFinite(time) ? time : stop.time, track: now.track || stop.track, cancelled: Boolean(now.cancelled) };
  });
  const [first, last] = [stops[0], stops.at(-1)];
  const planned = Date.parse(all.get(first.id)?.scheduledDeparture);
  return {
    ...leg, stops, start: first.time, end: last.time, from: { ...leg.from, track: first.track }, until: { ...leg.until, track: last.track },
    late: whole.realTime && Number.isFinite(planned) ? Math.round((first.time - planned) / MINUTE) : leg.late,
    cancelled: Boolean(whole.cancelled || first.cancelled || last.cancelled),
  };
}

/** Why the trip does not work out as planned, or ''. step: what the guide gave. */
export function problemWith(legs, step, now) {
  const { index, phase } = step;
  for (let i = index; i < legs.length; i++) {
    const leg = legs[i];
    if (!leg.ride || (i === index && phase === 'ride')) continue;
    if (leg.cancelled) return `${nameOf(leg)} at ${clock(leg, leg.start, now)} is cancelled.`;
    if (i === index) return '';
    // When you can be at its stop: after the ride before it, or from here, and the walk between.
    const last = legs.slice(index, i).findLastIndex((one) => one.ride);
    const walk = (parts) => parts.reduce((sum, one) => sum + one.metres / PACE * 1000, 0);
    if (last < 0 && step.guessed) return ''; // how much of the walk is left is not known then
    const ready = last < 0 ? now + step.metres / PACE * 1000 + walk(legs.slice(index + 1, i)) : legs[index + last].end + walk(legs.slice(index + last + 1, i));
    return ready > leg.start + MINUTE ? `You may miss ${nameOf(leg)} at ${clock(leg, leg.start, now)}.` : '';
  }
  return '';
}
/** A stop announced as closed, where you are about to get on or off, or ''. */
export function closedAt({ phase, leg, next }) {
  const [ride, end] = phase === 'ride' ? [leg, 'until'] : phase === 'wait' ? [leg, 'from'] : [next, 'from'];
  const closed = ride?.changes?.closed.find((one) => one.end === end);
  return closed ? `${closedStopText(closed)}. ${end === 'from' ? 'Look for a notice at the stop' : 'Ask the driver'}.` : '';
}
const nameOf = (leg) => (leg.ride ? `${leg.mode} ${leg.line}`.trim() : leg.mode);
const clock = (leg, time, now) => departureTime({ time, zone: leg.zone }, now);
const within = (ms) => (ms < MINUTE ? 'now' : `in ${formatHours(ms / 3600000)}`);
const stopWord = (n) => `${n} ${n === 1 ? 'stop' : 'stops'}`;

/** What to do now, and the facts about it. */
export function stepText(step, goal, now) {
  const { phase, leg, next } = step;
  if (phase === 'done') return { title: 'You are there', facts: '' };
  const leaves = (ride) => `${ride.from.track ? `track ${ride.from.track}, ` : ''}${clock(ride, ride.start, now)} (${lateness(ride)}), ${within(ride.start - now)}`;
  if (phase === 'walk') {
    const target = next?.ride ? next.from.name : next?.hire ? next.hire.name : next ? leg.until.name || 'the next part' : goal;
    const verb = leg.hire ? `${leg.hire.name}:` : leg.mode;
    return { title: `${verb} ${formatDistance(step.metres)} to ${target}`, facts: next?.ride ? `${nameOf(next)}${next.to ? ` to ${next.to}` : ''}: ${leaves(next)}` : '' };
  }
  if (phase === 'wait') return { title: `Wait for ${nameOf(leg)}${leg.to ? ` to ${leg.to}` : ''}`, facts: `${leg.from.name}: ${leaves(leg)}` };
  const end = leg.until.name;
  return {
    title: step.off ? `Get off at the next stop: ${end}` : `${nameOf(leg)}: get off at ${end}`,
    facts: [`${stopWord(step.stopsLeft)} left`, `there at ${clock(leg, leg.end, now)}, ${within(leg.end - now)}`, step.stop && !step.off && `next ${step.stop.name}`].filter(Boolean).join(' · '),
  };
}

/** layer: as for following a route. hooks: changed(active, goal), say(message), another() finds a new trip from here. */
export function createRide({ bar, layer, hooks }) {
  let trip = null; // {legs, goal}
  let guide = null;
  let unwatch = null;
  let awake = null;
  let place = null;
  let timer = null;
  let centred = true;
  let told = '';
  let asked = 0;
  let turnOf = 0;
  let request = null;
  let busy = false;
  let sound = store.get('followSound', true);
  let voice = store.get('followVoice', false);

  const button = (label, onclick, name = 'btn') => el('button', { type: 'button', class: name, onclick }, label);
  const title = el('b', { class: 'ride-title' });
  const heard = el('span', { class: 'sr-only', role: 'status' }); // for screen readers, which would read out every metre of the title
  const facts = el('span', { class: 'ride-facts' });
  const turning = el('span', { class: 'ride-facts' });
  const raining = el('span', { class: 'follow-rain', role: 'status' });
  const state = el('span', { class: 'follow-state', role: 'status' });
  const another = button('Another way from here', async () => {
    busy = true; draw();
    await hooks.another();
    busy = false; draw();
  }, 'btn main');
  const skip = button('', () => { guide = createGuide(trip.legs, Math.min(guide.index + 1, trip.legs.length)); told = ''; draw(); });
  const toggle = (label, on, change) => {
    const made = button(label, () => { on = !on; made.setAttribute('aria-pressed', String(on)); change(on); });
    made.setAttribute('aria-pressed', String(on));
    return made;
  };
  const beeps = toggle('Sound', sound, (on) => { sound = on; store.set('followSound', on); if (on) beep(); });
  const speaks = toggle('Voice', voice, (on) => { voice = on; store.set('followVoice', on); if (on) speakAloud('Voice on.'); else globalThis.speechSynthesis?.cancel(); });
  bar.append(el('div', { class: 'follow-head' }, title, state), heard, facts, turning, raining, el('div', { class: 'follow-row follow-ways' }, another),
    el('div', { class: 'follow-foot' }, skip, beeps, globalThis.speechSynthesis ? speaks : '', button('Stop', () => { const [was, at] = [trip, guide.index]; stop(); hooks.stopped(() => start(was, at)); })));

  const put = (node, words) => { if (node.textContent !== words) node.textContent = words; };
  const tell = (words) => { if (voice) speakAloud(words); };

  const outside = (now) => outdoors(trip.legs, guide.index).filter((one) => one.end > now).map((one) => ({ ...one, t: Math.max(one.t, now) }));
  const rain = createRainWatch({ plan: (now) => (trip ? outside(now) : []), changed: () => draw() });
  let rainTold = false;
  /** Rain or snow only matters while walking and waiting. */
  function drawRain(step, now) {
    const wet = step.phase === 'done' ? null : firstWet(outside(now).map((one) => ({ ...one, nowcast: rain.at(one, now) })), now);
    const words = wet && rainWord(wet.rate, wet.place.nowcast.temp).replace(/^./, (c) => c.toUpperCase());
    put(raining, !wet ? '' : wet.start <= now + 5 * MINUTE ? `${words} outside now` : `${words} when you are outside at ${departureTime({ time: wet.start, zone: trip.legs[0].zone })}${wet.place.name ? `, ${wet.place.name}` : ''}`);
    if (wet && !rainTold && wet.start > now + 5 * MINUTE) { navigator.vibrate?.(200); tell(raining.textContent); }
    if (wet) rainTold = true;
    rain.tick(now);
  }

  function draw() {
    if (!trip) return;
    const now = Date.now();
    const step = guide.update(place, now);
    const { title: words, facts: more } = stepText(step, trip.goal, now);
    put(title, words);
    put(facts, more);
    put(turning, step.turn ? `${turnArrow(step.turn)} ${turnText(step.turn)} ${turnIn(step.turn.at - step.at).replace(/^(?=\d)/, 'in ').toLowerCase()}` : '');
    const problem = problemWith(trip.legs, step, now) || (step.late ? `${nameOf(step.leg)} should have left by now.` : step.astray ? 'You are far from the way of this line. Is it the right one, or on a diversion?' : '');
    put(state, busy ? 'Looking for another way…' : problem || closedAt(step) || (step.phase !== 'done' && step.guessed ? 'No position now, so this goes by the timetable.' : ''));
    bar.classList.toggle('off-route', Boolean(problem) || Boolean(step.off));
    another.hidden = !problem || busy;
    skip.hidden = step.phase === 'done';
    put(skip, step.phase === 'walk' ? 'I am there' : step.phase === 'wait' ? 'On board' : 'I got off');
    // Each thing is said once: a new part, the stop to get off at, and what goes wrong.
    const key = `${step.index}${step.phase}${step.off ? 'off' : ''}${problem.slice(0, 12)}`;
    if (key !== told) {
      const urgent = step.off || problem;
      if (told && urgent) {
        navigator.vibrate?.([400, 150, 400, 150, 400]);
        if (sound) beep();
      } else if (told) navigator.vibrate?.(200);
      tell(problem || words);
      put(heard, words);
      told = key;
    }
    drawRain(step, now);
    store.tab.set('ride', JSON.stringify({ ...trip, index: guide.index }));
    if (place) {
      layer.set(place, []);
      if (centred) layer.show(place);
    }
    refresh(step, now);
  }
  /** The times of the ride at hand and of the one after it, in turn. */
  async function refresh(step, now) {
    if (step.phase === 'done' || now - asked < REFRESH || document.hidden || navigator.onLine === false) return;
    const rides = trip.legs.map((leg, i) => ({ leg, i })).filter(({ leg, i }) => leg.ride && leg.id && i >= step.index).slice(0, 2);
    if (!rides.length) return;
    asked = now;
    const { leg, i } = rides[turnOf++ % rides.length];
    const mine = trip;
    try {
      const data = await askTransit('v5/trip', { tripId: leg.id }, (request = new AbortController()).signal);
      if (trip !== mine) return;
      trip = { ...trip, legs: trip.legs.with(i, refreshLeg(leg, data)) };
      guide.legs(trip.legs);
      draw();
    } catch { /* The times known so far stay. */ }
  }

  function start(chosen, index = 0) {
    stop();
    trip = chosen;
    guide = createGuide(trip.legs, index);
    told = '';
    asked = Date.now(); // the plan itself is new
    turnOf = 0;
    centred = true;
    place = null;
    awake = keepAwake();
    unwatch = watchPosition({
      place(now) { place = { ...now, seen: Date.now() }; draw(); },
      failed() { unwatch = null; draw(); }, // the timetable still helps
    });
    bar.hidden = false;
    timer = setInterval(draw, 5000);
    hooks.changed(true, trip);
    draw();
  }
  function stop() {
    if (!trip) return;
    request?.abort();
    clearInterval(timer);
    unwatch?.();
    awake.stop();
    rain.stop();
    rainTold = false;
    globalThis.speechSynthesis?.cancel();
    unwatch = trip = guide = null;
    store.tab.set('ride', null);
    bar.hidden = true;
    layer.clear();
    hooks.changed(false);
  }
  return {
    get active() { return Boolean(trip); },
    get trip() { return trip; },
    start,
    stop,
    /** After a reload in the same tab. */
    resume() {
      try {
        const { index, ...saved } = JSON.parse(store.tab.get('ride')) || {};
        if (saved.legs?.length && saved.legs.at(-1).end > Date.now() - 60 * MINUTE) start(saved, index);
      } catch { store.tab.set('ride', null); }
    },
    letGo() { centred = false; },
    get away() { return Boolean(trip) && !centred; },
    recentre() { centred = true; draw(); },
  };
}
