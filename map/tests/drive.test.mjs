import assert from 'node:assert/strict';
import test from 'node:test';
import { alongDrive, driveAlerts, lineOf, shared } from '../js/drive.js';
import { atWork, hoursText, noticeAt, noticeNow, readNotices } from '../js/notices.js';
import { groupAlerts, placeAlerts, placeText } from '../js/alerts.js';
import { newAlerts, remember } from '../js/watch.js';

const NOW = Date.parse('2026-12-29T08:00:00Z'); // Tuesday 10:00 in Finland
// Straight north: 0.1 degrees of latitude are 11.1 km.
const WAY = Array.from({ length: 41 }, (_, i) => ({ lat: 60 + i * 0.01, lon: 25 }));
const TRIP = { start: NOW, seconds: 3600 };
const north = (from, to, metresEast = 0) => [from, (from + to) / 2, to].map((lat) => [25 + metresEast / 55600, lat]);
const feature = (coordinates, notice = {}, extra = {}) => ({
  geometry: { type: 'LineString', coordinates },
  properties: { situationId: extra.id || 'a', situationType: 'road work', ...extra, announcements: [{ title: 'Tie 4. Tietyö.', timeAndDuration: { startTime: '2026-12-01T00:00:00Z' },
    locationDetails: { roadAddressLocation: { primaryPoint: { municipality: 'Vantaa', roadAddress: { road: 4 }, alertCLocation: { name: 'Junction' } }, ...(notice.towards && { directionDescription: notice.towards }) } }, features: [], roadWorkPhases: [], ...notice }] },
});
const phase = (kinds, span = {}, hours = []) => ({ timeAndDuration: { startTime: '2026-12-01T00:00:00Z', endTime: '2027-01-31T00:00:00Z', ...span }, workingHours: hours, restrictions: kinds.map(([type, quantity, unit]) => ({ type, restriction: { name: 'x', quantity, unit } })) });
const drive = (...features) => alongDrive(WAY, TRIP, { notices: readNotices({ features }), roads: [], flow: [], cameras: [] }, NOW).notices;

test('a place on the way: how far along and how far beside', () => {
  const line = lineOf(WAY);
  const spot = line.nearest({ lat: 60.2, lon: 25.001 }, 100);
  assert.ok(Math.abs(spot.at - line.length / 2) < 5 && Math.abs(spot.away - 55.6) < 1);
  assert.equal(line.nearest({ lat: 60.2, lon: 25.01 }, 100), null);
});

test('a road that crosses the way is not on it, one along it is, in either direction', () => {
  const line = lineOf(WAY);
  assert.equal(shared(line, [[{ lat: 60.2, lon: 24.98 }, { lat: 60.2, lon: 25.02 }]], 40), null);
  const along = [{ lat: 60.1, lon: 25 }, { lat: 60.15, lon: 25 }];
  for (const other of [along, along.toReversed()]) {
    const part = shared(line, [other], 40);
    assert.ok(Math.abs(part.from - 11120) < 30 && Math.abs(part.to - 16680) < 30, JSON.stringify(part));
  }
  // A short piece of a long notice at the way does not hide the rest of it.
  assert.ok(shared(line, [[{ lat: 60.1, lon: 25 }, { lat: 60.1002, lon: 25 }], along], 40).along > 5000);
});

test('works for one direction are left out on the other carriageway, and so is a road beside', () => {
  assert.equal(drive(feature(north(60.1, 60.12, 2), { towards: 'Lahti' })).length, 1);
  assert.equal(drive(feature(north(60.1, 60.12, 25), { towards: 'Helsinki' })).length, 0);
  assert.equal(drive(feature(north(60.1, 60.12, 25))).length, 1);
  assert.equal(drive(feature(north(60.1, 60.12, 36))).length, 0);
  const [crash] = drive(feature(north(60.1, 60.12, 25), { towards: 'Helsinki' }, { situationType: 'traffic announcement', trafficAnnouncementType: 'accident report' }));
  assert.deepEqual([crash.type, crash.across], ['Accident', true]);
});

test('what a notice means, for the time one gets there', () => {
  const [closed] = drive(feature(north(60.1, 60.12), { roadWorkPhases: [phase([['ROAD_CLOSED'], ['detour']])] }));
  assert.deepEqual([closed.weight, closed.effects, closed.name], [3, ['road closed', 'detour in place'], 'Road 4, Junction, Vantaa']);
  assert.ok(Math.abs(closed.passing - NOW - 900000) < 5000, 'a quarter of the way, a quarter of an hour');
  const [slow] = drive(feature(north(60.1, 60.12), { roadWorkPhases: [phase([['speed limit', 50, 'km/h'], ['estimated delay', 12, 'min']])] }));
  assert.deepEqual([slow.weight, slow.effects], [2, ['delay about 12 min', 'limit 50 km/h']]);
  // Begins only after one has passed.
  assert.equal(drive(feature(north(60.1, 60.12), { roadWorkPhases: [phase([['road closed']], { startTime: '2026-12-29T12:00:00Z' })] })).length, 0);
  // Finnish phrases of other notices; unknown ones stay as they are.
  const [other] = drive(feature(north(60.1, 60.12), { features: [{ name: 'Ajokaista suljettu liikenteeltä' }, { name: 'Lauttaliikenne' }] }));
  assert.deepEqual([other.effects, other.other], [['one lane closed'], ['Lauttaliikenne']]);
});

test('works that should have ended are still told about while they are listed', () => {
  const [notice] = readNotices({ features: [feature(north(60.1, 60.12), { roadWorkPhases: [phase([['road closed']], { endTime: '2026-11-15T22:00:00Z' })] })] });
  assert.deepEqual([noticeAt(notice, NOW).overdue, noticeAt(notice, NOW).weight], [true, 3]);
});

test('waits matter less when nobody is at work, a closed road does not', () => {
  const day = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });
  const weight = (kind, hours) => drive(feature(north(60.1, 60.12), { roadWorkPhases: [phase([[kind]], {}, hours)] }))[0].weight;
  assert.equal(weight('traffic lights', [day('TUESDAY', '09:00:00', '15:00:00')]), 2);
  assert.equal(weight('traffic lights', [day('TUESDAY', '20:00:00', '23:00:00')]), 1);
  assert.equal(weight('road closed', [day('TUESDAY', '20:00:00', '23:00:00')]), 3);
  const night = [day('Monday', '20:00', '11:00')];
  assert.deepEqual([atWork(night, NOW), atWork(night, NOW + 2 * 3600000), atWork([], NOW)], [true, false, null]);
  assert.equal(hoursText([...['Monday', 'Tuesday', 'Wednesday', 'Friday'].map((d) => day(d, '06:00:00', '18:00:00')), day('Monday', '20:00:00', '23:00:00')]), 'Mon–Wed, Fri 06:00–18:00, Mon 20:00–23:00');
});

test('sites next to each other on one road are one', () => {
  const works = (kind) => ({ roadWorkPhases: [phase([[kind]])] });
  const list = drive(feature(north(60.1, 60.12), works('narrow lanes'), { id: 'a' }), feature(north(60.105, 60.13), works('traffic lights'), { id: 'b' }), feature(north(60.3, 60.31), works('narrow lanes'), { id: 'c' }));
  assert.deepEqual(list.map((one) => [one.sites, one.weight]), [[2, 2], [1, 1]]);
});

test('road conditions at the time one is there, and only for roads the way follows', () => {
  const steps = (...conditions) => conditions.map((condition, i) => ({ time: new Date(NOW + i * 7200000).toISOString(), condition, surface: 'icy', road: -3 }));
  const road = (from, to, lon, ...conditions) => ({ name: `${from}`, line: [{ lat: from, lon }, { lat: to, lon }], steps: steps(...conditions) });
  const at = (start) => alongDrive(WAY, { start, seconds: 3600 }, { notices: null, flow: null, cameras: null, roads: [road(60.1, 60.3, 25, 'NORMAL_CONDITION', 'POOR_CONDITION'), road(60.1, 60.3, 25.05, 'POOR_CONDITION')] }, NOW);
  assert.deepEqual(at(NOW).roads.map((one) => one.condition), ['NORMAL_CONDITION']);
  assert.deepEqual(at(NOW + 7200000).roads.map((one) => one.condition), ['POOR_CONDITION']);
  assert.deepEqual(at(NOW + 86400000).roads.map((one) => one.condition), [null]);
  // What could not be read stays unknown.
  assert.deepEqual([at(NOW).notices, at(NOW).slow, at(NOW).cameras], [null, null, null]);
});

test('traffic now says nothing about places reached much later', () => {
  const flow = [{ lat: 60.1, lon: 25, free: 50, speed: 40, cars: 900 }, { lat: 60.3, lon: 25, free: 50, speed: 40, cars: 900 }, { lat: 60.12, lon: 25, free: 95, speed: 80, cars: 900 }, { lat: 60.11, lon: 25, free: 60, speed: 50, cars: 12 }];
  const view = alongDrive(WAY, { start: NOW, seconds: 3 * 3600 }, { notices: [], roads: [], flow, cameras: [{ lat: 60.3, lon: 25.001 }, { lat: 60.1, lon: 25.001 }, { lat: 60.1, lon: 25.1 }] }, NOW);
  assert.deepEqual([view.slow.map((one) => one.lat), view.cameras.map((one) => one.lat)], [[60.1], [60.1, 60.3]]);
});

test('under way: what is behind is gone, and the rest is nearer', () => {
  const notices = readNotices({ features: [feature(north(60.02, 60.04), {}, { id: 'behind' }), feature(north(60.1, 60.3), {}, { id: 'around me' }), feature(north(60.35, 60.36), { roadWorkPhases: [phase([['road closed']])] }, { id: 'ahead' })] });
  const here = 22240; // half of the way
  const view = alongDrive(WAY, { start: NOW - 1800000, seconds: 3600, here }, { notices, roads: [], flow: [], cameras: [{ lat: 60.1, lon: 25.001 }, { lat: 60.3, lon: 25.001 }] }, NOW);
  assert.deepEqual(view.notices.map((one) => [one.id, Math.round(one.ahead / 1000)]), [['around me', 0], ['ahead', 17]]);
  assert.ok(Math.abs(view.notices[1].passing - NOW - 22.5 * 60000) < 60000);
  assert.deepEqual(view.cameras.map((one) => one.lat), [60.3]);

  const [alert, ...none] = driveAlerts(view, true);
  assert.equal(none.length, 0, 'small works are no alert');
  assert.deepEqual([alert.kind, alert.level, alert.area, alert.underway], ['closed', 2, 'in 17 km', true]);
});

test('a closed road on the way rings in watch mode while one drives, wherever the area is', () => {
  const [notice] = drive(feature(north(60.1, 60.12), { roadWorkPhases: [phase([['road closed']])] }));
  const placed = (underway) => placeAlerts(driveAlerts({ notices: [notice] }, underway), { lat: 65, lon: 25.5 }, 10000, new Map(), NOW);
  const [alert] = placed(true);
  assert.deepEqual([alert.here, groupAlerts([alert])[0].key, placeText(alert, new Map())], [false, 'route', 'Your trip, after 11 km']);
  assert.equal(newAlerts([alert], [], { from: 2, scope: 'here' }, NOW).length, 1);
  assert.equal(newAlerts([alert], remember([], [alert], NOW), { from: 2, scope: 'here' }, NOW).length, 0, 'once');
  assert.equal(newAlerts(placed(false), [], { from: 2, scope: 'here' }, NOW).length, 0, 'not for a trip some other day');
});
