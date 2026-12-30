// Where the headlines come from. Two sources that make up for each other: GDELT searches the world's news sites, but
// takes one question every five seconds and often does not answer. And public Mastodon posts about a place link to
// stories; of those only the links to known news sites and authorities are used, never the words of the posts.
import { fetchJson, safeUrl } from './util.js';

const GDELT = 'https://api.gdeltproject.org/api/v2/doc/doc?';
const GAP = 5500;
const DAY = 86400000;
const text = (value) => (value == null ? '' : String(value));

/** Editors stand behind what these publish, or it is an authority's own word. A subdomain counts as its site. */
const SITES = new Set(`yle.fi hs.fi is.fi iltalehti.fi mtvuutiset.fi aamulehti.fi ts.fi kaleva.fi ksml.fi savonsanomat.fi ess.fi karjalainen.fi lapinkansa.fi
  ilkkapohjalainen.fi satakunnankansa.fi kouvolansanomat.fi kymensanomat.fi esaimaa.fi hameensanomat.fi lansivayla.fi helsinginuutiset.fi vantaansanomat.fi
  aamuset.fi hbl.fi vasabladet.fi abounderrattelser.fi alandstidningen.ax maaseuduntulevaisuus.fi suomenkuvalehti.fi helsinkitimes.fi stt.fi sttinfo.fi
  valtioneuvosto.fi presidentti.fi poliisi.fi raja.fi puolustusvoimat.fi ilmatieteenlaitos.fi stuk.fi traficom.fi fintraffic.fi 112.fi
  reuters.com apnews.com bbc.com bbc.co.uk theguardian.com dw.com euronews.com france24.com politico.eu aljazeera.com nytimes.com washingtonpost.com cnn.com ft.com bloomberg.com
  err.ee lsm.lv lrt.lt svt.se sverigesradio.se dn.se svd.se aftonbladet.se expressen.se gp.se nrk.no vg.no aftenposten.no dr.dk politiken.dk ruv.is thebarentsobserver.com
  tagesschau.de spiegel.de zeit.de faz.net sueddeutsche.de lemonde.fr lefigaro.fr liberation.fr elpais.com elmundo.es corriere.it repubblica.it ansa.it nos.nl nrc.nl vrt.be rtbf.be orf.at derstandard.at srf.ch nzz.ch rte.ie`.split(/\s+/));
const NOT_NEWS = /^(areena|arenan)\./; // programmes to watch
const LANGUAGES = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'language' }) : null;
/** 'it' or 'it-IT' -> 'Italian', '' when it is not known. */
export function languageName(code) {
  const short = text(code).split('-')[0];
  if (!LANGUAGES || !/^[a-z]{2,3}$/i.test(short)) return '';
  const name = LANGUAGES.of(short);
  return name.toLowerCase() === short.toLowerCase() ? '' : name;
}
/** The languages somebody likes to read, by the setting and by what the browser is set to. null: any. */
export const languagesRead = (setting, browser = []) => (setting === 'any' ? null : new Set(['English', setting === 'sv' ? 'Swedish' : 'Finnish', ...browser.map(languageName).filter(Boolean)]));
let read = languagesRead('fi');
export const setLanguagesRead = (languages) => { read = languages; };
/** Whether a story is in a language that is not read here. One without a known language is not. */
export const isForeign = ({ language }) => Boolean(read && language && !read.has(language));
export function siteOf(url) {
  const address = safeUrl(url);
  const host = address ? new URL(address).hostname.replace(/^www\./, '') : '';
  if (NOT_NEWS.test(host)) return null;
  const parts = host.split('.');
  return parts.map((_, i) => parts.slice(i).join('.')).find((name) => SITES.has(name)) || null;
}

/** Stories that posts link to: [{url, title, site, language, time, shares}], `shares` being how many people linked to it. */
export function normalizeLinks(posts, now = Date.now()) {
  const stories = new Map();
  for (const post of posts) {
    const url = safeUrl(post.card?.url);
    const site = url && siteOf(url);
    const title = text(post.card?.title).replace(/\s+/g, ' ').trim();
    if (!site || !title || post.sensitive || post.spoiler_text) continue;
    const time = Date.parse(post.card.published_at || post.created_at);
    if (!(now - time < 7 * DAY)) continue;
    const key = url.replace(/[?#].*$/, '');
    const story = stories.get(key) || { url, title, site, language: languageName(post.card.language), time, by: new Set() };
    story.by.add(text(post.account?.acct));
    story.time = Math.min(story.time, time);
    stories.set(key, story);
  }
  return [...stories.values()].map(({ by, ...story }) => ({ ...story, shares: by.size })).sort((a, b) => b.time - a.time);
}

/** The same story from both sources once, the newest first. */
export function joinStories(...lists) {
  const seen = new Set();
  return lists.flat().filter((story) => {
    const keys = [story.url.replace(/[?#].*$/, ''), story.title.toLowerCase()];
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  }).sort((a, b) => b.time - a.time);
}

async function tagged(tag, signal) {
  return fetchJson(`https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=40`, { signal, timeout: 15000 });
}
/** Fails only when none of the tags could be read. */
export async function fetchLinks(tags, signal) {
  const answers = await Promise.allSettled(tags.map((tag) => tagged(tag, signal)));
  if (answers.every((answer) => answer.status === 'rejected')) throw answers[0].reason;
  return normalizeLinks([...new Map(answers.flatMap((answer) => answer.value || []).map((post) => [post.id, post])).values()]);
}
let finland = null; // {time, list}: the same for every area
export async function fetchFinland(signal) {
  if (!finland || Date.now() - finland.time > 10 * 60000) finland = { time: Date.now(), list: await fetchLinks(['suomi', 'finland', 'uutiset', 'yle'], signal) };
  return finland.list;
}

const pause = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});
let free = 0; // when the next question may be asked
/** Asks GDELT in turn with whoever else asks, and once more when it refuses. */
export async function askGdelt(query, signal, options = {}) {
  const url = GDELT + new URLSearchParams({ mode: 'artlist', format: 'json', sort: 'datedesc', ...query });
  for (let attempt = 0; ; attempt++) {
    const at = Math.max(Date.now(), free);
    free = at + GAP;
    await pause(at - Date.now(), signal);
    try {
      return await fetchJson(url, { signal, timeout: 20000, ...options });
    } catch (error) {
      if (signal?.aborted || attempt) throw error;
    }
  }
}
