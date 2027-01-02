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
    this.api = { Climate, Creative, Lighting, Assets, Build, Crafting, Quests, Story, Town, Moons, Shop, Difficulty, Dungeons, NPCs, Player_: null, Game, World, Vehicles, Guard, Seats, Network, Room, Smooth, Save, Survival, SpatialSyncDB, Voxels, Touch, qr, get Player() { return Player; }, get Actions() { return Actions; }, get Inventory() { return Inventory; }, get ChestUI() { return ChestUI; }, get Board() { return Board; } };`, ctx, { filename: 'game' });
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
const beat = (h, ...gs) => { h.Game.players(); for (let i = 0; i < 3; i++) { t += 100; for (const g of gs) g.Network.tick(t); h.Network.tick(t); } };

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

test('on the way down and up again the weather and the cold change little by little', () => {
    const g = h, { Player, Survival, Seats } = g, d = g.Dungeons.dungeons.find(d => d.home), s = Seats.cur, was = Survival.clock();
    Survival.setClock({ timeOfDay: .5, stormActive: true, stormIntensity: 1, stormTimer: 99 }, true);
    Player.init(d.worldX + 30); Player.godMode = true;
    const step = keys => { s.keys = keys; s.axis = 0; g.Game.updateSeat(s, 1 / 60); Survival.air(s, 1 / 60); return [s.open, Player.feelsLikeTemp, Player.x + (s.slide || 0)]; };
    let last = null, low = 1;
    const all = (keys, n, until) => { for (let i = 0; i < n && !until(); i++) { const now = step(keys); if (last) { assert.ok(Math.abs(now[0] - last[0]) < .08, 'open'); assert.ok(Math.abs(now[1] - last[1]) < 2, 'cold'); } last = now; low = Math.min(low, now[0]); } };
    all({}, 60, () => false); assert.equal(Math.round(s.open * 100), 100);
    const x = Player.x; Player.enter(d); assert.ok(Math.abs(Player.x + s.slide - x) < 1);
    all({ KeyS: true }, 400, () => Player.grounded && !Player.climbing); all({}, 90, () => false); assert.ok(low < .01);
    all({ KeyW: true }, 600, () => !Player.under); all({}, 90, () => false);
    assert.ok(!Player.under && s.open > .98);
    s.keys = {}; s.slide = 0; Player.godMode = false; Survival.setClock(was, true);
});

test('the ray traced light can be turned off in creative mode only', () => {
    const { Creative, Lighting, World, Game } = h, s = World.story[0], was = [s.creative, Lighting.gl, Lighting._fallback, Lighting.level];
    Lighting.gl = {}; s.creative = false; Creative.init();
    Creative.act('rays'); for (let i = 0; i < 9; i++) Lighting.slower();
    assert.ok(!Lighting._fallback && Creative.draws('rays'));
    s.creative = true;
    Creative.act('rays'); assert.ok(Lighting._fallback);
    Creative.act('rays'); assert.ok(!Lighting._fallback);
    Creative.act('rays'); s.creative = false; Creative.init(); assert.ok(!Lighting._fallback);
    [s.creative, Lighting.gl, Lighting._fallback, Lighting.level] = was;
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

test('the Beacon is fed by anyone, burns down, and its shield stops monsters', () => {
    const { Story, NPCs } = h, o = h.World.originX();
    h.Story.s.power = 50; beat(h, a, b);
    a.Inventory.init(); a.Inventory.addItem('iron', 5); a.Story.feed('iron', 5); beat(h, a, b);
    for (const g of [h, a, b]) assert.equal(g.Story.s.power, 70);
    assert.equal(a.Inventory.countItem('iron'), 0);
    for (let i = 0; i < 400; i++) Story.update(.05);
    assert.ok(Story.s.power < 70 && Story.s.power > 55);
    assert.ok(Story.drain(6) > Story.drain(1) * 3);
    // From the right it comes as far as the shield, and wears it down
    const x = o + Story.edge() + 30, n = NPCs.spawn('zombie', x, h.World.getSurfaceY(x), { raid: true }), was = Story.s.power;
    for (let i = 0; i < 200; i++) { n._cool = 9; h.Survival.time += .05; NPCs.move(n, NPCs.KINDS[n.type], -60, .05); }
    assert.ok(!Story.within(n.x)); assert.ok(Story.s.power < was);
    NPCs.entities.remove(n);
});

test('when it goes out the town falls, and who crosses the gates gets far west, with the vehicle', () => {
    for (const g of [h, a, b]) Object.assign(g.Player, { x: g.World.originX(), under: false });
    beat(h, a, b);
    h.Story.s.power = 0; h.Story.update(.05); beat(h, a, b);
    for (const g of [h, a, b]) { assert.equal(g.Story.phase, 'fall'); assert.equal(g.World.gates.length, 0); assert.equal(g.Town.get('shop').state, 'ruin'); assert.equal(g.Moons.stage(), 1); g.Story.update(.05); assert.ok(Math.abs(g.Player.x - g.World.originX()) < 200); }
    const camp = h.Climate.CAMP * 40, out = h.World.originX() - h.Story.edge() - 50;
    const v = h.World.vehicles.push({ kind: 'snowmobile', x: out, y: 0, vx: 0, vy: 0, facing: 1, fuel: 50, riders: [] }); beat(h, a, b);
    a.Player.x = out; a.Vehicles.enter(a.World.vehicles.byId(v.id)); a.Story.update(.05); beat(h, a, b);
    assert.ok(Math.abs(a.Player.x - camp) < 500); assert.ok(Math.abs(h.World.vehicles.byId(v.id).x - camp) < 500);
    a.Vehicles.leave();
    for (const g of [h, b]) { g.Player.x = out; g.Story.update(.05); assert.ok(Math.abs(g.Player.x - camp) < 200); }
    beat(h, a, b);
    for (let i = 0; i < 40; i++) h.Story.update(.05);
    beat(h, a, b);
    for (const g of [h, a, b]) { assert.equal(g.Story.phase, 'road'); g.Story.update(.05); assert.match(g.Moons.goal(), /east/); }
    // Once in the west, one is not thrown back there again
    a.Player.x = a.World.originX() - 9000; a.Story.update(.05); assert.equal(a.Player.x, a.World.originX() - 9000);
});

test('who is lost is found by one, and the camp one has reached is where one wakes up', () => {
    const p = a.World.people[0], n = h.World.people.length;
    a.Player.x = p.x; beat(h, a, b);
    a.Story.save(p); b.Story.save(b.World.people.byId(p.id)); beat(h, a, b);
    for (const g of [h, a, b]) { assert.equal(g.World.people.length, n - 1); assert.equal(g.Story.s.saved, 1); }
    a.Player.x = h.Story.camps[2].x; beat(h, a, b); h.Game.tick = 20; h.Story.update(.05); beat(h, a, b);
    assert.ok(a.Story.s.reach & 4); assert.equal(a.Story.home().name, 'WESTERN POST');
});

test('in the mine below the lost town people live on several floors', () => {
    const d = a.Dungeons.dungeons.find(d => d.home), f = d.floors[0];
    Object.assign(a.Player, { x: d.worldX, y: f.y + 2, under: true }); beat(h, a, b); h.Game.tick = 20; h.Story.update(.05); beat(h, a, b);
    for (const g of [h, a, b]) {
        assert.equal(g.Story.phase, 'mine');
        const l = [...g.World.buildings].filter(b => b.under);
        assert.equal(l.length, Object.values(g.Town.KINDS).filter(k => k.under).length);
        assert.ok(new Set(l.map(b => b.y)).size >= 3);
        // Each in a room of its own, with air up to its roof and no ladder in front
        for (const b of l) { const k = g.Town.KINDS[b.kind]; for (const x of [-k.w / 2 + 4, 0, k.w / 2 - 4]) assert.ok(!g.Voxels.solidAt(b.x + x, b.y + k.h - 4), b.kind); assert.ok(!d.shafts.some(s => s.ladder && Math.abs(s.x - b.x) < k.w / 2 && s.bottom <= b.y && s.top >= b.y)); }
        assert.ok(Math.abs(g.Story.camp(3).y - f.y) < 3);
    }
    for (const r of d.rooms) assert.ok(r.h < 130);
});

test('each stronghold opens with the moon before it, and its boss brings the next', () => {
    const { Dungeons, Story, Moons, NPCs } = h, holds = Dungeons.dungeons.filter(d => d.hold !== undefined).sort((x, y) => x.hold - y.hold);
    assert.equal(holds.length, 4);
    for (const d of holds) {
        assert.equal(Dungeons.shut(d), false);
        if (holds[d.hold + 1]) assert.equal(Dungeons.shut(holds[d.hold + 1]), true);
        const r = d.rooms.find(r => r.kind === 'boss'), stage = Moons.stage(), saved = Story.s.saved;
        NPCs.entities.filter(n => n.room === r.id).forEach(n => NPCs.entities.remove(n));
        Dungeons.people(d, r);
        const n = NPCs.entities.find(n => n.room === r.id);
        assert.ok(NPCs.KINDS[n.type].boss);
        n.hp = 0; Dungeons.slain(n); NPCs.entities.remove(n);
        assert.equal(Moons.stage(), Math.min(4, stage + 1)); assert.equal(Story.s.saved, saved + 1);
    }
    assert.ok(Story.s.won && h.World.buildings.some(b => b.kind === 'portal'));
    beat(h, a, b); assert.ok(b.Story.s.won);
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

test('above the ground only animals and the dead walk, each where it belongs', () => {
    const { NPCs, Climate, World } = h, T = 40;
    for (const m of h.Moons.LIST) for (const k of [...m.comes, m.champion]) assert.ok(['zombie', 'wolf', 'polar_bear'].includes(k));
    assert.equal(NPCs.local('zombie', 200 * T), 'zombie_desert'); assert.equal(NPCs.local('zombie', 4800 * T), 'zombie_frozen');
    assert.equal(NPCs.local('polar_bear', 700 * T), 'brown_bear'); assert.equal(NPCs.local('polar_bear', 2200 * T), 'polar_bear');
    const boss = c => h.Dungeons.dungeons.find(d => d.worldX === c * T).boss;
    assert.deepEqual([boss(Climate.FORT + 42), boss(Climate.HOLDS[0]), boss(Climate.HOLDS[3])], ['sand_dragon', 'snow_dragon', 'ice_dragon']);
});

test('warm and bright in the west, colder and darker all the way east', () => {
    const { Climate } = h;
    let last = 99, night = 0;
    for (let c = 0; c < 5000; c += 50) { const w = Climate.warm(c * 40), n = Climate.night(c * 40); assert.ok(w <= last && n >= night); last = w; night = n; }
    assert.ok(Climate.dark(.75, 4900 * 40) && !Climate.dark(.85, 100 * 40));
    for (const [c, t] of [[100, 'SAND'], [700, 'GRASS'], [2500, 'SNOW'], [4900, 'SNOW']]) assert.equal(h.Voxels.top(c), h.Voxels[t]);
    // One gets from one end to the other
    for (let c = 2; c < 4990; c++) assert.ok(!h.World.isOpenWater(c * 40) || c > Climate.TOWN, 'open water at ' + c);
});

test('work that can not be done makes room, and the mine has work of its own', () => {
    const Q = h.Quests, n = Q.LIST.findIndex(q => q.what === 'town' && q.kind === 'build'), m = Q.LIST.findIndex(q => q.what === 'smoked_fish');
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

test('behind the last gate a harder world begins, and all keep what they have', () => {
    h.Creative.flags = {};
    for (const g of [h, a]) { g.Inventory.init(); g.Inventory.addItem('gem', 7); }
    h.World.vehicles.push({ kind: 'snowcat', x: 5000, y: 0, vx: 0, vy: 0, facing: 1, fuel: 50, riders: ['solo'], inventory: [h.Inventory.createItem('relic', 2)] });
    const seed = h.World.seed, strong = h.Dungeons.dungeons.length;
    h.Game.startNewGame({ seed: 99, plus: 1, seats: h.Save.seats().map(s => ({ ...s, dead: true })), vehicles: [...h.World.vehicles].map(v => h.SpatialSyncDB.plain(v)), creative: true, world: null }); beat(h, a, b);
    assert.notEqual(h.World.seed, seed);
    for (const g of [h, a, b]) {
        assert.equal(g.World.seed, 99); assert.equal(g.World.plus, 1); assert.equal(g.Story.phase, 'road'); assert.equal(g.Moons.stage(), 6);
        assert.ok(Math.abs(g.Player.x / 40 - g.Climate.FORT) < 20, 'at the very left');
        assert.equal(g.World.gates.length, 0);
        assert.ok(g.World.vehicles.some(v => v.kind === 'snowcat' && v.inventory[0].id === 'relic' && !v.riders.length));
    }
    for (const g of [h, a]) assert.equal(g.Inventory.countItem('gem'), 7);
    assert.ok(h.Dungeons.monsters(h.Dungeons.dungeons.find(d => d.theme === 'grove' || d.level < 1 && !d.home), 0).some(t => /whelp/.test(t)));
    h.Game.update(.03); a.Game.update(.03);
});

test('creative: things without end, and cheats for the world only from the host', () => {
    assert.ok(a.Creative.on && h.Creative.on);
    a.Creative.act('endless'); a.Inventory.init();
    assert.ok(a.Inventory.payCost({ gem: 500 }) && a.Inventory.hasItem('hammer'));
    a.Creative.act('endless'); assert.ok(!a.Inventory.hasItem('gem'));
    for (const k in h.Creative.LAYERS) { h.Creative.act(k); assert.ok(!h.Creative.draws(k), k); h.Creative.act(k); assert.ok(h.Creative.draws(k), k); }
    h.Creative.act('weather', '1'); beat(h, a, b); assert.ok(a.Survival.stormActive && a.Survival.stormIntensity === 1);
    h.Creative.act('weather', '0'); beat(h, a, b); assert.ok(!a.Survival.stormActive);
    h.Creative.act('falls', 'sand'); assert.equal(h.Survival.falls(h.Player.x), 'sand'); h.Creative.act('falls', '');
    const { stage } = a.Story.s;
    a.Creative.act('stage'); a.Creative.act('time', .5); beat(h, a, b); assert.equal(h.Story.s.stage, stage);
    for (const [, l] of Object.entries(h.Creative.groups())) for (const [what, arg] of l) if (what !== 'plus') { h.Creative.act(what, String(arg)); h.Game.update(.03); }
    beat(h, a, b);
    assert.equal(a.Story.phase, 'mine'); assert.ok(a.Story.s.stage > stage);
    assert.ok(Number.isFinite(h.Player.x + h.Player.y));
    h.World.story[0].creative = false; h.Creative.flags.endless = true; assert.ok(!h.Inventory.hasItem('gem', 999));
});

test('the list of pictures to make is complete', () => {
    const list = fs.readFileSync(new URL('TEXTURES.md', dir), 'utf8');
    for (const n of h.Assets.WANTED) assert.ok(list.includes('`' + n + '.png`'), n);
    const there = new Set([...h.Assets.WANTED, ...h.Assets.PLAIN, ...Object.keys(h.Assets.FILES)]), known = n => there.has(n) || [...there].some(k => k.startsWith(n));
    for (const t in h.NPCs.KINDS) assert.ok(known(t), t);
    for (const t in h.Town.KINDS) assert.ok(known(h.Town.KINDS[t].pic || t), t);
    for (const c of [100, 210, 700, 1100, 2100, 4000]) assert.ok(known(h.Climate.tree(c * 40)), c);
    // Nothing is asked for that is there
    for (const n of h.Assets.WANTED) assert.ok(h.Assets.PLAIN.includes(n) === false, n);
});
