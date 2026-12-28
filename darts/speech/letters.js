// Speech to text with the small Finnish network, which gives the likeliness of each letter for every 1/50 s of sound.
// What was said is looked for three ways: all that can be said in the game, loose words, and letters as they come.
const SpeechLetters = (() => {
    const CHARS = ' abcdefghijklmnopqrstuvwxyzäåö', NONE = 31, SIZE = 34, OUT = -1e9; // NONE: no new letter here, SIZE: numbers for each step
    const IS = Object.fromEntries([...CHARS].map((c, i) => [c, i]));
    const add = (a, b) => a < -1e8 ? b : b < -1e8 ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));
    const GAME = 4, WORDS = 5; // how much worse than plain letters what can be said in the game, or loose words, may fit
    const LONGER = 0.3, FROM = 10; // and for each letter after the first ones: ordinary talk does not come that near by chance
    const RARE = 0.3; // how much a rare word costs

    // Goes through the sound keeping the likeliest texts. grow(state, text, put) tells what may follow each.
    // b: ends in no new letter, n: ends in its last letter. cost is what the words of it cost.
    function search(lp, width, first, grow) {
        const total = (s) => add(s.b, s.n) + s.cost;
        let now = new Map([['', { b: 0, n: OUT, last: -1, cost: 0, at: first }]]);
        for(let t = 0; t + SIZE <= lp.length; t += SIZE) {
            const next = new Map();
            const put = (text, b, n, last, cost, at) => {
                const o = next.get(text);
                if(o) { o.b = add(o.b, b); o.n = add(o.n, n); } else next.set(text, { b, n, last, cost, at });
            };
            for(const [text, s] of now) {
                const all = add(s.b, s.n);
                put(text, all + lp[t + NONE] , OUT, s.last, s.cost, s.at);
                if(!text) put('', all + lp[t], OUT, -1, 0, s.at); // a pause before the first word
                else put(text, OUT, s.n + lp[t + s.last], s.last, s.cost, s.at);
                grow(s, text, (c, at, cost = s.cost, least = -14) => {
                    const p = lp[t + c];
                    if(p > least) put(text + CHARS[c], OUT, (c === s.last ? s.b : all) + p, c, cost, at);
                });
            }
            now = new Map([...next].sort((x, y) => total(y[1]) - total(x[1])).slice(0, width));
        }
        return now;
    }

    const best = (map, n) => {
        const list = [...map.values()].sort((a, b) => b.s - a.s).slice(0, n), sum = list.reduce((a, x) => a + Math.exp(x.s - list[0].s), 0);
        return list.map(x => ({ text: x.text, fit: x.fit, p: Math.exp(x.s - list[0].s) / sum }));
    };

    function plain(lp) {
        const got = new Map();
        search(lp, 24, null, (s, text, put) => { for(let c = text ? 0 : 1; c < 30; c++) if(c || s.last) put(c, null, 0, -9); }).forEach((s, k) => {
            const text = k.trim(), old = got.get(text), fit = add(old ? old.fit : OUT, add(s.b, s.n));
            if(text) got.set(text, { text, fit, s: fit });
        });
        return best(got, 6);
    }

    // Only what the grammar knows (SpeechCore.sayings).
    function within(lp, grammar) {
        const got = new Map();
        search(lp, 40, '', (s, text, put) => {
            const so = grammar.next(s.at);
            for(const c of so.to) put(IS[c], s.at + c);
            if(text && s.last && (so.edge || so.end)) put(0, s.at, 0, -99);
        }).forEach((s, k) => {
            if(!grammar.next(s.at).end) return;
            // With or without a pause between the words it is the same thing.
            const text = k.trim(), old = got.get(s.at), one = add(s.b, s.n), fit = add(old ? old.fit : OUT, one), top = !old || one > old.one;
            got.set(s.at, { text: top ? text : old.text, one: top ? one : old.one, fit, s: fit });
        });
        return best(got, 12);
    }

    // The words are lines of "word cost"; read into a tree of letters.
    function readWords(file) {
        const root = { to: [] };
        file.trim().split('\n').forEach(line => {
            const [word, cost] = line.split(' ');
            let n = root;
            for(const ch of word) {
                let next = n.to.find(([c]) => c === IS[ch]);
                if(!next) n.to.push(next = [IS[ch], { to: [] }]);
                n = next[1];
            }
            n.cost = -RARE * Number(cost);
        });
        return root;
    }

    function ofWords(lp, root) {
        const got = new Map();
        search(lp, 60, root, (s, text, put) => {
            for(const [c, n] of s.at.to) put(c, n, s.cost, -12);
            if(s.at.cost !== undefined) put(0, root, s.cost + s.at.cost, -99);
        }).forEach((s, k) => {
            const open = k && s.last !== 0;
            if(!k || (open && s.at.cost === undefined)) return;
            const text = k.trim(), fit = add(s.b, s.n), all = fit + s.cost + (open ? s.at.cost : 0), old = got.get(text);
            if(!old || old.s < all) got.set(text, { text, fit, s: all });
        });
        return best(got, 8);
    }

    // How well a text fits its sound, 0-1. What noise is heard as fits far worse than what was said, the more so the shorter it is.
    const clear = (x) => ({ ...x, clear: Math.max(0, Math.min(1, 1 + x.fit / (1.5 + 0.35 * x.text.replace(/ /g, '').length))) });

    // [{text, p, clear}], the likeliest first. All that is clearly said in the game comes out in the game's words, and the rest as it sounds.
    function texts(lp, grammar, words) {
        const free = plain(lp);
        if(!free.length) return [];
        const game = within(lp, grammar);
        if(game.length && game[0].fit - free[0].fit >= -GAME - LONGER * Math.max(0, game[0].text.length - FROM)) return game.map(clear);
        const loose = ofWords(lp, words);
        return (loose.length && loose[0].fit - free[0].fit > -WORDS ? loose : free).map(clear);
    }

    // What the small net of the orders heard (orders.onnx), next to the other readings. It knows nothing else, so it hears them in noise
    // where the large one gives up. Very sure, it is that order; less sure, it is one that was half heard, which counts when it is said again.
    const ORDERS = [null, ['kumoa', /kumo|peru/, 'kumoa peruuta'], ['palauta', /palaut|uudelle/, 'palauta'], ['seuraava', /seuraav|vaih|valmis/, 'seuraava vaihto'], ['ohi', /ohi|huti/], ['kolme ohi', /(kolm|kaik|lop|muut|puu).*(ohi|huti)/],
        ['tyhjennä kierros', /tyhjen|nollaa/, 'tyhjennä nollaa'], ['tauko', /tauko|pysäy/, 'tauko'], ['jatka', /jatk/, 'jatka jatketaan']];
    const SURE = 0.87, ALONE = 0.75, HALF = 0.55, BOTH = 0.45;
    const NUMBER = /tripla|tupla|bulli|k[yi]t|kym|toist|seits|kahde|kahek|yhde|yhek/;
    // How many letters apart two words are.
    function apart(a, b) {
        let row = Array.from({ length: b.length + 1 }, (_, i) => i);
        for(let i = 1; i <= a.length; i++) row = row.reduce((next, v, j) => j ? [...next, Math.min(v + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))] : [i], []);
        return row[b.length];
    }
    // "Tunua", "tonoa": no such words, but kumoa with a letter or two misheard. When most of the readings are that and it is clear, it needs no other proof than that the small net does not rule it out.
    const NEARLY = /^(?:(?:ei|hei|no|eiku|hups) )?[ktp][uo][mn]{1,2}[ouv]{1,2}[aä]$/, NEAR = 0.6, SEEMS = 0.05;
    function nearly(texts, likely, sec) {
        const some = texts.filter(t => NEARLY.test(t.text)), p = some.reduce((a, t) => a + t.p, 0), clear = Math.max(0, ...some.map(t => t.clear));
        if(sec > 1.6 || p < NEAR || clear < 0.4 || likely[1] < SEEMS || some.some(t => /kumoa/.test(t.text))) return null;
        return [{ text: 'kumoa', p, clear }, ...texts.filter(t => !some.includes(t))];
    }
    // sec: how long it was. A word all by itself is more often an order than one in a sentence.
    function withOrder(texts, likely, sec = 9) {
        const near = nearly(texts, likely, sec);
        if(near) return near;
        let k = 1;
        for(let i = 2; i < ORDERS.length; i++) if(likely[i] > likely[k]) k = i;
        const q = likely[k], top = texts[0], [text, word, close] = ORDERS[k], same = texts.filter(t => word.test(t.text)), sum = same.reduce((a, t) => a + t.p, 0);
        // The large one has heard the same, or something close to it like "tunoa": together they are sure.
        const both = q >= (k === 6 ? ALONE : BOTH) && (sum > 0.3 || (close && texts.slice(0, 3).some(t => t.p > 0.1 && t.text.split(' ').some(w => w.length > 3 && close.split(' ').some(o => apart(w, o) <= (o.length > 6 ? 3 : 2))))));
        const sure = both || q >= (sec < 1.4 && k !== 5 && k !== 6 ? ALONE : SURE); // three misses end the turn, and clearing takes all darts away: those must be surer
        // What is clearly something else stays that, and so does a number or another order. "Ohi" may be the end of "kolme ohi".
        const other = !same.includes(top) && top && top.p > 0.5 && !/^(se |ei )?(meni|se|no|hei|ei|nyt)$/.test(top.text) && (top.clear >= 0.4 && q < SURE || NUMBER.test(top.text) || ORDERS.some((o, i) => i && i !== k && o[1].test(top.text) && !(k === 5 && i === 4 && q >= ALONE)));
        if(!(sure || q >= HALF) || other) return texts;
        // "Toka meni ohi": where the large one has heard the word too, it knows better what was said around it.
        const p = sure ? 0.85 : 0.4, clear = sure ? 0.6 : 0.2;
        const list = texts.map(t => same.includes(t) ? { ...t, p: t.p * (1 - p) + p * t.p / sum, clear: Math.max(t.clear, clear) } : { ...t, p: t.p * (1 - p) });
        return (same.length ? list : [{ text, p, clear }, ...list]).sort((a, b) => b.p - a.p);
    }

    // As loud as the network is used to.
    function level(sound) {
        let mean = 0, sum = 0;
        for(const v of sound) mean += v / sound.length;
        for(const v of sound) sum += (v - mean) ** 2;
        const dev = Math.sqrt(sum / sound.length + 1e-7);
        return sound.map(v => (v - mean) / dev);
    }

    return { level, texts, withOrder, readWords, plain, within, ofWords };
})();
if(typeof module !== 'undefined') module.exports = SpeechLetters;
