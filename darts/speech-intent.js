// From free talk about a round to what the app should do. English and Finnish may be mixed, and words
// that say nothing about the score are skipped: "no mä heitin tripla kakskyt ja sit vitosen, viimeinen meni ohi".
// Every reading becomes one of these actions:
//   { do: 'total', total }          the round as one number (BUST for a bust)
//   { do: 'darts', darts }          the round dart by dart
//   { do: 'add', darts }            the next darts of a round that has been started
//   { do: 'set', darts: {1: dart} } corrects single darts, by their place
//   { do: 'undo' } and { do: 'next' }; 'total', 'darts', 'add' and 'set' can also have next: true
const SpeechIntent = (() => {
    const BUST = -1;
    const IMPOSSIBLE = [163, 166, 169, 172, 173, 175, 176, 178, 179];
    const isField = (n) => (n >= 0 && n <= 20) || n === 25 || n === 50;
    const isDart = (n) => isField(n) || (n <= 40 && n % 2 === 0) || (n <= 60 && n % 3 === 0);
    const possible = (n) => n >= 0 && n <= 180 && !IMPOSSIBLE.includes(n);

    // --- NUMBER WORDS ---
    const EN = {
        zero: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
        eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
        twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, ton: 100
    };
    const EN_MANY = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6, sevens: 7, eights: 8, nines: 9, tens: 10 };
    Object.keys(EN).forEach(w => { if(EN[w] >= 11 && EN[w] < 100) EN_MANY[w.replace(/y$/, 'ie') + 's'] = EN[w]; });
    const HOMOPHONES = { won: 1, to: 2, too: 2, tree: 3, free: 3, for: 4, fore: 4, sex: 6, ate: 8 };
    const FI = {
        yksi: 1, yks: 1, yhden: 1, yhtä: 1, kaksi: 2, kaks: 2, kahden: 2, kahta: 2, kolme: 3, kolmen: 3, kolmea: 3, kol: 3,
        neljä: 4, neljän: 4, neljää: 4, nelj: 4, nel: 4, viisi: 5, viis: 5, vies: 5, vis: 5, vi: 5, viiden: 5, viittä: 5, kuusi: 6, kuus: 6, koos: 6, kous: 6, kuuden: 6, kuutta: 6,
        seitsemän: 7, seittemän: 7, seitsemää: 7, seitsemä: 7, seittemä: 7, seit: 7, kahdeksan: 8, kaheksan: 8, kaheksa: 8, kaheks: 8, kahdeksaa: 8,
        yhdeksän: 9, yheksän: 9, yheksä: 9, yheks: 9, yhdeksää: 9,
        seiska: 7, kasi: 8, ysi: 9
    };
    const U = Object.keys(FI).sort((a, b) => b.length - a.length).join('|');
    const TEN = 'kymmentä|kymmenen|kymment|kymmen|kymme|kymppiin|kymppinen|kymppistä|kymppisen|kymppiä|kymppi|kympin|kympiä|kympia|kympit|kympi|kymp|kym|kytä|kytt|kyt|kyd|kut|kud|kit|ki|ky|k';
    const FI_NUMBER = new RegExp(`^(sata)?(?:(${U})(${TEN}))?(?:(${U})(toista|toist|toiste|tasta|tosta)?|(kymmenen|kymppi|kymppiin|kymppiä|kympin|kympit|kymmenes))?$`);
    const FI_RUN = new RegExp(`^(${U})(${U})$`); // "kaheksanviis"
    const NOUNS = [[/^y+kk?ö/, 1], [/^kakko/, 2], [/^kolmo/, 3], [/^nelo/, 4], [/^vii?to/, 5], [/^kuu?to/, 6], [/^seisk/, 7], [/^kasi/, 8], [/^ysi/, 9]];
    const NOUN_END = /^(y+kk?ö|kakko|kolmo|nelo|vii?to|kuu?to)(ne|nen|neen|neja|seen|sen|sta|stä|set|sia|siä|sel|sella|sellä|ni|s|n|si)?$|^(seiska|kasi|ysi)(n|an|in|a|ä|t|oja|eja|iä|ia|lla|llä|ni)?$/;

    function numberWord(w) {
        if(w in EN) return { n: EN[w], en: true };
        if(w in EN_MANY) return { n: EN_MANY[w], many: true };
        if(NOUN_END.test(w)) return { n: NOUNS.find(([re]) => re.test(w))[1], noun: true, many: /(sta|stä|sia|siä|a|ä)$/.test(w) && !/^seiska$/.test(w) };
        if(/^(nolla|nollan|nollaa)$/.test(w)) return { n: 0 };
        if(/^(satanen|satasen|satku|satkun|sada|sadan|sataa)$/.test(w)) return { n: 100 };
        const m = w.match(FI_NUMBER), run = w.match(FI_RUN);
        if(!m && run && FI[run[1]] > 3) return { n: FI[run[1]] * 10 + FI[run[2]] };
        if(!m || (m[3] === 'k' && !m[4] && !/^(nel|kol|seit)$/.test(m[2]))) return null;
        // Nobody says "nel" for four: the end of "nelkyt" was lost.
        if(m[4] && !m[2] && !m[5] && /^(nel|kol|seit)$/.test(m[4])) return { n: (m[1] ? 100 : 0) + FI[m[4]] * 10, clipped: true };
        const n = (m[1] ? 100 : 0) + (m[2] ? FI[m[2]] * 10 : 0) + (m[4] ? FI[m[4]] + (m[5] ? 10 : 0) : 0) + (m[6] ? 10 : 0);
        return { n, noun: /kymp/.test(w), many: /kymp.*[aä]$/.test(w), once: /kympp?i$/.test(w) };
    }

    // --- OTHER WORDS THAT MATTER ---
    const KEYS = [
        ['triple', /^(tripl\w*|trebl\w*|tribl\w*|kolminkertai\w*)$/], ['double', /^(doubl\w*|dubl\w*|tupl\w*|topl\w*|tubl\w*|tukl\w*|dupl\w*|kaksinkertai\w*)$/],
        ['bull', /^(bull\w*|pulli\w*|napa|napaan|napakymp\w*|inner)$/], ['outer', /^(outer\w*|ulko\w*|ulom\w*|vihre\w*|half)$/],
        ['single', /^(singl\w*|sinkku\w*|yksinkertai\w*)$/], ['top', /^tops?$/],
        ['miss', /^(miss|missed|misses|missing|missasin|missas|missi|s?oh+i+|ohja|ohitse|huti\w*|hudit|hudin|hutei\w*|hutia|wide|outside|seinään|seinä\w*|lattia\w*)$/],
        ['zero', /^(nothing|none|nada|zilch)$/], ['bust', /^(bust|busts|busted|pusted|bustas\w*|bustaa|bustattu)$/],
        ['plus', /^(plus|plussa|and|ja|sekä|\+)$/], ['then', /^(then|sitten|sit|also|vielä|lisäksi)$/], ['again', /^(twice|kahesti|kahdesti|thrice|kolmesti)$/], ['times', /^(times|x|×|\*|kertaa|kerran)$/],
        ['total', /^(total|totals|equals|makes|totally|altogether|yhteensä|yhteen|summa|eli|=)$/],
        ['wait', /^(eikun|eiku|eikä|wait|sorry|actually|anteeksi|korjaan|korjaus|tarkoitan|meinaan|siis|[ao]ho\w*|ohsa|hups\w*|oops|whoops|olikin)$/],
        ['left', /^(remaining|remains|left|jäljellä|jäljelle|jäi|jää|jäis|jäisi)$/], ['tool', /^(darts?|arrows?|throws?|tikka\w*|tikal\w*|heittoa|heitolla|heittoo|nuol\w*)$/],
        ['first', /^(first|eka|ekaks|ekaksi|ekan|ekalla|ensin|ensimmäi\w*)$/], ['second', /^(second|toka|tokan|tokalla|toinen|toisella|toisen)$/],
        ['third', /^(third|kolmas|kolmannen|kolmannella)$/], ['last', /^(last|final|viimeinen|viimeisen|viimeisellä|viimonen|vika|vikan)$/],
        ['undo', /^(undo|peru|perus+e|perusin|peruuta\w*|peruta|perutaan|kumoa|poista|delete|remove|cancel|clear|erase|pyyhi)$/],
        ['next', /^(next|seuraava|seuraavan|seuraavalle|seuraavaks|seuraavaksi|valmis|confirm|vahvista|hyväksy|submit)$/]
    ];

    // Words the network wrote slightly wrong: one letter off, two in long ones.
    const KNOWN = (() => {
        const list = [...Object.keys(EN), ...Object.keys(EN_MANY), 'triple', 'treble', 'double', 'bullseye'].filter(w => w.length >= 7);
        ['yksi', 'kaksi', 'kolme', 'neljä', 'viisi', 'kuusi', 'seitsemän', 'seittemän', 'kahdeksan', 'kaheksan', 'yhdeksän', 'yheksän',
            'kaks', 'kol', 'nel', 'viis', 'kuus', 'seit'].forEach((w, i, all) => {
            list.push(`${w}kyt`, `${w}kymmentä`, `${w}toista`, `${w}toist`);
            if(i < 12) all.filter(o => o !== 'kol' && o !== 'nel' && o !== 'seit').forEach(o => list.push(`${w}kyt${o}`));
            else all.filter(o => o !== 'kol' && o !== 'nel' && o !== 'seit').forEach(o => list.push(`${w}kyt${o}`, `${w}kymmentä${o}`));
        });
        list.push('ysitoista', 'ysitoist', 'ykkönen', 'kakkonen', 'kolmonen', 'nelonen', 'vitonen', 'kutonen', 'vitosen', 'ykkösen', 'kolmosen', 'kakkosen', 'tripla', 'tupla', 'napakymppi', 'kakskymppiä', 'kakskymppi');
        return [...new Set(list)];
    })();
    function distance(a, b, max) {
        if(Math.abs(a.length - b.length) > max) return 9;
        let row = Array.from({ length: b.length + 1 }, (_, i) => i);
        for(let i = 1; i <= a.length; i++) {
            const next = [i];
            for(let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            row = next;
        }
        return row[b.length];
    }
    function nearest(w) {
        if(w.length < 6) return null;
        const max = w.length >= 9 ? 2 : 1;
        const longer = KNOWN.filter(k => k.startsWith(w)); // the end was cut off
        if(longer.length === 1) return longer[0];
        let best = null, off = max + 1;
        for(const k of KNOWN) { const d = distance(w, k, max); if(d < off) { off = d; best = k; } }
        return best;
    }

    // --- TEXT TO TOKENS ---
    const PHRASES = [
        [/\bega\b/g, 'eka'], [/\b(toga|tooka)\b/g, 'toka'], [/\b(eka|toka)(?=(heitto|tikka))/g, '$1 '],
        [/(yksi|yks|kaksi|kaks|kolme|neljä|viisi|viis|kuusi|kuus|seitsemän|seittemän|kahdeksan|kaheksan|yhdeksän|yheksän) to(i|is|ist)?(?=[\s.,])/g, '$1toista'],
        [/\ba buck\b/g, 'one hundred'], [/\b(off|missed) the (board|island|target)\b/g, 'missed'],
        [/(?<=(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|teen|ty)[,.]?) no,? (?=(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty)\b)/g, ' wait '],
        [/\bone (in|on|at) (the|a) /g, ' '], [/\b(two|three|2|3) (in|on|at) (the|a) /g, '$1 times '],
        [/\b(two|2|kaksi|kaks) (first|last|others?|ekaa?|ega|ensimmäistä|viimeistä|vikaa|muuta)\b/g, ' pair '],
        [/\bone (oh|o) (?=\w)/g, 'one hundred '],
        [/bull'?s[ -]?eyes?/g, 'bullseye'], [/hären ?silmä|härän ?silmä/g, 'bullseye'], [/\bout(er| a) (ball|bull|bowl|bell)\b/g, 'outer bull'], [/\btom (?=(twenty|thirty|forty|fifty|sixty|seventy|eighty)\b)/g, 'ton '], [/ulko ?[bp]ul\S*?(ja)?(?=\s|$|[.,])/g, 'ulkobulli $1'],
        [/\b(ei ku[a-z]*|ei ole\w*|ei oo\w*|ei okka|ei vaan|no wait|i mean|or rather|my bad)\b/g, ' wait '], [/\b(take (that|it) back|go back|ota pois)\b/g, ' undo '],
        [/\bunder (that|it)\b/g, ' undo '], [/(yksi|yks|kaksi|kaks|kolme|neljä|viisi|viis|kuusi|kuus|seitsemän|kahdeksan|yhdeksän) k[yt]*[tk]*y*ks\w*/g, '$1kyt yksi'],
        [/\bthat'?s (it|all)\b/g, ' next '], [/\bsiinä (se|kaikki)\b/g, ' next '],
        [/\b(meni|meneekin|heitin|heitti|meinas)( \S+)? yli\b|\bmenyli\w*|\byli meni\b|\b(went|go|gone) over\b|\btoo (much|many)\b|\bliikaa\b/g, ' bust '],
        [/(meni|menivät|went|go|flew)( \S+)? (ohi|past|wide|outside)/g, ' ohi '], [/\b(ei osunu\w*|en osunu\w*|did(n't| not) hit|did(n't| not) score)( (mikään|mihinkään|mitään|yksikään|anything|any|any of them))?/g, ' miss '],
        [/\b(no score|no points|ei mitään|ei yhtään|ei pisteitä|not a single|none of them)\b/g, ' nothing '],
        [/\b(first|second|third|last|other|this|that|next|final) one\b/g, '$1'], [/\b(one|yks|yksi) (of them|was|is|hit|landed|oli|niistä|osui)\b/g, ' '],
        [/\b(the )?(rest|others?|both|loput|muut|molemmat)\b(?! (two|2|kaks))/g, ' '],
        [/\bboth\b|\bmolemmat\b/g, 'two'], [/\b(first|last|other|ekat|viimeiset|muut|toiset) (two|2|kaksi|kaks)\b/g, ' pair ']
    ];

    function tokens(text) {
        let s = ` ${text.toLowerCase().normalize('NFC').replace(/[’`]/g, "'").replace(/ü/g, 'y').replace(/[õ]/g, 'ö')} `;
        s = s.replace(/(\d)(k|km\w*|kym\w*|ky\w*)(?=[\s.,!?]|$)/g, (m, d) => `${d}0many `) // "2k", "22 km": spoken tens
            .replace(/(\d)k?köstä/g, '$1 ykköstä').replace(/(\d)k(ymppi\S*)/g, '$10many ')
            .replace(/2-?(?=(vito|kolmo|nelo|kuto|ykkö|kakko|seisk|ysi|kasi))/g, '20 ')
            .replace(/(\d)(k)yks\w*/g, '$10 yksi')
            .replace(/\b1st\b/g, 'first').replace(/\b2nd\b/g, 'second').replace(/\b3rd\b/g, 'third').replace(/(\d)th\b/g, '$1');
        PHRASES.forEach(([re, to]) => { s = s.replace(re, to); });
        s = s.replace(/(\d)'?s\b/g, '$1many ').replace(/(tripla|tupla|topla|triple|double|treble)(?=[a-zäö0-9]{2,})/g, '$1 ').replace(/\b([td])(\d{1,2})\b/g, (m, r, n) => `${r === 't' ? 'triple' : 'double'} ${n}`)
            .replace(/([a-zäö])(\d)/g, '$1 $2').replace(/(\d)(?!many)([a-zäö])/g, '$1 $2');
        const words = s.match(/\d+(?:many)?|[a-zåäö']+|[×*=+,;.]/g) || [];
        const out = [];
        let unknown = 0, doubt = 0;
        words.forEach((w, at) => {
            if(/^[,;.]$/.test(w)) { if(out.length && at < words.length - 1) out[out.length - 1].pause = true; return; }
            if(/^\d/.test(w)) { const d = w.replace('many', ''); out.push({ k: 'num', n: Number(d), digits: d, many: /many/.test(w) }); return; }
            if(w === 'pair') { out.push({ k: 'pair' }); return; }
            const key = KEYS.find(([, re]) => re.test(w));
            if(key) { out.push({ k: key[0] === 'top' ? 'num' : key[0], n: 20, w }); return; }
            const num = numberWord(w);
            if(num) { out.push({ k: 'num', ...num, w }); return; }
            const near = nearest(w);
            if(near) {
                doubt += 0.4;
                const k = KEYS.find(([, re]) => re.test(near));
                out.push(k ? { k: k[0], w: near } : { k: 'num', ...numberWord(near), w: near });
                return;
            }
            unknown++;
            if(out.length) out[out.length - 1].gap = true; // other words in between
            if(w in HOMOPHONES) out.push({ k: 'maybe', n: HOMOPHONES[w], w });
        });
        // "to" is a number only among nothing but numbers.
        const bare = out.filter(t => t.k === 'maybe').length === unknown && out.some(t => t.k === 'num' || t.k === 'triple' || t.k === 'double');
        const list = out.filter(t => t.k !== 'maybe' || bare).map(t => t.k === 'maybe' ? { ...t, k: 'num' } : t);
        // "treble nineteen three times"
        for(let i = 1; i + 1 < list.length; i++) {
            const after = list[i + 2];
            if(list[i].k === 'num' && (list[i].n === 2 || list[i].n === 3) && list[i + 1].k === 'times' && list[i - 1].k === 'num'
                && !(after && ['num', 'triple', 'double', 'bull', 'single'].includes(after.k))) list.splice(i, 2, { k: 'again', w: list[i].n === 3 ? 'thrice' : 'twice' });
        }
        return { list, unknown, doubt };
    }

    // --- TOKENS TO DARTS ---
    // Digits written together may be several numbers: "2020", "251". Every way to cut them, as few pieces as possible first.
    function cuts(d, max = 3) {
        if(!d) return [[]];
        if(!max) return [];
        const out = [];
        for(const len of [1, 2, 3]) {
            const part = d.slice(0, len), n = Number(part);
            if(part.length < len || part[0] === '0' || n > 180) continue;
            cuts(d.slice(len), max - 1).forEach(rest => out.push([n, ...rest]));
        }
        return out.sort((a, b) => a.length - b.length);
    }

    const plain = (n) => ({ val: n, mult: 1 });
    const tensAndOnes = (n) => n > 20 && n < 100 && n % 10 ? [n - n % 10, n % 10] : null;

    // The ways to understand one number: lists of values, each with a cost (how far-fetched it is).
    function ways(t) {
        const out = [{ v: [t.n], cost: t.n <= 180 ? 0 : 9 }];
        const two = tensAndOnes(t.n);
        if(two) out.push({ v: two, cost: 0.4 });
        if(t.digits && t.digits.length > 1) {
            cuts(t.digits).filter(c => c.length > 1).forEach(c => {
                out.push({ v: c, cost: 0.8 + 0.5 * c.length });
                if(c.length < 3 && tensAndOnes(c[0])) out.push({ v: [...tensAndOnes(c[0]), ...c.slice(1)], cost: 1.2 + 0.5 * c.length });
                if(c.length === 2 && (c[0] === 2 || c[0] === 3)) out.push({ v: Array(c[0]).fill(c[1]), cost: t.many ? 0 : t.n > 180 ? 0.8 : 2.5 });
            });
        }
        return out;
    }

    // All readings of the tokens as a list of darts: [{darts, cost, said}], said = a ring or the bull was named.
    function readings(list) {
        let all = [{ darts: [], cost: 0, said: false, at: 0 }];
        const done = [];
        for(let guard = 0; all.length && guard < 60; guard++) {
            const next = [];
            for(const r of all) {
                if(r.at >= list.length) { done.push(r); continue; }
                const go = (darts, used, cost = 0, said = false) => {
                    if(r.darts.length + darts.length <= 6) next.push({ darts: [...r.darts, ...darts], cost: r.cost + cost, said: r.said || said, at: r.at + used });
                };
                const a = list[r.at], b = list[r.at + 1], c = list[r.at + 2];
                const near = !a.pause && !a.gap;
                if(a.k === 'triple' || a.k === 'double') {
                    const mult = a.k === 'triple' ? 3 : 2;
                    if(b && b.k === 'bull') go([plain(50)], 2, 0, true);
                    else if(b && b.k === 'num') {
                        let any = false;
                        const two = tensAndOnes(b.n);
                        if(two && two[0] === 20 && two[1] < 4 && two[1] > 1 && c && c.k === 'num' && c.many) { // "tupla kakskyt, kaks ykköstä"
                            go([{ val: 20, mult }, ...Array(two[1]).fill(plain(c.n))], 3, 0, true);
                            continue;
                        }
                        // "tripla kaksi" may well have been "tripla kakskyt", whose end is easily lost
                        const options = b.n === 2 && !b.en && !b.noun ? [{ v: [2], cost: 0 }, { v: [20], cost: 0.4 }] : ways(b);
                        options.forEach(w => {
                            const [first, ...rest] = w.v;
                            if(first === 25 && mult === 2) { go([plain(50), ...rest.map(plain)], 2, w.cost, true); any = true; }
                            else if(first >= 1 && first <= 20) { go([{ val: first, mult }, ...rest.map(plain)], 2, w.cost, true); any = true; }
                        });
                        if(!any) go([], 1, 1.5);
                    } else go([], 1, 0.5);
                    continue;
                }
                if((a.k === 'outer' || a.k === 'single') && b && b.k === 'bull') { go([plain(25)], 2, 0, true); continue; }
                if(a.k === 'outer' && /ulko[bp]ul/.test(a.w)) { go([plain(25)], 1, 0, true); continue; }
                if(a.k === 'single') { go([], 1, 0, true); continue; }
                if(a.k === 'bull') { if(a.w !== 'inner') go([plain(50)], 1, 0, true); else go([], 1); continue; }
                if(a.k === 'miss') {
                    if(b && b.k === 'pair') go([plain(0), plain(0)], 2);
                    else go([plain(0)], 1);
                    continue;
                }
                if(a.k === 'pair') { if(b && b.k === 'miss') go([plain(0), plain(0)], 2); else go([], 1, 0.3); continue; }
                if(a.k === 'again') { // "triple twenty twice"
                    const last = r.darts[r.darts.length - 1];
                    go(last ? Array(/^(thr|kol)/.test(a.w) ? 2 : 1).fill(last) : [], 1);
                    continue;
                }
                if(a.k !== 'num') { go([], 1); continue; }
                if(a.n === 1 && !a.digits && near && b && b.k === 'num' && b.noun && !b.many) { go([], 1); continue; } // "yks vitonen"= a five

                if(b && b.k === 'tool' && a.n <= 3) { go([], 2); continue; } // "with three darts"
                if(a.n >= 1 && a.n <= 3 && !a.digits?.[1]) {
                    if(b && b.k === 'miss' && near) { go(Array(a.n).fill(plain(0)), 2); go([plain(a.n), plain(0)], 2, 0.9); continue; }
                    if(a.n > 1) { // "two twenties", "kaks tripla kakskymppiä", "3 times 20"
                        const times = b && b.k === 'times' ? 1 : 0, x = list[r.at + 1 + times], y = list[r.at + 2 + times];
                        const ring = x && (x.k === 'triple' || x.k === 'double') ? 1 : 0, what = ring ? y : x;
                        if(what && (near || times) && (what.k === 'num' || what.k === 'bull')) {
                            const mult = ring ? (x.k === 'triple' ? 3 : 2) : 1;
                            const n = what.k === 'bull' ? 50 : what.n, many = what.many || times;
                            if(n && (!ring || n <= 20) && (many || what.once || ring || what.k === 'bull')) {
                                go(Array(a.n).fill(0).map(() => ({ val: n, mult })), 2 + times + ring, many ? 0 : 0.35, ring > 0 || what.k === 'bull');
                                if(many) continue;
                                go([plain(a.n)], 1, 0.5);
                                continue;
                            }
                        }
                    }
                }
                // "one hundred and eighty", "sata kaheksankyt"
                let i = r.at, n = a.n;
                if(n === 1 && b && b.k === 'num' && b.n === 100 && !a.pause) { i++; n = 100; }
                if(n === 100) {
                    const rest = [];
                    let j = i + 1;
                    if(list[j] && list[j].k === 'plus' && !list[j].pause) j++;
                    while(list[j] && list[j].k === 'num' && !list[j - 1].pause && rest.length < 2 && list[j].n < 100
                        && (!rest.length || (rest[0] % 10 === 0 && rest[0] >= 20 && list[j].n < 10))) { rest.push(list[j].n); j++; }
                    n += rest.reduce((x, y) => x + y, 0);
                    go([plain(n)], (rest.length ? j : i + 1) - r.at);
                    continue;
                }
                // "one eighty", "one twenty five"
                if(n === 1 && !a.many && (a.en || a.digits) && b && b.k === 'num' && !b.many && ((b.n >= 20 && b.n <= 80) || (b.n > 9 && b.en)) && !a.gap) {
                    const ones = b.n % 10 === 0 && b.n >= 20 && c && c.k === 'num' && !c.many && c.n < 10 && c.n > 0 && !b.pause && !b.gap ? c.n : 0;
                    go([plain(100 + b.n + ones)], ones ? 3 : 2, a.pause ? 2 : 0);
                    go([plain(1)], 1, a.pause ? 0 : 1.5);
                    continue;
                }
                // "twenty six" is one number, but may be two darts as well
                if(n >= 20 && n < 100 && n % 10 === 0 && !a.many && b && b.k === 'num' && b.n > 0 && b.n < 10 && !b.many && (near || a.clipped)) {
                    const counts = c && (b.n === 2 || b.n === 3) && ((c.k === 'num' && c.many) || c.k === 'triple' || c.k === 'double' || c.k === 'times');
                    if(!counts) go([plain(n + b.n)], 2, b.noun ? 0.4 : 0);
                    go([plain(n)], 1, counts || b.noun ? 0 : 0.4);
                    continue;
                }
                // "kakskyt [ja] kaks ykköstä" written as "22 ykköstä"
                const two = tensAndOnes(n);
                if(two && (two[1] === 2 || two[1] === 3) && b && b.k === 'num' && b.many) { go([plain(two[0]), ...Array(two[1]).fill(plain(b.n))], 2); continue; }
                // "kaheksankyt viis" can lose its middle: "kahdeksan viis"
                if(!a.digits && !a.en && !a.noun && n >= 4 && n <= 9 && near && b && b.k === 'num' && !b.en && !b.noun && !b.digits && b.n > 0 && b.n < 10) {
                    const three = list.filter(t => t.k === 'num').length === 3; // then it is just dart by dart
                    go([plain(n * 10 + b.n)], 2, three ? 0.8 : 0.2);
                    go([plain(n)], 1, three ? 0 : 0.2);
                    continue;
                }
                if(n === 2 && !a.en && !a.noun && !a.many) go([plain(20)], 1, 0.7); // "kaks" for "kakskyt"
                // "kaks neljä, kolme" is written "24 kolme": together with one more number it makes three darts
                const alone = list.filter(t => t.k === 'num' || t.k === 'miss').length === 2 && !list.some(t => t.k === 'triple' || t.k === 'double');
                if(alone && a.digits && n > 20 && n < 100 && n % 10 && n !== 25 && !a.many) {
                    go([plain(Math.floor(n / 10)), plain(n % 10)], 1, 0.1);
                    go([plain(n)], 1, 0.3);
                    continue;
                }
                ways(a).forEach(w => go(w.v.map(plain), 1, w.cost));
            }
            all = next.sort((x, y) => x.cost - y.cost).slice(0, 60);
        }
        return done.concat(all.filter(r => r.at >= list.length)).sort((a, b) => a.cost - b.cost);
    }

    // --- DARTS TO ACTIONS ---
    const PLACES = { first: 1, second: 2, third: 3, last: 3 };
    const legal = (d) => isField(d.val) && (d.mult === 1 || (d.val >= 1 && d.val <= 20));
    const sum = (darts) => darts.reduce((a, d) => a + d.val * d.mult, 0);

    // ctx: sums = the round can be one number, x01, score = points left before the round, thrown = darts in so far (0 for a typed total)
    function read(text, ctx) {
        let { list, unknown, doubt } = tokens(text);
        const has = (k) => list.some(t => t.k === k), out = [];
        let base = doubt + Math.min(0.6, unknown * 0.04);
        const say = (action, cost, parts) => out.push({ action, cost: base + cost, parts });
        const scored = (t) => ['num', 'miss', 'bull', 'zero', 'bust'].includes(t.k) || (t.k === 'outer' && /ulko[bp]ul/.test(t.w));

        // Changes darts of the round that is in. A round given as a sum gets a new sum when its parts are known.
        const change = (darts, cost, more = {}) => {
            if(!ctx.typed) { say({ do: 'set', darts, ...more }, cost); return; }
            if(!ctx.parts || Object.keys(darts).some(n => n > ctx.parts.length)) { say({ do: 'none' }, cost); return; }
            const parts = ctx.parts.map((d, i) => darts[i + 1] || d);
            say({ do: 'total', total: sum(parts), ...more }, cost, parts);
        };

        // What comes after "no wait" replaces what was before.
        // One dart after several others only replaces the last of them: "tupla viis, kaks ja kolme, oho se olikin neljä".
        const w = list.map(t => t.k).lastIndexOf('wait');
        if(w !== -1) {
            const old = list.slice(0, w).filter(t => t.k !== 'wait'), fresh = list.slice(w + 1);
            const one = (l) => readings(l).find(r => r.darts.length);
            const now = ctx.parts || [], single = !old.some(scored) && fresh.some(scored) && !list.some(t => PLACES[t.k] || t.k === 'bust') && one(fresh);
            if(!fresh.some(scored)) list = old;
            else if(single && single.darts.length === 1 && legal(single.darts[0]) && now.length > 1) { // said a moment later: "oho, olikin neljä"
                change({ [now.length]: single.darts[0] }, single.cost);
                return out;
            }
            else {
                const a = old.some(scored) && !old.some(t => PLACES[t.k]) && one(old), b = one(fresh);
                if(a && b && !fresh.some(t => PLACES[t.k]) && a.darts.length > 1 && a.darts.length < 4 && b.darts.length === 1 && a.darts.every(legal) && legal(b.darts[0]) && !fresh.some(t => t.k === 'zero' || t.k === 'bust')) {
                    const darts = [...a.darts.slice(0, -1), b.darts[0]], said = a.said || b.said;
                    if(ctx.sums && !said) say({ do: 'total', total: sum(darts) }, a.cost + b.cost, darts);
                    else say({ do: 'darts', darts }, a.cost + b.cost);
                    base += 0.8; // or everything was meant to be replaced
                }
                list = old.length && old.every(t => PLACES[t.k]) ? [...old, ...fresh] : fresh;
            }
        }
        const lastScored = list.map(scored).lastIndexOf(true), next = list.slice(lastScored + 1).some(t => t.k === 'next');
        const go = next ? { next: true } : {};
        if(lastScored === -1) {
            if(has('undo')) say({ do: 'undo' }, 0);
            else if(next) say({ do: 'next' }, 0);
            return out;
        }
        if(ctx.x01 && has('bust')) { say({ do: 'total', total: BUST, ...go }, 0); return out; }
        list = list.filter(t => t.k !== 'bust' && t.k !== 'undo' && t.k !== 'next');
        if(list.some(t => t.k === 'zero')) {
            if(!list.some(t => t.k === 'num' && t.n > 0) && !has('bull')) { say(ctx.sums ? { do: 'total', total: 0, ...go } : { do: 'darts', darts: [0, 0, 0].map(plain), ...go }, 0); return out; }
            list = list.filter(t => t.k !== 'zero');
        }

        // "40 left" tells the score after the round.
        if(ctx.x01 && has('left') && ctx.score !== undefined) {
            readings(list).filter(r => r.darts.length === 1 && !r.said).slice(0, 1).forEach(r => {
                const total = ctx.score - r.darts[0].val;
                if(possible(total)) say({ do: 'total', total, ...go }, r.cost);
            });
            if(out.length) return out;
        }

        // "The second was a double six": every place is followed by its own dart.
        const places = list.map((t, i) => [t, i]).filter(([t]) => PLACES[t.k]);
        if(places.length && !list.slice(0, places[0][1]).some(scored)) {
            const parts = places.map(([t, i], k) => [PLACES[t.k], readings(list.slice(i + 1, k + 1 < places.length ? places[k + 1][1] : list.length)).find(r => r.darts.length && r.darts.every(legal))]);
            if(parts.every(([, r]) => r && r.darts.length === 1) && new Set(parts.map(p => p[0])).size === parts.length) {
                const darts = Object.fromEntries(parts.map(([n, r]) => [n, r.darts[0]])), cost = parts.reduce((a, p) => a + p[1].cost, 0);
                if(parts.length === 3) say(ctx.sums && !parts.some(p => p[1].said) ? { do: 'total', total: sum(Object.values(darts)), ...go } : { do: 'darts', darts: [1, 2, 3].map(n => darts[n]), ...go }, cost);
                else change(darts, cost, go);
                return out;
            }
        }

        // "20, 5 and 1 makes 26": the sum confirms the darts, or stands alone.
        const at = list.map(t => t.k).lastIndexOf('total');
        let claimed = null;
        if(at !== -1 && list.slice(at + 1).some(scored)) {
            const after = readings(list.slice(at + 1)).find(r => r.darts.length === 1 && !r.said);
            if(after && ctx.sums) {
                claimed = after.darts[0].val;
                if(possible(claimed)) say({ do: 'total', total: claimed, ...go }, after.cost);
                list = list.slice(0, at);
                if(!list.some(scored)) return out;
            } else if(!ctx.sums) list = list.slice(0, at).some(scored) ? list.slice(0, at) : list.slice(at + 1);
        }

        const free = 3 - ctx.thrown, more = list[0] && (list[0].k === 'then' || list[0].k === 'plus');
        readings(list).slice(0, 30).forEach(r => {
            const { darts } = r, n = darts.length, total = sum(darts);
            if(!n) return;
            const fits = n <= 3 && darts.every(legal);
            if(claimed !== null && (total !== claimed || !r.said)) return;
            const cost = claimed !== null ? r.cost - 1 : r.cost;
            const missesOnly = darts.every(d => d.val === 0);
            if(ctx.thrown && ctx.thrown < 3 && fits && n <= free && (more || r.cost < 0.36) && claimed === null) {
                say({ do: 'add', darts, ...go }, cost);
                if(more) return;
                r = { ...r, cost: r.cost + 0.7 };
            }
            if(!ctx.sums) { if(fits) say({ do: 'darts', darts: missesOnly && n === 1 && !ctx.thrown ? darts : darts, ...go }, r.cost); return; }
            if(fits && r.said) { say({ do: 'darts', darts, ...go }, claimed !== null ? cost : r.cost); return; }
            if(!possible(total)) return;
            const strange = n > 3 ? 2 : n > 1 && darts.some(d => !isDart(d.val * d.mult)) ? 0.6 : 0;
            say({ do: 'total', total, ...go }, r.cost + strange, fits ? darts : undefined);
        });
        return out;
    }

    // Weighs the readings of all texts the network found likely: [{action, p}], the best one first.
    function understand(texts, ctx) {
        const sums = new Map();
        let nothing = 0;
        texts.forEach(({ text, p }) => {
            const found = new Map();
            read(text, ctx).forEach(({ action, cost, parts }) => {
                const key = JSON.stringify(action), v = Math.exp(-2.2 * cost);
                if(!found.has(key) || found.get(key).v < v) found.set(key, { action, v, parts });
            });
            if(!found.size) { nothing += p; return; }
            const all = [...found.values()], total = all.reduce((a, f) => a + f.v, 0), best = Math.max(...all.map(f => f.v));
            all.forEach(({ action, v, parts }) => {
                const key = JSON.stringify(action), old = sums.get(key) || { action, p: 0, parts };
                old.p += p * v / total * Math.min(1, best);
                sums.set(key, old);
            });
        });
        const list = [...sums.values()].filter(a => a.action.do !== 'none').sort((a, b) => b.p - a.p);
        const all = list.reduce((a, x) => a + x.p, 0);
        return list.map(x => ({ action: x.action, parts: x.parts, p: x.p / all, heard: all / (all + nothing) })).filter(x => x.p > 0.02);
    }

    // How many darts' worth of words there are, to tell a finished round from a pause for thought.
    const count = (text) => tokens(text).list.filter(t => t.k === 'num' || t.k === 'miss' || t.k === 'bull').length;

    return { BUST, understand, read, count };
})();
if(typeof module !== 'undefined') module.exports = SpeechIntent;
