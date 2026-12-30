import assert from 'node:assert/strict';
import test from 'node:test';
import { readBackup, writeBackup } from '../js/backup.js';
import { OK_NOW, TeamLog, cleanItem, initials, lastAsk, openCalls } from '../js/log.js';
import { notesToGpx } from '../js/route.js';
import { isSecret, newSecret, unlock } from '../js/secret.js';
import { Team, readPerson } from '../js/team.js';

const msg = (id, at, text = 'hi') => ({ id, type: 'msg', from: 'a', name: 'Anna', at, text });
const note = (id, at, more = {}) => ({ id, type: 'note', from: 'a', name: 'Anna', at, lat: 60, lon: 24, kind: 'hazard', text: 'ice', ...more });
const settle = (ms = 60) => new Promise((done) => setTimeout(done, ms));

test('only the same secret meets and reads', async () => {
  const secret = newSecret();
  assert.ok(isSecret(secret));
  const [a, b, other] = await Promise.all([unlock(secret), unlock(secret), unlock(newSecret())]);
  assert.equal(a.id, b.id);
  assert.notEqual(a.id, other.id);
  assert.ok(!a.id.includes(secret));
  const sealed = await a.seal({ t: 'hello', text: 'salainen ä' });
  assert.deepEqual(await b.open(sealed), { t: 'hello', text: 'salainen ä' });
  assert.ok(!Buffer.from(sealed).includes('hello'));
  await assert.rejects(other.open(sealed));
  sealed[20] ^= 1;
  await assert.rejects(b.open(sealed));
});

test('copies of the log end up the same in any order', () => {
  const now = Date.now();
  const items = [msg('m1', now - 50), note('n1', now - 40), note('n1', now - 20, { text: 'thin ice' }), note('n2', now - 30), note('n2', now - 10, { gone: true })];
  const [one, two] = [new TeamLog(items), new TeamLog([...items].reverse())];
  const sorted = (log) => log.all().sort((a, b) => (a.id < b.id ? -1 : 1));
  assert.deepEqual(sorted(one), sorted(two));
  assert.deepEqual(one.list('note').map((n) => n.text), ['thin ice']);
  assert.equal(one.merge(items).length, 0);
});

test('malformed items from others are dropped or trimmed', () => {
  const now = Date.now();
  for (const bad of [null, 'x', {}, msg('has space', now), msg('m', now + 9e8), msg('m', NaN), msg('m', now, '  '), note('n', now, { lat: 999 }), { ...msg('m', now), type: '__proto__' }]) assert.equal(cleanItem(bad), null);
  assert.equal(cleanItem(msg('m', now, 'x'.repeat(5000))).text.length, 2000);
  assert.equal(cleanItem({ ...msg('m', now), extra: 1 }).extra, undefined);
  assert.equal(cleanItem({ ...msg('m', now), area: { lat: 60, lon: 24, radius: 7 } }).area, undefined);
  assert.equal(readPerson({ id: 'a', place: { lat: 'x', lon: 1 } }).place, null);
  assert.equal(readPerson({ id: '<b>' }), null);
});

/** A stand-in for PeerJS: whoever comes first hosts. */
function network() {
  let host = null;
  return class FakeNet {
    constructor(id, on) {
      this.on = on;
      this.links = new Map();
      this.status = 'connecting';
      this.unreachable = 0;
      queueMicrotask(() => {
        if (!host) { host = this; this.status = 'host'; on.status(); return; }
        const [mine, theirs] = [{ net: this }, { net: host }];
        Object.assign(mine, { other: theirs });
        Object.assign(theirs, { other: mine });
        this.links.set(mine, 0);
        host.links.set(theirs, 0);
        this.status = 'guest';
        host.on.opened(theirs);
        on.opened(mine);
        on.status();
      });
    }
    confirmed() {}
    send(link, data) { queueMicrotask(() => { const { other } = link; if (other.net.links.has(other)) other.net.on.frame(other, data); }); }
    close(link) {
      if (!this.links.delete(link)) return;
      this.on.closed(link);
      link.other.net.close(link.other);
    }
    stop() { [...this.links.keys()].forEach((link) => this.close(link)); }
  };
}
async function join(Net, secret, name) {
  const seen = [];
  const team = new Team({ Net, room: await unlock(secret), me: { id: name.toLowerCase(), name }, on: { people() {}, status() {}, log: (items) => seen.push(...items), point: (point) => seen.push(point) } });
  await settle();
  return { team, seen };
}

test('a team shares messages, places and goodbyes, and shuts strangers out', async () => {
  const Net = network();
  const secret = newSecret();
  const anna = await join(Net, secret, 'Anna');
  anna.team.add({ id: 'm1', type: 'msg', text: 'before you came' });
  const ben = await join(Net, secret, 'Ben');
  const cleo = await join(Net, secret, 'Cleo');
  await settle();
  assert.deepEqual([anna, ben, cleo].map(({ team }) => [...team.people.keys()].sort().join()), ['ben,cleo', 'anna,cleo', 'anna,ben']);
  assert.equal(cleo.team.log.list('msg')[0].text, 'before you came');

  ben.team.add({ id: 'm2', type: 'msg', text: 'from Ben' });
  assert.ok(ben.team.unsent.has('m2'));
  await settle();
  assert.equal(ben.team.unsent.size, 0);
  assert.equal(cleo.team.log.list('msg').length, 2);
  ben.team.point({ lat: 61, lon: 25 });
  await settle();
  assert.equal(cleo.seen.at(-1).name, 'Ben');

  const eve = await join(Net, newSecret(), 'Eve');
  await settle();
  assert.equal(eve.team.log.all().length, 0);
  assert.equal(eve.team.status, 'connecting');
  assert.equal(anna.team.people.size, 2);

  ben.team.me.place = { lat: 60.1, lon: 24.1, accuracy: 8, time: Date.now() };
  ben.team.setMe({ name: 'Benny' });
  await settle();
  assert.equal(cleo.team.people.get('ben').name, 'Benny');
  assert.equal(cleo.team.people.get('ben').place.lat, 60.1);
  ben.team.setMe({ place: null });
  await settle();
  assert.equal(cleo.team.people.get('ben').place, null);
  await ben.team.leave();
  await settle();
  assert.deepEqual([...cleo.team.people.keys()], ['anna']);
  clearTimeout(anna.team.tellSoon);
});

test('a backup comes back whole, and other files are refused', () => {
  const app = { saved: [{ name: 'Nuuksio', lat: 60.3, lon: 24.5, radius: 10000, activity: 'hiking' }], notes: [{ id: 'n', lat: 60, lon: 24, kind: 'water', text: 'spring', at: 5 }], route: { name: 'Loop', points: [{ lat: 60, lon: 24 }, { lat: 60.1, lon: 24.1 }] }, tracks: [] };
  const back = readBackup(writeBackup(app));
  assert.deepEqual(back, { saved: app.saved, notes: app.notes, route: { name: 'Loop', points: app.route.points }, tracks: [], home: null, keptCameras: [], keptRides: [], keptRoads: [], layerSets: [], myRoutes: [], settings: {} });
  assert.deepEqual(readBackup(writeBackup({ ...app, keptCameras: ['C01', 5] })).keptCameras, ['C01']);
  assert.throws(() => readBackup('{}'), /not exported/);
  assert.throws(() => readBackup('nope'), /not a JSON/);
  assert.match(notesToGpx([{ ...app.notes[0], title: 'Water', text: '<a>&' }]), /<wpt lat="60.000000".*[\s\S]*&#60;a&#62;&#38;/);
});

test('a call for help stands until its sender is OK, and only the newest of each counts', () => {
  const now = Date.now();
  const said = (id, from, text, ago, more) => ({ id, from, text, type: 'msg', name: from, at: now - ago, ...more });
  const list = [said('1', 'ben', 'I need help', 9000, { help: true }), said('2', 'cleo', 'I need help', 8000, { help: true }), said('3', 'ben', 'I need help', 7000, { help: true }), said('4', 'cleo', OK_NOW, 6000), said('5', 'anna', 'All well', 5000)];
  assert.deepEqual(openCalls(list, now).map((item) => item.id), ['3']);
  assert.deepEqual(openCalls(list, now + 7 * 3600000), []);
  assert.equal(cleanItem(list[0]).help, true);
  assert.equal(Object.hasOwn(cleanItem({ ...list[4], help: 'yes' }), 'help'), false);
});

test('asking somebody where they are: the newest question counts, for half an hour', () => {
  const now = Date.now();
  const said = (id, ago, ask) => ({ id, type: 'msg', from: 'a', name: 'Anna', at: now - ago, text: 'Ben, where are you?', ...(ask && { ask }) });
  const list = [said('1', 9000, 'ben'), said('2', 5000, 'ben'), said('3', 1000, 'cleo'), said('4', 500)];
  assert.deepEqual([lastAsk(list, 'ben', now)?.id, lastAsk(list, 'dan', now), lastAsk(list, 'ben', now + 31 * 60000)], ['2', null, null]);
  assert.deepEqual([cleanItem(list[0])?.ask, Object.hasOwn(cleanItem({ ...list[0], ask: { id: 'ben' } }), 'ask')], ['ben', false]);
});

test('guests are told apart by their number', () => {
  assert.deepEqual(['Guest 40', 'Guest 93', 'Anna', 'Guest', 'Åsa'].map(initials), ['40', '93', 'An', 'Gu', 'Ås']);
});

test('a connection server that stays silent is told about, until it answers', async (context) => {
  const { Net } = await import('../js/net.js');
  let works = false;
  const peers = [];
  globalThis.Peer = class {
    constructor() {
      this.handlers = {};
      peers.push(this);
      setTimeout(() => (works ? this.handlers.open?.() : this.handlers.error?.({ type: 'network' })), 0);
    }
    on(name, handler) { this.handlers[name] = handler; }
    destroy() {}
    reconnect() {}
  };
  let told = 0;
  const net = new Net('x', { opened() {}, closed() {}, frame() {}, status() { told++; } });
  context.after(() => { net.stop(); delete globalThis.Peer; });
  const later = (ms) => new Promise((done) => setTimeout(done, ms));
  await later(20);
  net.beat();
  assert.equal(net.down, false); // it may still answer
  net.unanswered -= 8000;
  const before = told;
  net.beat();
  assert.deepEqual([net.down, told - before], [true, 1]);
  works = true;
  net.start();
  await later(20);
  assert.deepEqual([net.status, net.down], ['host', false]);
  // A host that loses it later finds out too.
  peers.at(-1).disconnected = true;
  peers.at(-1).handlers.disconnected();
  net.unanswered -= 8000;
  net.beat();
  assert.deepEqual([net.status, net.down], ['host', true]);
  peers.at(-1).disconnected = false;
  peers.at(-1).handlers.open();
  assert.equal(net.down, false);
});
