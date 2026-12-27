// Pictures of darts that the camera got wrong, for teaching its network. They stay on this device until somebody saves them, and
// nothing is kept before it is turned on (Players, in History & stats). When it is off, every call here ends at its first line.
// stand.js hands over each picture it looks at (frame) and what was found in it (look); index.html the round when it ends (ended), and
// again when it was put right afterwards. What the camera said is compared with that, so it does not matter how a dart was corrected.
// A record is one dart: the board after it and before it, the board's four points (BoardMath.CAL) in both, what the camera said and what was right.
const Samples = (() => {
    const KEY = 'darts_pro_samples', MOST = 300, BYTES = 150e6, SIDE = 1400, ONE_IN = 8, ROUNDS = 6;
    let on = false;
    try { on = localStorage.getItem(KEY) === '1'; } catch(e) {}
    const quietly = (go) => (...a) => { if(on) try { go(...a); } catch(e) { console.warn('Samples:', e); } };
    const apart = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);
    const same = (a, b) => a.val === b.val && a.mult === b.mult, short = (v) => Math.round(v * 10) / 10;

    // --- PICTURES ---
    let now = null, calm = null; // what is being looked at, and the last one that had nothing new in it: { c, box, k, cal, round }
    const spare = [];
    const drop = (s) => { if(s) spare.push(s.c); };

    // The board and as much again around it, where the flights are, in the camera's own pixels.
    function around(cal, w, h) {
        const xs = cal.map(p => p[0]), ys = cal.map(p => p[1]), pad = 0.5 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        const x = Math.max(0, Math.floor(Math.min(...xs) - pad)), y = Math.max(0, Math.floor(Math.min(...ys) - pad));
        return { x, y, w: Math.min(w, Math.ceil(Math.max(...xs) + pad)) - x, h: Math.min(h, Math.ceil(Math.max(...ys) + pad)) - y };
    }

    // The very picture that the network is about to see.
    function frame({ video, cal }) {
        drop(now); now = null;
        if(!cal || !video.videoWidth) return;
        const box = around(cal, video.videoWidth, video.videoHeight), k = Math.min(1, SIDE / Math.max(box.w, box.h)), c = spare.pop() || document.createElement('canvas');
        c.width = Math.round(box.w * k); c.height = Math.round(box.h * k);
        c.getContext('2d').drawImage(video, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
        now = { c, box, k, cal };
    }

    const jpeg = ({ c, box, k, cal }) => new Promise(ok => {
        const its = { w: c.width, h: c.height, cal: cal.map(([x, y]) => [short((x - box.x) * k), short((y - box.y) * k)]) };
        c.toBlob(async blob => { try { ok({ ...its, blob, crc: crc(new Uint8Array(await blob.arrayBuffer())) }); } catch(e) { ok(null); } }, 'image/jpeg', 0.9);
    });

    // --- THE ROUND THAT IS BEING THROWN ---
    const rounds = new Map(); // the last few, because they may still be put right: { darts: [{ id, idx, p, sure, after, before, n }], end }
    const keyOf = (p, turn = (p.turnLogs || []).length) => `${currentGameId}-${players.indexOf(p)}-${turn}`;

    // seen: the darts of this turn as Stand knows them: { id, idx, p: millimetres on the board, sure }
    function look(res, seen) {
        const p = players[currentPlayerIndex];
        if(!p || bullOff || Online.eyeOnly()) return;
        if(now && res.cal) now.cal = res.cal;
        const key = keyOf(p), r = rounds.get(key) || { darts: [], end: null };
        rounds.delete(key); rounds.set(key, r); // the latest is the last one
        while(rounds.size > ROUNDS) rounds.delete(rounds.keys().next().value);
        let after = null, before = null;
        const still = now && calm && calm.cal.every((q, i) => Math.hypot(q[0] - now.cal[i][0], q[1] - now.cal[i][1]) * now.k < 25);
        for(const t of seen) {
            // When the phone has moved, the same darts have other numbers.
            let d = r.darts.find(o => o.id === t.id && apart(o, t) < 8) || r.darts.find(o => apart(o, t) < 8 && !seen.some(s => s.id === o.id && apart(s, o) < 8));
            const fresh = !d;
            if(fresh) r.darts.push(d = { n: r.darts.length, after: null, before: null });
            Object.assign(d, { id: t.id, idx: t.idx, p: t.p, sure: t.sure });
            const closer = (res.tips || []).find(o => String(o.id) === t.id);
            if(closer) d.closer = closer.p;
            if(!now || d.after) continue;
            d.after = after = after || jpeg(now);
            if(fresh && still) d.before = before = before || jpeg(calm);
        }
        if(now && (after || res.state === 'ok')) { drop(calm); calm = now; calm.round = key; } else drop(now);
        now = null;
    }

    // to[i] = where the dart in place i went by hand, -1 when it was taken out: that was no dart.
    function moved(to) {
        const p = players[currentPlayerIndex], r = p && rounds.get(keyOf(p));
        if(r) r.darts.forEach(d => { if(d.idx >= 0) d.idx = to[d.idx]; });
    }

    // The round as it was in the end, or once more after it was put right.
    function ended(p, darts, turn) {
        const key = keyOf(p, turn), r = rounds.get(key);
        if(!r || bullOff || darts[0].total !== undefined) return; // from a sum it is not known which one was wrong
        const left = [0, 1, 2].filter(i => isThrown(darts[i])), list = r.darts.map(d => ({ d, said: Camera.fieldOf(d.p), right: null }));
        const give = (o, i) => { if(o.right || i === undefined || !left.includes(i)) return; o.right = darts[i]; left.splice(left.indexOf(i), 1); };
        list.forEach(o => { if(o.d.idx >= 0 && isThrown(darts[o.d.idx]) && same(o.said, darts[o.d.idx])) give(o, o.d.idx); });
        list.forEach(o => give(o, left.find(i => same(o.said, darts[i])))); // the order cannot be seen
        list.forEach(o => give(o, o.d.idx));
        if(!r.end && calm && calm.round === key && r.darts.filter(d => d.idx >= 0).length < 3) r.end = jpeg(calm); // one that was not seen may still be told
        const field = (d) => d && { val: d.val, mult: d.mult }, unseen = left.filter(i => darts[i].val);
        const make = (o, id, d) => {
            const others = list.filter(x => x !== o && (!d || x.d.n < d.n || x.d.after === d.after)).map(x => ({ p: x.d.p.map(short), right: field(x.right), before: !!d && x.d.n < d.n && x.d.after !== d.after }));
            return { id, at: Date.now(), app: app(), said: d ? { ...field(o.said), p: d.p.map(short), sure: short(d.sure), ...(d.closer && { closer: d.closer.map(short) }) } : null,
                right: field(o.right), hand: !!(o.right && o.right.hand), others, unseen: unseen.filter(i => darts[i] !== o.right).map(i => field(darts[i])) };
        };
        // Where all was right, one dart now and then: the network must not learn from mistakes alone.
        const wrong = list.filter(o => !o.right || !same(o.said, o.right)), luck = !r.asked && !wrong.length && !unseen.length && list.length && Math.random() * ONE_IN < 1 ? list[Math.floor(Math.random() * list.length)] : null;
        r.asked = true;
        if(luck) r.luck = luck.d.n;
        for(const o of list) {
            const id = `${key}-${o.d.n}`;
            if(wrong.includes(o) || r.luck === o.d.n) keep(make(o, id, o.d), o.d.after, o.d.before);
            else if(r.kept) forget(id);
        }
        // Darts that were not seen at all; their picture is the last one of the round.
        [0, 1, 2].forEach(i => { if(unseen.includes(i)) keep(make({ right: darts[i] }, `${key}-x${i}`), r.end, null); else if(r.kept) forget(`${key}-x${i}`); });
        r.kept = r.kept || wrong.length > 0 || unseen.length > 0 || !!luck;
    }

    const app = () => [...document.scripts].map(s => /([\w-]+)\.js\?v=(\d+)/.exec(s.src)).filter(m => m && ['vision', 'stand', 'camera'].includes(m[1])).map(m => `${m[1]} ${m[2]}`).join(', ');

    // --- KEEPING THEM ---
    // In the browser's database; where that is refused, a few in memory for as long as the page is open.
    let base = null, work = Promise.resolve(), count = null;
    const memory = new Map();
    const opened = () => base = base || new Promise(ok => {
        try {
            const q = indexedDB.open('darts_samples', 1);
            q.onupgradeneeded = () => q.result.createObjectStore('darts', { keyPath: 'id' }).createIndex('at', 'at');
            q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); };
            q.onerror = q.onblocked = () => ok(null);
        } catch(e) { ok(null); }
    });
    // go gets the store and returns a request; the promise has its result when all of it is on the disk.
    const run = (db, go, mode = 'readwrite') => new Promise((ok, fail) => {
        const t = db.transaction('darts', mode), q = go(t.objectStore('darts'));
        t.oncomplete = () => ok(q && q.result);
        t.onerror = t.onabort = () => fail(t.error || new Error('storage'));
    });
    const next = (go) => work = work.then(go).catch(e => { console.warn('Samples:', e); });

    function keep(rec, after, before) {
        if(!after) return;
        next(async () => {
            const [a, b] = await Promise.all([after, before]);
            if(!a) return;
            const all = { ...rec, after: a, before: b, bytes: a.blob.size + (b ? b.blob.size : 0) }, db = await opened();
            if(!db) { memory.set(all.id, all); while(memory.size > 20) memory.delete(memory.keys().next().value); return; }
            try { await run(db, s => s.put(all)); }
            catch(e) { await trim(db, 0.8); await run(db, s => s.put(all)); } // the phone is full: some old ones go
            await trim(db);
        });
    }
    const forget = (id) => next(async () => { const db = await opened(); if(db) await run(db, s => s.delete(id)); else memory.delete(id); });

    // The oldest go first.
    async function trim(db, share = 1) {
        let n = 0, bytes = 0;
        await run(db, s => { s.index('at').openCursor(null, 'prev').onsuccess = ({ target: { result: c } }) => {
            if(!c) return;
            n++; bytes += c.value.bytes;
            if(n > MOST * share || bytes > BYTES * share) c.delete();
            c.continue();
        }; });
    }
    const all = async () => { await work; const db = await opened(); return db ? run(db, s => s.index('at').getAll(), 'readonly') : [...memory.values()]; };

    // --- ONE FILE ---
    const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for(let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n; });
    function crc(bytes) {
        let c = -1;
        for(let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8;
        return (c ^ -1) >>> 0;
    }
    const bytesOf = (...list) => { // pairs of a number and how many bytes it takes
        const out = [];
        for(let i = 0; i < list.length; i += 2) for(let k = 0; k < list[i + 1]; k++) out.push(Math.floor(list[i] / 256 ** k) % 256);
        return new Uint8Array(out);
    };

    // A zip whose files are not squeezed, which would do nothing to a JPEG: a header before each, and the list of them at the end.
    function zip(files) {
        const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
        const parts = [], list = [];
        let at = 0, long = 0;
        for(const { name, blob, crc } of files) {
            const title = new TextEncoder().encode(name), about = [20, 2, 0, 2, 0, 2, time, 2, day, 2, crc, 4, blob.size, 4, blob.size, 4, title.length, 2, 0, 2];
            const head = bytesOf(0x04034b50, 4, ...about), entry = bytesOf(0x02014b50, 4, 20, 2, ...about, 0, 2, 0, 2, 0, 2, 0, 4, at, 4);
            parts.push(head, title, blob);
            list.push(entry, title);
            at += head.length + title.length + blob.size;
            long += entry.length + title.length;
        }
        return new Blob([...parts, ...list, bytesOf(0x06054b50, 4, 0, 2, 0, 2, files.length, 2, files.length, 2, long, 4, at, 4, 0, 2)], { type: 'application/zip' });
    }

    async function save() {
        const list = await all(), files = [];
        if(!list.length) return;
        const about = list.map((r, i) => {
            const pic = (what) => {
                if(!r[what]) return null;
                const { blob, crc, ...its } = r[what], file = `${String(i + 1).padStart(3, '0')}-${what}.jpg`;
                files.push({ name: file, blob, crc });
                return { file, ...its };
            };
            const { bytes, id, at, ...rest } = r;
            return { id, at: new Date(at).toISOString(), ...rest, after: pic('after'), before: pic('before') };
        });
        const text = new Blob([JSON.stringify({ app: 'darts-pictures', version: 1, points: BoardMath.CAL, darts: about }, null, 1)]);
        files.unshift({ name: 'darts.json', blob: text, crc: crc(new Uint8Array(await text.arrayBuffer())) });
        const file = new File([zip(files)], `darts-pictures-${new Date().toISOString().slice(0, 10)}.zip`, { type: 'application/zip' });
        if(matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file] }); return; }
            catch(e) { if(e.name === 'AbortError') return; } // not this kind of file here: then it is downloaded
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }

    const clear = () => showConfirm({ title: 'Delete pictures?', message: '', confirmText: 'Delete', danger: true, onConfirm: () => {
        next(async () => { const db = await opened(); if(db) await run(db, s => s.clear()); memory.clear(); });
        refresh();
    } });

    function toggle() {
        on = !on;
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch(e) {} // then it is on until the page is closed
        if(!on) { [now, calm].forEach(drop); now = calm = null; spare.length = 0; rounds.clear(); }
        refresh();
    }

    // The buttons, with the others that are about what has been saved.
    const buttons = () => `<button type="button" class="secondary ${on ? 'on' : ''}" onclick="Samples.toggle()" title="Keeps pictures of corrected darts on this device">Keep pictures</button>
        ${count ? `<button type="button" class="secondary" onclick="Samples.save()">Save ${count}</button><button type="button" class="secondary delete" onclick="Samples.clear()">Delete</button>` : ''}`;
    function tools() {
        refresh();
        return `<div class="data-tools" id="sample-tools">${buttons()}</div>`;
    }
    async function refresh() {
        try { await work; const db = await opened(); count = db ? await run(db, s => s.count(), 'readonly') : memory.size; } catch(e) { count = 0; }
        if(byId('sample-tools')) byId('sample-tools').innerHTML = buttons();
    }

    return { frame: quietly(frame), look: quietly(look), moved: quietly(moved), ended: quietly(ended), all, save, clear, toggle, tools, get on() { return on; } };
})();
