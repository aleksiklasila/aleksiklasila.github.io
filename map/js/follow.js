// Following a route on the move: where on it you are, what is left, and whether you have strayed.
import { bearing } from './measure.js';
import { turnArrow, turnIn, turnText } from './directions.js';
import { clockValue, limitText, nextTime, timeLimit } from './reroute.js';
import { climbAhead, climbSoon, climbStory, climbsIn, createClimbChart } from './climbs.js';
import { climb, formatHours, routeLength, simplifyRoute, travelHours } from './route.js';
import { rainAlong, rainWords, createRainWatch, spotsAhead } from './rain-ahead.js';
import { closedWords, heardFrom } from './street-works.js';
import { sunTimes } from './sun.js';
import { direction, distance, el, formatClock, formatDistance, nearestOnSegment, store } from './util.js';
import { watchPosition } from './position.js';

const OFF_ROUTE = 40; // metres, on top of what the position itself may be wrong
const MAX_ERROR = 100; // positions less accurate than this say too little
const ARRIVED = 30;
const SAME_SPOT = 15; // parts of the route this much further away may still be the right one
const MOVED = 30; // metres before the direction of travel is trusted
const WRONG_WAY = 3000; // what heading against a part of the route counts for, in metres of jumping ahead
const PACE_FROM = 500; // metres before your own pace is used
const LOST_MS = 30000;
const HOUR = 3600000;
const AUTO_AFTER = 15000; // off the route for this long before a new way is looked for by itself
const AUTO_AGAIN = 60000;
const UNDO_FOR = 300; // metres along a new way
const LOOP = 150; // metres between the ends of a round trip
const WARN_SECONDS = 20; // how long before a turn it is said aloud

/**
 * Finds the place on a route from positions in order. A route may cross itself or come back the same way,
 * so of the parts that are about equally near it takes the one that fits the progress and direction so far.
 */
export function createTracker(points, startAt = null) {
  const starts = [0];
  for (let i = 1; i < points.length; i++) starts.push(starts[i - 1] + distance(points[i - 1], points[i]));
  const total = starts.at(-1);
  let at = startAt;
  let off = false;
  let anchor = null; // where the direction of travel is measured from
  let heading = null;

  return {
    total,
    /** {at, distance, spot, off, arrived}, or null when the position is too inaccurate. */
    update(place) {
      if (place.accuracy > MAX_ERROR) return null;
      if (!anchor) anchor = place;
      else if (distance(anchor, place) > Math.max(MOVED, 2 * (place.accuracy || 0))) {
        heading = bearing(anchor, place);
        anchor = place;
      }
      const spots = points.slice(1).map((b, i) => nearestOnSegment(place, points[i], b));
      const nearest = spots.reduce((least, spot) => Math.min(least, spot.distance), Infinity);
      // Neighbouring near parts are one stretch, and its nearest spot stands for it.
      const stretches = [];
      let open = null;
      spots.forEach((spot, i) => {
        if (spot.distance > nearest + SAME_SPOT) { open = null; return; }
        const turn = heading == null ? 0 : Math.abs(((bearing(points[i], points[i + 1]) - heading + 540) % 360) - 180);
        const against = turn > 120;
        const where = starts[i] + (starts[i + 1] - starts[i]) * spot.t;
        // Two long neighbours can be the way out and the way back: near each other, but far apart along the route.
        if (!open || open.against !== against || where - open.last > 2 * (spot.distance + open.lastDistance) + SAME_SPOT) stretches.push(open = { distance: Infinity, against });
        if (spot.distance < open.distance) Object.assign(open, { distance: spot.distance, i, at: where, t: spot.t });
        Object.assign(open, { last: where, lastDistance: spot.distance });
      });
      const cost = (one) => (at == null ? one.at : Math.abs(one.at - at)) + (one.against ? WRONG_WAY : 0) + one.distance;
      const best = stretches.reduce((a, b) => (cost(b) < cost(a) ? b : a));
      at = best.at;
      const [a, b] = [points[best.i], points[best.i + 1]];
      const limit = OFF_ROUTE + (place.accuracy || 0);
      off = best.distance > (off ? limit * 0.7 : limit);
      return {
        at, distance: best.distance, off, arrived: !off && total - at < ARRIVED,
        spot: { lat: a.lat + (b.lat - a.lat) * best.t, lon: a.lon + (b.lon - a.lon) * best.t },
      };
    },
  };
}

/** The points of the route from the start up to `at` metres. */
export function routeUntil(points, at) {
  const done = [points[0]];
  let before = 0;
  for (let i = 1; i < points.length; i++) {
    const length = distance(points[i - 1], points[i]);
    if (before + length >= at) {
      const t = length ? (at - before) / length : 0;
      done.push({ lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * t, lon: points[i - 1].lon + (points[i].lon - points[i - 1].lon) * t });
      return done;
    }
    done.push(points[i]);
    before += length;
  }
  return done;
}

/** Measures your pace against the planned one. Breaks do not count. */
export function createPace() {
  let last = null;
  let hours = 0;
  let metres = 0;
  return {
    add(at, time) {
      if (last) {
        const [walked, took] = [at - last.at, (time - last.time) / HOUR];
        // At least 10 seconds apart, and nothing from when the page was hidden or the position jumped.
        if (took < 10 / 3600) return;
        if (walked > 0 && took < 2 / 60 && walked / 1000 / took > 1 && walked / 1000 / took < 60) {
          hours += took;
          metres += walked;
        }
      }
      last = { at, time };
    },
    /** The next position is measured from another route. */
    pause() { last = null; },
    /** How many times as long as planned it takes, between half and double. */
    factor: (speed) => (metres < PACE_FROM ? 1 : Math.min(2, Math.max(0.5, hours / (metres / 1000 / speed)))),
    get known() { return metres >= PACE_FROM; },
  };
}

/** What is left from `at` on: {metres, up, hours}. `samples` are heights along the route, when they are known. */
export function whatIsLeft(total, at, samples, speed, factor = 1) {
  const metres = Math.max(0, total - at);
  const ahead = (samples || []).filter((sample) => sample.at >= at).map((sample) => sample.height);
  const up = ahead.length > 1 ? climb(ahead).up : 0;
  return { metres, up, hours: travelHours(metres, up, speed) * factor };
}

export function beep() {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    volume.gain.value = 0.15;
    tone.frequency.value = 660;
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.frequency.setValueAtTime(440, audio.currentTime + 0.2);
    tone.stop(audio.currentTime + 0.45);
    tone.onended = () => audio.close();
  } catch { /* No sound here; the bar changes as well. */ }
}

export function speakAloud(text) {
  if (!globalThis.speechSynthesis) return;
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'en';
  speechSynthesis.speak(words);
}

/**
 * layer: {set(place, done), show(place), clear()}. hooks: route() -> {points, samples, speed, turns, named}, next(at) -> {name, at} or null,
 * changed(active), say(message), newWay(kind, {place, at, behind, stop}) changes the route through carryOn(),
 * shelter() -> run() that looks for a shelter ahead, or null,
 * closed(at) -> {state, next} with what is closed ahead on a way through Oulu, or null; round() -> whether a way around can be looked for,
 * stopped(carryOn) when somebody pressed Stop,
 * finds() -> [[label, run]] to look for on the way ahead, moved(at),
 * snapshot() and restore(it) for taking that back, ready() -> words on what works without a connection.
 */
export function createFollower({ bar, layer, hooks }) {
  let unwatch = null;
  let tracker = null;
  let pace = null;
  let place = null;
  let found = null;
  let centred = true;
  let arrived = false;
  let clock = null;
  let sound = store.get('followSound', true);
  let voice = store.get('followVoice', false);
  let said = null;
  let onAt = null; // where on the route you last were
  let behind = []; // the way walked before this route began, when the route was changed on the way
  let climbBack = 0; // metres to climb on the way back over that
  let farthest = 0; // metres from the start, along the way walked
  let limit = null; // {goal: 'end' | 'start', deadline}
  let warned = null; // the last state of the limit
  let busy = false;
  let problem = '';
  let strayed = 0; // when
  let tried = 0;
  let auto = store.get('followAuto', false);

  const arrow = el('span', { class: 'follow-arrow' });
  const far = el('b', { class: 'follow-far' });
  const turnWords = el('span', { class: 'follow-words' });
  const turning = el('div', { class: 'follow-turn', hidden: true }, arrow, far, ' ', turnWords);
  const main = el('b', { class: 'follow-main' });
  const facts = el('span', { class: 'follow-facts' });
  const timing = el('span', { class: 'follow-limit', role: 'status' });
  const raining = el('span', { class: 'follow-rain', role: 'status' });
  const shelter = el('button', { type: 'button', class: 'btn', hidden: true, onclick: () => hooks.shelter()?.() }, 'Shelter ahead');
  const closing = el('span', { class: 'follow-closed', role: 'status' });
  const closingName = el('span', { class: 'follow-closed-name', lang: 'fi' });
  const open = el('span', { class: 'dim' });
  const round = el('button', { type: 'button', class: 'btn main', hidden: true, onclick: () => newWay('round') }, 'Go around it');
  const dry = el('span', { class: 'dim' });
  const state = el('span', { class: 'follow-state', role: 'status' });
  const mute = el('input', { type: 'checkbox', checked: sound, onchange: () => { sound = mute.checked; store.set('followSound', sound); } });
  const speaks = el('button', { type: 'button', class: 'btn', 'aria-pressed': String(voice), onclick() { voice = !voice; speaks.setAttribute('aria-pressed', String(voice)); store.set('followVoice', voice); if (voice) speak('Voice on.'); else globalThis.speechSynthesis?.cancel(); } }, 'Voice');
  const button = (label, onclick, name = 'btn') => el('button', { type: 'button', class: name, onclick }, label);
  const back = button('Back to the route', () => newWay('back'), 'btn main');
  const straight = button('Straight to the end', () => newWay('end'));
  const home = button('Go back the way I came', () => newWay('home'), 'btn main');
  const itself = el('input', { type: 'checkbox', checked: auto, onchange: () => { auto = itself.checked; store.set('followAuto', auto); } });
  const goal = el('select', { 'aria-label': 'Time limit', onchange: setLimit }, [['', 'No time limit'], ['start', 'Back at the start by'], ['end', 'At the end by']].map(([value, label]) => el('option', { value }, label)));
  const clockTime = el('input', { type: 'time', 'aria-label': 'Time', hidden: true, onchange: setLimit });
  const sunset = button('Sunset', () => { clockTime.value = clockValue(sunTimes(Date.now(), hooks.route().points[0]).set); setLimit(); });
  const revert = button('Undo', undo);
  const ready = el('span', { class: 'dim' });
  const early = button('Go back the way I came', () => newWay('home'));
  const finds = el('div', { class: 'follow-row', role: 'group', 'aria-label': 'Find ahead' });
  const slopes = el('div', { class: 'follow-climbs', hidden: true });
  const slopeWords = el('span', {});
  const more = el('div', { class: 'follow-more', hidden: true }, slopes,
    el('div', { class: 'follow-row' }, goal, clockTime, sunset),
    el('div', { class: 'follow-row' }, el('label', { class: 'check' }, mute, 'Sound'), el('label', { class: 'check' }, itself, 'Find a new way by itself')),
    finds, early, dry, open, ready);
  const toggle = el('button', { type: 'button', class: 'btn', 'aria-expanded': 'false', onclick: () => openMore(more.hidden) }, 'More');
  bar.append(el('div', { class: 'follow-head' }, turning, state, main), facts, closing, closingName, raining, timing,
    el('div', { class: 'follow-row follow-ways' }, round, shelter, back, straight, home, revert), more,
    el('div', { class: 'follow-foot' }, globalThis.speechSynthesis ? speaks : '', toggle, button('Stop', () => { const at = onAt; stop(); hooks.stopped(() => start(at)); })));

  function openMore(open = true) {
    more.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Less' : 'More';
    if (open && found) drawClimbs(hooks.route().samples);
    if (open) finds.replaceChildren('Find ahead', ...hooks.finds().map(([label, find]) => button(label, find)));
    // It begins right under what matters now, not half scrolled away.
    const scroller = bar.parentElement;
    scroller.scrollTop = 0;
    if (open) scroller.scrollTop += more.getBoundingClientRect().top - bar.firstElementChild.getBoundingClientRect().bottom;
  }
  let climbing = {}; // {samples, climbs, view}: worked out once for each route
  /** The climbs of the route. Drawn only while somebody looks. */
  function drawClimbs(samples) {
    if (climbing.samples !== samples) climbing = { samples, climbs: samples ? climbsIn(samples) : [] };
    slopes.hidden = !samples || arrived;
    const ahead = samples && !arrived ? climbAhead(climbing.climbs, samples, found.at) : {};
    if (slopes.hidden || more.hidden) return climbSoon(ahead);
    if (!climbing.view) {
      climbing.view = createClimbChart(samples, climbing.climbs);
      slopes.replaceChildren(climbing.view.chart, slopeWords);
    }
    climbing.view.move(found.at);
    const words = climbStory(ahead);
    if (slopeWords.textContent !== words) slopeWords.textContent = words;
    return climbSoon(ahead);
  }
  function setLimit() {
    const { set } = sunTimes(Date.now(), hooks.route().points[0]);
    clockTime.hidden = !goal.value;
    sunset.hidden = !goal.value || !Number.isFinite(set);
    // A first guess: what the trip plan says, sunset, or three hours when that is over.
    if (goal.value && !clockTime.value) clockTime.value = clockValue(hooks.backBy() || (set > Date.now() + HOUR / 4 ? set : Date.now() + 3 * HOUR));
    limit = goal.value && clockTime.value ? { goal: goal.value, deadline: nextTime(clockTime.value) } : null;
    warned = null;
    remember();
    draw();
  }
  function showLimit() {
    goal.value = limit?.goal || '';
    clockTime.value = limit ? clockValue(limit.deadline) : '';
    clockTime.hidden = sunset.hidden = !limit;
  }
  /** For a reload in the same tab. */
  const remember = () => store.tab.set('followMore', JSON.stringify({ behind, climbBack, farthest, limit }));

  async function newWay(kind, extra = {}) {
    if (busy || !place) return;
    busy = true;
    problem = '';
    tried = Date.now();
    draw();
    try {
      await hooks.newWay(kind, { place, at: onAt, behind, ...extra });
    } catch (error) {
      problem = `No new way: ${error.message}.`;
    }
    busy = false;
    draw();
  }
  /** change() puts another route in place, which goes on from here. home: it leads back to the start. */
  function carryOn(isHome, change) {
    const { points, samples } = hooks.route();
    const walked = onAt === null ? [] : routeUntil(points, onAt);
    const heights = (samples || []).filter((sample) => sample.at <= (onAt || 0)).map((sample) => sample.height).reverse();
    const kept = { pace, farthest: isHome ? 0 : farthest };
    const past = isHome ? [] : simplifyRoute([...behind, ...walked, { lat: place.lat, lon: place.lon }], 400);
    const climbing = isHome ? 0 : climbBack + (heights.length > 1 ? climb(heights).up : 0);
    const was = { route: hooks.snapshot(), more: { pace, past: behind, climbing: climbBack, farthest, at: onAt, limit: limit && { ...limit } } };
    const left = tracker.total - (onAt || 0);
    if (isHome && limit) limit.goal = 'end';
    changing = { ...kept, past, climbing };
    try { change(); } finally { changing = null; }
    const longer = tracker.total - left;
    before = { ...was, note: isHome ? 'This leads back to the start.' : Math.abs(longer) < 50 ? 'New way, about as long.' : `New way: ${formatDistance(Math.abs(longer))} ${longer > 0 ? 'longer' : 'shorter'}.` };
    speak(before.note);
    draw();
  }
  let changing = null;
  let before = null; // for Undo: {route, more, note}

  function undo() {
    const { route, more } = before;
    limit = more.limit;
    changing = more;
    try { hooks.restore(route); } finally { changing = null; }
    before = null;
    draw();
  }

  /** Whether there is time left, said aloud and with the alarm when it runs out. */
  function drawLimit(left, points, samples, speed, factor) {
    const metres = routeLength(behind) + found.at;
    farthest = Math.max(farthest, metres);
    if (!limit) { timing.textContent = ''; home.hidden = true; early.hidden = false; return; }
    if (limit.goal === 'start' ? farthest > 300 && metres < ARRIVED : arrived) {
      timing.textContent = limit.goal === 'start' ? 'You are back at the start' : '';
      home.hidden = true;
      return;
    }
    const heights = (samples || []).map((sample) => sample.height).reverse();
    const upBack = (part) => climbBack + (part.length > 1 ? climb(part).up : 0);
    const walked = (samples || []).filter((sample) => sample.at <= found.at).map((sample) => sample.height).reverse();
    const loop = distance(behind[0] || points[0], points.at(-1)) < LOOP;
    const now = timeLimit({
      ...limit, now: Date.now(), left: left.hours, back: travelHours(metres, upBack(walked), speed) * factor,
      whole: loop ? 0 : travelHours(routeLength(behind) + tracker.total, upBack(heights), speed) * factor,
    });
    const text = limitText(now);
    if (timing.textContent !== text) timing.textContent = text;
    timing.dataset.state = now.state;
    home.hidden = !['now', 'late'].includes(now.state) || now.goal === 'end';
    // Not when the limit is set: then the answer is right there.
    if (warned && warned !== now.state && ['now', 'late'].includes(now.state)) {
      navigator.vibrate?.([400, 150, 400]);
      if (sound) beep();
      speak(text);
    }
    warned = now.state;
    early.hidden = !home.hidden;
  }

  const speak = (text) => { if (voice) speakAloud(text); };
  /** Shows the next turn, and says it once when it is close. */
  function drawTurn(turns, speed) {
    const next = !arrived && found && !found.off && turns.find((turn) => turn.at > found.at - 8);
    turning.hidden = !next;
    if (next) [arrow.textContent, far.textContent, turnWords.textContent] = [turnArrow(next), turnIn(next.at - found.at), turnText(next)];
    if (!next || said === next.at || next.at - found.at > Math.min(250, Math.max(40, speed / 3.6 * WARN_SECONDS))) return;
    said = next.at;
    speak(`${next.at - found.at > 15 ? `In ${Math.round((next.at - found.at) / 10) * 10} metres, ` : ''}${turnText(next)}`);
  }

  let ahead = null; // {at, left} for the rain
  let rainTold = false;
  const rain = createRainWatch({ plan: (now) => (ahead ? spots(now) : []), changed: () => draw() });
  const spots = (now) => { const { points } = hooks.route(); return spotsAhead(now, ahead.at, ahead.left, (metres) => routeUntil(points, metres).at(-1)); };
  /** Rain or snow on the rest of the way. It is said once, gently: nobody is in danger from it. */
  function drawRain(left) {
    ahead = arrived || !found ? null : { at: found.at, left };
    const now = Date.now();
    const list = ahead ? spots(now).map((spot) => ({ ...spot, nowcast: rain.at(spot, now) })) : [];
    const { text, wet, soon, now: begun } = rainWords(rainAlong(list, now, now + Math.max(left.hours * HOUR, HOUR / 4)), list[0]?.nowcast?.temp, formatClock, now);
    const words = wet ? text.replace(/^./, (c) => c.toUpperCase()) : '';
    if (raining.textContent !== words) raining.textContent = words;
    shelter.hidden = !wet || !hooks.shelter();
    dry.textContent = !ahead || wet ? '' : text ? `On the way it stays ${text}.` : rain.state === 'error' ? 'The rain of the next hour could not be read.' : rain.state === 'ready' ? 'No radar tells about rain in the next hour here.' : '';
    // Whoever is in the rain already knows it.
    if (soon && !rainTold && !begun) { navigator.vibrate?.(200); speak(words); }
    if (text) rainTold = soon;
    rain.tick(now);
  }

  const closuresTold = new Set();
  /** A closed path ahead, with an alarm in time to go another way. It is said once for each. */
  function drawClosed(speed) {
    const known = found && !arrived ? hooks.closed(found.at) : null;
    const next = known?.next;
    const words = closedWords(next, found?.at);
    // Rounded, so that a screen reader does not read out every step.
    if (closing.textContent !== words) closing.textContent = words;
    closingName.textContent = words && next.notice.name;
    round.hidden = !words || !hooks.round();
    round.disabled = busy;
    open.textContent = !known || words ? '' : known.state === 'error' ? 'The city of Oulu’s closed paths could not be read.' : known.state !== 'ready' ? '' : next ? `Something is closed ${formatDistance(next.at - found.at)} ahead.` : 'The city of Oulu knows of nothing closed ahead.';
    if (!words || found.off || closuresTold.has(next.notice.id) || next.at - found.at > heardFrom(speed)) return;
    closuresTold.add(next.notice.id);
    navigator.vibrate?.([300, 100, 300]);
    if (sound) beep();
    speak(`${words}.${hooks.round() ? ' You can go around it.' : ''}`);
  }

  const say = (text) => { if (state.textContent !== text) state.textContent = text; };

  function draw() {
    if (!unwatch) return;
    const lost = !place || Date.now() - place.time > LOST_MS;
    const vague = place?.accuracy > MAX_ERROR && `Your position is only accurate to ${formatDistance(place.accuracy)}, waiting for a better one…`;
    bar.classList.toggle('off-route', Boolean(found?.off) && !lost);
    const fresh = before && (!found || found.at < UNDO_FOR);
    revert.hidden = !fresh || busy;
    back.hidden = straight.hidden = !found?.off || lost;
    back.disabled = straight.disabled = home.disabled = busy;
    ready.textContent = hooks.ready();
    early.disabled = busy || (!onAt && !behind.length);
    if (!found) {
      turning.hidden = true;
      main.textContent = formatDistance(tracker.total);
      facts.textContent = '';
      timing.textContent = '';
      raining.textContent = dry.textContent = '';
      closing.textContent = closingName.textContent = open.textContent = '';
      home.hidden = shelter.hidden = round.hidden = true;
      say((!lost && vague) || 'Finding where you are…');
      return;
    }
    const { points, samples, speed, turns = [] } = hooks.route();
    drawTurn(turns, speed);
    const left = whatIsLeft(tracker.total, found.at, samples, speed, pace.factor(speed));
    const arrival = Date.now() + left.hours * HOUR;
    const { set } = sunTimes(Date.now(), points.at(-1));
    const next = hooks.next(found.at);
    const uphill = drawClimbs(samples);
    main.textContent = arrived ? 'You are there' : `${formatDistance(left.metres)} left, there at ${formatClock(arrival)}`;
    facts.textContent = arrived ? '' : [
      `about ${formatHours(left.hours)}${pace.known ? ' at your pace' : ''}`,
      uphill || left.up >= 10 && `${Math.round(left.up / 10) * 10} m to climb`,
      Number.isFinite(set) && Date.now() < set && arrival > set && `after sunset (${formatClock(set)})`,
      next && `${next.name} in ${formatDistance(next.at - found.at)}`,
    ].filter(Boolean).join(' · ');
    drawLimit(left, points, samples, speed, pace.factor(speed));
    drawRain(left);
    drawClosed(speed);
    if (busy) say('Looking for a new way…');
    else if (lost) say(`No position since ${formatClock(place.time)}. It only updates while this page is on screen.`);
    else if (vague) say(vague);
    // Rounded, so that a screen reader does not read out every step.
    else if (found.off) say(`Off the route: it is ${formatDistance(Math.max(10, found.distance))} to the ${direction(place, found.spot)}.${problem && ` ${problem}`}`);
    else say(problem || (fresh ? before.note : ''));
    layer.set(place, routeUntil(points, found.at));
    if (centred) layer.show(place);
  }

  function moved(now) {
    place = now;
    const was = found;
    const update = tracker.update(now);
    if (update) {
      found = update;
      if (found.off) strayed ||= now.time;
      else {
        pace.add(found.at, now.time);
        if (strayed) problem = '';
        strayed = 0;
        const { named = [] } = hooks.route();
        const stop = named.find((one) => onAt !== null && onAt < one.at - ARRIVED && found.at >= one.at - ARRIVED && found.at < one.at + 200);
        if (stop) { speak(`You are at ${stop.name}.`); navigator.vibrate?.(400); }
        onAt = found.at;
      }
      // Only straying is worth an alarm, not starting from somewhere else.
      if (found.off && was && !was.off) {
        openMore(false); // the way back is what matters now
        bar.parentElement.scrollTop = 0;
        navigator.vibrate?.([200, 100, 200]);
        if (sound) beep();
        speak('You are off the route.');
      }
      if (found.arrived && was && was.at < found.at && !arrived) {
        arrived = true;
        speak('You are there.');
        navigator.vibrate?.(400);
      }
      if (arrived && tracker.total - found.at > 5 * ARRIVED) arrived = false;
      if (auto && found.off && onAt !== null && now.time - strayed > AUTO_AFTER && Date.now() - tried > AUTO_AGAIN) newWay('back');
      store.tab.set('follow', String(Math.round(found.at)));
      hooks.moved(found.at);
    } else layer.set(place, found ? routeUntil(hooks.route().points, found.at) : []);
    draw();
  }

  function restart(at = null) {
    tracker = createTracker(hooks.route().points, at);
    pace = changing?.pace || createPace();
    pace.pause();
    behind = changing?.past || [];
    climbBack = changing?.climbing || 0;
    farthest = changing?.farthest || 0;
    said = null;
    found = null;
    onAt = at;
    strayed = 0;
    problem = '';
    arrived = false;
    remember();
  }

  function start(at = null) {
    if (unwatch) return;
    if (hooks.route().points.length < 2) return;
    limit = null;
    warned = null;
    before = null;
    restart(at);
    place = null;
    centred = true;
    unwatch = watchPosition({ place: moved, failed(message) { stop(); hooks.say(message); } });
    if (!unwatch) return;
    store.tab.set('follow', String(at || 0));
    bar.hidden = false;
    openMore(false);
    showLimit();
    clock = setInterval(draw, 5000);
    draw();
    hooks.changed(true);
  }

  function stop() {
    store.tab.set('follow', null);
    store.tab.set('followMore', null);
    clearInterval(clock);
    globalThis.speechSynthesis?.cancel();
    bar.hidden = true;
    if (!unwatch) return;
    unwatch();
    unwatch = null;
    rain.stop();
    ahead = null;
    rainTold = false;
    closuresTold.clear();
    layer.clear();
    hooks.changed(false);
  }

  return {
    get active() { return Boolean(unwatch); },
    get place() { return unwatch ? place : null; },
    /** Metres from the start of the route, as far as known. */
    get at() { return unwatch ? onAt || 0 : 0; },
    start,
    stop,
    newWay,
    carryOn,
    openMore,
    /** After a reload in the same tab. */
    resume() {
      const at = store.tab.get('follow');
      if (at == null) return;
      let more = {};
      try { more = JSON.parse(store.tab.get('followMore')) || {}; } catch { /* Then without them. */ }
      start(Number(at) || null);
      if (!unwatch) return;
      ({ behind = [], climbBack = 0, farthest = 0, limit = null } = more);
      showLimit();
      remember();
      draw();
    },
    /** The route was changed or removed. */
    routeChanged() {
      if (!unwatch) return;
      if (hooks.route().points.length < 2) return stop();
      if (!changing) before = null;
      restart(changing ? changing.at || 0 : null);
      if (changing) showLimit();
      if (place) moved(place);
    },
    redraw: draw,
    /** Somebody moved the map themselves, so it stays there. */
    letGo() { centred = false; },
    get away() { return Boolean(unwatch) && !centred; },
    recentre() { centred = true; draw(); },
  };
}
