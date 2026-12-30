// What people write and photograph about a place: articles, news, pictures.
import { askGdelt, fetchFinland, fetchLinks, joinStories } from './headlines.js';
import { calendarDayKey, boxAround, distance, fetchJson, inFinland, safeUrl, validPoint } from './util.js';

const text = (value) => (value == null ? '' : String(value));

// --- The name of the municipality, which the news is searched with --------------------------------

// ISO 3166-2 code: what people tag it with, and its name in English.
const REGIONS = {
  '01': ['Ahvenanmaa', 'Åland'], '02': ['Etelä-Karjala', 'South Karelia'], '03': ['Etelä-Pohjanmaa', 'South Ostrobothnia'], '04': ['Etelä-Savo', 'South Savo'], '05': ['Kainuu', 'Kainuu'],
  '06': ['Kanta-Häme', 'Kanta-Häme'], '07': ['Keski-Pohjanmaa', 'Central Ostrobothnia'], '08': ['Keski-Suomi', 'Central Finland'], '09': ['Kymenlaakso', 'Kymenlaakso'], 10: ['Lappi', 'Lapland'],
  11: ['Pirkanmaa', 'Pirkanmaa'], 12: ['Pohjanmaa', 'Ostrobothnia'], 13: ['Pohjois-Karjala', 'North Karelia'], 14: ['Pohjois-Pohjanmaa', 'North Ostrobothnia'], 15: ['Pohjois-Savo', 'North Savo'],
  16: ['Päijät-Häme', 'Päijät-Häme'], 17: ['Satakunta', 'Satakunta'], 18: ['Uusimaa', 'Uusimaa'], 19: ['Varsinais-Suomi', 'Southwest Finland'],
};
/** The region of Finland in the answer of a place search, as {tag, name}, or null. */
export function regionOf(address) {
  const code = /^FI-(\d\d)$/.exec(text(address['ISO3166-2-lvl4']))?.[1];
  const found = REGIONS[code] || (text(address.country_code) === 'fi' && Object.values(REGIONS).find((names) => names.includes(text(address.state))));
  return found ? { tag: tagOf(found[0]), name: found[1] } : null;
}

let named = null;
export async function nameOf(center, signal) {
  if (named && distance(named.center, center) < 500) return named;
  const spot = { lat: center.lat.toFixed(4), lon: center.lon.toFixed(4) };
  let address;
  try {
    ({ address = {} } = await fetchJson(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ format: 'jsonv2', zoom: 10, ...(inFinland(center) && { 'accept-language': 'fi' }), ...spot })}`, { signal, timeout: 12000 }));
  } catch (error) {
    if (signal?.aborted) throw error;
    const { features } = await fetchJson(`https://photon.komoot.io/reverse?${new URLSearchParams(spot)}`, { signal, timeout: 12000 }).catch(() => { throw error; });
    const p = features?.[0]?.properties || {};
    address = { ...p, country_code: text(p.countrycode).toLowerCase() };
  }
  const name = address.city || address.town || address.municipality || address.village || address.county || address.state;
  if (!name) throw new Error('there is no named place here');
  named = { center, name: text(name), country: text(address.country_code), region: regionOf(address) };
  return named;
}

// --- News -----------------------------------------------------------------------------------------

/** "20261228T143000Z" -> ms */
const gdeltTime = (value) => Date.parse(text(value).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));

export function normalizeNews(data) {
  const seen = new Set();
  return (data.articles || []).flatMap((article) => {
    const url = safeUrl(article.url);
    const title = text(article.title).replace(/\s+([,.:;!?])/g, '$1').trim();
    if (!url || !title || seen.has(title)) return [];
    seen.add(title);
    return [{ url, title, site: text(article.domain), language: text(article.language), time: gdeltTime(article.seendate) }];
  }).sort((a, b) => b.time - a.time);
}

/** Searches that open in a new tab, for when the feed is down or not enough. */
export const newsLinks = ({ name, country }) => [
  ...(country === 'fi' ? [['Yle', `https://haku.yle.fi/?query=${encodeURIComponent(name)}`]] : []),
  ['Google News', `https://news.google.com/search?q=${encodeURIComponent(name)}`],
  ['Bing News', `https://www.bing.com/news/search?q=${encodeURIComponent(name)}`],
];

/** `guess` is a name to use when nobody answers what this place is called. */
export async function fetchNews(center, signal, guess, show = () => {}) {
  const place = await nameOf(center, signal).catch((error) => {
    if (signal?.aborted || !guess) throw error;
    return { name: guess, country: inFinland(center) ? 'fi' : '' };
  });
  const isFinnish = place.country === 'fi';
  const result = { place, articles: [], region: place.region ? { name: place.region.name, articles: [] } : null, finland: isFinnish ? [] : null, error: null, waiting: true };
  const add = (stories) => { result.articles = joinStories(result.articles, stories); show({ ...result }); };
  // The name and the search links are useful at once; the feed can take a while.
  show({ ...result });
  const [search, links] = await Promise.allSettled([
    askGdelt({ query: `"${place.name.replaceAll('"', '')}"`, maxrecords: 40, timespan: '7d' }, signal).then((data) => add(normalizeNews(data))),
    fetchLinks([tagOf(place.name)], signal).then(add),
    // A small town is seldom in the news, but its region is.
    place.region && fetchLinks([place.region.tag], signal).then((stories) => { result.region = { ...result.region, articles: stories }; show({ ...result }); }),
    isFinnish && fetchFinland(signal).then((stories) => { result.finland = stories; show({ ...result }); }),
  ]);
  if (signal?.aborted) throw signal.reason;
  result.error = search.reason?.message || null;
  result.linksError = links.reason?.message || null;
  return { ...result, waiting: false };
}

// --- Public posts -----------------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', aring: 'å', Auml: 'Ä', Ouml: 'Ö', Aring: 'Å' };
/** The words of a post without its markup. The result is only ever used as plain text. */
export const plainText = (html) => text(html).replace(/<[^>]*>/g, ' ').replace(/&(#x?[\da-f]+|\w+);/gi, (all, code) => {
  if (code[0] !== '#') return ENTITIES[code] ?? ENTITIES[code.toLowerCase()] ?? all;
  const number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
  return number > 0 && number < 0x110000 ? String.fromCodePoint(number) : '';
}).replace(/\s+/g, ' ').trim();
export const tagOf = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function normalizePosts(data) {
  const writers = new Set();
  return data.flatMap((post) => {
    const url = safeUrl(post.url);
    const words = plainText(post.content);
    // Whatever its writer or their server marked as sensitive stays out.
    const by = text(post.account?.acct);
    // One post each, so that nobody can fill the list.
    if (!url || !words || post.sensitive || post.spoiler_text || writers.has(by)) return [];
    writers.add(by);
    return [{ url, text: words.length > 220 ? `${words.slice(0, 220).replace(/\s\S*$/, '')}…` : words, by, time: Date.parse(post.created_at) }];
  }).slice(0, 8);
}
export const fetchPosts = async (name, signal) => normalizePosts(await fetchJson(`https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(tagOf(name))}?limit=30`, { signal, timeout: 15000 }));

// --- Pictures -------------------------------------------------------------------------------------

/** Newest Sentinel-2 passes over the centre, one per day: the picture whose own centre is nearest. */
export function normalizeScenes(data, center, limit = 4) {
  const days = new Map();
  for (const { id, properties, assets } of data.features) {
    const day = text(properties.datetime).slice(0, 10);
    const picture = safeUrl(assets?.thumbnail?.href);
    const cloud = Math.round(properties['eo:cloud_cover']);
    const away = properties['proj:centroid'] ? distance(center, properties['proj:centroid']) : Infinity;
    // Passes at the edge of the satellite's view fill only part of their picture.
    if (picture && !(properties['s2:nodata_pixel_percentage'] > 30) && !(days.get(day)?.away <= away)) days.set(day, { id, time: properties.datetime, cloud, picture, away, visual: safeUrl(assets.visual?.href), epsg: properties['proj:epsg'] ?? Number(text(properties['proj:code']).replace('EPSG:', '')) });
  }
  return [...days.values()].sort((a, b) => b.time.localeCompare(a.time)).slice(0, limit);
}
/** The clearest picture of each month before the newest ones, for comparing seasons. */
export function clearestPerMonth(scenes, newest) {
  const monthOf = (scene) => scene.time.slice(0, 7);
  const months = new Map();
  for (const scene of scenes) {
    if (newest.some((other) => monthOf(other) === monthOf(scene)) || months.get(monthOf(scene))?.cloud <= scene.cloud) continue;
    months.set(monthOf(scene), scene);
  }
  return [...months.values()].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 12);
}
export async function fetchScenes(center, signal) {
  const { west, south, east, north } = boxAround(center, 200);
  const search = (extra) => fetchJson(`https://earth-search.aws.element84.com/v1/search?${new URLSearchParams({ collections: 'sentinel-2-l2a', bbox: [west, south, east, north].join(), sortby: '-properties.datetime', ...extra })}`, { signal });
  const day = (ago) => `${new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10)}T00:00:00Z`;
  const [recent, year] = await Promise.allSettled([
    search({ limit: 40, query: '{"eo:cloud_cover":{"lt":60}}' }),
    search({ limit: 100, datetime: `${day(380)}/${day(0)}`, query: '{"eo:cloud_cover":{"lt":10},"s2:nodata_pixel_percentage":{"lt":30}}' }),
  ]);
  if (recent.status === 'rejected') throw recent.reason;
  const newest = normalizeScenes(recent.value, center);
  // The older ones are an extra.
  return [...newest, ...(year.status === 'fulfilled' ? clearestPerMonth(normalizeScenes(year.value, center, Infinity), newest) : [])];
}

/** Openly licensed photos of plants, animals and fungi somebody has just seen here. */
export const normalizeNature = (data) => data.results.flatMap((sighting) => {
  const [lat, lon] = text(sighting.location).split(',').map(Number);
  const photo = sighting.photos?.[0];
  const picture = safeUrl(text(photo?.url).replace('/square.', '/small.'));
  if (!validPoint(lat, lon) || !picture) return [];
  const { taxon } = sighting;
  return [{
    id: sighting.id, lat, lon, picture, name: text(taxon?.preferred_common_name || taxon?.name || sighting.species_guess) || 'Not identified yet', date: text(sighting.observed_on),
    // The site moves rare species' places on purpose.
    vague: Boolean(sighting.obscured), credit: text(photo.attribution), url: `https://www.inaturalist.org/observations/${sighting.id}`,
  }];
});
export async function fetchNature(center, radius, signal) {
  const query = new URLSearchParams({ lat: center.lat.toFixed(4), lng: center.lon.toFixed(4), radius: radius / 1000, per_page: 24, order_by: 'observed_on', photos: true, photo_license: 'cc0,cc-by,cc-by-nc,cc-by-sa,cc-by-nc-sa' });
  return normalizeNature(await fetchJson(`https://api.inaturalist.org/v1/observations?${query}`, { signal }));
}

/** Photos taken along streets and paths. `thumb` and `sd` lie on the servers of whoever runs that part of Panoramax. */
export function normalizeStreet(answers) {
  const spots = [];
  const photos = answers.flatMap((data) => data.features).sort((a, b) => text(b.properties.datetime).localeCompare(text(a.properties.datetime)));
  for (const { id, geometry, properties, providers = [], assets } of photos) {
    const [lon, lat] = geometry?.coordinates || [];
    const picture = safeUrl(assets?.thumb?.href);
    // One drive gives hundreds of nearly equal pictures.
    if (!picture || !validPoint(lat, lon) || spots.some((other) => distance(other, { lat, lon }) < 400)) continue;
    spots.push({ id: text(id), lat, lon, picture, large: safeUrl(assets.sd?.href) || picture, date: text(properties.datetime).slice(0, 10), credit: [text(providers.at(-1)?.name || properties['geovisio:producer']), text(properties.license)].filter(Boolean).join(', ') });
  }
  return spots;
}
/** Asks for each quarter of the area by itself, so that one long drive does not fill the whole answer. */
export async function fetchStreet(center, radius, signal) {
  const { west, south, east, north } = boxAround(center, radius);
  const quarters = [[west, south, center.lon, center.lat], [center.lon, south, east, center.lat], [west, center.lat, center.lon, north], [center.lon, center.lat, east, north]];
  const results = await Promise.allSettled(quarters.map((box) => fetchJson(`https://api.panoramax.xyz/api/search?${new URLSearchParams({ bbox: box.join(), limit: 25, sortby: '-ts' })}`, { signal, timeout: 20000 })));
  const found = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!found.length) throw results[0].reason;
  return normalizeStreet(found);
}

// --- Events ---------------------------------------------------------------------------------------

/** Linked Events covers Helsinki and its neighbours. */
export const hasEvents = ({ lat, lon }) => lat > 59.9 && lat < 60.7 && lon > 24 && lon < 25.7;

export function normalizeEvents(data, now = Date.now()) {
  const seen = new Set();
  const say = (words) => text(words?.en || words?.fi || words?.sv).trim();
  return data.data.flatMap((event) => {
    const [lon, lat] = event.location?.position?.coordinates || [];
    const name = say(event.name);
    const start = Date.parse(event.start_time);
    const end = Date.parse(event.end_time);
    const key = `${name}@${event.location?.id}`;
    if (!name || !validPoint(lat, lon) || !Number.isFinite(start) || (end || start) < now || seen.has(key) || ['EventCancelled', 'EventPostponed'].includes(event.event_status)) return [];
    seen.add(key);
    return [{ id: text(event.id), lat, lon, name, start, end: end || null, place: say(event.location.name), about: [event.keywords, event.audience].map((words) => (words || []).map((word) => text(word['@id']).split('/').at(-2)).filter(Boolean)), free: Boolean(event.offers?.some((offer) => offer.is_free)), url: safeUrl(say(event.info_url)) }];
  });
}
/** From one day to another, or today and the next two. Exhibitions and other things that last longer than a day are left out. -> {items, total: how many there are, read: how many of them came} */
export async function fetchEvents(center, radius, signal, from = null, until = from) {
  if (!hasEvents(center)) return { items: [], total: 0, read: 0 };
  const day = (n) => calendarDayKey(Date.now() + n * 86400000);
  const query = new URLSearchParams({ dwithin_origin: `${center.lon.toFixed(4)},${center.lat.toFixed(4)}`, dwithin_metres: Math.round(radius), start: from || day(0), end: until || from || day(2), max_duration: 86400, include: 'location', sort: 'start_time', page_size: 100 });
  const data = await fetchJson(`https://api.hel.fi/linkedevents/v1/event/?${query}`, { signal });
  const items = normalizeEvents(data);
  return { items, total: data.meta.count, read: data.data.length };
}

// --- Wikipedia ------------------------------------------------------------------------------------

export const normalizeArticles = (data, language) => Object.values(data.query?.pages || {}).flatMap((page) => {
  const { lat, lon } = page.coordinates?.[0] || {};
  return validPoint(lat, lon) ? [{ id: `${language}${page.pageid}`, lat, lon, name: text(page.title), about: text(page.description), picture: safeUrl(page.thumbnail?.source), url: `https://${language}.wikipedia.org/?curid=${page.pageid}`, language }] : [];
});
async function articlesIn(language, center, radius, signal) {
  const query = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: `${center.lat.toFixed(4)}|${center.lon.toFixed(4)}`, ggsradius: Math.min(10000, radius), ggslimit: 50,
    prop: 'coordinates|description|pageimages', pithumbsize: 160, colimit: 50, pilimit: 50,
  });
  return normalizeArticles(await fetchJson(`https://${language}.wikipedia.org/w/api.php?${query}`, { signal }), language);
}

/** The same articles by way of Wikidata, for when Wikipedia does not answer. Slower, and without pictures. */
export function normalizeWikidata(data) {
  const seen = new Set();
  return data.results.bindings.flatMap((row) => {
    const [, lon, lat] = (/^Point\((\S+) (\S+)\)$/.exec(row.loc?.value) || []).map(Number);
    const url = safeUrl(row.en?.value || row.fi?.value);
    if (!validPoint(lat, lon) || !url || seen.has(url)) return [];
    seen.add(url);
    return [{ id: text(row.item?.value), lat, lon, name: text(row.itemLabel?.value), about: text(row.itemDescription?.value), picture: null, url, language: row.en ? 'en' : 'fi' }];
  });
}
async function articlesFromWikidata(center, radius, signal) {
  const site = (language) => `OPTIONAL { ?${language} schema:about ?item; schema:isPartOf <https://${language}.wikipedia.org/> }`;
  const query = `SELECT ?item ?itemLabel ?itemDescription ?loc ?en ?fi WHERE {
    SERVICE wikibase:around { ?item wdt:P625 ?loc. bd:serviceParam wikibase:center "Point(${center.lon.toFixed(4)} ${center.lat.toFixed(4)})"^^geo:wktLiteral; wikibase:radius "${Math.min(10, radius / 1000)}"; wikibase:distance ?d. }
    ${site('en')} ${site('fi')} FILTER(BOUND(?en)${inFinland(center) ? ' || BOUND(?fi)' : ''})
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fi,sv,mul". } } ORDER BY ?d LIMIT 80`;
  return normalizeWikidata(await fetchJson(`https://query.wikidata.org/sparql?${new URLSearchParams({ format: 'json', query })}`, { signal, timeout: 30000 }));
}

/** English articles, and in Finland also the Finnish ones about places that have no English one. */
export async function fetchArticles(center, radius, signal) {
  const results = await Promise.allSettled(['en', ...(inFinland(center) ? ['fi'] : [])].map((language) => articlesIn(language, center, radius, signal)));
  const found = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!found.length) {
    if (signal?.aborted) throw signal.reason;
    return articlesFromWikidata(center, radius, signal).catch(() => { throw results[0].reason; });
  }
  const [first, second = []] = found;
  return [...first, ...second.filter((article) => !first.some((other) => distance(article, other) < 80))];
}
