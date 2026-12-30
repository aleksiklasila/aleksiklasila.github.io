import { ACTIVITIES } from '../js/config.js';
import { hourText } from '../js/conditions.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { betterStart, groundText, bestPerDay, bestStart, compareStarts, forecastSpots, groundSql, readGround, surfaceOf, tripFit, weatherOnWay, windOnRoute } from '../js/journey.js';

const at = (lat, lon) => ({ lat, lon });
const near = (value, wanted, spare) => assert.ok(Math.abs(value - wanted) <= spare, `${value} is not near ${wanted}`);
// A kilometre and a bit due north: first asphalt, then an unlit path, then nothing.
const route = [at(60, 24), at(60.012, 24)];
const ways = [
  { tags: { highway: 'residential', surface: 'asphalt', lit: 'yes' }, line: [at(60, 24), at(60.004, 24)] },
  { tags: { highway: 'path', surface: 'ground' }, line: [at(60.004, 24.0001), at(60.008, 24.0001)] },
  { tags: { highway: 'primary', surface: 'gravel' }, line: [at(60.006, 23.99), at(60.006, 24.01)] },
];

test('surfaces: tags, a track grade in place of a surface, boardwalks', () => {
  assert.deepEqual([{ surface: 'asphalt' }, { surface: 'fine_gravel' }, { surface: 'concrete:plates' }, { tracktype: 'grade4' }, { tracktype: 'grade1' }, { bridge: 'boardwalk' }, {}].map(surfaceOf),
    ['paved', 'gravel', 'paved', 'ground', 'unknown', 'boards', 'unknown']);
});

test('what is underfoot: lengths, lighting, and roads that only cross do not count', () => {
  const found = readGround(route, ways);
  near(found.surfaces.paved, 445, 30);
  near(found.surfaces.ground, 445, 40);
  near(found.surfaces.off, 445, 40);
  assert.equal(found.surfaces.gravel, undefined);
  near(found.lit, 445, 30);
  near(Object.values(found.surfaces).reduce((a, b) => a + b), found.total, 1);
  assert.equal(found.pieces.paved.length, 1);
  assert.deepEqual(Object.keys(readGround(route, []).surfaces), ['off']);
  assert.match(groundSql(route), /LINESTRING\(24\.00000 60\.00000,24\.00000 60\.01200\)/);
});

test('wind on the route', () => {
  assert.equal(windOnRoute(...route, 0), 'headwind');
  assert.equal(windOnRoute(...route, 190), 'tailwind');
  assert.equal(windOnRoute(...route, 270), 'side wind');
  assert.equal(windOnRoute(...route, null), null);
});

test('weather when you get there, from the closest forecast, and the best start', () => {
  const HOUR = 3600000;
  const forecast = (temp) => ({ hours: Array.from({ length: 30 }, (_, i) => ({ t: i * HOUR, temp, wind: i < 5 ? 20 : 2, from: 0 })) });
  const far = [at(60, 24), at(60.27, 24)];
  assert.equal(forecastSpots(route).length, 1);
  assert.ok(forecastSpots(route).every((spot) => Number.isFinite(spot.lat) && Number.isFinite(spot.lon)), 'the Kp needed depends on where');
  assert.equal(forecastSpots(far).length, 5);
  const places = [{ at: 0, forecast: forecast(1) }, { at: 30000, forecast: forecast(9) }];
  const rows = weatherOnWay(far, places, 4 * HOUR, 3, { wind: 8 });
  assert.deepEqual(rows.map((r) => r.hour.temp), [1, 1, 9, 9]);
  assert.deepEqual(rows.map((r) => r.level), [2, 0, 0, 0]);
  assert.deepEqual(rows.map((r) => r.time / HOUR), [4, 5, 6, 7]);
  assert.equal(weatherOnWay(far, places, 28 * HOUR, 3, { wind: 8 }), null);
  const starts = compareStarts(far, places, 3, { wind: 8 }, 0);
  assert.equal(starts.length, 27, 'the last three hours are too late to finish');
  assert.deepEqual([bestStart(starts).start / HOUR, bestStart(starts).bad, bestStart([])], [5, 0, null]);
  assert.deepEqual(bestPerDay(starts, (ms) => Math.floor(ms / (12 * HOUR))).map((one) => one.start / HOUR), [5, 12, 24]);
});

test('of two starts that are as bad, the one with fewer things wrong', () => {
  const one = (start, bad, flaws) => ({ start, bad, flaws });
  assert.equal(bestStart([one(1, 3, 6), one(2, 3, 3), one(3, 3, 3), one(4, 5, 1)]).start, 2);
});

test('a trip in short', () => {
  const row = (level, reasons, wind, more) => ({ level, reasons, wind, hour: { rain: 1, wind: 5, ...more } });
  const fit = tripFit([row(0, [], 'headwind'), row(2, ['dark'], 'tailwind', { wind: 9 }), row(2, ['dark', 'gusts 12 m/s'], 'tailwind'), row(1, ['dark'], 'tailwind', { rain: null })], 3);
  assert.deepEqual(fit, { level: 2, share: 0.5, reasons: ['dark', 'gusts 12 m/s'], lamp: false, bad: 9, flaws: 4, rain: 3, wind: 9, end: 'tailwind' });
  assert.equal(tripFit([row(0, [], 'headwind', { wind: 2 }), row(0, [], 'headwind', { wind: 2 })], 1).end, null, 'too weak to feel');
  assert.deepEqual([tripFit([row(0, [], null, { wind: null, rain: null })], 1)].map(({ rain, wind }) => [rain, wind]), [[null, null]]);
});

test('a better start is one that changes something', () => {
  const now = { start: 1, level: 1, bad: 4 };
  assert.equal(betterStart(now, { start: 2, level: 0, bad: 0 }).start, 2);
  assert.equal(betterStart(now, { start: 2, level: 1, bad: 2 }).start, 2);
  assert.equal(betterStart(now, { start: 2, level: 1, bad: 3 }), null);
  assert.equal(betterStart({ start: 1, level: 0, bad: 0 }, { start: 2, level: 0, bad: 0 }), null);
  assert.equal(betterStart(now, { ...now }), null);
});

test('the ground in a few words', () => {
  assert.equal(groundText({ gravel: 70, unknown: 30 }, 100), 'mostly gravel');
  assert.equal(groundText({ gravel: 37, ground: 35, paved: 5, unknown: 23 }, 100), 'gravel and natural ground');
  assert.equal(groundText({ paved: 55, gravel: 5, off: 40 }, 100), 'paved');
  assert.equal(groundText({ paved: 20, unknown: 80 }, 100), 'mostly not recorded');
  assert.equal(groundText({}, 0), 'mostly not recorded');
});

test('a trip in the dark is good with a lamp, unless something else is wrong too', () => {
  const night = { temp: 5, wind: 2, gust: 4, rain: 0, rainChance: 0, isDay: false, isLight: false };
  const row = (hour, level, reasons, lamp) => ({ hour, level, reasons, lamp });
  const dark = row(night, 1, ['dark'], true);
  const wet = row({ ...night, rain: 0.7 }, 1, ['0.7 mm/h rain', 'dark'], false);
  assert.deepEqual([[dark, dark], [dark, row(night, 0, [], false)], [dark, wet]].map((rows) => { const { lamp, bad } = tripFit(rows, 1); return [lamp, bad]; }), [[true, 1], [true, 0.5], [false, 1.5]]);
  assert.equal(tripFit([dark, dark, dark, wet], 1).share, 0.25, 'the dark alone is not what is wrong');
  assert.equal(tripFit([row(night, 0, [], false)], 1).lamp, false);
  assert.deepEqual([night, { ...night, rain: 0.7 }, { ...night, isLight: true }].map((hour) => hourText(hour, ACTIVITIES.hiking.limits)), ['Good with a lamp', 'Marginal, 0.7 mm/h rain, dark', 'Good']);
});
