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
            const text = k.trim(), old = got.get(text), fit = add(old ? old.fit : OUT, add(s.b, s.n));
            got.set(text, { text, fit, s: fit });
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

    // [{text, p}], the likeliest first. All that is clearly said in the game comes out in the game's words, and the rest as it sounds.
    function texts(lp, grammar, words) {
        const free = plain(lp);
        if(!free.length) return [];
        const game = within(lp, grammar);
        if(game.length && game[0].fit - free[0].fit >= -GAME - LONGER * Math.max(0, game[0].text.length - FROM)) return game;
        const loose = ofWords(lp, words);
        return loose.length && loose[0].fit - free[0].fit > -WORDS ? loose : free;
    }

    // Which of these words was it, if any? words: {word: meaning}, grammar: of those words.
    function which(lp, words, grammar, least = -6) {
        const free = plain(lp), top = {};
        within(lp, grammar).forEach(({ text, fit }) => { const w = text.replace(/ /g, ''), m = words[w]; if(!top[m] || top[m].fit < fit) top[m] = { w, fit }; });
        const [a, b] = Object.values(top).sort((x, y) => y.fit - x.fit);
        return a && free.length && a.fit - free[0].fit > least && (!b || a.fit - b.fit > 1) ? a.w : null;
    }

    // As loud as the network is used to.
    function level(sound) {
        let mean = 0, sum = 0;
        for(const v of sound) mean += v / sound.length;
        for(const v of sound) sum += (v - mean) ** 2;
        const dev = Math.sqrt(sum / sound.length + 1e-7);
        return sound.map(v => (v - mean) / dev);
    }

    return { level, texts, which, readWords, plain, within, ofWords };
})();
if(typeof module !== 'undefined') module.exports = SpeechLetters;
