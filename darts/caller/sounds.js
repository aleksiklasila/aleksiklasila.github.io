// Finnish text into the sounds that the caller's network knows. Finnish is said as it is written, so a few rules do.
const CallerSounds = (() => {
    const VOWEL = /[aeiouyæø]/, TWO = /^(ai|ei|oi|ui|yi|æi|øi|au|eu|iu|ou|ey|iy|æy|øy|ie|uo|yø)$/;
    const ONES = ['nolla', 'yksi', 'kaksi', 'kolme', 'neljä', 'viisi', 'kuusi', 'seitsemän', 'kahdeksan', 'yhdeksän', 'kymmenen'];
    const number = (n) => n <= 10 ? ONES[n] : n < 20 ? `${ONES[n - 10]}toista` : n < 100 ? `${ONES[n / 10 | 0]}kymmentä${n % 10 ? ONES[n % 10] : ''}` : [...String(n)].map(d => ONES[d]).join(' ');
    // Names that are not said as they are written.
    const SAID = { charlie: 'tsaarli', charles: 'tsaarls', george: 'joorts', jack: 'jäk', jackie: 'jäki', john: 'jon', johnny: 'jonni', mike: 'maik', max: 'maks', chris: 'kris', christian: 'kristian', michael: 'maikel', zoe: 'soui', kate: 'keit', james: 'jeims', ryan: 'raian', kevin: 'kevin', steve: 'stiiv', dave: 'deiv', luke: 'luuk', player: 'pleijer', dj: 'deejii' };

    function word(w) {
        w = (SAID[w] || w).normalize('NFC').replace(/å/g, 'o').replace(/ä/g, 'æ').replace(/ö/g, 'ø').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/ch|sch|sh/g, m => m === 'ch' ? 'k' : 's').replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'kk').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/qu/g, 'kv').replace(/q/g, 'k').replace(/w/g, 'v').replace(/x/g, 'ks').replace(/z/g, 'ts').replace(/[^a-zæø]/g, '');
        if(!w) return [];
        if(!VOWEL.test(w)) return w.length > 3 ? [] : [...w].flatMap((c, i) => word({ b: 'bee', d: 'dee', f: 'äf', g: 'gee', h: 'hoo', j: 'jii', k: 'koo', l: 'äl', m: 'äm', n: 'än', p: 'pee', r: 'är', s: 'äs', t: 'tee', v: 'vee' }[c] || ''));
        const out = [];
        let nucleus = 0; // which syllable it is
        for(let i = 0; i < w.length; i++) {
            const c = w[i], n = w[i + 1];
            if(VOWEL.test(c)) {
                const first = !nucleus, prev = w[i - 1], glides = prev && VOWEL.test(prev) && TWO.test(prev + c) && !(out.glided);
                if(first) out.push('ˈ');
                const inFirst = first || (nucleus === 1 && glides);
                if(!glides) nucleus++;
                const loose = c === 'i' && !inFirst && !glides && n !== 'i' && !TWO.test(c + n);
                // "Tapio": a j is heard between the two.
                if(prev === 'i' && !glides && prev !== c) out.push('ʲ');
                out.push(loose ? 'ɪ' : c);
                out.glided = glides;
                if(n === c) { out.push('ː'); i++; out.glided = true; }
            } else {
                out.glided = false;
                if(c === 'n' && n === 'k') out.push('ŋ');
                else if(c === 'n' && n === 'g') { out.push('ŋ'); i++; if(VOWEL.test(w[i + 1] || '')) out.push('ŋ'); }
                else if(c === 'g') out.push('ɡ');
                else out.push(c);
                if(n === c) { out.push('kpt'.includes(c) ? 'ː' : c === 'g' ? 'ɡ' : c); i++; }
            }
        }
        return [...out];
    }

    // null: there is nothing in it that could be said.
    function of(text) {
        const words = text.toLowerCase().replace(/\d+/g, n => ` ${number(Number(n))} `).split(/[^\p{L}\p{M}]+/u).map(word).filter(w => w.length);
        return words.length ? words.flatMap((w, i) => i ? [' ', ...w] : w) : null;
    }
    return { of };
})();
if(typeof module !== 'undefined') module.exports = CallerSounds;
