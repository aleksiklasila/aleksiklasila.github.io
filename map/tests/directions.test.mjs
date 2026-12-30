import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTrips, turnIn, turnText, turnsAlong, turnsOnRoute } from '../js/directions.js';
import { bearingOf, createCompass, headingOf, heightFrom, pitchOf, tiltOf, project, slopeTo, turnTo, vectorOf, viewOf, viewTowards } from '../js/heading.js';
import { declination } from '../js/magnetism.js';
import { howToTurn, isHidden, pointTowards, skylineOf } from '../js/look.js';
import { sunPlace, sunTimes } from '../js/sun.js';
import { bearing } from '../js/measure.js';
import { encodeRoute } from '../js/route.js';
import { distance } from '../js/util.js';

const at = (north, east) => ({ lat: 60 + north / 111320, lon: 24 + east / 55660 });
const close = (a, b, by = 0.5) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('turns: real ones are told, bends and jogs are not', () => {
  const points = [at(0, 0), at(100, 0), at(100, 100), at(200, 110), at(205, 118), at(300, 118)];
  const turns = turnsAlong(points, [{ index: 1, name: 'Metsätie' }, { index: 2 }, { index: 3 }]);
  assert.deepEqual(turns.map((turn) => [Math.round(turn.at), turnText(turn)]), [[100, 'Turn right onto Metsätie'], [200, 'Turn left']]);
  // Across a road and on in the same direction.
  assert.deepEqual(turnsAlong([at(0, 0), at(100, 0), at(100, 12), at(200, 12)], [{ index: 1 }, { index: 2 }]), []);
  assert.equal(turnsOnRoute(points.map((point, i) => (i === 1 ? { ...point, fork: true } : point))).length, 1);
  assert.equal(turnText({ angle: -178, name: '' }), 'Turn back');
});

test('trips from Transitous: legs, changes, delays', () => {
  const geometry = (points) => ({ points: encodeRoute(points), precision: 5 });
  const [a, b, c] = [at(0, 0), at(0, 50), at(3000, 50)];
  const leg = (mode, from, to, more) => ({ mode, from: { name: 'A', tz: 'Europe/Helsinki' }, to: { name: 'B' }, startTime: '2026-12-29T04:00:00Z', endTime: '2026-12-29T04:10:00Z', scheduledStartTime: '2026-12-29T03:57:00Z', legGeometry: geometry([from, to]), ...more });
  const [trip] = normalizeTrips({ direct: [], itineraries: [{ duration: 1200, startTime: '2026-12-29T04:00:00Z', endTime: '2026-12-29T04:20:00Z', legs: [leg('WALK', a, b, { distance: 50, steps: [] }), leg('BUS', b, c, { routeShortName: '245', headsign: 'Keskus', realTime: true })] }] }, 'transit');
  assert.deepEqual([trip.changes, trip.legs[1].line, trip.legs[1].late, trip.legs[0].late, trip.legs[0].turns], [0, '245', 3, null, []]);
  close(trip.metres, 3050, 20);
});

test('the view of a phone from its sensors', () => {
  // Upright, its back to the north; then turned to the east (alpha grows to the left).
  const north = viewOf({ alpha: 0, beta: 90, gamma: 0 });
  close(turnTo(0, bearingOf(north.ahead)), 0);
  close(pitchOf(north.ahead), 0);
  close(bearingOf(viewOf({ alpha: 270, beta: 90, gamma: 0 }).ahead), 90);
  close(pitchOf(viewOf({ alpha: 0, beta: 120, gamma: 0 }).ahead), 30);
  // On its side the picture turns with it: up is still up.
  const side = viewOf({ alpha: 90, beta: 0, gamma: -90 }, 90);
  close(side.up[2], 1, 0.01);
  close(pitchOf(side.ahead), 0);
  const size = { width: 400, height: 800, focal: 600 };
  const spot = project(viewTowards(90, 0), vectorOf(100, 5), size);
  assert.ok(spot.x > 200 && spot.y < 400);
  assert.equal(project(viewTowards(90, 0), vectorOf(270, 0), size), null);
});

test('compass: north is needed, and an Apple phone learns it while it is not upright', () => {
  assert.equal(createCompass().read({ alpha: 10, beta: 90, gamma: 0, absolute: false }), null);
  close(bearingOf(createCompass().read({ alpha: 270, beta: 90, gamma: 0, absolute: true }).ahead), 90);
  const apple = createCompass();
  // Alpha counts from an unknown direction; the compass says that the top points to 90°.
  close(bearingOf(apple.read({ alpha: 200, beta: 45, gamma: 0, webkitCompassHeading: 90, webkitCompassAccuracy: 10 }).ahead), 90);
  // Upright the compass is wrong and is not believed.
  close(bearingOf(apple.read({ alpha: 190, beta: 88, gamma: 0, webkitCompassHeading: 270, webkitCompassAccuracy: 10 }).ahead), 100, 1);
});

test('magnetic north, against the reference values of the World Magnetic Model', () => {
  const day = Date.UTC(2026, 11, 28);
  close(declination({ lat: 60.29, lon: 24.56 }, day), 10.42, 0.05);
  close(declination({ lat: 69.9, lon: 27 }, day), 15.85, 0.05);
});

test('the sun stands on the horizon when it rises, and in the south at noon', () => {
  const point = { lat: 60.29, lon: 24.56 };
  const { rise, set } = sunTimes(Date.UTC(2026, 11, 28, 10), point);
  close(sunPlace(rise, point).height, -0.8, 0.2);
  close(sunPlace((rise + set) / 2, point).bearing, 180, 1);
});

test('hills hide what is behind them, and the earth bends', () => {
  const spot = pointTowards(at(0, 0), 90, 1000);
  close(distance(at(0, 0), spot), 1000, 5);
  close(bearing(at(0, 0), spot), 90);
  const flat = skylineOf(100, Array(120 * 14).fill(100));
  const hill = skylineOf(100, Array.from({ length: 120 * 14 }, (_, i) => (i % 14 === 4 ? 180 : 100)));
  assert.equal(isHidden(flat, 90, 5000, slopeTo(5000, 20)), false);
  assert.equal(isHidden(hill, 90, 5000, slopeTo(5000, 20)), true);
  assert.equal(isHidden(hill, 90, 500, slopeTo(500, 20)), false);
  assert.ok(slopeTo(20000, 0) < -0.05);
  assert.deepEqual([howToTurn(350, 5), howToTurn(0, 90), howToTurn(0, 270), howToTurn(0, 175)], ['Turn right 15°', 'Turn right 90°', 'Turn left 90°', 'Behind you']);
});

test('tools: a heading flat in the hand and upright, the tilt of a slope, and heights', () => {
  // Alpha turns to the left, so 270 has the top of a flat phone to the east.
  close(headingOf(viewOf({ alpha: 270, beta: 0, gamma: 0 })), 90);
  close(headingOf(viewOf({ alpha: 270, beta: 90, gamma: 0 })), 90);
  close(headingOf(viewOf({ alpha: 0, beta: 20, gamma: 0 }, 90)), 90, 1);
  const flat = tiltOf(viewOf({ alpha: 40, beta: 0, gamma: 0 }));
  close(flat.steep, 0, 0.01);
  const slope = tiltOf(viewOf({ alpha: 40, beta: 32, gamma: 0 }));
  close(slope.steep, 32, 0.01);
  close(slope.along, 32, 0.01);
  close(slope.across, 0, 0.01);
  // Eyes at 1.6 m, 20 m away, a tree of 15 m.
  const [bottom, top] = [-Math.atan2(1.6, 20), Math.atan2(13.4, 20)].map((angle) => angle * 180 / Math.PI);
  close(heightFrom(bottom, top).height, 15, 0.01);
  close(heightFrom(bottom, top).away, 20, 0.01);
  close(heightFrom(5, 40, { metres: 10 }).height, 7.5, 0.1);
  assert.ok(Number.isNaN(heightFrom(5, 40).height));
});
test('how far it is to a turn, at a glance', () => {
  assert.deepEqual([turnIn(-4), turnIn(15), turnIn(118), turnIn(2300)], ['Now', 'Now', '120\u00a0m', '2.3\u00a0km']);
});
