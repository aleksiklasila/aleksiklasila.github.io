// What each dart could be, from the most likely to the least, and the columns of the camera view that show it.
// A camera's reading is a few millimetres off now and then, so a field counts by how much of the area around the reading it
// covers; several cameras multiply. What else was heard comes next, and for a dart nobody has seen, what this player usually hits.
const Likely = (() => {
    const ROWS = 6, key = (d) => `${d.val}x${d.mult}`;

    // reads: [{ p: millimetres on the board, sure, fields: what the close-up net makes of it, if it was asked }]
    function rank(reads) {
        if(!reads.length) return [];
        if(reads.every(t => t.fields && t.fields.length)) {
            const sum = new Map();
            reads.forEach(t => t.fields.forEach(({ p }) => { const f = Camera.fieldOf(p), k = key(f); if(!sum.has(k)) sum.set(k, { val: f.val, mult: f.mult, p: 1 }); }));
            sum.forEach((o, k) => reads.forEach(t => { o.p *= 0.004 + t.fields.reduce((a, { p, w }) => a + (key(Camera.fieldOf(p)) === k ? w : 0), 0); }));
            const all = [...sum.values()].reduce((a, o) => a + o.p, 0);
            return [...sum.values()].map(o => ({ ...o, p: o.p / all })).sort((a, b) => b.p - a.p);
        }
        const all = reads.reduce((a, t) => a + t.sure, 0), mid = [0, 1].map(k => reads.reduce((a, t) => a + t.p[k] * t.sure, 0) / all);
        const wide = reads.map(t => 2.5 + 6 * (1 - Math.min(1, t.sure))), sum = new Map();
        let total = 0;
        for(let y = -26; y <= 26; y += 1.6) for(let x = -26; x <= 26; x += 1.6) {
            const p = [mid[0] + x, mid[1] + y];
            let w = 1;
            reads.forEach((t, i) => { w *= Math.exp(-((p[0] - t.p[0]) ** 2 + (p[1] - t.p[1]) ** 2) / (2 * wide[i] ** 2)) + 0.002; });
            const f = Camera.fieldOf(p), k = key(f), o = sum.get(k) || { val: f.val, mult: f.mult, p: 0 };
            o.p += w; total += w;
            sum.set(k, o);
        }
        return [...sum.values()].map(o => ({ ...o, p: o.p / total })).sort((a, b) => b.p - a.p);
    }

    // The fields beside one that was tapped or said.
    function beside(d) {
        const at = getBoardCoordinates(d.val, d.mult), p = at && Camera.placeOf({ ...d, x: at.x, y: at.y });
        const list = p ? rank([{ p, sure: 0.2 }]) : [];
        return d.val <= 20 ? [1, 3, 2].map(m => ({ val: d.val, mult: m, p: 0.1 })).concat(list) : list;
    }

    // Those a wrong reading is mostly about: the other rings of the number, and the numbers on both sides of it.
    function around({ val, mult }) {
        if(val > 20) return [{ val: 75 - val, mult: 1 }];
        const k = boardNumbers.indexOf(val), sides = [boardNumbers[(k + 19) % 20], boardNumbers[(k + 1) % 20]];
        const beside = (m) => sides.map(v => ({ val: v, mult: m })), ring = (m) => ({ val, mult: m });
        return mult === 1 ? [ring(3), ...beside(1), ring(2), ...beside(3)] : mult === 3 ? [ring(1), ...beside(3), ...beside(1), ring(2)] : [ring(1), { val: 0, mult: 1 }, ...beside(2), ...beside(1)];
    }

    // What a dart could be instead of what it is, for putting it right (round.js): what else was heard, what is around the place where it was seen, and the rest.
    function instead(d, reads, heard, n) {
        const thrown = isThrown(d), place = thrown && !reads.length && Camera.placeOf(d), spots = place ? [{ p: place, sure: 0.5 }] : reads;
        const out = [], add = (list) => list.forEach(f => { if(!out.some(o => key(o) === key(f)) && !(thrown && key(f) === key(d))) out.push({ val: f.val, mult: f.mult, ...(f.x !== undefined && { x: f.x, y: f.y }) }); });
        add(heard);
        add(rank(spots).filter(f => f.p > 0.01));
        if(thrown && d.val) add(around(d));
        add(usual());
        return out.slice(0, n);
    }

    // Where the camera saw it, if it can be in that field too: then it stays on its place on the board.
    function spotOf(d, reads, f) {
        const p = reads.length ? reads[0].p : isThrown(d) && Camera.placeOf(d);
        if(!p || !f.val || !rank([{ p, sure: 0.3 }]).some(o => key(o) === key(f))) return {};
        const at = Camera.fieldOf(p);
        return { x: Math.round(at.x), y: Math.round(at.y) };
    }

    // For an empty place: what this player has hit most.
    function usual() {
        const p = players[currentPlayerIndex], count = new Map([[20, 1, 3], [1, 1, 2], [5, 1, 2], [19, 1, 1.5], [20, 3, 1.4], [18, 1, 1.2], [12, 1, 1]].map(([val, mult, n]) => [`${val}x${mult}`, { val, mult, p: n }]));
        ((p && p.turnLogs) || []).slice(-20).forEach(t => t.forEach(d => { if(!d.v) return; const o = { val: d.v, mult: d.m, p: 0 }, k = key(o); if(!count.has(k)) count.set(k, o); count.get(k).p++; }));
        const list = [...count.values()].sort((a, b) => b.p - a.p), all = list.reduce((a, o) => a + o.p, 0) * 2;
        return list.map(o => ({ ...o, p: o.p / all }));
    }

    const first = [null, null, null]; // slot -> what was entered there first, so that a tap in the column does not change its order
    let step = '';

    function column(i) {
        const d = dartState[i], thrown = isThrown(d) && !hasTotal();
        const reads = Online.readings()[i] || [], out = [], add = (list) => list.forEach(f => { if(!out.some(o => key(o) === key(f))) out.push({ val: f.val, mult: f.mult, p: f.p || 0 }); });
        if(!thrown) first[i] = null; else if(!first[i]) first[i] = { val: d.val, mult: d.mult };
        const heard = maybes.filter(m => !m.sum && m.slots.includes(i)).flatMap(m => m.list.map(l => l[m.slots.indexOf(i)])).filter(isThrown);
        if(reads.length) {
            const list = rank(reads).filter(f => f.p > 0.004);
            add(list.slice(0, 1)); add(heard); add(list);
            if(list[0] && list[0].val) add(beside(list[0]).map(f => ({ ...f, p: 0 }))); // no empty rows
        } else {
            if(thrown) add([first[i]]);
            add(heard);
            if(thrown && first[i].val) add(beside(first[i])); else add(usual());
        }
        const rows = out.slice(0, ROWS), miss = { val: 0, mult: 1, p: 0 };
        for(const must of [miss, ...(thrown ? [d] : [])]) if(!rows.some(o => key(o) === key(must))) rows.length < ROWS ? rows.push({ ...must, p: 0 }) : rows.splice(ROWS - 1 - (must !== miss), 1, { val: must.val, mult: must.mult, p: 0 });
        return { rows, on: thrown ? key(d) : '', open: !thrown, sure: reads.length > 0 };
    }

    function render() {
        const box = byId('likely');
        if(!box || !players.length || !cameraShown()) return;
        const now = `${currentGameId}:${gameRev}`;
        if(step !== now) { step = now; first.fill(null); }
        const can = canThrow() && !hasTotal(), next = can ? activeDartIndex() : -1;
        const html = [0, 1, 2].map(i => {
            const { rows, on, open, sure } = column(i), shut = !can || (bullOff && i > 0) || (open && next !== i);
            return `<div class="likely-col ${open ? 'open' : ''} ${next === i ? 'next' : ''}">${rows.map(f => `<button type="button" ${shut ? 'disabled' : ''} class="${key(f) === on ? 'on' : ''} ${f.mult > 1 ? 'ring' : ''}" onclick="Likely.pick(${i}, ${f.val}, ${f.mult})">${Camera.label(f)}<i style="width:${sure ? Math.round(f.p * 100) : 0}%"></i></button>`).join('')}</div>`;
        }).join('');
        if(box.innerHTML !== html && box.dataset.was !== html) { box.innerHTML = html; box.dataset.was = html; }
    }

    function pick(i, val, mult) {
        if(!canThrow() || hasTotal()) return;
        const d = dartState[i];
        if(isThrown(d) && d.val === val && d.mult === mult) { Round.openNow(i); return; } // the dart itself, as everywhere
        const reads = Online.readings()[i] || [], at = val && reads.length && [d.x, d.y];
        dropInstead([i]);
        throwDart(i, val, mult, ...(at && d.x !== undefined ? at : []));
        dartState[i].hand = true;
        saveGame();
        Stand.said([i]);
        if(navigator.vibrate) navigator.vibrate(15);
    }

    return { rank, render, pick, instead, spotOf };
})();
