// Saves happenings all over Finland to map/data/happenings.json: festivals, motorsport, the Grand Markets tour and Oulu's yearly events.
// Their pages cannot be read by other web pages, so the map carries a copy: only what, when and where, with a link to the source.
// Run with: node map/tools/update-happenings.mjs   (about two minutes the first time; places it knows are not asked again)
// The dates in BY_HAND are read from the pages named there. Check them once a year.
import { readFile, writeFile } from 'node:fs/promises';

const HEADERS = { 'User-Agent': 'area-research-map' };
const FILE = new URL('../data/happenings.json', import.meta.url);
const AKK = 'https://www.autourheilu.fi';
// What people go to watch. Practice races, and the many small everyman races, are left to AKK's own calendar.
const FESTIVALS = 'https://festivals.fi/en/festivals/';
const SPORTS = { ralli: 'Rally', rallisprint: 'Rally sprint', rallicross: 'Rallycross', 'rata-ajo': 'Circuit racing', drifting: 'Drifting', 'jrata-ajo': 'Ice racing' };
const MARKETS = 'https://www.eurooppamarkkinat.fi/';
const market = (town, spot, start, end) => ({ name: `International Grand Market, ${town}`, kind: 'market', start, end, town, spot, about: 'Food and crafts from over 30 countries', url: MARKETS });
const BY_HAND = [
  market('Kerava', 'Kauppakaari', '2027-05-06', '2027-05-09'), market('Turku', 'Aurajokiranta', '2027-05-13', '2027-05-16'), market('Tampere', 'Hämeenpuisto', '2027-05-20', '2027-05-23'),
  market('Pori', 'Eteläranta', '2027-05-27', '2027-05-30'), market('Seinäjoki', 'Kirkkokatu', '2027-06-03', '2027-06-06'), market('Jyväskylä', 'Lutakonaukio', '2027-06-10', '2027-06-13'),
  market('Lahti', 'Kirkkokatu', '2027-06-17', '2027-06-20'), market('Mikkeli', 'Satama', '2027-06-24', '2027-06-27'), market('Lappeenranta', 'Satamatori', '2027-07-01', '2027-07-04'),
  market('Raasepori', 'Fleminginkatu', '2027-07-08', '2027-07-11'), market('Kristiinankaupunki', 'Keskusta', '2027-07-15', '2027-07-18'), market('Rauma', 'Kauppakatu', '2027-07-21', '2027-07-24'),
  market('Joensuu', 'Kauppatori', '2027-07-29', '2027-08-01'), market('Kajaani', 'Raatihuoneentori', '2027-08-05', '2027-08-08'), market('Kuopio', 'Satamatori', '2027-08-12', '2027-08-15'),
  market('Oulu', 'Pakkahuoneenkatu', '2027-08-19', '2027-08-22'), market('Tornio', 'Hallituskatu', '2027-08-26', '2027-08-29'), market('Rovaniemi', 'Rovakatu', '2027-09-02', '2027-09-05'),
  market('Kokkola', 'Tapahtumapuisto', '2027-09-09', '2027-09-12'), market('Turku', 'Aurajokiranta', '2027-09-16', '2027-09-19'), market('Helsinki', 'Senaatintori', '2027-09-23', '2027-10-03'),
  { name: 'Qstock', kind: 'festival', start: '2027-07-30', end: '2027-07-31', town: 'Oulu', spot: 'Kuusisaari', url: 'https://qstock.fi/en/' },
  { name: "Children's New Year (Lasten uusivuosi)", kind: 'city', start: '2026-12-31', town: 'Oulu', spot: 'Rotuaari', about: 'From 19:00', url: 'https://www.ouka.fi/uusivuosi' },
  { name: 'Dálvemánnu, Sámi culture festival', kind: 'city', start: '2027-02-01', end: '2027-02-07', town: 'Oulu', url: 'https://www.ouka.fi/dalvemannu' },
  { name: 'Oulu kylässä, for new residents', kind: 'city', start: '2027-09-03', town: 'Oulu', spot: 'Mannerheiminpuisto', url: 'https://www.ouka.fi/oulun-paivat/oulukylassa' },
  { name: 'Oulu Days (Oulun Päivät)', kind: 'city', start: '2027-09-03', end: '2027-09-05', town: 'Oulu', url: 'https://www.ouka.fi/oulun-paivat' },
];
/** Places the place search cannot find by the words in the calendar. */
const BETTER = {
  'Rovaniemi, Kemijärvi, Ranua': 'Rovaniemi', 'Paide Viro': [58.8856, 25.5572], 'Varsinais-Suomi': 'Turku', Hartola: 'Hartolan kirkko, Hartola', 'Lipposen Maarata': 'Rantasalmi',
  'Kärrynen, Nousiainen': 'Nousiainen', 'Kiiluntie/Kiilun moottorirata, Raahe': 'Raahe', 'Tykkimäen Moottorirata Kouvola': 'Tykkimäki, Kouvola', 'VVL Circuit': 'Nivala',
  'Ala-Talkkari Areena': 'Lapua', 'Pesämäen moottorirata': 'Pesämäen moottoriurheilukeskus', 'Keskusta, Kristiinankaupunki': 'Kristiinankaupunki',
};

/** Pins that are in another town than the festival. */
const MOVED = { 'Spelit, Folk and Games in South Ostrobothnia, Alajärvi': [62.9995, 23.8181], 'Folklandia, Turku-Kapellskär': [60.4352, 22.2197] };
const today = new Date().toISOString().slice(0, 10);
const days = ({ start, end = start }) => (Date.parse(end) - Date.parse(start)) / 86400000;

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&').replace(/&#0?39;|&apos;/g, "'").replaceAll('&quot;', '"').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code)).replace(/\s+/g, ' ').trim();
const day = (text) => { const [, d, m, y] = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/) || []; return y && `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; };

async function motorsport() {
  const found = [];
  for (const [page, label] of Object.entries(SPORTS)) {
    const response = await fetch(`${AKK}/kalenterit/kilpailukalenteri/${page}/`, { headers: HEADERS });
    if (!response.ok) throw new Error(`AKK's calendar of ${page} answered ${response.status}`);
    const rows = (await response.text()).match(/<tr class='row-[\s\S]*?<\/tr>/g) || [];
    for (const row of rows) {
      const [when, name, place, , level] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => plain(cell));
      const [start, end] = when.split('-').map(day);
      if (!start || !name || /harjoitus/i.test(level)) continue;
      found.push({ name: name.replace(/Drfting/, 'Drifting'), kind: 'motor', start, ...(end && { end }), town: place, about: `${label}${/\bSM\b/.test(level) ? ', Finnish championship' : ''}`, url: AKK + row.match(/data-href='([^']+)'/)?.[1], ...(/^<tr class='[^']*cancelled/.test(row) && { cancelled: true }) });
    }
    await wait(500);
  }
  if (found.length < 10) throw new Error(`Only ${found.length} races found: has the page changed?`);
  return found;
}

/** The members of Finland Festivals, whose page has a map with the dates. */
async function festivals() {
  const response = await fetch(FESTIVALS, { headers: HEADERS });
  if (!response.ok) throw new Error(`Finland Festivals answered ${response.status}`);
  const month = (name) => String(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].indexOf(name) + 1).padStart(2, '0');
  const found = [...(await response.text()).matchAll(/data-lat="([\d.]+)" data-lng="([\d.]+)"><div class="marker-content"><h3>([\s\S]*?)<\/h3><p class="date">([\s\S]*?)<\/p><a href="(https:\/\/festivals\.fi\/[^"]+)"/g)].flatMap(([, lat, lon, name, line, url]) => {
    const [when, town = ''] = plain(line).split(' | ');
    const [start, end] = [...when.matchAll(/(\d{1,2}) ([A-Z][a-z]+) (20\d\d)/g)].map(([, d, m, y]) => `${y}-${month(m)}-${d.padStart(2, '0')}`);
    return start ? [{ name: plain(name).replace(new RegExp(`, ${town}$`), ''), kind: 'festival', start, ...(end && end !== start && { end }), town, about: 'Member of Finland Festivals', url, lat: Number(Number(lat).toFixed(4)), lon: Number(Number(lon).toFixed(4)) }] : [];
  });
  if (found.length < 20) throw new Error(`Only ${found.length} festivals found: has the page changed?`);
  return found;
}

const old = await readFile(FILE, 'utf8').then(JSON.parse, () => ({ places: {} }));
const places = {};
async function locate(words) {
  if (places[words] !== undefined) return places[words];
  if (old.places[words] && !BETTER[words]) return places[words] = old.places[words];
  if (Array.isArray(BETTER[words])) return places[words] = BETTER[words];
  await wait(1100); // Nominatim allows one question a second
  const query = new URLSearchParams({ q: BETTER[words] || words, countrycodes: 'fi', format: 'jsonv2', limit: 1 });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, { headers: HEADERS });
  if (!response.ok) throw new Error(`The place search answered ${response.status}`);
  const [hit] = await response.json();
  if (process.env.SHOW) console.log(words, '->', hit?.display_name);
  return places[words] = hit ? [Number(Number(hit.lat).toFixed(4)), Number(Number(hit.lon).toFixed(4))] : null;
}

const events = [];
const lost = [];
for (const { spot, ...event } of [...await festivals(), ...await motorsport(), ...BY_HAND]) {
  if ((event.end || event.start) < today) continue;
  if (!(days(event) >= 0 && days(event) < 200)) { lost.push(`${event.name}: from ${event.start} to ${event.end}`); continue; }
  if (event.lat) {
    const [lat, lon] = MOVED[event.name] || [event.lat, event.lon];
    events.push({ ...event, lat, lon });
    continue;
  }
  const exact = spot && await locate(`${spot}, ${event.town}`);
  const at = exact || await locate(event.town);
  if (!at) { lost.push(`${event.name}: ${event.town}`); continue; }
  // rough: the pin is only at the town.
  const rough = !exact && (spot || !/rata|keskus|circuit|ring|puisto|zone/i.test(BETTER[event.town] || event.town));
  events.push({ ...event, ...(rough && { rough }), ...(spot && { town: `${spot}, ${event.town}` }), lat: at[0], lon: at[1] });
}
events.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
const text = `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), places, events }).replaceAll('{"name"', '\n{"name"')}\n`;
await writeFile(FILE, text);
console.log(`Saved ${events.length} happenings, ${Math.round(text.length / 1024)} kB.${lost.length ? ` Left out: ${lost.join('; ')}` : ''}`);
