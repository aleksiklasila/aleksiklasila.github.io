import assert from 'node:assert/strict';
import test from 'node:test';
import { frameOf, gridOf, heightAt, lightFrom, picturesFor, rampColor, stretchFor } from '../js/relief.js';
import { bearing } from '../js/measure.js';
import { distance } from '../js/util.js';

const nuuksio = { lat: 60.2941, lon: 24.5567 };
const close = (a, b, by = 0.001) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('the model: places go where they belong, and back', () => {
  const frame = frameOf(nuuksio, 10000);
  assert.deepEqual(frame.place(nuuksio), { x: 0, z: 0 });
  const east = frame.point(1, 0);
  close(distance(nuuksio, east), 10000, 40);
  close(bearing(nuuksio, east), 90, 0.2);
  close(bearing(nuuksio, frame.point(0, -1)), 0, 0.01);
  const back = frame.place(frame.point(-0.3, 0.7));
  close(back.x, -0.3);
  close(back.z, 0.7);
  const grid = gridOf(frame, 5);
  assert.equal(grid.length, 25);
  close(grid[0].lat, frame.box.north);
  close(grid[24].lon, frame.box.east);
});

test('heights between the points of the grid', () => {
  const heights = [0, 10, 20, 0, 10, 20, 0, 10, 20];
  close(heightAt(heights, 3, 0, 0), 10, 0.1);
  close(heightAt(heights, 3, 0.5, -1), 15, 0.1);
  close(heightAt(heights, 3, 9, 9), 20, 0.1);
});

test('map pictures cover the area, and a point lies in the right one', () => {
  const { box } = frameOf(nuuksio, 10000);
  const { columns, rows, list, spot } = picturesFor(box, 100);
  assert.ok(columns * rows <= 100 && columns * rows > 25);
  assert.equal(list.length, columns * rows);
  for (const point of [{ lat: box.north, lon: box.west }, { lat: box.south, lon: box.east }]) { const { u, v } = spot(point); assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1); }
  assert.ok(spot({ lat: box.north, lon: box.west }).v < spot({ lat: box.south, lon: box.west }).v);
});

test('low hills are stretched, mountains are not', () => {
  assert.equal(stretchFor([0, 110], 10000).stretch, 5);
  assert.equal(stretchFor([300, 2300], 10000).stretch, 1);
  assert.deepEqual(stretchFor([5, 805, 100], 10000), { low: 5, high: 805, stretch: 2 });
});

test('light: from the right side, and shadows keep their length on stretched ground', () => {
  const [x, y, z] = lightFrom({ bearing: 180, height: 30 }, 1);
  close(x, 0);
  close(z, 0.866);
  close(y, 0.5);
  const [, up, south] = lightFrom({ bearing: 180, height: 30 }, 5);
  // A hill five times as high throws the same shadow in light that is five times as steep.
  close(up / south, 5 * Math.tan(Math.PI / 6));
});

test('colours go from green to white', () => {
  assert.deepEqual(rampColor(0), [92, 138, 98]);
  assert.deepEqual(rampColor(1), [244, 242, 238]);
  assert.deepEqual(rampColor(2), [244, 242, 238]);
});
