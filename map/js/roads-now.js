// What a driver or a passenger needs to know first, in a few lines. Pure functions.
import { CONDITIONS, isSlow, roadsAt } from './live.js';
import { noticeNow } from './notices.js';

const level = (step) => CONDITIONS[step.condition].level;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** When a road is poor to drive on, or null when it stays normal: {level: the worst to come, first: how it begins, with its label, words}. clock(ms) names a time. */
export function poorTimes(steps, clock) {
  const first = steps.findIndex((step) => level(step) > 0);
  if (first < 0) return null;
  const at = (i) => clock(Date.parse(steps[i].time));
  const end = steps.findIndex((step, i) => i > first && level(step) === 0);
  const again = end < 0 ? -1 : steps.findIndex((step, i) => i > end && level(step) > 0);
  // Poor now and very poor tonight is not very poor now.
  const worse = steps.findIndex((step, i) => i > first && level(step) > level(steps[first]));
  const surface = (i) => (steps[i].surface ? ` (${steps[i].surface})` : '');
  const more = worse < 0 ? '' : `${again === worse ? ', and' : ','} ${CONDITIONS[steps[worse].condition].label.toLowerCase()} from ${at(worse)}${surface(worse)}`;
  const start = steps[first].observed ? 'now' : `from ${at(first)}`;
  const until = end < 0 ? (steps[first].observed ? ` and until at least ${at(steps.length - 1)}` : ' on') : `${steps[first].observed ? ', until' : ' to'} ${at(end)}`;
  return { level: Math.max(...steps.map(level)), start: Date.parse(steps[first].time), fromNormal: first > 0, first: level(steps[first]), worse: worse < 0 ? null : more.replace(/^,( and)? /, ''), label: CONDITIONS[steps[first].condition].label, words: `${start}${until}${surface(first)}${again < 0 || again === worse ? '' : `, and again from ${at(again)}`}${more}` };
}

/** On how many roads, the worst first: "2 of 4 main roads, poor on 1 more". list: from poorTimes. of(n) names that many. */
const worsening = (list) => list.filter((times) => times.fromNormal || times.level > times.first).length;
function onRoads(list, of) {
  const top = Math.max(...list.map((times) => times.first));
  const n = list.filter((times) => times.first === top).length;
  return { label: Object.values(CONDITIONS)[top].label, start: Math.min(...list.filter((times) => times.first === top).map((times) => times.start)), on: `${of(n)}${n < list.length ? `, poor on ${list.length - n} more` : ''}` };
}
const AHEAD = 6 * 3600000; // a road that turns poor later than this is told, but does not stand out yet
/** Of roads from roadsAt(), those that are or will be poor: {count, already, start, level, near: whether it matters by now}, or null. */
export function poorRoads(roads, clock, now) {
  const poor = roads.map((road) => poorTimes(road.steps, clock)).filter(Boolean);
  if (!poor.length) return null;
  const already = poor.some((times) => times.words.startsWith('now'));
  const start = Math.min(...poor.map((times) => times.start));
  const level = Math.max(...poor.map((times) => times.level));
  return { count: poor.length, already, start, level, near: already || level > 1 || start - now <= AHEAD };
}

/** The main roads together: {level, text}. The worst road is named, and of equally bad ones the one that is bad first. kept: ids of roads that are always named. */
export function drivingText(all, clock, now = 0, kept = []) {
  const roads = roadsAt(all, now);
  if (!roads.length) return all.length ? { text: 'The saved road forecast has run out' } : null;
  const mine = kept.flatMap((id) => roads.filter((road) => road.id === id)).map((road) => ({ road, times: poorTimes(road.steps, clock) }));
  if (mine.length) {
    const others = roads.filter((road) => !kept.includes(road.id) && poorTimes(road.steps, clock)).length;
    return { level: Math.max(...mine.map(({ times }) => times?.level || 0)), text: [
      ...mine.map(({ road, times }) => `★ ${road.name}: ${times ? `${times.label.toLowerCase()} ${times.words}` : `normal until ${clock(Date.parse(road.steps.at(-1).time))}`}`),
      others && `Poor on ${plural(others, 'other main road')}`].filter(Boolean).join('. ') };
  }
  const poor = roads.flatMap((road) => { const times = poorTimes(road.steps, clock); return times ? [{ name: road.name, ...times }] : []; }).sort((a, b) => b.level - a.level || a.start - b.start);
  if (!poor.length) return { level: 0, quiet: true, text: `Normal on ${roads.length === 1 ? 'the main road' : `all ${roads.length} main roads`} until ${clock(Math.min(...roads.map((road) => Date.parse(road.steps.at(-1).time))))}` };
  const [{ name, words, worse, fromNormal }] = poor;
  const { near } = poorRoads(roads, clock, now);
  const already = poor.filter((times) => !times.fromNormal);
  const worsens = already.length ? worsening(poor) : 0;
  const { label, on } = onRoads(already.length ? already : poor, (n) => `${n} of ${plural(roads.length, 'main road')}`);
  // A dot tells how it is, the words what comes.
  const shown = already.length ? Math.max(...already.map((times) => times.first)) : poor[0].level;
  return { level: near ? shown : 0, text: `${already.length ? label : `Normal now, ${label.toLowerCase()} later`} on ${on}${worsens && !worse ? `, worse later${roads.length > 1 ? ` on ${worsens}` : ''}` : ''}. ${name}: ${worse && !fromNormal ? worse : words}` };
}

/** All of it in one line, for the overview: {level, text}, or null when nothing is known.
 * roads: from the road forecast, or null. closures: from closuresText. count: notices of any kind. */
export function roadsInShort(roads, closures, count, clock, now = 0) {
  const valid = roadsAt(roads || [], now);
  const poor = valid.map((road) => poorTimes(road.steps, clock)).filter(Boolean);
  const already = poor.filter((times) => times.words.startsWith('now'));
  const spell = already.length ? already : poor;
  const worst = Math.max(0, ...spell.map((times) => times.level));
  const of = (n) => (n === valid.length ? (n === 1 ? 'the main road' : `all ${n} main roads`) : `${n} of ${valid.length} main roads`);
  const { label, on, start } = spell.length ? onRoads(spell, of) : {};
  const driving = poor.length > 0 && `${label} driving ${already.length ? 'now' : `from ${clock(start)}`} on ${on}${already.length && worsening(poor) ? ', worse later' : ''}`;
  const shut = closures.level > 0 && closures.text;
  if (driving || shut) return { level: Math.max(closures.level, poorRoads(valid, clock, now)?.near ? (already.length ? Math.max(...already.map((times) => times.first)) : worst) : 0), text: [shut, driving].filter(Boolean).join('. ') };
  const rest = count > 0 && plural(count, 'traffic notice');
  if (valid.length) return { level: 0, text: `Normal driving on ${of(valid.length)}${rest ? `. ${rest}` : ''}` };
  return rest ? { level: 0, text: rest } : null;
}

/** Notices with what they mean now, those that matter most first. notices: with `distance`. */
export const sortNotices = (notices, now) => notices.map((one) => ({ ...one, now: one.notice && noticeNow(one.notice, now) }))
  .sort((a, b) => (b.now?.weight ?? -1) - (a.now?.weight ?? -1) || a.distance - b.distance);

/** Closures and accidents: {level, text}. sorted: from sortNotices */
export function closuresText(sorted, distanceText) {
  const inForce = sorted.filter((one) => one.now && !one.foot);
  const hard = inForce.filter((one) => one.now.weight === 3);
  const waits = inForce.filter((one) => one.now.weight === 2).length;
  // What could not be read as anything known is still something.
  const unclear = inForce.filter((one) => one.now.finnish && one.now.weight === 0).length;
  const rest = [waits && `${plural(waits, 'place')} where you may have to wait`, unclear && plural(unclear, 'other notice')].filter(Boolean).join(', ');
  if (!hard.length) return { level: 0, quiet: !rest, text: `No closures or accidents${rest ? `. ${rest}` : ''}` };
  const [{ now, distance }] = hard;
  return { level: 1, text: `${now.kind === 'Accident' ? 'Accident' : now.words.split(', ')[0].replace(/^./, (c) => c.toUpperCase())}: ${now.name}, ${distanceText(distance)}${hard.length > 1 ? `, and ${hard.length - 1} more` : ''}` };
}

/** Closed walkways and cycleways, which only Oulu tells: {level, text}. sorted: from sortNotices */
export function pathsText(sorted, distanceText) {
  const [closed, works] = [3, 1].map((weight) => sorted.filter((one) => one.foot && one.now?.weight === weight));
  const more = works.length ? `. Works at ${plural(works.length, 'other place')}`.replace('other ', closed.length ? 'other ' : '') : '';
  if (!closed.length) return { level: 0, quiet: !more, text: `No closed paths${more}` };
  const nearest = closed.reduce((a, b) => (b.distance < a.distance ? b : a));
  return { level: 1, text: `${plural(closed.length, 'path')} closed, the nearest ${distanceText(nearest.distance)} away${more}` };
}

const MUCH = 0.25; // from this share on, a slow or busy spot is more than a spot
/** Whether so many of all make a slow day, not only a slow spot. */
export const isMuch = (some, all) => some > 0 && some / all >= MUCH;
/** How the traffic runs: {level, text}, or null without counters. */
export function speedText(counters) {
  if (!counters.length) return null;
  const slow = counters.filter(isSlow).sort((a, b) => a.free - b.free);
  if (slow.length && !isMuch(slow.length, counters.length)) return { level: 0, text: `Normal at most counters, slow at ${slow.length} of ${counters.length}: ${slow[0].name}${slow.length > 1 ? ' the most' : ''}` };
  return slow.length ? { level: 1, text: `Slow at ${slow.length} of ${plural(counters.length, 'counter')}, the most at ${slow[0].name}` } : { level: 0, quiet: true, text: `Flows normally at ${counters.length === 1 ? 'the only counter' : `all ${counters.length} counters`}` };
}
