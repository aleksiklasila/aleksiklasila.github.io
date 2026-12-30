// Ancient sites, other old places and protected buildings, from the registers of the Finnish Heritage Agency, and the
// nature reserve the centre lies in, from the Finnish Environment Institute. The registers are in Finnish, so what is
// common in them is named in English here, and the rest stays as it is.
import { reserveType } from './reserves.js';
import { boxesAlong, itemsOnRoute } from './route.js';
import { distance, fetchJson, safeUrl } from './util.js';

const REGISTER = 'https://geoserver.museovirasto.fi/geoserver/rajapinta_suojellut/wfs';
const RESERVES = 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_ps/wms';
const RESERVE_LAYERS = ['PS.ProtectedSitesValtionOmistamaLuonnonsuojelualue', 'PS.ProtectedSitesYksityistenMaillaOlevaLuonnonsuojelualue', 'PS.ProtectedSitesEramaaAlue'].join(',');
const MOST = 4000;
/** Old towns have thousands of sites, so a wide area is only asked about this far out. */
export const HERITAGE_REACH = 15000;

/** The groups to choose from, by the first word of the register. */
export const HERITAGE = {
  home: { label: 'Dwelling sites', one: 'dwelling site', badge: 'Dw', words: ['asuinpaikat'] },
  grave: { label: 'Graves', one: 'grave', badge: 'Gr', words: ['hautapaikat'] },
  war: { label: 'Fortifications and trenches', one: 'fortification', badge: 'Fo', words: ['puolustusvarustukset'] },
  cult: { label: 'Churches, places of cult and legend', one: 'place of cult or legend', badge: 'Cu', words: ['kultti- ja tarinapaikat', 'kirkkorakenteet', 'tapahtumapaikat'] },
  stone: { label: 'Stone and earth structures', one: 'stone or earth structure', badge: 'St', words: ['kivirakenteet', 'maarakenteet'] },
  work: { label: 'Work sites, mines and mills', one: 'work site', badge: 'Wo', words: ['työ- ja valmistuspaikat', 'raaka-aineen hankintapaikat', 'teollisuuskohteet'] },
  road: { label: 'Old roads', one: 'old road', badge: 'Ro', words: ['kulkuväylät'] },
  wreck: { label: 'Shipwrecks', one: 'shipwreck', badge: 'Wr', words: ['alusten hylyt'] },
  art: { label: 'Rock art and memorials', one: 'rock art or memorial', badge: 'Ar', words: ['taide'] },
  building: { label: 'Protected buildings', one: 'protected building', badge: 'Bu', words: [] },
  other: { label: 'Other finds', one: 'find spot', badge: 'Ot', words: ['löytöpaikat'] },
};
const KIND_OF = new Map(Object.entries(HERITAGE).flatMap(([kind, { words }]) => words.map((word) => [word, kind])));

const DETAILS = {
  kylänpaikat: 'old village site', tervahaudat: 'tar kiln', röykkiöt: 'cairn', hautaröykkiöt: 'burial cairn', rajamerkit: 'boundary mark', taistelukaivannot: 'trenches', asumuspainanteet: 'house pit', hiilimiilut: 'charcoal kiln',
  pyyntikuopat: 'trapping pit', kuopat: 'pit', 'hylyt (puu)': 'wooden wreck', 'hylyt (metalli)': 'metal wreck', tienpohjat: 'old road bed', torpat: 'croft', talonpohjat: 'house foundation', vesimyllyt: 'water mill', latomukset: 'stone setting',
  tykkiasemat: 'gun position', kuppikivet: 'cup-marked stone', kuppikalliot: 'cup-marked rock', yksinäistalot: 'lone farm', polttokenttäkalmistot: 'cremation cemetery', viljelyröykkiöt: 'clearance cairn', keittokuopat: 'cooking pit',
  kiviaidat: 'stone fence', louhokset: 'quarry', hakkaukset: 'rock carving', kaskiröykkiöt: 'slash-and-burn cairn', rakkakuopat: 'pit in a boulder field', 'kentät (gieddi)': 'Sámi meadow (gieddi)', kartanot: 'manor', maavallit: 'earthwork',
  ryssänuunit: 'field oven', luolat: 'cave', kirkonpaikat: 'church site', suojahuoneet: 'shelter', nauriskuopat: 'turnip pit', kalkkiuunit: 'lime kiln', tykkitiet: 'military road', lapinrauniot: 'Lapp cairn', muinaislinnat: 'hill fort',
  linnavuoret: 'hill fort', kaivokset: 'mine', kalastuspaikat: 'fishing site', piikkilankaesteet: 'barbed wire barrier', 'kullanhuuhdonnan jäännökset': 'gold washing site', laiturit: 'jetty', kellarit: 'cellar', sillat: 'bridge',
  sillanpaikat: 'bridge site', kodanpohjat: 'Sámi hut base', kaiverrukset: 'engraving', hautausmaat: 'graveyard', ruumiskalmistot: 'inhumation cemetery', ortodoksikalmistot: 'Orthodox cemetery', hautasaaret: 'burial island', uittolaitteet: 'log floating structure',
  tarinapaikat: 'place in a legend', pappilat: 'parsonage', kätköt: 'hoard', kiukaat: 'stone hearth', painanteet: 'hollow', sotilasleirit: 'military camp', linnoitukset: 'fortress', seidat: 'Sámi sacred site (sieidi)', tulisijat: 'fireplace',
  tulipesäkkeet: 'fireplace', kivivallit: 'stone wall', tiilitehtaat: 'brickworks', tiilenpolttouunit: 'brick kiln', uunit: 'oven', jatulintarhat: 'stone labyrinth', raudanvalmistuspaikat: 'iron-making site', rautaruukit: 'ironworks', kaivannot: 'dug pit',
  kiinnitysrenkaat: 'mooring ring', vesisahat: 'water-powered sawmill', pajat: 'smithy', lähteet: 'spring', mäkituvat: 'cottage', korsut: 'dugout', 'liesilatomukset (árran)': 'Sámi hearth (árran)', kalliomaalaukset: 'rock painting',
  kalliopiirrokset: 'rock engraving', kivimuurit: 'stone wall', taistelupaikat: 'battlefield', irtolöytöpaikat: 'single find', jätinkirkot: 'Giant’s Church', kummelit: 'sea mark cairn', linnat: 'castle', kestikievarit: 'old inn', kaupungit: 'old town',
  muistomerkit: 'memorial', purnut: 'food pit', polttohaudat: 'cremation grave',
  polut: 'old path', ratapohjat: 'old railway bed', virstanpylväät: 'milepost', valonheitinasemat: 'searchlight position', tornit: 'tower', aallonmurtajat: 'breakwater', satamat: 'old harbour', valkamat: 'landing place', ammusvarastot: 'ammunition store',
  linnakkeet: 'fort', yhdyshaudat: 'communication trench', tähystysasemat: 'lookout post', kirkkohaudat: 'church graves', pikiruukit: 'pitch works', veneenvetomöljät: 'boat slip', höyrysahat: 'steam sawmill', telakat: 'shipyard', merimerkit: 'sea mark', viljelmät: 'old field',
  hirsivarustukset: 'log fortification', kivivarustukset: 'stone fortification', puutarhat: 'old garden', kivilatomukset: 'stone setting',
};
/** With the years as they are usually given for Finland. */
const AGES = {
  kivikautinen: ['Stone Age', '8900 to 1700 BC'], pronssikautinen: ['Bronze Age', '1700 to 500 BC'], varhaismetallikautinen: ['Early Metal Age', '1900 BC to AD 300'], rautakautinen: ['Iron Age', '500 BC to about AD 1200'],
  keskiaikainen: ['Middle Ages', 'about 1200 to 1520'], historiallinen: ['historical time', 'since the Middle Ages'], esihistoriallinen: ['prehistoric', ''], moderni: ['modern', ''],
};
const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
/** One kind of the register has a comma in its name. */
const parts = (text) => clean(text).toLowerCase().replace('taide, muistomerkit', 'taide').split(', ').filter((part) => part && part !== 'ei määritelty' && part !== 'ajoittamaton');

function readSite({ geometry, properties: p }, ancient) {
  const [lon, lat] = geometry?.coordinates || [];
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const kinds = parts(p.tyyppi);
  const kind = kinds.map((word) => KIND_OF.get(word)).find(Boolean) || 'other';
  const details = [...new Set(parts(p.alatyyppi).map((word) => DETAILS[word] || word))];
  const ages = parts(p.ajoitus).map((word) => AGES[word] || [word, '']);
  return [{ id: `site-${p.mjtunnus}`, name: clean(p.kohdenimi) || 'Unnamed site', kind, about: details.join(', ') || HERITAGE[kind].one, ages: ages.map(([age]) => age), years: ages.length === 1 ? ages[0][1] : '', ancient, underwater: /^k/i.test(clean(p.vedenalainen)), url: safeUrl(clean(p.url)), lat, lon }];
}
function readBuilding({ geometry, properties: p }) {
  const [lon, lat] = geometry?.coordinates || [];
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !/^suojeltu/i.test(clean(p.suojelun_tila))) return [];
  return [{ id: `building-${p.KOHDEID}`, name: clean(p.kohdenimi) || clean(p.rakennusnimi) || 'Protected building', kind: 'building', about: HERITAGE.building.one, ages: [], years: '', ancient: false, underwater: false, url: safeUrl(clean(p.url)), lat, lon }];
}

function readAll({ ancient, other, buildings }) {
  const read = (answer, one) => { if (!Array.isArray(answer?.features)) throw new Error('the answer was not understood'); return answer.features.flatMap(one); };
  return [...read(ancient, (f) => readSite(f, true)), ...read(other, (f) => readSite(f, false)), ...read(buildings, readBuilding)];
}

/** The nearest first. One site can have many points, and one estate many buildings: the nearest of them stands for all. */
export function normalizeHeritage(answers, center, reach) {
  const all = readAll(answers)
    .map((site) => ({ ...site, distance: distance(site, center) })).filter((site) => site.distance <= reach).sort((a, b) => a.distance - b.distance);
  const seen = new Set();
  return all.filter(({ id }) => !seen.has(id) && seen.add(id));
}

export const ofHeritage = (sites, kind) => (kind ? sites.filter((site) => site.kind === kind) : sites);

/** 'charcoal kiln, historical time' */
export const heritageText = ({ about, ages, underwater }) => [about, ages.join(' and '), underwater && 'under water'].filter(Boolean).join(', ');

/** What the point lies in: [{name, type}] */
export const normalizeReserves = ({ features }) => (Array.isArray(features) ? features : []).flatMap(({ id, properties: p }) => {
  const name = clean(p.nimi);
  const type = reserveType(p.tyyppilyhenne, String(id));
  return p.olotila && p.olotila !== 'Voimassa' ? [] : [{ name: name || 'Unnamed', type }];
}).filter((one, i, all) => all.findIndex((other) => other.name === one.name) === i);

function askReserves({ lat, lon }, signal) {
  // One pixel of a small picture around the point.
  const [dy, dx] = [0.0005, 0.001];
  const query = new URLSearchParams({
    service: 'WMS', version: '1.1.1', request: 'GetFeatureInfo', srs: 'EPSG:4326', layers: RESERVE_LAYERS, query_layers: RESERVE_LAYERS, styles: '', format: 'image/png', info_format: 'application/json', feature_count: 10,
    width: 101, height: 101, x: 50, y: 50, bbox: [lon - dx, lat - dy, lon + dx, lat + dy].map((n) => n.toFixed(5)).join(),
  });
  return fetchJson(`${RESERVES}?${query}`, { signal }).then(normalizeReserves);
}

const SITE = 'mjtunnus,kohdenimi,tyyppi,alatyyppi,ajoitus,vedenalainen,url';
const REGISTERS = { ancient: ['muinaisjaannos_piste', SITE], other: ['muu_kulttuuriperintokohde_piste', SITE], buildings: ['suojellut_rakennukset_piste', 'KOHDEID,kohdenimi,rakennusnimi,suojelun_tila,url'] };
/** {answers: {ancient, other, buildings}, more}; where: the part of the question that says where */
async function askRegisters(where, signal) {
  const answers = await Promise.all(Object.entries(REGISTERS).map(async ([key, [type, fields]]) => [key, await fetchJson(`${REGISTER}?${new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'GetFeature', outputFormat: 'application/json', srsName: 'EPSG:4326', typeNames: `rajapinta_suojellut:${type}`, count: MOST, propertyName: `${fields},Shape`, ...where,
  })}`, { signal, timeout: 30000 })]));
  return { answers: Object.fromEntries(answers), more: answers.some(([, { features }]) => features?.length >= MOST) };
}

/** {sites, reach, more, reserves: [] or null when that did not answer} */
export async function fetchHeritage(center, radius, signal) {
  const reach = Math.min(radius, HERITAGE_REACH);
  const dLat = reach / 111000;
  const dLon = dLat / Math.cos((center.lat * Math.PI) / 180);
  const bbox = [center.lon - dLon, center.lat - dLat, center.lon + dLon, center.lat + dLat].map((n) => n.toFixed(3)).join();
  const [{ answers, more }, reserves] = await Promise.all([
    askRegisters({ bbox: `${bbox},EPSG:4326` }, signal),
    askReserves(center, signal).catch((error) => { if (signal?.aborted) throw error; return null; }),
  ]);
  return { sites: normalizeHeritage(answers, center, reach), reach, more, reserves };
}

/** A walk of a few minutes from the route. */
export const BESIDE_ROUTE = 200;
/** Each site once, at the point of it that is nearest to the route, in the order they are passed: {...site, at, distance} */
export function heritageOnRoute(points, answers) {
  const nearest = new Map();
  for (const site of itemsOnRoute(points, readAll(answers), BESIDE_ROUTE)) if (!(nearest.get(site.id)?.distance <= site.distance)) nearest.set(site.id, site);
  return [...nearest.values()].sort((a, b) => a.at - b.at);
}
/** {sites, more} */
export async function fetchRouteHeritage(points, signal) {
  const boxes = boxesAlong(points, BESIDE_ROUTE).map((box) => `BBOX(Shape,${[box.west, box.south, box.east, box.north].map((n) => n.toFixed(4)).join()},'EPSG:4326')`);
  const { answers, more } = await askRegisters({ CQL_FILTER: boxes.join(' OR ') }, signal);
  return { sites: heritageOnRoute(points, answers), more };
}
