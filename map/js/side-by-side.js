// Some areas next to each other: how near everyday places are, who lives there and how many road accidents there were.
// All of it is counted in the same way around each centre, whatever radius the areas were saved with.
import { LAST_YEAR, YEARS, fetchAccidents } from './accidents.js';
import { NEEDS, needTags } from './daily.js';
import { fetchPeople, thousands } from './people.js';
import { askMap } from './sources.js';
import { formatDistance, inFinland } from './util.js';

/** Around each centre, for the number of residents and accidents. */
export const AROUND = 2000;
export const MOST_AREAS = 5;
const REACH = 0.18; // degrees of latitude, about 20 km: how far the nearest places are looked for
const REACH_KM = 20;
const NOT_FOR_ALL = ['private', 'no', 'members', 'residents'];

const quoted = (words) => words.map((word) => `'${word}'`).join(',');
export function nearestSql(areas) {
  const when = needTags().map(([need, key, values]) => [need, `tags->>'${key}' IN (${quoted(values)})`]);
  const point = 'ST_SetSRID(ST_MakePoint(a.lon,a.lat),4326)';
  return `SELECT area, need, away, near FROM (SELECT *, row_number() OVER (PARTITION BY area, need ORDER BY away) AS place, count(*) FILTER (WHERE away <= 1000) OVER (PARTITION BY area, need) AS near FROM (
    SELECT a.i AS area, CASE ${when.map(([need, test]) => `WHEN ${test} THEN ${need}`).join(' ')} END AS need, round(ST_Distance(ST_PointOnSurface(p.geom)::geography, ${point}::geography)) AS away
    FROM (VALUES ${areas.map(({ lat, lon }, i) => `(${i},${lon.toFixed(5)},${lat.toFixed(5)},${(REACH / Math.max(0.05, Math.cos((lat * Math.PI) / 180))).toFixed(3)})`).join(',')}) AS a(i, lon, lat, wide)
    JOIN postpass_pointpolygon p ON p.geom && ST_Expand(${point}, a.wide, ${REACH})
    WHERE (${when.map(([, test]) => test).join(' OR ')}) AND coalesce(tags->>'access', '') NOT IN (${quoted(NOT_FOR_ALL)})) AS found) AS ranked WHERE place = 1`;
}
/** -> for each area a list with {away, near} or null for each need */
export const readNearest = (rows, areas) => areas.map((_, area) => NEEDS.map((__, need) => {
  const row = rows.find((one) => Number(one.area) === area && Number(one.need) === need);
  return row ? { away: Number(row.away), near: Number(row.near) } : null;
}));

/** {nearest, people, accidents}: each a list with one entry for each area; null where it did not load, 'far' where nobody has looked. */
export async function fetchSideBySide(areas, signal) {
  const orNull = (name, promise) => promise.catch((error) => { if (signal?.aborted) throw error; console.error(`Comparing ${name} failed`, error); return null; });
  const known = (area, name, ask) => (inFinland(area) ? orNull(name, ask(area)) : 'far');
  const [nearest, people, accidents] = await Promise.all([
    orNull('everyday places', askMap(nearestSql(areas), signal).then((rows) => readNearest(rows, areas))),
    Promise.all(areas.map((area) => known(area, 'residents', (one) => fetchPeople(one, AROUND, signal)))),
    Promise.all(areas.map((area) => known(area, 'accidents', (one) => fetchAccidents(one, AROUND, signal)))),
  ]);
  if (!nearest && [...people, ...accidents].every((one) => !one || one === 'far')) throw new Error('could not reach the server');
  return { nearest: nearest || areas.map(() => null), people, accidents };
}

/** -> [{title, note, rows: [{label, cells: [text], best: [index]}]}]. Only distances have a best: more people or fewer accidents are not better by themselves. */
export function sideTables({ nearest, people, accidents }) {
  const lost = 'did not load';
  const of = (list, read) => list.map((one) => (one === 'far' ? 'not known' : one === null ? lost : read(one) ?? '–'));
  const places = NEEDS.map(({ label }, i) => {
    const found = nearest.map((area) => area?.[i]);
    const least = Math.min(...found.filter(Boolean).map(({ away }) => away));
    return {
      label, cells: nearest.map((area) => (!area ? lost : !area[i] ? 'none mapped' : `${formatDistance(area[i].away)}${area[i].near > 1 ? ` (${thousands(area[i].near)})` : ''}`)),
      best: found.flatMap((one, area) => (one && formatDistance(one.away) === formatDistance(least) ? [area] : [])),
    };
  });
  const percent = (value) => (value == null ? null : `${value} %`);
  const some = (pick) => (one) => (pick(one) == null ? null : pick(one));
  const count = (test) => ({ accidents: list, missing }) => (missing.length === YEARS.length ? null : `${thousands(list.filter(test).length)}${missing.length ? '+' : ''}`);
  const plain = (label, cells) => ({ label, cells, best: [] });
  return [
    { title: 'Nearest', note: `In brackets, how many are within 1 km. The nearest of each is highlighted. In a straight line from the centre, up to about ${REACH_KM} km. From OpenStreetMap, where places can be missing.`, rows: places },
    { title: 'People and homes', note: `Residents within ${AROUND / 1000} km of the centre. Income and homes are of the postal code area the centre lies in.`, rows: [
      plain('People per km²', of(people, some(({ people: p }) => p && thousands(p.perKm2)))),
      plain('Under 15', of(people, ({ people: p }) => percent(p?.children))),
      plain('65 or older', of(people, ({ people: p }) => percent(p?.old))),
      plain('Median income', of(people, ({ postal: p }) => p?.income && `${thousands(p.income)} €`)),
      plain('In a rented home', of(people, ({ postal: p }) => percent(p?.rented))),
      plain('Homes in flats', of(people, ({ postal: p }) => percent(p?.flats))),
    ] },
    { title: 'Road accidents with injuries', note: `Within ${AROUND / 1000} km of the centre in ${YEARS[0]}–${LAST_YEAR}. Busy places have more because more people pass, so fewer does not alone mean safer.`, rows: [
      plain('All', of(accidents, count(() => true))),
      plain('With pedestrians', of(accidents, count((a) => a.walk))),
      plain('With cyclists', of(accidents, count((a) => a.bike))),
      plain('Death or serious injury', of(accidents, count((a) => a.harm !== 'injury'))),
    ] },
  ].filter(({ rows }) => rows.some(({ cells }) => cells.some((cell) => cell !== 'not known')));
}
