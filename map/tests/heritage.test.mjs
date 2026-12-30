import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERITAGE, heritageOnRoute, heritageText, normalizeHeritage, normalizeReserves, ofHeritage } from '../js/heritage.js';

const CENTER = { lat: 60.29, lon: 24.55 };
const at = (lat, lon, properties) => ({ geometry: { type: 'Point', coordinates: [lon, lat] }, properties });
const site = (id, more = {}, lat = 60.3) => at(lat, 24.55, { mjtunnus: id, kohdenimi: `Paikka ${id}   `, tyyppi: 'työ- ja valmistuspaikat', alatyyppi: 'hiilimiilut', ajoitus: 'historiallinen', vedenalainen: 'e', url: `https://www.kyppi.fi/to.aspx?id=112.${id}`, ...more });
const building = (id, more = {}) => at(60.291, 24.55, { KOHDEID: id, kohdenimi: 'Vanha kirkko', suojelun_tila: 'Suojeltu', url: 'https://www.kyppi.fi/to.aspx?id=130.1', ...more });
const read = (ancient = [], other = [], buildings = [], reach = 10000) => normalizeHeritage({ ancient: { features: ancient }, other: { features: other }, buildings: { features: buildings } }, CENTER, reach);

test('a site in English, with its age', () => {
  const [one] = read([site(1)]);
  assert.deepEqual([one.name, one.kind, one.about, one.ages, one.ancient, one.years], ['Paikka 1', 'work', 'charcoal kiln', ['historical time'], true, 'since the Middle Ages']);
  assert.equal(heritageText(one), 'charcoal kiln, historical time');
  assert.equal(read([site(1, { tyyppi: 'asuinpaikat', alatyyppi: 'ei määritelty', ajoitus: 'kivikautinen' })])[0].about, 'dwelling site');
});

test('several words, unknown words and the kind with a comma in its name', () => {
  const [one] = read([site(1, { tyyppi: 'taide, muistomerkit', alatyyppi: 'kalliomaalaukset, jokin outo', ajoitus: 'pronssikautinen, rautakautinen' })]);
  assert.deepEqual([one.kind, one.about, one.years], ['art', 'rock painting, jokin outo', '']);
  assert.equal(heritageText(one), 'rock painting, jokin outo, Bronze Age and Iron Age');
  const [wreck] = read([site(2, { tyyppi: 'alusten hylyt', alatyyppi: 'hylyt (puu)', ajoitus: 'ajoittamaton', vedenalainen: 'K' })]);
  assert.equal(heritageText(wreck), 'wooden wreck, under water');
  const [strange] = read([site(3, { tyyppi: null, alatyyppi: null, ajoitus: null, kohdenimi: ' ', url: 'javascript:alert(1)' })]);
  assert.deepEqual([strange.kind, strange.name, strange.about, Boolean(strange.url)], ['other', 'Unnamed site', 'find spot', false]);
});

test('the nearest first, one pin for each site, and nothing outside the circle', () => {
  const all = read([site(1, {}, 60.33), site(2), site(1, {}, 60.31), site(3, {}, 60.5)], [site(4, {}, 60.295)], [building(9), building(9), building(10, { suojelun_tila: 'Rauettu' })]);
  assert.deepEqual(all.map(({ id }) => id), ['building-9', 'site-4', 'site-2', 'site-1']);
  assert.ok(all[3].distance < 2500);
  assert.deepEqual(all.map(({ ancient }) => ancient), [false, false, true, true]);
  assert.deepEqual([ofHeritage(all, 'building').length, ofHeritage(all, '').length], [1, 4]);
  assert.throws(() => normalizeHeritage({ ancient: {}, other: { features: [] }, buildings: { features: [] } }, CENTER, 1000));
});

test('every kind has its own badge', () => {
  const badges = Object.values(HERITAGE).map(({ badge }) => badge);
  assert.equal(new Set(badges).size, badges.length);
});

test('the reserve around a point', () => {
  const reserve = (id, more) => ({ id, properties: { nimi: 'Nuuksion kansallispuisto', tyyppilyhenne: 'KPU', olotila: 'Voimassa', ...more } });
  assert.deepEqual(normalizeReserves({ features: [reserve('a.1'), reserve('a.2'), reserve('PS.ProtectedSitesEramaaAlue.3', { nimi: 'Muotkatunturi', tyyppilyhenne: '' }), reserve('a.4', { nimi: 'Vanha', olotila: 'Lakkautettu' })] }),
    [{ name: 'Nuuksion kansallispuisto', type: 'national park' }, { name: 'Muotkatunturi', type: 'wilderness area' }]);
  assert.deepEqual(normalizeReserves({ features: [] }), []);
});

test('old places on a route, each once, in the order they are passed', () => {
  const route = [{ lat: 60.3, lon: 24.4 }, { lat: 60.3, lon: 24.6 }];
  const at = (id, lat, lon, more = {}) => { const one = site(id, more, lat); one.geometry.coordinates[0] = lon; return one; };
  const features = (...list) => ({ features: list });
  const found = heritageOnRoute(route, { ancient: features(at(2, 60.3015, 24.55), at(2, 60.3002, 24.56), at(1, 60.301, 24.45), at(3, 60.303, 24.5)), other: features(), buildings: features() });
  assert.deepEqual(found.map(({ id }) => id), ['site-1', 'site-2']);
  assert.ok(found[1].distance < 30 && Math.abs(found[1].at - 8817) < 60, JSON.stringify(found[1]));
});
