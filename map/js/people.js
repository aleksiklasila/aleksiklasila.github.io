// Who lives in the area, from Statistics Finland: the number of residents in squares of one kilometre, and what is known
// about the postal code area the centre lies in. What would tell about single persons is left out there (-1).
import { distance, fetchJson } from './util.js';

export const STATISTICS = 'https://geo.stat.fi/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeNames=';
/** Newest editions. The population is published every spring and the postal code areas every January; see README.md. */
export const POPULATION_YEAR = 2025;
export const POSTAL_YEAR = 2026;

const number = (value) => (Number.isFinite(value) && value >= 0 ? value : null);
/** 12345 -> '12,345' */
export const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const share = (part, all) => (number(part) != null && number(all) > 0 ? Math.round((part / all) * 100) : null);

/** The box around a circle, as the server wants it: west, south, east, north. */
export function boxAround({ lat, lon }, reach) {
  const dLat = reach / 111000;
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  return `${[lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((n) => n.toFixed(4)).join()},EPSG:4326`;
}

/** Squares whose middle is inside the circle -> {residents, perKm2, empty, children, old}; the last two in percent, null when not known. */
export function countPeople({ features }, center, radius) {
  if (!Array.isArray(features)) throw new Error('the answer was not understood');
  const inside = features.filter(({ geometry }) => geometry?.coordinates && distance(center, { lat: geometry.coordinates[1], lon: geometry.coordinates[0] }) <= radius).map((f) => f.properties);
  const sum = (list, key) => list.reduce((total, one) => total + (number(one[key]) || 0), 0);
  const residents = sum(inside, 'vaesto');
  // The ages are only told where at least ten people live.
  const told = inside.filter((one) => number(one.ika_0_14) != null && number(one.ika_65_) != null);
  const known = sum(told, 'vaesto');
  const enough = known > 0 && known >= residents / 2;
  return { residents, perKm2: residents / ((Math.PI * radius ** 2) / 1e6), children: enough ? share(sum(told, 'ika_0_14'), known) : null, old: enough ? share(sum(told, 'ika_65_'), known) : null };
}

const TRADES = {
  tp_a_maat: 'farming and forestry', tp_b_kaiv: 'mining', tp_c_teol: 'industry', tp_d_ener: 'energy', tp_e_vesi: 'water and waste', tp_f_rake: 'construction', tp_g_kaup: 'shops and trade',
  tp_h_kulj: 'transport', tp_i_majo: 'hotels and restaurants', tp_j_info: 'information and communication', tp_k_raho: 'finance', tp_l_kiin: 'real estate', tp_m_erik: 'professional and technical work',
  tp_n_hall: 'support services', tp_o_julk: 'public administration', tp_p_koul: 'education', tp_q_terv: 'health and social care', tp_r_taid: 'arts and leisure', tp_s_muup: 'other services',
};
export function readPostalArea({ features }) {
  if (!Array.isArray(features)) throw new Error('the answer was not understood');
  const p = features[0]?.properties;
  if (!p) return null;
  const jobs = number(p.tp_tyopy);
  return {
    code: p.postinumeroalue, name: p.nimi, residents: number(p.he_vakiy), age: number(p.he_kika) || null, income: number(p.hr_mtu) || null,
    households: number(p.te_taly), size: number(p.te_takk) || null, families: share(p.te_laps, p.te_taly),
    owned: share(p.te_omis_as, p.te_taly), rented: share(p.te_vuok_as, p.te_taly),
    homes: number(p.ra_asunn), flats: share(p.ra_kt_as, p.ra_asunn), houses: share(p.ra_pt_as, p.ra_asunn), area: number(p.ra_as_kpa) || null, cottages: number(p.ra_ke),
    jobs, trades: jobs > 20 ? Object.entries(TRADES).map(([key, name]) => ({ name, share: share(p[key], jobs) })).filter((one) => one.share >= 10).sort((a, b) => b.share - a.share).slice(0, 2) : [],
  };
}

/** {people, postal, failed: ['the postal code area']}. One that does not answer does not hide the other. */
export async function fetchPeople(center, radius, signal) {
  const failed = [];
  const ask = (name, answer) => answer.catch((error) => { if (signal?.aborted) throw error; failed.push(name); console.error(`Loading ${name} failed`, error); return null; });
  const at = `SRID=4326;POINT(${center.lon.toFixed(5)} ${center.lat.toFixed(5)})`;
  const [people, postal] = await Promise.all([
    ask('the number of residents', fetchJson(`${STATISTICS}vaestoruutu:vaki${POPULATION_YEAR}_1km_kp&bbox=${boxAround(center, radius)}`, { signal, timeout: 30000 }).then((data) => countPeople(data, center, radius))),
    ask('the postal code area', fetchJson(`${STATISTICS}postialue:pno_tilasto_${POSTAL_YEAR}&CQL_FILTER=${encodeURIComponent(`INTERSECTS(geom,${at})`)}`, { signal, timeout: 30000 }).then(readPostalArea)),
  ]);
  if (failed.length === 2) throw new Error('could not reach the server');
  return { people, postal, failed };
}

/** 'About 12,300 people live within the circle, 157 per km².' Squares only roughly fill a circle, so no more digits than are true. */
export function peopleText({ residents, perKm2 }) {
  if (!residents) return 'Nobody lives here all year';
  const digits = residents < 100 ? 1 : 10 ** (Math.floor(Math.log10(residents)) - 2);
  return `About ${thousands(Math.round(residents / digits) * digits)} ${residents === 1 ? 'person lives' : 'people live'} here, ${perKm2 < 1 ? 'less than one' : thousands(perKm2)} per km²`;
}
