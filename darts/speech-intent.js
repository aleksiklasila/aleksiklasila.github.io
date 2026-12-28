// From free talk about a round to what the app should do. English and Finnish may be mixed, and words
// that say nothing about the score are skipped: "no mä heitin tripla kakskyt ja sit vitosen, viimeinen meni ohi".
// Every reading becomes one of these actions:
//   { do: 'total', total }          the round as one number (BUST for a bust)
//   { do: 'darts', darts }          the round dart by dart
//   { do: 'add', darts }            the next darts of a round that has been started
//   { do: 'set', darts: {1: dart} } corrects single darts, by their place
//   { do: 'undo' } and { do: 'next' }; 'total', 'darts', 'add' and 'set' can also have next: true
// Where everybody throws at the same number (clock, shanghai), "hit, miss, hit" and "a double" are enough.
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
    const EN_MANY = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6, sevens: 7, eights: 8, nines: 9, tens: 10, tons: 100 };
    Object.keys(EN).forEach(w => { if(EN[w] >= 11 && EN[w] < 100) EN_MANY[w.replace(/y$/, 'ie') + 's'] = EN[w]; });
    const HOMOPHONES = { won: 1, to: 2, too: 2, tree: 3, free: 3, for: 4, fore: 4, sex: 6, ate: 8 };
    const FI = {
        yksi: 1, yks: 1, yhden: 1, yhtä: 1, kaksi: 2, kaks: 2, kahden: 2, kahta: 2, kolme: 3, kolmen: 3, kolmea: 3, kol: 3,
        neljä: 4, neljän: 4, neljää: 4, nelj: 4, nel: 4, viisi: 5, viis: 5, vies: 5, vis: 5, vi: 5, viiden: 5, viittä: 5, kuusi: 6, kuus: 6, koos: 6, kous: 6, kuuden: 6, kuutta: 6,
        seitsemän: 7, seittemän: 7, seitsemää: 7, seitsemä: 7, seittemä: 7, seit: 7, kahdeksan: 8, kaheksan: 8, kaheksa: 8, kaheks: 8, kahdeksaa: 8,
        yhdeksän: 9, yheksän: 9, yheksä: 9, yheks: 9, yhdeksää: 9,
        kolome: 3, kolm: 3, neliä: 4, nelijä: 4, kahreksan: 8, kahreksa: 8, yhreksän: 9, yhreksä: 9, yhöksän: 9, kymmene: 10,
        yhteen: 1, kolmois: 3, kahen: 2, kahteen: 2, kolmeen: 3, neljään: 4, viien: 5, viiteen: 5, kuuen: 6, kuuteen: 6, seitsemään: 7, seittemää: 7, seittemään: 7,
        kahdeksaan: 8, kaheksaa: 8, kaheksaan: 8, yhdeksään: 9, yheksää: 9, yheksään: 9, kymmentä: 10, kymmeneen: 10, // "osui viiteen" seihtemän: 7, seitemän: 7, // as said in different parts of the country
        seiska: 7, kasi: 8, ysi: 9, ykkös: 1, kakkos: 2, kolmos: 3, nelos: 4, vitos: 5, kutos: 6
    };
    const U = Object.keys(FI).sort((a, b) => b.length - a.length).join('|');
    const TEN = 'kymmentä|kymmenen|kymmeneen|kymment|kymppiseen|kyttiin|kyteen|kymmen|kymme|kymppiin|kymppinen|kymppistä|kympistä|ymppistä|ymppiä|k?y[mn]p?[pt]i+n|k?y[mn][pt]+[ie]*st[äa]|ymppi|kymppisen|kymppiä|kymppi|kympin|kympiä|kympia|kympit|kympi|kymp|kym|kytä|kytt|kyt|kyd|kut|kud|kit|ki|ky|k';
    const FI_NUMBER = new RegExp(`^(sata)?(?:(${U})(${TEN}))?(?:(${U})(toista|toist|toiste|toistii+n?|tasta|tosta)?|(kymmenen|kymppi|kymppiin|kymppiä|kympin|kympit|kymmenes))?$`);
    const FI_MIXED = new RegExp(`^(sata)?(${U})(?:kymmentä|kyt|kyd|kut|k)?((?:ykkö|kakko|kolmo|nelo|vii?to|kuto|seisk|kasi|ysi).*)$`);
    const FI_RUN = new RegExp(`^(${U})(${U})$`); // "kaheksanviis"
    const NOUNS = [[/^y+([kt]+ö|ks[iy])/, 1], [/^kakko/, 2], [/^kolm[oa]n/, 3], [/^kolmo/, 3], [/^nelo/, 4], [/^[vptb]ii?(to|tan)/, 5], [/^kuu?to/, 6], [/^seisk/, 7], [/^kass?i/, 8], [/^ysi/, 9]];
    const NOUN_END = /^(y+(?:[kt]+ö|ks[iy](?=nen|sen|stä))|kakko|kolm(?:o|a(?=ne(?:n|$)|ni$))|nelo|[vptb]ii?t(?:o|a(?=nen?$))|kuu?to)(ne|ni|nen|inen|isen|en|in|neen|neja|seen|sen|sta|stä|set|sia|siä|sel|sella|sellä|selle|ni|s|n|si)?$|^(seiska|kass?i|ysi)(n|an|in|a|ä|t|oja|eja|iä|ia|lla|llä|ni)?$/;

    function numberWord(w) {
        if(w in EN) return { n: EN[w], en: true };
        if(w in EN_MANY) return { n: EN_MANY[w], many: true };
        if(NOUN_END.test(w)) return { n: NOUNS.find(([re]) => re.test(w))[1], noun: true, many: /(sta|stä|sia|siä|a|ä)$/.test(w) && !/^seiska$/.test(w) };
        if(/^[hk]ym?[np]*t+i$/.test(w)) return { n: 10, noun: true, once: true }; // "kyntti"
        if(/^(nolla|nollan|nollaa)$/.test(w)) return { n: 0 };
        if(/^(satanen|satasen|satku|satkun|sada|sadan|sataa)$/.test(w)) return { n: 100 };
        const mixed = w.match(FI_MIXED), last = mixed && NOUN_END.test(mixed[3]) && NOUNS.find(([re]) => re.test(mixed[3])); // "kakskytvitonen"
        if(last) return { n: (mixed[1] ? 100 : 0) + FI[mixed[2]] * 10 + last[1], noun: true };
        const m = w.match(FI_NUMBER), run = w.match(FI_RUN);
        if(!m && run && FI[run[1]] > 3) return { n: FI[run[1]] * 10 + FI[run[2]] };
        if(m && /^(ykkö|kakko|kolmo|kolmoi|nelo|vito|kuto)s$/.test(m[4] || m[2]) && !m[5]) return null; // only in "vitostoista"
        if(!m || (m[3] === 'k' && !m[4] && !/^(nel|kol|seit)$/.test(m[2]))) return null;
        // Nobody says "nel" for four: the end of "nelkyt" was lost.
        if(m[4] && !m[2] && !m[5] && /^(nel|kol|seit)$/.test(m[4])) return { n: (m[1] ? 100 : 0) + FI[m[4]] * 10, clipped: true };
        const n = (m[1] ? 100 : 0) + (m[2] ? FI[m[2]] * 10 : 0) + (m[4] ? FI[m[4]] + (m[5] ? 10 : 0) : 0) + (m[6] ? 10 : 0);
        if(m[2] && m[3] === 'kymmenen' && !/^(kahde|kahe|kolmen|neljän|vii[dr]?en|kuu[dr]?en)/.test(m[2]) && !m[1] && !m[4]) return { n, apart: [FI[m[2]], 10] }; // "viisikymmenen": five and ten
        return { n, noun: /y[mn][pt]/.test(w), many: /y[mn][pt].*[aä]$|(aa|ää|ta|tä|kös|kos|mos|los|tos|seiska|kasi)toista$/.test(w), once: /kympp?i$/.test(w) };
    }

    // --- OTHER WORDS THAT MATTER ---
    const KEYS = [
        ['triple', /^(tripl\S*|trebl\S*|tribbl\S*|tribl\S*|trouble|travel|kolminkertai\S*)$/], ['double', /^(doubl\S*|dubl\S*|tupl\S*|topl\S*|tubl\S*|[ts]ukl\S*|dupl\S*|tu[ptkb]{1,2}l\S*|tulla|kaksinkertai\S*)$/],
        ['bull', /^(bull\S*|pulli\S*|[bpk]?u{1,2}l{1,2}i(a|t|ta|n)?|naa?pak\S*|napa|napaan|napakymp\S*|inner)$/], ['outer', /^(outer\S*|ulko\S*|ulom\S*|vihre\S*|green|half)$/],
        ['single', /^(singl\S*|sink\S*|yksinkertai\S*)$/], ['top', /^tops?$/],
        ['miss', /^(miss|missed|misses|missing|missasin|missas|missi|[sp]?oh+i+|ohia|ohe|poh?vi|ohjaa?|[hklmnprst]?uo?[lu]*[td]+i(a|n|in)?|ohitse|huti\S*|hudit|hudin|hute\S*|hutia|wide|outside|seinään|seinä\S*|lattia\S*|bounced?|bouncer|kimpo\S*|tipp?u|tippui|putos\S*|dropped|fell)$/],
        ['zero', /^(nothing|none|nada|zilch)$/], ['bust', /^(bust|busts|busted|pusted|bustas\S*|bustaa|bustattu)$/],
        ['plus', /^(plus|plussa|and|ja|sekä|\+)$/], ['then', /^(then|sitten|sit|also|vielä|lisäksi)$/], ['again', /^(twice|kahesti|kahdesti|thrice|kolmesti)$/], ['times', /^(times|x|×|\*|kertaa|kerran)$/],
        ['total', /^(total|totals|equals|makes|totally|altogether|yhteensä|yhteen|summa|eli|=)$/],
        ['wait', /^(eikun|eiku|eikä|wait|sorry|actually|anteeksi|korjaan|korjaus|tarkoitan|meinaan|siis|[ao]ho\S*|ohsa|hups\S*|oops|whoops|olikin)$/],
        ['left', /^(remaining|remains|left|need|needs|leaves|leaving|enää|jäljellä|jäljelle|jäi|jää|jäis|jäisi)$/], ['tool', /^(darts?|arrows?|throws?|tikka\S*|tikal\S*|heittoa|heitolla|heittoo|nuol\S*)$/],
        ['first', /^(first|eka|ekaks|ekaksi|ekan|ekalla|ensin|ensimmäi\S*)$/], ['second', /^(second|toka|tokan|tokalla|toinen|toisella|toisen)$/],
        ['third', /^(third|kolmas|kolmannen|kolmannella)$/], ['last', /^(last|final|viimeinen|viimeisen|viimeisellä|viimonen|vika|vikan)$/],
        ['undo', /^(undo|scratch|wrong|väärin|peru|perus+e|perusin|peruuta\S*|peruta|perutaan|[kh]umoa|kumaa|poista|delete|remove|cancel|clear|erase|pyyhi)$/],
        ['next', /^(next|seuraava|seuraavan|seuraavalle|seuraavaks|seuraavaksi|valmis|confirm|vahvista|hyväksy|submit)$/],
        ['all', /^(all|every|kaikki|kaikilla|jokainen)$/], ['won', /^(checkout|voitin|voitto|voitettu)$/], ['hit', /^(hits?|osu\S*)$/], ['shanghai', /^(shanghai|sanghai)$/]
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
        list.push('ysitoista', 'ysitoist', 'ykkönen', 'kakkonen', 'kolmonen', 'nelonen', 'vitonen', 'kutonen', 'viitonen', 'vitoinen', 'viitoinen', 'vitosen', 'ykkösen', 'kolmosen', 'kakkosen', 'tripla', 'tupla', 'napakymppi', 'kakskymppiä', 'kakskymppi');
        return [...new Set(list)].filter(w => numberWord(w) || /^(tr|do|bu|tu)/.test(w));
    })();
    // Everyday words around a score. Any other word that is not understood may be a dart that was heard wrong.
    const TALK = new Set(`a o u n s an the i we you he she it they that this those these there here is was are were be been am do does did have has had got get gets getting scored score scores points point time times now ok okay oh wow well so just only me my mine our your his her for of in on at to from with into out up down back
        na voi osu tossa pyöreä huono huonosti surkea kunnon öö ööh öh hmm mm tota tuota noniin nonii okke toss red hit hits put throw throws threw throwing thrown make made makes took take add adds go goes went good nice great shot round turn board tonight today then again also too not no yes yeah please and but or as all some what can could will would think guess should home damn man guys everyone mate
        pistettä pisteet piste pistä pisteitä sain sai saatiin saan se sen ne ne siitä sitä sinne siinä tässä tästä tuossa tuolla tuli tulee tulla teki teen tein on oli olis olisi olla ei en et mä mää minä mulla mulle mun minulla minulle sä sinä heitin heitti heitettiin heitto heiton heitot kierros kierroksen meni menee mennyt mennään osui osuma osumaa osumat
        vaan vain ihan hyvä hyvin noin nyt no niin joo juu kyllä hei okei vau hieno hienosti mahtavaa peli pelin poikki siihen siihe loppui loppu laita laitetaan merkkaa merkitse merkkaat kirjaa kirjoita kiitos tuo toi tämä tää tällä kertaa kerralla mutta tai kuin kans kanssa myös taas vielä jo pelkkä pelkkää eiku jes hitto perkele vittu yli alle pelaaja pelaajalle siis korjaa vaihda muuta laita väärin virhe korjaus muuten mielestä mielestäni selvästi oikeasti pitäis pitäisi olikin onkin kyl eihän eikö muuten oikeasti ollu ollut`.split(/\s+/));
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
    // A word that sounds like nothing that is said about darts, so it is no misheard score either.
    const OURS = [...KNOWN, 'ollut', 'ollu', 'eikä', 'ensimmäinen', 'toinen', 'kolmas', 'viimeinen', 'edellinen', 'keskimmäinen', 'huti', 'oltava', 'pitäisi', 'korjaa', 'tikka', 'yhteensä', 'jäljellä', 'kierros', 'kierroksen', 'kierroksella', 'äskeinen', 'äskeiset', 'viimeksi'];
    const isForeign = (w) => w.length >= 5 && !OURS.some(k => distance(w, k, 8) <= w.length / 2);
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
    // \b takes "ä" for the end of a word
    const EDGE = '(?:(?<![a-zåäö0-9_])(?=[a-zåäö0-9_])|(?<=[a-zåäö0-9_])(?![a-zåäö0-9_]))';
    const PHRASES = [
        [/\b(maximum|maksimi|max)\b/g, ' 180 '], [/\b(bed and |champagne )?breakfast\b/g, ' 26 '], [/\bbig fish\b/g, ' 170 '], [/\bmad ?house\b/g, ' double one '],
        [/\b(check(ed)?( it| that)? ?out|game,? shot|(i|we|mä|me)( just)? (won|voitin|voitettiin|finished)|peli,? (poikki|ohi|kiinni|loppu|päättyi)|pelin (poikki|kiinni)|(meni )?kiinni meni|meni kiinni|se oli siinä|sain (sen|sit) (pois|poikki|kiinni))(?=[\s.,!?])/g, ' checkout '],
        [/^\W*(nyt |se )?yli\W*$/, ' bust '], [/\b(ei osunu\S*|en osunu\S*) (yhtään|yksikään|mikään)/g, ' miss all '], [/\ball together\b/g, ' altogether '],
        [/\b(thir|four|fif|six|seven|eight?|nine) (teens?|teams?)\b/g, '$1teen'], [/\beightteen\b/g, 'eighteen'],
        // English words that only mean a number or a ring in this place
        [/\b(triple|treble|double|single) a(?= (and|then|miss|triple|treble|double|single|bull)|\s*[,.]|\s*$|,? (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty)\b)/g, '$1 eight'], [/\ba teen?m?\b/g, 'eighteen'],
        [/\b(both|bull|bulls|bowl|bowls) ?(sign|side|sides|sight|site|size|eyes?|ice)\b|\bb[ou]ll?[sz](i|ai|ye|ite|ight|ett|eye)\b/g, 'bullseye'],
        [/\b(turbo|[fvh]erbal|februal|february|terrible|table|tremble|trebute|people|trickle|cripple|ripple|tripod|triplet)(?= (\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty)\b)/g, 'treble'],
        [/\b(bubble|dabble|dub|devil)(?= (\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty)\b)/g, 'double'],
        [/\b(oute|outter|utter|altered|other|auto) (ball|bull|bowl|bell)\b/g, 'outer bull'], [/\bfull (size|sides?|sign)\b/g, 'bullseye'],
        [/\b(triple|treble|double|single) (eating|eighting|aiding)\b/g, '$1 eighteen'], [/^\W*(when|wan)(?=,? (then|that|and)\b)/, 'one'],
        [/^\W*(done|punt|turn|tonne|tongue|don|tone) (?=(twenty|thirty|forty|fifty|sixty|seventy|eighty)\b)/, 'ton '],
        [/\bi (miss|missed|messed) (one|two|three|[123])\b/g, '$2 miss'],
        [/(ohi|[bp]ulli|huti|viisi?|yksi?|kaksi?|kuusi?|kolme|neljä|seiska|kasi|ysi|toista?|nen)s?it(?=[\s.,])/g, '$1 sit'], [/(seiska|kass?i|ysi|kahdeksan|kaheksan|yhdeksän|yheksän|seittemän|seitsemän)si(?=[\s.,])/g, '$1 sit'], [/\bsit(?=(napa|tripl|tupl|huti|ohi|kaks|bul|pul))/g, 'sit '], [/\bnapa kymp/g, 'napakymp'],
        [/\b(\S*kym[pt]+i|kympi|kutonen?|vito(?:nen|ren)|(?:kakko|kolmo|nelo|ykkö|sato)nen|ysi)(si|see|eensi|eesi|sit?|set|ensi|sin)(?=[\s.,\d])/g, '$1 sit '], [/\bkuto(nee|neen)si\b/g, 'kutonen sit'], [/\bsitt?[uy]?(?=\s+(tu|tr|pla|bu|hu|oh))/g, 'sit'], [/\bpla+k+[ao]+si\b/g, 'tupla kasi'],
        [/\b[pbk]ul+[sz](a|e|er)? ?(j[ea]|l+e|e|i)\b/g, 'bullseye'], [/\bpelkkiä\b/g, ' all '], [/\b[hp]?ut+e(ja|a|n|ne|en)\b/g, 'huteja'], [/\b(?!sataksi)sa+ta+ks(i|e)?\b/g, 'sata yksi'], [/\bympi\b/g, 'kymppi'], [/\b(sit)?napa ?y?m?p+i\b/g, 'sit napakymppi'],
        [/\b(neuvonen|neuronen|neuron|neuren|nelonin|elonin)\b/g, 'nelonen'], [/(?<=(ja|sitten|nen|\d)[,.]? )seistä\b/g, 'seiska'], [/(?<=[a-zåäö0-9][,.]? )oi(?=[ ,.]+(tu|tr))/g, 'ohi'], [/(?<=(tupla|tuplaa|tripla|triplaa|tutua) )k[yi]n[tp]i+\b/g, 'kymppi'],
        [/\bul[ptk]o ?(?=[pb]ul)/g, 'ulko'], [/ulko ?[pb]un\S*/g, 'ulkobulli'], [/\byksin\b/g, 'yksi'], [/(\d)0 h?e(x|ks)an\b/g, '$18'], [/\bh?[äe][a-zäö]{1,4} ?silm[äa]\b/g, 'bullseye'],
        [/\b(tupla|tuplaa|tripla|triplaa) ?(olisi|a?isi|esi|si|ensi)\b/g, '$1 ysi'], [/\b(yl|yy|el)si\b/g, 'ysi'], [/\bsitsi\b/g, 'sit ysi'], [/\bohvii?\b/g, 'ohi'],
        [/(?<=(ja|nen|yksi|kaksi|kolme|neljä|viisi|kuusi|sän|san|toista|ysi|kasi|\d) )(oli|oi)\W*$/g, 'ohi '],
        [/\bsat(ahdeksän|a e[hk]\S*än)\b/g, 'sata yhdeksän'], [/(\d)0 kahde[a-zäö]+\b/g, '$18'], [/\b(\d)a?toista\b/g, '1$1'], [/\bulko ?[tp]?[uo]u?l+isi\b/g, 'ulkobulli sit'],
        [/(?<=(tupla|tuplaa|tripla|triplaa) ?)[kt]?[yi]m?[pt]{1,3}iä\b/g, ' kymppiä'], [/\bympiä\b/g, 'kymppi'], [/(?<=\b(yksi?|kaksi?|kolme|ja|sitten) )(lohi|hogi)\b/g, 'ohi'], [/\b[vm]ika ?(?=(huti|ohi)\b)/g, 'vika '],
        [/\bsi(y|it ?)ysi\b/g, 'sit ysi'], [/\boh?istit\b/g, 'ohi sit'], [/\bsi tohi\b/g, 'sit ohi'], [/(?<=\b(ja|sitten|sit) )oti\b/g, 'huti'], [/(?<=\bo(h?i),? )kuten\b/g, 'huti'], [/\bkaasia?\b/g, 'kasi'], [/(?<=(yksi|kaksi|kolme|neljä|nen|toista|\d),? )vinsi\b/g, 'viisi'],
        [/(?<=(nen|toista|\d) )jaksi\b/g, 'ja kaksi'], [/\b(tupla|tuplaa) (puu?li|puoli)\b/g, 'bulli'],
        [/\b(yksi?|1) osuma (?=\S+([aäeoöui])\2n\b)/g, ''], [/\b(vain|vaan|ainoastaan|only)( se| the)? (eka|toka|vika|viimeinen|ensimmäinen|toinen|kolmas|first|second|third|last)\b/g, ' justone $3'],
        [/\beikä (?=(meni|oli|tuli|osui)\b)/g, 'eka '], [/\bto[cg]a\b/g, 'toka'], [/\bnollaan\b/g, 'nolla'], [/\b[kh]?u+tisi(?=[ .,]+(tu|tr|\d))/g, 'huti sit'], [/\btulko ?(?=[pb]ul)/g, 'sit ulko'],
        [new RegExp(`(${U}) [td]o+ssi\\b`, 'g'), '$1toista sit'], [new RegExp(`(${U}) (toistia\\b|toinen\\W*$)`, 'g'), '$1toista '], [/\b[nm]aa?pa ?k?[yi][mp]+i?(si)?(?=[\s.,\d])/g, 'napakymppi'],
        [/\btekin olla\b/g, 'teki nolla'], [/\b(teki|tuli|sain) (saa|sala)\W*$/g, '$1 sata'], [/kymmentäksi\b/g, 'kymmentäyksi'], [/\bkas ?(?=piste)/g, 'kaks '], [/\bseis(ta|ka)sit\b/g, 'seiska sit'], [/\b[yi]l+a (?=\d)/g, 'tripla '],
        // What is left of the last digit after a ten or a hundred: "90-luus", "40 beats", "kuuskyt neli"
        ...[['yksi', '[eiyü]+ksi?|etsi|iits[ie]'], ['kaksi', 's?[ao]ks[iy]?|saksi|kasvat|kakst?'], ['kolme', 'kolm(ea|et|en|ee)'], ['neljä', 'ne[lr]+(i|iä|ä|je|vi)'], ['viisi', 'v[iy]+[ei]?s[ei]?|vies|b(ea|i|ii|ee)ts|[pb]iis'],
            ['kuusi', '[lt]uu?v?us|kuu(ks|lis|z)i?|k[ou]+lis|virtuus'], ['seitsemän', 'se[hi]*[ts]+[eä]n[äe]?'], ['kahdeksan', '(ka)?h?e?hek?[sx]+an|hexan|kahde(tta|sta|ks|sa)'], ['yhdeksän', '(y?h?e)?(ek|h?d?e?ks?|x)[sx]?än|ehd(ek)?s?än']]
            .map(([digit, like]) => [new RegExp(`(^|[^\\d])((?:[2-9]|10)0|(?:${U.replace(/[()]/g, '')})?(?:kymmentä|kyt)|kakskyt|sata)[ -]+(?:${like})(?=\\W*(piste\\S*\\W*)?$)`, 'g'), `$1$2 ${digit}`]),
        [/kytt?uus\b/g, 'kyt kuus'], [new RegExp(`(${U}) kyt `, 'g'), '$1kyt '], [/toistaa\b/g, 'toista'],
        [/nelikyt/g, 'neljäkyt'], [new RegExp(`(${U}) [pt]oest`, 'g'), '$1toista'], [/\b(maksimi\S*|täydet( pisteet)?|täys(i)?maksimi)\b/g, '180'], [/\bpuolitoista ?sataa\b/g, '150'], [/\bpuoli ?sataa\b/g, '50'], [/\bnollille\b/g, 'nolla'],
        [/\b(ei|en) (tullu\S*|saanu\S*|osunu\S*|mennyt|menny) (mitään|yhtään|mihinkään|yhtäkään)( pisteitä| pistettä)?\b/g, ' nothing '], [/\b(meni )?pommi(ks|ksi|t|in)?\b/g, ' bust '],
        [/\bsisä ?bul+i\S*/g, 'bulli'], [/^ *(o+i|ohii?n?|o siin|osiin) ?meni\b/g, ' ohi meni'], [/\b(puolikas |pikku ?|pieni )bul+i\S*|\bbul+in (reuna\S*|ulkokehä\S*|kehä\S*)/g, 'ulkobulli'], [/\bmuuten (?=(ohi|huti|kaikki ohi|pelkkää))/g, 'loput '],
        [/\b(kaksi?|kolme) kertaa (?=(ohi|huti))/g, '$1 '], [/(?<!(kaksi?|kolme|yksi?) )\bkerran\b/g, ' '], [/\byksi? osu\b,?/g, ' '], [/\b(lopuksi|lopuks|lopulta)\b/g, 'sitten'], [/((plus|\+) .*)\bon (?=\S+\W*$)/, '$1yhteensä '],
        [/\b(kolme (?=3)|neljä (?=4)|viisi (?=5)|kuusi (?=6)|seitsemän (?=7)|kahdeksan (?=8)|yhdeksän (?=9))(?=\d\d\b)/g, ''], // "kahdeksan 82"
        [/(ykkö|kakko|kolmo|nelo|vito|kuto)siin\b/g, '$1sta'], [/(?<=\b(kaksi?|kolme|[23]) )kul?via\b/g, 'hutia'], [/^\W*(oi|ai)[, ]+(oi|ohi)\b/, 'ohi ohi'], [/(?<=[a-zåäö0-9][,.]? )oi(?=[ ,.]+(ja|huti|ohi)\b)/g, 'ohi'], [/\bkutisit\b/g, 'huti sit'], [/\bkutin\b/g, 'huti'], [/\b(k?akk?aa?si|seiskakasia?)\b/g, w => w[0] === 's' ? 'seiska kasi' : 'kasi'], [/(^|[ .,])(hu|k|ko|o)?(osuma|asuma|otuma|osumaa|asumaa)(?=[ .,?!]|$)/g, (m, a, b, c) => b || c[1] === 't' ? `${a}osuma${c.length > 5 ? 'a' : ''}` : m], [/\bhuuteja\b/g, 'huteja'],
        [/\b(amiss|amidst)\b/g, 'a miss'], [/\b(nissan|nissen)\b|(?<=[a-z0-9], )dennis(?= and)/g, 'miss'], [/ulkopuolit\b/g, 'ulkobulli'],
        [/\btois(s|tsi|sit)(?= )/g, 'toista sit'], [/\b(yks|kaks|viis|kuus)(?=(ysi|kasi|seiska|huti|ohi)\b)/g, '$1 '], [/\b[sk]ysi\b/g, 'ysi'], [/^\W*(huuli|puuli)(?=[,.]? (tr|tu|ja|sit|ohi|huti|\d|yks|kak|kol|nel|vii|kuu|sei|kah|yhd))/, 'bulli'],
        [/\b(kaksi?|2) (s?ekaa|eikaa|ekkaa|vigaa|viimestä)\b/g, '$1 ekaa'], [/\b(satt?a(i?nen|en)|sät[aä]i?nen)\b/g, 'sata'], [/\bs[ae]a?pa(?= ?(yksi|yks|kaksi|kaks|kolme|neljä|viisi|viis|kuusi|kuus|seitsemän|kahdeksan|yhdeksän))/g, 'sata'],
        [/\b(neljä|kolme|viisi|kuusi|kaksi) ?(k[yi]n?m?[pt]+t?iä|k[yi]nyttiä|kympiä)\b/g, '$1kymppiä'], [/\bseikk?[yi](?= \S)/g, 'seitkyt'], [/(\d)ks\b/g, '$10 yksi'], [/(?<=(tripla|tupla) ?)1eks\b/g, '18'],
        [/\b(tupla|tuplaa|tripla|triplaa) kas\b/g, '$1 kasi'], [/\b(u?tu[a-zåäö]{1,4})(?=kymp)/g, 'tupla '],
        [new RegExp(`(${U}) tois(it|ti|tit|tis)(?=[\\s.,])`, 'g'), '$1toista sit'], [new RegExp(`(${U}) kymmentä`, 'g'), '$1kymmentä'],
        [/\bviis[kj]?[aä](?=\s)/g, 'viis ja'], [/\bymp(pi|in|pin)(?=[\s.,])/g, 'kymp$1'], [/(\d0)e?ksi(?=[\s.,])/g, '$1 yksi'],
        [/\bkaikki( kolme)? (oli|eroi|voi)\W*$/, ' miss all '],
        [/\bohi(si|tsi|ksi)(?=[\s.,])/g, 'ohi sit'],
        [/seity+h?eksän/g, 'seitkytyheksän'], [/\b(seits?y(my)?t?|seit(dy|kin|ki|ty|ky|ku|ke))(?=[\s.,])/g, 'seitkyt'], [new RegExp(`\\b(${U}) ?[kp]i+t\\S?[ao]ks\\S*`, 'g'), '$1kytkaks'],
        [/\b(a )?(couple|pair)( of)?\b/g, 'two'], [/\bsataaks\S*/g, 'sata yksi'],
        [/ulkopuolel\S*/g, ' ohi '], [/ulkom?[ -]?[bph](u|uo|uu)l+i?n?(?=[\s.,!?])/g, ' ulkobulli '], [/ulko[mpbh]\S*?l+i?s+it?(?=[\s.,])/g, ' ulkobulli sit '],
        [/\bega\b/g, 'eka'], [/\b(toga|tooka)\b/g, 'toka'], [/\b(eka|toka)(?=(heitto|tikka))/g, '$1 '],
        [new RegExp(`(${U}) to(i|is|ist|ista|istä)?(?=[\\s.,])`, 'g'), '$1toista'],
        [/\ba buck\b/g, 'one hundred'], [/\b(off|missed) the (board|island|target)\b/g, 'missed'],
        [/(?<=(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|teen|ty)[,.]?) no,? (?=(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty)\b)/g, ' wait '],
        [/\bone (in|on|at) (the|a) /g, ' '], [/(?<!ty[ -])\b(two|three|2|3) (in|on|at) (the|a) (?!board)/g, '$1 times '],
        [/\b(two|2|kaksi|kaks) (first|last|others?|ekaa?|ega|ensimmäistä|viimeistä|vikaa|muuta)\b/g, ' pair '],
        [/\bone (oh|o) (?=\w)/g, 'one hundred '],
        [/bull'?s[ -]?eyes?/g, 'bullseye'], [/hären ?silmä|härän ?silmä/g, 'bullseye'], [/\bout(er| a) (ball|bull|bowl|bell)\b/g, 'outer bull'], [/\btom (?=(twenty|thirty|forty|fifty|sixty|seventy|eighty)\b)/g, 'ton '], [/ulko ?[bp]ul\S*?(ja)?(?=\s|$|[.,])/g, 'ulkobulli $1'],
        [/\b(ei ku[a-z]*|ei ole\w*|ei oo\w*|ei okka|ei vaan|no wait|i mean|or rather|my bad)\b/g, ' wait '], [/\b(take (that|it) back|go back|ota pois)\b/g, ' undo '],
        [/\bunder (that|it)\b/g, ' undo '], [/(yksi|yks|kaksi|kaks|kolme|neljä|viisi|viis|kuusi|kuus|seitsemän|kahdeksan|yhdeksän) k[yt]*[tk]*y*ks\w*/g, '$1kyt yksi'],
        [/\bthat'?s (it|all)\b/g, ' next '], [/\bsiinä (se|kaikki)\b/g, ' next '],
        [/\b(meni|meneekin|heitin|heitti|meinas)( \S+)? yli\b|\bmenyli\w*|\byli meni\b|\b(went|go|gone) over\b|\btoo (much|many)\b|\bliikaa\b/g, ' bust '],
        [/(meni|menivät|went|flew)( \S+)? (ohi|past|wide|outside)/g, ' ohi '], [/\b(ei osunu\w*|en osunu\w*|did(n't| not) hit|did(n't| not) score)( (mikään|mihinkään|mitään|yksikään|anything|any|any of them))?/g, ' miss '],
        [/\b(no score|no points|ei mitään|ei yhtään|ei pisteitä|not a single|none of them)\b/g, ' nothing '],
        [/\b(first|second|third|last|other|this|that|next|final) one\b/g, '$1'], [/\b(one|yks|yksi) (of them|was|is|hit|landed|oli|niistä|osui)\b/g, ' '],
        [/\b(the )?(rest|others|loput|muut)( of (them|the darts))?\b(?! (two|2|kaks))/g, ' leftover '], [/\b(the )?(other|both|molemmat)\b(?! (two|2|kaks))/g, ' '],
        [/\bboth\b|\bmolemmat\b/g, 'two'], [/\b(first|last|other|ekat|viimeiset|muut|toiset) (two|2|kaksi|kaks)\b/g, ' pair ']
    ].map(([re, to]) => [new RegExp(re.source.replace(/\\b/g, EDGE), re.flags), to]);

    // Where only a few words are to be expected, what sounds much like one of them is that one: "seiska tohi kasi", "nevonen, kuti, simppu".
    // Something must have been heard right all the same, and it has to be about darts only.
    function slips(s, ctx) {
        const word = /(?<![a-zåäö])(osu\S*|hu?ti\S*|ohi|seiska|kasi|ysi|[a-zäö]+(nen|toist|toista|kyt)|tupla+|tripla+|sinkku\S*|bulli|\d+)(?![a-zåäö])/;
        if(s.trim().split(/\s+/).length > 7 || !word.test(s)) return s;
        const to = (re, w) => { s = s.replace(new RegExp(`(?<![a-zåäö])(?:${re})(?![a-zåäö])`, 'g'), w); };
        to('[ktlfpg]u+t[iy][ntas]?a?|hu+[dtpb][iy]|kupi|hoti|kutis|pude|pute|mutit?', 'huti');
        to('si[nmk]+[kgp]+[uo]+|zinku|sing[uo]+|sinku', 'sinkku');
        to('[tp]ulli', 'bulli');
        if(!ctx.target) return s;
        to('n?[nl]e[vw]?onen|le[vl]onen|neulonen', 'nelonen');
        to('[ktph]o+h+i', 'ohi');
        if(/osu|hu?ti|ohi|seiska|kasi|ysi|nen|toist|kyt|sinkku|tupla|tripla/.test(s)) to('oi|oh|hoi', 'ohi'); // not the English "oh, seven"
        to('eikä(?= (ohi|osui|huti))|ega', 'eka'); to('toga(?= )', 'toka'); to('mikä(?= (osui|ohi|huti)[ .!?]*$)|viga|viika|liika|liga', 'vika');
        to('oosui|usui', 'osui');
        return s;
    }

    // The same thing said another way, or heard a little wrong where only one thing is ever said.
    const X = '(?:(?:tripl|tupl|tubl|trippel|sinkku|sinkk)\\S* ?)?[^\\s,.]+', WHICH = '(?:eka|ensimmäinen|toka|toinen|kolmas|vika|viimeinen)', IT = '(?:se|toi|tuo|tää|tämä)', NOT = '(?:ei|eihän|eiks|ei kyllä)', BE = '(?:oli|on|onkin|olikin)';
    const DART = '(?:(?:tripla|tupla|sinkku) )?(?!(?:tripla|tupla|sinkku|ei|ja|vaan|oli|on|se|toi|tuo|mikään|tikka|heitto)(?: |$))[^\\s,.]+';
    const FACE = '(?:(?:tripla|tupla|sinkku) )?(?:(?:1?\\d|20|25|50)(?!\\d)|(?:ykkö|kakko|kolmo|nelo|vito|viito|kuto|kuuto)nen|seiska|kasi|ysi|kymppi|\\S+toista?|kakskyt|kaksikymmentä|yksi?|kaksi?|kolme|neljä|viisi?|kuusi?|seitsemän|seittemän|kahdeksan|kaheksan|yhdeksän|yheksän|kymmenen|ohi|huti)';
    const SAME = [
        // "vaan yks kuustoista", "yks viistoista ja muut ohi": one of them, not a one
        [new RegExp(`^(?:vaan|vain|ainoastaan) yksi? ((?:tripla |tupla )?${FACE})$`), '$1'], [new RegExp(`^yksi? ((?:tripla |tupla )?${FACE}),? ja (?:muut|loput) (?:meni |oli )?(?:ohi|huteja|hutia|huti)$`), '$1, ohi, ohi'],
        [/^(?:ei|eihän) (?:se|toi|tuo) (?:ollut?|oo|ole) (?:mikään )?(tripla|tupla)a?$/, 'ei toi mikään $1 oo'],
        [/^(?:ei ?kun?|eikä kun) (?=(?:peruu?t?a?|kumoa|poista)(?: |$))/, ''], [/^(?:älä|älkää|elä) (?:vaan |nyt )?(?:peruu?t?a?|kumoa|poista)(?: \S+)?$/, 'joo'], [/^(?:peru|peruuta|kumoa) (?:vitonen|viitonen)$/, 'peru viimeinen'], [/kytiin(?=$|[ ,])/, 'kyttiin'],
        // "ei toka vaan vika oli ohi", "tokan kohalla on virhe, se oli yheksän"
        [new RegExp(`^ei (?:${WHICH}) vaan (${WHICH}) (?:oli |on )?(${DART})$`), '$1 oli $2'],
        [new RegExp(`^(eka|toka|vika)n? (?:(?:kohalla|kohdalla) )?(?:on|oli|meni) (?:virhe|väärin),? se (?:oli|on) (${DART})$`), '$1 oli $2'],
        // "vikana tuli ykkönen", "ekasta tuli kakskyt", "laita tokaks kakstoista"
        [new RegExp(`^(?:(?:se|ja|no|siis|laita|pistä|merkkaa|korjaa|vaihda) )*(eka(?:na|ksi?|sta)|toka(?:na|ksi?|sta)|vika(?:na|ksi?|sta)|viimeise(?:nä|ksi?|stä)|viimosena|kolmanteen|kolmanne(?:ksi?|sta)|kolmantena|toise(?:na|ksi?|sta)|ensimmäise(?:nä|ksi?|stä)) (?:(?:tuli|oli|meni|osui|heitin) )?((?:tripla|tupla)? ?${FACE})$`), (_, w, x) => `${/^(?:eka|ens)/.test(w) ? 'eka' : /^to/.test(w) ? 'toka' : 'vika'} oli ${x}`],
        // "tikka kaksi oli kakstoista", "se keskellä oleva on kakstoista"
        [new RegExp(`^(?:se |toi )?tikka (?:numero )?(yks|yksi|1|kaks|kaksi|2|kolme|3) (?:oli|on|meni) (?=\\S)`), (_, n) => `${/^y|1/.test(n) ? 'eka' : /^ka|2/.test(n) ? 'toka' : 'kolmas'} oli `],
        [/^(?:se |toi )?(?:keskellä|keskel) (?:oleva|ollu|ollut|olevan) (?=\S)/, 'toka '],
        // "ei oo viis, on kakstoista", "vitosen pitäis olla kakstoista"
        [new RegExp(`^(?:se |toi )?ei (?:oo|ole|ollut?) (${FACE}),? (?:on|oli) (${FACE})$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^(?:se |toi |ton |sen )?(${FACE}|(?:ykkö|kakko|kolmo|nelo|vito|kuto)sen|seiskan|kasin|ysin) (?:pitää|pitäisi?|pitäis|piti|kuuluisi?|kuuluis) olla (${DART})$`), (_, a, b) => `ei ollut ${a.replace(/sen$/, 'nen').replace(/(seiska|kasi|ysi)n$/, '$1')} vaan ${b}`],
        // "eka oli tripla ja toka ohi"
        [new RegExp(`^(eka|toka) (?:oli |on )(ohi|huti|${FACE}) ja (toka|kolmas|vika) (?=ohi$|huti$)`), '$1 oli $2 ja $3 oli '],
        // "yks ohi ja kaks kakskyt"
        [/^(.+) ja (?:kaks|kaksi|2) (kakskyt|kaksikymmentä|20|vitosta|ykköstä)$/, (all, a, x) => /[, ]ja /.test(a) || /,/.test(a) ? all : `${a}, ${x}, ${x}`],
        // "muuta eka ykköseks", "vaihda vika kakskytks"
        [/(^| )kuutos(?=(?:eks|ks|een|en)i?$)/, '$1kutos'],
        [new RegExp(`^(?:muuta|vaihda|korjaa|laita|merkkaa) (?:se |toi )?(${WHICH}) (?:(tripla|tupla) )?(ykkö|kakko|kolmo|nelo|vito|viito|kuto)(?:s|se)ks[ie]?$`), (_, w, r, n) => `${w} oli ${r ? r + ' ' : ''}${n}nen`],
        [new RegExp(`^(?:muuta|vaihda|korjaa|laita|merkkaa) (?:se |toi )?(${WHICH}) (?:(tripla|tupla) )?(seiska|kasi|ysi|\\S+toista|kakskyt|\\d+)ks[ie]?$`), (_, w, r, n) => `${w} oli ${r ? r + ' ' : ''}${n}`],
        // "vitonen oli muuten kakstoista": what the camera saw, and what it was
        [new RegExp(`^(?:(?:hei|no|joo|siis|mut) )?(?:se |toi )?(${FACE}) (?:oli|on|meni(?= (?:ohi|huti)$)) (?:(?:muuten|kyllä|oikeesti|oikeasti|oikeastaan|siis|varmaan|ihan|itse asiassa) )*(${FACE})$`), 'ei ollut $1 vaan $2'],
        // "tuplavitonen se toka on"
        [new RegExp(`^(tripla|tupla|sinkku) ?(${FACE}) se (${WHICH}) (?:oli|on)$`), '$3 oli $1 $2'],
        [/^(?:mun |mu ?|minun |meidän |sun )?vuoro (?:ohi|loppu|loppui|on ohi|meni)(?:[ ,]+seuraava)?$/, 'seuraava'], [/^(?:vajetaan|laidetaan|vaihetaan) vuoroa?$/, 'seuraava'],
        [/^tasan (?=[^\s,]+(?: pistettä)?$)/, ''], [/^([^\s,]+)(?: pistettä)? tasan$/, '$1'],
        // the same three times, and "kaks kakskyt ja tripla"
        [new RegExp(`^(?:ne |no )?(?:kaikki(?: kolme)?|joka tikka)(?: oli| meni| tuli| osu)? (${FACE})$`), (all, x) => /^(?:ohi|huti)$/.test(x) ? all : `${x}, ${x}, ${x}`],
        [/^2,? ?20,? ja tripla+a?$/, '20, 20, tripla 20'], [new RegExp(`^(?:kaksi?|2) ((?!ohi|huti)${FACE}),? ja (tripla|tupla)a?$`), '$1, $1, $2 $1'],
        [/\b(?:ykkös|eka)-?tikka(?= )/, 'eka'], [/\b(?:kakkos|toka)-?tikka(?= )/, 'toka'], [/\b(?:kolmos|kolmas|vika)-?tikka(?= )/, 'kolmas'], [/ (?:ja )?(?:muut|loput) (?:on |oli |meni )?(?:oikein|ok|hyvin)$/, ''],
        [new RegExp(`^(?:ei|eiku)[ ,]+(?=${WHICH} ei )`), ''],
        // The "ei" at the start was lost: "yksi vaan kahdeksantoista", "se ollut 20, se oli tupla 20"
        [new RegExp(`^(?:(?:mut|no|se|toi) )?(?:ollut?|tullut?|oo|ole) (?:muuten |oikeesti |oikeasti )?(${FACE})[,.]* (?:vaan|vain|se oli|se on) (${FACE})$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^(?:se |toi )?(${FACE})(?: (?:ollut?|oo|ole))?,? vaan (${FACE})$`), 'ei ollut $1 vaan $2'],
        // "kolmonen se vika oli", "ei toi oo viis vaan kakstoista", "eka on ykkösessä", "kolmas ei ollu tripla"
        [new RegExp(`^(?:no |ei |hei )?(${FACE}) se (${WHICH}) (?:oli|on)$`), '$2 oli $1'], [new RegExp(`^(?:ei|eihän) (?:toi|se|tuo) (?:oo|ole|ollut?) (${FACE}),? vaan (?=\\S)`), 'ei ollut $1 vaan '],
        [/\b(oli|on|meni|osui?) (ykkös|kakkos|kolmos|nelos|vitos|viitos|kutos|seiska|kasi|ysi|kympi)(?:essä|essa|ssä|ssa|een|aan|iin)$/, (_, a, n) => `${a} ${n.replace(/s$/, 'nen').replace('kympi', 'kymppi')}`],
        [new RegExp(`^(${WHICH}) ei (?:ollut?|oo|ole)(?: mikään)? (tripla|tupla)a?$`), '$1 ei ollut $2 vaan sinkku'],
        [/^(?:eiku|eikun|hups|hupsis|oho|ai|ei|voitko|voisitko|voiks|voiksä|voitsä)[ ,]+(?:peru|perua|kumoa|kumota|peruuta|peruuttaa|kumoo)(?: (?:sen?|toi|ton|äskeinen|äskeisen|viimeinen|viimeisen|viimeisin))?$/, 'kumoa'], [/^(?:ota|otetaan) (?:(?:se|toi) (?:viimeinen |viimenen |viime |edellinen )?pois|pois (?:se|toi) (?:viimeinen|edellinen))$/, 'kumoa'], [/^(?:siirrytään |mennään )seuraavaan$/, 'seuraava'],
        [/^((?:hei|no niin|no|okei|joo)[ ,]+)?(?:kumoa|peru|peruuta|poista) (?:viime|viimenen|viimeinen|viimeisin|edellinen|toi) (?:heitto|tikka)$/, 'kumoa'], [/^(?:seuraavan?|toisen) (?:pelaajan )?(?:on )?vuoro$/, 'seuraava'], [/^(?:pelkät |kaikki )?nollat (?:tuli|oli)$/, 'nolla'], [/\byh(?:d)?entoista\b/, 'yksitoista'],
        [/\bk[eä]skim+äi(?:nen|sin|s)(?= )/, 'toinen'], [/\bkeskimmäisen(?= )/, 'toisen'],
        // it fell off, or never hit the board
        [new RegExp(`(^|\\s)(${WHICH}|viimenen)(?: tikka| nuoli)? (?:tippu|tippui|putos|putosi|kimpos|kimposi|lensi)(?: (?:pois|lattialle|maahan|seinään|ulos))?$`), '$1$2 oli ohi'],
        // "vitonen onkin kakstoista", "vaihda vitonen kahteentoista", "ei se eka mikään sinkku ollu vaan tripla"
        [new RegExp(`^(?:se |toi )?(?!${WHICH} |mikä |kuka |siinä |tossa )(${FACE}) (?:onkin|olikin|onki|oliki|on oikeasti|on oikeesti) (${DART})$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^(?:vaihda|muuta|korjaa) (?!(?:20|kakskyt|kaksikymmentä) (?:\\d|yksi?|kaksi?|kolme|neljä|viisi?|kuusi?|seitsemän|kahdeksan|yhdeksän)$)(?:se |toi )?(${FACE}) (${FACE}|\\S+(?:toista|kymmene[ek]n|seen|een|iin)|\\S+teentoista)$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^(?:ei|eihän) (?:se |toi )?(${WHICH}) (?:mikään )?(${DART}|sinkku|tripla|tupla) (?:ollut?|oo|ole),? vaan (?=\\S)`), '$1 ei ollut $2 vaan '],
        [/^((?:hei|no niin|no|okei|joo)[ ,]+)?(?:kumotaan|kumm[ao][tk]aan|perutaan)(?= (?:se|toi|viimenen|viimeinen|edellinen)$|$)/, '$1kumoa'], [/^((?:hei|no niin|no|okei|joo)[ ,]+)?(?:seuraava heittäjä|seuraava heittää|(?:vaihda|vaihdetaan) (?:pelaajaa?|vuoroa?|heittäjää?))$/, 'seuraava'],
        [/^((?:mä )?(?:heitin |tuli |sain )?)(?:kaks|kaksi|2) (tripla|tupla) ([^\s,.]+)(?=,? ja \S+( \S+)?$|$)/, '$1$2 $3, $2 $3'],
        [/^(?:kuule|okei|kato|katos|(?:joo|hei) (?:mut|kuule))[ ,]+(?=\S+ \S)/, ''], [/^(?:ei (?:vaan|vain|kun)|eiku)[ ,]+(?=(?:se|toi|eka|toka|kolmas|vika|ensimmäinen|toinen|viimeinen) (?:ei|pitäisi?|pitäis|piti) )/, ''], [/\b(eka|toka|kolmas|vika|ensimmäinen|toinen|viimeinen) (?:pitäis|pitäisi|piti) olla (?=\S)/g, '$1 oli '],
        [/^((?:\S+[ ,]+){0,2})(?:kaks|kaksi|2|molemmat) (?:ensimmäistä|ekaa|ekat) (?=\S+ )/, '$1eka ja toka '], [/^((?:\S+[ ,]+){0,2})(?:kaks|kaksi|2|molemmat) (?:viimeistä|viimestä|vikaa|vikat) (?=\S+ )/, '$1toka ja vika '],
        [/\bkumoo\b/, 'kumoa'], [/^((?:hei|no niin|no|okei|joo|kuule|ei)[ ,]+)?(?:vuoro vaihtuu|vuoron vaihto|vaihto|se oli siinä)(?= nyt| kiitos|$)/, 'seuraava'],
        [/\bei ku+sata/, 'eiku sata'],
        [/^(?:[pmt]?[äa]{2}rin?|vääri)(?=[ ,])/, 'väärin'], [/^vaihdat? ?(?:to|e)?toka /, 'vaihda toka '], [/^(?:vaihde?ta|laihda) (?=(?:eka|toka|vika) )/, 'vaihda '], [/^korjaa ?ika /, 'korjaa eka '],
        [/^[mp]ika oli (?=.*(?:tripla|tupla|\d|onen))/, 'vika oli '], [/^v[äa]{2}ri[n]?[ ,.]+(?!peru|kumoa|poista)(?=\S+( \S+)?$)/, 'eiku '],
        [/^[\s.,]*(?:(?:hei|no|joo|juu|mut|mutta|siis|niin|kato|mun mielestä|minun mielestäni|musta|kyl|kyllä|öö+)(?![a-zåäö'])[ ,]*)+(?=\S+ \S)/, ''],
        [/^(?:kor[jg]i?aa?|[vl]aihda|muuta|laita|merkkaa) ?(?:eikä|eikö|aika|ika|eka[ns]?) /, 'korjaa eka '], [/^hei[kt]+[aä]+ (?=oli)/, 'eka '],
        [/^korjaa ([123])[., ]+(?=[a-zåäö\d])/, (m, n) => `korjaa ${['eka', 'toka', 'kolmas'][n - 1]} `],
        [/^ei (?:kun|kuin|ku) (?=\S)/, 'eiku '],
        [new RegExp(`^(?:eikö|eiks|eikö[hs]) ?${IT} ?(?:ollut?|oo|ole) (${X})$`), 'se oli $1'],
        [/^se(?:hän|han) oli /, 'se oli '], [new RegExp(`^(?:se )?${IT} (?:on|oli) (?=${X}$)`), 'se oli '],
        // "ei se ollut kakskyt, se oli tupla kakskyt", "eihän se kakskyt ollut vaan…", "kakskyt on väärin, se oli…"
        [new RegExp(`(^|\\s)${NOT} (?:${IT} )?(?:ollut?|ole|oo) (\\S+(?: \\S+){0,2}?)[,.]* (?:(?:vaan|vain) )?${IT} ${BE} (?=\\S)`), '$1ei ollut $2 vaan '],
        [new RegExp(`^${NOT} (?:${IT} )?(${X}) (?:ollut?|ole|oo)[,.]* (?:(?:vaan|vain) )?(?:${IT} ${BE} )?(${X})$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^(${X}) (?:on|oli|meni) (?:väärin|väärä)[,.]* (?:(?:vaan|vain) )?(?:${IT} ${BE} )?(${X})$`), 'ei ollut $1 vaan $2'],
        [new RegExp(`^ei (?!oo |ole |ollu)(${X})[,.] (${X})$`), 'ei ollut $1 vaan $2'],
        // "kyl se tripla viis oli", "kakskyt se oli", "ykkönen oli eka"
        [new RegExp(`^${IT} (${X}) (?:oli|on)$`), 'se oli $1'], [new RegExp(`^(?!${WHICH} )(${X}) (?:${IT} )?(?:oli|on) (${WHICH})$`), '$2 oli $1'],
        [new RegExp(`^(?!${WHICH} |ei|mikä|kuka|mitä|kenen)(${X}) (?:${IT} )?(?:oli|on)$`), 'se oli $1'],
    ];
    // However it is put, "hei toi pitäis kyllä olla tripla viis" says "se oli tripla viis", and "toka tikka meni oikeesti ohi" says "toka oli ohi":
    // small words in any order, and one dart at the end.
    const LEAD = '(?:hei|no|kuule|kato|katos|joo|juu|mut|mutta|niin|siis|eiku|ei(?! (?:se |toi |tuo )?(?:ollut?|oo|ole|tullu|osunu|menny)))', EYE = '(?:kamera (?:näki|luki|katto|katsoi) (?:sen |ton |tän )?(?:väärin|huonosti))',
        WHO = '(?:se|sen|toi|ton|tuo|tuon|tää|tän|tämä|siinä|tossa|tuossa|siihen|mulla|mun|tikka|tikan|nuoli|heitto)', DID = '(?:oli|on|olis|olisi|olikin|oliki|onkin|onki|meni|osui|osu|tuli|lukee|pitäis|pitäisi|piti|pitää|kuuluis|kuuluisi|täytyis|olla|pitäny|menny|osunu)',
        SURE = '(?:kyllä|kyl|muuten|siis|oikeesti|oikeasti|varmaan|varmasti|kans|kanssa|ihan|selvästi|selkeesti|tietenkin|tietysti|itse asiassa|asiassa|nyt|vaan|vain|musta|mun mielestä|sit|sitten|just|juuri|kuitenkin)';
    const PUT = new RegExp(`^(?:(?:${LEAD}|${EYE}|korjaus|väärin)[ ,.]+)*(?:${WHO} )*(?:(${WHICH}|viimenen|viimonen|ensimmäisen|toisen|kolmannen|viimeisen) )?(?:${WHO} |${SURE} )*(?:${DID}[ ,]+)(?:(?:${DID}|${SURE}|${WHO})[ ,]+)*((?:(?:tripl|tupl|tubl|trippel|sinkku|sinkk)\\S* ?)?[^\\s,.]+)$`);
    const NTH = { viimenen: 'vika', viimonen: 'vika', viimeisen: 'vika', ensimmäisen: 'eka', toisen: 'toka', kolmannen: 'kolmas' };
    function put(t) {
        const m = t.match(PUT);
        if(!m || /osui? *,|osu.*osu/.test(t) || /^(?:yli|läpi|poikki|oikein|väärin|väärä|hyvin|huonosti|vielä|pois|kiinni|bust)$/.test(m[2]) || /(?:l[tl][aä]|lle|st[aä]|ss[aä])$/.test(m[2].replace(/toista$/, '')) || new RegExp(`^(?:${WHICH}|${WHO}|${DID}|${SURE}|${LEAD})$`).test(m[2])) return t;
        if(m[1]) return `${NTH[m[1]] || m[1]} oli ${m[2]}`;
        return /(?:^|\s)(?:ei|eiku|väärin|huonosti|korjaus|pitäisi?|pitäis|piti|kuuluisi?|kuuluis|täytyis)(?=[\s,.])/.test(t) ? `eiku se oli ${m[2]}` : `se oli ${m[2]}`; // not a new dart for sure
    }
    // "Eka", "toka" and "vika" are so short that they stick to the word beside them or are heard as another one.
    const NOW = '(?=[ ,]+(?:oli|on|meni|olis|olisi|olikin|pitäisi?|pitäis|piti|ei|kyllä|muuten|tikka|huti)(?: |$))', FIELD = '(?=[ ,]+(?:oli |on |meni )?(?:tripl\\S*|tupl\\S*|ohi|huti|bulli|\\d|\\S+(?:toista?|kyt|kymmentä|nen)|yksi?|kaksi?|kolme|neljä|viisi?|kuusi?|seiska|seitsemän|kasi|kahdeksan|kaheksan|ysi|yhdeksän|yheksän))';
    const AT = { yhdessä: 'yksi', kahdessa: 'kaksi', kolmessa: 'kolme', neljässä: 'neljä', viidessä: 'viisi', kuudessa: 'kuusi', seitsemässä: 'seitsemän', seittemässä: 'seitsemän', kahdeksassa: 'kahdeksan', kaheksassa: 'kahdeksan', yhdeksässä: 'yhdeksän', yheksässä: 'yhdeksän', kympissä: 'kymppi', kakskytissä: 'kakskyt' };
    const PLACED = [
        // "ei hitto se kakskyt oli tripla", "jootoka meni ohi", "tossa vikassa pitäis olla kasi", "toka on kaheksassa"
        [/^(?:(?:voi |ei |no )*(?:hitto|hitsi|hemmetti|helvetti|vittu|perkele|saatana|jumalauta|jumankauta|prkl|himputti|äh|hyi)(?: vie| soikoon| sentään)?[ ,.]+)+(?=\S+ \S)/, ''], [/^(joo|mut|hei|no)(?=(?:eka|toka|vika)(?: |$))/, '$1 '],
        [/^((?:(?:hei|no|joo|mut|siis)[ ,]+)?)(?:(?:tossa|siinä|tuossa|täällä)[ ,]+)?(eka|toka|vika)ssa(?= (?:tikassa )?(?:on|oli|pitäisi?|pitäis|piti|kuuluisi?|kuuluis) )/, '$1$2'],
        [new RegExp(`((?:^| )(?:on|oli|meni|osui?)(?: (?:kyllä|muuten|siis|ihan|varmaan))* )(${Object.keys(AT).join('|')})$`), (_, a, b) => a + AT[b]],
        // the end of "kakskyt" was lost: three twos would be "kolme kakkosta"
        [/^((?:heitin|tuli|sain|no) )?(?:kolme|3) kertaa (?:kaks|kaksi|2)$/, (_, a = '') => `${a}20, 20, 20`],
        [/^((?:hei|no|joo|mut) )?eka(?:inen| ?ja) toka(?= (?:oli |meni )?ohi)/, (_, a = '') => `${a}eka ja toka`], [/^(eka ja toka(?: oli| meni)?) ohi ohi$/, '$1 ohi'], [/ (oli|on|olla) yhteen$/, ' $1 ykkönen'],
        // two of the same, unless there was a pause between them
        [/^((?:heitin|tuli|sain|no) )?(?:kaks|kaksi|2) (?:kakskyt(?:ii|iä|tii)?|kaksikymmentä|20) (?:ja )?(?=\S+(?: \S+)?$)/, (_, a = '') => `${a}20, 20, `],
        [/(^|[ ,.])toi ?to(ka|inen) /, '$1toi to$2 '], [/^mi[kt][aä] (?=heitto oli|tikka oli|meni (?:reuna|ohi|seinä))/, 'vika '], [/^vii?ka ?meni?t?(?:tei|ti)? (?=reuna|ohi|seinä)/, 'vika meni '],
        [/^(\S+(?: tikka| heitto)?) (?:meni|osui|lensi) reuna(?:an|lle|lta|sta)?$/, '$1 meni ohi'], [/^(\S+(?: tikka| heitto)?) (?:putosi?|tippui?|tipahti|lähti) (?:pois|irti)$/, '$1 oli ohi'], [/^vii?t[oai]i?nen (?=oli|on|meni)/, 'vitonen '],
        [/ohi(?=(?:yksi?|kaksi?|kolme|kasi|seiska|vitonen|ykkönen|kakkonen|kutonen|nelonen|ysi)(?:$|[ ,]))/, 'ohi, '], [/^(tripla|tupla) (\d+),? ohi,? /, '$1 $2, ohi, '], [/(^|[ ,])n[ao]pa ?kymppi/, '$1napakymppi'],
        [/^(kaksi?|2),? tripla ?(kakskytä?|kaheksantoista|yheksäntoista|ysitoista|1\d|20)a?,? ja (\S+)$/, 'tripla $2, tripla $2, $3'], [/^(kaksi?|2),? tripla ?(kakskytä?|1[5-9]|20)$/, 'tripla $2, tripla $2'],
        [/^eik[aä] ja ?t?toka /, 'eka ja toka '], [/(^|[ ,])tokaali /, '$1toka oli '], [/^kato nyt,? /, ''], [/^(\d)5istettä$/, '$10 pistettä'],
        [/ muuto[hr]i+n?(?=$|[ ,?])/, ' muut ohi'], [/(^|[ ,.])korjaa ?toka /g, '$1korjaa toka '], [/^mu ?toka /, 'mun toka '], [/(^|[ ,])to(?:o|g)a (?=oli|on|meni|tikka)/g, '$1toka '],
        [/^(?:se eikä|sekä) (?=tais)/, 'eka '], [/(,|^hei,? se) (?:mikä|riika|liika|pika) oli /, '$1 vika oli '], [/ (?:melonen|eloinen|levonen|elonen)(?=$|[ ,])/g, ' nelonen'],
        [/ 1satoista(?=$|[ ,])/, ' 12'], [/^(?:ritolla|virtula)(?= (?:\d|on |oli ))/, 'tripla'], [/ kutia$/, ' hutia'], [/^ei (\S+) vaan yhteen$/, 'ei $1 vaan ykkönen'], [/^laiteta triplaa?$/, 'laita eka triplaks'],
        // words run together, or heard as the nearest everyday word
        [/^h?ei ?toka+n(?= )/, 'hei tokan'], [/\b(eka|eikä|epä|toka|vika) ?tippu ?maaha?n?$/, (_, w) => `${/^e/.test(w) ? 'eka' : w} oli ohi`], [/^toka ?[ou]su(?= )/, 'toka osui'], [/^(?:mika|mikä|mik|lika|pika)(?= (?:ei pysy|oli tripla|oli tupla))/, 'vika'],
        [/^(?:mun |mon|mun)(eka|toka|vika|vikan?) ?(?:heitto|heittu|tikka)?(?= (?:oli|meni|on|ei) )/, '$1'], [/ (oli|on|ollut?) triplaa$/, ' $1 tripla'], [/ (?:riipla|triipla)$/, ' tripla'], [/\b(oli|olla) yhteinen$/, '$1 ykkönen'],
        [/ (?:ka)?tu[tp]v+aks[ie]?$/, ' tuplaks'], [/^vaihde?ta eikä /, 'vaihda eka '], [/^laita vikak /, 'laita vikaks '],
        [/^((?:oho|hups|ai|no|hei)[ ,.]+)?perus? ?(?:ja|se) (?:viimeinen|viimenen)$/, 'peru'], [/^((?:oho|hups|ai)[ ,.]+)kumaa$/, '$1kumoa'], [/^vuoro ?va(?:ihtuu|ituu|ipuu|ihtu)$/, 'vuoro vaihtuu'], [/^seuraava heitä$/, 'seuraava heittää'],
        [/^320$/, '20, 20, 20'],
        // past the edge, whatever is said to be the edge
        [/\b(?:(?:laidan|reunan|taulun|tuplan|tuplien|kehän|laudan) (?:yli|ohi|ulkopuolelle|ulkopuolella|vierestä|viereen)|(?:yli|ohi) (?:laidan|reunan|taulun|tuplan|laudan|taulusta)|sivuun|seinään)$/, 'ohi'],
        [/^((?:hei|no|joo|siis|mut)[ ,]+)?(?:vita|vika)mi?ni (?=ohi$)/, '$1vika meni '], [/^((?:hei|no|joo|siis|mut)[ ,]+)?(?:v|p|m|l)ikameni(?= )/, '$1vika meni'], [/^(hei[ ,]+toi )pika(?=[ ,]+ei )/, '$1vika'],
        [/^(?:joka|roka|toga) huti$/, 'toka huti'], [/^(toka|eka|vika|kolmas) huusi$/, '$1 huti'], [/^kolma s?eitto(?= )/, 'kolmas heitto'], [/^vitona(?= oli)/, 'vitonen'],
        [/ oli (?:siin[kg]u|simp+u|sin[pg]+u|sin[kg]u|siihen)$/, ' oli sinkku'], [/\btriple neu(?:v|r)onen$/, 'tripla nelonen'], [/^painat?oka(?= tuplaks| triplaks)/, 'vaihda toka'],
        [/^muutaa? ?(?:ika|aika|eikä|eka[an]*)(?= )/, 'muuta eka'], [/^eikä (?=(?:ykkönen|kakkonen|kolmonen|nelonen|vitonen|kutonen|seiska|kasi|ysi|kymppi|\d+),? toka )/, 'eka '],
        [/ (?:hudi|huti|ohi|nolla)ks[ie]?$/, ' ohi'], [/(eka|toka|vika|kolmas|ensimmäinen|toinen|viimeinen|tikka) (?:(?:meni|lensi|lähti) (?:pihalle|metsään|hukkaan|pieleen|harakoille|karkuun|sivuun)|ei (?:ollut?|oo|ole|pysyny|pysynyt|osunut?|mennyt?) (?:taulussa|tauluun|sisään|kiinni|taulua)|(?:oli |on )?ulkona)$/, '$1 oli ohi'],
        [/\bkahdessatoista$/, 'kakstoista'], [/\bkahdestatoista$/, 'kakstoista'], [/\bkahdeskymmenes$/, 'kakskyt'],
        // how sure somebody is changes nothing: "ihan selvä tripla"
        [/(?:(?:ihan|aivan|täysin) )?(?:selvä|selkee|selkeä|varma|puhdas|puhas) (?=(?:tripla|tupla|sinkku|huti|ohi)$)/, ''],
        [/\b(?:kol?mas?|vika) ?s?tikk?a ?(?=\S)/, 'kolmas '], [/\b(?:kakkos?|katkos|kos)tikka(?= )/, 'toka'], [/^merkkaa ?(?=eka|toka|vika)/, 'merkkaa '], [/^(\S+ toi viime)$/, '$1nen'],
        [/\bviine (?=heitto)/, 'viime '], [/\bpiti? ?(?:jo|i)?olla (?=\S+$)/, 'piti olla '],
        [/^(?:vaida|laida|vaihdan)(?= )/, 'vaihda'], [/\b[st]elkkää (?=ohi|huti)/, 'pelkkää '], [/\b(?:sin[kg]+uks[ie]?|sinkuiksi)\b/, 'sinkku'], [/^laita ?[vp]ika ?(?=sinkku)/, 'laita vika '], [/^mikä oli (?=vaan )/, 'vika oli '],
        [new RegExp(`^(?:lika|mika|pika|mikaa)${NOW}`), 'vika'], [/^mikaoli /, 'vika oli '], [/(^ei se |^tripla se |^tupla se |^kyllä (?:toi|se) )(?:eikä|seekka|ekä) /, '$1eka '], [/\b(?:ekala|egala|egalla) /, 'ekalla '],
        [/^kuule+[ ,]?ka(?= )/, 'kuule eka'], [/^hei ?(?:toi?ka|tokaa)(?= )/, 'hei toka'], [/^heitoinen(?= )/, 'hei toinen'], [/^okei[ ,]?ka(?= )/, 'okei vika'], [/\b(eka|toka|vika)(meni|oli|on|ei|huti|ohi)\b/g, '$1 $2'],
        [new RegExp(`(^|^(?:\\S+[ ,]+))(?:eikä|eika|eikka)${NOW}`), '$1eka'], [new RegExp(`(^|[ ,.]|ja )(?:tokaa|tokka|toko|toga)${NOW}`, 'g'), '$1toka'],
        [new RegExp(`([ ,.]ja |^|[ ,.] )(?:viika\\S?|vikat|liika|viiko|viga)${NOW}`, 'g'), '$1vika'], [new RegExp(`([ ,.]ja )(?:viika\\S?|vikat|liika|viiko|viga)${FIELD}`, 'g'), '$1vika'],
        [new RegExp(`( oli .*[.,]) (?:viika\\S?|vikat|liika)${NOW}`), '$1 ja vika'], [new RegExp(`( ja )3\\.${FIELD}`), '$1kolmas'], [/\b(\S+)-ikä (?=\S+$)/, '$1 eikä '],
        [/^((?:no niin|hei|okei|joo|no)[ ,.]+)?peru(?:s se|ssa|s sen|k?seen|sta|sse|s|sen)$/, '$1peru se'], [/^((?:no niin|hei|okei|joo|no)[ ,.]+)?(?:kumo|kumua)$/, '$1kumoa'], [/^((?:no niin|hei|okei|joo|no)[ ,.]+)?(?:se ?braava|seurava|seuraa va)$/, '$1seuraava'], [/\b(eka|toka) (?:ja|jo) ?tokaa?n?(?=[ ,])/, 'eka ja toka'], [/\b(?:kaksi|kaks|2) eka (?=oli|on|meni)/, 'eka ja toka '],
        // The first word was lost: "[toka] oli 14 ja kolmas oli 18". Which one "18 ja vika oli 7" began with is not known, so only the last one is.
        [/^(?:oli |on )?(?!eka|toka)((?:(?:tripla|tupla) )?[^\s,.]+)[,.]? ja kolmas (?:oli |on )?((?:(?:tripla|tupla) )?[^\s,.]+)$/, 'toka oli $1 ja kolmas $2'], [/^(?:oli |on )(?!eka|toka)(?:(?:tripla|tupla) )?[^\s,.]+[,.]? ja (?:vika|viimeinen) (?=(?:(?:tripla|tupla) )?[^\s,.]+$)/, 'vika oli '],
        [/^(?!eka|toka|ensimmäinen|toinen)(?:(?:tripla|tupla) )?[^\s,.]+[,.]? ja (?:vika|viimeinen) (?:oli|on) (?=(?:(?:tripla|tupla) )?[^\s,.]+$)/, 'vika oli ']
    ];
    // Words that change nothing after "oli", "on" and the like, wherever that is.
    const EMPTY = /(^|\s)(oli|on|meni|osui|olla|ollut?|olikin|olis|olisi|ei|se)((?: (?:kyllä|kyl|muuten|oikeesti|oikeasti|varmaan|varmasti|selvästi|tietenkin|tietysti|(?:itse )?asiassa|kuitenkin|kans))+)(?=\s+\S)/g;
    const tidy = (text) => {
        text = text.replace(/^\s*\S{2,4} (?=(kumoa|peruuta)[.!]?$)/i, ''); // "hups, kumoa" is easily heard as "yks kumoa"
        text = text.replace(/^(korjaus|korjaa|eikun)(?=eka|toka|vika|viim|yks|kaks|kol|nel|vi|kuu|kut|seis|seit|kas|kah|yh|ys|ky|tri|tup|ohi|hut|bul)/i, '$1 '); // no pause between them
        const t = text.toLowerCase().replace(/^[\s.,]+|[\s.,!?]+$/g, '');
        // In a list of darts "27" is a double seven and "triple 60" a triple 20: there is no such field.
        const listed = (t.match(/[^\s,.]+(?=,| ja )/g) || []).length >= 1 && t.split(/, | ja /).length === 3;
        const darts = !listed ? t.replace(/(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän) kymmene(?= \S)/g, '$1kymmentä') : t.replace(/(^|, | ja |heitin |tuli |ensin |sitten )2([1-46-9])(?=,| ja |$)/g, '$1tupla $2').replace(/(^|, | ja |heitin |tuli |ensin |sitten )3([1-9])(?=,| ja |$)/g, '$1tripla $2').replace(/tripla+ 60(?!\d)/g, 'tripla 20').replace(/tupla+ 40(?!\d)/g, 'tupla 20');
        const was = SAME.reduce((a, [re, to]) => a.replace(re, to), put(PLACED.reduce((a, [re, to]) => a.replace(re, to), darts).replace(EMPTY, '$1$2')));
        return was === t || !/[\d]|[a-zåäö]/.test(was) ? text : was;
    };

    function tokens(text, ctx = {}) {
        text = tidy(text);
        let s = ` ${text.toLowerCase().normalize('NFC').replace(/[’`]/g, "'").replace(/ü/g, 'y').replace(/[õ]/g, 'ö')} `;
        s = s.replace(/(\d)(k|km\w*|kym\w*|ky\w*)(?=[\s.,!?]|$)/g, (m, d) => `${d}0many `) // "2k", "22 km": spoken tens
            .replace(/(\d)k?köstä/g, '$1 ykköstä').replace(/(\d)k(ymppi\S*)/g, '$10many ')
            .replace(/2-?(?=(vito|kolmo|nelo|kuto|ykkö|kakko|seisk|ysi|kasi))/g, '20 ')
            .replace(/(\d)(k)yks\w*/g, '$10 yksi')
            .replace(/\b1st\b/g, 'first').replace(/\b2nd\b/g, 'second').replace(/\b3rd\b/g, 'third').replace(/(\d)th\b/g, '$1');
        if(ctx.sums === false && !ctx.x01) s = slips(s, ctx);
        if(ctx.target) s = s.replace(/\b(one|yks|yksi|1) (hit|osu\w*)/g, ' hit ');
        PHRASES.forEach(([re, to]) => { s = s.replace(re, to); });
        s = s.replace(/(\d)'?s\b/g, '$1many ').replace(/(tripp?la|tu[ptk]{1,2}la|topla|triple|double|treble)(?=[a-zäö0-9]{2,})/g, '$1 ').replace(/\b([td])(\d{1,2})\b/g, (m, r, n) => `${r === 't' ? 'triple' : 'double'} ${n}`)
            .replace(/([a-zäö])(\d)/g, '$1 $2').replace(/(\d)(?!many)([a-zäö])/g, '$1 $2');
        const words = s.match(/\d+(?:many)?|[a-zåäö']+|[×*=+,;.]/g) || [];
        const out = [];
        let unknown = 0, doubt = 0, strange = 0, foreign = 0, only = false;
        words.forEach((w, at) => {
            if(/^[,;.]$/.test(w)) { if(out.length && at < words.length - 1) out[out.length - 1].pause = true; return; }
            if(/^\d/.test(w)) { const d = w.replace('many', ''); out.push({ k: 'num', n: Number(d), digits: d, many: /many/.test(w) }); return; }
            if(w === 'justone') { only = true; return; }
            if(w === 'pair' || w === 'leftover') { out.push({ k: w }); return; }
            const key = KEYS.find(([, re]) => re.test(w));
            if(key && !(['hit', 'shanghai'].includes(key[0]) && !ctx.target)) {
                out.push({ k: key[0] === 'top' ? 'num' : key[0], n: 20, w, many: key[0] === 'bull' && /^(bulls|bullseyes|[bp]ullia|napakymppiä)$/.test(w) });
                return;
            }
            const over = /^sata(?=\S{3})/.test(w) && !numberWord(w) && (numberWord(w.slice(4)) || (m => m && { n: FI[m[1]] * 10 + FI[m[2]] })(w.slice(4).match(FI_RUN))); // "satavitonen"
            if(over && over.n > 0 && over.n < 100) { out.push({ k: 'num', n: 100 + over.n, w }); return; }
            if(/^sa[td]aksi$/.test(w)) { out.push({ k: 'num', n: 102, w, other: 101 }); return; }
            const num = numberWord(w);
            if(num) {
                const into = !num.en && /(een|iin|aan|ään)$/.test(w); // "kaksi ykköseen": where the darts went
                out.push({ k: 'num', ...num, w, into, many: num.many || into });
                return;
            }
            const after = words[at + 1] || '', number = /^\d/.test(after) || !!numberWord(after), prev = out[out.length - 1];
            const ring = !key && number && !/^(tuolla|tuoda|tuota)$/.test(w) && (/^[tsvhp]*[lr]e?[iy]+[pktbgv]*[uoie]?(l+a|[uo]a)t?$|^(?!kiva|hiva)[tsvhpkrl]*e?[iy]+r?[pktbgv]+[uoie]*(l+aa?|[uo]a|aa?)t?$|^[stvhlr]+[iy]+[pktbgv]+[uo]a$|^[tlrv]a?ipp?a$/.test(w) ? 'triple' : /^t[uyo]+[pktgb]*[uoie]?(l+a|[uo]a)t?$/.test(w) ? 'double' : '');
            if(ring) { doubt += 0.2; out.push({ k: ring, w }); return; } // "ritua kahdeksantoista"
            if(w in HOMOPHONES && prev && !prev.pause && ['triple', 'double', 'single'].includes(prev.k) && !number) { out.push({ k: 'num', n: HOMOPHONES[w], en: true, w }); return; } // "triple ate"
            const near = key ? null : nearest(w);
            if(near) {
                doubt += 0.4;
                const k = KEYS.find(([, re]) => re.test(near));
                out.push(k ? { k: k[0], w: near } : { k: 'num', ...numberWord(near), w: near });
                return;
            }
            unknown++;
            if(!TALK.has(w) && !(w in HOMOPHONES)) { strange++; if(isForeign(w)) foreign++; }
            if(w.length === 1 && at >= words.length - 2 && /[b-hj-z]/.test(w)) doubt += 1; // a word that was cut off: "forty f"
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
        return { list: settle(list, ctx), unknown, doubt, strange, foreign, only };
    }

    // Brings what was said in another order, or for several darts at once, to the plain form: a ring, then its number.
    function settle(list, ctx) {
        const ring = (t) => !!t && (t.k === 'triple' || t.k === 'double'), field = (t) => !!t && (t.k === 'num' || t.k === 'bull');
        if(!ctx.target) list = list.filter((t, i) => !(ring(t) && list[i + 1] && list[i + 1].k === t.k)); // "tripla tripla 20"
        const same = (n, ...part) => Array(n).fill(0).flatMap(() => part.map((t, i) => ({ ...t, many: false, gap: false, pause: i === part.length - 1 })));
        list = list.slice();
        // "kuustoist, kolmannen, kymmenen": "kolmonen" heard wrong, unless other places are told too
        if(!list.some(t => t.k === 'first' || t.k === 'second')) list = list.map((t, i) => i && t.w === 'kolmannen' ? { ...t, k: 'num', n: 3, noun: true } : t);
        // "yks tripla ja kaks sinkkua kakskyt"
        for(let i = 0; i + 4 < list.length + 1; i++) if(ring(list[i]) && list[i + 1]?.k === 'plus' && list[i + 2]?.k === 'num' && [2, 3].includes(list[i + 2].n) && list[i + 3]?.k === 'single' && list[i + 4]?.k === 'num')
            list.splice(i + 1, 3, { ...list[i + 4], many: false, pause: true }, ...same(list[i + 2].n - 1, list[i + 4]));
        // "kakskyt triplana", "seiskan tupla", "twenty treble"
        for(let i = 1; i < list.length; i++) {
            const a = list[i - 1], b = list[i], c = list[i + 1];
            if(!ring(b) || a.k !== 'num' || a.n < 1 || a.n > 20 || a.pause || ring(list[i - 2])
                || (a.n > 1 && a.n < 4 && field(c) && c.many)) continue; // "kaks tripla kakskymppiä"
            if(/^(tripl|tupl)(ana|aan|assa|alla|aks|aksi)$|^(doubled|trebled|tripled)$/.test(b.w) || ((!c || b.pause || !field(c)) && !(ctx.target && a.n <= 3 && !a.noun)))
                list.splice(i - 1, 2, { ...b, pause: false, gap: false }, { ...a, many: false, pause: b.pause, gap: b.gap });
        }
        // "all in the triple twenty", "kaikki ykköseen", "missed them all"
        for(let i = 0; i < list.length; i++) {
            if(list[i].k !== 'all') continue;
            const from = i + (list[i + 1] && list[i + 1].k === 'num' && list[i + 1].n === 3 && !list[i + 1].noun ? 2 : 1), x = list[from], y = list[from + 1], end = from >= list.length;
            const before = end && field(list[i - 1]) && ring(list[i - 2]) ? list.slice(i - 2, i) : end && i && (list[i - 1].k === 'miss' || list[i - 1].k === 'bull') ? [list[i - 1]] : null;
            if(before) list.splice(i - before.length, list.length, ...same(3, ...before));
            else if(ring(x) && field(y) && y.n <= 20) list.splice(i, from + 2 - i, ...same(3, x, y));
            else if(x && (x.k === 'miss' || x.k === 'bull' || (ctx.target && (x.k === 'hit' || x.k === 'single' || ring(x))) || (x.k === 'num' && x.n <= 20 && (x.many || x.noun || x.w || from === i + 2)))) list.splice(i, from + 1 - i, ...same(3, x));
            else list.splice(i--, 1);
        }
        // "ja kahdesti ykköseen"
        for(let i = 0; i < list.length; i++) if(list[i].k === 'again' && !list[i].pause && (field(list[i + 1]) || ring(list[i + 1])) && (!i || !field(list[i - 1])))
            list.splice(i, 1, { k: 'num', n: /^(thr|kol)/.test(list[i].w) ? 3 : 2, w: 'kaksi' }, { k: 'times' });
        // "eka kakskyt, muut ohi", "the rest in the one"
        for(let i = 0; i < list.length; i++) {
            if(list[i].k !== 'leftover') continue;
            const x = list[i + 1], y = list[i + 2], size = ring(x) && field(y) ? 2 : x && (x.k === 'miss' || (ctx.target && (x.k === 'hit' || x.k === 'single' || ring(x))) || (field(x) && !(x.n > 20))) ? 1 : 0;
            const told = (ctx.thrown || 0) + list.filter((t, j) => (j < i || j > i + size) && (field(t) || t.k === 'miss' || (ctx.target && (t.k === 'hit' || t.k === 'single' || ring(t)) && !field(list[j + 1]) && !field(list[j - 1])))).length;
            list.splice(i, 1 + size, ...(size && told ? same(told === 1 ? 2 : 1, ...list.slice(i + 1, i + 1 + size)) : list.slice(i + 1, i + 1 + size)));
        }
        // Cricket: nobody throws at the two, so "kaks viistoista" are two fifteens
        if(!ctx.sums && !ctx.target) list = list.map((t, i) => {
            const n = list[i - 1];
            return t.k === 'num' && t.n >= 15 && t.n <= 20 && n && n.k === 'num' && (n.n === 2 || n.n === 3) && !n.noun && !n.pause && !n.gap && !ring(list[i - 2]) ? { ...t, many: true } : t;
        });
        if(!ctx.target) return list;
        // Hits and rings without a number belong to the number everybody throws at.
        const out = [], scored = list.filter(t => field(t) || ring(t) || ['miss', 'hit', 'single', 'shanghai', 'zero'].includes(t.k));
        const mark = (t) => ({ k: 'mark', mult: t.k === 'triple' ? 3 : t.k === 'double' ? 2 : 1, w: t.w });
        // More than three darts: the pause between a ring and its number was none, "ohi ja tupla, nelonen ja ohi".
        if(scored.length > 3 && scored.filter((t, i) => !(ring(t) && field(scored[i + 1]) && t.pause)).length <= 3) list.forEach((t, i) => { if(ring(t) && field(list[i + 1])) t.pause = false; });
        for(let i = 0; i < list.length; i++) {
            const a = list[i], b = list[i + 1], c = list[i + 2], bare = (t, u) => t && (t.k === 'hit' || t.k === 'single' || ring(t)) && (!field(u) || t.pause);
            if(a.k === 'shanghai') out.push(...[1, 2, 3].map(mult => ({ k: 'mark', mult })));
            else if(a.k === 'hit' && i && field(list[i - 1]) && !list[i - 1].pause) continue; // "seiska osui"
            else if(a.k === 'pair' && bare(b, c)) { out.push(...same(2, mark(b))); out[out.length - 1].pause = true; i++; }
            else if(a.k === 'hit' && !a.pause && b && (field(b) || ring(b) || b.k === 'single')) continue; // "hit the double"
            else if(a.k === 'num' && a.n >= 1 && a.n <= 3 && !a.noun && !a.pause && bare(b, c)) { out.push(...same(a.n, mark(b))); i++; }
            else if(a.k === 'num' && a.n >= 1 && a.n <= 3 && !a.noun && a.n !== ctx.target && scored.length === 1 && !(ctx.fix && list.some(t => PLACES[t.k] || t.k === 'wait'))) out.push(...same(a.n, mark({ k: 'hit' })));
            else if(bare(a, b)) out.push({ ...mark(a), pause: true });
            else out.push(a);
        }
        return out;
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
        const out = [{ v: [t.n], cost: t.n <= 180 ? 0 : 9 }]
        if(t.other) out.push({ v: [t.other], cost: 0.15 }); // "satakaksi" or "satayksi"
        if(t.apart) { out[0].cost = 0.5; out.push({ v: t.apart, cost: 0 }); }
        const two = tensAndOnes(t.n), lost = (t.digits || '').match(/^2(1\d)$/); // "kakskyt yheksäntoist" written as "219"
        if(lost) out.push({ v: [20, Number(lost[1])], cost: 0.4 });
        if(two) out.push({ v: two, cost: 0.4 });
        const hundred = (t.digits || '').match(/^(?:100?|1(?=11\d))([1-9]\d)$/); // "sata neljäkymmentä" written as "1040"
        if(hundred && (t.n < 1200 && t.n > 1100 || !isField(Number(hundred[1])))) out.push({ v: [100 + Number(hundred[1])], cost: 0 });
        if(t.digits && t.digits.length > 1) {
            cuts(t.digits).filter(c => c.length > 1).forEach(c => {
                out.push({ v: c, cost: 0.8 + 0.5 * c.length });
                if(c.length < 3 && tensAndOnes(c[0])) out.push({ v: [...tensAndOnes(c[0]), ...c.slice(1)], cost: 1.2 + 0.5 * c.length });
                if(c.length === 2 && (c[0] === 2 || c[0] === 3)) out.push({ v: Array(c[0]).fill(c[1]), cost: t.many ? 0 : t.n > 180 ? (c[1] === 20 ? 0.3 : 0.8) : 2.5 });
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
                        if(two && (two[1] === 2 || two[1] === 3) && c && c.k === 'times' && !(list[r.at + 3] && ['num', 'triple', 'double', 'bull'].includes(list[r.at + 3].k) && !c.pause)) { // "tripla kakskyt kaks kertaa"
                            if(two[0] === 20) { go(Array(two[1]).fill({ val: 20, mult }), 3, 0, true); continue; }
                        }
                        // "tripla kaksi" may well have been "tripla kakskyt", whose end is easily lost
                        const pairOf = (b.digits || '').match(/^20(0[1-9]|1\d|20)$/); // "tripla 2019": twenty and nineteen
                        const options = pairOf ? [{ v: [20, Number(pairOf[1])], cost: 0 }] : b.n === 99 ? [{ v: [19], cost: 0 }] : b.n === 2 && !b.en && !b.noun ? [{ v: [2], cost: 0 }, { v: [20], cost: 0.3 }] : ways(b);
                        options.forEach(w => {
                            const [first, ...rest] = w.v;
                            if(first === 25 && mult === 2) { go([plain(50), ...rest.map(plain)], 2, w.cost, true); any = true; }
                            else if(first >= 1 && first <= 20) { go([{ val: first, mult }, ...rest.map(plain)], 2, w.cost, true); any = true; }
                        });
                        // "double sixty": no such field, so it was sixteen. "3018" written for "tripla 18".
                        if(!any && b.n >= 60 && b.n <= 90 && b.n % 10 === 0) { go([{ val: b.n / 10 + 10, mult }], 2, 0.1, true); any = true; }
                        if(!any) go([], 1, 1.5);
                    } else go([], 1, 1); // a ring and nothing after it: the number was not heard
                    continue;
                }
                if(a.k === 'mark') { go([{ val: AIM, mult: a.mult }], 1); continue; }
                if((a.k === 'outer' || a.k === 'single') && b && b.k === 'bull' && !/ulko[bp]ul/.test(a.w)) { go([plain(25)], 2, 0, true); continue; }
                if(a.k === 'outer' && (/ulko[bp]ul/.test(a.w) || (list.length === 1 && /^(vihre|ulom)/.test(a.w)))) { go([plain(25)], 1, 0, true); continue; }
                if(a.k === 'single') { go([], 1, 0, true); continue; }
                if(a.k === 'bull') { if(a.w !== 'inner') go([plain(50)], 1, 0, true); else go([], 1); continue; }
                if(a.k === 'miss') {
                    if(b && b.k === 'pair' && !(c && ['num', 'bull', 'triple', 'double'].includes(c.k))) go([plain(0), plain(0)], 2);
                    else go([plain(0)], 1);
                    continue;
                }
                if(a.k === 'pair') { // "kaks ekaa ykköseen"
                    const ring = b && c && (b.k === 'triple' || b.k === 'double') && c.k === 'num' && c.n <= 20 ? (b.k === 'triple' ? 3 : 2) : 0, n = ring ? c.n : b && b.k === 'num' ? b.n : b && b.k === 'bull' ? 50 : -1;
                    if(b && b.k === 'miss') go([plain(0), plain(0)], 2);
                    else if(n > 0 && isField(n)) go(Array(2).fill({ val: n, mult: ring || 1 }), ring ? 3 : 2, 0, !!ring || b.k === 'bull');
                    else go([], 1, 0.3);
                    continue;
                }
                if(a.k === 'again') { // "triple twenty twice"
                    const last = r.darts[r.darts.length - 1];
                    go(last ? Array(/^(thr|kol)/.test(a.w) ? 2 : 1).fill(last) : [], 1);
                    continue;
                }
                if(a.k !== 'num') { go([], 1); continue; }
                if(a.n === 99 && a.digits && list.some(t => t.k === 'triple' || t.k === 'double')) go([plain(19)], 1, 0.1); // "yheksäntoist"
                const twenty = (a.digits || '').match(/^20(0[1-9]|1\d|20)$/); // "tupla 18" written as "2018"
                if(twenty) {
                    const n = Number(twenty[1]), others = list.filter(t => t !== a && ['num', 'bull', 'miss'].includes(t.k)).length;
                    if(others === 1) go([plain(20), plain(n)], 1, 0.1); // with these there are three darts
                    go([{ val: n, mult: 2 }], 1, others > 1 ? 0 : others ? 0.9 : 0.6, true);
                }
                const thirty = (a.digits || '').match(/^30(1\d|20)$/); // "tripla 18" written as "3018"
                if(thirty) go([{ val: Number(thirty[1]), mult: 3 }], 1, 0.5, true);
                if(a.n === 1 && !a.noun && !a.digits && near && b && (b.k === 'triple' || b.k === 'double') && c && c.k === 'num') { // "yks tripla kakskyt"
                    const third = list.filter(t => ['num', 'bull', 'miss'].includes(t.k)).length === 3 && !list.some(t => t.k === 'num' && t.many);
                    if(third) go([plain(1)], 1);
                    go([], 1, third ? 1 : 0);
                    continue;
                }
                if(a.n === 1 && !r.at && b && /^2[23]$/.test(b.digits || '') && c && c.k === 'num' && c.many) { go([], 1); continue; } // "yks kakskymppi, kaks vitosta" written as "1, 22 vitosta"
                if(a.n === 1 && (!a.digits || (b && b.once)) && !a.noun && near && b && b.k === 'num' && (b.into || (b.noun && !b.many))) { // "yks vitonen" = a five, unless it makes the third dart
                    const third = !b.into && b.n <= 10 && list.filter(t => ['num', 'bull', 'miss'].includes(t.k)).length === 3;
                    if(third) go([plain(1)], 1);
                    go([], 1, third ? 0.5 : 0);
                    continue;
                }

                if(b && b.k === 'tool' && a.n <= 3) { go([], 2); continue; } // "with three darts"
                if(a.n >= 1 && a.n <= 3 && !a.digits?.[1]) {
                    const own = !a.en && b && b.k === 'miss' && !/^miss/.test(b.w) && a.n !== 2
                        && list.filter(t => t !== a && t !== b && ['num', 'bull', 'miss'].includes(t.k)).length === 1; // "yks, ohi, tripla kakkonen": three darts
                    if(own && near) { go([plain(a.n), plain(0)], 2); if(a.n === 1) go([plain(0)], 2, 0.6); continue; }
                    if(b && b.k === 'miss' && near) { go(Array(a.n).fill(plain(0)), 2); go([plain(a.n), plain(0)], 2, r.at && list[r.at - 1].k === 'miss' ? 0.1 : 0.9); continue; }
                    if(a.n > 1) { // "two twenties", "kaks tripla kakskymppiä", "3 times 20"
                        const times = b && b.k === 'times' ? 1 : 0, x = list[r.at + 1 + times], y = list[r.at + 2 + times];
                        const ring = x && (x.k === 'triple' || x.k === 'double') ? 1 : 0, what = ring ? y : x;
                        if(what && (near || times) && (what.k === 'num' || what.k === 'bull')) {
                            const mult = ring ? (x.k === 'triple' ? 3 : 2) : 1;
                            const n = what.k === 'bull' ? 50 : what.n, many = what.many || times;
                            if(n && (!ring || n <= 20) && (many || what.once || ring || what.k === 'bull' || (!a.digits && list.length === 2 && n >= 10 && n <= 20))) {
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
                // "satakakskyt yks"
                if(n > 100 && n % 10 === 0 && n !== 110 && near && b && !(b.digits && a.digits) && b.k === 'num' && b.n > 0 && b.n < 10 && !b.many) { go([plain(n + b.n)], 2); go([plain(n)], 1, 2); continue; }
                // "twenty six" is one number, but may be two darts as well
                if(n >= 20 && n < 100 && n % 10 === 0 && !a.many && b && b.k === 'num' && b.n > 0 && b.n < 10 && !b.many && (near || a.clipped)) {
                    const counts = c && (b.n === 2 || b.n === 3) && ((c.k === 'num' && c.many) || c.k === 'triple' || c.k === 'double' || c.k === 'times' || (c.k === 'miss' && r.darts.length + b.n < 3));
                    if(!counts) go([plain(n + b.n)], 2, b.noun ? 0.4 : 0);
                    go([plain(n)], 1, counts || b.noun ? 0 : 0.4);
                    continue;
                }
                // "kuus, kymmenen ja yheksän" written as "60 ja 9"
                if(a.digits && n % 10 === 0 && n >= 30 && n < 100 && n !== 50 && b && b.k === 'plus' && c && c.k === 'num' && c.n > 0 && c.n < 10 && !c.many && list.length === 3) go([plain(n / 10), plain(10)], 1);
                // "kakskyt sit tripla ysitoista ..." written as "27 tripla 19": no room for two darts
                if(n > 20 && n < 30 && n !== 25 && a.digits && !a.many && list.filter(t => ['num', 'bull', 'miss'].includes(t.k)).length === 3 && list.some(t => t.k === 'triple' || t.k === 'double')) go([plain(20)], 1, 0.3);
                // "kakskyt [ja] kaks ykköstä" written as "22 ykköstä"
                const two = tensAndOnes(n);
                if(two && (two[1] === 2 || two[1] === 3) && b && b.k === 'num' && b.many) { go([plain(two[0]), ...Array(two[1]).fill(plain(b.n))], 2); continue; }
                if(two && (two[1] === 2 || two[1] === 3) && r.darts.length + two[1] < 3 && b && b.k === 'miss' && near) { go([plain(two[0]), ...Array(two[1]).fill(plain(0))], 2); go([plain(n)], 1, 0.4); continue; }
                // "kahdeksan kymmenen yksi" is how 81 may be written, or three darts
                if(n >= 2 && n <= 9 && !a.en && !a.digits && !a.noun && near && b && b.w === 'kymmenen') {
                    const ones = c && c.k === 'num' && c.n > 0 && c.n < 10 && !b.pause && !c.many ? c.n : 0;
                    go([plain(n * 10 + ones)], ones ? 3 : 2, list.length === (ones ? 3 : 2) ? 0.1 : 0.9);
                    go([plain(n)], 1, 0.6);
                    continue;
                }
                // "kaheksankyt viis" can lose its middle: "kahdeksan viis"
                if(!a.digits && !a.en && !a.noun && n >= 2 && n <= 9 && !(list[r.at - 1] && ['triple', 'double', 'single'].includes(list[r.at - 1].k)) && near && b && b.k === 'num' && !b.en && !b.noun && !b.digits && b.n > 0 && b.n < 10) {
                    const three = list.filter(t => t.k === 'num').length === 3; // then it is just dart by dart
                    go([plain(n * 10 + b.n)], 2, three ? 0.8 : 0.2);
                    go([plain(n)], 1, three ? 0 : list.length === 2 && !a.pause ? 0.6 : 0.2);
                    continue;
                }
                if(n === 2 && !a.en && !a.noun && !a.many) go([plain(20)], 1, 0.35); // "kaks" for "kakskyt", more likely next to "vitonen": two would be "kakkonen"
                // "kaks neljä, kolme" is written "24 kolme": together with one more number it makes three darts
                const alone = list.filter(t => t.k === 'num' || t.k === 'miss').length === 2 && !list.some(t => t.k === 'triple' || t.k === 'double');
                if(alone && two && list.some(t => t.k === 'miss')) { go([plain(two[0]), plain(two[1])], 1); go([plain(n)], 1, 0.3); continue; } // no dart makes 23
                if(alone && a.digits && n > 20 && n < 100 && n % 10 && n !== 25 && !a.many) {
                    go([plain(Math.floor(n / 10)), plain(n % 10)], 1, two && two[0] === 20 ? (list.some(t => t.noun) ? 0.9 : 0.5) : 0.1); // twenty is thrown at far more often than two
                    if(two) go(two.map(plain), 1, two[0] === 20 ? 0.1 : 0.6);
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
    const AIM = -5; // the number everybody throws at, not known here yet
    const legal = (d) => (d.val === AIM || isField(d.val)) && (d.mult === 1 || d.val === AIM || (d.val >= 1 && d.val <= 20));
    const sum = (darts) => darts.reduce((a, d) => a + d.val * d.mult, 0);

    // Gives the darts at the common number their value. In clock every hit moves on to the next number.
    function aim(action, ctx) {
        let target = action.do === 'add' && ctx.live ? ctx.live : ctx.target;
        const value = () => target === 21 ? 25 : target > 21 ? 0 : target;
        const one = (d) => {
            const dart = d.val === AIM ? { val: value(), mult: ctx.clock || value() === 25 || !value() ? 1 : d.mult } : d;
            if(ctx.clock && (action.do !== 'set' || (!ctx.thrown && Object.keys(action.darts).length > 1)) && dart.val && (dart.val === value() || (target === 21 && dart.val === 50))) target++;
            return dart;
        };
        return Array.isArray(action.darts) ? action.darts.map(one) : Object.fromEntries(Object.entries(action.darts).map(([n, d]) => [n, one(d)]));
    }

    // --- PUTTING A DART RIGHT ---
    const BOARD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

    // A dart, or only its number or its ring: "tupla viis", "ykkönen", "sinkku".
    function piece(text, ctx) {
        const out = {}, { list, unknown } = tokens(text, { ...ctx, target: 0 });
        let places = 0;
        for(const t of list) {
            const val = t.k === 'num' && t.n >= 1 && t.n <= 20 ? t.n : t.k === 'num' && t.n === 25 ? 25 : t.k === 'bull' ? 50 : t.k === 'outer' ? 25 : t.k === 'miss' || t.k === 'zero' ? 0 : null;
            if(val !== null) { if(out.val !== undefined) return null; out.val = val; out.plain = t.k === 'num'; }
            else if(t.k === 'num') return null;
            else if(['triple', 'double', 'single'].includes(t.k)) { if(out.mult) return null; out.mult = t.k === 'triple' ? 3 : t.k === 'double' ? 2 : 1; }
            else if(PLACES[t.k]) { places++; out.place = t.k === 'last' ? 3 : PLACES[t.k]; }
        }
        if(places > 1 || unknown > (ctx.auto ? 2 : 3) || (out.val === undefined && !out.mult && !out.place)) return null;
        if(out.val === 50 && out.mult === 1) delete out.mult;
        return out;
    }

    const asDart = (p, old) => {
        const val = p.val !== undefined ? p.val : old.val, mult = p.mult || (p.val !== undefined ? 1 : old.mult);
        return !val || val > 20 ? { val, mult: 1 } : { val, mult };
    };

    // "Ei ollu ykkönen vaan kakskyt", "tupla viis eikä tripla", "toka oli sinkku", and with ctx.fix also just "tupla viis":
    // which dart is meant follows from what is in the round already. Gives null if it is about something else.
    function amend(text, ctx) {
        text = tidy(text);
        const darts = ctx.parts;
        if(ctx.typed || !darts || !darts.length || darts.some(d => d.total !== undefined)) return null;
        text = text.toLowerCase().replace(/[.,;:!?]+(?=\s|$)/g, ' ').replace(/(\S)?vaan(?=si[nmk]+|tupla|tripla)/g, '$1 vaan ').replace(/(hu?ti|ohi)vaan/g, '$1 vaan').replace(/ (van|vain) (?=\S+( \S+)?\s*$)/, ' vaan ')
            .replace(/(^| )uti(?= )/g, '$1huti').replace(/(^| )\S*i\S*pl+aa?(?= \S)/g, '$1tripla').replace(/(^| )[vb]it[ao]ne?n?(?= |$)/g, '$1vitonen').replace(/(^| )si[nmk]+[kp]*u(?= |$)/g, '$1sinkku');
        const t = ` ${text.replace(/\s+/g, ' ').trim()} `, out = [];
        const put = (i, d, cost) => { if(legal(d) && (d.val !== darts[i].val || d.mult !== darts[i].mult)) out.push({ action: { do: 'set', darts: { [i + 1]: d } }, cost }); };
        // "Kolmonen meni ohi" with no three in the board is about the third dart.
        if(darts.length === 3 && darts[2].val && !darts.some(d => d.val === 3) && /^ ei ollut kolmonen vaan (?:ohi|huti) $/.test(t)) return [{ action: { do: 'set', darts: { 3: { val: 0, mult: 1 } } }, cost: 0 }];
        // "Tripla oli sinkku", "ei toi mikään tripla oo": the one in the board with that ring.
        const ring = t.match(/^ (?:(?:hei|no|siis|se|toi|tuo|eiku) )*(tripla|tupla) (?:oli|on|olikin|onkin|meni|pitäis olla|pitäisi olla)(?: (?:muuten|kyllä|vaan|oikeesti|oikeasti))* (tripla|tupla|sinkku|ohi|huti) $/)
            || (t.trim().match(NO_RING) || null);
        if(ring) {
            const mult = { tripla: 3, tupla: 2 }, to = ring[2] || 'sinkku';
            darts.forEach((d, i) => { if(d.mult === mult[ring[1]]) put(i, /ohi|huti/.test(to) ? { val: 0, mult: 1 } : { val: d.val, mult: mult[to] || 1 }, (darts.length - 1 - i) * 0.05); });
            return out.length ? out : null;
        }
        // "Eka oli tripla ja toka ohi"
        const two = t.match(/^ (eka|toka) (?:oli |on |meni )?(\S+) ja (toka|kolmas|vika) (?:oli |on |meni )?((?:(?:tripla|tupla|sinkku) )?\S+) $/);
        if(two && /^(?:tripla|tupla|sinkku)$/.test(two[2])) {
            const slot = { eka: 1, toka: 2, kolmas: 3, vika: darts.length }, a = slot[two[1]], c = slot[two[3]], x = piece(two[2], ctx), y = piece(two[4], ctx);
            if(x && y && a !== c && darts[a - 1] && darts[c - 1]) return [{ action: { do: 'set', darts: { [a]: asDart(x, darts[a - 1]), [c]: asDart(y, darts[c - 1]) } }, cost: 0 }];
        }
        const swap = t.match(/^(.*?) (?:ei|not|wasn't|isn't)(?: (?:se|toi|tää|tuo|ollu|ollut|oo|ole|it|a|the))* (\S.*?) (?:vaan|but) (.+)$/), minus = !swap && t.match(/^(.+?) (?:eikä|ei|not)(?: (?:mikään|a|the))? (\S.*)$/);
        if(swap || minus) {
            const right = piece(swap ? swap[3] : minus[1], ctx), wrong = piece(swap ? swap[2] : minus[2], ctx), head = swap && swap[1].trim() ? piece(swap[1], ctx) : null;
            if(!right || !wrong || (right.val === undefined && !right.mult) || (wrong.val === undefined && !wrong.mult)) return null;
            const place = right.place || wrong.place || (head && head.place);
            darts.forEach((d, i) => {
                if(place && place !== i + 1) return;
                const was = (wrong.val === undefined || wrong.val === d.val) && (!wrong.mult || wrong.mult === d.mult), near = wrong.val !== undefined && (wrong.val === d.val || (d.val > 0 && wrong.val > 0 && (wrong.val === d.val - 10 || wrong.val * 10 === d.val))); // 19 is easily heard as 9, kakskyt as 2
                // "Tupla viis eikä tripla": the ring alone leaves the number to the other half.
                const same = wrong.val !== undefined || right.val === undefined || right.val === d.val;
                put(i, asDart(right, right.val === undefined && wrong.val !== undefined ? { ...d, val: wrong.val } : d), (was && same ? 0 : was || near ? 0.8 : 1.6) - (place ? 0.8 : 0));
            });
            // "Ei A vaan B": it is B that counts, also when A came out wrong.
            const far = swap && right.val !== undefined && out.length ? Math.max(0, Math.min(...out.map(o => o.cost)) - 0.45) : 0;
            return out.length ? out.map(o => ({ ...o, cost: Math.max(0, o.cost - far) })) : null;
        }
        // "Viimeinen oli tupla seiska, hei seiska": what is in the board now is what it was not.
        // The "ei" may be missing altogether when it was said which dart: "toinen oli yksi kahdeksantoista".
        const bare = t.replace(/(\d),(\d)/g, '$1 $2').match(/^( \S+ oli (?:(?:tripla|tupla|sinkku) )?\S+) ((?:(?:tripla|tupla|sinkku) )?\S+) $/);
        const or = t.match(/^(.+?) (?:eli|hei|e|a) (\S.*)$/) || (bare && (piece(bare[1], ctx) || {}).place ? bare : null);
        if(or) {
            const right = piece(or[1], ctx), wrong = piece(or[2], ctx), at = right && right.val !== undefined && wrong && wrong.val !== undefined ? darts.map((d, i) => i).filter(i => (!right.place || right.place === i + 1) && darts[i].val === wrong.val && darts[i].mult === (wrong.mult || 1)) : [];
            at.forEach(i => put(i, asDart(right, {}), 0.1 + (darts.length - 1 - i) * 0.05));
            if(out.length) return out;
        }
        const one = piece(text, ctx);
        if(!one) return null;
        if(one.place && one.val === undefined && one.mult) { if(darts[one.place - 1]) put(one.place - 1, asDart(one, darts[one.place - 1]), 0); return out.length ? out : null; }
        if(!ctx.fix || one.place || /(^| )(yhteensä|total|pist\S*|points?) /.test(t)) return null;
        const last = (i) => (darts.length - 1 - i) * 0.05; // the newest one is mostly meant
        if(one.val === undefined) { darts.forEach((d, i) => { if(d.val && d.val <= 20) put(i, asDart(one, d), 0.2 + 3 * last(i)); }); return out.length ? out : null; }
        const dart = asDart(one, {}), costs = darts.map(d => off(d, dart));
        const was = / (oli|was) /.test(t); // "se oli tupla kasi": about one that is there already
        // "Ei, se oli seiska", or "se oli seiska" when nothing has been thrown for a while: one of these is wrong, whatever the camera thinks.
        // The one beside it, or else the newest.
        const only = t.trim().split(' ').filter(w => !/^(ei|eiku|eikun|eikä|väärin|väärä|korjaa|korjaus|vaihda|muuta|vaan|vain|se|toi|tuo|tää|tämä|oli|on|olikin|onkin|meni|oikeesti|oikeasti|kyllä|hei|no|siis|joo|äh|hitto|tikka)$/.test(w)).join(' ');
        if((/ (ei|eiku|eikun|eikä|väärin|väärä|korjaa|korjaus|vaihda|muuta) /.test(t) || (was && ctx.still)) && /^((tripla|tupla|sinkku) )?\S+$/.test(only)) {
            const by = costs.map((c, i) => c < 0.6 ? c : 0.6 + 8 * last(i)), least = Math.min(...by);
            darts.forEach((d, i) => put(i, dart, by[i] - least + 0.05));
            return out.length ? out : null;
        }
        darts.forEach((d, i) => put(i, dart, costs[i] + last(i)));
        const there = darts.findIndex(d => d.val === dart.val && d.mult === dart.mult);
        if(there !== -1 && (ctx.auto || darts.length < 3)) out.push({ action: { do: 'set', darts: { [there + 1]: dart } }, cost: 0.1 }); // says what the camera saw
        // One that the camera has not seen.
        else if(darts.length < 3) out.push({ action: { do: 'set', darts: { [darts.length + 1]: dart } }, cost: / (ei|eiku|eikun|väärin|korjaa|korjaus|olikin|vaan|no|not|wrong|actually) /.test(t) ? 1.6 : Math.min(...costs) < 0.55 ? (was ? 1.3 : 0.9) : Math.min(...costs) <= 0.6 ? (was ? 0.9 : 0.5) : 0.1 });
        if(ctx.sums && one.plain && !one.mult && darts.length === 3) out.push({ action: { do: 'total', total: dart.val }, cost: ctx.fix && Math.min(...costs) < 0.6 ? 1.1 : 0.5 }); // a dart next to it was seen
        return out.length ? out : null;
    }

    // How far from the truth the camera would have to be. parts[i].near has the fields around the tip with their distance in millimetres;
    // without it another ring or the number next to it is the likeliest mistake.
    function off(was, d) {
        if(was.near) { const r = was.near[`${d.val}x${d.mult}`]; return Math.min(r === undefined ? 1.4 : r / 14 * (was.val === d.val ? 0.8 : 1), was.val === d.val ? 0.6 : 2); }
        if(was.val === d.val || (was.val > 20 && d.val > 20)) return 0;
        const k = Math.abs(BOARD.indexOf(was.val) - BOARD.indexOf(d.val)), next = BOARD.includes(was.val) && BOARD.includes(d.val) && (k === 1 || k === 19);
        return next ? (was.mult === d.mult ? 0.7 : 0.9) : !was.val || !d.val ? 1 : 1.6;
    }

    // A sum said about darts that the camera has seen. One dart read a little wrong, or one not seen, may explain it: then only that is changed.
    function explain(total, ctx) {
        const { parts, thrown } = ctx, now = sum(parts), found = [];
        if(total === now || total > 180) return null;
        const all = [{ val: 0, mult: 1 }, { val: 25, mult: 1 }, { val: 50, mult: 1 }, ...BOARD.flatMap(val => [1, 2, 3].map(mult => ({ val, mult })))];
        parts.forEach((d, i) => all.forEach(x => {
            if(now - d.val * d.mult + x.val * x.mult === total) found.push({ slot: i + 1, dart: x, cost: off(d, x) });
        }));
        if(thrown < 3) all.forEach(x => { if(x.val * x.mult === total - now) found.push({ slot: thrown + 1, dart: x, cost: 0.4 + (x.mult - 1) * 0.1 }); });
        found.sort((a, b) => a.cost - b.cost);
        return found.length && found[0].cost < 0.9 ? found[0] : null;
    }

    const bag = (darts) => darts.map(d => `${d.val}x${d.mult}`).sort().join();

    // The other way round: what the camera has seen tells which of the readings is the likely one.
    function seen(x, ctx) {
        if(ctx.fix && x.parts && x.parts.length === 3 && ctx.thrown < 3 && !x.action.next) { x.action = { do: 'darts', darts: x.parts }; delete x.parts; } // next to a camera whole darts are wanted
        const a = x.action;
        if(!ctx.fix || !ctx.parts || !ctx.parts.length || a.next) return 1;
        if(a.do === 'darts' && a.darts.length === ctx.parts.length) return bag(a.darts) === bag(ctx.parts) ? 2 : a.darts.length === 3 ? Math.exp(-0.5 * a.darts.reduce((n, d, i) => n + (d.val === ctx.parts[i].val && d.mult === ctx.parts[i].mult ? 0 : off(ctx.parts[i], d)), 0)) : 1;
        if(a.do !== 'total' || a.total === BUST) return 1;
        if(a.total === sum(ctx.parts)) return 2;
        const why = explain(a.total, ctx);
        if(!why) return 0.5;
        x.action = { do: 'set', darts: { [why.slot]: why.dart } };
        delete x.parts;
        return Math.exp(-0.5 * why.cost);
    }

    // The answer to a question: true, false, or null for something else.
    function answer(text) {
        const t = text.toLowerCase().replace(/[^\p{L}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
        if(/^(yeah|yes|yep|right)$/.test(t)) return null; // a lone "ei" may come out like that
        if(/^(no )?(joo+|juu+|jo|jep|jees|kyllä+|on|oli|oikein|just|totta|yes|yeah|yep|correct|right)( (joo+|juu+|on|oli|se|kyllä|oikein|it|was|is|joo))*$/.test(t)) return true;
        if(/^(ei+|eiku|eipä|en|ei (oo|ole|ollu|ollut|se)( .{0,6})?|väärin|no|nope|wrong)( (ei+|ollu|ollut|it|wasn't))*$/.test(t)) return false;
        return null;
    }

    // A question or a wish that is not about the darts: left, aim, who, score, again; null for anything else.
    function wish(text) {
        if(/kello|maksa|matkaa|aikaa/i.test(text)) return null; // "paljonko kello on"
        const t = text.toLowerCase().replace(/[^\p{L}\d' ]/gu, ' ').replace(/\s+/g, ' ').trim();
        if(t.split(' ').length > 7) return null;
        if(/^(paljo[nk]*o?|montako|kuinka paljon)( \S+){0,3} (jäl\S*|jäi|vielä|viel|on|puuttuu)$|^(mitä|paljon) (on |mulla on |jäi )?jäljellä$|^(mitä|paljonko|paljon) (mulla |mulle )?(vielä |viel )?jäi( mulle| vielä)?$|^how (much|many)( \S+){0,4} (left|remaining|need)$|^what('s| is) left$/.test(t)) return 'left';
        if(/^(mitä|mitäs|mihin|minne|mikä)( \S+){0,3} (heit\S*|tähdä\S*|tähtä\S*|lopet\S*|kannattaa)( \S+)?$|^mikä (on )?(lopetus|kohde)$|^(millä|miten|mitenkä|mistä)( (mä|mun|minä|me|tästä|tää|tän|nyt|saa|saan|saadaan|pääsee|pääsen|pääsis|pääsisin|peli|pelin|sen)){1,4} (ulos|pois|kiinni|poikki|lopetan|lopetetaan|loppuun)$|^mitä (mä |mun |nyt |tässä )?(tarvitaan|tarviin|tarvitsen|tarvii|tarttis)( heittää| nyt)?$|^what( \S+){0,4} (throw|aim|aim at|need|hit)$|^checkout$/.test(t)) return 'aim';
        if(/^(kuka|kenen|kenenkä)( \S+)? (vuoro|heittää|heittä|seuraava|nyt)( nyt| on)*$|^whose turn( is it)?$|^who( is|'s) (next|throwing|up)$/.test(t)) return 'who';
        if(/^(mikä |mikäs |mitkä |miten |mites )?(on |meidän )?(tilanne|pisteet|pistetilanne|pelitilanne)( nyt| on)?$|^(kerro|sano|lue) (meidän |nyt )?(tilanne|pisteet|pistetilanne)$|^kuka (nyt )?(johtaa|on johdossa|voittaa|on voitolla)( nyt)?$|^what('s| is) the score$|^score$/.test(t)) return 'score';
        if(/^(no |otetaan |pelataan |heitetään |aloita )*(uusinta\S*|revans\S*|uus peli|uusi peli|uusiks|uusiksi|toinen erä|vielä toinen peli|uus matsi|uusi matsi|uudestaan|uudelleen|toinen peli|rematch|new game|play again|again)$/.test(t)) return 'again';
        if(/^(no |hei |siis )?((sano|sanoisitko|toista|kerro) (se |toi |tuo )?(uudestaan|uudelleen|vielä kerran)|(voitko |voisitko )?toistaa?( se| viel\S*)?|(mitä|mitäs|mitä se|mitä sä|mitä sinä) (sä |sinä )?(sanoit|sano)( äsken)?|en kuullu\S*)$/.test(t)) return 'repeat';
        return null;
    }

    // The same from everything that was heard, also when a letter or two of a longer wish came out wrong.
    const WISHES = Object.entries({
        left: ['paljonko on jäljellä', 'paljonko mulla on vielä', 'paljon jäljellä', 'mitä jäljellä'], aim: ['mitä mun pitää heittää', 'mihin kannattaa heittää', 'mitä heitän', 'mitä heittää'], who: ['kenen vuoro', 'kenen vuoro on', 'kuka heittää'],
        score: ['mikä on tilanne', 'mikä tilanne', 'mitkä on pisteet', 'pistetilanne'], again: ['uusintaottelu', 'otetaan uusintaottelu', 'otetaan revanssi', 'revanssi', 'pelataan uudestaan'],
    }).flatMap(([k, l]) => l.map(t => [k, t.replace(/ /g, '')]));
    function wished(texts) {
        if(texts.length && /kello|maksa|matkaa|aikaa/i.test(texts[0].text)) return null;
        for(const { text, p } of texts) if(p >= 0.15 && wish(text)) return wish(text);
        const t = texts.length ? texts[0].text.toLowerCase().replace(/[^\p{L}]/gu, '') : '';
        const near = WISHES.map(([k, w]) => ({ k, d: distance(t, w, 4) / w.length })).sort((a, b) => a.d - b.d)[0];
        return t.length >= 7 && near.d <= 0.2 ? near.k : null;
    }

    // Mostly other words than scores: people talking among themselves.
    // About darts, but no score: what is aimed at, asked or commented on. With an open microphone it must not count;
    // whoever taps the microphone means it.
    const IDLE = new RegExp([
        '^(?:onko|onks|oliko|oliks|menikö|meniks|tuliko|tuliks|osuko|osuiko|osuiks|oisko|oisiko|olisko|olisiko|saisko|voisko|kuka|kumpi|miksi|miks|koska|missä|entä|entäs|joko|joks)(?: |$)',
        '(?:^| )(?:tarvin|tarviin|tarviit|tarvitsen|tarvii|tarvitaan|tarttis|tartten|yritän|yritä|yritetään|yrittää|tähtää|tähtään|tähtäät|heitä|heitän|heität|haluun|haluan|toivon|toivottavasti|jos|kunpa|riittää|riittäis|riittäisi|kelpaa|kelpais|melkein|meinas|meinasi)(?: |$)',
        '^(?:no |joo )?(?:vielä \\S+|\\S+ vielä)$', '^(?:hyvä|hieno|upea|kaunis|loistava|mahtava|kova|paska|surkea) \\S+$', '^(?:no |joo |ja )?(?:peli|homma|ilta|ohi|keikka) (?:on|oli)(?: ohi)?$',
        '^(?:\\S+ )?\\S+ (?:viikko|viikkoo|viikkoa|päivää|tuntia|tuntii|minuuttia|minsaa|euroa|euroo|kilometriä|kilsaa|kaljaa|bissee|bisseä|vuotta)(?: |$)', '(?:^| )(?:ois|olis|olisi) ollut?(?: |$)', '(?:^| )(?:voitin|voitit|voitti|voitettiin|hävisin|hävisit|hävisi|hävittiin|viimeks|viimeksi|eilen|huomenna)(?: |$)', '^(?:no |joo |ja )?nyt (?:(?:tripla|tupla) )?\\S+$', '^(?:ota|ottakaa|vie) pois (?:se |toi |ne |noi )?(?!vii?m|tikka|heitto|se$|toi$)\\S+$',
        '^(?:no |joo |se |jo )?(?:eka|toka|kolmas|vika|ensimmäinen|toinen|viimeinen) (?:kerta|kerran|kertaa|kerralla)(?: |$)', // "toka kerta tällä viikolla"
        '^(?:no |joo |okei )?(?:se oli siinä(?: sitten)?|vaihto|valmis)$',
        '^(?:hei |no |joo )?(?:eka|toka|vika|kolmas|eikä|ensimmäinen|toinen|viimeinen) (?:on|oli|meni) väärin$' // and what was it?
    ].join('|'));
    const idle = (text) => IDLE.test(text.toLowerCase().replace(/[^\p{L}\d ]/gu, ' ').replace(/\s+/g, ' ').trim());

    const NO_RING = /^(?:(?:hei|no|siis) )*(?:ei|eihän) (?:(?:se|toi|tuo|tää) )?(?:(?:oo|ole|ollu|ollut) )?(?:(?:mikään|kyllä) )?(tripla|tupla)a?(?: (?:oo|ole|ollu|ollut))?$/;
    function chatter(text, ctx) {
        if(ctx && ctx.auto && idle(text)) return true;
        if(ctx && ctx.auto && /pistettä \S+[.!?]*$|(menee|tulee|lähtee|alkaa) (ihan )?(kohta|pian)/i.test(text) && !/pistettä (jäljellä|yhteensä|tuli|mulle|sain|tästä|seuraava)[.!?]*$/i.test(text)) return true; // "kolme pistettä kotiin"
        if(ctx && ctx.auto && !ctx.thrown && !(ctx.parts && ctx.parts.length) && /^(?:toi|tuo|tää|se) (?:on|oli|meni|menee)(?: \S+){0,2} ohi[.!?]*$/i.test(text.trim())) return true; // one dart of somebody's, not the whole round
        const { list, unknown, foreign, strange } = tokens(text, ctx);
        // "ei se ollut 22 vaan 26", "sen piti olla 95": nobody says that about anything else
        if(list.length && ctx && ctx.sums && bare(text) && (contrast(text) !== text || ((ctx.typed || (ctx.parts && ctx.parts.length)) && /(^|\s)(piti|pitäisi?|pitäis) olla\s/i.test(text)))) return false;
        text = tidy(text);
        // A bare number among words that have nothing to do with the game: "se maksoi 20 euroa", "vuodesta 2008"
        if(ctx && ctx.auto && foreign && list.length && !list.some(t => ['triple', 'double', 'miss', 'bull', 'outer', 'wait'].includes(t.k) || PLACES[t.k])) return true;
        if(ctx && ctx.auto && strange && unknown > 1 && list.every(t => t.k === 'num' || t.k === 'then')) return true; // "mä otan vielä yhden"
        if(ctx && ctx.parts && ctx.parts.length && NO_RING.test(text.toLowerCase().replace(/[^\p{L} ]/gu, '').trim()) && amend(text, ctx)) return false;
        // "Mä sain kuuskyt", "tasan sata": more than one dart gives is a score, unless it is money or years
        if(ctx && ctx.auto && !foreign && list.length === 1 && list[0].k === 'num' && list[0].n > 20 && /^(?:(?:mä|minä|me|no|joo|hei|mulla|mulle|sit|nyt) )*(?:(?:sain|saatiin|heitin|heitettiin|tuli|laita|merkkaa|kirjaa|tasan)(?: (?:mulle|mun|meille|vaikka))? \S+|\S+ (?:pistettä )?tasan)$/.test(text.toLowerCase())) return false;
        return !list.length || unknown > list.length + 1 || (ctx && ctx.auto && unknown > 1 && list.length === 1 && list[0].k === 'num' && !/(^| )(oli\S*|meni|ei|eiku\S*|vaan|vain|was|not|no) (\S+ )?\S+$/.test(text.toLowerCase().replace(/[^\p{L}\d ]/gu, ''))); // "saanko yhden oluen"
    }

    // Only the sentences that are about the game, out of all that was heard in a room full of people:
    // "Se oli tupla ykkönen. Voivat olla hyvä." is a double one. When none is, everything stays as it was.
    // The end of a number is easily lost: "kakskyt" is heard as "kaksi", "seittemäntoist" as "seitsemän".
    // When the camera saw a dart right at the longer one and none anywhere near the shorter one, the longer one was said.
    const SHORT = { 2: 'kaksikymmentä', 6: 'kuusitoista', 7: 'seitsemäntoista', 8: 'kahdeksantoista', 9: 'yhdeksäntoista' }, LONG = { 2: 20, 6: 16, 7: 17, 8: 18, 9: 19 };
    function whole20(text, parts) {
        const m = text.match(/^(.*?)(\d+|[a-zåäö]+)[\s.,!?]*$/i), last = m && tokens(m[2]).list, n = last && last.length === 1 && last[0].k === 'num' && !last[0].noun ? last[0].n : 0;
        if(!SHORT[n] || !parts || !parts.some(d => d.near)) return text;
        const { list } = tokens(text), before = list[list.length - 2] || {}, mult = before.k === 'triple' ? 3 : before.k === 'double' ? 2 : 1, place = list.map(t => PLACES[t.k]).find(Boolean);
        const off = (val) => Math.min(...parts.map((d, i) => place && place !== i + 1 ? 99 : ((d.near || {})[`${val}x${mult}`] ?? 99)));
        return off(n) > 14 && off(LONG[n]) <= 8 ? `${m[1]}${SHORT[n]}.` : text;
    }

    // Somebody else's sentence ran straight into it: "artiklojen muuttaminen mun mielestä se oli tupla 20" is a double 20.
    // Only words that tell clearly that a dart is meant are picked out like this.
    function core(text) {
        const words = text.split(/\s+/), own = words.map(w => { const l = w.toLowerCase().replace(/[^a-zåäö0-9]/g, ''); return !l || SMALL_TALK.has(l) || (!isForeign(l) && tokens(l).list.length > 0); });
        let best = [0, 0];
        for(let i = 0, from = 0; i <= words.length; i++) if(i === words.length || !own[i]) { if(i - from > best[1] - best[0]) best = [from, i]; from = i + 1; }
        const part = words.slice(...best).join(' ');
        return best[1] - best[0] >= 3 && best[1] - best[0] < words.length && /(^|\s)(tripla|tupla|sinkku|eka|toka|kolmas|vika|vaan)\s/i.test(part) && /(^|\s)(oli|olikin|on|ollut?|vaan|vaihda|korjaa|meni)\s/i.test(part) ? part : null;
    }

    function ours(texts, { fix, parts: darts } = {}) {
        const sums = new Map(), clears = new Map();
        texts.forEach(({ text, p, clear }) => {
            text = text.replace(/((?:^|[.?!] )[\s.,]*(?:mitä|mikä|paljonko?|montako|tuliko|oliko)\s[^.?!]*\?) \S+[.?!]*$/i, '$1'); // "mitä mulla oli? 60?" is all a question
            const parts = text.split(/(?<=[.?!]) +(?![a-zåäö])/).filter(t => /[\p{L}\d]/u.test(t)).map(t => fix && tokens(t).foreign && !ROUND_BEFORE.test(t) && !JUST_NOW.test(t) ? core(t) || t : t);
            const kept = parts.filter(t => { const { list, foreign, strange } = tokens(t); return !foreign && (list.length || !strange); });
            const some = kept.length && kept.length < parts.length && (kept.some(t => tokens(t).list.length) || wished([{ text: kept.join(' '), p: 1 }]));
            const cut = kept.length === parts.length && kept.length && kept.join(' ').length < text.length - 4;
            const own = fix ? whole20(some || cut ? kept.join(' ') : text, darts) : some || cut ? kept.join(' ') : text, put = (t, v) => { sums.set(t, (sums.get(t) || 0) + v); if(clear !== undefined) clears.set(t, Math.max(clears.get(t) || 0, clear)); };
            // "tripla kahdeksantoista" heard as "5.18", "3.18" or "2018": a ring for sure, and the camera knows which.
            const lost = fix && own.match(/^([^\d]*)(?:[2-7][.,]|20)(1\d)\.?$/);
            if(lost && Number(lost[2]) > 10) { put(`${lost[1]}tripla ${lost[2]}.`, p / 2); put(`${lost[1]}tupla ${lost[2]}.`, p / 2); }
            else put(own, p);
        });
        return [...sums].map(([text, p]) => clears.has(text) ? { text, p, clear: clears.get(text) } : { text, p }).sort((a, b) => b.p - a.p);
    }

    // ctx: sums = the round can be one number, x01, double = ends on a double, score = points left before the round, thrown = darts in so far (0 for a typed total),
    // target = the number everybody throws at, clock = a hit moves it on (21 = the bull), live = the target after the darts that are in
    // fix = the camera puts the darts in, so what is said is mostly about them; auto = nobody asked to be heard, the microphone is always open
    function read(text, ctx) {
        const right = amend(text, ctx);
        if(right) return Object.assign(right, { glued: 0 });
        let { list, unknown, doubt, strange: odd, only } = tokens(text, ctx);
        const has = (k) => list.some(t => t.k === k), out = [];
        out.glued = list.filter((t, i) => t.k === 'num' && (t.n > 180 || (t.digits && t.n > 25 && i && ['triple', 'double'].includes(list[i - 1].k)))).length; // certainly several numbers, so cutting them is not far-fetched
        let base = doubt + Math.min(0.6, unknown * 0.04);
        const say = (action, cost, parts) => out.push({ action: action.darts && ctx.target ? { ...action, darts: aim(action, ctx) } : action, cost: base + cost, parts });
        const scored = (t) => ['num', 'miss', 'bull', 'zero', 'bust', 'mark'].includes(t.k) || (t.k === 'outer' && (/ulko[bp]ul/.test(t.w) || (list.length === 1 && /^(vihre|ulom)/.test(t.w))));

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
                } else if(a && b && !fresh.some(t => PLACES[t.k]) && a.darts.length === 2 && b.darts.length === 2 && [...a.darts, ...b.darts].every(legal) && !fresh.some(t => t.k === 'zero' || t.k === 'bust')) { // "tripla kakskyt, viis, eiku ykkönen, ja ohi"
                    const darts = [a.darts[0], ...b.darts];
                    if(ctx.sums && !a.said && !b.said) say({ do: 'total', total: sum(darts) }, a.cost + b.cost, darts);
                    else say({ do: 'darts', darts }, a.cost + b.cost);
                    base += 0.8;
                }
                list = old.length && old.every(t => PLACES[t.k]) ? [...old, ...fresh] : fresh;
            }
        }
        // Everyday talk with one small word that might be a score: "the dog wants to go outside", "I have two of those at home".
        const told = list.filter(scored), chat = told.length > 0 && !list.some(t => ['first', 'second', 'third', 'last', 'total', 'left', 'single'].includes(t.k)) && (
            told.every(t => t.k === 'miss' && !/^(miss|[sp]?oh+i|hut)/.test(t.w)) ? unknown >= 3 : told.length === 1 && told[0].k === 'num' && told[0].n <= 3 && !told[0].digits && !told[0].noun && unknown >= 5);
        if(chat) base += 1.2;
        const lastScored = list.map(scored).lastIndexOf(true), next = list.slice(lastScored + 1).some(t => t.k === 'next');
        const go = next ? { next: true } : {};
        if(lastScored === -1) {
            if(ctx.x01 && has('won')) { if(ctx.score >= 2 && ctx.score <= 170) say({ do: 'total', total: ctx.score }, 0); }
            else if(has('undo')) say({ do: 'undo' }, 0);
            else if(next) say({ do: 'next' }, 0);
            return out;
        }
        if(ctx.x01 && has('bust')) { say({ do: 'total', total: BUST, ...go }, 0); return out; }
        list = list.filter(t => t.k !== 'bust' && t.k !== 'undo' && t.k !== 'next' && t.k !== 'won');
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
            if(out.length || list.some(t => /^(remaining|jäljellä|left)$/.test(t.w || ''))) return out;
        }

        // "The second was a double six": every place is followed by its own dart.
        const places = list.map((t, i) => [t, i]).filter(([t]) => PLACES[t.k]);
        if(places.length && !list.slice(0, places[0][1]).some(scored)) {
            const own = places.map(([, i], k) => list.slice(i + 1, k + 1 < places.length ? places[k + 1][1] : list.length));
            for(let k = own.length - 2; k >= 0; k--) if(own[k].length && own[k].every(t => t.k === 'plus')) own[k] = own[k + 1]; // "toinen ja kolmas viiteen"
            const parts = places.map(([t], k) => [PLACES[t.k], readings(own[k]).find(r => r.darts.length && r.darts.every(legal))]);
            if(parts.every(([, r]) => r && r.darts.length === 1) && new Set(parts.map(p => p[0])).size === parts.length) {
                const darts = Object.fromEntries(parts.map(([n, r]) => [n, r.darts[0]])), cost = parts.reduce((a, p) => a + p[1].cost, 0);
                if(parts.length === 3) say(ctx.sums && !parts.some(p => p[1].said) ? { do: 'total', total: sum(Object.values(darts)), ...go } : { do: 'darts', darts: [1, 2, 3].map(n => darts[n]), ...go }, cost);
                else if(only && parts.length === 1 && !ctx.thrown && !ctx.typed) say({ do: 'darts', darts: [1, 2, 3].map(n => darts[n] || plain(0)), ...go }, cost); // "vain vika osui"
                else if(!ctx.thrown && !ctx.typed && parts.every(([n], i) => n === i + 1)) say({ do: 'darts', darts: Object.values(darts), ...go }, cost); // the round so far
                else change(darts, cost, go);
                return out;
            }
        }

        // "kaheksankyt" easily loses its end, and few rounds are that small
        const lostEnd = (n) => (n === 8 || n === 9) && list.some(t => t.k === 'num' && t.n === n && !t.en && !t.digits && !t.noun && !t.into
            && (/^(kah|yh)\S*[sr][aä]n$|^(kahe|yhe|yhö)\S*[aä]n$|^yhe?ks[aä]n?$|^yhek\S*n$/.test(t.w || '') && !/[aä]{2}n$/.test(t.w)));

        // "20, 5 and 1 makes 26": the sum confirms the darts, or stands alone.
        const at = list.map(t => t.k).lastIndexOf('total');
        let claimed = null;
        if(at !== -1 && list.slice(at + 1).some(scored)) {
            const after = readings(list.slice(at + 1)).find(r => r.darts.length === 1 && !r.said);
            if(after && ctx.sums) {
                claimed = after.darts[0].val;
                if(possible(claimed)) say({ do: 'total', total: claimed, ...go }, after.cost);
                if(!list.slice(0, at).some(scored) && lostEnd(claimed)) say({ do: 'total', total: claimed * 10, ...go }, after.cost + 0.15);
                list = list.slice(0, at);
                if(!list.some(scored)) return out;
            } else if(!ctx.sums) list = list.slice(0, at).some(scored) ? list.slice(0, at) : list.slice(at + 1);
        }

        const free = 3 - ctx.thrown, more = list[0] && (list[0].k === 'then' || list[0].k === 'plus');
        readings(list).slice(0, 30).forEach(r => {
            const { darts } = r, n = darts.length, total = sum(darts);
            if(!n) return;
            if(odd && claimed === null && (n === 2 || (n === 1 && total <= 20))) r = { ...r, cost: r.cost + 0.9 }; // a dart may be missing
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
            const strange = n > 3 || (n > 1 && darts.some(d => d.val * d.mult > 60)) ? 2 : n > 1 && darts.some(d => !isDart(d.val * d.mult)) ? 0.6 : 0;
            say({ do: 'total', total, ...go }, r.cost + strange, fits ? darts : undefined);
            if(n === 1 && lostEnd(total)) say({ do: 'total', total: total * 10, ...go }, r.cost + 0.15);
        });
        return out;
    }

    // How often rounds come up: most people throw at the 20 and hit it or its neighbours, some at the 19.
    const COMMON = (() => {
        const near = { 20: 8, 1: 5, 5: 5, 19: 4, 18: 3, 12: 3, 3: 2, 7: 2, 17: 2 }, one = Array(61).fill(0);
        for(let n = 1; n <= 20; n++) [[1, 1], [2, 0.1], [3, 0.15]].forEach(([mult, w]) => { one[n * mult] += w * (near[n] || 1); });
        one[0] += 3; one[25] += 0.5; one[50] += 0.3;
        const add = (a) => a.reduce((out, p, i) => { one.forEach((q, j) => { out[i + j] = (out[i + j] || 0) + p * q; }); return out; }, []);
        const all = add(add(one)), total = all.reduce((a, b) => a + b, 0);
        return all.map(p => p / total);
    })();
    const NO_FINISH = [159, 162, 163, 165, 166, 168, 169];

    // "Ysitoista" and "yksitoista" are one letter apart, and the 19 is thrown at much more than the 11.
    const eleven = (x) => (x.parts || x.action.darts instanceof Array && x.action.darts || []).reduce((p, d) => d.val === 11 ? p * (d.mult === 3 ? 0.08 : d.mult === 2 ? 0.2 : 0.4) : p, 1);

    // How well a reading fits the game: rare rounds, more points than there are left, numbers that cricket has no use for.
    // Only tips the scales between readings; something heard clearly goes in whatever it is.
    function fits(action, ctx) {
        if(ctx.target || action.do === 'set' || (action.do === 'total' && action.total === BUST) || !(action.darts || action.do === 'total')) return 1;
        const points = action.do === 'total' ? action.total : sum(action.darts);
        if(!ctx.x01 && !ctx.sums) return Math.pow(0.6, action.darts.filter(d => d.val > 0 && d.val < 15).length);
        const add = action.do === 'add', total = points + (add ? sum(ctx.parts || []) : 0);
        const often = add ? 1 : Math.pow(((COMMON[total] || 0) + 0.001) / 0.01, 0.1);
        if(!ctx.x01 || !(ctx.score > 0)) return often;
        const left = ctx.score - total;
        if(left < 0 || (ctx.double && (left === 1 || (!left && (total > 170 || NO_FINISH.includes(total)))))) return often * 0.3; // not less: a bust may be said as a number too
        return left ? often : Math.max(1, often);
    }

    // Weighs the readings of all texts the network found likely: [{action, p}], the best one first.
    // "Se oli 60, ei 80", "ei 80 vaan 60", "kuuskyt eikä viiskyt": of two sums only the right one counts.
    // Two fields ("ei viis vaan kolme") are left to read(), which knows what the darts are.
    const SMALL_TALK = new Set('se on oli olikin onkin ollu ollut olla oo ole toi tää tämä vaan vain no hei kuule joo juu siis niin kyl kyllä mut mutta mun sun sen pitäis pitäisi piti pitää väärin meni tuli sain saatiin heitin laita vaihda korjaa merkkaa muuta mielestä musta minun eikun mikään mitään missään todellakaan nimessä pistettä pinnaa yhteensä ei eikä eiku eihän eiks'.split(' '));
    function contrast(text) {
        const parts = text.toLowerCase().replace(/\b1(1\d\d)\b/g, '$1').replace(/([.,!?])(?=\s|$)/g, ' , ').split(/\s+/).filter(Boolean);
        const no = parts.findIndex(w => /^(ei|eikä|eihän)$/.test(w));
        if(no < 0 || /^(vaan|vain|kun|ku)$/.test(parts[no + 1])) return text;
        const sums = [];
        let open = null;
        parts.forEach((w, i) => {
            if(w === ',' || SMALL_TALK.has(w)) { open = null; return; }
            if(!open) sums.push(open = { at: i, words: [] });
            open.words.push(w);
        });
        const amount = ({ words }) => { const { list, unknown } = tokens(words.join(' ')); return !unknown && list.length && list.every(t => t.k === 'num' && !t.noun) ? list.reduce((a, t) => a + t.n, 0) : NaN; };
        if(sums.length !== 2) return text;
        const [a, b] = sums.map(amount);
        if(!(Math.max(a, b) > 20) || [a, b].every(n => n <= 20 || n === 25 || n === 50)) return text;
        if(Math.min(a, b) < 3) return ''; // "ei 60 vaan 1": the end of "sata" was lost
        return `se oli ${sums[no > sums[0].at ? 0 : 1].words.join(' ')}`;
    }
    // Nothing but the score itself was said.
    const bare = (text) => !/\d-\d/.test(text) && text.toLowerCase().split(/[\s,.!?]+/).filter(Boolean).every(w => SMALL_TALK.has(w) || w === 'ja' || tokens(w).list.length);

    // "Se ei ollu 80": tells only what it was not. "Ei 80" may be both, and stays a score.
    const DENIED = /^[\s.,]*(?:(?:hei|no|joo|kuule|siis|kyl|kyllä)[\s,]+)*(?:(?:(?:se|toi|tuo) )?(?:ei|eihän) (?:(?:se|toi|tuo) )?(?:ollut?|oo|ole)|eikä)[\s,]+(?:(?:se|mikään) )?((?:(?:tripla|tupla|sinkku) )?\S+(?: \S+)?)[\s.,!]*$/i;
    function denied(text) {
        const m = text.match(DENIED), list = m && tokens(m[1]).list;
        return !!m && !tokens(m[1]).unknown && list.length > 0 && list.length < 3 && list.every(t => ['num', 'triple', 'double', 'single'].includes(t.k)) && list[list.length - 1].k === 'num';
    }

    // Around the Clock has few words: a little wrong is still one of them, and "toka osui, muut ohi" is a whole round.
    const CLOCK = [
        [/\b([2-9])([3-9])([4-9])?\b/g, (m, a, b, c) => b - a > 0 && b - a < 3 && (!c || c - b === 1) ? [a, b, c].filter(Boolean).join(' ') : m], // "seiska kasi ysi" written as 789
        [/(^|[ .,])(asui|osuit|osuin|tuosui|suosui)(?=[ .,?!]|$)/g, '$1osui'], [/\bjakasi\b/g, 'ja kasi'], [/\bsi+sk[aä]\b/g, 'seiska'], [/\b[ph]u?tik+aa?si\b/g, 'huti kasi'], [/\bhu[vi]ia\b/g, 'hutia'],
        [/^[ .,]*(ei|ei yht[aä][aä]n|ei ole|ei tullu) ?(o?s+umi?aa?|osunu\S*|yht[aä]{2}n)( yht[aä]{2}n| mikään| mitään)?[ .!?]*$/, 'kaikki ohi'], [/^[ .,]*ei yht[aä]{2}n[ .!?]*$/, 'kaikki ohi'],
        [/^[ .,]*(\S+) osui?[ .,]+(?:ja |mut |mutta )?(?!eka|toka|vika|muut|loput)\S+ (?:meni )?(ohi|huti)[ .!?]*$/, (m, one, miss) => /^(eka|toka|vika|muut|loput|kaikki|kolmas)$/.test(one) ? m : `${one}, ${miss}`], [/^[ .,]*tuka (?=osu|ohi|meni)/, 'toka '],
        [/^[ .,]*(eka|ensimmäinen|toka|toinen|vika|kolmas|viimeinen) (?:meni )?(osu[i]?|osuma|ohi|huti)[ .,]+(?:ja |mut |mutta )?(?:muut|loput|kaks muuta|kaksi muuta) (?:meni )?(osu[i]?|osuma|ohi|huti)[ .!?]*$/, (m, w, one, rest) => {
            const at = /^(e|en)/.test(w) ? 0 : /^to/.test(w) ? 1 : 2, as = (x) => /^osu/.test(x) ? 'osuma' : 'huti';
            return [0, 1, 2].map(i => as(i === at ? one : rest)).join(', ');
        }]
    ];
    const inTurn = (text, clock) => { const t = text.toLowerCase(), was = CLOCK.slice(clock ? 0 : 1).reduce((a, [re, to]) => a.replace(re, to), t); return was === t ? text : was; };

    // The same digits for two things that people say: "3, 20" is "kolme kakskyt", "23" may be "kakskyt kolmesti",
    // and "2 ja 2 vitosta" hardly starts with a two.
    const TWINS = [[/^3[ ,.]+20$/, '20, 20, 20', 0.7], [/^2[ ,.]+20$/, '20, 20', 0.7], [/^23$/, '20, 20, 20', 0.28], [/^2 ja (?:2|kaksi) (?=\S+$)/, '20 ja 2 ', 0.65]];
    function twins(texts, ctx) {
        if(ctx.target || (ctx.thrown && !ctx.fix)) return texts;
        return texts.flatMap(({ text, p }) => {
            const t = text.replace(/^[\s.,]+|[\s.,!]+$/g, ''), twin = TWINS.find(([re]) => re.test(t));
            return twin ? [{ text, p: p * (1 - twin[2]) }, { text: t.replace(twin[0], twin[1]), p: p * twin[2] }] : [{ text, p }];
        });
    }

    const twin = (texts, ctx) => twins(texts.slice(0, 1), ctx).length > 1;

    function understand(texts, ctx) {
        texts = twins(texts, ctx);
        const sums = new Map();
        let nothing = 0;
        texts.forEach(({ text, p }) => {
            const found = new Map();
            if(denied(text)) { nothing += p; return; }
            const all = read(ctx.sums ? contrast(text) : ctx.target ? inTurn(text, ctx.clock) : text.replace(/^[\s.,]*(?:yks|yksi|1) (?=(1[5-9]|20|viistoist|kuustoist|seittemäntoist|kaheksantoist|yheksäntoist|kakskyt|viisitoista|kuusitoista|seitsemäntoista|kahdeksantoista|yhdeksäntoista|kaksikymmentä)a?[\s.!]*$)/i, ''), ctx); // cricket: "yks kaheksantoist" is one of them
            // Around the Clock goes in order: after 7 there is no 9 without the 8 between them.
            if(ctx.clock) all.forEach(({ action: a }) => {
                if(a.do === 'darts' && !ctx.thrown && a.darts.length === 2 && a.darts[0].val >= ctx.target && a.darts[1].val === a.darts[0].val + 2 && a.darts.every(d => d.mult === 1)) a.darts.splice(1, 0, { ...a.darts[0], val: a.darts[0].val + 1 });
            });
            all.forEach(({ action, cost, parts }) => {
                const key = JSON.stringify(action), v = Math.exp(-2.2 * cost);
                if(!found.has(key) || found.get(key).v < v) found.set(key, { action, v, parts });
            });
            if(!found.size) { nothing += p; return; }
            const each = [...found.values()], total = each.reduce((a, f) => a + f.v, 0), best = Math.max(...each.map(f => f.v));
            nothing += p * (1 - Math.min(1, best * 3.3 * Math.exp(3.3 * all.glued))); // far-fetched: more likely something was heard wrong
            each.forEach(({ action, v, parts }) => {
                const key = JSON.stringify(action), old = sums.get(key) || { action, p: 0, parts };
                old.p += p * v / total * Math.min(1, best);
                sums.set(key, old);
            });
        });
        const list = [...sums.values()].filter(a => a.action.do !== 'none').sort((a, b) => b.p - a.p);
        const all = list.reduce((a, x) => a + x.p, 0);
        // The points are what matters: readings that give the same round support the likeliest of them.
        if(ctx.sums && list.length) {
            const points = ({ action: a }) => a.do === 'total' ? a.total : a.do === 'darts' ? sum(a.darts) : NaN;
            for(let i = 0; i < list.length; i++) for(let j = list.length - 1; j > i; j--) if(points(list[i]) === points(list[j]) && !list[i].action.next === !list[j].action.next) {
                list[i].p += list[j].p;
                list.splice(j, 1);
            }
        }
        list.forEach(x => { x.p *= (ctx.target ? 1 : eleven(x)) * fits(x.action, ctx) * seen(x, ctx); });
        list.sort((a, b) => b.p - a.p);
        const weighed = list.reduce((a, x) => a + x.p, 0);
        return list.map(x => ({ action: x.action, parts: x.parts, p: x.p / weighed, heard: all / (all + nothing) })).filter(x => x.p > 0.02);
    }

    // Whether a second look at the same sound settles what the first one left open: both have to put the same round first.
    const round = ({ action: x }, ctx) => ctx.sums && (x.do === 'total' || x.do === 'darts') ? `${x.do === 'total' ? x.total : sum(x.darts)}${!!x.next}` : JSON.stringify(x);
    function agree(first, second, ctx, isSure) {
        const both = new Map();
        [...first, ...second].forEach(({ text, p }) => both.set(text, (both.get(text) || 0) + p / 2));
        const [a, b, c] = [first, second, [...both].map(([text, p]) => ({ text, p }))].map(texts => understand(texts, ctx)[0]);
        if(twin(first, ctx)) return false; // the same digits again tell nothing
        return !!a && !!b && round(a, ctx) === round(b, ctx) && round(a, ctx) === round(c, ctx) && isSure(c);
    }

    // The round that a second look surely takes it for, if that is another one than what went in.
    function other(reading, second, ctx, isSure) {
        const b = understand(second, ctx)[0];
        return b && isSure(b) && (b.action.do === 'total' || b.action.darts) && round(b, ctx) !== round(reading, ctx) ? b : null;
    }

    // How many darts' worth of words there are, to tell a finished round from a pause for thought.
    const count = (text, ctx) => tokens(text, ctx).list.filter(t => ['num', 'miss', 'bull', 'mark'].includes(t.k)).length;

    // Nothing more is to be expected after this: three darts, more points than one dart can make, or a bust.
    // "Kakskytkuus", not "kakskyt kuus", which may be two darts.
    function oneWord(text, total, ctx) {
        const best = understand([{ text: text.trim().split(/\s+/).pop(), p: 1 }], ctx)[0];
        return !!best && best.action.do === 'total' && best.action.total === total;
    }

    function whole(text, ctx) {
        const n = count(text, ctx);
        if(n >= 3) return true;
        const best = understand([{ text, p: 1 }], ctx)[0], total = best && best.p >= 0.6 && best.heard >= 0.4 && best.action.do === 'total' ? best.action.total : 0;
        // "Kuuskyt" and "kakskytkuus" are sums: a triple 20 or a double 13 is not said like that. 1 to 20, 25 and 50 may be the first dart.
        return total === BUST || total > 60 || (total > 20 && total !== 25 && total !== 50 && readings(tokens(text, ctx).list)[0].darts.length === 1 && (!isDart(total) || oneWord(text, total, ctx))) || best && best.p >= 0.6 && /(^| )(kolme|3) kertaa \S/.test(text.toLowerCase());
    }

    // More is certainly coming: "tripla kakskyt ja…", "tupla…", "eka oli viis…".
    function open(text, ctx) {
        if(denied(text)) return true;
        const { list } = tokens(text, ctx), end = list[list.length - 1], told = list.filter(t => ['num', 'miss', 'bull', 'mark'].includes(t.k)).length;
        if(!end || told >= 3 || (ctx.target && end.k !== 'plus' && end.k !== 'then')) return false;
        if(['plus', 'then', 'triple', 'double', 'single', 'first', 'second', 'third', 'last'].includes(end.k)) return end.k !== 'last' || told === 0;
        if(ctx.fix && ctx.thrown && told) return false; // that dart is in already: it is put right, not the start of a list
        return list[0].k === 'first' && told < 3 && !list.some(t => t.k === 'third' || t.k === 'last');
    }

    // --- PLAIN ORDERS ---
    // "Kumoa", "seuraava pelaaja Aleksi", "tyhjennä": said alone, or among small words only. Anything more is talk about it.
    const FILL = '(?:hei|no|niin|nii|noniin|joo|juu|okei|ok|nyt|sit|sitten|siis|kuule|hups|hupsis|oho|ohhoh|ai|ei|eiku|ku|kun|vaan|kiitos|öö|ja|mut|mutta|väärin|sori)',
        LAST = '(?:se|sen|toi|ton|tuo|tuon|tää|tämä|tikka|tikan|heitto|heiton|nuoli|kirjaus|virhe|vika|vikan|viime|(?:vii?m\\S{1,3}|viimei|äskei|edelli)(?:nen|sen|sin))',
        UNDO = '(?:kumo+[ao]?|kumua|kumous|kumotaan|kumota|kumaa|peru|peruu?ta|perua|perutaan|peruutetaan|peruutus|perus se|undo)', ROUND = '(?:koko|kierros|kierroksen|vuoro|vuoron|kaikki|tikat|tää|tän|tämä|tämän|toi|ton|se)';
    const ORDERS = [
        ['redo', `${UNDO} (?:kumous|kumoaminen|peruutus|peruminen)|(?:tee|laita|pane|ota)(?: se| toi| sen)? (?:takaisin|takas)|tee(?: se)? (?:uudelleen|uudestaan)|palau[td]\\S{1,3}(?: ${LAST})*(?: takaisin)?|redo`],
        ['clear', `(?:tyhjen\\S+|tyhjän[nä]\\S*|tyhjäksi|nollaa|nollataan|nolla(?= (?:koko )?kierros)|clear)(?: ${ROUND})*|(?:${UNDO}|poista|pyyhi)(?: ${ROUND})* (?:kierros|kierroksen|kaikki|tikat)(?: pois)?|ota(?: ${ROUND})* (?:kierros|kaikki|tikat) pois|ei ollu?t?(?: mitään| yhtään| mikään)?`],
        ['undo', `${UNDO}(?: ${LAST}| ${UNDO})*(?: pois)?|(?:poista|pyyhi|poistetaan)(?: ${LAST})+(?: pois)?|(?:ota|otetaan|otappa)(?: ${LAST})* pois(?: ${LAST})*`],
        ['pause', '(?:pidetään |pieni )?tauko|älä kuuntele|pause'], ['resume', '(?:peli )?jatk(?:a|uu|etaan)(?: peliä| peli)?|tauko (?:on )?ohi|resume'],
        ['next', '(?:vaihto|vaihda|vaihdetaan)(?: (?:pelaajaa?|vuoroa?|heittäjää?))?|vuoro[na]? (?:vaihtuu|vaihtui|vaihto)|valmis(?:ta)?|se oli siinä|next(?: player)?|seuraava\\S{0,3}(?: (?:pela+ja\\S{0,3}|pela|heittäjä\\S{0,3}|vuoro\\S{0,2}|heittää))*']
    ].map(([what, re]) => [what, new RegExp(`^(?:${FILL} )*(?:${re})(?: ${FILL})*$`)]);
    const words = (text) => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\d]+/gu, ' ').trim();
    // Whose name it is, also when it was heard a little wrong: "nselmi", "on selmi". -1: nobody's.
    function player(said, names = []) {
        said = said.replace(/ /g, '');
        const [a, b] = names.map((n, i) => { const w = words(n).replace(/ /g, ''); return { i, d: Math.min(distance(said, w, 9), distance(said, `${w}n`, 9)) / Math.max(3, w.length) }; }).sort((x, y) => x.d - y.d);
        return said.length > 1 && a && a.d <= 0.4 && !(b && b.d - a.d < 0.15) ? a.i : -1;
    }
    const NEXT = new RegExp(`^(?:${FILL} )*seuraava\\S{0,3}((?: (?:pela+ja|pela|heittäjä|vuoro)\\S{0,3})*) (\\S+(?: \\S+){0,2}?)$`), TURN = new RegExp(`^(?:${FILL} )*(?:vuoro(?:ssa)?(?: on)? (\\S+)|(\\S+) (?:vuoro|heittää|heittämään|vuorossa))$`);
    // { do: 'undo' | 'redo' | 'next' | 'clear' | 'pause' | 'resume', who: the player that was named or -1 }, or null.
    function order(text, names) {
        const t = words(text).replace(/^((?:\S+ )?(?:kumoa|peruuta)) toista$/, '$1'); // what the room adds to the end of it
        if(!t || t.split(' ').length > 8) return null;
        const found = ORDERS.find(([, re]) => re.test(t));
        if(found) return { do: found[0], who: -1 };
        const m = t.match(NEXT), turn = !m && t.match(TURN), who = m ? player(m[2], names) : turn ? player(turn[1] || turn[2], names) : -1;
        // A name that is not known is still a name after "seuraava pelaaja".
        return who >= 0 || (m && m[1] && m[2].split(' ').length < 3 && !tokens(m[2]).list.length) ? { do: 'next', who } : null;
    }

    // Darts that are called one after another: "ohi", "seitsemän yheksäntoista". Gives them, or null when anything else was said too.
    const CALL = new RegExp(`^(?:(?:ja|sitten|sit|vielä|siis|no|öö|noin|okei|joo) )*((?:(?:tripla|tupla|sinkku) )?(?:kymmenen|kaksikymmentä|napakymppi|ulkobulli|tuplabulli|bulli|\\d+|${FACE})|(?:meni |se meni )?(?:ohi|huti)(?: meni)?)(?= |$) ?`);
    const MISSED = /^(?:(?:no|se|taas|nyt|toi|tää|meni|tuli|heitti) )*(ohi|huti)(?: (?:se|taas|nyt|toi|meni|tuli|heitti))*$/; // "meni ohi" is one dart, not a round worth 0
    function calls(text) {
        const out = [];
        for(let t = words(tidy(words(text).replace(MISSED, '$1'))); t;) {
            const m = t.match(CALL), p = m && piece(m[1], {}), d = p && p.val !== undefined && !p.place && asDart(p, {});
            if(!d || !legal(d)) return null;
            out.push({ ...d, text: m[1] });
            t = t.slice(m[0].length).trim();
        }
        return out.length ? out : null;
    }
    const tens = (list) => list.length === 2 && list[0].val === 20 && list[0].mult === 1 && list[1].mult === 1 && list[1].val > 0 && list[1].val < 10; // "kaksikymmentä viisi" may be one number

    // Several things said in one breath, "yheksäntoista seuraava pelaaja Aleksi", one by one.
    // owed: how many darts have landed that are not in the round. Two that are called are then two darts.
    function apart(texts, names, owed = 0) {
        // "Kaksikymmentä viisi" may be one number, and "kaks ohi" is two that missed.
        const cut = (text) => {
            if(order(text, names)) return [text];
            const two = calls(text);
            if(two && two.length === 2 && !(tens(two) && owed < 2) && !(!two[1].val && two[0].mult === 1 && two[0].val > 0 && two[0].val < 4)) return two.map(d => d.text);
            const m = words(text).match(/^(?:(.+?) )?((?:seuraava\S{0,2} (?:pela+ja|pela|heittäjä)\S{0,2}|vuoro vaihtuu)(?: .*)?)$/);
            if(!m) return [text];
            // As much of what follows as is a name still belongs to it.
            const rest = m[2].split(' '), n = [4, 3, 2].find(n => n <= rest.length && order(rest.slice(0, n).join(' '), names));
            if(!n || (!m[1] && n === rest.length)) return [text];
            return [m[1], rest.slice(0, n).join(' '), rest.slice(n).join(' ')].filter(Boolean);
        };
        const first = texts.length ? cut(texts[0].text) : [];
        if(first.length < 2) return [texts];
        const same = texts.map(t => ({ ...t, parts: cut(t.text) })).filter(t => t.parts.length === first.length), all = same.reduce((a, t) => a + t.p, 0);
        return first.map((_, i) => { const m = new Map(); same.forEach(t => { const o = m.get(t.parts[i]) || { ...t, text: t.parts[i], p: 0 }; o.p += t.p / all; m.set(o.text, o); }); return [...m.values()].sort((a, b) => b.p - a.p); });
    }

    // --- THE OPEN MICROPHONE ---
    // What to do with something that nobody was asked for, next to what the camera sees and what has just happened at the board:
    // 1. An order that is said alone is carried out.
    // 2. So is a correction ("toka oli ...", "ei vaan ...", "korjaus ..."), and a whole round.
    // 3. A lone dart goes in when something has landed that is not in the round yet. Otherwise it is the dart that the camera has just
    //    put in: the same, or right beside it, and then the word wins, or something else, and then it is only offered.
    // 4. All the rest is talk. What was not heard clearly, or was only offered, goes in when it is said again.
    // ctx.now, in seconds: landed: since something last hit the board, put: since a dart went in, turned: since the turn changed; owed: how many
    // darts have landed that are not in the round; camera: it sees the board; clear: how well the sound fits the words, 1 is well;
    // half: { what, ago } that was only offered or half heard; more: said in the same breath as the dart before it; names.
    // Gives { do: 'order', order, who } | { do: 'enter', action } | { do: 'offer', action } | { do: 'agree' } | { do: 'none' }, with
    // next: may be about the round that begins, half: what it takes to be said again, sure: nothing to be gained from hearing it once more, doubt: it may mean something else.
    const CHANGES = /(?:^| )(?:ei|eiku|eikun|eikä|eihän|korja\S*|vaihda|muuta|väärin|piti|pitäi\S*|olikin|onkin|oli|on|meni|eka\S*|ensimmäi\S*|toka\S*|toinen|toisen|kolmas|kolmannen|vika\S*|vii?m\S*nen|viimeisen|keskimmäi\S*|not|no|was|first|second|third|last|actually|wrong)(?= |$)/;
    const field = (d) => `${d.val}x${d.mult}`;
    function decide(texts, ctx) {
        const now = { landed: Infinity, put: Infinity, turned: Infinity, owed: 0, camera: true, clear: 1, names: [], half: null, ...ctx.now }, none = (o) => ({ do: 'none', ...o });
        if(!texts.length) return none();
        const top = texts[0].text, twice = (what) => !!now.half && now.half.what === what && now.half.ago < 9;
        const heard = (what, plan, least) => (twice(what) && now.clear > 0) || now.clear >= least ? plan : none(now.clear > 0.1 ? { half: what } : {});

        const orders = new Map();
        texts.forEach(({ text, p, clear = 0 }) => {
            const o = order(text, now.names);
            if(!o) return;
            const was = orders.get(o.do) || { ...o, p: 0, clear: 0 };
            orders.set(o.do, { ...was, who: was.who >= 0 ? was.who : o.who, p: was.p + p, clear: Math.max(was.clear, p < 0.3 ? 0 : clear) });
        });
        const o = [...orders.values()].sort((a, b) => b.p - a.p)[0];
        if(o) now.clear = Math.max(now.clear, o.clear); // heard twice, it is as clear as the better one
        if(o && o.p >= 0.5) return heard(o.do, { do: 'order', order: o.do, who: o.who, sure: o.p >= 0.75 && now.clear >= 0.3 }, o.do === 'clear' || o.do === 'pause' ? 0.5 : 0.3);
        if(o && o.p >= 0.15 && now.clear > 0.1) return none({ half: o.do });

        const parts = ctx.parts || [], n = ctx.typed ? 3 : ctx.thrown, plain = ` ${words(top)}`, marked = CHANGES.test(plain.replace(/ (?:se )?meni (?=ohi|huti)|(?<= (?:ohi|huti)) meni/, ' '));
        const list = calls(whole20(top, parts)), one = list && list.length === 1 && list[0], p = one ? texts.reduce((a, t) => { const l = calls(whole20(t.text, parts)); return a + (l && l.length === 1 && field(l[0]) === field(one) ? t.p : 0); }, 0) : 0;
        if(ctx.back && list && !marked) return none({ next: true }); // it may be the first dart of the next round
        if(one && !ctx.typed && !marked && p >= 0.6) return lone({ val: one.val, mult: one.mult }, parts, n, now, twice, /^yksi?[.!]?$/i.test(top.trim()));

        const best = understand(texts, ctx)[0], a = best && best.action;
        if(!a || a.do === 'undo' || a.do === 'next' || !(a.darts || a.do === 'total')) return none();
        const well = best.heard >= 0.6 && now.clear >= 0.5, sure = best.p >= 0.6 && best.heard >= 0.4 && now.clear >= 0.4, clear = best.p >= 0.75 && best.heard >= 0.6 && now.clear >= 0.6;
        const near = a.do === 'set' && Object.entries(a.darts).every(([k, d]) => beside(parts[k - 1], d)), had = (k) => parts[k - 1] && field(parts[k - 1]), what = JSON.stringify(a);
        if((chatter(top, ctx) || idle(top)) && !(near && marked && sure && !idle(top))) return none();
        if(/ (?:jäljellä|jäl\S+llä|jää|jäi|left|sataa? ?peli\S*) /.test(`${plain} `)) return none(); // what is left is known already
        const same = a.do === 'set' ? Object.entries(a.darts).every(([k, d]) => had(k) === field(d)) : a.do === 'total' ? parts.length > 0 && a.total === sum(parts) : a.do === 'darts' && a.darts.length === parts.length && bag(a.darts) === bag(parts);
        if(same) return sure ? { do: 'agree', sure: true } : none();
        const enter = { do: 'enter', action: a, parts: best.parts, sure: well, doubt: best.p < 0.75, marked }, offer = twice(what) ? enter : { do: 'offer', action: a, half: what, sure: clear };
        if(!sure && !(marked && well && a.do === 'set' && best.p >= 0.35)) return best.p >= 0.35 && best.heard >= 0.4 ? offer : none();
        if(a.do === 'set') return marked || near ? enter : offer;
        const free = !now.camera || !parts.some(d => d.near); // nothing that the camera has seen would be lost
        if(a.do === 'darts' || a.do === 'add') {
            const whole = (a.do === 'add' ? n : 0) + a.darts.length === 3, off = a.do === 'add' ? 0 : a.darts.filter((d, i) => parts[i] && had(i + 1) !== field(d)).length;
            return a.darts.every(d => !d.val) ? enter : (whole && clear) || ((free || off < 2) && (marked || !now.camera || now.owed || now.landed < 20)) ? enter : offer;
        }
        if(TORN.test(plain) && !twice(what)) return a.total === 10 ? none() : offer;
        // Two numbers in a row are no sum of a round that is in the board already: "yheksän, kuusi" is not 96.
        const number = a.total === BUST || /yhteen|summa|kokonais|pistettä|total/.test(plain) || (list ? tens(list) && !parts.length : /sata|kyt|kymmentä|toista?(?: |$)|\d\d/.test(plain));
        return number && (free || (clear && a.total > 20 && (parts.length === 3 || a.total > 60))) ? enter : list && list.length === 3 && clear ? { ...enter, action: { do: 'darts', darts: list.map(({ val, mult }) => ({ val, mult })) } } : offer;
    }
    // "Kstikymmentä": the start of the number was lost, and what is left of it would be some other number.
    const TORN = / (?!(?:\S*sataa?)?(?:kaks|kahde|kol|nel|vii|kuu|sei|kahek|yhde|yhek))\S*(?:kymmentä|kyt)/;
    const beside = (part, d) => !!part && !!part.near && part.near[field(d)] <= 8;
    // small: "yks", which is said in talk all the time. A dart is mostly called "ykkönen".
    function lone(d, parts, n, now, twice, small) {
        const what = field(d), last = parts[n - 1], again = twice(what), is = (x) => !!x && field(x) === what;
        const set = (k, how = 'enter') => ({ do: how, action: { do: 'set', darts: { [k]: d } }, bare: true, half: what, sure: now.clear >= 0.5 }), some = (o) => ({ do: 'none', half: what, ...o });
        if(now.clear < 0.4 && !(again && now.clear > 0)) return parts.some(is) || now.clear < 0.1 ? { do: 'none' } : some();
        const alone = !now.camera || (!!last && !last.near && !last.hand); // the darts of this round are being said, as no camera puts them in
        if(is(last) && now.put < (alone ? 1.5 : 4) && !again) return { do: 'agree', sure: true };
        // Something has landed since the last dart went in, or this is the next one that is said.
        if(n < 3 && ((now.landed < 7 && now.put > now.landed) || (now.more && now.owed > 0) || (alone && (now.owed > 0 || !is(last))))) return small && now.camera && !alone && !now.more && now.clear < 0.75 && !again ? some() : set(n + 1);
        if(is(last) || parts.some(is)) return { do: 'agree', sure: true };
        if(!d.val) return n < 3 && (now.put > 2 || now.owed > 0) ? set(n + 1) : again && last ? set(n) : some(); // what misses the board makes no thud there
        if(!last) return again ? set(1) : some();
        if(now.put < 9) return beside(last, d) || again || last.sure < 0.6 ? set(n) : set(n, 'offer');
        const k = parts.findIndex(x => beside(x, d));
        return k >= 0 ? set(k + 1) : again ? set(n < 3 ? n + 1 : n) : some();
    }

    // "Edellinen kierros oli 60": the round before this one is meant. Gives what is said about it, or null when this round is meant.
    // Once there are darts in this round, "edellinen oli 5" is about the last dart, and only a "kierros" is the one before.
    const ROUND_BEFORE = /(^|[\s,.])(e{1,2}d?elli\S*|vii?[mn]e(?!i)|m?[oäa]skei\S*|[äa]skö\S*)\s*([kt]ie[rd]ro\S*|kierr?o[sk]\S*|kerro(s|ks)\S*|vuoro\S*|kiek\S*)[,:]?(?=\s|$)/i;
    const JUST_NOW = /(^|[\s,.])((e{1,2}d?elli[ns]e[nt]|edellisessä|edellisellä|m?[oäa]ske?i[ns]e?[nt]?|[äa]skeen|[äa]skeisessä|[äa]skö[ns]e[nt])(\s+(heitto|heitot|heitossa|heitolla|tulos|summa|pisteet))?|[äa]sken|viimeksi)[,:]?(?=\s|$)/i;
    function previous(text, begun) {
        const re = ROUND_BEFORE.test(text) ? ROUND_BEFORE : !begun && JUST_NOW.test(text) ? JUST_NOW : null;
        if(!re) return null;
        if(/^[\s.,]*(mitä|mikä|mitäs|mikäs|paljonko?|montako|muistatko|oliko?|tuliko)\s/i.test(text)) return null; // a question
        const said = contrast(text.replace(re, '$1').replace(/^[\s,.]+/, '').replace(/\s+/g, ' ').trim());
        // "pitäis olla 60", "kuule oli satanen", "oli väärin, se oli 60": the end tells it
        const end = said.match(/^[^\d]*?\b(?:pitäisi?|pitää|piti|kuule|väärin)\b[\s,.]*(?:(?:olla|se|oli|on|piti|pitäis)[\s,.]+)*(\S.*)$/i);
        return end && bare(said) ? `se oli ${end[1]}` : said;
    }

    // "Toka tikka meni…": which dart is meant was heard, what it is was not. Gives its place from 0, or -1.
    const NTHS = [/^(?:eka|ensimmäi)/, /^(?:toka|toi[ns])/, /^kolma/], POINTED = new RegExp(`^(?:(?:hei|no|joo|siis|kuule|mut|ei|eiku|okei|se|toi|mun)[ ,]+)*(?:${[
        '(eka|ekan|ekasta|ensimmäinen|ensimmäisen|toka|tokan|tokasta|toinen|toisen|kolmas|kolmannen|kolmannesta|vika|vikan|vikasta|viimeinen|viimeisen|viimeisestä)(?: tikka| heitto)? (?:oli|on|onkin|olikin|meni|osui?|tuli|pitäisi? olla|pitäis olla|piti olla|kuuluisi? olla)(?: [^ ]+){0,4}',
        '(?:vaihda|muuta|korjaa) (?:se |toi )?(eka|toka|kolmas|vika|ensimmäinen|toinen|viimeinen)(?: [^ ]+){0,2}'].join('|')})$`);
    function pointed(text, thrown) {
        if(/\?\s*$/.test(text) || idle(text)) return -1;
        const m = tidy(text).toLowerCase().replace(/[.,;:!]+(?=\s|$)/g, '').trim().match(POINTED), w = m && (m[1] || m[2]);
        return !w ? -1 : /^vi/.test(w) ? thrown - 1 : NTHS.findIndex(re => re.test(w));
    }

    // With a dart picked, a field alone is about it: "kakstoista", "se oli tripla".
    const ALONE = new RegExp(`^(?:(?:hei|no|joo|siis|ei|eiku|vaan|se|toi|oli|on|olikin|pitäis olla)[ ,]+)*((?:tripla|tupla|sinkku)|${FACE}|bulli|napakymppi|ulkobulli)$`);
    function placed(text, slot) {
        const m = tidy(text).toLowerCase().replace(/[.!]+$/, '').trim().match(ALONE);
        return m ? `${['eka', 'toka', 'kolmas'][slot]} oli ${m[1]}` : text;
    }

    return { BUST, order, apart, calls, decide, twin, pointed, placed, previous, bare, idle, answer, wish, wished, ours, scored: (text) => tokens(text).list.some(t => ['num', 'miss', 'bull', 'outer'].includes(t.k)), chatter, aside: (text) => tokens(text).foreign > 1, understand, agree, other, read, whole, open };
})();
if(typeof module !== 'undefined') module.exports = SpeechIntent;
