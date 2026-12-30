import test from 'node:test';
import assert from 'node:assert/strict';
import { addressFirst, addressSql, nameAsker, nameWords, namesSql, nearOrWorld, normalizeAddresses, normalizeNamed, normalizeSpot, normalizeStreets, readAddress, whereWords } from '../js/names.js';

const center = { lat: 65, lon: 25.5 };

test('what is long enough to be a name', () => {
  assert.deepEqual(nameWords('Yliopiston apteekki'), ['Yliopiston', 'apteekki']);
  assert.deepEqual(nameWords("L'As du Fallafel; --"), ["L'As", 'du', 'Fallafel', '--']);
  for (const text of ['K', 'S-m', '12 34', '65.01, 25.47', '']) assert.equal(nameWords(text), null, text);
});

test('the question to the database', () => {
  const sql = namesSql(center, nameWords("L'As Fallafel 100%_x"));
  assert.match(sql, /ILIKE '%L''As%'/, 'a quote stays inside its string');
  const last = sql.slice(sql.lastIndexOf('AND ('));
  assert.ok(last.includes('Fallafel') && !last.includes('100'), 'a number alone is no name');
  assert.doesNotMatch(sql, /100%_/, 'no wildcards of somebody else');
});

test('one answer for each thing with the name', () => {
  const row = (id, north, tags) => ({ type: 'N', id, lat: 65 + north / 111320, lon: 25.5, tags });
  const found = normalizeNamed([
    row(1, 100, { name: 'Raatti E', highway: 'bus_stop', public_transport: 'platform' }), row(2, 150, { name: 'Raatti P', public_transport: 'platform', bus: 'yes' }),
    row(3, 900, { name: 'Raatti', shop: 'department_store', opening_hours: 'Mo-Fr 10:00-20:00' }), row(4, 500, { name: 'Raatin apteekki', amenity: 'pharmacy', 'name:en': 'Raatti Pharmacy' }), row(5, 1, {}), row(6, 910, { name: 'Raatti', amenity: 'bicycle_rental' }),
  ], 'raatti', center);
  assert.deepEqual(found.map(({ name, kind }) => [name, kind]), [['Raatti', 'Department store'], ['Raatti', 'Bicycle rental'], ['Raatti E', 'Bus stop'], ['Raatti Pharmacy', 'Pharmacy']]);
  assert.equal(normalizeNamed([row(4, 500, { name: 'Raatin apteekki', amenity: 'pharmacy', 'name:en': 'Raatti Pharmacy' })], 'raatin apteekki', center)[0].name, 'Raatin apteekki', 'the name that was typed');
  assert.equal(found[0].hours, 'Mo-Fr 10:00-20:00');
  assert.deepEqual([found[3].category, found[3].id], ['health', 'service/node/4'], 'a kind the page knows is the same place as in its lists');
});

test('an address, with the number after or before the street', () => {
  const read = (text) => { const { street, number, letter } = readAddress(text) || {}; return street && [street, number, letter].join('|'); };
  assert.deepEqual(['Kirkkokatu 20', 'Mannerheimintie 20 B 5', 'kirkkokatu 20b', '20 rue de Rivoli', 'Hallituskatu 18-20'].map(read), ['Kirkkokatu|20|', 'Mannerheimintie|20|b', 'kirkkokatu|20|b', 'rue de Rivoli|20|', 'Hallituskatu|18|']);
  for (const text of ['Prisma', 'vt 4', '65.01 25.47', 'Kirkkokatu', '20']) assert.equal(readAddress(text), null, text);
  assert.deepEqual(addressFirst('Kauppatori 3', [{ title: 'Karma' }, { title: 'Kauppatori 3' }]).map(({ title }) => title), ['Kauppatori 3', 'Karma']);
  assert.match(addressSql(center, { street: "L'Oca", number: 3 }), /ILIKE 'L''Oca%'/);
});

test('one answer for a house with many shops, or else the nearest number', () => {
  const row = (num, north) => ({ street: 'Isokatu', num, lat: 65 + north / 111320, lon: 25.5 });
  const names = (rows, number, letter = '') => normalizeAddresses(rows, { number, letter }, center).map(({ name, kind }) => `${name}, ${kind}`);
  const rows = [row('20', 100), row('20', 120), row('20 B', 130), row('18-22', 90), row('20', 9000)];
  assert.deepEqual(names(rows, 20), ['Isokatu 18-22, Address', 'Isokatu 20, Address', 'Isokatu 20, Address'], 'the same address in another town is another one');
  assert.deepEqual(names(rows, 20, 'b'), ['Isokatu 20 B, Address']);
  assert.deepEqual(names([row('24', 10), row('30', 5)], 25), ['Isokatu 24, Nearest number on the map']);
  assert.deepEqual(normalizeStreets([{ name: 'B', lat: 65.1, lon: 25.5 }, { name: 'A', lat: 65, lon: 25.5 }], center).map(({ name }) => name), ['A', 'B']);
});

test('a field asks once, for what is typed last', async (t) => {
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => { asked.push(String(new URLSearchParams(body).get('data')).includes('Prisma')); return Response.json({ result: [{ type: 'N', id: 1, lat: 65, lon: 25.5, tags: { name: 'Prisma', shop: 'supermarket' } }, { type: 'N', id: 2, lat: 65.02, lon: 25.5, tags: { name: 'Prisma', shop: 'supermarket' } }] }); });
  let told = 0;
  const ask = nameAsker(() => { told += 1; });
  assert.deepEqual(ask('Pri', center).list, [], 'too short to ask');
  const first = ask('Pris', center);
  const last = ask('Prisma', center);
  assert.equal(last.list, null);
  assert.equal(ask('Prisma', center), last, 'the same question is not asked again');
  assert.deepEqual(await first.done, []);
  assert.equal((await last.done).length, 2);
  assert.deepEqual([asked, told], [[true], 1]);
});

test('what is at a spot: the house, or near it, or what it lies in', () => {
  const house = (size, tags) => ({ what: 'house', size, tags: { 'addr:street': 'Raatintie', 'addr:housenumber': '7', ...tags } });
  const isle = { what: 'in', size: 54547, tags: { name: 'Kuusisaari', place: 'islet', natural: 'scrub' } };
  assert.deepEqual(normalizeSpot([house(0, { 'addr:city': 'Oulu' }), isle]), { name: 'Raatintie 7, Oulu', inside: 'Kuusisaari, islet' });
  assert.equal(normalizeSpot([house(72)]).name, 'Near Raatintie 7');
  assert.deepEqual(normalizeSpot([{ what: 'in', size: 2e6, tags: { name: 'Forest', landuse: 'forest' } }, isle]), { name: 'Kuusisaari', inside: 'Kuusisaari, islet' });
  assert.deepEqual(normalizeSpot([]), { name: '', inside: '' });
});

test('where somebody is, to say on the phone', () => {
  const town = (name, level) => ({ what: 'town', tags: { name, level } });
  const house = (north) => ({ what: 'house', size: north, lat: 65 + north / 111320, lon: 25.5, tags: { 'addr:street': 'Linnunrata', 'addr:housenumber': '21', 'addr:city': 'Post town' } });
  const road = (size, tags) => ({ what: 'road', size, tags });
  const towns = [town('Region', '7'), town('Kempele', '8')];
  assert.equal(whereWords([house(10), ...towns, road(8, { name: 'Linnunrata' })], center), 'Linnunrata 21, Kempele');
  assert.equal(whereWords([house(720), ...towns, road(8, { ref: '4', name: 'Pohjantie' })], center), 'By road 4 (Pohjantie), 720 m south of Linnunrata 21, Kempele');
  assert.equal(whereWords([house(720), road(80, { ref: '4' })], center), '720 m south of Linnunrata 21, Post town');
  assert.equal(whereWords([town('Luleå kommun', '7')], center), 'Luleå kommun');
  assert.equal(whereWords([house(10), ...towns, road(8, { ref: '4' })], { ...center, accuracy: 150 }), 'Near Linnunrata 21, Kempele');
  assert.equal(whereWords([], center), '');
});

test('near comes first, but nobody waits long for it', async () => {
  const later = (value, ms) => new Promise((resolve) => { setTimeout(resolve, ms, value); });
  let asked = 0;
  const world = async () => { asked += 1; return ['far']; };
  assert.deepEqual(await nearOrWorld(Promise.resolve(['close']), world), { list: ['close'], near: true });
  assert.equal(asked, 0);
  assert.deepEqual(await nearOrWorld(Promise.resolve([]), world), { list: ['far'], near: false });
  assert.deepEqual(await nearOrWorld(Promise.reject(new Error('down')), world), { list: ['far'], near: false });
  assert.deepEqual(await nearOrWorld(later(['close'], 60), world, 10), { list: ['far'], near: false });
  const broken = async () => { throw new Error('no world'); };
  assert.deepEqual(await nearOrWorld(later(['close'], 60), broken, 10), { list: ['close'], near: true }, 'what is slow still counts when the other one fails');
  assert.equal((await nearOrWorld(Promise.resolve([]), broken)).error.message, 'no world');
});
