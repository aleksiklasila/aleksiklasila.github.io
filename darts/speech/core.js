// Speech to text: the sums around the neural network (sound to mel picture, network output to words).
// Plain functions without a page, used by speech-worker.js.
const SpeechCore = (() => {
    const RATE = 16000, HOP = 160, WIN = 400, FFT = 512, BINS = FFT / 2 + 1, MELS = 128;
    const STEP = 1280, GAP = 6400;
    const BLANK = 8192, WIDTH = 1024, STATE = 640;

    // --- SOUND TO MEL PICTURE (the same steps the network was trained with) ---
    const hann = Float64Array.from({ length: FFT }, (_, i) => {
        const k = i - (FFT - WIN) / 2;
        return k < 0 || k >= WIN ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * k / (WIN - 1));
    });
    const toMel = (f) => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) * 27 / Math.log(6.4);
    const toHz = (m) => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
    const filters = Array.from({ length: MELS }, (_, i) => {
        const top = toMel(RATE / 2), [a, b, c] = [0, 1, 2].map(k => toHz(top * (i + k) / (MELS + 1)));
        const list = [];
        for(let k = 0; k < BINS; k++) {
            const f = k * RATE / FFT, v = Math.min((f - a) / (b - a), (c - f) / (c - b));
            if(v > 0) list.push([k, v * 2 / (c - a)]);
        }
        return list;
    });
    const cos = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FFT));
    const sin = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.sin(2 * Math.PI * i / FFT));

    function fft(re, im) {
        for(let i = 1, j = 0; i < FFT; i++) {
            let bit = FFT >> 1;
            for(; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if(i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
        }
        for(let len = 2; len <= FFT; len <<= 1) {
            const half = len >> 1, step = FFT / len;
            for(let i = 0; i < FFT; i += len) for(let k = 0; k < half; k++) {
                const a = i + k, b = a + half, c = cos[k * step], s = sin[k * step];
                const x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
                re[b] = re[a] - x; im[b] = im[a] - y;
                re[a] += x; im[a] += y;
            }
        }
    }

    function mel(audio) {
        const frames = Math.floor(audio.length / HOP), out = new Float32Array(MELS * frames);
        const re = new Float64Array(FFT), im = new Float64Array(FFT), power = new Float64Array(BINS);
        for(let t = 0; t < frames; t++) {
            for(let i = 0; i < FFT; i++) {
                const p = t * HOP + i - FFT / 2;
                re[i] = p < 0 || p >= audio.length ? 0 : (audio[p] - (p ? 0.97 * audio[p - 1] : 0)) * hann[i];
                im[i] = 0;
            }
            fft(re, im);
            for(let k = 0; k < BINS; k++) power[k] = re[k] * re[k] + im[k] * im[k];
            for(let m = 0; m < MELS; m++) {
                let sum = 0;
                for(const [k, w] of filters[m]) sum += power[k] * w;
                out[m * frames + t] = Math.log(sum + 2 ** -24);
            }
        }
        for(let m = 0; m < MELS; m++) {
            const row = out.subarray(m * frames, (m + 1) * frames);
            let mean = 0, dev = 0;
            for(const v of row) mean += v / frames;
            for(const v of row) dev += (v - mean) ** 2;
            dev = Math.sqrt(dev / Math.max(1, frames - 1)) + 1e-5;
            for(let t = 0; t < frames; t++) row[t] = (row[t] - mean) / dev;
        }
        return { data: out, frames };
    }

    // --- NETWORK OUTPUT TO WORDS ---
    // Only what English and Finnish are written with: a lone Finnish word could otherwise come out in Russian.
    const writable = (vocab) => vocab.usable = vocab.usable || Uint8Array.from({ length: BLANK }, (_, i) => /^[\x20-\x7eåäöÅÄÖ▁’]+$/.test(vocab[i] || '') ? 1 : 0);
    const readVocab = (text) => {
        const list = [];
        text.split('\n').forEach(line => { const m = line.match(/^(.*) (\d+)$/); if(m) list[Number(m[2])] = m[1]; });
        return list;
    };

    // Words the network rarely saw in its training get a small push: spoken Finnish numbers and darts words.
    // Anything else can still be said, this only settles close calls ("kakskyt" and not "2 k").
    // likely: words that fit the game just now; they get more of it.
    const plant = (likely) => {
        const ones = [['yksi', 'yks'], ['kaksi', 'kaks'], ['kolme'], ['neljä'], ['viisi', 'viis'], ['kuusi', 'kuus'],
            ['seitsemän', 'seittemän'], ['kahdeksan', 'kaheksan'], ['yhdeksän', 'yheksän']];
        const tens = ['kaks', 'kol', 'nel', 'viis', 'kuus', 'seit', 'kaheksan', 'yheksän'].map(w => w + 'kyt')
            .concat(['kaksi', 'kolme', 'neljä', 'viisi', 'kuusi', 'seitsemän', 'kahdeksan', 'yhdeksän'].map(w => w + 'kymmentä'));
        const words = ['ykkönen', 'kakkonen', 'kolmonen', 'nelonen', 'vitonen', 'kutonen', 'seiska', 'kasi', 'ysi', 'kymppi', 'kymmenen',
            'ykköstä', 'kakkosta', 'kolmosta', 'nelosta', 'vitosta', 'kutosta', 'kakskymppiä', 'kakskymppi', 'kakskymppinen',
            'tripla', 'tupla', 'bulli', 'napakymppi', 'ulkobulli', 'huti', 'ohi', 'peru', 'peruuta', 'kumoa', 'seuraava', 'paljonko', 'jäljellä', 'vuoro', 'tilanne', 'heitän', 'uusintaottelu', 'revanssi', 'uusi', 'peli', 'sinkku', 'sata', 'nolla',
            'triple', 'treble', 'double', 'bullseye', 'bull', 'busted', 'undo', 'miss', 'missed', 'twenty', 'thirty', 'forty', 'fifty',
            'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'twenties'];
        ones.flat().forEach(w => words.push(w, `${w}toista`));
        ['yks', 'kaks', 'kolme', 'neljä', 'viis', 'kuus', 'seittemän', 'kaheksan', 'yheksän'].forEach(w => words.push(`${w}toist`));
        tens.forEach(t => { words.push(t, `sata${t}`); ones.flat().forEach(o => words.push(t + o, `sata${t}${o}`)); });
        ones.flat().forEach(o => words.push(`sata${o}`));
        const root = {};
        words.forEach(w => { let n = root; for(const c of w) n = n[c] = n[c] || {}; n.$ = true; });
        // The rings decide the most and are the hardest to hear.
        ['tripla', 'triplat', 'triplaa', 'tupla', 'tuplat', 'tuplaa', 'triple', 'treble', 'double', 'ulkobulli', 'bulli', 'bullseye'].forEach(w => {
            let n = root;
            for(const c of w) { n = n[c] = n[c] || {}; n.ring = true; }
            n.$ = true;
        });
        // So short that there is little to hear.
        ['huti', 'ohi', 'peru', 'kumoa', 'yks', 'sinkku', 'seiska'].forEach(w => {
            let n = root;
            for(const c of w) { n = n[c]; n.brief = true; }
        });
        likely.forEach(w => {
            let n = root;
            for(const c of w) { n = n[c] = n[c] || {}; n.likely = true; }
            n.$ = true;
        });
        return root;
    };
    const planted = new Map();
    function hintsFor(likely) {
        const key = likely.join();
        if(!planted.has(key)) {
            if(planted.size > 20) planted.clear();
            planted.set(key, plant(likely));
        }
        return planted.get(key);
    }
    const TUNE = { push: 0.45, ring: 1.8, brief: 0.8, likely: 1.6, letters: 12, beam: 5, branch: 4, blank: 0.4, wide: 16 }; // push per letter (more for the rings and for words so brief that there is little to hear), up to this many letters; blank: against leaving words out, as in "kaheksan[kyt]"

    // Follows a word letter by letter. The push is taken back when the word turns out to be something else.
    function follow(state, piece, hints) {
        let { node, len, got } = state, gain = 0;
        for(const raw of piece.toLowerCase()) {
            if(raw === '▁' || !/[a-zåäö]/.test(raw)) { // the word ends here
                if(node && !node.$) gain -= got;
                node = raw === '▁' ? hints : null; len = got = 0;
            } else if(node) {
                if(node[raw]) {
                    node = node[raw];
                    const more = len++ < TUNE.letters ? (node.ring ? TUNE.ring : node.likely ? TUNE.likely : node.brief ? TUNE.brief : TUNE.push) : 0;
                    gain += more; got += more;
                } else { gain -= got; node = null; len = got = 0; }
            }
        }
        return { node, len, got, gain };
    }

    // How loud the loudest quarter is.
    function loudness(sound) {
        const list = [];
        for(let i = 0; i + 400 <= sound.length; i += 400) {
            let sum = 0;
            for(let j = i; j < i + 400; j++) sum += sound[j] * sound[j];
            list.push(sum / 400);
        }
        list.sort((a, b) => b - a);
        const n = Math.max(1, list.length >> 2);
        return Math.sqrt(list.slice(0, n).reduce((a, b) => a + b, 0) / n) || 1e-6;
    }

    // --- WHAT CAN BE SAID ---
    // A small grammar of the game: the network can be asked how well the sound fits anything in it, letter by letter.
    // A node is { to: letter -> nodes, or: nodes that are as good as this one, end }.
    const letters = (s) => s.toLowerCase().replace(/[^a-zåäö0-9]/g, '');
    function grammar(build) {
        let count = 0;
        const node = () => ({ id: count++, to: {}, or: [], end: false }), root = node();
        // Adds a row of choices after a node; gives the node after them. A choice is a word, '' for none, or a function that adds more.
        const row = (from, ...choices) => choices.reduce((at, list) => {
            const next = node();
            next.edge = true; // between words
            [].concat(list).forEach(w => {
                if(typeof w === 'function') { w(at).or.push(next); return; }
                let n = at;
                for(const c of letters(w)) { const m = node(); (n.to[c] = n.to[c] || []).push(m); n = m; }
                n.or.push(next);
            });
            return next;
        }, from);
        build((...choices) => { row(root, ...choices).end = true; }, row);
        const all = (list) => { const got = new Map(), add = (n) => { if(!got.has(n.id)) { got.set(n.id, n); n.or.forEach(add); } }; list.forEach(add); return [...got.values()]; };
        const step = (list, text) => { for(const c of text) { list = all(list.flatMap(n => n.to[c] || [])); if(!list.length) break; } return list; };
        const known = new Map([['', all([root])]]), ways = new Map();
        const after = (so) => { if(!known.has(so)) known.set(so, step(after(so.slice(0, -1)), so.slice(-1))); return known.get(so); };
        const whole = (so) => !!so && after(so).some(n => n.end);
        // The pieces that lead on, or put a full stop after it.
        function onward(so, first, vocab, usable) {
            const key = first ? '^' : so;
            if(!ways.has(key)) {
                const list = [], from = after(so);
                for(let i = 0; i < BLANK; i++) if(usable[i]) {
                    const p = letters(vocab[i]);
                    if(p ? from.some(n => n.to[p[0]] || n.or.length) && step(from, p).length : vocab[i] === '▁' ? first || from.some(n => n.edge) : /^[.!?]$/.test(vocab[i]) ? whole(so) : vocab[i] === ',' && !first && from.some(n => n.edge)) list.push(i);
                }
                ways.set(key, list);
            }
            return ways.get(key);
        }
        return { onward, whole };
    }

    const lists = new Map(); // grammars of a few words
    function oneOf(words) {
        const key = words.join();
        if(!lists.has(key)) lists.set(key, grammar(say => say(words)));
        return lists.get(key);
    }

    const known = {}; // the grammars of the game
    // round: a whole round or its sum may be said too, as when nothing has been put in yet; 'clock': what is said in Around the Clock.
    const sayings = (round = false) => known[round] = known[round] || grammar((say, row) => {
        const ones = [['yksi', 'yks', 'ykkönen'], ['kaksi', 'kaks', 'kakkonen'], ['kolme', 'kolmonen'], ['neljä', 'nelonen'], ['viisi', 'viis', 'vitonen', 'viitonen'], ['kuusi', 'kuus', 'kutonen', 'kuutonen'],
            ['seitsemän', 'seittemän', 'seiska'], ['kahdeksan', 'kaheksan', 'kasi'], ['yhdeksän', 'yheksän', 'ysi']];
        const teens = ones.flatMap(l => l.slice(0, 2)).filter(w => !/nen$|ka$|si$/.test(w) || /^(yksi|kaksi|viisi|kuusi)$/.test(w)).flatMap(w => [`${w}toista`, `${w}toist`]);
        const twenty = ['kaksikymmentä', 'kakskyt', '20'], digits = Array.from({ length: 19 }, (_, i) => `${i + 1}`);
        const number = [...ones.flat(), 'kymmenen', 'kymppi', ...teens, ...twenty, ...digits], ring = ['tripla', 'tupla'];
        const dart = (at) => row(at, [(a) => row(a, ['', 'sinkku', ...ring], number), 'ohi', 'huti', 'bulli', 'napakymppi', 'ulkobulli', 'tuplabulli']);
        const place = ['eka', 'ensimmäinen', 'toka', 'toinen', 'kolmas', 'vika', 'viimeinen'], not = ['ei ollu', 'ei ollut', 'ei oo', 'ei ole', 'ei', 'se ei ollu', 'se ei ollut'];
        say(['', 'ei', 'ei vaan', 'ei vain', 'eiku', 'ei kun', 'se oli', 'ei se oli', 'eiku se oli', 'oli', 'se on', 'no', 'se meni', 'siis se oli', 'väärin', 'kyllä se oli', 'mun mielestä se oli'], dart);
        say(['kyl se', 'kyllä se', ''], dart, ['oli', 'se oli']);
        say(['korjaa', 'vaihda', 'laita', 'se', 'toi', 'hei', 'ei kun', 'eiku'], place, ['', 'oli'], dart);
        say(['ei se ollut', 'ei se ollu'], dart, 'se oli', dart);
        say(['eihän se', 'ei se'], dart, 'ollut vaan', dart);
        say(place, ['oli', 'on', '', 'olikin', 'meni', 'oli kyllä', 'oli muuten'], dart);
        say(place, 'oli', dart, ['ei', 'eikä'], dart);
        say(['', 'se oli'], dart, ['eikä', 'ei'], dart);
        say(not, dart, 'vaan', dart);
        say(not, ring, 'vaan', ['sinkku', ...ring]);
        say(place, 'oli', ['sinkku', ...ring]);
        if(round === 'clock') {
            const hit = ['osuma', 'osui', 'osu', 'ohi', 'huti'], many = ['yks', 'yksi', 'kaks', 'kaksi', 'kolme'];
            say(['', 'eka'], hit, ['', 'ja', 'sitten', 'toka'], hit, ['', 'ja', 'sitten', 'vika', 'kolmas'], hit);
            say(['yks', 'yksi'], ['osuma', 'huti', 'ohi']);
            say(many.slice(2), ['osumaa', 'hutia', 'ohi', 'osui']);
            say(many, ['osuma', 'osumaa'], ['ja', ''], many, ['huti', 'hutia', 'ohi']);
            say(['kaikki', 'kaikki kolme', 'kaikki meni'], ['ohi', 'osui', 'osu', 'huti']);
            say(['eka', 'toka', 'vika', 'kolmas', 'viimeinen'], ['osui', 'osu', 'ohi', 'meni ohi'], ['', 'muut ohi', 'muut osui', 'loput ohi', 'loput osui']);
            say(['pelkkiä huteja', 'pelkkiä osumia', 'ei osumia', 'ei yhtään osumaa', 'ei yhtään', 'ei osunu yhtään', 'ohi kaikki', 'vain yks osuma']);
            const field = ['ohi', 'huti', 'osuma', ...number, 'bulli'];
            say(field, ['', 'ja', 'sitten'], field, ['', 'ja', 'sitten'], field);
            say(field, ['', 'ja'], field);
        } else if(round) {
            say(['', 'heitin', 'tuli', 'no', 'ensin', 'eka', 'sieltä tuli', 'sain', 'merkkaa'], dart, ['', 'ja', 'sitten', 'toka'], dart, ['', 'ja', 'sitten', 'ja vielä', 'sitten vielä', 'lopuks', 'kolmas', 'vika'], dart);
            const tens = [['kaksikymmentä', 'kakskyt'], ['kolmekymmentä', 'kolkyt'], ['neljäkymmentä', 'nelkyt', 'neljäkyt'], ['viisikymmentä', 'viiskyt'], ['kuusikymmentä', 'kuuskyt'], ['seitsemänkymmentä', 'seitkyt', 'seittemänkyt'], ['kahdeksankymmentä', 'kaheksankyt', 'kasikyt'], ['yhdeksänkymmentä', 'yheksänkyt', 'ysikyt']];
            const small = [...ones.flat(), 'kymmenen', 'kymppi', ...teens], below = (at) => row(at, [...small, (a) => row(a, tens.flat(), ['', ...ones.flat()])]);
            say(['', 'yhteensä', 'se oli', 'se on', 'tuli', 'sain', 'no niin', 'merkkaa', 'laita', 'heitin'], [below, (at) => row(at, ['sata', 'satanen']), (at) => row(at, 'sata', below), Array.from({ length: 160 }, (_, i) => `${i + 21}`)].flat(), ['', 'pistettä']);
        }
        say(['kumoa', 'peru', 'peruuta', 'seuraava', 'ohi meni', 'se meni ohi', 'uusi peli', 'uusintaottelu', 'otetaan revanssi', 'revanssi', 'kenen vuoro', 'kuka heittää', 'mikä on tilanne', 'mikä tilanne',
            'paljonko on jäljellä', 'paljon jäljellä', 'paljonko mulla on vielä', 'mitä mun pitää heittää', 'mitä heitän', 'mihin kannattaa heittää']);
    });

    const logSum = (a, b) => a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b));

    let heardLast = {};
    const written = (h, vocab) => h.ids.slice(h.from).map(i => vocab[i]).join('').replace(/<[^>]*>/g, '').replace(/▁/g, ' ').trim();

    // The likeliest texts for the sound: [{text, p}], p being the share of each.
    // before: sound heard earlier. It is not written down, but tells the network who speaks and in which language;
    // a lone "viis" would otherwise come out as "peace".
    async function transcribe({ ort, encoder, decoder, vocab }, sound16k, { beam = TUNE.beam, branch = TUNE.branch, before = null, likely = [], only = null } = {}) {
        const hints = hintsFor(likely);
        if(only) { beam = TUNE.wide; branch = 8; }
        const lead = before ? Math.round((before.length + GAP) / STEP) : 0; // in steps of the network's output
        const audio = before ? new Float32Array(lead * STEP + sound16k.length) : sound16k;
        if(before) { // as loud as the new sound, or it would drown out quiet speech
            const gain = Math.min(4, loudness(sound16k) / loudness(before));
            for(let i = 0; i < before.length; i++) audio[i] = before[i] * gain;
            audio.set(sound16k, lead * STEP);
        }
        const usable = writable(vocab), mark = `${audio.length} ${lead} ${audio.reduce((a, v, i) => i % 997 ? a : a * 0.9 + v, 0)}`;
        if(heardLast.mark !== mark) { // the slowest part; the same sound is often asked about again
            const { data, frames } = mel(audio);
            if(frames < 16) return [];
            heardLast = { mark, enc: await encoder.run({
                audio_signal: new ort.Tensor('float32', data, [1, MELS, frames]),
                length: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1])
            }) };
        }
        const enc = heardLast.enc, sound = enc.outputs.data, steps = enc.outputs.dims[2], end = Math.min(steps, Number(enc.encoded_lengths.data[0]));
        // at[t]: the texts so far that have used up the sound until step t.
        const at = Array.from({ length: end + 1 }, () => new Map());
        const start = Math.max(0, lead - 2); // in the silence between the two
        const put = (t, h) => {
            if(h.at < start && t > start) t = start;
            h.at = t;
            const list = at[Math.min(t, end)], old = list.get(h.key);
            if(!old) list.set(h.key, h);
            else { h.logp = logSum(h.logp, old.logp); list.set(h.key, h.logp - old.logp > 0.7 ? h : Object.assign(old, { logp: h.logp })); }
        };
        put(0, { key: '', ids: [], logp: 0, push: 0, word: { node: hints, len: 0, got: 0 }, s1: new Float32Array(2 * STATE), s2: new Float32Array(2 * STATE), stay: 0, at: 0, from: 0 });
        const rank = (h) => h.logp + h.push;
        const top = (map, n) => [...map.values()].sort((a, b) => rank(b) - rank(a)).slice(0, n);
        for(let t = 0; t < end; t++) {
            if(before && t === start && at[t].size) { // the earlier words are settled, the new ones start here
                const h = top(at[t], 1)[0];
                at[t] = new Map([[h.key, { ...h, logp: 0, push: 0, from: h.ids.length, stay: 0 }]]);
            }
            for(let round = 0; round < 4 && at[t].size; round++) { // a text may grow without using up sound
                let list = top(at[t], beam);
                list = list.filter(h => rank(h) > rank(list[0]) - (only ? 25 : 9));
                at[t] = new Map();
                const n = list.length, frame = new Float32Array(n * WIDTH), a = new Float32Array(2 * n * STATE), b = new Float32Array(2 * n * STATE);
                list.forEach((h, k) => {
                    for(let i = 0; i < WIDTH; i++) frame[k * WIDTH + i] = sound[i * steps + t];
                    for(let l = 0; l < 2; l++) {
                        a.set(h.s1.subarray(l * STATE, (l + 1) * STATE), (l * n + k) * STATE);
                        b.set(h.s2.subarray(l * STATE, (l + 1) * STATE), (l * n + k) * STATE);
                    }
                });
                const res = await decoder.run({
                    encoder_outputs: new ort.Tensor('float32', frame, [n, WIDTH, 1]),
                    targets: new ort.Tensor('int32', Int32Array.from(list, h => h.ids.length ? h.ids[h.ids.length - 1] : BLANK), [n, 1]),
                    target_length: new ort.Tensor('int32', new Int32Array(n).fill(1), [n]),
                    input_states_1: new ort.Tensor('float32', a, [2, n, STATE]), input_states_2: new ort.Tensor('float32', b, [2, n, STATE])
                });
                const all = res.outputs.data, size = all.length / n, n1 = res.output_states_1.data, n2 = res.output_states_2.data;
                list.forEach((h, k) => {
                    const out = all.subarray(k * size, (k + 1) * size), best = [];
                    let max = -Infinity, sum = 0;
                    for(let i = 0; i <= BLANK; i++) if(out[i] > max && (i === BLANK || usable[i])) max = out[i];
                    for(let i = 0; i <= BLANK; i++) if(i === BLANK || usable[i]) sum += Math.exp(out[i] - max);
                    const norm = max + Math.log(sum);
                    if(only) best.push(...only.onward(letters(h.ids.slice(h.from).map(i => vocab[i]).join('')), h.ids.length === h.from, vocab, usable));
                    else for(let i = 0; i < BLANK; i++) if(usable[i] && out[i] > norm - 8) best.push(i);
                    best.sort((x, y) => out[y] - out[x]);
                    let dMax = -Infinity, dSum = 0;
                    for(let d = 0; d < 5; d++) dMax = Math.max(dMax, out[BLANK + 1 + d]);
                    for(let d = 0; d < 5; d++) dSum += Math.exp(out[BLANK + 1 + d] - dMax);
                    const skips = [0, 1, 2, 3, 4].map(d => [d, out[BLANK + 1 + d] - dMax - Math.log(dSum)]).filter(s => s[1] > -2.5);
                    for(const [d, lp] of skips) put(t + Math.max(1, d), { ...h, logp: h.logp + out[BLANK] - norm + lp, push: h.push - TUNE.blank, stay: 0 });
                    if(h.stay >= 4) return;
                    const pick = (from) => {
                        const s = new Float32Array(2 * STATE);
                        for(let l = 0; l < 2; l++) s.set(from.subarray((l * n + k) * STATE, (l * n + k + 1) * STATE), l * STATE);
                        return s;
                    };
                    let s1 = null, s2 = null;
                    best.slice(0, 24).map(i => ({ i, w: follow(h.word, vocab[i] || '', hints) })).sort((x, y) => out[y.i] + y.w.gain - out[x.i] - x.w.gain)
                        .slice(0, branch).forEach(({ i, w }) => {
                            s1 = s1 || pick(n1); s2 = s2 || pick(n2);
                            for(const [d, lp] of skips) put(t + d, {
                                key: `${h.key},${i}`, ids: [...h.ids, i], logp: h.logp + out[i] - norm + lp, push: h.push + w.gain,
                                word: w, s1, s2, stay: d ? 0 : h.stay + 1, at: h.at, from: h.from
                            });
                        });
                });
            }
        }
        if(only) { // how well the sound fits each of them
            const fit = new Map();
            at[end].forEach(h => {
                const text = written(h, vocab), so = letters(text);
                if(!only.whole(so)) return;
                const old = fit.get(so);
                fit.set(so, old ? { text: old.at > h.logp ? old.text : text, at: Math.max(old.at, h.logp), fit: logSum(old.fit, h.logp) } : { text, at: h.logp, fit: h.logp });
            });
            return [...fit.values()].sort((a, b) => b.fit - a.fit).slice(0, 12);
        }
        const texts = new Map();
        const fits = new Map(); // without the push
        top(at[end], 12).forEach(h => {
            const push = h.push + follow(h.word, '▁', hints).gain;
            const text = written(h, vocab);
            texts.set(text, texts.has(text) ? logSum(texts.get(text), h.logp + push) : h.logp + push);
            fits.set(text, fits.has(text) ? logSum(fits.get(text), h.logp) : h.logp);
        });
        const list = [...texts].map(([text, s]) => ({ text, s })).sort((a, b) => b.s - a.s);
        const total = list.reduce((a, x) => a + Math.exp(x.s - list[0].s), 0);
        return list.map(x => ({ text: x.text, p: Math.exp(x.s - list[0].s) / total, fit: fits.get(x.text) })).filter(x => x.p > 0.002);
    }

    // Hears the sound several times: alone (null) and after other speech. Each hears some things better, so all have a say.
    // sure: it is enough when one text has this share. Without it, when the first two write the same.
    async function listen(model, audio, leads = [null], sure = 0, likely = []) {
        const plain = (text) => text.toLowerCase().replace(/[^a-zåäö0-9]+/g, ' ').trim();
        const top = (list) => {
            const sums = {};
            list.forEach(({ text, p }) => { const t = plain(text); sums[t] = (sums[t] || 0) + p; });
            return Object.entries(sums).sort((a, b) => b[1] - a[1])[0] || ['', 0];
        };
        const heard = [], mixed = () => {
            const all = new Map();
            heard.forEach(list => list.forEach(({ text, p }) => {
                const t = text.replace(/^[\s.,?!]+/, '');
                if(t) all.set(t, (all.get(t) || 0) + p / heard.length);
            }));
            return [...all].map(([text, p]) => ({ text, p })).sort((a, b) => b.p - a.p);
        };
        for(const before of leads) {
            heard.push(await transcribe(model, audio, { before, likely }));
            if(sure) { if(top(mixed())[1] >= sure) break; }
            else if(heard.length === 2) {
                const [a, b] = heard.map(top);
                if(a[0] && a[0] === b[0] && a[1] + b[1] > 1.2) break;
            }
        }
        return mixed();
    }

    // Which of these words was it, if any? For one short word that came out as something else: "peru" as "never".
    // The network tells how well the sound fits each word, next to what it would write itself.
    async function which(model, audio, words, before, least = -6) {
        const free = await transcribe(model, audio, { before }), fit = await transcribe(model, audio, { before, only: oneOf(Object.keys(words)) });
        const best = {};
        fit.forEach(({ text, fit: s }) => { const w = letters(text), m = words[w]; if(!best[m] || best[m].s < s) best[m] = { w, s }; });
        const [a, b] = Object.values(best).sort((x, y) => y.s - x.s);
        return a && free.length && a.s - free[0].fit > least && (!b || a.s - b.s > 1) ? a.w : null;
    }

    // What of all that can be said in the game was it most likely? With how well it fits next to what the network would write by itself.
    async function guess(model, audio, before, round = false) {
        const free = await transcribe(model, audio, { before }), list = await transcribe(model, audio, { before, only: sayings(round) });
        const total = list.reduce((a, x) => a + Math.exp(x.fit - list[0].fit), 0);
        return { gap: list.length ? list[0].fit - (free.length ? free[0].fit : -40) : -99, free: free.length ? free[0].text : '', texts: list.map(x => ({ text: x.text, p: Math.exp(x.fit - list[0].fit) / total })) };
    }

    // A second opinion on something unclear: the same sound a little faster, which the network often hears differently.
    function again(model, audio, before, likely) {
        const n = Math.floor(audio.length * 0.88), fast = new Float32Array(n);
        for(let i = 0; i < n; i++) {
            const at = i / 0.88, j = Math.floor(at), part = at - j;
            fast[i] = audio[j] * (1 - part) + (audio[j + 1] || 0) * part;
        }
        return listen(model, fast, [before], 0, likely);
    }

    return { RATE, TUNE, mel, readVocab, transcribe, listen, again, which, guess, sayings };
})();
if(typeof module !== 'undefined') module.exports = SpeechCore;
