// node --test icefishing/tests/dungeons.test.mjs (SEED=5 for another world, PLUS=1 as it is after the last gate, ONLY=3 for one of them)
// Goes through dungeons on foot: every key, lever, door, ladder and boss has to be reachable.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../', import.meta.url), html = fs.readFileSync(new URL('index.html', dir), 'utf8');
const files = [...html.matchAll(/<script src="([a-z_]+\.js)"/g)].map(m => m[1]);

function game(seed) {
    // A page where nothing is drawn
    const any = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : (t[k] = any()), set: (t, k, v) => { t[k] = v; return true; }, apply: () => any(), construct: () => any() });
    const win = { console, performance, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, URLSearchParams, location: { search: '', pathname: '/' }, navigator: { getGamepads: () => [] }, localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, document: any(), Image: any(), addEventListener() { }, requestAnimationFrame() { }, cancelAnimationFrame() { }, innerWidth: 1280, innerHeight: 720 };
    win.window = win.self = win.globalThis = win;
    const ctx = vm.createContext(win);
    vm.runInContext(files.map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n;\n') + `
    ;Game.canvas = { width: 1280, height: 720, style: {} }; Game.resize = () => Seats.arrange(); Menu.open = null; Sound.play = Sound.hold = () => {};
    World.generate_ = World.generate; World.generate = () => World.generate_(${seed});
    Network.isHost = true; Network.myId = 'solo'; Game.startNewGame(${+process.env.PLUS ? `{ seed: ${seed}, plus: ${+process.env.PLUS}, seats: [] }` : ''}); Story.update = () => {}; // The town does not fall here
    this.api = { Story, Game, Caves, Dungeons, Town, World, Voxels, Seats, NPCs, SpatialSyncDB, get Player() { return Player; }, get Inventory() { return Inventory; }, get Actions() { return Actions; }, get ChestUI() { return ChestUI; } };`, ctx, { filename: 'game' });
    return ctx.api;
}

// Plays with keys, as a person would
function bot(g) {
    const s = g.Seats.list[0], P = () => g.Player;
    let time = 0;
    const step = (axis, keys = {}, just = {}) => {
        s.axis = axis; s.keys = keys; s.keysJustPressed = just;
        g.Player.stats = { health: 100, warmth: 100, hunger: 100, thirst: 100, sleep: 100 };
        g.Game.update(1 / 60);
        // Fights are won here: this is about the way
        for (const n of [...g.NPCs.entities]) if (Math.abs(n.x - P().x) < 90 && Math.abs(n.y - P().y) < 60) g.NPCs.hurt(n, 9999, 1, false);
        time += 1 / 60;
    };
    const walk = (x, limit = 12, near = 5) => {
        const end = time + limit;
        let last = P().x, still = 0;
        while (Math.abs(P().x - x) > near) {
            if (time > end) return false;
            still = Math.abs(P().x - last) < .3 ? still + 1 : 0; last = P().x;
            // Over holes one has to jump
            const p = P(), way = Math.sign(x - p.x), hole = p.grounded && Math.abs(x - p.x) > 20 && g.Caves.floorBelow(p.x + way * 14, p.y + 4, 40) === null && !g.Caves.ladderAt(p.x + way * 14, p.y - 6);
            step(way, {}, hole || still > 8 && still % 12 === 0 ? { Space: true } : {});
        }
        for (let i = 0; i < 15; i++) step(0);
        return true;
    };
    // To a place on a floor. Who falls through a hole climbs up again.
    const go = (d, to, y) => {
        const act = text => { const o = g.Actions.list().find(o => text.test(o.text)); if (o) { o.act(false); step(0); } };
        for (let i = 0; i < 6; i++) {
            const x = typeof to === 'function' ? to() : to;
            const level = () => d.floors.find(f => Math.abs(f.y - P().y) < 12);
            if (level()?.y === y) { if (walk(x) && level()?.y === y) return true; act(/^Open the door/); }
            for (let n = 0; n < 90; n++) step(0);
            for (let n = 0; n < 5 && level() && level().y < y; n++) {
                const s = d.shafts.find(s => s.ladder && s.bottom === level().y);
                if (!walk(s.x)) break;
                if (!climb('KeyW', () => !P().climbing && P().y > s.top - 3)) break;
            }
        }
        return false;
    };
    const act = text => { const o = g.Actions.list().find(o => text.test(o.text)); if (o) { o.act(false); step(0); } return !!o; };
    const climb = (key, until, limit = 15) => { const end = time + limit; while (!until()) { if (time > end) return false; step(0, { [key]: true }); } for (let i = 0; i < 20; i++) step(0); return true; };
    return { step, go, walk, act, climb, P };
}

// Down to the end and up again. Gives what went wrong, or null.
function complete(g, d) {
    const b = bot(g), P = b.P, state = () => `at room ${Math.round((P().x - d.worldX) / 240)} y ${Math.round(P().y)}`;
    g.Game.closeMenus(); g.Inventory.init(); g.Story.s.stage = d.hold === undefined ? 0 : d.hold + 1;
    Object.assign(g.Player, { under: false, climbing: false, isDead: false, ride: null, x: d.worldX, y: d.surfaceY, vx: 0, vy: 0, grounded: true });
    b.step(0);
    if (!b.act(/^Go down/)) return 'no way in';
    if (!b.climb('KeyS', () => P().grounded && !P().climbing && Math.abs(P().y - d.floors[0].y) < 6)) return 'first ladder ' + state();
    for (const fl of d.floors) {
        // What is on this side of the door first, then the rest
        // First the seal of the moon, if there is one
        const doors = d.doors.filter(o => o.f === fl.f).sort((x, y) => (y.kind === 'beacon') - (x.kind === 'beacon')), way = Math.sign(fl.end - fl.from), rooms = d.rooms.filter(r => r.f === fl.f), been = new Set();
        const beyond = (r, door) => (r.c - door.end) * way >= 0;
        const visit = r => {
            // In a trap one stays until it is over
            if (!b.go(d, r.x, r.y)) return `walk to ${r.kind} ${r.c} on floor ${fl.f}, ${state()}`;
            for (let i = 0; i < 40; i++) b.step(0);
            for (const o of [...g.World.props.near(r.x0, r.x1)].filter(o => o.kind === 'lever' && Math.abs(o.y - r.y) < 5 && !o.on)) { if (!b.go(d, o.x, r.y)) return 'walk to lever ' + state(); if (!b.act(/lever/)) return 'lever ' + state(); }
            for (const o of [...g.World.chests.near(r.x0, r.x1)].filter(o => Math.abs(o.y - r.y) < 5)) {
                if (!b.go(d, o.x, r.y)) return 'walk to chest ' + state();
                g.ChestUI.open(o); g.ChestUI.takeAll(); g.Game.closeMenus();
                // Only what matters is carried on
                const keep = [...g.Inventory.bag, ...g.Inventory.hotbar].filter(i => i && (i.id === 'key' || i.id === 'relic'));
                const more = o.inventory.filter(i => i && (i.id === 'key' || i.id === 'relic'));
                g.Inventory.init(); for (const i of [...keep, ...more]) g.Inventory.addItem(i.id, i.count || 1);
                o.inventory = o.inventory.map(i => null);
            }
            return null;
        };
        const order = l => l.sort((x, y) => Math.abs(x.x - P().x) - Math.abs(y.x - P().x)); // The nearest first, so that every trap is met alone
        for (const door of doors) {
            for (const r of order(rooms.filter(r => !beyond(r, door) && !been.has(r)))) { been.add(r); const e = visit(r); if (e) return e; }
            const o = g.World.props.near(door.x - 1, door.x + 1).find(p => p.door === door.id);
            // From behind it opens by itself, for those who fell down and came up there
            const side = () => (P().x - door.x) * way > 0 ? 1 : -1;
            if (door.kind === 'beacon') {
                const at = () => b.go(d, door.x - way * 24, fl.y) && b.act(/seal/i);
                if (!at() || o.open) return `the seal on floor ${fl.f} did not hold ` + state();
                g.Story.s.stage = door.need;
                if (!at() || !o.open) return `the seal on floor ${fl.f} does not break ` + state();
            }
            if (!o.open && (door.kind === 'key' || side() > 0)) { if (!b.go(d, () => door.x + way * side() * 24, fl.y)) return 'walk to door ' + state(); if (!b.act(/Unlock|Open the door/)) return 'no door ' + state(); }
            if (!o.open) return `door ${door.kind} stays shut on floor ${fl.f}`;
        }
        for (const r of order(rooms.filter(r => !been.has(r)))) { const e = visit(r); if (e) return e; }
        const next = d.shafts.find(s => s.ladder && s.top === fl.y);
        if (fl.f < d.floors.length - 1) {
            if (!next) return 'no ladder down from floor ' + fl.f;
            if (!b.go(d, next.x, fl.y)) return 'walk to ladder ' + state();
            if (!b.climb('KeyS', () => P().grounded && !P().climbing && Math.abs(P().y - next.bottom) < 6)) return 'down the ladder ' + state();
        }
    }
    if (d.rooms.some(r => r.kind === 'boss')) {
        for (const p of d.parts) if (!g.Dungeons.state(d, p).cleared) return `boss ${p.k} lives`;
        if (d.hold === undefined && d.parts.length < 2) return 'nothing sealed';
        if (!g.Inventory.hasItem('relic')) return 'no relic';
    }
    // Up again
    for (const s of d.shafts.filter(s => s.ladder).reverse()) {
        if (!b.go(d, s.x, s.bottom)) return 'walk back ' + state();
        if (!b.climb('KeyW', () => !P().under || !P().climbing && P().y > s.top - 3)) return 'up the ladder ' + state();
    }
    return P().under ? 'not out ' + state() : null;
}

for (const seed of process.env.SEED ? [+process.env.SEED] : [1234]) test(`all dungeons of the world ${seed} can be completed`, () => {
    const g = game(seed), wrong = [], kinds = {};
    let bosses = 0;
    for (const d of g.Dungeons.dungeons) {
        if (process.env.ONLY && d.idx !== +process.env.ONLY) continue;
        kinds[d.theme] = (kinds[d.theme] || 0) + 1;
        if (d.rooms.some(r => r.kind === 'boss')) bosses++;
        const e = complete(g, d);
        if (e) wrong.push(`${d.id} ${d.theme} level ${d.level.toFixed(1)}: ${e}`);
    }
    console.log(seed, g.Dungeons.dungeons.length, 'dungeons', JSON.stringify(kinds), bosses, 'bosses');
    assert.deepEqual(wrong, []);
    assert.ok(process.env.ONLY || bosses >= 8, 'only ' + bosses + ' bosses');
});
