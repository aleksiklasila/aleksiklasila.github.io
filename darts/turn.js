// Knows when a turn is over although not every dart hit the board. Nothing here touches the page: stand.js hands in
// small pictures of all that the camera sees, the darts it found and the thuds that were heard, with the time in ms.
// eye() sees somebody at the board, things flying by and darts in the wall; judge() weighs it all.
const Turn = (() => {
    const middle = (list) => list.length ? list.slice().sort((a, b) => a - b)[list.length >> 1] : 0;
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

    // How much brighter the picture has become as a whole: the camera changes its exposure when somebody steps in.
    function gain(now, was) {
        const list = [], step = Math.max(3, Math.floor(now.length / 900) * 3 + 3);
        for(let i = 1; i < now.length; i += step) list.push((now[i] + 6) / (was[i] + 6));
        return clamp(middle(list), 0.5, 2);
    }

    // --- THE WHOLE PICTURE, SMALL ---
    // Red, green and blue of each cell one after the other. board: which cells are on the board.
    // Somebody at the board covers a part of the picture for a second or more; a dart flying by moves for a moment.
    const HERE = 0.05, HERE_BOARD = 0.12, AWAY = 0.025, GONE = 500, STUCK = 2500;
    function eye() {
        let mean = null, dev, last, kept, size = 0, calm = 0, steady = 0, visit = null, left = 0, seen = 0, began = 0, fresh = 0, burst = null, busy = false, stir = 0;

        function restart(now, t) {
            mean = Float32Array.from(now); dev = new Float32Array(now.length / 3).fill(3); kept = new Float64Array(now.length / 3).fill(t);
            last = mean.slice(); size = now.length; seen = began = t; calm = 0; steady = 0; burst = null; visit = null; busy = false;
        }

        // Gives { cover, reach: shares of the picture and of the board that are covered, move, calm: ms without movement,
        // here: somebody is at the board, visit: one that has just ended, flash: something flew by, new: a new view }
        function see(now, w, h, t, board) {
            if(!mean || size !== now.length || t - seen > 3000) { restart(now, t); return { cover: 0, reach: 0, move: 0, calm: 0, here: false, visit: null, flash: null, renewed: true }; }
            const dt = t - seen, n = w * h, k = gain(now, mean), kl = gain(now, last), slow = clamp(dt / 6000);
            // What is behind somebody is not learnt from what is in front of it. What is left when nothing stirs any more is learnt.
            const rate = clamp(dt / (busy ? 12000 : 400));
            let covered = 0, reached = 0, wide = 0, moved = 0, stuck = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
            seen = t;
            for(let y = 0, i = 0; y < h; y++) for(let x = 0; x < w; x++, i++) {
                const j = i * 3, limit = 11 + 3 * dev[i];
                let off = 0, shift = 0;
                for(let c = 0; c < 3; c++) {
                    const v = now[j + c];
                    // Against the cell and its neighbours, as the phone may lean a little.
                    let least = Math.abs(v - k * mean[j + c]);
                    if(least > limit) {
                        let lo = mean[j + c], hi = lo;
                        for(const q of [x ? j - 3 : j, x < w - 1 ? j + 3 : j, y ? j - 3 * w : j, y < h - 1 ? j + 3 * w : j]) { const m = mean[q + c]; if(m < lo) lo = m; if(m > hi) hi = m; }
                        least = v < k * lo ? k * lo - v : v > k * hi ? v - k * hi : 0;
                    }
                    if(least > off) off = least;
                    shift = Math.max(shift, Math.abs(v - kl * last[j + c]));
                }
                const on = off > limit;
                if(shift > 14) { moved++; if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
                if(shift > 9) kept[i] = t;
                if(board && board[i]) wide++;
                if(on) {
                    covered++;
                    if(board && board[i]) reached++;
                    // Something that came to stay: a chair, a lamp. A person is never quite still.
                    if(t - kept[i] > STUCK) stuck++;
                }
                const go = on && (busy || t - kept[i] < 700) ? (t - kept[i] > STUCK ? 0.1 : 0) : rate;
                for(let c = 0; c < 3; c++) mean[j + c] += (now[j + c] / k - mean[j + c]) * go;
                dev[i] += (Math.min(40, Math.abs(now[j + 1] - k * mean[j + 1])) - dev[i]) * slow * (on ? 0.3 : 1);
                for(let c = 0; c < 3; c++) last[j + c] = now[j + c];
            }
            const cover = covered / n, reach = wide ? reached / wide : 0, move = moved / n;
            if(move < 0.002) calm += dt; else calm = 0;
            // The lights went on or the phone was pushed: all is new at once, and then it is still.
            if(cover > 0.45 && calm > 700 && !(visit && visit.busy > 1200)) { restart(now, t); return { cover: 0, reach: 0, move, calm: 0, here: false, visit: null, flash: null, renewed: true }; }

            let done = null, flash = null;
            const here = cover > HERE || reach > HERE_BOARD;
            if(move > 0.004) stir = t;
            busy = (cover > AWAY / 2 && t - stir < 700) || cover > 0.12;
            if(here && !visit && steady > 400) visit = { from: t, to: t, top: 0, reach: 0, busy: 0 };
            if(visit) {
                if(cover > AWAY || reach > AWAY * 2) {
                    visit.to = t; visit.top = Math.max(visit.top, cover); visit.reach = Math.max(visit.reach, reach);
                    if(move > 0.004) visit.busy += dt;
                } else if(t - visit.to > GONE) { done = visit; visit = null; }
                if(visit && stuck > 0.8 * covered && t - visit.from > STUCK) { done = visit; visit = null; }
            }
            steady = cover < HERE ? steady + dt : Math.max(0, steady - dt);
            // A dart in flight: one small spot for a few pictures, with rest before and after.
            if(move > 0.0004 && move < 0.03 && !visit) {
                if(!burst) burst = { at: t, rest: fresh, top: 0 };
                burst.top = Math.max(burst.top, move); fresh = 0;
            } else if(moved) { burst = null; fresh = 0; }
            else {
                fresh += dt;
                if(burst && fresh > 300) { if(burst.rest > 500 && t - fresh - burst.at < 260) flash = { at: burst.at, size: burst.top }; burst = null; }
            }
            return { cover, reach, move, calm, here: !!visit, visit: done, flash, steady };
        }
        return { see, get here() { return visit; } };
    }

    // --- WHAT HAS COME TO REST ---
    // Two pictures of the same still view, a throw apart: a small new thing that stays is a dart, in the board or in the wall beside it.
    // place: { mm: (x, y) -> millimetres on the plane of the board, out: how a dart leans in the picture, size: the board's width in pixels }
    const STAYS = 450, FAR = 450;
    function wall() {
        let ref = null, waiting = null, id = 0, darts = [], fewer = 0;
        const forget = () => { ref = waiting = null; darts = []; fewer = 0; };

        // The picture from before, laid over the one of now by the places of the board in them: a phone sways a little, and seams, holes
        // and edges must not look new because of it. Where it shows nothing, the one of now stands in.
        function over({ pic, place: was }, now, place, w, h) {
            const out = now.slice();
            for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) {
                const [u, v] = was.px(...place.mm(x, y)), x0 = Math.floor(u), y0 = Math.floor(v), a = u - x0, b = v - y0, i = (y0 * w + x0) * 3;
                if(!(x0 >= 1 && y0 >= 1 && x0 < w - 2 && y0 < h - 2)) continue;
                for(let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = (1 - b) * ((1 - a) * pic[i + c] + a * pic[i + 3 + c]) + b * ((1 - a) * pic[i + w * 3 + c] + a * pic[i + w * 3 + 3 + c]);
            }
            return out;
        }

        // How far the picture has slid since then, in pixels: a phone on a loose stand leans slowly.
        function slide(now, was, w, h, k) {
            let best = Infinity, out = [0, 0];
            for(let r = 0; r <= 3; r++) for(let dy = -r; dy <= r; dy++) for(let dx = -r; dx <= r; dx++) {
                if(Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                let sum = 0;
                for(let y = 5; y < h - 5; y += 7) for(let x = 4 + y % 5; x < w - 4; x += 5) sum += Math.min(40, Math.abs(now[(y * w + x) * 3 + 1] - k * was[((y + dy) * w + x + dx) * 3 + 1]));
                if(sum < best * 0.97) { best = sum; out = [dx, dy]; }
            }
            return out;
        }

        // Which pixels are clearly new. Shadows are wide and soft: what the whole neighbourhood did is left out.
        function changed(now, ref, w, h, place) {
            const was = over(ref, now, place, w, h), n = w * h, k = gain(now, was), [sx, sy] = slide(now, was, w, h, k), R = Math.max(5, Math.round(Math.max(w, h) / 22));
            const sum = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(n), old = (x, y) => (Math.max(0, Math.min(h - 1, y + sy)) * w + Math.max(0, Math.min(w - 1, x + sx))) * 3;
            const some = [];
            for(let y = 0; y < h; y++) for(let x = 0, row = 0; x < w; x++) {
                const i = (y * w + x) * 3, j = old(x, y), d = (now[i] + now[i + 1] + now[i + 2] - k * (was[j] + was[j + 1] + was[j + 2])) / 3;
                row += d; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
                if((x + y * 3) % 11 === 0) some.push(Math.abs(d));
            }
            const limit = 15 + 3 * middle(some);
            let count = 0;
            for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) {
                const a = Math.max(0, x - R), b = Math.min(w, x + R + 1), t = Math.max(0, y - R), u = Math.min(h, y + R + 1);
                const soft = (sum[u * (w + 1) + b] - sum[t * (w + 1) + b] - sum[u * (w + 1) + a] + sum[t * (w + 1) + a]) / ((b - a) * (u - t));
                const i = (y * w + x) * 3;
                let far = 0;
                for(let c = 0; c < 3; c++) {
                    const v = now[i + c] - soft;
                    if(Math.abs(v - k * was[old(x, y) + c]) <= limit) continue;
                    let lo = 1e9, hi = -1e9;
                    for(let q = -1; q <= 1; q++) for(let p = -1; p <= 1; p++) { const m = was[old(x + p, y + q) + c]; if(m < lo) lo = m; if(m > hi) hi = m; }
                    far = Math.max(far, Math.max(k * lo - v, v - k * hi) - 0.25 * (hi - lo)); // holes and patterns look different when the lens finds its focus anew
                }
                if(far > limit && x > 2 && y > 2 && x < w - 3 && y < h - 3) { out[y * w + x] = 1; count++; }
            }
            return { on: out, count };
        }

        // Things in one piece, or nearly.
        function pieces(on, w, h, reach) {
            const seen = new Uint8Array(w * h), list = [];
            for(let s = 0; s < on.length; s++) {
                if(!on[s] || seen[s]) continue;
                const todo = [s], cells = [];
                seen[s] = 1;
                while(todo.length) {
                    const i = todo.pop(), x = i % w, y = (i - x) / w;
                    cells.push([x, y]);
                    for(let q = Math.max(0, y - reach); q <= Math.min(h - 1, y + reach); q++) for(let p = Math.max(0, x - reach); p <= Math.min(w - 1, x + reach); p++) {
                        const j = q * w + p;
                        if(on[j] && !seen[j]) { seen[j] = 1; todo.push(j); }
                    }
                }
                list.push(cells);
            }
            return list;
        }

        // Which of the pieces could be a dart, and where its point is: a dart leans towards the camera from there.
        // A line one pixel wide is an edge of something that was there before; a flight is thicker.
        function thick(cells, on, w) { return cells.some(([x, y]) => { let n = 0; for(let q = -w; q <= w; q += w) for(let p = -1; p <= 1; p++) n += on[y * w + x + q + p]; return n > 6; }); }
        function dartLike(cells, place, on, w) {
            const D = place.size, xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
            const long = Math.hypot(Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1);
            if(cells.length < Math.max(5, 0.0007 * D * D) || cells.length > 0.05 * D * D || long < 0.05 * D || long > 0.75 * D || !thick(cells, on, w)) return null;
            const along = (c) => c[0] * place.out[0] + c[1] * place.out[1], tip = cells.reduce((a, c) => along(c) < along(a) ? c : a), p = place.mm(tip[0], tip[1]);
            if(!(Math.hypot(p[0], p[1]) < FAR)) return null;
            return { at: tip, r: Math.hypot(p[0], p[1]), cells };
        }

        // To be asked when nothing moves. visited: somebody has been at the board since the last look, so what is new was brought or moved.
        // Gives { landed: [{ id, r }] things that came to rest, r: millimetres from the bull, gone: how many darts in the wall were taken, left }
        function look(now, w, h, t, place, visited = false) {
            const mine = () => darts.filter(d => !d.old).length, none = { landed: [], gone: 0, left: mine() };
            if(!ref || ref.w !== w || ref.h !== h) { ref = { pic: now, w, h, t, place }; waiting = null; darts = []; return { ...none, left: 0 }; }
            // A dart in the wall is gone when its place looks as it did before it came.
            const stay = () => darts.filter(d => { const c = changed(now, d.before, w, h, place).on; return d.cells.filter(([x, y]) => c[y * w + x]).length > 0.35 * d.cells.length; });
            // They can also be gone without anybody having been noticed: all those beside the board, in two looks.
            const beside = visited ? [] : darts.filter(d => !d.old && d.r > 185), here = beside.length ? stay() : [];
            const lost = beside.some(d => here.includes(d)) ? 0 : beside.length, sure = lost > 0 && lost === fewer;
            fewer = sure ? 0 : lost;
            if(lost && !sure) return none;
            if(visited || sure) {
                const still = stay(), gone = darts.filter(d => !d.old && !still.includes(d)).length;
                darts = still; ref = { pic: now, w, h, t, place }; waiting = null;
                return { landed: [], gone, left: mine() };
            }
            const { on, count } = changed(now, ref, w, h, place);
            if(count > 0.06 * w * h) { waiting = null; if(t - ref.t > 3000) ref = { pic: now, w, h, t, place }; return none; } // the light, or the phone was pushed
            const found = pieces(on, w, h, Math.max(1, Math.round(place.size / 60))).map(c => dartLike(c, place, on, w)).filter(Boolean);
            if(!found.length) { waiting = null; ref = { pic: now, w, h, t, place }; return none; }
            const same = (a, b) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 0.06 * place.size + 2;
            if(!waiting || !found.some(f => waiting.list.some(o => same(o, f)))) { waiting = { t, list: found }; return none; }
            if(t - waiting.t < STAYS) return none;
            const landed = found.filter(f => waiting.list.some(o => same(o, f))).slice(0, 3).map(f => ({ id: ++id, r: f.r, at: f.at, cells: f.cells, before: ref, since: waiting.t }));
            darts = darts.concat(landed); ref = { pic: now, w, h, t, place }; waiting = null;
            return { landed, gone: 0, left: mine() };
        }
        // Those that are there when the next turn begins are not of that turn.
        const turn = () => darts.forEach(d => { d.old = true; });
        return { look, forget, turn, get busy() { return !!waiting || fewer > 0; }, get darts() { return darts; } };
    }

    // The plane of the board in a small picture; cal: the four points of the board in it (BoardMath.CAL).
    function place(cal, w, h, math) {
        const m = math.fit(math.CAL, cal), back = m && math.inv(m);
        if(!back) return null;
        // The board's own directions as the camera sees them; the lens is guessed.
        const f = 0.8 * Math.max(w, h), col = (i) => [(m[i] - w / 2 * m[i + 6]) / f, (m[i + 3] - h / 2 * m[i + 6]) / f, m[i + 6]], a = col(0), b = col(1), o = col(2);
        let c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const long = Math.hypot(...c) || 1, unit = (Math.hypot(...a) + Math.hypot(...b)) / 2 * (o[2] < 0 ? -1 : 1);
        c = c.map(v => v / long * unit);
        if(c[2] * (o[2] < 0 ? -1 : 1) > 0) c = c.map(v => -v); // out of the wall, to where the players are
        const at = (s) => { const p = o.map((v, i) => v + s * c[i]); return [p[0] / p[2] * f, p[1] / p[2] * f]; }, p0 = at(0), p1 = at(120);
        const size = Math.max(Math.hypot(cal[0][0] - cal[2][0], cal[0][1] - cal[2][1]), Math.hypot(cal[1][0] - cal[3][0], cal[1][1] - cal[3][1]));
        return { mm: (x, y) => math.at(back, [x, y]), px: (x, y) => math.at(m, [x, y]), out: [p1[0] - p0[0], p1[1] - p0[1]], size };
    }

    // --- IS THE TURN OVER? ---
    // Every throw leaves some trace: a dart on the board, one in the wall, a thud, something that flew by. Each is one throw, however
    // many of them it leaves. Then somebody goes to the board and comes back, and the board is empty: the darts were fetched.
    // The numbers were chosen with thousands of made-up games (turn.test.js has some) and two filmed ones.
    const chance = (l) => 1 / (1 + Math.exp(-l));
    const WAIT = 2200, LATER = 4000, SURE = 0.85, LIKELY = 0.6, HINT = 0.25, SOON = 4000;
    function judge() {
        let list = [], visits = [], began = 0, looked = -Infinity, tips = 0, gone = 0, wall = { gone: 0, left: 0 }, soon = 0, care = 0, id = 0, ears = false;
        let someone = null, left = -Infinity; // when the one who is at the board came, and the last one went
        const loud = [], heard = { n: 1, of: 2 }, flown = { n: 1, of: 2, wrong: 0.5, time: 50 }; // how loud the darts of this game are, and how many of those on the board were heard, and seen flying; how many other things flew by, in how many seconds

        const power = (s) => { const usual = loud.length ? middle(loud) : 0; return !usual ? (s > 0.35 ? 3.2 : s > 0.12 ? 2.4 : 1) : s > 0.5 * usual ? 3.2 : s > 0.3 * usual ? 1.4 : -1; };
        // How likely it is that this was a throw.
        function sure(c) {
            if(c.dart) return 1;
            let l = -2;
            if(c.thud) l += power(c.thud);
            if(c.flash) l += c.thud ? 1.5 : clamp(Math.log(flown.n / flown.of * 0.2 / (flown.wrong / flown.time)), 0, 3.2); // darts fly every five seconds or so
            if(c.wall) l += 4.5;
            if(c.odd) l += 2.5;
            // Darts are heard here, but this was not.
            if(!c.thud && ears && heard.of > 5 && heard.n > 0.75 * heard.of) l -= 2;
            return chance(l);
        }

        // Traces close together are of the same throw.
        function trace(kind, at, value, back, ahead) {
            const far = (c) => c.dart && !c.dated ? 1000 : Math.abs(c.at - at);
            // A dart may be known before it is told that something has landed; and one dart can look like two things.
            let c = list.filter(c => c.dart && !c.dated ? at < c.at + 300 && at > c.at - 4000 : c[kind] ? Math.abs(c.at - at) < 1000 : c.at >= at - back && c.at <= at + ahead).sort((a, b) => far(a) - far(b))[0];
            if(!c) { c = { id: ++id, at }; list.push(c); }
            if(c.dart && !c.dated) c.at = Math.min(c.at, at);
            c.dated = true;
            c[kind] = Math.max(value, c[kind] || 0);
            if(kind === 'odd' || kind === 'wall') c.came = at;
            return c;
        }

        const atBoard = (t) => (someone !== null && t > someone - 100) || t < left + 1500 && t > left - 1000 || visits.some(v => t > v.from - 100 && t < v.to); // nor does anybody throw past the one who is leaving

        // t: when it hit. A dart that falls to the floor or rattles makes more than one.
        function thud(t, s = 0.5) {
            ears = true;
            if(!(s > 0) || atBoard(t)) return;
            trace('thud', t, s, 700, 600);
        }
        function flash(t) { if(!atBoard(t)) trace('flash', t, 1, 500, 600); }
        // r: how far from the bull something new came to rest, in millimetres.
        function landed(t, r) { if(!atBoard(t)) trace(r > 185 ? 'wall' : 'odd', t, 1, 2500, 300); }

        // Thrown after the last visit: then that was not the end, or this is the next player's.
        const after = (c) => visits.length > 0 && c.at > visits[visits.length - 1].to + 700;

        // A dart was found on the board; it may have landed some seconds ago.
        // Gives what it replaces: { over: the turn before it has ended, instead: the throw that was taken for a miss }
        // since: when the board began to look different; one that was thrown well before that is another one.
        function dart(t, slots, since = 0, stay = 0) { // stay: so many darts of this round are still seen in the board
            // What came to rest just now was this dart, and not what flew by some seconds before it: that may have been an arm.
            let taken = 0;
            for(const c of list) if(since && !c.dart && c.came !== undefined && Math.abs(c.came - since) < 1200 && c.at < since - 1200) {
                c.odd = c.wall = 0;
                if(c.shown && sure(c) <= 0.74) { taken = c.id; c.dart = true; }
            }
            const recent = list.filter(c => !c.dart && c.at > t - 5000 && c.at < t + 300 && c.at > since - 1200), p = slots.sure + slots.guessed > 0 || list.length ? weigh(t, slots).p : 0;
            // There is no fourth dart: with three thrown already and somebody seen at the board, little more is needed.
            // The same when all three missed and nobody was seen, once it has been much longer than between two throws.
            const full = slots.sure + slots.guessed > 2 && !recent.some(c => c.shown), seen = Math.min(t, since || t), last = Math.max(0, ...list.filter(c => c.at < seen - 1500).map(c => c.at));
            // Whoever pulls darts out takes them all: with two still in, it is the same round.
            const over = stay < 2 && (p >= (full ? 0.15 : LIKELY) || (full && !slots.sure && last > 0 && seen - last > 9000));
            // Nobody was seen: they were there between the last throw and this one.
            if(over && !visits.length) visits.push({ from: last, to: seen - 1500, busy: 0, reach: 0, top: 0 });
            const late = recent.filter(c => !(over && c.at < visits[visits.length - 1].to)), c = late.filter(c => !c.shown).pop() || late.pop();
            const was = c && c.shown ? c.id : 0;
            if(c) { if(c.thud) { heard.n++; loud.push(c.thud); if(loud.length > 15) loud.shift(); }}
            if(ears) heard.of++;
            if(c) c.dart = c.seen = true; else list.push({ id: ++id, at: t, dart: true, seen: true });
            if(!over) { visits = []; soon = 0; gone = 0; }
            return { over, instead: over ? 0 : was || taken };
        }

        // Said or tapped: that throw is known.
        function known(t) { const c = list.filter(c => !c.dart && c.at < t && c.at > t - (c.shown ? 6000 : 10000)).pop(); if(c) { c.dart = true; return c.shown ? c.id : 0; } list.push({ id: ++id, at: t, dart: true }); return 0; }

        // A free look at the board: how many darts there are in it, how many were taken since the look before.
        function board(t, n, away = 0) { looked = t; tips = n; gone += away; }
        // Something has happened that a look at the board would tell more about.
        const wants = (t) => someone === null && ((visits.length > 0 && looked < visits[visits.length - 1].to) || list.some(c => !c.dart && !c.shown && looked < c.at + 900 && t >= c.at + 900 && sure(c) > 0.5));
        const here = (t) => { if(someone === null) { someone = t; list = list.filter(c => c.dart || c.wall || c.at < t - 100); } };
        // One that had begun before this turn did is what ended the last one.
        function visit(v) { someone = null; if(v.busy > 250) left = v.to; if(v.busy > 250 && v.from > began) { visits.push(v); soon = 0; } }
        const away = () => { someone = null; };
        const moved = () => visits.forEach(v => { v.shook = true; }); // it was the phone that somebody came to
        const things = (w) => { wall = { gone: visits.length ? wall.gone + w.gone : 0, left: w.left }; };

        // How likely it is that the turn is over. slots: { sure: darts of the round that are certain, guessed: taken for misses }
        function weigh(t, slots) {
            const last = visits[visits.length - 1];
            if(!last) return { p: 0, why: '' };
            const busy = visits.reduce((a, v) => a + v.busy, 0), reach = Math.max(...visits.map(v => v.reach)), top = Math.max(...visits.map(v => v.top));
            // To the board and back, with a hand on it, takes more than a second. Somebody walking by is faster.
            const stay = clamp((busy - 700) / 900) * (reach > 0.06 || top > 0.2 ? 1 : 0.6) * (last.shook ? 0.4 : 1);
            // Throws follow each other, and the last one is followed by the visit: a lone bang a minute ago is not one of them.
            const before = list.filter(c => !after(c)).sort((a, b) => b.at - a.at);
            let next = visits[0].from, near = 1;
            const parts = before.map(c => { near *= clamp(1 - (next - c.at - 9000) / 9000); next = Math.min(next, c.at); return c.dart ? 0 : sure(c) * near; }), n = Math.max(slots.sure, before.filter(c => c.dart).length) + parts.reduce((a, p) => a + p, 0);
            let any = slots.sure > 0 ? 1 : 1 - parts.reduce((a, p) => a * (1 - p), 1), of = n > 2.4 ? 1 : n > 1.4 ? 0.95 : ears ? 0.72 : 0.85;
            // It may have been neither seen nor heard; that takes time too.
            const missed = clamp((last.from - began - 9000) / 15000) * (ears && heard.of > 5 && heard.n > 0.75 * heard.of ? 0.25 : 0.5);
            any = 1 - (1 - any) * (1 - missed);
            if(gone && !tips) return { p: Math.max(0.6, stay) * any, why: 'pulled', last };
            if(wall.gone && !tips) { any = 1; of = 1; }
            // Nobody throws three darts in the time it takes to turn round.
            let p = stay * any * of * clamp((last.from - began - 3500) / 4000, slots.sure > 1 ? 1 : 0);
            if(tips) p = gone ? 0.7 * stay : 0.02; // a hand on the board, but the darts stayed
            else if(wall.left && !wall.gone) p *= 0.15;
            return { p, why: 'visit', last };
        }

        // To be asked all the time. Gives { miss: throws that are misses now, over, soon: 0-1 how near the end is, hint }
        function read(t, slots, busy = false) { // busy: the camera is making sure of something new
            const out = { miss: [], over: false, soon: 0, hint: false, p: 0, why: '' };
            if(someone === null) for(const c of list) {
                if(c.dart || c.shown || (busy && t < c.at + LATER) || t < c.at + (c.wall ? 900 : WAIT) || looked < c.at + (c.wall ? 0 : 900)) continue;
                if(sure(c) > 0.74) { c.shown = true; out.miss.push(c); }
            }
            const { p, why, last } = weigh(t, slots);
            Object.assign(out, { p, why });
            if(!last || someone !== null || looked < last.to || t < last.to + 500) { soon = 0; return out; }
            const need = care ? 0.93 : SURE;
            if(p >= need || (p >= LIKELY && list.some(c => after(c) && sure(c) > 0.7))) out.over = true;
            else if(p >= LIKELY + (care ? 0.15 : 0)) { soon = soon || t; out.soon = clamp((t - soon) / SOON, 0.001); if(t - soon >= SOON) out.over = true; }
            else { soon = 0; out.hint = p >= HINT; }
            return out;
        }

        // The next turn has begun, for whatever reason. What was thrown after the visit belongs to it.
        // undone: the turn was taken back, so what ended it is forgotten and more is asked for the next time.
        function turn(t, undone = false) {
            // Where most darts are seen flying, so are those that miss.
            const mine = list.filter(c => !after(c)), seen = mine.filter(c => c.seen);
            flown.of += seen.length; flown.n += seen.filter(c => c.flash).length;
            if(seen.length > 2) { flown.time += (t - began) / 1000; flown.wrong += mine.filter(c => c.flash && !c.dart && !c.thud && !c.wall).length; } // all three are known, so that was something else
            list = undone ? [] : list.filter(after).map(c => ({ ...c, shown: false }));
            visits = []; soon = 0; gone = 0; wall = { gone: 0, left: 0 }; began = t;
            if(undone) care = 2; else if(care) care--;
        }
        // Not yet: somebody has said so with a tap.
        const no = () => { visits = []; soon = 0; gone = 0; wall.gone = 0; };
        const hold = () => { soon = 0; }; // somebody is saying something
        return { thud, flash, landed, dart, known, board, wants, here, away, moved, visit, things, read, turn, no, hold, get throws() { return list; }, get visits() { return visits; } };
    }
    return { eye, wall, place, judge, SOON };
})();
if(typeof module !== 'undefined') module.exports = Turn;
