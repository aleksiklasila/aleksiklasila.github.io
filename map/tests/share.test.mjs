import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePosts, plainText, regionOf, tagOf } from '../js/media.js';
import { nearestOnSegment } from '../js/util.js';
import { simplifyRoute } from '../js/route.js';
import { stretch, toUtm } from '../js/scene.js';
import { noteName, readShare, writeShare } from '../js/share.js';

test('a shared view comes back the same', () => {
  const view = [60.1, 24.2, 60.4, 24.9];
  const notes = [{ id: 'x', lat: 60.21234, lon: 24.5, kind: 'hazard', text: 'Ohut jää & "reikä" 🧊' }];
  const link = writeShare({ view, tab: 'news', section: 'images', hidden: true, day: '2026-12-29', name: 'Nuuksio & Luukki', categories: ['fire', 'shelter'], filters: ['usable', 'free'], camera: { preset: 'C0150301', time: 1798460400000 }, image: 'a1', scene: 'S2A_34VFN_20261209_1_L2A', route: [{ lat: 60.2, lon: 24.5 }, { lat: 60.3, lon: 24.6 }], notes });
  const back = readShare(`#c=60.3,24.5&r=10${link}`);
  assert.deepEqual(back.view, [[60.1, 24.2], [60.4, 24.9]]);
  assert.deepEqual([back.tab, back.section, back.hidden, back.day, back.name, back.categories, back.filters, back.image, back.scene], ['news', 'images', true, '2026-12-29', 'Nuuksio & Luukki', ['fire', 'shelter'], ['usable', 'free'], 'a1', 'S2A_34VFN_20261209_1_L2A']);
  assert.deepEqual(back.camera, { preset: 'C0150301', time: 1798460400000 });
  assert.deepEqual(back.route, [{ lat: 60.2, lon: 24.5 }, { lat: 60.3, lon: 24.6 }]);
  assert.deepEqual(back.notes.map(({ lat, kind, text }) => [lat, kind, text]), [[60.21234, 'hazard', 'Ohut jää & "reikä" 🧊']]);
  assert.notEqual(back.notes[0].id, 'x');
});

test('what is not set stays out of the link, and nonsense stays out of the page', () => {
  assert.equal(writeShare({ view: null, tab: 'area', camera: null, route: [], notes: [], hidden: false }), '&o=area');
  const plain = readShare('#c=60,24');
  assert.deepEqual([plain.view, plain.tab, plain.camera, plain.categories, plain.filters, plain.route, plain.notes], [null, null, null, null, [], [], []]);
  const bad = readShare('#v=99,1,2,3&o=<b>&s=a b&d=today&cam=../x&i=%22&p=!!&n=%25%25&h=2');
  assert.deepEqual([bad.view, bad.tab, bad.section, bad.day, bad.camera, bad.image, bad.route, bad.notes, bad.hidden], [null, null, null, null, null, null, [], [], false]);
  const odd = btoa(JSON.stringify([[60, 24, 'constructor', 'x'], [999, 24, 'note', 'y'], 'z', null]));
  assert.deepEqual(readShare(`#n=${odd}`).notes, []);
  assert.deepEqual(readShare(`#n=${btoa(JSON.stringify([[60, 24, 'constructor', 'x'], [999, 24, 'note', 'y']]))}`).notes.map((n) => [n.kind, n.text]), [['note', 'x']]);
});

test('a long route is thinned out without losing its shape', () => {
  const points = Array.from({ length: 3000 }, (_, i) => ({ lat: 60 + i / 30000, lon: 24 + Math.sin(i / 200) / 50 }));
  const thin = simplifyRoute(points, 150);
  assert.ok(thin.length <= 150 && thin.length > 20);
  assert.deepEqual([thin[0], thin.at(-1)], [points[0], points.at(-1)]);
  const off = points.map((p) => Math.min(...thin.slice(1).map((b, i) => nearestOnSegment(p, thin[i], b).distance)));
  assert.ok(Math.max(...off) < 60);
  assert.equal(simplifyRoute(points.slice(0, 100), 150).length, 100);
});

test('UTM coordinates match PROJ', () => {
  // Expected values from pyproj.
  for (const [lat, lon, epsg, x, y] of [[60.2941, 24.5567, 32634, 696556.77, 6689466.7], [60.2941, 24.5567, 32635, 364950.62, 6686666.81], [-33.9, 18.4, 32734, 259583.22, 6245888.05]]) {
    const spot = toUtm({ lat, lon }, epsg);
    assert.ok(Math.abs(spot.x - x) < 0.1 && Math.abs(spot.y - y) < 0.1, `${spot.x} ${spot.y}`);
  }
});

test('dark pictures are brightened, empty parts ignored', () => {
  const [red] = stretch(Uint8Array.from({ length: 3000 }, (_, i) => (i < 600 ? 0 : 20 + (i % 100))));
  assert.ok(red[20] < 10 && red[119] > 245);
});

test('public posts: words only, nothing marked sensitive', () => {
  assert.equal(plainText('<p>A &amp; B<br>&#x1F9CA;<script>x</script>&unknown;</p>'), 'A & B 🧊 x &unknown;');
  assert.equal(tagOf('Hämeenlinna-Vanaja'), 'hämeenlinnavanaja');
  const post = (more) => ({ url: 'https://m.s/1', content: '<p>Hei</p>', account: { acct: 'a@b' }, created_at: '2026-12-28T10:00:00Z', ...more });
  assert.deepEqual(normalizePosts([post(), post({ content: '<p>Taas</p>' }), post({ sensitive: true }), post({ spoiler_text: 'x' }), post({ url: 'javascript:1' }), post({ content: '<p></p>' })]).map((p) => [p.text, p.by]), [['Hei', 'a@b']]);
});

test('a brief link has a simpler route', () => {
  const route = Array.from({ length: 400 }, (_, i) => ({ lat: 60 + i / 5000, lon: 24 + Math.sin(i / 9) / 100 }));
  const [full, brief] = [false, true].map((on) => writeShare({ route, notes: [], brief: on }));
  assert.ok(brief.length < 330 && brief.length < full.length / 2, `${brief.length} of ${full.length}`);
  const read = readShare(brief).route;
  assert.ok(read.length <= 40 && read.length > 10);
});

test('the region of a place, whatever the language of the answer', () => {
  assert.deepEqual(regionOf({ 'ISO3166-2-lvl4': 'FI-14', state: 'North Ostrobothnia', country_code: 'fi' }), { tag: 'pohjoispohjanmaa', name: 'North Ostrobothnia' });
  assert.deepEqual([regionOf({ state: 'Lappi', country_code: 'fi' })?.name, regionOf({ state: 'Lapland', country_code: 'fi' })?.tag], ['Lapland', 'lappi'], 'the second place search gives no code');
  assert.deepEqual([regionOf({}), regionOf({ 'ISO3166-2-lvl4': 'SE-BD', state: 'Norrbotten', country_code: 'se' }), regionOf({ 'ISO3166-2-lvl4': 'FI-99' })], [null, null, null]);
});

test('a note is called by its first line, or by its kind', () => {
  assert.equal(noteName({ kind: 'camp', text: ' Good fire spot\nDry wood behind the shed' }), 'Good fire spot');
  assert.equal(noteName({ kind: 'camp', text: '  ' }), 'Camp or shelter');
  assert.equal(noteName({ kind: 'note' }), 'Note');
});
