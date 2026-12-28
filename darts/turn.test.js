// node darts/turn.test.js [games]: plays made-up games to turn.js and counts how many turns end right.
// Everything here is invented (how often a dart is heard, seen, missed; who walks where), with wide margins around what two filmed games showed.
const Turn = require('./turn.js');

function dice(seed) { // the same games every time
    let s = seed >>> 0;
    const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1); t = (t + Math.imul(t ^ t >>> 7, t | 61)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    return { next, in: (a, b) => a + (b - a) * next(), is: (p) => next() < p };
}

// A game as a list of what happened, in ms, and what the phone made of it.
function game(seed, o = {}) {
    const r = dice(seed), ev = [], turns = [], add = (t, k, v = {}) => ev.push({ t, k, ...v });
    const skill = o.miss !== undefined ? o.miss : r.is(0.3) ? r.in(0, 0.15) : r.in(0.15, 0.85), mic = o.mic !== undefined ? o.mic : r.is(0.6), steady = o.steady !== undefined ? o.steady : r.is(0.75);
    const loud = r.in(0.25, 0.8), noise = r.in(0, 2.5), sees = r.in(0.85, 0.97), n = o.turns || 12;
    let t = r.in(3000, 9000), clear = 0;
    const visit = (at, long, x = {}) => { // somebody is in front of the board
        const to = at + long;
        add(at + 150, 'here'); add(to + 550, 'visit', { v: { from: at, to, busy: long * r.in(0.75, 1), reach: x.reach || r.in(0.12, 0.5), top: x.top || r.in(0.14, 0.7), shook: x.shook } });
        for(let k = 0; k < 2; k++) if(mic && r.is(0.3)) add(at + long * r.next(), 'thud', { s: loud * r.in(0.1, 0.8) });
        return to;
    };
    for(let i = 0; i < n; i++) {
        const turn = { board: 0, seen: 0, missed: 0, first: 0, start: t }, wall = [], stays = (to) => { if(wall.length) add(to + 600, 'things', { w: { gone: 0, left: wall.length } }); return to; };
        // Somebody comes back for a dart on the floor, or just looks, before anything has been thrown.
        if(r.is(0.06)) t = visit(t, r.in(500, 5000)) + r.in(3000, 7000);
        if(r.is(0.05)) { t += r.in(15000, 90000); if(r.is(0.6)) t = visit(t, r.in(500, 6000)) + r.in(3000, 20000); } // a break, and somebody at the board meanwhile
        const darts = r.is(0.03) ? 2 : 3;
        for(let k = 0; k < darts; k++) {
            if(!turn.first) turn.first = t;
            const miss = r.is(skill), kind = !miss ? 'board' : r.is(0.45) ? 'wall' : r.is(0.7) ? 'away' : 'bounce';
            if(mic && r.is(miss ? 0.8 : 0.92)) { add(t + 270, 'thud', { at: t, s: loud * r.in(0.6, 1.4) }); if(kind !== 'board' && r.is(0.4)) add(t + 270 + r.in(300, 800), 'thud', { at: t + 500, s: loud * r.in(0.1, 0.9) }); }
            if(r.is(kind === 'away' ? 0.15 : steady ? 0.93 : 0.4)) add(t + 330, 'flash', { at: t });
            if(kind === 'board') { turn.board++; if(r.is(sees)) { turn.seen++; add(t + r.in(400, 2300), 'dart'); if(r.is(0.6)) add(t + r.in(900, 1700), 'landed', { at: t + 300, r: r.in(20, r.is(0.2) ? 250 : 180) }); } else if(r.is(0.5)) { wall.push(1); add(t + r.in(1000, 2500), 'landed', { at: t + 300, r: 90 }); } }
            if(kind !== 'board') turn.missed++;
            if(kind === 'wall' && r.is(steady ? 0.85 : 0.5)) { wall.push(1); add(t + r.in(900, 1700), 'landed', { at: t + 300, r: r.in(180, 500) }); }
            t += r.in(1900, 5500);
            if(k < darts - 1) {
                if(r.is(0.04)) { stays(visit(t - 1500, r.in(300, 1100), { reach: r.in(0, 0.3) })); t += 1500; } // somebody walks by
                if(turn.board && r.is(0.02)) t = stays(visit(t, r.in(1500, 4000))) + r.in(2000, 5000); // straightens a dart, or looks closer
                if(r.is(0.01)) t = visit(t, r.in(1500, 5000), { top: 0.9, shook: true }) + r.in(2500, 5000); // the phone is put right
            }
        }
        turn.last = t;
        // To the board, the darts out (also those on the floor), and back.
        t += r.in(0, 3500);
        turn.from = t;
        const long = r.in(1700, 5000) + (3 - turn.board) * r.in(0, 2500), end = t + long;
        if(r.is(0.98)) visit(t, long);
        turn.out = turn.board ? t + long * r.in(0.6, 0.95) : end;
        if(turn.seen && r.is(0.97)) add(end + r.in(-200, 1300), 'gone', { n: turn.seen, by: turn });
        else if(turn.seen) add(end + 700, 'stuck');
        if(wall.length) add(end + 600, 'things', { w: { gone: r.is(0.9) ? wall.length : 0, left: 0 } });
        t = end + r.in(4000, 16000);
        if(r.is(0.07)) t = visit(end + r.in(1500, 4000), r.in(400, 3500)) + r.in(3500, 8000); // back for something that was forgotten
        turns.push(turn);
        clear = end;
    }
    for(let s = 0; s < t; s += r.in(8000, 60000 / Math.max(0.2, noise))) if(mic) add(s, 'thud', { at: s - 270, s: loud * r.in(0.05, r.is(0.3) ? 1.1 : 0.5) });
    for(let s = 0; s < t; s += r.in(5000, steady ? 200000 : 45000)) add(s, 'flash', { at: s - 330 });
    for(let s = r.in(0, 300000); s < t; s += r.in(60000, 600000)) add(s, 'landed', { at: s - 900, r: r.in(180, 600) });
    return { ev: ev.sort((a, b) => a.t - b.t), turns, end: t };
}

// The part of stand.js that matters here, without the pictures. old: as it was, when only darts that were seen could end a turn.
function play(g, old = false) {
    const ends = [], zeros = [], j = Turn.judge(), slots = { sure: 0, guessed: 0 };
    let k = 0, tips = 0, busy = false;
    const over = (t) => { ends.push(t); zeros.push(slots.guessed); slots.sure = slots.guessed = 0; j.turn(t); };
    for(let t = 0; t < g.end; t += 90) {
        while(k < g.ev.length && g.ev[k].t <= t) {
            const e = g.ev[k++];
            if(e.k === 'here') { busy = true; if(!old) j.here(e.t); }
            if(e.k === 'visit') { busy = false; if(!old) j.visit(e.v); }
            if(e.k === 'dart') {
                if(old) { if(slots.sure < 3) slots.sure++; tips++; continue; }
                const d = j.dart(e.t, slots, e.since, e.stay);
                if(d.over) { over(e.t); tips = 0; }
                tips++;
                if(d.instead && slots.guessed) slots.guessed--;
                if(slots.sure + slots.guessed < 3) slots.sure++; else if(slots.guessed) { slots.guessed--; slots.sure++; }
            }
            if(e.k === 'gone' && tips) { tips = 0; if(slots.sure + slots.guessed) over(e.t); }
            if(old) continue;
            if(e.k === 'stuck') tips = 0;
            if(e.k === 'lost') j.board(e.t, tips, 1); // one was hidden for a moment
            if(e.k === 'thud') j.thud(e.at || e.t - 270, e.s);
            if(e.k === 'flash') j.flash(e.at);
            if(e.k === 'landed') j.landed(e.at, e.r);
            if(e.k === 'things') j.things(e.w);
        }
        if(old) continue;
        if(!busy) j.board(t, tips);
        const d = j.read(t, slots);
        if(d.over) over(t);
        else for(const _ of d.miss) if(slots.sure + slots.guessed < 3) slots.guessed++;
    }
    ends.zeros = zeros; ends.left = { ...slots };
    return ends;
}

// right: the turn changed once, after the darts were fetched began and before the next player's first dart (or with it).
function count(games, old, o = {}) {
    const all = {};
    for(let i = 0; i < games; i++) {
        const g = game((o.seed || 1) * 100000 + i, o), ends = play(g, old), used = new Set();
        g.turns.forEach((u, n) => {
            const row = all[u.board] = all[u.board] || { turns: 0, right: 0, late: 0, never: 0, wrong: 0, wait: 0, missed: 0, zeros: 0, extra: 0 }, next = g.turns[n + 1];
            const k = ends.findIndex((e, j) => !used.has(j) && e >= u.from && e < (next ? next.first + 2600 : g.end));
            row.turns++;
            if(k < 0) row.never++; else {
                const zeros = ends.zeros[k], real = 3 - u.seen;
                row.missed += Math.min(u.missed, real); row.zeros += Math.min(zeros, u.missed); row.extra += Math.max(0, zeros - real);
                used.add(k); const d = Math.max(0, ends[k] - u.out); row.right++; row.wait += d / 1000; if(d > 8000) row.late++; }
            row.wrong += ends.filter((e, j) => j !== k && !used.has(j) && e >= u.start - 1 && e < (next ? next.start : g.end) && (used.add(j), true)).length;
        });
    }
    return all;
}

const show = (name, all) => console.log(name.padEnd(26) + [0, 1, 2, 3].map(b => { const r = all[b]; return r ? `${b}: ${(100 * r.right / r.turns).toFixed(1)}% right, ${(100 * r.never / r.turns).toFixed(1)}% never, ${(100 * r.wrong / r.turns).toFixed(1)}% wrong, ${(r.wait / Math.max(1, r.right)).toFixed(1)} s${r.missed ? `, zeros ${(100 * r.zeros / r.missed).toFixed(0)}%` : ''}${r.extra ? ` +${(100 * r.extra / r.turns).toFixed(1)}%` : ''}` : ''; }).join(' | '));

// Short stories with one right answer: [name, what happens, turn ends, zeros in it (or on the screen)]
const thud = (t, s = 0.7) => [{ t: t + 270, k: 'thud', at: t, s }], dart = (t) => [...thud(t), { t: t + 500, k: 'dart' }];
const walk = (from, to, x = {}) => [{ t: from + 150, k: 'here' }, { t: to + 550, k: 'visit', v: { from, to, busy: to - from, reach: 0.3, top: 0.4, ...x } }], pull = (t, n) => [{ t, k: 'gone', n }];
const stories = [
    ['three on the board', [...dart(9000), ...dart(12000), ...dart(15000), ...walk(18000, 21000), ...pull(21800, 3)], 1, 0],
    ['three heard misses', [...thud(9000), ...thud(12000), ...thud(15000), ...walk(18000, 21000)], 1, 3],
    ['one in, two misses', [...dart(9000), ...thud(12000), ...thud(15000), ...walk(18000, 21000), ...pull(21800, 1)], 1, 2],
    ['a miss that rattles', [...thud(9000), ...thud(9500, 0.5), ...dart(12000)], 0, 1],
    ['one in the wall, not heard', [{ t: 10200, k: 'landed', at: 9300, r: 300 }, ...dart(12000)], 0, 1],
    ['the dart is seen late', [...thud(9000), { t: 13000, k: 'dart' }], 0, 0],
    ['a miss, and then one that is not heard', [...thud(9000), { t: 12000, k: 'dart', since: 11600 }], 0, 1],
    ['nobody has thrown', walk(5000, 8000), 0, 0],
    ['somebody walks by', [...dart(9000), ...dart(12000), ...walk(13500, 14100)], 0, 0],
    ['a dart is straightened', [...dart(9000), ...dart(12000), ...dart(15000), ...walk(18000, 21000)], 0, 0],
    ['noises while they talk', [...thud(9000, 0.7), ...dart(9400), ...thud(20000, 0.15), ...thud(24000, 0.2), ...thud(31000, 0.1)], 0, 0],
    ['the phone is put right', [...dart(9000), ...walk(12000, 15000, { shook: true, top: 0.9 })], 0, 0],
    ['the change was missed', [...thud(9000), ...thud(12000), ...thud(15000), ...walk(17000, 18100, { reach: 0.03, top: 0.1 }), ...dart(24000)], 1, 3],
    ['nobody was seen at the board', [...thud(9000), ...thud(12000), ...thud(15000), ...dart(28000)], 1, 3],
    ['the third is slow', [...dart(9000), ...thud(12000), ...dart(26000)], 0, 1],
    ['two are still in', [...dart(9000), ...dart(12000), { t: 13000, k: 'lost' }, ...walk(14000, 17000), { t: 20000, k: 'dart', stay: 2 }], 0, 0]
];
function tell([name, ev, ends, zeros]) {
    const got = play({ ev: ev.slice().sort((a, b) => a.t - b.t), end: Math.max(...ev.map(e => e.t)) + 9000 }), z = got.length ? got.zeros[0] : got.left.guessed;
    if(got.length !== ends || z !== zeros) { console.error(`FAIL ${name}: ${got.length} turns ended, ${z} zeros`); process.exitCode = 1; }
}

// A dart in the wall that is taken without anybody having been seen, on a made-up wall: 4 mm a pixel, the bull at 90, 70.
function taken() {
    const w = 240, h = 135, r = dice(5), bare = Float32Array.from({ length: w * h * 3 }, () => r.in(90, 104));
    const place = { mm: (x, y) => [(x - 90) * 4, (y - 70) * 4], px: (a, b) => [a / 4 + 90, b / 4 + 70], out: [6, -10], size: 85 };
    const pic = (dart, x = 150) => { const p = bare.map(v => v + r.in(-1.5, 1.5)); if(dart) for(let i = 0; i < 14; i++) for(let k = 0; k < 4; k++) p.fill(20, ((60 - i) * w + x + (i >> 1) + k) * 3, ((60 - i) * w + x + 1 + (i >> 1) + k) * 3); return p; };
    const play = (wall, x) => [[0, 0], [1000, 1], [1500, 1], [3500, 1], [5500, 0], [5750, 0], [7750, 0]].map(([t, dart]) => { const l = wall.look(pic(dart, x), w, h, t, place); return l.landed.length + '/' + l.gone; }).join(' ');
    const beside = play(Turn.wall(), 150), on = play(Turn.wall(), 110); // the flight of one on the board tells nothing
    if(beside !== '0/0 0/0 1/0 0/0 0/0 0/1 0/0' || on !== '0/0 0/0 1/0 0/0 0/0 0/0 0/0') { console.error('FAIL darts taken from the wall:', beside, '|', on); process.exitCode = 1; }
}

// Something flies by, an arm perhaps, and two seconds later a dart comes to rest that the camera is still making sure of: one dart, and no miss before it.
function arm() {
    const j = Turn.judge(), slots = (sure) => ({ sure, guessed: 0 }); let zeros = 0;
    j.board(9000, 0); j.flash(10000); j.landed(12000, 116); j.board(12300, 0);
    for(let t = 12300; t < 13400; t += 70) zeros += j.read(t, slots(0), true).miss.length;
    j.dart(13400, slots(0), 12000);
    for(let t = 13400; t < 20000; t += 70) { j.board(t, 1); zeros += j.read(t, slots(1)).miss.length; }
    if(zeros) { console.error('FAIL an arm before a dart:', zeros, 'zeros'); process.exitCode = 1; }
}

module.exports = { game, play, count, dice };
if(require.main === module) {
    stories.forEach(tell); taken(); arm();
    const games = Number(process.argv[2]) || 150;
    console.log('darts on the board: turns ended right, never, wrong ends per turn, wait after the darts were out');
    for(const [name, mic, steady] of [['microphone', true, true], ['microphone, phone sways', true, false], ['no microphone', false, true], ['no microphone, sways', false, false]]) {
        const before = count(games, true, { mic, steady }), now = count(games, false, { mic, steady });
        show(`before, ${name}`, before); show(`now, ${name}`, now);
        const sum = (all, k) => Object.values(all).reduce((a, r) => a + r[k], 0), turns = sum(now, 'turns');
        const least = mic ? 0.9 : steady ? 0.88 : 0.75;
        if(sum(now, 'right') < least * turns || sum(now, 'wrong') > 0.05 * turns) { console.error('FAIL', name); process.exitCode = 1; }
    }
}
