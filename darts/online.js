// Online rooms over PeerJS.
//
// The host's page holds the game. Everyone else joins with a link or a room
// code, picks who plays on their device, and scores for those players only.
// A guest sends what it wants done; the host does it and sends the whole
// state back, so there is one truth and a reconnect is just another state.
// If the host is gone for good, a guest can take its place: it opens the same
// room code from the last state it got, and everyone else finds it there.
// In a shared game (coop) nobody owns a player: every device shows the same round, anyone may enter or correct it, and
// all cameras vote on the darts (stand.js). A guest then sends only the darts it changed, so that two never undo each other's.
// This file uses the globals of index.html (players, dartState, ...).
const Online = (() => {
    const PROTOCOL = 2;
    const ID_PREFIX = 'aleksiklasila-darts-';
    const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const CODE_LENGTH = 5;
    const HOST = 'h';
    const PING_MS = 3000, SILENT_MS = 10000, OPEN_TIMEOUT_MS = 12000;
    const ROOM_KEY = 'darts_pro_room', UID_KEY = 'darts_pro_uid', NAMES_KEY = 'darts_pro_online_names', BEAT_KEY = 'darts_pro_host_beat', COOP_KEY = 'darts_pro_coop';

    let role = null;            // null | 'host' | 'guest'
    let code = '';
    let peer = null;
    let link = 'off';           // 'off' | 'connecting' | 'open'
    let epoch = 0;              // callbacks of an older peer are ignored
    let retryTimer = null, retries = 0;
    let me = HOST;              // this device's id in the room
    let owners = {};            // player name -> device id; no entry: the host
    let myTurnKey = '';
    let gen = 0;                // how many times the room has changed hosts
    let guestSelf = null;       // who we were as a guest, until our own takeover has succeeded
    let former = {};            // gen -> device id given to the host of that time
    let coop = false;           // everyone sees and enters the same
    let entry = 0, base = null; // guest in a shared game: number of the last entry sent, and the darts as they were after it
    let reads = [[], [], []];   // what the cameras have seen of each dart, from the host
    let came = { at: -1e9, darts: [] }; // darts that another device has just entered
    let unloading = false;      // the page is going away: the saved room stays as it is

    // Host
    const devices = new Map();  // device id -> { id, uid, tab, conn, names, lastAct, heard }
    let remoteNames = new Set();
    let nextDevice = 1, everOpened = false, syncQueued = false;

    // Guest
    let hostConn = null, hostHeard = 0;
    let snap = null;            // the last state from the host
    let pending = null;         // the action the host has not confirmed yet
    let lastActId = 0;
    let lostAt = 0, hostGone = false, offered = false;  // link lost; the room id is free; asked to take over

    // --- SMALL PARTS ---
    const isGuest = () => role === 'guest';
    const isHost = () => role === 'host';
    const isConnected = () => link === 'open';
    const isPending = () => !!pending;
    const send = (conn, msg) => { try { if(conn && conn.open) conn.send(JSON.stringify(msg)); } catch(e) {} };
    const parse = (raw) => { try { const m = JSON.parse(raw); return m && typeof m === 'object' ? m : null; } catch(e) { return null; } };
    const cleanName = (n) => String(n ?? '').trim().slice(0, 12);
    const cleanNames = (list) => {
        const out = [];
        (Array.isArray(list) ? list : []).slice(0, 12).map(cleanName).forEach(n => { if(n && !out.some(o => sameName(o, n))) out.push(n); });
        return out;
    };
    const saved = (key) => read(localStorage, key);
    const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const read = (area, key) => { try { return area.getItem(key); } catch(e) { return null; } };
    const write = (area, key, val) => { try { if(val === null) area.removeItem(key); else area.setItem(key, val); } catch(e) {} };
    const randomText = (n, chars) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => chars[v % chars.length]).join('');

    // Who this device is, kept over reloads. A second tab of one browser gets its own.
    function deviceUid(fresh = false) {
        let uid = fresh ? null : (read(sessionStorage, UID_KEY) || read(localStorage, UID_KEY));
        if(!uid) {
            uid = randomText(16, CODE_CHARS);
            write(fresh ? sessionStorage : localStorage, UID_KEY, uid);
        }
        return uid;
    }
    const tabId = (() => {
        let id = read(sessionStorage, 'darts_pro_tab');
        if(!id) { id = randomText(8, CODE_CHARS); write(sessionStorage, 'darts_pro_tab', id); }
        return id;
    })();

    function cleanDarts(list) {
        return [0, 1, 2].map(i => {
            const d = (Array.isArray(list) && list[i]) || {};
            // A round typed as one number (-1: bust).
            if(i === 0 && Number.isInteger(d.total) && d.total >= -1 && d.total <= 180) {
                return { val: 0, mult: 1, missed: false, total: d.total, n: [1, 2, 3].includes(d.n) ? d.n : 3, ...(d.hand === true && { hand: true }) };
            }
            const val = Number(d.val), ok = (Number.isInteger(val) && val >= 1 && val <= 20) || val === 25 || val === 50;
            if(!ok) return { val: 0, mult: 1, missed: d.missed === true, ...(d.missed === true && d.hand === true && { hand: true }) };
            const out = { val, mult: val <= 20 && [2, 3].includes(Number(d.mult)) ? Number(d.mult) : 1, missed: false };
            if(Number.isFinite(d.x) && Number.isFinite(d.y) && Math.hypot(d.x, d.y) < 180) { out.x = d.x; out.y = d.y; }
            if(d.hand === true) out.hand = true;
            return out;
        });
    }

    function roomUrl() {
        const url = new URL(location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('room', code);
        return url.toString();
    }

    function setUrl(on) {
        try {
            const url = new URL(on ? roomUrl() : location.href);
            if(!on) url.searchParams.delete('room');
            history.replaceState(null, '', url.toString());
        } catch(e) {}
    }

    // Kept per tab first: a host and a guest tab of one browser must not swap roles on reload.
    function remember() {
        if(unloading) return;
        const rec = role ? JSON.stringify({
            role, code, me, owners, nextDevice, gen, former, coop, gid: currentGameId,
            devices: [...devices.values()].map(d => ({ id: d.id, uid: d.uid, names: d.names }))
        }) : null;
        write(sessionStorage, ROOM_KEY, rec);
        write(localStorage, ROOM_KEY, rec);
        if(isHost()) write(localStorage, BEAT_KEY, String(Date.now()));
    }

    function recall(wanted) {
        for(const area of [sessionStorage, localStorage]) {
            const rec = parse(read(area, ROOM_KEY));
            // The invite opened next to the hosting tab in the same browser is a guest.
            const hostedElsewhere = rec && rec.role === 'host' && area === localStorage && Date.now() - Number(read(localStorage, BEAT_KEY)) < PING_MS * 3;
            if(rec && rec.code === wanted && !hostedElsewhere) return rec;
        }
        return null;
    }

    // Local games never load it.
    let peerJs = null;
    function loadPeerJs() {
        if(window.Peer) return Promise.resolve();
        peerJs = peerJs || new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = 'peerjs.min.js';
            s.onload = resolve;
            s.onerror = () => { peerJs = null; s.remove(); reject(new Error('PeerJS did not load')); };
            document.head.appendChild(s);
        });
        return peerJs;
    }

    function dropPeer() {
        epoch++;
        clearTimeout(retryTimer);
        const old = peer;
        peer = null;
        hostConn = null;
        try { if(old) old.destroy(); } catch(e) {}
    }

    function retryIn(ms, fn) {
        clearTimeout(retryTimer);
        const ep = epoch;
        retryTimer = setTimeout(() => { if(ep === epoch && role) fn(); }, ms);
    }
    const backoff = () => { const ms = Math.min(5000, 1000 * 2 ** retries++); if(retries === 4) refreshUi(); return ms; };

    function setLink(state) {
        if(link === state) return;
        link = state;
        refreshUi();
    }

    // --- HOST: CONNECTION ---
    async function host(rec = null) {
        role = 'host';
        me = HOST;
        link = 'connecting';
        everOpened = !!rec;
        retries = 0;
        devices.clear();
        owners = {};
        coop = rec ? !!rec.coop : saved(COOP_KEY) === '1';
        if(rec) {
            code = rec.code;
            owners = rec.owners || {};
            nextDevice = rec.nextDevice || 1;
            gen = rec.gen || 0;
            former = rec.former || {};
            (rec.devices || []).forEach(d => devices.set(d.id, { id: d.id, uid: d.uid, tab: '', conn: null, names: cleanNames(d.names), lastAct: 0, heard: 0 }));
            setupPlayers = players.map(p => p.name);
        } else {
            code = randomText(CODE_LENGTH, CODE_CHARS);
            nextDevice = 1;
            gen = 0;
            former = {};
        }
        remoteNames = new Set([...devices.values()].flatMap(d => d.names));
        setUrl(true);
        remember();
        refreshUi();
        openHostPeer();
    }

    async function openHostPeer() {
        dropPeer();
        const ep = epoch;
        try { await loadPeerJs(); } catch(e) {
            if(ep === epoch) retryIn(backoff(), openHostPeer);
            return;
        }
        if(ep !== epoch || !isHost()) return;
        const p = peer = new Peer(ID_PREFIX + code);
        p.on('open', () => {
            if(ep !== epoch) return;
            everOpened = true;
            guestSelf = null;
            retries = 0;
            setLink('open');
            sync();
        });
        p.on('connection', (conn) => { if(ep === epoch) acceptGuest(conn); });
        // Open links survive losing the signaling server; only new players need it.
        const again = () => {
            if(ep !== epoch) return;
            retryIn(backoff(), () => {
                if(p.destroyed) openHostPeer();
                else if(p.disconnected) { try { p.reconnect(); } catch(e) { openHostPeer(); } }
            });
        };
        p.on('disconnected', again);
        p.on('error', (err) => {
            if(ep !== epoch) return;
            if(err.type === 'unavailable-id') {
                // A new code clashed; or our own old link is not released yet; or someone hosts here by now.
                if(everOpened) { probeRoom(); return; }
                code = randomText(CODE_LENGTH, CODE_CHARS);
                setUrl(true);
                remember();
                retryIn(0, openHostPeer);
            } else if(err.type === 'browser-incompatible') {
                close();
                alertBox('Online play is not supported', 'This browser cannot connect to other players.');
            } else if(!p.open) again();
        });
    }

    // Our room id is taken: does a living host answer there?
    function probeRoom() {
        dropPeer();
        link = 'connecting';
        const ep = epoch, p = peer = new Peer();
        let settled = false;
        const settle = (fn, ms) => { if(!settled && ep === epoch) { settled = true; retryIn(ms, fn); } };
        p.on('open', () => {
            const conn = p.connect(ID_PREFIX + code, { reliable: true });
            conn.on('open', () => send(conn, { t: 'who' }));
            conn.on('data', (raw) => { const m = parse(raw); if(m && m.t === 'host') settle(becomeGuest, 0); });
        });
        p.on('error', (err) => settle(openHostPeer, err.type === 'peer-unavailable' ? 0 : 3000));
        setTimeout(() => settle(openHostPeer, 0), 5000);
        refreshUi();
    }

    // Someone took over while we were away: join them, still as who we were.
    function becomeGuest() {
        role = 'guest';
        me = HOST;
        // Two pressed Continue and the other was faster: nothing happened under our lead.
        if(guestSelf) { me = guestSelf.me; gen = guestSelf.gen; guestSelf = null; }
        snap = null;
        pending = null;
        retries = 0;
        devices.clear();
        remoteNames.clear();
        remember();
        refreshUi();
        openGuestPeer();
        toast('Another player hosts the room now');
    }

    // The other way round: this guest carries the room on.
    function takeOverRoom() {
        if(!isGuest() || !snap || isConnected()) return;
        const last = snap, wasMe = me;
        base = null;
        const ids = Object.keys(last.online || {}).filter(id => id !== wasMe);
        nextDevice = Math.max(0, ...Object.keys(last.online || {}).map(id => parseInt(id.slice(1), 10) || 0)) + 1;
        const oldHost = `d${nextDevice++}`;
        const namesOf = (id) => last.lobby.filter(l => l.dev === id).map(l => l.name);
        devices.clear();
        const add = (id, names) => devices.set(id, { id, uid: '', tab: '', conn: null, names, lastAct: 0, heard: 0 });
        ids.forEach(id => add(id, namesOf(id)));
        add(oldHost, namesOf(HOST));
        const before = players.map((p, i) => ownerOf(i));
        owners = {};
        players.forEach((p, i) => { if(before[i] !== wasMe) owners[p.name] = before[i] === HOST ? oldHost : before[i]; });
        former = { ...(last.former || {}), [gen]: oldHost };
        guestSelf = { me: wasMe, gen };
        gen++;
        role = 'host';
        me = HOST;
        snap = null;
        pending = null;
        hostGone = false;
        everOpened = true;
        retries = 0;
        link = 'connecting';
        setupPlayers = last.lobby.map(l => l.name);
        remoteNames = new Set([...devices.values()].flatMap(d => d.names));
        const next = last.next || {};
        selectGameMode(next.gameMode || 'x01');
        selectCheckoutRule(next.checkoutRule || 'double');
        selectCountupRounds(next.maxRounds);
        selectStartScore(next.startScore);
        gameRev++;
        remember();
        if(players.length) { renderGame(); saveGame(); }
        if(isOpen('setup-modal')) window.renderSetup();
        refreshUi();
        openHostPeer();
    }

    function acceptGuest(conn) {
        conn.on('data', (raw) => {
            const m = parse(raw);
            if(m && isHost()) fromGuest(conn, m);
        });
        const gone = () => {
            const d = [...devices.values()].find(o => o.conn === conn);
            if(!d || !isHost()) return;
            d.conn = null;
            Stand.forget(d.id);
            if(d.names.length) toast(`${d.names.join(' & ')} disconnected`);
            sync();
            refreshUi();
        };
        conn.on('close', gone);
        conn.on('error', gone);
    }

    const alive = (d) => !!(d && d.conn && d.conn.open);

    function fromGuest(conn, m) {
        if(m.t === 'hello') { greet(conn, m); return; }
        if(m.t === 'who') { send(conn, { t: 'host' }); return; }
        const d = [...devices.values()].find(o => o.conn === conn);
        if(!d) return;
        d.heard = Date.now();
        if(m.t === 'ping') send(conn, { t: 'pong' });
        else if(m.t === 'talk') { if(coop) { Caller.hush(Number(m.ms) || 0); devices.forEach(o => { if(o !== d && alive(o)) send(o.conn, { t: 'talk', ms: m.ms }); }); } }
        else if(m.t === 'dart') enterFor(d, m);
        else if(m.t === 'eye') { if(coop && m.rev === gameRev && gameActive) { Stand.look(d.id, cleanTips(m.tips)); sync(); } }
        else if(m.t === 'darts') {
            if(!coop && m.rev === gameRev && gameActive && ownerOf(currentPlayerIndex) === d.id) {
                dartState = cleanDarts(m.darts);
                renderDarts();
                updateGameState();
                saveGame();
            }
        } else if(m.t === 'act') {
            // A repeat after a reconnect is confirmed, not done twice.
            if(m.id > d.lastAct) {
                d.lastAct = m.id;
                doFor(d, m);
            }
            sync();
        } else if(m.t === 'bye') {
            const names = d.names;
            d.names = [];
            d.conn = null;
            try { conn.close(); } catch(e) {}
            const playing = gameActive && Object.values(owners).includes(d.id);
            if(!playing) devices.delete(d.id);
            mergeLobby();
            toast(names.length ? `${names.join(' & ')} left` : 'A viewer left');
            sync();
            refreshUi();
        }
    }

    // One or more darts of the shared round, from another device.
    function enterFor(d, m) {
        d.entry = Math.max(d.entry || 0, Number(m.n) || 0);
        if(coop && m.rev === gameRev && gameActive && m.darts && typeof m.darts === 'object') {
            const was = dartState, sent = [0, 1, 2].map(i => m.darts[i] ? cleanDarts([0, 1, 2].map(k => m.darts[i]))[0] : null);
            if(sent[0] && sent[0].total !== undefined) dartState = [sent[0], ...emptyDarts().slice(1)];
            else dartState = (hasTotal() ? emptyDarts() : dartState).map((o, i) => sent[i] || o);
            cameFrom(was);
            selectedSlot = null;
            if(Array.isArray(m.to)) dartsMoved([0, 1, 2].map(i => [0, 1, 2].includes(m.to[i]) ? m.to[i] : -1));
            Stand.said([0, 1, 2].filter(i => sent[i]));
            renderDarts();
            updateGameState();
            saveGame();
        }
        sync();
    }
    const cameFrom = (was) => {
        const darts = dartState.filter((o, i) => isThrown(o) && !isThrown(was[i])).map(o => `${o.val}x${o.mult}`);
        if(darts.length) came = { at: performance.now(), darts };
    };
    // Two phones hear the same words: the second one adds nothing.
    const justCame = (darts) => coop && performance.now() - came.at < 4000 && darts.length > 0 && darts.every(o => came.darts.includes(`${o.val}x${o.mult}`));

    const cleanTips = (list) => (Array.isArray(list) ? list : []).slice(0, 3).filter(t => t && Array.isArray(t.p) && t.p.length === 2 && t.p.every(v => Number.isFinite(v) && Math.abs(v) < 260))
        .map(t => ({ id: String(t.id).slice(0, 20), p: [t.p[0], t.p[1]], sure: Math.max(0.1, Math.min(1, Number(t.sure) || 0.5)) }));

    function greet(conn, m) {
        if(m.v !== PROTOCOL) {
            send(conn, { t: 'closed', text: 'The host has another version of the game. Reload the page on both devices.' });
            return;
        }
        const uid = String(m.uid || '').slice(0, 40), tab = String(m.tab || '');
        let d = [...devices.values()].find(o => o.uid === uid);
        if(!uid || uid === deviceUid() || (alive(d) && d.tab !== tab)) { send(conn, { t: 'twin' }); return; }
        if(!d && m.was) {
            // From before the room changed hosts: the same device, not met here yet.
            const known = devices.get(m.was === HOST ? former[m.gen] : m.was);
            if(known && !known.uid) { d = known; d.uid = uid; }
        }
        const isNew = !d;
        if(!d) {
            d = { id: `d${nextDevice++}`, uid, names: [], lastAct: 0 };
            devices.set(d.id, d);
        }
        const old = d.conn;
        d.conn = conn;
        d.tab = tab;
        d.heard = Date.now();
        if(old && old !== conn) { try { old.close(); } catch(e) {} }
        if(!d.names.length) setNames(d, m.names, true);
        if(d.names.length) toast(`${d.names.join(' & ')} ${isNew ? 'joined' : 'is back'}`);
        mergeLobby();
        sync();
        refreshUi();
    }

    // Names stay unique in a room: stats and turns go by name.
    function setNames(d, list, quiet = false) {
        const taken = (n) => setupPlayers.some(o => sameName(o, n) && !d.names.includes(o))
            || (gameActive && players.some((p, i) => sameName(p.name, n) && ownerOf(i) !== d.id));
        const wanted = cleanNames(list), ok = wanted.filter(n => !taken(n));
        const lost = wanted.find(n => taken(n));
        if(lost && !quiet) send(d.conn, { t: 'note', text: `“${lost}” is already playing. Use another name.` });
        const added = ok.filter(n => !d.names.includes(n));
        if(added.length && !quiet) toast(`${added.join(' & ')} joined`);
        d.names = ok;
        mergeLobby();
    }

    function doFor(d, m) {
        const mineNow = gameActive && (coop || ownerOf(currentPlayerIndex) === d.id);
        if(m.k === 'names') { setNames(d, m.names); refreshUi(); }
        else if(m.k === 'claim') {
            const i = players.findIndex(p => p.name === m.name);
            if(i === -1 || !gameActive || (ownerOf(i) !== HOST && alive(devices.get(ownerOf(i))))) return;
            devices.forEach(o => { o.names = o.names.filter(n => n !== m.name); });
            owners[m.name] = d.id;
            d.names = cleanNames([...d.names, m.name]);
            delete players[i].out;
            gameRev++;
            mergeLobby();
            renderGame();
            saveGame();
            toast(`${m.name} plays from another device now`);
        }
        else if(m.rev !== gameRev) return; // decided on an older state
        else if(m.k === 'next' && mineNow) {
            if(!coop || !dartState.some(isThrown)) dartState = cleanDarts(m.darts);
            const p = players[currentPlayerIndex];
            if(bullOff) { commitBull(); return; }
            commitTurn();
            tellTurn(p);
        } else if(m.k === 'undo') {
            const t = undoTarget();
            if(t !== -1 && (coop || ownerOf(t) === d.id) && !(gameActive && dartState.some(isThrown) && !mineNow)) undoTurn();
        } else if(m.k === 'edit' && gameActive) {
            const i = players.findIndex(p => p.name === m.name);
            if(i !== -1 && (coop || ownerOf(i) === d.id) && Number.isFinite(m.score)) setPlayerScore(i, Math.round(m.score));
        } else if(m.k === 'fix') {
            const i = players.findIndex(p => p.name === m.name);
            if(i !== -1 && (coop || ownerOf(i) === d.id) && (players[i].turnLogs || []).length === m.turns) Round.fix(i, cleanDarts(m.darts));
        } else if(m.k === 'end') endGameNow();
        else if(m.k === 'rematch' && !gameActive && players.length) rematchCurrent();
    }

    // --- HOST: STATE OUT ---
    function sync() {
        if(!isHost() || syncQueued) return;
        syncQueued = true;
        queueMicrotask(() => {
            syncQueued = false;
            if(!isHost()) return;
            remember();
            const record = gameHistory.find(g => g.id === currentGameId);
            const msg = {
                t: 'state',
                game: players.length ? {
                    id: currentGameId, date: record ? record.date : new Date().toISOString(),
                    players, currentPlayerIndex, gameMode, checkoutRule, maxRounds, startScore: startScoreVal
                } : null,
                rev: gameRev, active: gameActive, darts: dartState, undo: undoTarget(), owners, series, gen, former, coop, bullOff,
                reads: coop ? Stand.readings() : undefined,
                online: Object.fromEntries([...devices.values()].map(d => [d.id, alive(d)])),
                lobby: setupPlayers.map(name => ({ name, dev: lobbyOwner(name) })),
                next: { gameMode: setupGameMode, checkoutRule: setupCheckoutRule, maxRounds: setupMaxRounds, startScore: setupStartScore, order: setupOrder }
            };
            devices.forEach(d => { if(alive(d)) send(d.conn, { ...msg, you: d.id, done: d.lastAct, entry: d.entry || 0 }); });
        });
    }

    const lobbyOwner = (name) => {
        for(const d of devices.values()) if(d.names.includes(name)) return d.id;
        return HOST;
    };

    // Brings the names picked on other devices into the host's player list.
    function mergeLobby() {
        if(!isHost()) return;
        setupPlayers = setupPlayers.filter(n => !remoteNames.has(n) || lobbyOwner(n) !== HOST);
        remoteNames = new Set([...devices.values()].flatMap(d => d.names));
        remoteNames.forEach(n => { if(!setupPlayers.includes(n)) setupPlayers.push(n); });
        if(isOpen('setup-modal')) { renderList(); renderQuickAdd(); }
    }

    function removeRemoteName(name) {
        if(!isHost()) return;
        devices.forEach(d => { d.names = d.names.filter(n => n !== name); });
        remoteNames.delete(name);
    }

    // For a next game: without the remote players who left the room or were dropped.
    const stillHere = (names) => !isHost() ? names : names.filter(n => !Object.hasOwn(owners, n) || lobbyOwner(n) !== HOST);

    function assignOwners() {
        if(!isHost()) return;
        owners = {};
        if(coop) return;
        players.forEach(p => { const o = lobbyOwner(p.name); if(o !== HOST) owners[p.name] = o; });
    }

    // Everyone the same game, or each device its own players.
    function setCoop(on) {
        if(!isHost() || coop === on) return;
        coop = on;
        store(COOP_KEY, on ? '1' : '0');
        assignOwners();
        gameRev++;
        if(players.length) { renderGame(); saveGame(); }
        remember(); sync(); refreshUi();
        Caller.render();
    }

    function takeOver(i) {
        const p = players[i];
        if(!isHost() || !p) return;
        removeRemoteName(p.name);
        delete owners[p.name];
        gameRev++;
        renderGame();
        saveGame();
        refreshUi();
    }

    // --- GUEST ---
    function join(wanted) {
        const c = cleanCode(wanted);
        if(!c) return;
        const rec = recall(c);
        role = 'guest';
        code = c;
        snap = null;
        pending = null;
        retries = 0;
        link = 'connecting';
        me = '';
        owners = {};
        // Reloaded in the middle of a game: it is on screen already, keep it there.
        const back = !!(rec && rec.role === 'guest' && rec.gid === currentGameId && players.length);
        if(back) { me = rec.me; owners = rec.owners || {}; }
        else { setupPlayers = []; }
        setUrl(true);
        remember();
        if(back) renderGame(); else openSetupModal(false);
        refreshUi();
        openGuestPeer();
    }

    async function openGuestPeer() {
        dropPeer();
        const ep = epoch;
        let tries = retries;
        const again = () => {
            if(ep !== epoch) return;
            if(!lostAt) lostAt = Date.now();
            setLink('connecting');
            // Never got in: say so instead of trying for ever.
            if(!snap && !me && tries >= 3) { notFound(); return; }
            retryIn(backoff(), openGuestPeer);
        };
        try { await loadPeerJs(); } catch(e) { again(); return; }
        if(ep !== epoch || !isGuest()) return;
        const p = peer = new Peer();
        const timeout = setTimeout(() => { if(ep === epoch && link !== 'open') again(); }, OPEN_TIMEOUT_MS);
        p.on('open', () => {
            if(ep !== epoch || hostConn) return;
            const conn = hostConn = p.connect(ID_PREFIX + code, { reliable: true });
            conn.on('open', () => {
                if(ep !== epoch) return;
                clearTimeout(timeout);
                retries = 0;
                hostHeard = Date.now();
                lostAt = 0;
                if(offered && isOpen('dialog-modal') && [GONE_TITLE, Finnish.of(GONE_TITLE)].includes(byId('dialog-title').textContent)) closeDialog();
                hostGone = offered = false;
                hello();
                setLink('open');
            });
            conn.on('data', (raw) => {
                if(ep !== epoch) return;
                hostHeard = Date.now();
                const m = parse(raw);
                if(m) fromHost(m);
            });
            conn.on('close', again);
            conn.on('error', again);
        });
        p.on('error', (err) => {
            if(ep !== epoch || link === 'open') return;
            if(err.type === 'peer-unavailable' && !snap && !me) { notFound(); return; }
            // The server answers and the room is not there: the host is gone, not our own network.
            hostGone = err.type === 'peer-unavailable' && !!snap;
            again();
            if(hostGone) offerTakeOver();
        });
    }

    function hello() {
        entry = 0; base = null; eyeSent = '';
        send(hostConn, { t: 'hello', v: PROTOCOL, uid: deviceUid(), tab: tabId, was: me, gen, names: parse(read(localStorage, NAMES_KEY)) || [] });
        if(pending) send(hostConn, pending);
    }

    const GONE_TITLE = 'The host is gone';
    // A reloading host is back in a moment, so ask only after a while, and once.
    function offerTakeOver() {
        renderRoom();
        if(offered || Date.now() - lostAt < 8000 || isOpen('dialog-modal')) return;
        offered = true;
        document.getElementById('dialog-cancel-btn').textContent = 'Wait';
        showConfirm({
            title: GONE_TITLE,
            message: 'Continue the room from this device? The others reconnect by themselves.',
            confirmText: 'Continue',
            onConfirm: takeOverRoom
        });
    }

    // What a player on another device just threw, and whether it is our turn now.
    function tellTurn(p) {
        if(coop || !gameActive || !p || p.finished) return;
        const mine = owns(currentPlayerIndex);
        const several = players.filter((o, i) => owns(i)).length > 1;
        toast(`${turnSummary(p)}${mine ? ` — ${several ? `${players[currentPlayerIndex].name}’s` : 'your'} turn` : ''}`, 4000);
    }

    function notFound() {
        const wanted = code;
        leaveQuietly();
        openSetupModal(players.length > 0);
        showConfirm({
            title: `Room ${wanted} not found`,
            message: 'The host may have closed it, or the code is wrong.',
            confirmText: 'Try again',
            onConfirm: () => join(wanted)
        });
    }

    function fromHost(m) {
        if(m.t === 'state') applyState(m);
        else if(m.t === 'talk') Caller.hush(Number(m.ms) || 0);
        else if(m.t === 'ping') send(hostConn, { t: 'pong' });
        else if(m.t === 'note') toast(String(m.text));
        else if(m.t === 'twin') { deviceUid(true); hello(); }
        else if(m.t === 'closed') {
            leaveQuietly();
            if(players.length) { if(isOpen('setup-modal')) cancelSetupModal(); } else openSetupModal(false);
            alertBox('The room is closed', String(m.text || (players.length ? 'The game stays on this device. You can finish it here.' : 'The host ended it.')));
        }
    }

    function act(k, data = {}) {
        // (Names may be picked faster than they are confirmed: the newest list counts.)
        if(!isGuest() || (pending && !(pending.k === 'names' && k === 'names'))) return;
        lastActId = Math.max(Date.now(), lastActId + 1);
        pending = { t: 'act', id: lastActId, k, rev: gameRev, ...data };
        send(hostConn, pending);
        if(players.length) updateGameState();
    }

    // to: where the dart of each place went, when some were taken out or changed places (dartsMoved in index.html).
    function dartsChanged(to = null) {
        if(isGuest() && coop) {
            const old = base || emptyDarts(), darts = {};
            dartState.forEach((d, i) => { if(JSON.stringify(d) !== JSON.stringify(old[i])) darts[i] = d; });
            if(!Object.keys(darts).length) return;
            base = dartState.map(d => ({ ...d }));
            entry = Math.max(Date.now(), entry + 1);
            send(hostConn, { t: 'dart', rev: gameRev, n: entry, darts, ...(to && { to }) });
        } else if(isGuest()) send(hostConn, { t: 'darts', rev: gameRev, darts: dartState });
    }

    // What this device's camera sees goes to the host of a shared game.
    let eyeSent = '';
    function eyeChanged() {
        if(!coop) return;
        if(isHost()) { const now = JSON.stringify(Stand.readings()); if(now !== eyeSent) { eyeSent = now; sync(); } return; }
        if(!isGuest() || !snap) return;
        const tips = Stand.mine().map(t => ({ id: t.id, p: t.p.map(v => Math.round(v * 10) / 10), sure: Math.round(t.sure * 100) / 100 })), msg = { t: 'eye', rev: gameRev, tips }, text = JSON.stringify(msg);
        if(text === eyeSent) return;
        eyeSent = text;
        send(hostConn, msg);
    }

    // The phone that speaks tells the others, so that their microphones do not take it for a player.
    function talking(ms) {
        if(!coop) return;
        if(isHost()) devices.forEach(d => { if(alive(d)) send(d.conn, { t: 'talk', ms }); });
        else send(hostConn, { t: 'talk', ms });
    }

    function applyState(s) {
        const first = !snap;
        const before = { id: currentGameId, active: gameActive, done: players.filter(p => p.finished).map(p => p.name), turns: players.map(p => p.history.length) };
        snap = s;
        me = String(s.you || '');
        const shared = coop;
        coop = s.coop === true;
        reads = [0, 1, 2].map(i => cleanTips(Array.isArray(s.reads) && s.reads[i]));
        bullOff = cleanBull(s.bullOff);
        if(shared !== coop) Caller.render();
        if(pending && s.done >= pending.id) pending = null;
        snap.lobby = (Array.isArray(s.lobby) ? s.lobby : []).map(l => ({ name: cleanName(l.name), dev: String(l.dev) }));
        setupPlayers = snap.lobby.map(l => l.name);
        owners = s.owners && typeof s.owners === 'object' ? s.owners : {};
        gen = Number(s.gen) || 0;
        former = s.former && typeof s.former === 'object' ? s.former : {};
        series = {};
        Object.entries(s.series && typeof s.series === 'object' ? s.series : {}).forEach(([n, v]) => { series[n] = Number(v) || 0; });
        const mine = myNames();
        if(mine.length) write(localStorage, NAMES_KEY, JSON.stringify(mine));

        const g = s.game ? sanitizeGame(s.game) : null;
        if(!g || !g.players.length) {
            players = [];
            gameActive = false;
            document.getElementById('scoreboard').innerHTML = '';
            if(!isOpen('setup-modal')) openSetupModal(false); else renderSetup(false);
            remember();
            refreshUi();
            return;
        }

        const sameGame = !first && g.id === before.id;
        // The darts of my own running turn are decided here, not by an echo that may be older.
        const sameTurn = g.id === currentGameId && s.rev === gameRev && gameActive;
        const incoming = cleanDarts(s.darts);
        players = g.players;
        currentPlayerIndex = Math.min(Math.max(0, g.currentPlayerIndex), players.length - 1);
        gameMode = g.gameMode;
        checkoutRule = g.checkoutRule;
        maxRounds = g.maxRounds;
        startScoreVal = g.startScore;
        currentGameId = g.id;
        gameActive = s.active === true;
        gameRev = Number(s.rev) || 0;
        undoStack = [];
        // In a shared game the host's round counts, except while something entered here is still on its way there.
        const keepMine = !first && sameTurn && (coop ? Number(s.entry) < entry : owns(currentPlayerIndex)), old = dartState;
        if(coop) {
            if(!keepMine) {
                dartState = incoming;
                base = incoming.map(d => ({ ...d }));
                if(sameTurn) cameFrom(old);
            }
        } else if(!keepMine) dartState = incoming;
        else if(JSON.stringify(incoming) !== JSON.stringify(cleanDarts(dartState))) dartsChanged();
        if(!keepMine && JSON.stringify(old) !== JSON.stringify(dartState)) selectedSlot = null;
        if(!gameHistory.some(h => h.id === g.id)) recordGameStart(g.date);

        renderScoreboard();
        updateGameState();
        saveGame();
        remember();
        // A new game takes everyone to the board; someone who just joined picks a name first.
        const playing = coop || players.some((p, i) => owns(i));
        if((first && playing) || (!first && !sameGame)) showGame();
        else if(first && !isOpen('setup-modal')) openSetupModal(true);
        if(isOpen('setup-modal')) renderSetup();
        renderDarts();
        if(isOpen('graph-modal')) drawGraph();
        refreshUi();
        eyeChanged();

        if(sameGame) {
            const threw = players.findIndex((p, i) => p.history.length === before.turns[i] + 1);
            if(threw !== -1 && !owns(threw)) tellTurn(players[threw]);
            const won = players.find(p => p.finished && !before.done.includes(p.name));
            if(before.active && !gameActive) announceWinner();
            else if(!before.active && gameActive && isOpen('dialog-modal')) closeDialog();
            else if(won && gameActive) {
                if(!coop && owns(players.indexOf(won))) askEndGame(won); else toast(`${won.name} finished!`);
            }
        }
    }

    // --- LEAVING ---
    function leaveQuietly() {
        dropPeer();
        role = null;
        link = 'off';
        me = HOST;
        owners = {};
        coop = false;
        base = null; eyeSent = '';
        snap = null;
        pending = null;
        lostAt = 0;
        hostGone = offered = false;
        gen = 0;
        former = {};
        devices.clear();
        remoteNames.clear();
        remember();
        setUrl(false);
        gameRev++;
        refreshUi();
        if(players.length) renderGame();
        document.title = 'Darts';
    }

    // Whoever leaves keeps the game as it stands and can go on alone.
    function close() {
        const farewell = isHost() ? { t: 'closed' } : { t: 'bye' };
        const conns = isHost() ? [...devices.values()].map(d => d.conn) : [hostConn];
        conns.forEach(c => send(c, farewell));
        const old = peer;
        peer = null; // let the farewell out before the link goes down
        setTimeout(() => { try { if(old) old.destroy(); } catch(e) {} }, 500);
        const guest = isGuest();
        setupPlayers = setupPlayers.filter(n => !remoteNames.has(n));
        leaveQuietly();
        byId('room-modal').style.display = 'none';
        refreshModalState();
        if(guest || isOpen('setup-modal')) openSetupModal(players.length > 0, !guest);
    }

    function askClose() {
        const others = [...devices.values()].some(alive);
        if(isHost() && !others) { close(); return; }
        showConfirm({
            title: isHost() ? 'Close the room?' : 'Leave the room?',
            message: players.length ? 'The game stays on this device and can be finished here.' : (isHost() ? 'Everyone else is disconnected.' : 'You can join again with the same link.'),
            confirmText: isHost() ? 'Close room' : 'Leave',
            danger: true,
            onConfirm: close
        });
    }

    // --- WHO SCORES FOR WHOM ---
    const ownerOf = (i) => (players[i] && Object.hasOwn(owners, players[i].name)) ? owners[players[i].name] : HOST;
    const owns = (i) => ownerOf(i) === me;
    const devOnline = (dev) => {
        if(dev === me) return true;
        if(isHost()) return alive(devices.get(dev));
        return isConnected() && (dev === HOST || !!(snap && snap.online && snap.online[dev]));
    };

    // Everyone scores for their own players; the host also for those who dropped out.
    function controls(i) {
        if(!role || coop) return true;
        return owns(i) || (isHost() && !devOnline(ownerOf(i)));
    }

    // Dot by a player's name: '' (this device) | 'remote' | 'offline'
    function playerPlace(i) {
        if(!role || coop || owns(i)) return '';
        return devOnline(ownerOf(i)) ? 'remote' : 'offline';
    }

    function lobbyPlace(name) {
        if(!role) return 'here';
        const entry = isGuest() ? (snap && snap.lobby.find(l => l.name === name)) : { dev: lobbyOwner(name) };
        const dev = entry ? entry.dev : HOST;
        return dev === me ? 'here' : (devOnline(dev) ? 'remote' : 'offline');
    }

    const myNames = () => (snap ? snap.lobby.filter(l => l.dev === me).map(l => l.name) : []);
    const setMyNames = (names) => act('names', { names });
    const wantedNames = () => (pending && pending.k === 'names' ? pending.names : myNames());

    // --- INTERFACE ---
    function alertBox(title, message) {
        document.getElementById('dialog-cancel-btn').textContent = 'Close';
        showConfirm({ title, message, confirmText: 'OK' });
    }

    function shareButtons() {
        const share = navigator.share ? '<button type="button" onclick="Online.share()">Share link</button>' : '';
        return `${share}<button type="button" class="${share ? 'secondary' : ''}" onclick="Online.copyLink()">Copy link</button>`;
    }

    async function copyLink() {
        try {
            await navigator.clipboard.writeText(roomUrl());
            toast('Link copied');
        } catch(e) {
            showTextPrompt({ title: 'Invite link', message: 'Copy this link and send it to the others.', value: '', confirmText: 'Done', onConfirm: () => {} });
            const inp = document.getElementById('dialog-input');
            inp.maxLength = 500;
            inp.value = roomUrl();
            inp.select();
        }
    }

    function share() {
        navigator.share({ title: 'Darts', text: `Join my darts game (room ${code})`, url: roomUrl() }).catch(() => {});
    }

    function linkText() {
        if(!isConnected() && retries > 3 && !hostGone) return 'No connection, still trying…';
        if(!isConnected()) return isHost() ? 'Opening the room…' : hostGone ? 'The host is gone' : (snap || me ? 'Reconnecting…' : 'Connecting…');
        if(isGuest()) return 'Connected';
        const there = [...devices.values()].filter(alive), n = there.length;
        if(!n) return 'Waiting for others to join';
        if(!gameActive && there.some(d => !d.names.length)) return 'Someone is joining…';
        return `${n} device${n > 1 ? 's' : ''} joined`;
    }

    // The online parts of the setup sheet.
    function renderRoomParts() {
        const box = byId('room-box'), claim = byId('claim-box');
        if(!role) {
            box.innerHTML = `<button type="button" class="invite-btn" onclick="Online.host()">
                <strong>Play online</strong><span>Invite players to join from their own device</span></button>`;
        } else {
            box.innerHTML = `<div class="room-card ${link}">
                <div class="room-line"><span class="net-dot ${isConnected() ? 'remote' : 'offline'}"></span>
                    <span class="room-status">${linkText()}</span><span class="room-code" title="Room code">${escapeHtml(code)}</span></div>
                ${isHost() ? `<div class="room-actions">${shareButtons()}<button type="button" class="secondary" onclick="Online.askClose()">Close</button></div>
                <div class="mode-pills-row"><button type="button" class="mode-pill ${coop ? '' : 'active'}" onclick="Online.setCoop(false)">Own players on each</button><button type="button" class="mode-pill ${coop ? 'active' : ''}" onclick="Online.setCoop(true)">Shared view</button></div>
                <p class="mode-desc">${coop ? 'All devices show the same round. Anyone can correct it, and all cameras vote on the darts.' : 'Each device enters the darts of its own players.'}</p>` : ''}</div>`;
        }
        byId('setup-extra-btn').textContent = isGuest() ? 'Leave room' : 'Join a room';
        byId('setup-extra-btn').style.display = isHost() ? 'none' : '';

        claim.innerHTML = '';
        if(!isGuest()) return;
        const next = snap && snap.next;
        const modes = { countup: () => `Count-Up · ${Number(next.maxRounds) || 8} rounds`, clock: () => 'Around the Clock', cricket: () => 'Cricket', shanghai: () => 'Shanghai',
            x01: () => `${Number(next.startScore) || 501} · ${next.checkoutRule === 'straight' ? 'Straight Out' : 'Double Out'}` };
        byId('guest-mode').textContent = next && modes[next.gameMode] ? modes[next.gameMode]() : '–';
        byId('new-player-input').disabled = !snap;
        // Joined a running game from a new device: take the player you already are.
        const free = !coop && gameActive && snap && !players.some((p, i) => owns(i))
            ? players.filter((p, i) => !p.finished && (ownerOf(i) === HOST || !devOnline(ownerOf(i)))) : [];
        if(!free.length) return;
        claim.innerHTML = `<div class="section-label"><span>Game running · play as</span></div>
            <div class="tag-container">${free.map(p => `<button type="button" class="quick-add-chip" data-i="${players.indexOf(p)}">${escapeHtml(p.name)}</button>`).join('')}</div>`;
        claim.querySelectorAll('button').forEach(b => {
            b.onclick = () => { act('claim', { name: players[b.dataset.i].name }); cancelSetupModal(); };
        });
    }

    function toggleRoom() {
        const modal = byId('room-modal');
        modal.style.display = isOpen('room-modal') ? 'none' : 'flex';
        refreshModalState();
        renderRoom();
        renderDarts();
    }

    function renderRoom() {
        if(!isOpen('room-modal')) return;
        byId('room-title').textContent = `Room ${code}`;
        const where = (i) => {
            if(owns(i)) return 'This device';
            if(!devOnline(ownerOf(i))) return isHost() ? 'Offline · you can score' : 'Disconnected';
            return ownerOf(i) === HOST ? 'Host' : 'Online';
        };
        const rows = players.map((p, i) => {
            const remote = !coop && isHost() && gameActive && !owns(i) && !p.finished;
            const drop = remote && !p.out && !devOnline(ownerOf(i)) ? `<button type="button" class="secondary" onclick="Online.drop(${i})">Drop</button>` : '';
            const take = remote ? `<button type="button" class="secondary" onclick="Online.takeOver(${i})">Take over</button>` : '';
            return `<div class="standing-row"><div class="standing-left"><span class="net-dot ${playerPlace(i) || 'remote'}"></span>
                <div><div class="standing-name">${escapeHtml(p.name)}</div><div class="standing-meta">${p.out ? 'Dropped' : coop ? '' : where(i)}</div></div></div>
                <div class="room-row-actions">${drop}${take}</div></div>`;
        }).join('');
        const waiting = (isGuest() ? (snap ? snap.lobby.map(l => l.name) : []) : setupPlayers).filter(n => !players.some(p => p.name === n) && lobbyPlace(n) !== 'here');
        byId('room-body').innerHTML = `
            <div class="room-line"><span class="net-dot ${isConnected() ? 'remote' : 'offline'}"></span><span class="room-status">${linkText()}</span></div>
            <div class="room-actions">${isGuest() && hostGone && !isConnected() ? '<button type="button" onclick="Online.takeOverRoom()">Continue without the host</button>' : shareButtons()}</div>
            <div class="detail-standings">${rows}</div>
            ${waiting.length ? `<div class="room-note">In the next game: ${waiting.map(escapeHtml).join(', ')}</div>` : ''}
            <button type="button" class="secondary room-leave" onclick="Online.askClose()">${isHost() ? 'Close room' : 'Leave room'}</button>`;
    }

    function drop(i) {
        const p = players[i];
        if(!isHost() || !p) return;
        p.out = true;
        removeRemoteName(p.name);
        gameRev++;
        if(i === currentPlayerIndex) dartState = emptyDarts();
        if(isGameOver(gameMode, players)) gameActive = false;
        else if(i === currentPlayerIndex) currentPlayerIndex = nextPlayerIndex();
        undoStack = [];
        renderGame();
        saveGame();
        refreshUi();
        if(!gameActive) { toggleRoom(); announceWinner(); }
    }

    function refreshUi() {
        const pill = byId('room-pill');
        pill.style.display = role ? '' : 'none';
        document.body.classList.toggle('online', !!role);
        document.body.classList.toggle('is-guest', isGuest());
        byId('room-pill-code').textContent = code;
        pill.querySelector('.net-dot').className = `net-dot ${isConnected() ? 'remote' : 'offline'}`;
        byId('btn-retry').textContent = isGuest() ? 'Lobby' : 'New';
        byId('new-player-input').disabled = false;
        if(isOpen('setup-modal')) { renderRoomParts(); renderList(); }
        renderRoom();
        if(!players.length) return;
        // Dots and buttons follow who is connected.
        players.forEach((p, i) => {
            const dot = document.querySelector(`#p-col-${i} .net-dot`);
            if(dot) dot.className = `net-dot ${playerPlace(i)}`;
        });
        updateGameState();
    }

    // The tab says when it is your turn; a phone gives a short buzz.
    function updateTitle() {
        if(!role) return;
        const mine = !coop && gameActive && owns(currentPlayerIndex) && !pending;
        document.title = mine ? '🎯 Your turn' : 'Darts';
        const key = mine ? `${currentGameId}:${gameRev}` : '';
        if(key && key !== myTurnKey && players.some((p, i) => !owns(i)) && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(60);
        myTurnKey = key;
    }

    function setupExtra() {
        if(isGuest()) { askClose(); return; }
        showTextPrompt({ title: 'Join a room', message: 'Type the room code from the host.', value: '', confirmText: 'Join', onConfirm: (text) => {
            // A pasted invite link works as well.
            const inLink = /[?&]room=([A-Za-z0-9]+)/.exec(text);
            join(inLink ? inLink[1] : text);
        } });
        document.getElementById('dialog-input').maxLength = 300;
    }

    // --- KEEPING THE LINK ALIVE ---
    let lastBeat = Date.now();
    function beat() {
        const now = Date.now();
        // A sleeping phone or background tab sent nothing itself: ask again before judging.
        const slept = now - lastBeat > PING_MS * 2;
        lastBeat = now;
        if(isHost()) {
            write(localStorage, BEAT_KEY, String(now));
            devices.forEach(d => {
                if(!d.conn) return;
                if(slept) d.heard = now;
                if(now - d.heard > SILENT_MS) { try { d.conn.close(); } catch(e) {} return; }
                send(d.conn, { t: 'ping' });
            });
        } else if(isGuest() && link === 'open') {
            if(slept) hostHeard = now;
            if(now - hostHeard > SILENT_MS || !hostConn || !hostConn.open) { setLink('connecting'); retries = 0; openGuestPeer(); return; }
            send(hostConn, { t: 'ping' });
        }
    }
    setInterval(beat, PING_MS);
    const wake = () => {
        if(!role || document.visibilityState !== 'visible') return;
        beat();
        if(link === 'open') return;
        retries = 0;
        if(isGuest()) openGuestPeer(); else if(!peer || peer.destroyed) openHostPeer();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    // Tell the others at once, and free the room id for a reload.
    window.addEventListener('pagehide', () => {
        unloading = true;
        if(isHost()) write(localStorage, BEAT_KEY, null);
        try { if(peer) peer.destroy(); } catch(e) {}
    });
    window.addEventListener('pageshow', (e) => { unloading = false; if(e.persisted) wake(); });

    // Opened with an invite link, or reloaded inside a room.
    function boot() {
        const wanted = cleanCode(new URLSearchParams(location.search).get('room'));
        if(!wanted) return;
        const rec = recall(wanted);
        if(rec && rec.role === 'host') host(rec);
        else join(wanted);
    }

    return {
        boot, host: () => host(), join, askClose, copyLink, share, toggleRoom, takeOver, takeOverRoom, drop, setupExtra, renderSetup: renderRoomParts,
        setCoop, justCame, eyeChanged, talking, readings: () => coop && isGuest() ? reads : Stand.readings(), eyeOnly: () => coop && isGuest(), get coop() { return coop && !!role; },
        isGuest, isConnected, isPending, controls, playerPlace, lobbyPlace, updateTitle,
        act, cleanDarts, dartsChanged, sync, lobbyChanged: sync, mergeLobby, removeRemoteName, assignOwners,
        myNames: wantedNames, setMyNames, stillHere, undoIndex: () => (snap && Number.isInteger(snap.undo) ? snap.undo : -1),
        inRoom: () => !!role, ownsPlayer: owns
    };
})();
