import test from 'node:test';
import assert from 'node:assert/strict';
import { longDrive, townsBetween } from '../js/long-drive.js';
import { distance } from '../js/util.js';

const at = (lat, lon) => ({ lat, lon });
const HELSINKI = at(60.17, 24.94);
const OULU = at(65.012, 25.468);
const UTSJOKI = at(69.91, 27.03);

test('long drives go by the towns where the main roads meet, none of the parts too long', () => {
  assert.deepEqual(townsBetween(HELSINKI, OULU), [at(62.24, 25.75)]);
  assert.deepEqual(townsBetween(OULU, HELSINKI), [at(62.24, 25.75)]);
  const spots = [HELSINKI, ...townsBetween(HELSINKI, UTSJOKI), UTSJOKI];
  assert.ok(spots.length > 3 && spots.slice(1).every((spot, i) => distance(spots[i], spot) <= 340000));
  assert.deepEqual(townsBetween(HELSINKI, at(60.98, 25.66)), []);
  assert.equal(townsBetween(HELSINKI, at(41.9, 12.5)), null);
});

test('nothing is asked for a drive outside Finland', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('asked'); });
  assert.equal(await longDrive(at(48.85, 2.35), at(41.9, 12.5), null), null);
  assert.equal(await longDrive(HELSINKI, at(41.9, 12.5), null), null);
});
