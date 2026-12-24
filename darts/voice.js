// Say the round out loud: "1 plus 2", "20 5 ja 1", "triple 20, 5, 1", "satakahdeksankymmentä".
// The browser's own speech recognition writes it down, the rest here turns the words into a score.
const Voice = (() => {
    // --- WORDS TO NUMBERS (English and Finnish are always both understood) ---
    const WORDS = {
        zero: 0, nil: 0, nothing: 0, miss: 0, missed: 0, nolla: 0, ohi: 0, huti: 0, hudit: 0,
        one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
        eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
        twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, ton: 100,
        kymmenen: 10, kymppi: 10, kymppiä: 10, sata: 100, satanen: 100,
        ykkönen: 1, kakkonen: 2, kolmonen: 3, nelonen: 4, vitonen: 5, viitonen: 5, kutonen: 6, kuutonen: 6, seiska: 7, kasi: 8, ysi: 9
    };
    const HOMOPHONES = { won: 1, to: 2, too: 2, tree: 3, free: 3, for: 4, fore: 4, sex: 6, ate: 8 };
    const UNITS = {
        yksi: 1, yks: 1, yhden: 1, kaksi: 2, kaks: 2, kolme: 3, kol: 3, neljä: 4, nelj: 4, nel: 4, viisi: 5, viis: 5, kuusi: 6, kuus: 6,
        seitsemän: 7, seittemän: 7, seitsemä: 7, seit: 7, kahdeksan: 8, kaheksan: 8, kaheksa: 8, yhdeksän: 9, yheksän: 9, yheksä: 9
    };
    const U = Object.keys(UNITS).sort((a, b) => b.length - a.length).join('|');
    const FINNISH = new RegExp(`^(sata)?(?:(${U})(?:kymmentä|kymment|kymppiä|kytä|kyt))?(?:(${U})(toista|toist)?|(kymmenen|kymppi))?$`);
    const TRIPLE = /^(triple|treble|tripla|triplat|kolminkertainen|kolmois)/, DOUBLE = /^(double|tupla|tuplat|kaksinkertainen|kaksois)/;
    const TIMES = /^(times|x|×|\*|kertaa)$/, TOTAL = /^(total|equals|makes|=|yhteensä)$/, BUST = /^(bust|busted|bustasi|bustaa)$/;

    function numberOf(w) {
        if(/^\d+$/.test(w)) return Number(w);
        if(w in WORDS) return WORDS[w];
        const m = w && w.match(FINNISH);
        if(!m) return null;
        return (m[1] ? 100 : 0) + (m[2] ? UNITS[m[2]] * 10 : 0) + (m[3] ? UNITS[m[3]] + (m[4] ? 10 : 0) : 0) + (m[5] ? 10 : 0);
    }

    const isField = (n) => (n >= 0 && n <= 20) || n === 25 || n === 50;

    // "2015" and "123" are often several numbers run together: every way to cut them into fields.
    function splits(digits, max = 3) {
        if(!digits) return [[]];
        if(max === 0) return [];
        const out = [];
        for(const len of [1, 2]) {
            const part = digits.slice(0, len), n = Number(part);
            if(part.length < len || part[0] === '0' || !isField(n)) continue;
            splits(digits.slice(len), max - 1).forEach(rest => out.push([n, ...rest]));
        }
        return out;
    }

    // One transcript to a list of {val, mult, exact}: exact when the ring was said too.
    function readTerms(text) {
        const words = text.toLowerCase().normalize('NFC').replace(/bull'?s[ -]?eye/g, 'bullseye').replace(/häränsilmä/g, 'bullseye')
            .replace(/([a-zäö])(\d)/g, '$1 $2').replace(/(\d)([a-zäö])/g, '$1 $2').match(/\d+|[a-zäö]+|[×*=]/g) || [];
        let terms = [], mult = 0, bust = false;
        const plain = words.some(w => numberOf(w) !== null);
        for(let i = 0; i < words.length; i++) {
            let w = words[i];
            if(BUST.test(w)) { bust = true; continue; }
            if(TOTAL.test(w)) { if(words.slice(i + 1).some(x => numberOf(x) !== null)) terms = []; mult = 0; continue; }
            if(w === 't' || w === 'd') { mult = w === 't' ? 3 : 2; continue; }
            if(TRIPLE.test(w) || DOUBLE.test(w)) {
                mult = TRIPLE.test(w) ? 3 : 2;
                w = w.replace(TRIPLE, '').replace(DOUBLE, '');
                if(numberOf(w) === null && !/^bull/.test(w)) continue;
            }
            if(/^(outer|single|ulompi|ulko)$/.test(w) && /^bull/.test(words[i + 1] || '')) { terms.push({ val: 25, mult: 1, exact: true }); i++; mult = 0; continue; }
            if(/^(bull|bulls|bullseye|bulli|napa)$/.test(w)) { terms.push({ val: 50, mult: 1, exact: true }); mult = 0; continue; }
            let n = numberOf(w);
            if(n === null && plain && w in HOMOPHONES) n = HOMOPHONES[w];
            if(n === null) continue;
            if(n === 1 && /^(hundred|sata)$/.test(words[i + 1] || '')) continue; // "one hundred"
            if((n === 2 || n === 3) && TIMES.test(words[i + 1] || '') && numberOf(words[i + 2] || '') !== null) { mult = n; i++; continue; }
            if(mult === 2 && n === 25) terms.push({ val: 50, mult: 1, exact: true });
            else if(mult && n >= 1 && n <= 20) terms.push({ val: n, mult, exact: true });
            else terms.push({ val: n, mult: 1, exact: false, digits: /^\d+$/.test(w) ? w : '' });
            mult = 0;
        }
        return { terms, bust };
    }

    // All sensible readings of what was said, the likeliest first: {label, total} or {label, darts}.
    function parse(transcripts, sums) {
        const out = [];
        const add = (o) => { if(!out.some(p => p.label === o.label || (o.total !== undefined && p.total === o.total))) out.push(o); };
        const possible = (n) => n <= 180 && !IMPOSSIBLE_TOTALS.includes(n);
        const asDarts = (list) => add({
            darts: list.map(t => ({ val: t.val, mult: t.mult })),
            label: list.map(t => t.val ? dartLabel({ v: t.val, m: t.mult }) : 'Miss').join(' · ')
        });
        const asTotal = (nums) => {
            const total = nums.reduce((a, b) => a + b, 0);
            if(possible(total)) add({ total, label: nums.length > 1 ? `${nums.join('+')} = ${total}` : `${total}` });
        };
        transcripts.forEach(text => {
            const { terms, bust } = readTerms(text);
            if(bust && sums && gameMode === 'x01') { add({ total: BUST_TOTAL, label: 'Bust' }); return; }
            if(!terms.length) return;
            // Numbers no round or field can have were several numbers.
            const list = terms.flatMap(t => {
                if(t.exact || (sums ? t.val <= 180 : isField(t.val))) return [t];
                const cut = splits(t.digits).sort((a, b) => a.length - b.length)[0];
                return cut ? cut.map(val => ({ val, mult: 1 })) : [t];
            });
            const fields = list.length <= 3 && list.every(t => isField(t.val));
            if(fields && (!sums || list.some(t => t.exact))) asDarts(list);
            else if(sums) asTotal(list.map(t => t.val * t.mult));
            if(sums && terms.length === 1 && !terms[0].exact && terms[0].digits.length > 1) {
                splits(terms[0].digits).sort((a, b) => b.length - a.length).forEach(asTotal);
            }
        });
        return out.slice(0, 4);
    }

    // --- LISTENING ---
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let lang = 'en', rec = null, found = [], chosen = -1, status = '', step = '';
    try { lang = localStorage.getItem('darts_pro_voice_lang') || (/^fi/i.test(navigator.language) ? 'fi' : 'en'); } catch(e) {}
    const T = {
        en: { listen: 'Listening… say the round', none: 'No score heard. Try “20, 5 and 1”.', blocked: 'Allow the microphone for this page.', net: 'Speech recognition needs a connection.', other: 'Speech recognition failed. Try again.', lang: 'This device cannot listen to this language.' },
        fi: { listen: 'Kuuntelen… sano kierros', none: 'En kuullut pisteitä. Kokeile ”20, 5 ja 1”.', blocked: 'Salli mikrofoni tälle sivulle.', net: 'Puheentunnistus vaatii yhteyden.', other: 'Puheentunnistus ei onnistunut. Yritä uudelleen.', lang: 'Laite ei tunnista tätä kieltä.' }
    };

    function toggle() {
        if(rec) { rec.stop(); return; }
        if(!Recognition) { toast('This browser has no speech recognition. Chrome, Edge and Safari do.', 4000); return; }
        if(!canThrow()) return;
        start();
    }

    function start() {
        const r = rec = new Recognition();
        r.lang = lang === 'fi' ? 'fi-FI' : 'en-US';
        r.interimResults = true;
        r.maxAlternatives = 5;
        found = []; chosen = -1; status = T[lang].listen;
        step = `${currentGameId}:${gameRev}`;
        let done = false;
        r.onresult = (e) => {
            if(rec !== r) return;
            const last = e.results[e.results.length - 1];
            status = `“${last[0].transcript.trim()}”`;
            if(last.isFinal) { done = true; heard([...last].map(a => a.transcript)); }
            render();
        };
        r.onerror = (e) => {
            if(rec !== r || e.error === 'aborted') return;
            done = true;
            status = T[lang][{ 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', network: 'net', 'no-speech': 'none', 'language-not-supported': 'lang' }[e.error] || 'other'];
        };
        r.onend = () => {
            if(rec !== r) return;
            rec = null;
            if(!done) status = T[lang].none;
            render();
        };
        try { r.start(); } catch(e) { rec = null; status = T[lang].other; }
        render();
    }

    function heard(transcripts) {
        found = parse(transcripts, totalsFit());
        if(found.length) choose(0);
        else status += ` – ${T[lang].none}`;
    }

    function choose(i) {
        // The turn may have moved on since this was said.
        if(!found[i] || !canThrow() || step !== `${currentGameId}:${gameRev}`) { close(); return; }
        chosen = i;
        if(found[i].darts) setDarts(found[i].darts);
        else {
            setTotal(found[i].total);
            if(!inScoreView()) switchMainView(2);
        }
        render();
    }

    function setLang(l) {
        lang = l;
        store('darts_pro_voice_lang', l);
        if(rec) { const old = rec; rec = null; old.abort(); }
        start();
    }

    function close() {
        const old = rec;
        rec = null; status = ''; found = [];
        if(old) old.abort();
        render();
    }

    function render() {
        byId('btn-mic').classList.toggle('live', !!rec);
        const bar = byId('voice-bar');
        bar.style.display = status ? 'flex' : 'none';
        bar.innerHTML = !status ? '' : `
            <span class="voice-text">${escapeHtml(status)}</span>
            ${found.length > 1 ? found.map((f, i) => `<button type="button" class="voice-pick ${i === chosen ? 'active' : ''}" onclick="Voice.choose(${i})">${escapeHtml(f.label)}</button>`).join('') : ''}
            <button type="button" class="voice-pick voice-lang" onclick="Voice.setLang('${lang === 'fi' ? 'en' : 'fi'}')" title="Switch language">${lang === 'fi' ? 'FI ⇄ EN' : 'EN ⇄ FI'}</button>
            <button type="button" class="voice-pick" onclick="Voice.close()" aria-label="Close">✕</button>`;
        renderDarts();
    }

    // A new turn clears what was heard in the last one.
    function turnChanged() {
        if(status && step !== `${currentGameId}:${gameRev}`) close();
    }

    return { toggle, choose, setLang, close, turnChanged, parse };
})();
