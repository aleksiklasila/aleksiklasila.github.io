// Ice, water temperature and water level of Finnish lakes and rivers, from the Finnish Environment Institute (Syke).
import { toUtm } from './scene.js';
import { distance, fetchJson, inFinland, validPoint } from './util.js';

const API = 'https://rajapinnat.ymparisto.fi/api/Hydrologiarajapinta/1.1/odata';
const DAY = 86400000;
const LEVEL = 1, ICE = 9, SURFACE = 11;
const ACTIVE = 'Tila_Id eq 1';
const LEVEL_STATIONS = 6;
/** What a row of an ice measurement holds. */
const ICE_PARTS = { 41: 'total', 113: 'solid', 112: 'slush', 37: 'snow' };
const TOO_WEAK = 43;
/** Level readings from a spare device, or marked as possibly wrong. */
const DOUBTFUL = [4, 115, 116];

const text = (value) => (value == null ? '' : String(value));
const since = (days, now = Date.now()) => `Aika ge datetime'${new Date(now - days * DAY).toISOString().slice(0, 10)}T00:00:00'`;
const anyOf = (field, values) => `(${values.map((value) => `${field} eq ${value}`).join(' or ')})`;
/** At most 500 rows come at a time, with the address of the next ones. */
async function ask(table, filter, signal, select) {
  const rows = [];
  let next = `${API}/${table}?${new URLSearchParams({ $filter: filter, ...(select && { $select: select }) })}`;
  for (let page = 0; page < 8 && next?.startsWith(API); page++) {
    const data = await fetchJson(next, { signal });
    rows.push(...data.value);
    next = data['odata.nextLink'];
  }
  return rows;
}
const askStations = (filter, signal) => ask('Paikka', `${ACTIVE} and ${filter}`, signal, 'Paikka_Id,Suure_Id,Nimi,KoordLat,KoordLong');

/** "601453" is 60 degrees, 14 minutes, 53 seconds. */
export function fromDms(value) {
  const match = /^(\d\d)(\d\d)(\d\d)$/.exec(value);
  return match ? Number(match[1]) + Number(match[2]) / 60 + Number(match[3]) / 3600 : NaN;
}
const station = (row) => {
  const [lat, lon] = [fromDms(row.KoordLat), fromDms(row.KoordLong)];
  return validPoint(lat, lon) ? { id: `syke-${row.Paikka_Id}`, lat, lon, name: text(row.Nimi).trim() } : null;
};
const dayOf = (row) => Date.parse(`${row.Aika.slice(0, 10)}T12:00Z`);

/** Stations with their latest ice measurement or surface temperature. `ice.total` is null where the ice was too weak to measure. */
export function normalizeIce(places, ice, temperatures) {
  const newest = (rows) => {
    const latest = new Map();
    for (const row of rows) {
      const known = latest.get(row.Paikka_Id);
      if (!known || row.Aika > known[0].Aika) latest.set(row.Paikka_Id, [row]);
      else if (row.Aika === known[0].Aika) known.push(row);
    }
    return latest;
  };
  const [measured, warm] = [ice, temperatures].map(newest);
  return places.flatMap((place) => {
    const base = station(place);
    if (!base) return [];
    if (place.Suure_Id === SURFACE) {
      const row = warm.get(place.Paikka_Id)?.[0];
      return row && Number.isFinite(Number(row.Arvo)) ? [{ ...base, water: Number(row.Arvo), time: dayOf(row) }] : [];
    }
    const rows = measured.get(place.Paikka_Id);
    if (!rows) return [];
    const parts = Object.fromEntries(rows.flatMap((row) => (ICE_PARTS[row.Lippu_Id] && Number.isFinite(row.Arvo) ? [[ICE_PARTS[row.Lippu_Id], row.Arvo]] : [])));
    if (!(parts.total > 0) && !rows.some((row) => row.Lippu_Id === TOO_WEAK)) return [];
    return [{ ...base, ice: { ...parts, total: parts.total > 0 ? parts.total : null }, time: dayOf(rows[0]) }];
  });
}
export async function fetchIce(signal) {
  const [places, ice, temperatures] = await Promise.all([askStations(anyOf('Suure_Id', [ICE, SURFACE]), signal), ask('Jaanpaksuus', since(30), signal), ask('LampoPintavesi', since(7), signal)]);
  return normalizeIce(places, ice, temperatures);
}

/** Leaves out one day that is more than a metre off all the others. The newest day stays: that may be a flood. */
function withoutSlips(rows) {
  const off = (row) => rows.every((other) => other === row || Math.abs(other.Arvo - row.Arvo) > 100);
  const slip = rows.length > 3 && rows.slice(0, -1).filter(off);
  return slip?.length === 1 ? rows.filter((row) => row !== slip[0]) : rows;
}

/** Newest level at each station and how it changed (cm) in about a week. The level itself has no common zero, so it says little. */
export function normalizeLevels(places, rows, center) {
  const byPlace = Object.groupBy(rows.filter((row) => Number.isFinite(row.Arvo) && !DOUBTFUL.includes(row.Lippu_id)), (row) => row.Paikka_Id);
  return places.flatMap((place) => {
    const base = station(place);
    const values = withoutSlips((byPlace[place.Paikka_Id] || []).sort((a, b) => a.Aika.localeCompare(b.Aika)));
    if (!base || values.length < 2) return [];
    const [first, last] = [values[0], values.at(-1)];
    return [{ ...base, change: last.Arvo - first.Arvo, days: Math.round((dayOf(last) - dayOf(first)) / DAY), time: dayOf(last), distance: distance(center, base) }];
  }).sort((a, b) => a.distance - b.distance);
}
export async function fetchLevels(center, radius, signal) {
  if (!inFinland(center)) return [];
  const { x, y } = toUtm(center, 32635);
  const box = [['KoordErTmPohj', y], ['KoordErTmIta', x]].map(([field, middle]) => `${field} ge ${Math.round(middle - radius)} and ${field} le ${Math.round(middle + radius)}`).join(' and ');
  const places = (await askStations(`Suure_Id eq ${LEVEL} and ${box}`, signal))
    .map((place) => ({ place, away: distance(center, station(place) || { lat: 0, lon: 0 }) })).filter(({ away }) => away <= radius)
    .sort((a, b) => a.away - b.away).slice(0, LEVEL_STATIONS).map(({ place }) => place);
  if (!places.length) return [];
  return normalizeLevels(places, await ask('Vedenkorkeus', `${since(8)} and ${anyOf('Paikka_Id', places.map((place) => place.Paikka_Id))}`, signal), center);
}
