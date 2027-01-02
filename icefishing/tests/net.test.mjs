// node --test icefishing/tests/net.test.mjs
// Two games that talk to each other without a network: the host and a guest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../', import.meta.url), html = fs.readFileSync(new URL('index.html', dir), 'utf8');
const files = [...html.matchAll(/<script src="([a-z_]+\.js)"/g)].map(m => m[1]);

function game(seed, guest = false) {
    const any = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : (t[k] = any()), set: (t, k, v) => { t[k] = v; return true; }, apply: () => any(), construct: () => any() });
    const store = {}, win = { console, performance, crypto, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, URLSearchParams, location: { search: '', pathname: '/' }, navigator: { getGamepads: () => [] }, localStorage: { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } }, document: any(), Image: any(), addEventListener() { }, requestAnimationFrame() { }, cancelAnimationFrame() { }, innerWidth: 1280, innerHeight: 720 };
    win.window = win.self = win.globalThis = win;
    const ctx = vm.createContext(win);
    vm.runInContext(files.map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n;\n') + `
    ;Game.canvas = { width: 1280, height: 720, style: {} }; Game.resize = () => Seats.arrange(); Menu.open = null; Sound.play = Sound.hold = () => {}; Menu.write = () => {};
    Network.setStatus = t => { Network.status = t; };
    Network.isHost = ${!guest}; Network.isClient = ${guest}; Network.myId = 'solo';
    this.api = { Quests, Story, Town, Moons, Shop, Difficulty, Dungeons, NPCs, Player_: null, Game, World, Guard, Seats, Network, Room, Smooth, Save, Survival, SpatialSyncDB, Voxels, Touch, qr, get Player() { return Player; }, get Actions() { return Actions; }, get Inventory() { return Inventory; }, get ChestUI() { return ChestUI; } };`, ctx, { filename: 'game' });
    const g = ctx.api;
    if (!guest) { g.World.generate_ = g.World.generate; g.World.generate = s => g.World.generate_(s || seed); g.Network.room = { tell() { } }; g.Network.pids = new Map(); g.Game.startNewGame(); }
    return g;
}
// What is sent arrives at once, as text
function connect(h, g, name = 'Bob', token = 'T') {
    const copy = m => JSON.parse(JSON.stringify(m)), link = { token, name, waiting: 0, sent: 0, send: m => { link.sent++; g.Network.follow(copy(m)); } };
    g.Network.room = { closed: false };
    g.Network.host = { send: m => h.Network.hear(link, copy(m)) };
    h.Network.welcome(link);
    return link;
}
let t = 1000;
const beat = (h, ...gs) => { for (let i = 0; i < 3; i++) { t += 100; for (const g of gs) g.Network.tick(t); h.Network.tick(t); } };

const h = game(7), a = game(7, true), b = game(7, true), la = connect(h, a), lb = connect(h, b, 'Cai', 'U');
beat(h, a, b);

test('a guest gets the same world and is seen with name and colour', () => {
    assert.equal(a.World.seed, h.World.seed);
    assert.equal(a.Network.waiting, false);
    const p = h.SpatialSyncDB.players.byId('g1');
    assert.equal(p.name, 'Guest');
    assert.deepEqual([...h.SpatialSyncDB.players.map(p => p.look)].sort(), [0, 1, 2]);
    assert.equal(a.SpatialSyncDB.players.length, 3);
});

test('what moves gets to the others, and not back', () => {
    a.Player.x += 50; beat(h, a, b);
    assert.ok(Math.abs(b.SpatialSyncDB.players.byId('g1').x - a.Player.x) < .1);
    const n = la.sent; a.Player.x += 1; beat(h, a);
    assert.equal(la.sent, n);
});

test('two who hit the same thing both count', () => {
    h.World.structures.push({ id: 's1', kind: 'wall', x: h.Player.x, y: 0, hp: 50, maxHp: 50 }); beat(h, a, b);
    a.World.structures.byId('s1').hp -= 10; b.World.structures.byId('s1').hp -= 15; beat(h, a, b);
    for (const g of [h, a, b]) assert.equal(g.World.structures.byId('s1').hp, 25);
});

test('only one gets what lies there', () => {
    h.World.groundItems.push({ id: 'i1', x: h.Player.x, y: 0, item: { ...h.Inventory.ITEMS.rock, count: 1 } }); beat(h, a, b);
    let got = 0;
    const ea = a.World.groundItems.byId('i1'), eb = b.World.groundItems.byId('i1');
    a.Network.take(a.World.groundItems, ea, () => got++); b.Network.take(b.World.groundItems, eb, () => got++);
    beat(h, a, b);
    assert.equal(got, 1);
    assert.equal(h.World.groundItems.byId('i1'), undefined);
});

test('a chest in use is not opened', () => {
    h.World.chests.push({ id: 'c1', x: h.Player.x, y: 0, inventory: Array(40).fill(null) }); beat(h, a, b);
    a.ChestUI.open(a.World.chests.byId('c1')); beat(h, a, b);
    b.ChestUI.open(b.World.chests.byId('c1'));
    assert.ok(a.ChestUI.isOpen && !b.ChestUI.isOpen);
    a.ChestUI.isOpen = false;
});

test('a slow line gets less often what has changed, and none is lost', () => {
    lb.waiting = 1e6;
    for (let i = 0; i < 5; i++) { h.World.structures.byId('s1').hp--; beat(h); }
    h.World.chests.remove(h.World.chests.byId('c1')); beat(h);
    assert.equal(b.World.structures.byId('s1').hp, 25);
    lb.waiting = 0; beat(h);
    assert.equal(b.World.structures.byId('s1').hp, 20);
    assert.equal(b.World.chests.byId('c1'), undefined);
});

test('what makes no sense is refused', () => {
    const hear = m => h.Network.hear(la, JSON.parse(m)), { World, SpatialSyncDB } = h, n = World.chests.length, money = { id: 'money' };
    hear('{"t":"add","c":"chests","entity":{"id":"x1","x":null,"inventory":[]}}');
    hear('{"t":"add","c":"chests","entity":{"id":"x1","x":1e99,"inventory":[]}}');
    hear('{"t":"add","c":"chests","entity":{"id":"__proto__","x":5,"inventory":[]}}');
    hear('{"t":"add","c":"chests","entity":{"id":"x1","x":5}}');
    hear('{"t":"add","c":"__proto__","entity":{"id":"x1","x":5}}');
    hear('{"t":"remove","c":"constructor","id":"name"}');
    hear('{"t":"patch","p":[["__proto__","x",{"a":1}],null,["structures","s1",{"x":"5","kind":"door","id":"s2","hp":{"by":1e99},"__proto__":{"q":1}}]]}');
    hear('{"t":"patch"}'); hear('{"t":"input"}'); hear('{"t":"input","players":[null]}'); hear('{"t":"fx"}'); hear('{"t":"tell"}'); hear('{"t":"add"}'); hear('{"t":"remove","c":"chests","id":{}}');
    assert.equal(World.chests.length, n);
    const s = World.structures.byId('s1');
    assert.equal(s.kind, 'wall'); assert.equal(s.hp, 50); assert.equal(typeof s.x, 'number'); assert.equal(s.q, undefined);
    for (const p of SpatialSyncDB.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    // Things are what they are here
    const i = h.Guard.item({ id: 'rock', count: 1e9, name: 'x', damage: 1e9 });
    assert.equal(i.name, h.Inventory.ITEMS.rock.name); assert.ok(i.count <= (i.maxStack || 1)); assert.equal(i.damage, h.Inventory.ITEMS.rock.damage);
    assert.equal(h.Guard.item({ id: 'constructor' }), null);
    assert.equal(h.Guard.text('a\u202eb\n<c>' + 'x'.repeat(50), 12), 'ab<c>xxxxxxx');
});

test('who comes back has the same place, colour and things', () => {
    const look = h.SpatialSyncDB.players.byId('g1').look, x = a.Player.x;
    a.Inventory.give({ ...a.Inventory.ITEMS.rock, count: 3 });
    const n = a.Inventory.countItem('rock');
    h.Network.goodbye(la);
    assert.equal(h.SpatialSyncDB.players.byId('g1'), undefined);
    a.Network.waiting = true;
    connect(h, a); beat(h, a, b);
    assert.equal(a.Network.myId, 'g1');
    assert.equal(a.Inventory.countItem('rock'), n); assert.equal(a.Player.x, x);
    assert.equal(h.SpatialSyncDB.players.byId('g1').look, look);
    a.Save.guest();
    assert.equal(a.Save.guestRead(a.World.seed).seats[0].x, x);
});

test('codes, old links and messages in pieces', () => {
    const { Network, Room } = h;
    assert.equal(Network.codeIn(' ab-cde '), 'ABCDE');
    assert.equal(Network.codeIn('https://x.y/icefishing/?lobby=ABCDE#q'), 'ABCDE');
    assert.equal(Network.codeIn('3f2a0c11-1111-4222-8333-123456789abc'), '');
    assert.ok(Room.valid('ABCDE') && !Room.valid('ABCD1') && !Room.valid('ABCD'));
});

test('the others glide to where they are said to be', () => {
    const e = { x: 0, y: 0 }, { Smooth } = h;
    Smooth.step(e, 0); e.x = 20; Smooth.step(e, 66); Smooth.step(e, 100);
    assert.ok(Smooth.x(e) > 0 && Smooth.x(e) < 20);
    Smooth.step(e, 300); assert.equal(Smooth.x(e), 20);
    e.x = 5000; Smooth.step(e, 360); assert.equal(Smooth.x(e), 5000);
});

test('dawn comes once, even if the clock of the host is a little behind', () => {
    const { Survival } = a;
    let n = 0;
    Survival.dawn = () => n++;
    Survival.setClock({ timeOfDay: .199 }, true);
    for (let i = 0; i < 40; i++) { Survival.update(.05); if (i % 10 === 9) Survival.setClock({ timeOfDay: i < 15 ? .1995 : .201 }); }
    for (let i = 0; i < 200; i++) Survival.update(.05);
    assert.equal(n, 1);
});

test('who gets out of a tunnel by any way can use what is above, guest and host', () => {
    h.World.structures.remove(h.World.structures.byId('s1')); beat(h, a, b); // No real kind of wall
    for (const g of [a, h]) {
        const { Player, World } = g, x = World.originX();
        for (const up of [0, 30]) {
            Player.init(x);
            Player.enter({ worldX: x, surfaceY: World.getSurfaceY(x), name: 'Mine', level: 0 });
            g.Game.updateSeat(g.Seats.cur, .03);
            assert.ok(Player.under);
            // A jump off the ladder ends above the ground or on it
            Player.climbing = false; Player.y = World.getSurfaceY(x) + up; Player.vy = up;
            for (let i = 0; i < 40; i++) g.Game.updateSeat(g.Seats.cur, .03);
            assert.equal(Player.under, false); assert.ok(Player.grounded);
            Player.x = World.buildings.byId('b_shop').x; Player.y = World.getSurfaceY(Player.x);
            g.Game.updateSeat(g.Seats.cur, .03);
            assert.match(g.Actions.near.text, /Fishing Shop/);
        }
    }
});

test('who is far away hears what is built in the town', () => {
    const x = a.Player.x;
    a.Player.x += 9000; beat(h, a, b);
    h.World.buildings.byId('b_inn').state = 'done'; beat(h, a, b);
    assert.equal(a.World.buildings.byId('b_inn').state, 'done');
    a.Player.x = x; beat(h, a, b);
});

test('how hard it is belongs to the host, and everyone has it', () => {
    h.Difficulty.change({ foe: 300 }); beat(h, a, b);
    assert.equal(a.Difficulty.of('foe'), 3); assert.equal(a.Difficulty.preset(), 'CUSTOM');
    a.Difficulty.change({ foe: 25 }); a.World.story[0].foe = 25; a.World.story[0].phase = 'mine'; beat(h, a, b);
    assert.equal(h.Difficulty.of('foe'), 3); assert.equal(h.Story.phase, 'town');
    a.World.story[0].foe = 300; a.World.story[0].phase = 'town';
    h.Difficulty.change(h.Difficulty.PRESETS.NORMAL); beat(h, a, b);
    assert.equal(b.Difficulty.preset(), 'NORMAL');
});

test('a guest can hire helpers, and two who buy at once both count', () => {
    a.Story.s.help = true; beat(h, a, b); assert.equal(h.Story.s.help, true); assert.equal(b.Story.s.help, true);
    h.Story.s.help = false; beat(h, a, b);
    const n = h.World.stock.byId('st_shop').c_bait;
    a.World.stock.byId('st_shop').c_bait -= 1; b.World.stock.byId('st_shop').c_bait -= 1; beat(h, a, b);
    for (const g of [h, a, b]) assert.equal(g.World.stock.byId('st_shop').c_bait, n - 2);
});

test('everyone has to be at the Beacon', () => {
    const at = h.Town.get('beacon');
    for (const g of [h, a, b]) Object.assign(g.Player, { x: at.x, y: at.y, under: false });
    beat(h, a, b);
    assert.deepEqual({ ...a.Moons.people(a.Town.get('beacon')) }, { all: 3, here: 3 });
    b.Player.x += 3000; beat(h, a, b);
    assert.deepEqual({ ...a.Moons.people(a.Town.get('beacon')) }, { all: 3, here: 2 });
});

test('all are thrown out to the same camp, and find those who are left', () => {
    for (const g of [h, a, b]) Object.assign(g.Player, { x: g.World.originX(), under: false });
    h.Town.get('beacon').level = 2; h.Town.dawn(); beat(h, a, b);
    for (const g of [h, a, b]) { g.Story.update(); assert.equal(g.Story.phase, 'exile'); assert.ok(Math.abs(g.Player.x - h.Story.s.campX) < 100); assert.equal(g.Town.get('beacon').x, h.Town.get('beacon').x); }
    a.Player.x = a.World.originX(); a.Story.update();
    assert.ok(Math.abs(a.Player.x - h.Story.s.campX) < 100);
    h.Town.get('beacon').level = 3; h.Story.ruin(); beat(h, a, b);
    for (const g of [a, b]) { assert.ok(g.Survival.isDark); assert.equal(g.World.gates.length, 0); assert.equal(g.Town.get('shop').state, 'ruin'); }
    const d = a.Dungeons.dungeons.find(d => d.home), f = d.floors[1];
    Object.assign(a.Player, { x: d.worldX + f.from * 240, y: f.y + 2, under: true }); beat(h, a, b); h.Story.update(); beat(h, a, b);
    for (const g of [h, a, b]) { assert.equal(g.Story.phase, 'mine'); assert.ok(g.Town.get('m_hall')); assert.equal(g.Story.home().y, f.y); }
});

test('who joins late begins where the others live', () => {
    const c = game(7, true); connect(h, c, 'Dee', 'V'); beat(h, a, b, c);
    assert.equal(c.Story.phase, 'mine');
    assert.ok(c.Player.under && Math.abs(c.Player.x - h.Story.s.mineX) < 100);
});

test('light does not scare through the ground', () => {
    const x = h.World.originX() + 9000, y = h.World.groundY(x), n = { x, y, type: 'zombie', under: false };
    h.World.torches.push({ id: 'deep', x: x + 20, y: y - 130, lit: true, fuel: 9 });
    const was = h.World.campfires.near(x - 300, x + 300); for (const f of was) h.World.campfires.remove(f);
    assert.equal(h.NPCs.fear(n, false, null, 999), 0);
    h.World.torches.push({ id: 'high', x: x + 20, y: y + 30, lit: true, fuel: 9 });
    assert.equal(h.NPCs.fear(n, false, null, 999), -1);
    assert.equal(h.NPCs.fear({ ...n, y: y - 150, under: true }, false, null, 999), -1);
});

test('only zombies walk above on a common night, and the camp is on firm ground outside', () => {
    for (const m of h.Moons.LIST) assert.ok(!m.comes.includes('frost_slime'));
    for (const side of [1, -1]) {
        const c = Math.round(h.Story.spot(side) / 40);
        assert.equal(h.World.columns[c].type, 'ground');
        assert.ok(Math.abs(c * 40 - h.World.originX()) > (h.World.TOWN + 30) * 40);
    }
});

test('work that can not be done makes room, and the mine has work of its own', () => {
    const Q = h.Quests, n = Q.LIST.findIndex(q => q.what === 'town'), m = Q.LIST.findIndex(q => q.what === 'smoked_fish');
    assert.equal(h.Story.phase, 'mine');
    for (const q of [...h.World.quests]) h.World.quests.remove(q);
    h.World.quests.push({ id: 'qa', i: 0, level: 2, n, need: 1, done: 0, pay: 5 });
    h.World.quests.push({ id: 'qb', i: 1, level: 2, n: m, need: 1, done: 0, pay: 5 });
    h.World.quests.push({ id: 'qc', i: 2, level: 2, n: 0, need: 3, done: 1, pay: 5 });
    for (const b of h.World.buildings) if (b.state === 'plot') b.state = 'done';
    Q.tend(); beat(h, a, b);
    assert.deepEqual([...a.World.quests].map(q => q.i).sort(), [0, 1, 2]);
    assert.ok(![...a.World.quests].some(q => q.n === n || q.n === m));
    assert.ok(a.World.quests.byId('qc'));
    for (let i = 0; i < 40; i++) { h.World.quests.remove(h.World.quests.byId([...h.World.quests].find(q => q.i === 0).id)); Q.add(0, i); const q = [...h.World.quests].find(q => q.i === 0); assert.ok(Q.possible(Q.LIST[q.n])); }
    for (let i = 0; i < 60; i++) h.Town.rumour();
});

test('who comes for the town fears any fire on a common night, but no lamp', () => {
    const x = h.World.originX() + 14000, y = h.World.groundY(x), n = { x, y, type: 'zombie', under: false, raid: true };
    for (const f of h.World.campfires.near(x - 300, x + 300)) h.World.campfires.remove(f);
    h.World.torches.push({ id: 'gt', x: x + 20, y: y + 30, lit: true, fuel: 9 });
    assert.equal(h.NPCs.fear(n, false, null, 999), 0);
    h.World.campfires.push({ id: 'gf', x: x + 20, y, lit: true, fuel: 9 });
    assert.equal(h.NPCs.fear(n, false, null, 999), -1);
    assert.equal(h.NPCs.fear(n, true, null, 999), 0);
});
