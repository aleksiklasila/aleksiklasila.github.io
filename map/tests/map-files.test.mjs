import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { awayFrom, boundsOf, countItems, isMapFile, itemsAround, itemsFromGeoJson, kmlColor, kmlPoints, readMapFile, unpackKmz } from '../js/map-files.js';

const point = (lon, lat, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } });
const square = { type: 'Feature', properties: { name: 'Square', fill: '#00ff00' }, geometry: { type: 'Polygon', coordinates: [[[25, 65], [25.1, 65], [25.1, 65.1], [25, 65.1], [25, 65]]] } };

test('GeoJSON becomes things with a name, a text and a colour', () => {
  const items = itemsFromGeoJson({ type: 'FeatureCollection', features: [
    point(25.4, 65, { Nimi: 'Laavu', kunto: 'hyvä', vuosi: 2020, id: 7, www: 'https://example.org/a', 'marker-color': '#ff0000' }),
    point(25.5, 65, { name: 'Old', description: '<b>Bold</b> &amp; plain' }), square, point(400, 65), { type: 'Feature', geometry: null }] });
  assert.equal(items.length, 3, 'what has no place is left out');
  assert.deepEqual([items[0].name, items[0].about, items[0].link, items[0].color], ['Laavu', 'kunto: hyvä, vuosi: 2020', 'https://example.org/a', '#ff0000']);
  assert.equal(items[1].about, 'Bold & plain');
  assert.deepEqual([items[2].kind, items[2].color, Math.round(items[2].lat * 100)], ['area', '#00ff00', 6505]);
  assert.equal(countItems(items), '2 places, 1 area');
  assert.deepEqual(boundsOf(items), [[65, 25], [65.1, 25.5]]);
  assert.throws(() => itemsFromGeoJson({ hello: 1 }), /not a GeoJSON/);
});

test('a link that is not a web address and a colour that is none are dropped', () => {
  const [one] = itemsFromGeoJson(point(25, 65, { name: 'x', url: 'javascript:alert(1)', color: 'red;background:url(x)' }));
  assert.equal(one.link, null);
  assert.equal(one.color, null);
});

test('KML colours and coordinates', () => {
  assert.equal(kmlColor('ffD18802'), '#0288d1');
  assert.equal(kmlColor('red'), null);
  assert.deepEqual(kmlPoints(' 25.1,65.2,0\n 25.3,65.4 999,1 '), [[25.1, 65.2], [25.3, 65.4]]);
});

test('distance to a thing is to its nearest part', () => {
  const [area] = itemsFromGeoJson(square);
  assert.equal(awayFrom({ lat: 65.05, lon: 25.05 }, area), 0);
  assert.ok(Math.abs(awayFrom({ lat: 64.99, lon: 25.05 }, area) - 1112) < 5);
  const [line] = itemsFromGeoJson({ type: 'LineString', coordinates: [[25, 65], [26, 65]] });
  assert.ok(awayFrom({ lat: 65.001, lon: 25.5 }, line) < 120);
  const files = [{ name: 'a', items: [area, line] }];
  assert.deepEqual(itemsAround(files, { lat: 65.05, lon: 25.05 }, 2000).map(({ kind }) => kind), ['area']);
});

/** A packed file with one map in it. */
function pack(name, content, method = 8) {
  const [title, data] = [Buffer.from(name), method ? deflateRawSync(content) : Buffer.from(content)];
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(method, 8); head.writeUInt16LE(title.length, 26);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(method, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(title.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + title.length + data.length, 16);
  return new Uint8Array(Buffer.concat([head, title, data, entry, title, end]));
}
test('a packed file is opened, also when it is not compressed', async () => {
  const read = async (bytes) => new TextDecoder().decode(await unpackKmz(bytes));
  assert.equal(await read(pack('doc.kml', '<kml>å</kml>')), '<kml>å</kml>');
  assert.equal(await read(pack('files/map.KML', '<kml/>', 0)), '<kml/>');
  await assert.rejects(read(pack('picture.png', 'x')), /no map in the packed file/);
  await assert.rejects(read(new Uint8Array(40)), /damaged/);
});
test('a small file that unpacks to an endless one is refused', async () => {
  await assert.rejects(unpackKmz(pack('doc.kml', Buffer.alloc(90e6))), /too big/);
});

test('what is wrong with a file is said', async () => {
  const file = (name, text) => new File([text], name);
  assert.equal((await readMapFile(file('My map.geojson', JSON.stringify(square)))).name, 'My map');
  await assert.rejects(readMapFile(file('a.geojson', '{"type":')), /damaged/);
  await assert.rejects(readMapFile(file('a.json', '{"type":"FeatureCollection","features":[]}')), /nothing with a place/);
  assert.ok(isMapFile('Trip.KMZ') && !isMapFile('photo.jpg'));
});
