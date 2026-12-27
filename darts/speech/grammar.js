// What can be said in the game, as a small grammar: the sound is matched to anything in it, letter by letter.
const SpeechGrammar = (() => {
    // A node is { to: letter -> nodes, or: nodes that are as good as this one, end }.
    const letters = (s) => s.toLowerCase().replace(/[^a-zåäö]/g, '');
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
                w.split(' ').forEach((part, i) => {
                    if(i) n.edge = true;
                    for(const c of letters(part)) { const m = node(); (n.to[c] = n.to[c] || []).push(m); n = m; }
                });
                n.or.push(next);
            });
            return next;
        }, from);
        build((...choices) => { row(root, ...choices).end = true; }, row);
        const all = (list) => { const got = new Map(), add = (n) => { if(!got.has(n.id)) { got.set(n.id, n); n.or.forEach(add); } }; list.forEach(add); return [...got.values()]; };
        const step = (list, text) => { for(const c of text) { list = all(list.flatMap(n => n.to[c] || [])); if(!list.length) break; } return list; };
        const known = new Map([['', all([root])]]);
        const after = (so) => { if(!known.has(so)) known.set(so, step(after(so.slice(0, -1)), so.slice(-1))); return known.get(so); };
        // The letters that lead on, whether a word may end here, and whether all of it may.
        const nexts = new Map();
        function next(so) {
            if(!nexts.has(so)) {
                const l = after(so);
                nexts.set(so, { to: [...new Set(l.flatMap(n => Object.keys(n.to)))], edge: l.some(n => n.edge), end: l.some(n => n.end) });
            }
            return nexts.get(so);
        }
        return { next };
    }

    const known = {}; // the grammars of the game
    // round: a whole round or its sum may be said too, as when nothing has been put in yet; 'clock': what is said in Around the Clock.
    // names: the players. A name that is not known is easily heard as a number: "Aleksi" as "yksi".
    const sayings = (round = false, names = []) => known[`${round} ${names}`] = known[`${round} ${names}`] || grammar((say, row) => {
        const ones = [['yksi', 'yks', 'ykkönen'], ['kaksi', 'kaks', 'kakkonen'], ['kolme', 'kolmonen'], ['neljä', 'nelonen'], ['viisi', 'viis', 'vitonen', 'viitonen'], ['kuusi', 'kuus', 'kutonen', 'kuutonen'],
            ['seitsemän', 'seittemän', 'seiska'], ['kahdeksan', 'kaheksan', 'kasi'], ['yhdeksän', 'yheksän', 'ysi']];
        const teens = ones.flatMap(l => l.slice(0, 2)).filter(w => !/nen$|ka$|si$/.test(w) || /^(yksi|kaksi|viisi|kuusi)$/.test(w)).concat('ysi', 'kasi').flatMap(w => [`${w}toista`, `${w}toist`]);
        const twenty = ['kaksikymmentä', 'kakskymmentä', 'kakskyt'];
        const number = [...ones.flat(), 'kymmenen', 'kymppi', ...teens, ...twenty], ring = ['tripla', 'tupla'];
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
        say('ei', place, 'vaan', place, ['oli', 'on', ''], dart);
        say(['', 'mun', 'hei'], place, ['', 'tikka', 'heitto'], ['oli', 'on', 'olikin', 'oliki'], ['', 'kyllä'], ['sinkku', 'ohi', ...ring]);
        say(dart, ['oli', 'olikin', 'oliki', 'on'], ['ohi', 'sinkku', ...ring, dart]);
        say(['toi', 'se'], [dart, ...place], 'ei', ['ollu', 'ollut'], [...ring, 'ohi', dart]);
        say(['', 'toi', 'se', 'mun'], [...place, ...ones.map(l => l[l.length - 1])], ['', 'tikka'], ['tippu', 'tippui', 'putos', 'putosi', 'kimpos', 'kimposi', 'irtos'], ['', 'pois', 'maahan', 'lattialle', 'taulusta']);
        say(['', 'toi', 'se', 'mun'], place, ['', 'tikka'], ['ei osunu', 'ei osunut', 'ei pysyny', 'ei pysynyt', 'ei jääny', 'ei jäänyt'], ['', 'tauluun', 'taulussa']);
        const into = ['ykköseks', 'kakkoseks', 'kolmoseks', 'neloseks', 'vitoseks', 'kutoseks', 'kuutoseks', 'seiskaks', 'kasiks', 'ysiks', 'kympiks', 'tuplaks', 'triplaks', 'sinkuks', 'ohiks', 'hudiks', 'bulliks'];
        say(['vaihda', 'muuta', 'laita', 'korjaa', 'merkkaa', 'pistä'], [...place, ...number], into.flatMap(w => [w, `${w}i`]));
        say(['vaihda', 'muuta', 'laita', 'korjaa', 'merkkaa', 'pistä'], ['ekaks', 'tokaks', 'vikaks', 'kolmanneks'], dart);
        // "vikana tuli kolmonen", "toka osui bulliin", "se kakskyt meni ohi"
        const onto = ['ykköseen', 'kakkoseen', 'kolmoseen', 'neloseen', 'vitoseen', 'kutoseen', 'kuutoseen', 'seiskaan', 'kasiin', 'ysiin', 'kymppiin', 'kakskyttiin', 'kakskytiin', 'bulliin', 'ulkobulliin'];
        const start = ['', 'joo', 'mut', 'joo mut', 'ei kun', 'eiku', 'hei'];
        say(start, ['ekana', 'tokana', 'vikana', 'kolmantena', 'ekaks', 'tokaks', 'vikaks'], ['tuli', 'oli', 'meni'], dart);
        say(start, place, ['', 'tikka'], ['osu', 'osui', 'meni', 'lensi'], [(at) => row(at, ['', ...ring], onto), 'ohi']);
        say(start, place, ['', 'tikka'], ['oli', 'on', 'meni', 'oli kyllä', 'meni kyllä'], [dart, 'ulkona', ...ring]);
        say(['', 'se', 'toi'], [...number, (at) => row(at, ring, number)], ['meni', 'oli', 'lensi', 'osui'], ['', 'kyllä'], 'ohi');
        say(start, ['', 'tossa', 'siinä'], ['ekassa', 'tokassa', 'vikassa'], ['on', 'oli', 'pitäis olla', 'piti olla'], dart);
        say(start, place, ['', 'tikka'], ['on', 'oli'], ['', 'kyllä'], ['ykkösessä', 'kakkosessa', 'kolmosessa', 'nelosessa', 'vitosessa', 'kutosessa', 'seiskassa', 'kasissa', 'ysissä', 'kympissä', 'kahdessa', 'kolmessa', 'neljässä', 'viidessä', 'kuudessa', 'seittemässä', 'kaheksassa', 'yheksässä']);
        say(['tokan kohalla', 'ekan kohalla', 'vikan kohalla'], ['on', 'oli'], ['virhe', 'väärin'], ['', 'se oli', 'se on'], dart);
        say([...place, ...number], ['piti olla', 'pitäis olla', 'pitäisi olla', 'kuuluis olla', 'kuuluu olla'], dart);
        say(['eka ja toka', 'eka ja vika', 'toka ja vika', 'kaikki', 'molemmat', 'loput', 'muut', 'kaks vikaa', 'kaks ekaa'], ['', 'oli', 'meni'], ['ohi', 'huti']);
        say(['korjaus', 'korjaa', 'ei kun', 'eikun'], dart);
        say(['', 'no'], ['kaks', 'kaksi', 'kolme'], ['ohi', 'hutia']);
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
            const many = ['kaks', 'kaksi', 'kolme'];
            say(dart, ['', 'ja', 'sitten'], many.slice(0, 2), ['ohi', 'hutia']);
            say(dart, ['', 'ja', 'sitten'], ['loput', 'muut'], ['ohi', 'huti']);
            const times = (at) => row(at, ['kaks kertaa', 'kaksi kertaa', 'kahdesti', 'kolme kertaa', 'kolmesti'], dart);
            say(times, ['', (at) => row(at, ['', 'ja', 'sitten'], dart)]);
            const tens = [['kaksikymmentä', 'kakskyt'], ['kolmekymmentä', 'kolkyt'], ['neljäkymmentä', 'nelkyt', 'neljäkyt'], ['viisikymmentä', 'viiskyt'], ['kuusikymmentä', 'kuuskyt'], ['seitsemänkymmentä', 'seitkyt', 'seittemänkyt'], ['kahdeksankymmentä', 'kaheksankyt', 'kasikyt'], ['yhdeksänkymmentä', 'yheksänkyt', 'ysikyt']];
            const small = [...ones.flat(), 'kymmenen', 'kymppi', ...teens], below = (at) => row(at, [...small, (a) => row(a, tens.flat(), ['', ...ones.flat()])]);
            say(['', 'yhteensä', 'se oli', 'se on', 'tuli', 'sain', 'no niin', 'merkkaa', 'laita', 'heitin'], [below, (at) => row(at, ['sata', 'satanen']), (at) => row(at, 'sata', below)], ['', 'pistettä']);
        }
        const undo = ['kumoa', 'peru', 'peruuta', 'poista'], last = ['toi', 'se', 'tuo', 'viimeinen', 'edellinen'], thing = ['', 'tikka', 'heitto'];
        say(['hups', 'oho', 'ei', 'eiku', 'ei kun', 'no', 'hei'], undo.slice(0, 3));
        say(undo, last, thing);
        say(['ota', 'otetaan'], [...last, 'toi viimeinen', 'se viimeinen'], 'pois');
        say(['kumoa', 'peru', 'tyhjennä', 'nollaa', 'poista'], ['', 'koko'], 'kierros');
        say(['ota pois', 'ota pois viimeinen', 'tyhjennä', 'nollaa', 'ei ollut', 'ei ollut mitään', 'palauta', 'palauta se', 'palauta viimeinen', 'tee uudelleen', 'tee uudestaan', 'tauko', 'pidetään tauko', 'jatka', 'jatketaan', 'jatkuu', 'peli jatkuu', 'jatka peliä']);
        const who = names.map(letters).filter(n => n.length > 1);
        if(who.length) {
            say(['', 'seuraava', 'seuraava pelaaja', 'seuraavana', 'seuraava heittäjä', 'vuorossa', 'no niin', 'hyvä'], who);
            say(who.map(n => `${n}n`), 'vuoro');
            say(who, 'heittää');
        }
        say(['kumoa', 'peru', 'peruuta', 'seuraava', 'seuraava pelaaja', 'seuraavan vuoro', 'seuraava heittäjä', 'seuraava heittää', 'vuoro vaihtuu', 'valmis', 'no niin seuraava', 'vaihto', 'ohi meni', 'meni ohi', 'se meni ohi', 'uusi peli', 'uusintaottelu', 'otetaan revanssi', 'revanssi', 'kenen vuoro', 'kuka heittää', 'mikä on tilanne', 'mikä tilanne',
            'paljonko on jäljellä', 'paljon jäljellä', 'paljonko mulla on vielä', 'mitä mun pitää heittää', 'mitä heitän', 'mihin kannattaa heittää']);
    });

    return { sayings };
})();
if(typeof module !== 'undefined') module.exports = SpeechGrammar;
