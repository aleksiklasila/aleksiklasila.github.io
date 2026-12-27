// The app is written in English. With Finnish chosen, what comes on the screen is put into Finnish here, and back when it is changed.
// {} stands for anything, {~} for something that is put into Finnish as well, {#} for a number.
const Finnish = (() => {
    const WORDS = {
        // Top, turn and board
        'Darts': 'Tikat', 'Board': 'Taulu', 'Grid': 'Ruudukko', 'Score': 'Pisteet', 'New': 'Uusi', 'Turn': 'Kierros', 'Marks': 'Merkit', 'Undo': 'Kumoa', 'Next': 'Seuraava', 'Next: {}': 'Seuraava: {}', 'Bust': 'Yli', 'BUST': 'YLI', 'Wins!': 'Voitto!',
        'Finish 🎯': 'Valmis 🎯', 'Rematch ↻': 'Uusintaottelu ↻', 'Rematch': 'Uusintaottelu', 'Sending…': 'Lähetetään…', 'Reconnecting…': 'Yhdistetään uudelleen…', '{}’s turn': 'Vuorossa {}', 'Miss': '0', 'Bull': 'Bull', 'Hit {}': 'Kohde {}', 'last {}': 'viime {}', 'avg {}': 'ka. {}', '{} avg': 'ka. {}',
        'Tap where the dart landed.': 'Napauta kohtaa, johon tikka osui.', 'Outside the rings is a miss.': 'Renkaiden ulkopuolella oleva tikka on huti.', 'A round is 180 at most': 'Kierros on enintään 180', '{} is not possible with three darts': '{} ei ole mahdollinen kolmella tikalla', 'Tap to correct': 'Korjaa napauttamalla', 'Double-tap to correct': 'Korjaa kaksoisnapautuksella', 'Delete digit': 'Poista viimeinen numero',
        'Input mode': 'Syöttötapa', 'Say the round': 'Sano kierros', 'Read the darts with the camera': 'Lue tikat kameralla', 'Camera picture': 'Kameran kuva', 'Camera and microphone': 'Kamera ja mikrofoni', 'Start the camera and the microphone': 'Käynnistä kamera ja mikrofoni', 'Fast': 'Nopea', 'Battery saver': 'Säästö', 'Silent': 'Hiljaa', 'Round': 'Summa', 'Each dart': 'Tikat', 'Everything': 'Kaikki', 'Microphone': 'Mikrofoni', 'Camera': 'Kamera', 'Caller': 'Kuuluttaja', 'Full screen': 'Kokoruutu', 'Zoom': 'Zoomaus', "Caller's voice": 'Kuuluttajan ääni', 'This game': 'Tämä peli', 'Stats of this game': 'Tämän pelin tilastot', 'History & Stats': 'Historia ja tilastot', 'History and Stats': 'Historia ja tilastot', 'Room': 'Huone', 'Games won': 'Voitetut pelit',
        'Tap to correct the last round': 'Korjaa viime kierros napauttamalla', 'Last round': 'Viime kierros', 'This round': 'Tämä kierros', 'Now': 'Nyt', 'Last': 'Viime', 'Round corrected': 'Kierros korjattu', 'Single': 'Yksi', 'Double': 'Tupla', 'Triple': 'Tripla', 'Total': 'Summa', 'Between': 'Väliin', 'Change places': 'Vaihda paikkaa', 'Close': 'Sulje',
        'Correct score': 'Korjaa pisteet', 'Target (1–21) for {}:': 'Kohde (1–21), {}:', 'Score for {}:': 'Pisteet, {}:', 'Update': 'Päivitä',
        '🏆 {} wins!': '🏆 {} voitti!', '🎯 Finished!': '🎯 Peli päättyi!', 'Play on': 'Jatka peliä', 'Play on, or end the game here?': 'Jatketaanko vai lopetetaanko tähän?', 'End game': 'Lopeta peli', 'Games won: {}': 'Voitetut pelit: {}', '🎯 Your turn': '🎯 Sinun vuorosi', 'Close': 'Sulje', 'Cancel': 'Peruuta', 'Confirm': 'Vahvista', 'Save': 'Tallenna', 'Done': 'Valmis', 'OK': 'OK', 'Remove': 'Poista', 'Back': 'Takaisin',
        // New game
        'New game': 'Uusi peli', 'Resume': 'Jatka', 'Players': 'Pelaajat', 'Who starts': 'Aloitusjärjestys', 'As added': 'Lisätty', 'Random': 'Arvottu', 'Closest to bull': 'Lähin bulliin', '{} starts': '{} aloittaa', 'Player name': 'Pelaajan nimi', 'Your name': 'Nimesi', 'Add': 'Lisää', 'Next game': 'Seuraava peli', 'Game': 'Peli', 'Count-Up': 'Pistepeli', 'Count-Up {}R': 'Pistepeli, {} kierrosta', 'Clock': 'Kello', 'Around the Clock': 'Kello', 'Cricket': 'Cricket', 'Shanghai': 'Shanghai',
        'Count down to exactly zero.': 'Pelataan tasan nollaan.', 'Going past it is a bust.': 'Jos pisteet menevät yli, kierrosta ei lasketa.', 'The last dart must be a double or the bull.': 'Viimeisen tikan pitää olla tupla tai napakymppi.', 'Any dart can finish.': 'Lopettaa voi millä tahansa tikalla.', 'Starting score': 'Aloituspisteet', 'Custom starting score': 'Muut aloituspisteet', 'Other': 'Muu', 'Finish': 'Lopetus', 'Double Out': 'Tuplalopetus', 'Straight Out': 'Vapaa lopetus',
        'Every dart adds to your total. After the chosen number of rounds (three darts each), the': 'Jokainen tikka kasvattaa pisteitä. Valittujen kierrosten (kolme tikkaa) jälkeen', 'highest score': 'eniten pisteitä', 'wins.': 'kerännyt voittaa.', 'Rounds': 'Kierrokset', '{} Rds': '{} kierr.',
        '15–20 and Bull': '15–20 ja bull', 'with three marks each (double = 2, triple = 3). Extra hits score points while an opponent is still open. Close all and lead on points to win.': 'kolmella osumalla kukin. Lisäosumista saa pisteitä, kunnes muutkin sulkevat numeron.',
        'Seven rounds: in round': 'Seitsemän kierrosta: kierroksella', 'only number': 'vain numero', 'scores. Highest total wins. Hit single, double and triple in one turn (': 'tuo pisteitä. Eniten pisteitä voittaa. Sinkku, tupla ja tripla samalla kierroksella (', ') to win instantly.': ') voittaa heti.',
        'Hit numbers': 'Osu numeroihin', '1 → 20 → Bull': '1 → 20 → bull', 'in order. Any ring (single, double, triple) advances the target; 25 or 50 finishes Bull.': 'järjestyksessä. Mikä tahansa rengas käy; lopuksi 25 tai 50.',
        'Start game': 'Aloita peli', 'History & stats': 'Historia ja tilastot', 'Join a room': 'Liity huoneeseen', 'Join as {}': 'Liity nimellä {}', 'Join game': 'Liity peliin', 'Add your name to join': 'Lisää nimesi, niin pääset mukaan', 'Waiting for the next game…': 'Odotetaan seuraavaa peliä…', 'Waiting for the host to start…': 'Odotetaan, että isäntä aloittaa pelin…', 'Add your name below to play.': 'Lisää nimesi alle.', '“{}” is already playing': '”{}” on jo mukana', 'Watch game': 'Katso peliä', '+ {}': '+ {}',
        'Remove name': 'Poista nimi', 'Take "{}" off this list? Their games stay in the history.': 'Poistetaanko ”{}”? Pelit säilyvät.', 'Move earlier': 'Siirrä edemmäs', 'Remove from this list': 'Poista luettelosta',
        // History
        'Games': 'Pelit', 'Compare': 'Vertaa', 'All Players': 'Kaikki pelaajat', 'All ({})': 'Kaikki ({})', 'Finished ({})': 'Päättyneet ({})', 'In Progress ({})': 'Kesken ({})', 'In Progress': 'Kesken', 'LIVE': 'KÄYNNISSÄ', 'No games recorded here yet.': 'Ei vielä pelejä.', '{} pts': '{} p', '{} darts': '{} tikkaa', '{} dart': '{} tikka', 'Target {}': 'Kohde {}', '{} left': '{} jäljellä', 'Round {}': 'Kierros {}', 'TIE': 'TASAN',
        '← Games': '← Pelit', '← Players': '← Pelaajat', 'Match Analysis': 'Pelin analyysi', 'Timeline': 'Aikajana', 'Heatmap': 'Osumakartta', 'Turns': 'Kierrokset', 'Stats': 'Tilastot', 'Delete': 'Poista', 'Rename': 'Nimeä uudelleen', 'Back to Board': 'Takaisin taululle', 'Open on Board': 'Avaa taululle', 'Resume Game': 'Jatka peliä', 'Records': 'Ennätykset', 'All modes': 'Kaikki pelit', 'Highest turn': 'Paras kierros', 'Shortest {} leg': 'Lyhin {}-peli', 'Best leg average': 'Paras pelin keskiarvo', 'Best cricket MPR': 'Paras cricket-MPR', 'Best Shanghai score': 'Paras Shanghai-tulos', 'Fastest clock': 'Nopein kello', 'No turns played yet.': 'Ei vielä heitettyjä kierroksia.', '0 turns played': '0 kierrosta',
        'Keep pictures': 'Kerää kuvia', 'Keeps pictures of corrected darts on this device': 'Korjattujen tikkojen kuvat jäävät tähän laitteeseen', 'Save {#}': 'Tallenna {}', 'Delete pictures?': 'Poistetaanko kuvat?',
        'Export backup': 'Vie varmuuskopio', 'Import backup': 'Tuo varmuuskopio', 'Today, {}': 'Tänään {}', 'Yesterday, {}': 'Eilen {}', 'Delete Game': 'Poista peli', 'Permanently delete this game from history?': 'Haluatko poistaa pelin historiasta pysyvästi?', 'Delete "{}"': 'Poista ”{}”', 'Remove "{}" from the player list AND all past game records? This cannot be undone.': 'Poistetaanko ”{}” myös kaikista peleistä? Ei voi kumota.', 'Delete Player': 'Poista pelaaja', 'Delete player': 'Poista pelaaja', 'Rename player': 'Nimeä pelaaja uudelleen', 'Use an existing name to merge the two.': 'Jos annat toisen pelaajan nimen, pelaajat yhdistetään.', 'Cannot merge': 'Yhdistäminen ei onnistu', '"{}" and "{}" have played in the same game, so they cannot be one player.': '”{}” ja ”{}” ovat samassa pelissä. Ei voi yhdistää.', 'Merge players': 'Yhdistä pelaajat', 'Move all of "{}"\'s games to "{}"? This cannot be undone.': 'Yhdistetäänkö ”{}” pelaajaan ”{}”? Ei voi kumota.', 'Merge': 'Yhdistä',
        'Import failed': 'Tuonti epäonnistui', 'That file is not a darts backup.': 'Tiedosto ei ole tämän sovelluksen varmuuskopio.', 'Import done': 'Tuonti valmis', 'Added {} game.': 'Lisättiin {} peli.', 'Added {} games.': 'Lisättiin {} peliä.', 'Storage is full': 'Tallennustila on täynnä', 'New results cannot be saved. Export a backup, then delete old games.': 'Vie varmuuskopio ja poista vanhoja pelejä.', 'Leave the room first: this game is being played': 'Poistu ensin huoneesta: peli on kesken', 'Only the host can start a game': 'Vain isäntä voi aloittaa pelin',
        // Player pages
        'No players yet. Start a game to track player stats!': 'Ei vielä pelaajia. Tilastot kertyvät, kun aloitat pelin.', '3-dart avg': '3 tikan ka.', '3-Dart Avg': '3 tikan ka.', 'First-9 Avg': '9 ensimmäisen ka.', 'Best Leg (Darts)': 'Paras peli (tikat)', 'Best Leg (Fewest Darts)': 'Paras peli (vähiten tikkoja)', 'Best Leg': 'Paras peli', 'Best Turn': 'Paras kierros', 'Bust Rate': 'Yli menneet', 'Bust Rate (Lower Better)': 'Yli menneet (vähemmän on parempi)', 'Checkout %': 'Lopetusprosentti', '100+ Turns': '100+ kierrokset', 'Cricket MPR': 'Cricket-MPR', 'Wins ({}%)': 'Voitot ({} %)', 'Win Rate': 'Voittoprosentti', 'Overall Win Rate': 'Voittoprosentti (kaikki pelit)', 'Triple Hits': 'Triplat', 'Double Hits': 'Tuplat', 'Misses': 'Hudit', '20s Drift': '20:n vieruset',
        '{} wins': '{} voittoa', '{} games ({}%)': '{} peliä ({} %)', 'Best {}d': 'Paras {} tikkaa', 'No X01 finishes': 'Ei X01-lopetuksia', '{} pts in {} rounds': '{} p, {} kierrosta', 'best turn {}': 'paras kierros {}', 'Strengths': 'Vahvuudet', 'Areas to Improve': 'Kehityskohteet', 'Strengths & Weaknesses': 'Vahvuudet ja heikkoudet', 'Strengths & Weaknesses vs Group': 'Vahvuudet ja heikkoudet ryhmään verrattuna', 'Play a few more turns to unlock Strengths & Weaknesses vs others.': 'Pelaa vielä muutama kierros.', '▲ {~}': '▲ {}', '▼ {~}': '▼ {}',
        'Target Heatmap': 'Osumakartta', 'Hits': 'Osumat', 'vs Others': 'Vs. muut', 'vs Group': 'Vs. ryhmä', 'Finished Leg Trend': 'Päättyneiden pelien kehitys', 'Recent Games': 'Viimeisimmät pelit', 'No completed turns recorded for this player yet.': 'Tällä pelaajalla ei ole vielä kierroksia.', 'Finish at least 2 X01 games to see your trend chart.': 'Pelaa 2 X01-peliä loppuun.', 'Darts used to finish': 'Tikkoja lopetukseen',
        'Scoring +{} above field ({} avg)': 'Pisteet +{} muita parempi (ka. {})', 'Scoring {} below field ({} avg)': 'Pisteet {} muita heikompi (ka. {})', 'Strong Scoring ({} avg)': 'Vahva pistekeskiarvo ({})', 'Fast Starter (First-9: {})': 'Nopea aloittaja (9 ens.: {})', 'Slow Start (First-9: {})': 'Hidas alku (9 ens.: {})', 'Clean Finisher ({}% bust rate)': 'Harvoin yli ({} %)', 'High Bust Rate ({}%)': 'Usein yli ({} %)', 'Clinical Doubles ({}% checkout)': 'Varma tuplissa (lopetus {} %)', 'Struggles on Doubles ({}% checkout)': 'Vaikeuksia tuplissa (lopetus {} %)', 'Cricket Marks ({} MPR)': 'Cricket-merkit (MPR {})', 'High Win Rate ({}%)': 'Voittaa usein ({} %)', 'Big Visits ({} × 100+ turns)': 'Isot kierrokset ({} × 100+)', 'Sharp Triples ({}%)': 'Tarkat triplat ({} %)', 'Low Triple Rate ({}%)': 'Vähän triploja ({} %)', 'High Board Accuracy ({}% hit)': 'Osuu tauluun ({} %)', 'Frequent Misses ({}% off-board)': 'Paljon huteja ({} %)', 'Tight 20s Grouping': 'Tarkka 20-sektorissa',
        'No dart-by-dart throws recorded yet. Rounds entered dart by dart build this heatmap.': 'Ei vielä yksittäisiä heittoja.', 'Top target:': 'Paras kohde:', '· Tap any ring to inspect': '· Näytä tiedot napauttamalla rengasta', 'Cold': 'Vähän', 'Hot ({} hits)': 'Paljon ({} osumaa)', 'Less than others': 'Vähemmän kuin muut', 'More': 'Enemmän', 'Miss: {}%': 'Huti: {} %', 'Miss (0)': 'Huti (0)', 'Bull (50)': 'Napakymppi (50)', 'Outer Bull (25)': 'Ulkobulli (25)', 'None': 'Ei mitään', 'Red: hit more often than others · Blue: less often. Tap a ring.': 'Punainen: useammin kuin muut · Sininen: harvemmin. Napauta rengasta.', '{} hits': '{} osumaa', '{} hit': '{} osuma',
        '{}. {} — {}d': '{}. {} — {} tikkaa', '({}d': '({} tikkaa', '({} left': '({} jäljellä', '{} avg)': 'ka. {})', 'Bull: {}%': 'Bull: {} %', 'Swap for {}': 'Vaihda: {}',
        'vs {~}': 'vs. {}', '({~})': '({})', '{} ({~})': '{} ({})', '{#}d': '{} tikkaa', '{#} DO': '{} tuplalopetus', '{#} SO': '{} vapaa lopetus', '{#} rds': '{} kierrosta', '{#} turns': '{} kierrosta', '{#} turn': '{} kierros', 'best {#}': 'paras {}', '{#} shared games': '{} yhteistä peliä', '{#} shared game': '{} yhteinen peli', '{#} unfinished': '{} kesken',
        // Compare
        'Play some turns to fill the comparison table.': 'Vertailutaulukko täyttyy, kun pelaat kierroksia.', 'Add and play with at least 2 players to compare stats, heatmaps, and head-to-head results.': 'Tarvitaan 2 pelaajaa.', '{} group win in {} games ({}%)': '{} voitto / {} peliä ({} %)', '{} group wins in {} games ({}%)': '{} voittoa / {} peliä ({} %)', 'Head-to-Head Matrix (Row beat Col)': 'Keskinäiset pelit (rivi voitti sarakkeen)', 'Play more games together for group comparison': 'Pelatkaa lisää yhdessä, niin vertailu onnistuu', 'Combined': 'Yhdistetty', 'No games match this group filter yet.': 'Suodatinta vastaavia pelejä ei vielä ole.', 'Comparing {} Players': 'Verrataan {} pelaajaa', 'Select All ({})': 'Valitse kaikki ({})', 'Performance Comparison': 'Suoritusten vertailu', 'Heat Table': 'Taulukko', 'Bars': 'Palkit', 'Board Heatmap Comparison': 'Osumakarttojen vertailu', 'Shared Matches ({})': 'Yhteiset pelit ({})', 'All {}': 'Kaikki {}', 'Any 2+': 'Vähintään 2',
        // Playing together
        'Own players on each': 'Omat pelaajat', 'Shared view': 'Yhteinen näkymä', 'All devices show the same round. Anyone can correct it, and all cameras vote on the darts.': 'Sama kierros kaikilla. Kuka vain voi korjata, ja kamerat äänestävät tikoista.', 'Each device enters the darts of its own players.': 'Jokainen kirjaa omien pelaajiensa tikat.', 'Share link': 'Jaa linkki', 'Copy link': 'Kopioi linkki', 'Play online': 'Pelaa verkossa', 'Invite players to join from their own device': 'Kutsu pelaajia mukaan omilla laitteillaan', 'Game running · play as': 'Peli käynnissä · pelaa nimellä', 'Drop': 'Poista pelistä', 'Take over': 'Ota haltuun', 'Dropped': 'Poistettu pelistä', 'Continue without the host': 'Jatka ilman isäntää', 'In the next game: {}': 'Seuraavassa pelissä: {}', 'Close room': 'Sulje huone', 'Leave room': 'Poistu huoneesta', 'Online play is not supported': 'Verkkopeliä ei tueta', 'This browser cannot connect to other players.': 'Selain ei pysty muodostamaan yhteyttä muihin pelaajiin.', 'Another player hosts the room now': 'Toinen pelaaja isännöi nyt huonetta', 'A viewer left': 'Katsoja poistui', 'The host has another version of the game. Reload the page on both devices.': 'Päivitä sivu molemmissa laitteissa.', '{} joined': '{} liittyi', '{} is back': '{} palasi', '“{}” is already playing. Use another name.': '”{}” on jo mukana. Käytä toista nimeä.', '{} plays from another device now': '{} pelaa nyt toisella laitteella', 'The host is gone': 'Isännän yhteys katkesi', 'Wait': 'Odota', 'Continue the room from this device? The others reconnect by themselves.': 'Jatketaanko tällä laitteella?', 'Continue': 'Jatka', 'Room {} not found': 'Huonetta {} ei löytynyt', 'The host may have closed it, or the code is wrong.': 'Tarkista koodi.', 'Try again': 'Yritä uudelleen', 'The room is closed': 'Huone on suljettu', 'The game stays on this device. You can finish it here.': 'Voit pelata loppuun tässä.', 'The host ended it.': 'Isäntä sulki huoneen.', 'Close the room?': 'Suljetaanko huone?', 'Leave the room?': 'Poistutaanko huoneesta?', 'The game stays on this device and can be finished here.': 'Voit pelata loppuun tässä.', 'Everyone else is disconnected.': 'Muiden yhteys katkaistaan.', 'You can join again with the same link.': 'Voit liittyä uudelleen samalla linkillä.', 'Leave': 'Poistu', 'Link copied': 'Linkki kopioitu', 'Invite link': 'Kutsulinkki', 'Copy this link and send it to the others.': 'Kopioi linkki ja lähetä se muille.',
        'No connection, still trying…': 'Ei yhteyttä, yritetään uudelleen…', 'Opening the room…': 'Avataan huonetta…', 'Connecting…': 'Yhdistetään…', 'Connected': 'Yhdistetty', 'Waiting for others to join': 'Odotetaan muita pelaajia', 'Someone is joining…': 'Joku on liittymässä…', 'Room {}': 'Huone {}', 'Room code': 'Huoneen koodi', 'This device': 'Tämä laite', '{} (this device)': '{} (tämä laite)', 'Offline · you can score': 'Offline-tilassa · voit kirjata pisteitä', 'Offline': 'Offline-tilassa', 'Disconnected': 'Yhteys katkaistu', 'Host': 'Isäntä', 'Online': 'Verkossa', 'Lobby': 'Aula', 'Type the room code from the host.': 'Anna isännältä saamasi huoneen koodi.', 'Join': 'Liity'
    };
    const exact = new Map(), forms = [], done = new Map();
    for(const [en, fi] of Object.entries(WORDS)) {
        if(!/\{[~#]?\}/.test(en)) { exact.set(en, fi); continue; }
        const kinds = [...en.matchAll(/\{([~#]?)\}/g)].map(m => m[1]), deep = kinds.map(k => k === '~');
        forms.push({ is: new RegExp(`^${en.split(/\{[~#]?\}/).map((s, i) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (i === kinds.length ? '' : kinds[i] === '#' ? '([\\d.,]+)' : '(.+?)')).join('')}$`), fi, deep, weight: en.replace(/\{[~#]?\}/g, '').length });
    }
    forms.sort((a, b) => b.weight - a.weight); // the most exact one first

    function find(t) {
        if(exact.has(t)) return exact.get(t);
        if(!/[A-Za-z]/.test(t)) return null;
        for(const f of forms) {
            const m = t.match(f.is);
            if(!m) continue;
            let k = 0;
            return f.fi.replace(/\{\}/g, () => { k++; return f.deep[k - 1] ? of(m[k]) : m[k]; });
        }
        return null;
    }

    function of(text) {
        const t = text.replace(/\s+/g, ' ').trim();
        if(!t) return text;
        if(!done.has(t)) {
            if(done.size > 3000) done.clear();
            let fi = find(t);
            if(fi === null || / · /.test(t)) { // several things in a row
                const parts = t.split(' · '), each = parts.map(p => find(p.trim()));
                if(parts.length > 1 && (fi === null || !exact.has(t)) && each.some(p => p !== null)) fi = parts.map((p, i) => each[i] === null ? p : each[i]).join(' · ');
            }
            done.set(t, fi);
        }
        const fi = done.get(t);
        return fi === null ? text : text.match(/^\s*/)[0] + fi + text.match(/\s*$/)[0];
    }

    // --- THE SCREEN ---
    const ATTRS = ['title', 'aria-label', 'placeholder'], SKIP = /^(SCRIPT|STYLE|INPUT|TEXTAREA)$/;
    let on = false;
    const was = new WeakMap(); // node -> what it says in English and in Finnish: { '': [en, fi], title: [en, fi] }
    const isName = (t) => players.some(p => p.name === t.trim()) || (typeof knownPlayers !== 'undefined' && knownPlayers.includes(t.trim()));

    function put(node, key, now, set) {
        const own = was.get(node) || {}, old = own[key];
        const en = old && old[1] === now ? old[0] : now; // otherwise the app has written something new
        const fi = isName(en) ? en : of(en);
        if(fi !== en || old) { own[key] = [en, fi]; was.set(node, own); }
        const want = on ? fi : en;
        if(want !== now) set(want);
    }
    const text = (n) => { if(!n.parentNode || !SKIP.test(n.parentNode.nodeName)) put(n, '', n.data, (v) => { n.data = v; }); };
    const attrs = (el) => ATTRS.forEach(a => { if(el.hasAttribute(a)) put(el, a, el.getAttribute(a), (v) => el.setAttribute(a, v)); });

    function walk(root) {
        if(root.nodeType === 3) { text(root); return; }
        if(root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return;
        attrs(root);
        root.querySelectorAll('[title], [aria-label], [placeholder]').forEach(attrs);
        const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for(let n = it.nextNode(); n; n = it.nextNode()) text(n);
    }

    const watcher = new MutationObserver((list) => {
        for(const m of list) {
            if(m.type === 'childList') m.addedNodes.forEach(walk);
            else if(m.type === 'characterData') text(m.target);
            else attrs(m.target);
        }
        watcher.takeRecords(); // what was written just now
    });

    function use() {
        on = true;
        document.documentElement.lang = 'fi';
        walk(document.body);
        watcher.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
    }

    return { of, use };
})();
