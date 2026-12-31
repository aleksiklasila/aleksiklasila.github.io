// network.js — Play with others over the net. One hosts the world.
const Network = {
    peer: null,
    connections: [],
    hostConnection: null,
    isHost: false,
    isClient: false,
    myId: null,
    lobbyId: null,
    statusEl: null,
    tickWorker: null,
    tickInterval: 1000 / 60,

    // Background worker as a blob URL to tick game when tabbed out
    initWorker() {
        const workerCode = `
            let timerId;
            self.onmessage = function(e) {
                if (e.data.command === 'start') {
                    const interval = e.data.interval || 1000/60;
                    if (timerId) clearInterval(timerId);
                    timerId = setInterval(() => self.postMessage('tick'), interval);
                } else if (e.data.command === 'stop') {
                    clearInterval(timerId);
                    timerId = null;
                }
            };
        `;
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        this.tickWorker = new Worker(URL.createObjectURL(blob));
        this.tickWorker.onmessage = () => {
            // Trigger game loop directly when receiving worker tick
            if (Game.running && this.isHost) Game.loop(performance.now(), true);
        };
    },

    startWorker() {
        if (!this.tickWorker) this.initWorker();
        this.tickWorker.postMessage({ command: 'start', interval: this.tickInterval });
    },

    stopWorker() {
        if (this.tickWorker) {
            this.tickWorker.postMessage({ command: 'stop' });
        }
    },

    setStatus(msg) {
        if (!this.statusEl) this.statusEl = document.getElementById('network-status');
        if (this.statusEl) this.statusEl.innerText = msg;
        console.log("Network:", msg);
    },

    startSolo(saved = null) {
        this.isHost = true;
        this.isClient = false;
        this.myId = 'solo';
        Game.init(saved);
    },

    autoJoin() {
        const urlParams = new URLSearchParams(window.location.search);
        const lobbyParam = urlParams.get('lobby');
        if (lobbyParam) {
            document.getElementById('join-id').value = lobbyParam;
            this.joinGame(lobbyParam);
        }
    },

    // Peers come from a script of another site, which may be missing
    missing() {
        if (typeof Peer !== 'undefined') return false;
        this.setStatus('Online play is not available: PeerJS did not load.');
        return true;
    },

    hostGame() {
        if (this.missing()) return;
        this.setStatus("Initializing Host...");
        this.peer = new Peer({
            debug: 2
        });

        this.peer.on('open', (id) => {
            this.myId = id;
            this.lobbyId = id;
            this.isHost = true;
            this.isClient = false;
            this.setStatus(`Lobby ID: ${id} (Share this!)`);
            Menu.lobby = id;
            Menu.open = null;

            // modify URL without reloading
            const url = new URL(window.location);
            url.searchParams.set('lobby', id);
            window.history.pushState({}, '', url);

            Game.init();
        });

        this.peer.on('connection', (conn) => {
            this.setStatus(`Client connecting: ${conn.peer}`);

            conn.on('open', () => {
                this.connections.push(conn);
                this.setStatus(`Client joined: ${conn.peer}`);
                if (Game.running) World.tell('Someone joined the game.', 3);
                conn.on('data', data => this.handleClientData(conn, data));
                if (Game.running) conn.send({ type: 'global', event: 'init', data: { seed: World.seed } });
            });

            conn.on('close', () => {
                this.setStatus(`Client left: ${conn.peer}`);
                this.connections = this.connections.filter(c => c.peer !== conn.peer);
                SpatialSyncDB.removePlayer(conn.peer);
            });
        });

        this.peer.on('error', (err) => {
            this.setStatus("Host Error: " + err.type);
            console.error(err);
        });
    },

    joinGame(lobbyParamsId = null) {
        if (this.missing()) return;
        const joinId = lobbyParamsId || document.getElementById('join-id').value.trim();
        if (!joinId) {
            this.setStatus("Please enter a Lobby ID.");
            return;
        }

        this.setStatus("Connecting to Host...");
        this.peer = new Peer({
            debug: 2
        });

        this.peer.on('open', (id) => {
            this.myId = id;
            this.isHost = false;
            this.isClient = true;

            this.hostConnection = this.peer.connect(joinId, {
                reliable: true // What is added, changed and removed has to come in that order
            });

            this.hostConnection.on('open', () => {
                this.setStatus("Connected to Host! Waiting for map...");
                // Game.init() is now called when we receive the 'init' global event

                this.hostConnection.on('data', (data) => {
                    this.handleHostData(data);
                });
            });

            this.hostConnection.on('close', () => {
                this.setStatus("Disconnected from Host.");
                if (Game.running) {
                    Seats.each(() => Game.showMessage('The host has left. Reload the page to play again.', 600));
                }
            });

            this.hostConnection.on('error', (err) => {
                this.setStatus("Connection Error.");
                console.error(err);
            });
        });

        this.peer.on('error', (err) => {
            this.setStatus("Join Error: " + err.type);
            console.error(err);
        });
    },

    broadcastState(patches) {
        for (const conn of this.connections) {
            if (patches[conn.peer]?.length) conn.send({ type: 'sync', patches: patches[conn.peer] });
        }
    },

    broadcastGlobal(eventName, data, except = null) {
        if (!this.isHost) return;
        for (const conn of this.connections) if (conn !== except) conn.send({ type: 'global', event: eventName, data });
    },

    sendToHost(data) {
        if (this.isClient && this.hostConnection?.open) this.hostConnection.send(data);
    },

    // What a client changed goes out once for each picture and not one by one
    _later: {},
    later(name, id, prop, value) {
        ((this._later[name] ||= {})[id] ||= {})[prop] = value;
    },
    act(data) {
        this.flush();
        this.sendToHost({ type: 'action', ...data });
    },
    flush() {
        const patches = [];
        for (const name in this._later) for (const id in this._later[name]) patches.push([name, id, this._later[name][id]]);
        this._later = {};
        if (patches.length) this.sendToHost({ type: 'action', actionType: 'patch', patches });
    },

    // A client has built its world and needs what happened since
    ready() {
        this.sendToHost({ type: 'ready' });
    },

    handleClientData(conn, data) {
        if (!this.isHost) return;
        if (data.type === 'input') SpatialSyncDB.updateRemotePlayer(conn.peer, data.players);
        else if (data.type === 'action') SpatialSyncDB.handleClientAction(conn.peer, data);
        else if (data.type === 'event') World.hear(data.event, data.data, conn);
        else if (data.type === 'ready') {
            conn.send({ type: 'global', event: 'snapshot', data: { collections: SpatialSyncDB.snapshot(), players: SpatialSyncDB.players.filter(p => p.id.split(':')[0] !== conn.peer).map(p => SpatialSyncDB.plain(p)), time: Survival.clock() } });
            conn.ready = true;
        }
    },

    handleHostData(data) {
        if (!this.isClient) return;
        if (data.type === 'sync') { if (Game.running) SpatialSyncDB.applyPatches(data.patches); return; }
        if (data.type !== 'global') return;
        const d = data.data;
        if (data.event === 'init') {
            World.seed = d.seed;
            Menu.open = null;
            if (Game.canvas) Game.startNewGame(); else Game.init();
        } else if (data.event === 'snapshot') {
            SpatialSyncDB.restore(d.collections);
            for (const p of d.players) Object.assign(SpatialSyncDB.player(p.id), p);
            Voxels.redo();
            Survival.setClock(d.time);
        } else if (data.event === 'time') Survival.setClock(d);
        else if (data.event === 'message') Seats.each(() => Game.showMessage(d.text, d.time));
        else if (data.event === 'fx') Effects.play(d);
    }
};
