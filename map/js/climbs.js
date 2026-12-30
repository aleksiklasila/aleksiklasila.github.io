// The climbs of a route: where each begins and ends, what to say about the next one, and a small profile with yourself on it.
import { svg } from './profile.js';
import { formatDistance } from './util.js';

const LEAST = 15; // metres up: less is hardly noticed
const STEEP_FROM = 0.02; // on average: slower rises are not felt as a climb
const NOISE = 5; // metres that the ground heights may be wrong
const SOON = 300; // metres before one is worth a word on the way

/** samples: [{at, height}] along the route -> [{start, end, up}] in metres, in order. A short dip on the way up belongs to the climb. */
export function climbsIn(samples) {
  const found = [];
  let [low, high] = [0, 0];
  const close = () => {
    const [a, b] = [samples[low], samples[high]];
    const up = b.height - a.height;
    if (up >= LEAST && up / (b.at - a.at) >= STEEP_FROM) found.push({ start: a.at, end: b.at, up });
  };
  samples.forEach(({ height }, i) => {
    const gained = samples[high].height - samples[low].height;
    if (height > samples[high].height) high = i;
    else if (samples[high].height - height > Math.max(NOISE, gained * 0.3)) { close(); low = high = i; }
    // It begins where the flat part ends.
    if (samples[high].height - samples[low].height < NOISE && height <= samples[low].height + 1) low = high = i;
  });
  if (samples.length) close();
  return found;
}

const heightAt = (samples, at) => {
  const i = samples.findIndex((sample) => sample.at >= at);
  if (i <= 0) return samples[i < 0 ? samples.length - 1 : 0].height;
  const [a, b] = [samples[i - 1], samples[i]];
  return a.height + (b.height - a.height) * (at - a.at) / (b.at - a.at || 1);
};
const round = (metres) => Math.max(1, Math.round(metres));

/** From `at` on: {on: {left, up}} on a climb, {next: {away, length, up}} before one, or {} when none is left. */
export function climbAhead(climbs, samples, at) {
  const now = climbs.find(({ start, end }) => at >= start && end - at > 30);
  if (now) {
    const up = heightAt(samples, now.end) - heightAt(samples, at);
    if (up >= NOISE) return { on: { left: now.end - at, up } };
  }
  const next = climbs.find(({ start }) => start > at);
  return next ? { next: { away: next.start - at, length: next.end - next.start, up: next.up } } : {};
}
/** A few words for the bar, only when it is about to matter: "uphill 400 m more, 25 m up". */
export const climbSoon = ({ on, next }) => (on ? `uphill ${formatDistance(on.left)} more, ${round(on.up)} m up` : next?.away <= SOON ? `a climb of ${round(next.up)} m in ${formatDistance(next.away)}` : '');
/** The whole of it. */
export const climbStory = ({ on, next }) => (on ? `On a climb now: ${formatDistance(on.left)} more, ${round(on.up)} m up.`
  : next ? `The next climb begins in ${formatDistance(next.away)}: ${round(next.up)} m up over ${formatDistance(next.length)}, ${round(next.up / next.length * 100)} % on average.`
    : 'No climb of 15 m or more is left.');

const [WIDTH, HEIGHT, LEFT, TOP, FLOOR] = [360, 74, 38, 8, 66];
/** The whole route from the side, with its climbs marked. move(at) puts you where you are; what is behind you fades. */
export function createClimbChart(samples, climbs) {
  const total = samples.at(-1).at || 1;
  const heights = samples.map(({ height }) => height);
  const low = Math.min(...heights);
  const high = Math.max(...heights, low + 20); // flat ground should not look like mountains
  const x = (at) => LEFT + at / total * (WIDTH - LEFT - 8);
  const y = (height) => FLOOR - (height - low) / (high - low) * (FLOOR - TOP);
  const path = (list) => list.map((one, i) => `${i ? 'L' : 'M'}${x(one.at).toFixed(1)},${y(one.height).toFixed(1)}`).join('');
  const under = (list) => `${path(list)}L${x(list.at(-1).at).toFixed(1)},${FLOOR}L${x(list[0].at).toFixed(1)},${FLOOR}Z`;
  const label = (height) => svg('text', { x: LEFT - 5, y: y(height) + 3, 'text-anchor': 'end' }, `${height.toFixed(0)} m`);
  const behind = svg('rect', { class: 'behind', x: LEFT, y: 0, width: 0, height: FLOOR });
  const you = svg('g', { class: 'you' }, svg('line', { y1: 2, y2: FLOOR }), svg('circle', { r: 5 }));
  const chart = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'profile climbs', role: 'img' },
    label(low), label(Math.max(...heights) - low < 8 ? high : Math.max(...heights)),
    svg('path', { class: 'area', d: under(samples) }),
    ...climbs.map(({ start, end }) => svg('path', { class: 'climb', d: under(samples.filter(({ at }) => at >= start && at <= end)) })),
    svg('path', { class: 'line', d: path(samples) }), behind, you);
  return {
    chart,
    move(at) {
      behind.setAttribute('width', (x(at) - LEFT).toFixed(1));
      you.setAttribute('transform', `translate(${x(at).toFixed(1)},0)`);
      you.lastChild.setAttribute('cy', y(heightAt(samples, at)).toFixed(1));
      chart.setAttribute('aria-label', `The route from the side, from ${low.toFixed(0)} to ${Math.max(...heights).toFixed(0)} m. You are at ${heightAt(samples, at).toFixed(0)} m.`);
    },
  };
}
