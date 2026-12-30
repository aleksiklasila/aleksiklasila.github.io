import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBackup, writeBackup } from '../js/backup.js';
import { createRecording, cutTrack, packTrack, trackDay, trackFacts, trackGpx, trackTotals, unpackTrack } from '../js/tracks.js';

const START = Date.UTC(2026, 11, 28, 10);
/** Metres east, seconds from the start. */
const fix = (x, seconds, accuracy = 6, y = 0) => ({ lat: 60.3 + y / 111195, lon: 24.5 + x / (111195 * Math.cos(60.3 * Math.PI / 180)), accuracy, time: START + seconds * 1000 });
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a steady walk', () => {
  const walk = createRecording();
  for (let s = 0; s <= 1000; s += 5) walk.add(fix(s * 1.25, s));
  near(walk.metres, 1250, 10); near(walk.moving / 1000, 1000, 10);
  assert.equal(walk.gaps, 0);
});

test('standing still adds no distance and no time on the move', () => {
  const walk = createRecording();
  for (let s = 0; s <= 100; s += 5) walk.add(fix(s, s));
  // Half an hour's break with the position wandering a few metres.
  for (let s = 105; s <= 1900; s += 5) walk.add(fix(100 + 5 * Math.sin(s), s, 6, 4 * Math.cos(s * 1.7)));
  for (let s = 1905; s <= 2000; s += 5) walk.add(fix(100 + s - 1900, s));
  near(walk.metres, 200, 25); near(walk.moving / 1000, 200, 30);
  assert.equal(walk.gaps, 0);
});

test('poor positions and jumps are left out', () => {
  const walk = createRecording();
  walk.add(fix(0, 0));
  assert.equal(walk.add(fix(40, 10, 300)), false);
  assert.equal(walk.add(fix(5000, 12)), false);
  assert.equal(walk.add(fix(20, 5)), true);
  assert.equal(walk.add(fix(60, 4)), false); // older than the last one
  near(walk.metres, 20, 1);
  // Less accurate positions need a longer step.
  assert.equal(walk.add(fix(35, 20, 28)), false);
});

test('moving on without the page makes a gap, waiting does not', () => {
  const walk = createRecording();
  [fix(0, 0), fix(50, 40), fix(52, 900), fix(62, 910), fix(900, 1500), fix(950, 1540)].forEach(walk.add);
  assert.equal(walk.gaps, 1);
  near(walk.metres, 62 + 50, 2);
});

test('storing, facts, GPX and backup', () => {
  const walk = createRecording();
  [fix(0, 0), fix(50, 40), fix(900, 1500), fix(950, 1540)].forEach(walk.add);
  const track = unpackTrack(JSON.parse(JSON.stringify(packTrack({ id: 'a', name: 'Lake & hill', parts: walk.parts }))));
  near(track.metres, walk.metres, 2);
  assert.deepEqual([track.moving, track.gaps, track.start, track.end], [walk.moving, 1, START, START + 1540000]);
  assert.equal(trackFacts(track), '100 m in 26 min, 1 min of it on the move at 4.5 km/h');
  const gpx = trackGpx(track);
  assert.equal(gpx.match(/<trkseg>/g).length, 2);
  assert.match(gpx, /<name>Lake &#38; hill<\/name>[\s\S]*<time>2026-12-28T10:00:00.000Z<\/time><\/trkpt>/);
  const back = readBackup(writeBackup({ saved: [], notes: [], route: { points: [] }, tracks: [track] })).tracks;
  assert.deepEqual(back.map(({ id, name, start, gaps }) => [id, name, start, gaps]), [['a', 'Lake & hill', START, 1]]);
  for (const bad of [null, {}, { id: 'a', start: 1, parts: 'x' }, { id: 'a', start: 1, parts: [{ path: '??', times: [1] }] }]) assert.equal(unpackTrack(bad), null);
});

test('cutting the ends keeps what is between them, over gaps too', () => {
  const at = (x, seconds) => { const { lat, lon, time } = fix(x, seconds); return { lat, lon, time }; };
  const track = unpackTrack(packTrack({ id: 'a', name: 'Walk', parts: [[at(0, 0), at(20, 16), at(40, 32), at(60, 48)], [at(500, 400), at(520, 416), at(540, 432)]] }));
  const cut = cutTrack(track, 1, 5);
  assert.deepEqual(cut.parts.map((part) => part.length), [3, 2]);
  near(cut.metres, 60, 1);
  assert.deepEqual([cut.start - track.start, track.end - cut.end, cut.gaps, cut.id], [16000, 16000, 1, 'a']);
  assert.equal(cutTrack(track, 3, 4), null);
  assert.equal(cutTrack(track, 0, 3).gaps, 0);
  assert.equal(cutTrack(track, 0, 6).metres, track.metres);
});

test('adds up the month and the year, and says which day a track is from', () => {
  const now = Date.UTC(2026, 11, 30, 12);
  const track = (month, day, metres, year = 2026) => ({ start: Date.UTC(year, month, day, 10), metres });
  const list = [track(11, 28, 5000), track(11, 2, 4000), track(5, 1, 20000), track(11, 5, 9000, 2025)];
  assert.equal(trackTotals(list, now), 'December: 2 tracks, 9.0 km. This year: 3 tracks, 29 km.');
  assert.equal(trackTotals(list.slice(0, 2), now), 'December: 2 tracks, 9.0 km.');
  assert.equal(trackTotals(list.slice(1, 3), now), 'December: 1 track, 4.0 km. This year: 2 tracks, 24 km.');
  assert.equal(trackTotals(list.slice(2), now), '');
  assert.match(trackDay(list[0], now), /^Mon 28 Dec, \d\d:00$/);
  assert.match(trackDay(list[3], now), /^Fri 5 Dec 2025, /);
});
