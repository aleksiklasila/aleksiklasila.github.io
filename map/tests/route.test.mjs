import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxesAlong, sampleRoute } from '../js/route.js';

test('boxes along a route cover all of it, and there are not too many', () => {
  const inside = (boxes, { lat, lon }) => boxes.some((b) => lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east);
  const straight = [{ lat: 60, lon: 24 }, { lat: 60, lon: 24.18 }]; // 10 km in one piece
  const bends = Array.from({ length: 3000 }, (_, i) => ({ lat: 60 + i / 3000, lon: 24 + Math.sin(i / 40) / 20 }));
  for (const [route, count] of [[straight, 6], [bends, 41], [straight.slice(0, 1), 1]]) {
    const boxes = boxesAlong(route, 200);
    assert.ok(boxes.length <= count, `${boxes.length} boxes`);
    for (const { lat, lon } of sampleRoute(route, 500)) for (const [dLat, dLon] of [[0.0015, 0], [-0.0015, 0], [0, 0.003], [0, -0.003]]) assert.ok(inside(boxes, { lat: lat + dLat, lon: lon + dLon }));
  }
  assert.ok(boxesAlong(straight, 200).length >= 5);
});
