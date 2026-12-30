// Radio stations near a place. The open Radio Browser directory knows few places of Finnish stations, so those of the
// local ones are here, and so are Yle's regional streams, which it lists only in part.
import { distance, el, fetchJson, inFinland, safeUrl } from './util.js';

const SERVERS = ['https://de1.api.radio-browser.info', 'https://all.api.radio-browser.info'];
const LOCAL = 100000; // metres
const text = (value) => (typeof value === 'string' ? value : '');

/** Yle Radio Suomi by region: the name in its stream, the town, lat, lon */
const YLE = [
  ['YleOulu', 'Oulu', 65.012, 25.468], ['YleKemi', 'Kemi', 65.736, 24.564], ['YleRovaniemi', 'Rovaniemi', 66.503, 25.727], ['YleKajaani', 'Kajaani', 64.225, 27.73], ['YleKokkola', 'Kokkola', 63.838, 23.131],
  ['YlePohjanmaa', 'Vaasa', 63.096, 21.616], ['YleSeinajoki', 'Seinäjoki', 62.79, 22.84], ['YleKuopio', 'Kuopio', 62.893, 27.678], ['YleJoensuu', 'Joensuu', 62.601, 29.763], ['YleJKL', 'Jyväskylä', 62.242, 25.747],
  ['YleMikkeli', 'Mikkeli', 61.688, 27.272], ['YleTampere', 'Tampere', 61.498, 23.761], ['YlePori', 'Pori', 61.485, 21.797], ['YleHameenlinna', 'Hämeenlinna', 60.996, 24.464], ['YleLahti', 'Lahti', 60.983, 25.655],
  ['YleKotka', 'Kotka', 60.467, 26.946], ['YleTurku', 'Turku', 60.452, 22.267], ['YleRS', 'Helsinki', 60.17, 24.941],
];
const YLE_SERVER = 'https://icecast.live.yle.fi/radio/';
const yleStation = ([stream, town, lat, lon]) => ({ id: stream, name: `Yle Radio Suomi ${town}`, url: `${YLE_SERVER}${stream}/icecast.audio`, tags: 'local news', home: 'https://yle.fi/', lat, lon });
const byDistance = (a, b) => a.distance - b.distance;
const measured = (center) => (station) => ({ ...station, distance: distance(center, station) });
const inEstonia = ({ lat, lon }) => lat < 59.75 && lon > 23;
/** The one to listen to when something happens: Yle's for the region, or null outside Finland. */
export const yleFor = (center) => (inFinland(center) && !inEstonia(center) ? YLE.map(yleStation).map(measured(center)).sort(byDistance)[0] : null);

/** Local stations that the directory gives no place, or a wrong one. */
const PLACES = [
  [/^radio (mega|kaleva)$|^radio dei oulu/i, 65.012, 25.468], [/^radio kempele/i, 64.913, 25.508], [/^utajärven/i, 64.76, 26.42], [/^radio dei kajaani/i, 64.225, 27.73],
  [/^radio dei (rovaniemi)/i, 66.503, 25.727], [/^radio dei kemi/i, 65.736, 24.564], [/^radio dei kokkola/i, 63.838, 23.131], [/^radio vaasa|^yle vega österbotten/i, 63.096, 21.616], [/^radio dei lahti|^radio voima/i, 60.983, 25.655],
  [/^karjalainen syke/i, 62.601, 29.763], [/^radio sandels|^savon aallot/i, 62.893, 27.678], [/^radio auran aallot|^yle vega åboland|^radio dei turku/i, 60.452, 22.267], [/^radio pori$/i, 61.485, 21.797],
  [/^yle vega västnyland/i, 59.975, 23.437], [/^yle sámi/i, 68.906, 27.029], [/^radio helsinki|^radio dei helsinki/i, 60.17, 24.941],
];
/** Known all over Finland. The directory gives some of them the address of their office. */
const NATIONAL = /^(ylex|yle radio 1.*|yle klassinen|yle x3m|radio suomi ?pop|radio nova|radio rock.*|nrj|hitmix|aito iskelmä|iskelmä|classic hits|(radio )?nostalgia|groove fm|loop|kiss|kasari|ysäri|basso|suomirap|radio suomirock|radio city|radio classic|radio dei|radio patmos|easy hits|kantriradio|top51)$/i;
/** Where the directory puts what it knows only the country of. */
const MIDDLE = { lat: 61.9241, lon: 25.7482 };

/** The directory's answer, cleaned: secure streams that this browser can play, each once. */
export function normalizeRadio(data, canPlayPlaylists) {
  const seen = new Set();
  return data.flatMap((station) => {
    // Yle's streams answer securely too, though the directory has the old address of some.
    const url = safeUrl(text(station.url_resolved || station.url).replace(/^http:(\/\/icecast\.live\.yle\.fi\/)/, 'https:$1'));
    const name = text(station.name).trim();
    if (!url?.startsWith('https:') || !name || seen.has(name.toLowerCase()) || seen.has(url) || (station.hls && !canPlayPlaylists)) return [];
    seen.add(name.toLowerCase()).add(url);
    return [{ id: text(station.stationuuid), name, url, tags: text(station.tags).split(',').filter(Boolean).slice(0, 3).join(', '), home: safeUrl(station.homepage), distance: station.geo_distance, lat: station.geo_lat, lon: station.geo_long, country: text(station.countrycode) }];
  });
}

/** Finland and its borders: the local stations, Yle's first, and then those that are heard everywhere, `national`. */
export function finnishRadio(stations, center) {
  const yle = YLE.map(yleStation).map(measured(center)).sort(byDistance);
  const others = stations.filter(({ url }) => !YLE.some(([stream]) => url.includes(`/${stream}/`)) && !url.includes('ylers-'));
  const isNational = ({ name, country }) => country === 'FI' && NATIONAL.test(name);
  const national = (inEstonia(center) ? [] : others.filter(isNational)).map((station) => ({ ...station, distance: null, national: true }));
  const local = others.filter((station) => !isNational(station)).flatMap((station) => {
    const [, lat, lon] = (station.country === 'FI' && PLACES.find(([pattern]) => pattern.test(station.name))) || [null, station.lat, station.lon];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || distance({ lat, lon }, MIDDLE) < 100) return [];
    const placed = measured(center)({ ...station, lat, lon });
    return placed.distance < LOCAL ? [placed] : [];
  });
  // Yle for the region always, however far its town is, and first unless this is the other side of a border.
  const near = [...yle.slice(1).filter((one) => one.distance < LOCAL), ...local].sort(byDistance);
  const abroad = near.some((one) => one.country && one.country !== 'FI' && one.distance < yle[0].distance);
  return [...(abroad ? [...near, yle[0]].sort(byDistance) : [yle[0], ...near]), ...national];
}

async function ask(query, signal) {
  let lastError;
  for (const server of SERVERS) {
    try {
      return await fetchJson(`${server}/json/stations/search?${new URLSearchParams({ hidebroken: true, order: 'clickcount', reverse: true, ...query })}`, { signal, timeout: 12000 });
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/** {list, partly}: in Finland as above, elsewhere those within 60 km, or farther away when there are hardly any. partly: only what is known without the directory. */
export async function fetchRadio(center, signal) {
  const canPlayPlaylists = Boolean(document.createElement('audio').canPlayType('application/vnd.apple.mpegurl'));
  const near = (reach) => ask({ geo_lat: center.lat.toFixed(3), geo_long: center.lon.toFixed(3), geo_distance: reach, is_https: true, limit: 60 }, signal);
  if (inFinland(center)) {
    const answers = await Promise.allSettled([ask({ countrycode: 'FI', limit: 500 }, signal), near(60000)]);
    signal?.throwIfAborted();
    const found = answers.flatMap(({ value }) => value || []);
    return { list: finnishRadio(normalizeRadio(found, canPlayPlaylists), center), partly: answers.some(({ status }) => status === 'rejected') };
  }
  let list = [];
  for (const reach of [60000, 300000]) {
    list = normalizeRadio(await near(reach), canPlayPlaylists);
    if (list.length > 4) break;
  }
  return { list };
}

/** A button that plays Yle's station for the region, or stops it. */
export function listenButton(player, center) {
  const station = yleFor(center);
  if (!station) return null;
  const playing = () => player.station?.id === station.id;
  const words = () => (playing() ? `Stop ${station.name}` : `Listen to ${station.name}`);
  const button = el('button', { type: 'button', class: 'btn', onclick: () => { player.play(playing() ? null : station); button.textContent = words(); } }, words());
  return button;
}
