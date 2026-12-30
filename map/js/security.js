// Security around Finland: what the news says, and the military areas on the map. News matches are found by
// words, so they are leads to read, never confirmed alerts. That is why they stay out of the alert levels.
import { askGdelt, fetchFinland, isForeign, joinStories } from './headlines.js';
import { normalizeNews } from './media.js';
import { askMap } from './sources.js';
import { boxAround, distance, inFinland, store, validPoint } from './util.js';

/** Topic -> words to look for in headlines, in English, Finnish and Swedish. The first match counts. */
export const TOPICS = {
  air: { label: 'Airspace and drones', words: /airspace|drone|droni|ilmatila|missile|ohjus|ohjuks|incursion|shot down|alas ammu|ammuttiin alas|fighter jet|hävittäj|luftrum|drönar|\broboten\b/i, weight: 3 },
  signal: { label: 'GPS and communications', words: /\bgps\b|jamming|häirin|satellite navig|spoof|cyber|kyber|störning/i, weight: 2 },
  sea: { label: 'Baltic Sea and cables', words: /cable|kaapeli|pipeline|kaasuputk|shadow fleet|varjolaivast|baltic sea|itämer|östersjö|tanker/i, weight: 2 },
  border: { label: 'Border', words: /border|\braja\b|rajan|rajalla|itäraja|rajavartio|gräns/i, weight: 2 },
  sabotage: { label: 'Sabotage and threats', words: /sabotage|sabotaas|hybrid|explosion|räjähd|attack|hyökkäy|isku|threat|uhka/i, weight: 3 },
  military: { label: 'Military and exercises', words: /military|army|navy|air force|exercise|troops|nato|defen[cs]e|puolustusvoim|sotilas|sotaharjoit|ammunta|försvar/i, weight: 1 },
};
export const topicOf = (title) => Object.keys(TOPICS).find((key) => TOPICS[key].words.test(title)) || null;
const FINLAND = /finland|finnish|finska|suom|helsin|lapland|lappi|åland|ahvenanmaa/i;

const DAY = 86400000;
const FOREIGN = 2; // what a language that is not read takes away. What very many share still comes through.
/** How much a story matters: how many share it, whether it is about the country's security, and how fresh it is. A day takes away as much as one more person adds. */
const effect = (story, now) => (story.shares || 1) - (isForeign(story) ? FOREIGN : 0) + (TOPICS[topicOf(story.title)]?.weight || 0) / 2 - (now - story.time) / DAY;
/** What matters most first. */
export const byEffect = (stories, now = Date.now()) => stories.toSorted((a, b) => effect(b, now) - effect(a, now));
/** The one story of the last three days that matters most, or null. */
export const topStory = (stories, now = Date.now()) => byEffect(stories.filter((story) => now - story.time < 3 * DAY), now)[0] || null;
/** For the first screen: the best of here and the best of the country, then the next best. What matters most comes first. own, country: with `from`. */
export function firstStories(own, country, count = 3, now = Date.now()) {
  const [mine, wide] = [topStory(own, now) || own[0], topStory(country, now)];
  const both = byEffect([mine, wide].filter(Boolean), now);
  return [...both, ...byEffect([...own, ...country].filter((story) => !both.includes(story)), now)].slice(0, count);
}

/** Headlines about security, most relevant first. The same story from several papers counts once. */
export const normalizeSecurity = (data, now) => pickSecurity(normalizeNews(data), now);
export function pickSecurity(articles, now = Date.now()) {
  const told = new Set();
  return articles.flatMap((article) => {
    const topic = topicOf(article.title);
    const gist = article.title.toLowerCase().split(/\s[-–|]\s/)[0].replace(/[^\p{L}\p{N} ]/gu, '').split(' ').slice(0, 7).join(' ');
    if (!topic || told.has(gist)) return [];
    told.add(gist);
    const hours = Math.max(0, now - article.time) / 3600000;
    return [{ ...article, topic, relevance: TOPICS[topic].weight + (FINLAND.test(article.title) ? 3 : 0) - (isForeign(article) ? FOREIGN : 0) - hours / 24 }];
  }).sort((a, b) => b.relevance - a.relevance);
}

const QUERY = '(Finland OR Finnish OR "Baltic Sea") (airspace OR drones OR "GPS jamming" OR sabotage OR "undersea cable" OR "military exercise" OR "border guard" OR "defence forces" OR "air force")';
/** {articles, partial?, saved?}: `partial` when one of the two sources failed, `saved` is when it was read, if neither answers now. */
export async function fetchSecurity(signal, early = () => {}) {
  const show = (partial, ...lists) => ({ articles: pickSecurity(joinStories(...lists).filter((story) => Date.now() - story.time < 3 * 86400000)), partial });
  try {
    let shared = [];
    const [search, links] = await Promise.allSettled([
      askGdelt({ query: QUERY, maxrecords: 100, timespan: '3d' }, signal, { fresh: true, timeout: 25000 }).then(normalizeNews),
      // What people share is there long before the search answers.
      fetchFinland(signal).then((stories) => { shared = stories; early(show(true, shared)); return stories; }),
    ]);
    if (signal?.aborted || (search.reason && links.reason)) throw search.reason || signal.reason;
    const { articles } = show(false, search.value || [], shared);
    store.set('security', { articles: articles.slice(0, 60), time: Date.now() });
    return { articles, partial: Boolean(search.reason || links.reason) };
  } catch (error) {
    const kept = store.get('security', null);
    if (signal?.aborted || !kept) throw error;
    return { articles: kept.articles, saved: kept.time };
  }
}

/** Official pages that a web page cannot read by itself. */
export const securityLinks = ({ lat, lon }) => [
  ...(inFinland({ lat, lon }) ? [
    ['https://puolustusvoimat.fi/en/current-issues/firings-and-noise', 'Shooting and noise notices (Finnish Defence Forces)'],
    ['https://raja.fi/en/', 'Finnish Border Guard'],
  ] : []),
  [`https://gpsjam.org/?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&z=4.5`, 'Where GPS was disturbed yesterday (GPSJam)'],
  [`https://globe.adsbexchange.com/?mil=1&lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&zoom=6`, 'Military aircraft in the air now (ADS-B Exchange)'],
];

// --- Military areas, from OpenStreetMap ----------------------------------------------------------------------

const AREA_CAP = 60;
export function militarySql(center, radius) {
  const { west, south, east, north } = boxAround(center, radius);
  return `SELECT osm_id AS id, tags->>'name' AS name, tags->>'military' AS military, round((ST_Area(geom::geography) / 1e6)::numeric, 2) AS km2,
    ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, 0.0003), 5) AS shape, ST_Y(ST_PointOnSurface(geom)) AS lat, ST_X(ST_PointOnSurface(geom)) AS lon FROM postpass_polygon
    WHERE (tags->>'landuse' = 'military' OR tags->>'military' IN ('danger_area', 'range', 'training_area', 'base', 'naval_base', 'airfield', 'barracks'))
    AND geom && ST_MakeEnvelope(${west},${south},${east},${north},4326) ORDER BY ST_Area(geom) DESC LIMIT ${AREA_CAP}`;
}
const MILITARY = { danger_area: 'Danger area', range: 'Shooting range', training_area: 'Training area', base: 'Base', naval_base: 'Naval base', airfield: 'Airfield', barracks: 'Barracks' };
export const normalizeMilitary = (rows, center) => {
  const places = new Set();
  return rows.flatMap(({ id, name, military, km2, shape, lat, lon }) => {
    const geometry = typeof shape === 'string' ? JSON.parse(shape) : shape;
    const key = [Number(lat).toFixed(3), Number(lon).toFixed(3)].join();
    // The same island is often drawn twice, once as a relation.
    if (!validPoint(Number(lat), Number(lon)) || !/Polygon$/.test(geometry?.type) || places.has(key) || !(km2 > 0.01)) return [];
    places.add(key);
    return [{ id, name: name || MILITARY[military] || 'Military area', what: MILITARY[military] || 'Military area', km2: Number(km2), lat: Number(lat), lon: Number(lon), geometry, distance: distance(center, { lat: Number(lat), lon: Number(lon) }) }];
  }).sort((a, b) => a.distance - b.distance);
};
export const fetchMilitary = async (center, radius, signal) => normalizeMilitary(await askMap(militarySql(center, radius), signal), center);
