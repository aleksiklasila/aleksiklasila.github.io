// What the electronic signs beside the main roads show now: messages, warning signs, speed limits and temperatures.
// From Fintraffic's Digitraffic (CC BY 4.0). A sign that Fintraffic calls faulty is left out.
import { roadJson } from './sources.js';
import { validPoint } from './util.js';

/** The warning signs by their number, as Fintraffic lists them: [what, how bad]. */
const SYMBOLS = {
  133: ['Congestion', 1], 141: ['Uneven road', 1], 142: ['Roadworks', 1], 143: ['Loose gravel', 1], 144: ['Slippery road', 1], 147: ['Dangerous shoulders', 1], 154: ['Ski track', 0],
  155: ['Elk', 1], 156: ['Reindeer', 1], 165: ['Traffic lights', 0], 183: ['Crosswind', 1], 189: ['Other danger', 1],
};
/** What the screens say. The first that fits a part of the text takes it. A text with none of these stays in Finnish. */
const WORDS = [
  [/TUNNELI SULJETTU/, 'tunnel closed', 2], [/RAMPPI SULJETTU/, 'ramp closed', 2], [/SILTA SULJETTU/, 'bridge closed', 2], [/TIE SULJETTU/, 'road closed', 2], [/KAISTA SULJETTU/, 'lane closed', 1],
  [/ONNETTOMUUS|KOLARI/, 'accident', 2], [/KIERTOTIE/, 'detour', 1], [/TIETYÖ/, 'roadworks', 1], [/RUUHKA|JONO/, 'congestion', 1],
  [/ERITTÄIN HUONO AJOKELI/, 'very poor driving conditions', 2], [/HUONO AJOKELI/, 'poor driving conditions', 1], [/HEIKENTYNYT AJOKELI/, 'worsened driving conditions', 1],
  [/PAIKOIN LIUKASTA/, 'slippery in places', 1], [/LIUKASTA|LIUKAS/, 'slippery', 1], [/SUMU/, 'fog', 1], [/LUMISADE/, 'snowfall', 1], [/SIVUTUUL/, 'crosswind', 1], [/HIRV/, 'elk', 1], [/POROJA/, 'reindeer', 1],
];
/** The same in Swedish or English on the same screen. */
const AGAIN = /TUNNELN STÄNGD|OMVÄG|VÄGARBETE|OLYCKA|FÖRDRÖJNING|VIIVYTYS/g;
const LONG_WAIT = 5; // minutes

const upper = (words) => words.replace(/^./, (c) => c.toUpperCase());

/** rows: what the screen says. -> {words, level, foreign: whether they are still in Finnish} or {air, road} or {wind} */
export function readScreen(rows) {
  const all = rows.join(' ').replaceAll('Â°', '°').replace(/\s+/g, ' ').trim();
  if (!all) return {};
  const degrees = (name) => { const found = all.match(new RegExp(`${name} ([+-]?\\d+) ?°`)); return found ? { value: Number(found[1]) + 0 } : null; };
  const [air, road] = [degrees('ILMA'), degrees('TIE')];
  if (air || road) return { ...(air && { air: air.value }), ...(road && { road: road.value }) };
  const wind = all.match(/(\d+) m\/s/);
  if (wind && /TUULI/.test(all)) return { wind: Number(wind[1]) };
  // "[tie_3] +0 min [tie_7] +1 min KEHÄ I RING via [tie_3] +0 min"
  const waits = [...all.matchAll(/(KEHÄ (I+) RING via )?\[tie_(\d+)\] ?\+(\d+) min/g)];
  if (waits.length) {
    const ways = waits.map(([, ring, number, name, minutes]) => ({ way: `${ring ? `Ring ${number} via ` : ''}road ${name}`, minutes: Number(minutes) }));
    const [slow, free] = [ways.filter(({ minutes }) => minutes > 0), ways.filter(({ minutes }) => !minutes).map(({ way }) => way).join(', ')];
    return { words: slow.length ? `Extra time: ${slow.map(({ way, minutes }) => `${way} ${minutes} min`).join(', ')}${free ? `; none: ${free}` : ''}` : `No extra time: ${free}`, level: slow.some(({ minutes }) => minutes >= LONG_WAIT) ? 1 : 0 };
  }
  let rest = all;
  const found = [];
  for (const [pattern, words, level] of WORDS) {
    if (!pattern.test(rest)) continue;
    rest = rest.replace(pattern, ' ');
    found.push([words, level]);
  }
  if (!found.length) return { words: all, level: 1, foreign: true };
  // What is left after the known parts is shown too, as it may matter most.
  rest = rest.replace(AGAIN, ' ').replace(/\s+/g, ' ').trim();
  return { words: upper(found.map(([words]) => words).join(', ')), level: Math.max(...found.map(([, level]) => level)), ...(/\p{L}{3}|\d/u.test(rest) && { more: all }) };
}

/** -> [{id, sign, lat, lon, road, kind: message | limit | air, words, level, foreign, more, limit, air, road temperature, wind, since}] */
export function normalizeSigns(data) {
  return (data.features || []).flatMap(({ geometry, properties: p }) => {
    const [lon, lat] = geometry?.coordinates || [];
    if (!validPoint(lat, lon) || p.reliability !== 'NORMAL') return [];
    const rows = [...(p.textRows || [])].sort((a, b) => a.screen - b.screen || a.rowNumber - b.rowNumber).map(({ text }) => String(text ?? ''));
    const { road: surface, ...said } = readScreen(rows);
    const symbol = Object.hasOwn(SYMBOLS, p.displayValue) && p.type !== 'SPEEDLIMIT' ? SYMBOLS[p.displayValue] : null;
    const limit = p.type === 'SPEEDLIMIT' && Number(p.displayValue) > 0 ? Number(p.displayValue) : null;
    const extra = String(p.additionalInformation || '').trim();
    if (symbol && !said.words) Object.assign(said, { words: symbol[0], level: symbol[1] });
    const kind = said.words ? 'message' : limit ? 'limit' : said.air !== undefined || surface !== undefined || said.wind !== undefined ? 'air' : null;
    if (!kind) return []; // dark
    const what = { kind, ...said, ...(surface !== undefined && { surface }), ...(limit && { limit }), ...(extra && { more: extra }) };
    // A pin is drawn once for each id, so a sign that changes is a new one.
    return [{ id: `${p.id}|${JSON.stringify(what)}`, lat, lon, road: String(p.roadAddress || '').split(' ')[0], since: Date.parse(p.effectDate) || null, ...what }];
  });
}
export const fetchSigns = async (signal) => normalizeSigns(await roadJson('/variable-sign/v1/signs', { signal }));

/** The same message on many signs as one: [{words, level, foreign, signs}], the worst first. signs: nearest first, with `distance`. */
export function groupSigns(signs) {
  return [...Map.groupBy(signs.filter((sign) => sign.kind === 'message'), (sign) => sign.words)]
    .map(([words, list]) => ({ words, level: list[0].level, foreign: list[0].foreign, signs: list })).sort((a, b) => b.level - a.level || a.signs[0].distance - b.signs[0].distance);
}
/** {level, text} for one line, or null where there are no signs. */
export function signsText(signs, distanceText) {
  if (!signs.length) return null;
  const bad = groupSigns(signs).filter((one) => one.level > 0);
  if (!bad.length) return { level: 0, quiet: true, text: `Nothing special on ${signs.length === 1 ? 'the only sign' : `${signs.length} signs`}` };
  const [{ words, level, signs: list }] = bad;
  return { level, text: `${words}, ${distanceText(list[0].distance)} away${bad.length > 1 ? `, and ${bad.length - 1} other ${bad.length === 2 ? 'message' : 'messages'}` : ''}` };
}
/** [[80, 4], [100, 29]]: how many signs show each limit. */
export const limitsOn = (signs) => [...Map.groupBy(signs.filter((sign) => sign.limit), (sign) => sign.limit)].map(([limit, list]) => [limit, list.length]).sort((a, b) => a[0] - b[0]);
/** 'Air 0 to 1 °C, road -1 to 1 °C on 26 signs', or '' */
export function airOn(signs) {
  const range = (key) => {
    const values = signs.map((sign) => sign[key]).filter(Number.isFinite);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    return values.length ? `${low}${low === high ? '' : ` to ${high}`} °C` : null;
  };
  const [air, road] = [range('air'), range('surface')];
  const count = signs.filter((sign) => sign.kind === 'air' && sign.wind === undefined).length;
  return air || road ? [air && `air ${air}`, road && `road ${road}`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) + ` on ${count} ${count === 1 ? 'sign' : 'signs'}` : '';
}
/** What fits on a pin. */
export const signBadge = (sign) => (sign.kind === 'message' ? '!' : sign.limit ? String(sign.limit) : sign.wind !== undefined ? `${sign.wind} m` : `${sign.air ?? sign.surface}°`);
