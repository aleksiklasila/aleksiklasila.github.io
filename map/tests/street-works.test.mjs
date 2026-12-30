import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noticeNow } from '../js/notices.js';
import { closuresText, pathsText, sortNotices } from '../js/roads-now.js';
import { buildNetwork, createPathfinder, findWay } from '../js/paths.js';
import { routeLength } from '../js/route.js';
import { closedAhead, closedWords, finnishTime, goAround, heardFrom, normalizePathStations, normalizeStreetWorks, shortTitle, shutWays, worksOnWay } from '../js/street-works.js';
import { distance } from '../js/util.js';

const NOW = Date.parse('2026-12-29T12:00:00Z');
const FOOT = ['BICYCLE', 'PEDESTRIAN'];
const box = (lat, lon, d = 0.0005) => ({ features: [{ geometry: { type: 'Polygon', coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]]] } }] });
const one = (title, codes, more = {}) => ({ announcementId: title, startTime: '2026-10-26T06:00:00', endTime: '2027-09-01T22:00:00', title: { fi: title }, description: { fi: `${title}. Kiertotie merkitty maastoon.` }, class: codes.map((subclass) => ({ class: 'X', subclass })), modesOfTransport: FOOT, geojson: box(65, 25.5), ...more });
const read = (...list) => normalizeStreetWorks({ trafficAnnouncements: list }, NOW);

test('clock times are Finnish, in winter and in summer', () => {
  assert.equal(finnishTime('2026-12-14T06:00:00'), Date.parse('2026-12-14T04:00:00Z'));
  assert.equal(finnishTime('2026-07-06T07:00:00'), Date.parse('2026-07-06T04:00:00Z'));
  assert.ok(Number.isNaN(finnishTime(null)));
});

test('the dates go from the end of a title, and nothing else does', () => {
  assert.equal(shortTitle('Oulun uimahallin rakennustyömaan takia pyörätie suljettu liikenteeltä 25.10.2026 alkaen'), 'Oulun uimahallin rakennustyömaan takia pyörätie suljettu liikenteeltä');
  assert.equal(shortTitle('Kiskopolun sillan korjaustyöt sulkevat sillan liikenteeltä 6.7.2026 - 31.10.2027 ajaksi'), 'Kiskopolun sillan korjaustyöt sulkevat sillan liikenteeltä');
  assert.equal(shortTitle('Viestipolku suljettu alikulun kohdalta liikenteeltä 2.-4.12.2026 välisen ajan'), 'Viestipolku suljettu alikulun kohdalta liikenteeltä');
  assert.equal(shortTitle('Oulun rautatieaseman ratapihan parantaminen alkaa 1.4.2026'), 'Oulun rautatieaseman ratapihan parantaminen alkaa');
  assert.equal(shortTitle('Työmaa Tien 22 kohdalla'), 'Työmaa Tien 22 kohdalla');
});

test('closed only when both the code and the title say so', () => {
  const said = (title, ...codes) => noticeNow(read(one(title, codes))[0].notice, NOW);
  assert.deepEqual([said('Pyörätie suljettu', 'RCD').words, said('Pyörätie suljettu', 'RCD').weight], ['path closed', 3]);
  assert.deepEqual([said('Työ haittaa', 'RCD').words, said('Työ haittaa', 'RCD').weight], ['path closed in part or at times', 1]);
  assert.equal(said('Työt sulkevat sillan', 'BRC', 'DO').words, 'bridge closed, detour marked');
  assert.equal(said('Työ haittaa', 'WBS').words, 'may slow you down');
  assert.deepEqual([said('Pyörätie suljettu', 'WBS').words, said('Pyörätie suljettu', 'WBS').weight], ['path closed in part or at times', 1]);
  assert.equal(said('Tie osittain suljettu', 'RCD').weight, 1);
});

test('what is over, has no title or no place is left out', () => {
  assert.equal(read(one('A', [], { endTime: '2026-12-14T00:00:00' }), one('', []), one('B', [], { geojson: null }), one('C', [], { startTime: null })).length, 0);
  const [works] = read(one('Pyörätie suljettu', ['RCD']));
  assert.ok(Math.abs(works.lat - 65) < 0.001 && works.foot);
  assert.equal(works.where, 'Kiertotie merkitty maastoon.');
});

test('a closed path is not a closed road for a driver', () => {
  const list = sortNotices(read(one('Pyörätie suljettu', ['RCD']), one('Työ haittaa', ['WBS'])).map((item, i) => ({ ...item, distance: 500 + i })), NOW);
  const metres = (m) => `${m} m`;
  assert.equal(closuresText(list, metres).text, 'No closures or accidents');
  assert.equal(pathsText(list, metres).text, '1 path closed, the nearest 500 m away. Works at 1 other place');
  assert.equal(pathsText(list.slice(1), metres).text, 'No closed paths. Works at 1 place');
  assert.equal(pathsText([], metres).level, 0);
  const street = sortNotices(read(one('Katu suljettu', ['RCD'], { modesOfTransport: ['CAR', ...FOOT] })).map((item) => ({ ...item, distance: 70 })), NOW);
  assert.match(closuresText(street, metres).text, /^Street closed: Katu suljettu, 70 m/);
});

test('works that a way runs into, in the order they are met', () => {
  const works = read(one('Far', [], { geojson: box(65, 25.52) }), one('Near', [], { geojson: box(65, 25.505) }), one('Beside', [], { geojson: box(65.003, 25.51) }), one('Cars', [], { modesOfTransport: ['CAR'], geojson: box(65, 25.51) }), one('Later', [], { startTime: '2027-01-07T06:00:00', geojson: box(65, 25.51) }));
  const way = [{ lat: 65, lon: 25.5 }, { lat: 65, lon: 25.53 }];
  const met = worksOnWay(way, works, 'bike', NOW);
  assert.deepEqual(met.map((item) => item.title), ['Near', 'Far']);
  assert.ok(met[0].at > 190 && met[0].at < 230);
  assert.deepEqual(worksOnWay(way, works, 'car', NOW).map((item) => item.title), ['Cars']);
  assert.deepEqual(worksOnWay(way, works, 'transit', NOW), []);
});

test('stations beside the cycleways, without old readings', () => {
  const value = (name, sensorValue, measuredTime = '2026-12-29T11:50:00.000Z') => ({ name, sensorValue, measuredTime });
  const stations = normalizePathStations({ cityWeatherStations: [
    { weatherStationId: '02', name: 'Kembaana', lat: 64.99, lon: 25.46, sensorValues: [value('AIR_TEMPERATURE', 0.8), value('ROAD_SURFACE_TEMPERATURE', -0.6), value('SNOW_DEPTH', 8), value('WIND_SPEED', 51.2)] },
    { weatherStationId: '03', name: 'Old', lat: 65, lon: 25.4, sensorValues: [value('AIR_TEMPERATURE', 1, '2026-12-01T00:00:00Z')] }] }, NOW);
  assert.deepEqual(stations, [{ id: 'oulu/02', city: true, name: 'Kembaana', lat: 64.99, lon: 25.46, air: 0.8, road: -0.6, onPath: 8, time: '2026-12-29T11:50:00.000Z' }]);
});

// Two ways east, 220 m apart, joined at both ends and in the middle; the southern one is the short one.
const at = (east, north) => ({ lat: 65 + north / 111320, lon: 25.5 + east / 47050 });
const [W, M, E, NW, NM, NE] = [at(0, 0), at(600, 0), at(1200, 0), at(0, 220), at(600, 220), at(1200, 220)];
const path = (highway, ...line) => ({ tags: { highway }, line });
const PATHS = [path('cycleway', W, M), path('cycleway', M, E), path('cycleway', NW, NM), path('cycleway', NM, NE), path('path', W, NW), path('cycleway', M, NM), path('path', E, NE)];
const strip = (from, to) => ({ features: [{ geometry: { type: 'Polygon', coordinates: [[at(from, -6), at(to, -6), at(to, 6), at(from, 6), at(from, -6)].map(({ lat, lon }) => [lon, lat])] } }] });
const shut = (from, to, more = {}) => read(one('Pyörätie suljettu', ['RCD'], { geojson: strip(from, to), ...more }));
const north = (points) => Math.max(...points.map(({ lat }) => (lat - 65) * 111320));

test('a way is found around a closed path, and only around that', () => {
  const way = (items, from = W, to = E) => findWay(buildNetwork(shutWays(PATHS, items, 'bike', NOW), 'bike'), from, to);
  assert.ok(north(way([])) < 1);
  const around = way(shut(700, 900));
  assert.ok(north(around) > 200);
  assert.equal(around.filter((spot) => distance(spot, M) < 1).length, 1, 'still along the open half');
  // What only crosses a closed path stays open, and so does a street beside a closed walkway.
  assert.equal(shutWays([path('path', at(800, -50), at(800, 50))], shut(700, 900), 'foot', NOW)[0].shut, undefined);
  assert.equal(shutWays([path('residential', M, E)], shut(700, 900), 'foot', NOW)[0].shut, undefined);
  assert.ok(shutWays([path('residential', M, E)], shut(700, 900, { modesOfTransport: ['CAR', ...FOOT] }), 'foot', NOW)[0].shut.some(Boolean));
  // Somebody who starts inside gets out.
  assert.ok(way(shut(700, 900), at(800, 0), E).length > 1);
  // Not yet, and not for sure.
  assert.equal(shutWays(PATHS, shut(700, 900, { startTime: '2027-01-07T06:00:00' }), 'bike', NOW), PATHS);
  assert.equal(shutWays(PATHS, read(one('Työ haittaa', ['RCD'], { geojson: strip(700, 900) })), 'bike', NOW), PATHS);
});

test('a planned way is led around, and keeps its stops and turns', async () => {
  const items = shut(700, 900);
  const between = createPathfinder(async () => [...PATHS, path('cycleway', E, at(3000, 0))], undefined, async () => items, (ways, list, mode) => shutWays(ways, list, mode, NOW));
  const long = [at(-3000, 0), W, M, E, at(3000, 0)];
  const route = { points: long, indexes: [0, 2, 4], turns: [{ at: 1000, angle: 90 }, { at: 5500, angle: -90 }], named: [{ name: 'Kahvila', at: routeLength(long.slice(0, 3)), index: 2 }] };
  const [works] = worksOnWay(long, items, 'bike', NOW);
  assert.ok(Math.abs(works.at - 3700) < 20 && Math.abs(works.gone - 3900) < 20);
  const next = await goAround(route, items, 'bike', between, NOW);
  assert.equal(worksOnWay(next.points, items, 'bike', NOW).length, 0);
  assert.deepEqual(next.named.map(({ name }) => name), ['Kahvila']);
  assert.ok(distance(next.points[next.named[0].index], M) < 1);
  assert.equal(next.indexes.length, 3);
  assert.equal(next.turns[0].at, 1000);
  const more = routeLength(next.points) - routeLength(long);
  assert.ok(more > 400 && more < 460, String(more));
  assert.ok(Math.abs(next.turns.at(-1).at - 5500 - more) < 1);
  await assert.rejects(goAround({ points: [M, E] }, shut(560, 1240), 'bike', async (a, b) => [a, b], NOW), /no other way/);
});

test('what is closed ahead of somebody who follows a way', () => {
  const [near, far] = [{ at: 700, gone: 900, notice: { weight: 3 } }, { at: 4000, gone: 4100, notice: { weight: 3 } }];
  const works = [{ at: 100, gone: 5000, notice: { weight: 2 } }, { at: 300, gone: 310, crosses: true, notice: { weight: 3 } }, near, far];
  assert.equal(closedAhead(works, 0), near);
  assert.equal(closedAhead(works, 850), near);
  assert.equal(closedAhead(works, 950), far);
  assert.equal(closedAhead(works, 4200), null);
  assert.equal(closedAhead(undefined, 0), null);
  assert.equal(closedWords(near, 250), 'The way is closed in 450 m');
  assert.equal(closedWords(near, 800), 'The way is closed here');
  assert.equal(closedWords(far, 950), '');
  assert.equal(closedWords(null, 0), '');
  assert.equal(heardFrom(5), 300);
  assert.equal(heardFrom(20), 500);
});
