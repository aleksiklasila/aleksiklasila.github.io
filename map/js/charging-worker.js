// Reads Digitraffic's charging files away from the page, which would freeze meanwhile, and answers which sites are where.
import { compactSites, compactTariffs, inBoxes, noteStatuses, viewSite } from './charging.js';

const API = 'https://afir.digitraffic.fi/api/charging-network/v1';
const STORE = 'charging-1';
const DAY = 86400000;
const FRESH = 60000;
const PAGES = 6; // of changes; after a longer break everything is read anew

let base = null; // {time, sites, tariffs}
const known = new Map();
let statuses = null; // {read: ms, until: the service's own time of the last answer}

async function get(path) {
  let response;
  try {
    // The page's offline store would keep all of it, so this goes past it.
    response = await fetch(API + path, { cache: 'no-store', headers: { 'Digitraffic-User': 'area-research-map' }, signal: AbortSignal.timeout(60000) });
  } catch {
    throw new Error('no connection to the service');
  }
  if (!response.ok) throw new Error(`the server answered ${response.status}`);
  return response.json();
}
const store = async () => (self.caches ? caches.open(STORE) : null);

async function readBase() {
  base ||= await store().then((cache) => cache?.match(`${API}/compact`)).then((kept) => kept?.json()).catch(() => null);
  if (base && Date.now() - base.time < DAY) return;
  try {
    const { features } = await get('/locations/all');
    // Prices are worth having, but not worth failing for.
    const { tariffs } = await get('/tariffs/all').catch(() => ({ tariffs: [] }));
    base = { time: Date.now(), sites: compactSites(features), tariffs: compactTariffs(tariffs) };
    await store().then((cache) => cache?.put(`${API}/compact`, new Response(JSON.stringify(base)))).catch(() => {});
  } catch (error) {
    if (!base) throw error; // where the stations are changes slowly, so an older list will do
  }
}

async function readStatuses() {
  if (statuses && Date.now() - statuses.read < FRESH) return;
  let whole = !statuses;
  if (statuses) {
    let cursor = '';
    let until;
    for (let page = 0; page < PAGES; page++) {
      const answer = await get(`/locations/statuses?modifiedAfter=${encodeURIComponent(statuses.until)}${cursor && `&cursor=${encodeURIComponent(cursor)}`}`);
      noteStatuses(known, answer.statuses);
      until ||= answer.modifiedAt;
      cursor = answer.pagination?.nextCursor;
      if (!cursor) break;
    }
    if (cursor) whole = true;
    else statuses = { read: Date.now(), until: until || statuses.until };
  }
  if (whole) {
    const answer = await get('/locations/statuses/all');
    known.clear();
    noteStatuses(known, answer.statuses);
    statuses = { read: Date.now(), until: answer.modifiedAt };
  }
}

let line = Promise.resolve(); // one at a time, so that nothing is read twice
self.addEventListener('message', ({ data: { id, boxes } }) => {
  line = line.then(async () => {
    try {
      await readBase();
      let noStatus;
      try { await readStatuses(); } catch (error) { noStatus = error.message; }
      // What was free a while ago says little about now.
      if (noStatus) { known.clear(); statuses = null; }
      self.postMessage({ id, read: statuses?.read, noStatus, sites: base.sites.filter((site) => inBoxes(boxes, site)).map((site) => viewSite(site, known, base.tariffs)) });
    } catch (error) {
      self.postMessage({ id, error: error.message });
    }
  });
});
