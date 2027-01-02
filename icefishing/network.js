// network.js — Play with others over the net. One hosts the world: that machine
// moves what lives and decides. Each guest moves its own players and keeps what
// they carry. How machines find each other is in room.js.
const Network = {
    room: null,
    connections: [],     // On the host: the guests who are here
    host: null,          // On a guest: the link to the host
    isHost: false,
    isClient: false,
    waiting: false,      // A guest without news of the world stands still
    myId: null,
    code: '',
    EVERY: 66,           // Milliseconds from one message about the world to the next
    tickWorker: null,

    get online() { return !!this.room; },

    // ---- while the page is hidden no picture is drawn, so a worker keeps time

    startWorker() {
        if (!this.tickWorker) {
            const code = `let t; onmessage = e => { clearInterval(t); if (e.data) t = setInterval(() => postMessage(0), e.data); };`;
            this.tickWorker = new Worker(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
            this.tickWorker.onmessage = () => { if (Game.running && this.isHost) Game.loop(performance.now(), true); };
        }
        this.tickWorker.postMessage(1000 / 30);
    },
    stopWorker() { this.tickWorker?.postMessage(0); },

    setStatus(text, bad = false) {
        this.status = text;
        document.getElementById('net').hidden = !text || !Game.running || !!Menu.open;
        document.querySelectorAll('[data-show="status"]').forEach(e => { e.textContent = text; e.classList.toggle('bad', bad); });
    },

    startSolo(saved = null) {
        this.isHost = true;
        this.isClient = false;
        this.myId = 'solo';
        Game.init(saved);
    },

    // ---- the host

    // A new world, one that was saved, or the one that is already there
    hostGame(saved = null) {
        if (this.room) return;
        this.isHost = true;
        this.isClient = false;
        this.myId = 'solo';
        this.pids = new Map();
        this.setStatus('Opening a room...');
        this.room = new Room('', '', {
            ready: code => {
                this.code = code;
                this.setStatus('');
                if (Game.running) Menu.show('invite');
                else Game.init(saved, () => Menu.show('invite'));
            },
            join: link => this.welcome(link),
            leave: link => this.goodbye(link),
            message: (link, m) => this.hear(link, m),
            state: text => this.setStatus(text, true),
            ended: text => { this.room = null; this.code = ''; this.setStatus(text, true); Menu.write(); }
        });
    },

    welcome(link) {
        // Who comes back is the same one as before, with the same colour
        let was = this.pids.get(link.token);
        if (!was) this.pids.set(link.token, was = { pid: 'g' + (this.pids.size + 1) });
        link.pid = was.pid;
        link.name = Guard.text(link.name, 12) || 'Guest';
        this.connections.push(link);
        if (Game.running) { link.send(this.hello(link)); World.tell(`${link.name} is here!`, 3); }
        if (Game.away) this.startWorker();
        Menu.write();
    },
    hello(link) { return { t: 'init', seed: World.seed, plus: World.plus, world: Game.world, pid: link.pid }; },
    // A world has begun: all go there
    begun() { for (const l of this.connections) { l.ready = false; l.sees = null; l.held = null; l.send(this.hello(l)); } },

    goodbye(link) {
        this.connections = this.connections.filter(l => l !== link);
        if (Game.running) { SpatialSyncDB.removePlayer(link.pid); World.tell(`${link.name} has left.`, 3); }
        if (!this.connections.length) this.stopWorker();
        Menu.write();
    },

    hear(link, m) {
        if (m.t === 'bye') { link.gone = true; this.room.drop(link); return; }
        if (!Game.running) return;
        if (m.t === 'ready') {
            link.ready = true;
            link.sees = null;
            link.send({ t: 'snapshot', collections: SpatialSyncDB.snapshot(), players: SpatialSyncDB.players.filter(p => p.id.split(':')[0] !== link.pid).map(p => SpatialSyncDB.plain(p)), time: Survival.clock() });
            return;
        }
        // What was done in a world that is gone, or before this one was ready
        if (!link.ready) return;
        if (m.t === 'input') {
            const looks = SpatialSyncDB.updateRemotePlayer(link.pid, m.players);
            if (!looks) return;
            link.away = !!m.players[0]?.away;
            if (link.looks !== String(looks)) { link.looks = String(looks); link.send({ t: 'look', looks }); }
        } else if (m.t === 'fx') {
            const d = Guard.fx(m.d);
            if (d) { Effects.play(d); this.fx(d, link); }
        } else if (m.t === 'tell') {
            const text = Guard.text(m.text, 160);
            if (text) World.tell(text, Guard.num(m.time, 1, 8), null, link);
        } else SpatialSyncDB.handleClientAction(link, m);
    },

    // A slow line gets less often what has changed, and never less of it
    news(link, list) {
        if (link.held) { for (const [name, id, patch] of list) this.add(link.held, name, id, patch); } else if (!list.length) return;
        if (link.waiting > 150000) { if (!link.held) { link.held = new Map(); for (const [name, id, patch] of list) this.add(link.held, name, id, patch); } return; }
        link.send({ t: 'sync', p: link.held ? [...link.held.values()] : list });
        link.held = null;
    },
    add(held, name, id, patch) {
        const k = name + ' ' + id, was = held.get(k);
        held.set(k, [name, id, patch.__remove || patch.__add || !was ? { ...patch } : { ...was[2], ...patch }]);
    },

    tell(m, except = null) { for (const l of this.connections) if (l !== except && l.ready) l.send(m); },
    // Only who is near sees and hears it
    fx(d, except = null) {
        for (const l of this.connections) if (l !== except && l.ready && (!l.sees || l.sees.has(SpatialSyncDB.getChunkFromX(d.x)))) l.send({ t: 'fx', d });
    },

    // ---- a guest

    // The code in what someone typed or pasted, which may be the whole link
    codeIn(text) {
        const t = String(text).trim(), m = /lobby=([^&#\s]*)/.exec(t), code = (m ? m[1] : t).toUpperCase().replace(/[\s-]/g, '');
        return Room.valid(code) ? code : '';
    },
    join(text) {
        const code = this.codeIn(text);
        if (!code) { this.setStatus(text ? 'That is no room code. It has five letters or numbers. Ask for a new invite.' : 'Type the code of the room first.', true); return; }
        if (Game.running || this._loading) return;
        if (this.room) this.room.close();
        this.isHost = false;
        this.isClient = true;
        this.code = code;
        this.setStatus('Connecting...');
        const room = this.room = new Room(code, Menu.set.name, {
            join: link => { this.host = link; this.setStatus('Connected. Waiting for the world...'); try { sessionStorage.icefishingRoom = code; } catch { } },
            leave: () => { this.host = null; this.waiting = true; this._later = {}; this._takes.clear(); Save.guest(); this.setStatus('The connection is lost. Trying again...', true); Menu.write(); },
            message: (link, m) => { if (this.room === room) this.follow(m); },
            state: text => { this.setStatus(text, this.waiting); Menu.write(); },
            ended: text => this.over(text)
        });
    },
    // No way back into that world from here
    over(text) {
        Save.guest();
        try { delete sessionStorage.icefishingRoom; } catch { }
        this.room?.close();
        this.room = this.host = null;
        this.setStatus(text, true);
        if (Game.running) { this.waiting = true; Menu.show('gone'); } else { this.isClient = false; Menu.write(); }
    },
    // Before the game has begun
    cancel() { if (!Game.running && !this._loading) { this.room?.close(); this.room = this.host = null; this.code = ''; this.isClient = false; try { delete sessionStorage.icefishingRoom; } catch { } } },
    // Out of the room, as one wants it
    quit() {
        if (!this.room) return;
        if (this.isHost) this.room.tell({ t: 'bye' }); else { this.sendToHost({ t: 'bye' }); try { delete sessionStorage.icefishingRoom; } catch { } }
    },

    follow(m) {
        if (m.t === 'no') { this.over(m.why); return; }
        if (m.t === 'bye') { this.over('The host has ended the game.'); return; }
        if (m.t === 'init') {
            this._later = {}; this._takes.clear();
            this.waiting = true;
            this.myId = m.pid;
            // The same world as before the line broke: only the news is missing
            if (Game.running && m.world === Game.world) { this.ready(); return; }
            // Through the gate into the next world: what one has comes along
            const along = Game.running && m.plus > World.plus ? { seats: Save.seats().map(s => ({ ...s, dead: true })) } : null;
            World.seed = m.seed; World.plus = Math.round(Guard.num(m.plus, 0, 99));
            if (this._loading) { Game.world = m.world; return; }
            Game.world = m.world;
            Menu.hide();
            this.setStatus('Building the world...');
            const has = along || Save.guestRead(m.seed);
            if (along) Menu.set.players = Seats.list.length;
            if (Game.canvas) Game.startNewGame(has); else { this._loading = true; Game.init(has, () => { this._loading = false; }); }
            return;
        }
        if (!Game.running) return;
        if (m.t === 'snapshot') {
            Seats.each(() => { Game.closeMenus(); });
            SpatialSyncDB.restore(m.collections);
            for (let i = SpatialSyncDB.players.length - 1; i >= 0; i--) if (!Seats.mine(SpatialSyncDB.players[i].id)) SpatialSyncDB.players.splice(i, 1);
            for (const p of m.players) Object.assign(SpatialSyncDB.player(p.id), p);
            Voxels.redo();
            Survival.setClock(m.time, true);
            // Who is new here begins where the others live
            Seats.each(s => { if (s.fresh) { s.fresh = false; Story.place(s.i); } });
            // The vehicle one sat on is another object now, and one may have slid off it
            Seats.each(() => { if (Player.ride) { const v = World.vehicles.byId(Player.ride.id); Player.ride = null; Player.state = 'idle'; if (v) Vehicles.enter(v); } });
            this.waiting = false;
            this.setStatus('');
            Menu.write();
        } else if (m.t === 'sync') SpatialSyncDB.applyPatches(m.p);
        else if (m.t === 'time') Survival.setClock(m.time);
        else if (m.t === 'message') World.show(m.text, m.time, m.x ?? null);
        else if (m.t === 'fx') Effects.play(m.d);
        else if (m.t === 'look') m.looks.forEach((v, i) => { if (Seats.list[i]) Seats.list[i].look = v; });
        else if (m.t === 'took') { const then = this._takes.get(m.id); this._takes.delete(m.id); if (then) Seats.with(then.seat, () => { if (m.ok) then.f(); else Game.showMessage('Someone was faster.', 1.5); }); }
    },

    sendToHost(m) { if (this.isClient) this.host?.send(m); },
    // A guest has built its world and needs what happened since
    ready() { this.sendToHost({ t: 'ready' }); },

    // What a guest changed goes out together and not one by one
    _later: {},
    later(name, id, prop, value, old) {
        const o = (this._later[name] ||= {})[id] ||= {};
        if (Guard.delta(name, prop)) { o[prop] ||= { by: 0 }; o[prop].by += value - (old || 0); } else o[prop] = value;
    },
    act(m) { this.flush(); this.sendToHost(m); },
    flush() {
        const p = [];
        for (const name in this._later) for (const id in this._later[name]) p.push([name, id, this._later[name][id]]);
        this._later = {};
        if (p.length) this.sendToHost({ t: 'patch', p });
    },

    // Something only one can have. A guest asks the host who was first.
    _takes: new Map(),
    take(col, e, f) {
        if (!this.isClient) { if (col.remove(e)) f(); return; }
        if (!col.byId(e.id) || this._takes.has(e.id)) return;
        this._takes.set(e.id, { f, seat: Seats.cur });
        this.act({ t: 'take', c: col.kind, id: e.id });
        SpatialSyncDB._isApplyingPatch = true;
        col.remove(e);
        SpatialSyncDB._isApplyingPatch = false;
    },

    // After each picture
    tick(now) {
        if (!this.online || now - (this._sent || 0) < this.EVERY) return;
        this._sent = now;
        if (this.isHost) { SpatialSyncDB.compileAndBroadcastPatches(); return; }
        if (this.waiting) return;
        this.flush();
        this.report(now);
    },
    report(now = performance.now(), always = false) {
        const players = Seats.list.map(s => Seats.with(s, () => Player.shown())), text = JSON.stringify(players);
        // Who stands still has nothing to tell
        if (!always && text === this._told && now - this._toldAt < 1000) return;
        this._told = text; this._toldAt = now;
        this.sendToHost({ t: 'input', players });
    }
};
