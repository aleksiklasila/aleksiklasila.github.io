import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReadings } from '../js/sources.js';

const features = Array.from({ length: 60 }, (_, i) => ({ geometry: { type: 'Point', coordinates: [24 + i / 10, 60] }, properties: { id: i } }));
const station = (id) => ({ id, sensorValues: [{ name: 'ILMA', value: id }, { name: 'OTHER', value: 1 }] });
function setup(broken = () => false) {
  const asked = [];
  const ask = async (path) => {
    asked.push(path);
    if (broken(path)) throw new Error('no');
    if (path === '/s') return { features };
    if (path === '/s/data') return { stations: features.map((_, id) => station(id)) };
    return station(Number(path.split('/')[2]));
  };
  return { asked, read: createReadings('/s', (name) => name === 'ILMA', ask) };
}
const upTo = (lon) => (point) => point.lon < lon;

test('a few stations are asked for one by one, and not again soon', async () => {
  const { asked, read } = setup();
  const [, data] = await read(upTo(24.25));
  assert.deepEqual(asked, ['/s', '/s/0/data', '/s/1/data', '/s/2/data']);
  assert.deepEqual(data.stations[2].sensorValues, [{ name: 'ILMA', value: 2 }]);
  await read(upTo(24.35));
  assert.deepEqual(asked.slice(4), ['/s/3/data']);
});

test('many stations come in one answer', async () => {
  const { asked, read } = setup();
  assert.equal((await read(() => true))[1].stations.length, 60);
  assert.deepEqual(asked, ['/s', '/s/data']);
});

test('one broken station does not matter, all of them do', async () => {
  const one = setup((path) => path === '/s/1/data');
  assert.equal((await one.read(upTo(24.25)))[1].stations.length, 2);
  await assert.rejects(setup((path) => /\d/.test(path)).read(upTo(24.25)), /no/);
  assert.equal((await setup().read(() => false))[1].stations.length, 0);
});
