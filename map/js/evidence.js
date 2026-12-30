// A warning covers a whole region. This says what is measured near you for it, so that you see whether it has reached you.
import { CONDITIONS, roadsAt } from './live.js';
import { distance, formatDay, formatDistance } from './util.js';

export const REACH = 40000; // metres: what is further away says little about here
const FRESH = 2 * 3600000;
const inWords = (cm) => (cm === 0 ? 'unchanged' : `${Math.abs(cm)} cm ${cm > 0 ? 'up' : 'down'}`);

/** Kind of alert -> the source that is needed besides the weather stations, which are always read. */
export const NEEDED = { flood: 'levels', traffic: 'roadcond' };

/** The nearest gauge and the two that rose the most, the nearest first. */
function floods({ levels }) {
  if (!levels) return null;
  const close = levels.filter((one) => one.distance <= REACH);
  if (!close.length) return { title: `No water level gauges within ${REACH / 1000} km` };
  const [nearest, ...rest] = close;
  const shown = [nearest, ...rest.toSorted((a, b) => b.change - a.change).filter(({ change }) => change > 0).slice(0, 2)].sort((a, b) => a.distance - b.distance);
  return { title: `Water levels near here, in the week to ${formatDay(Math.min(...shown.map(({ time }) => time)))}`, rows: shown.map((one) => [one.name, inWords(one.change), formatDistance(one.distance)]) };
}
function roads({ roads: list }, now) {
  if (!list) return null;
  const known = roadsAt(list, now);
  if (!known.length) return null;
  const level = ({ steps }) => CONDITIONS[steps[0].condition].level;
  const bad = known.filter((road) => level(road) > 0);
  if (!bad.length) return { title: `Now normal on ${known.length === 1 ? 'the main road' : `all ${known.length} main roads`} in this area` };
  const worst = Math.max(...bad.map(level));
  return { title: `Now ${worst > 1 ? 'very poor' : 'poor'} on ${worst > 1 ? bad.filter((road) => level(road) === worst).length : bad.length} of ${known.length} main road${known.length > 1 ? 's' : ''} in this area` };
}
/** The station with the strongest or lowest reading, as that is what the warning is about. */
const measured = (field, best, words) => ({ stations = [], center }, now) => {
  const near = stations.flatMap((one) => {
    const away = distance(center, one);
    return Number.isFinite(one[field]) && away <= REACH && now - new Date(one.time) < FRESH ? [{ ...one, away }] : [];
  }).sort((a, b) => best * (b[field] - a[field]) || a.away - b.away);
  return near.length ? { title: words(near[0][field]), detail: `${near[0].name}, ${formatDistance(near[0].away)}` } : null;
};
const LOOKS = {
  flood: floods, traffic: roads,
  wind: measured('gust', 1, (gust) => `Strongest gust measured near here now: ${gust.toFixed(0)} m/s`),
  cold: measured('air', -1, (air) => `Coldest measured near here now: ${air.toFixed(0)} °C`),
  heat: measured('air', 1, (air) => `Warmest measured near here now: ${air.toFixed(0)} °C`),
};
/** seen: {center, stations, levels, roads}, null for what is not read yet -> {title, detail?, rows?: [[name, words, how far]]} or null. */
export const evidence = (alert, seen, now = Date.now()) => (alert.here && Object.hasOwn(LOOKS, alert.kind) ? LOOKS[alert.kind](seen, now) : null);
/** Why there is nothing measured to show, when its source failed. */
export const unmeasured = ({ here, kind }, failed) => (here && Object.hasOwn(NEEDED, kind) && failed(NEEDED[kind]) ? { title: `${kind === 'flood' ? 'The water levels' : 'The road conditions'} near here did not load` } : null);
/** What has to be read for these alerts. */
export const neededFor = (alerts) => new Set(alerts.flatMap(({ here, kind }) => (here && Object.hasOwn(NEEDED, kind) ? [NEEDED[kind]] : [])));
