// spatial_db.js — Everything in the world that can change, in collections that
// know where things are and that tell other players about each change.
//
// A collection is used like an array: length, [i], for..of, push, splice. It
// also has near(x0, x1) for what lies between, and remove(entity).
// What an entity keeps under a name that starts with _ is not sent.
const SpatialSyncDB = {
    CHUNK_SIZE: 800,       // 20 tiles wide
    collections: {},       // name -> collection
    rawCollections: {},    // name -> { id: entity }
    players: null,         // Everyone who plays, on each screen
    dirtyPatches: {},      // What changed: collection -> entityId -> prop -> val
    dirtyFrom: {},         // Which client changed it, who then needs no news of it
    MOVING: { npcs: 1, players: 1, vehicles: 1 }, // These are not kept by place
    _isApplyingPatch: false, // What is set now came from outside
    _from: null,

    generateId() {
        return Math.random().toString(36).slice(2, 11);
    },

    reset() {
        this.collections = {};
        this.rawCollections = {};
        this.dirtyPatches = {};
        this.dirtyFrom = {};
        this.players = this.createCollection('players', []);
    },
    initAsHost() { this.reset(); },
    initAsClient() { this.reset(); },

    createCollection(name, initialData = []) {
        const db = this, raw = {}, arr = [], byId = new Map(), add = Array.prototype.push, cut = Array.prototype.splice;
        const buckets = this.MOVING[name] ? null : new Map();
        this.rawCollections[name] = raw;
        this.dirtyPatches[name] = {};
        this.dirtyFrom[name] = {};

        const place = x => Math.floor((x || 0) / this.CHUNK_SIZE);
        const put = e => {
            if (!buckets) return;
            const k = place(e.x);
            e._at = k;
            const b = buckets.get(k);
            if (b) b.push(e); else buckets.set(k, [e]);
        };
        const lift = e => {
            const b = buckets && buckets.get(e._at);
            const i = b ? b.indexOf(e) : -1;
            if (i >= 0) b.splice(i, 1);
        };
        const wrap = entity => {
            const proxy = new Proxy(entity, {
                set(target, prop, value) {
                    if (target[prop] === value) return true;
                    if (typeof prop === 'string' && prop[0] === '_') { target[prop] = value; return true; }
                    if (prop === 'x' && buckets && place(value) !== target._at) { lift(proxy); target.x = value; put(proxy); } else target[prop] = value;
                    db._changed(name, target.id, prop, value);
                    return true;
                }
            });
            return proxy;
        };

        const api = {
            push(entity) {
                if (!entity.id) entity.id = db.generateId();
                raw[entity.id] = entity;
                const proxy = wrap(entity);
                add.call(arr, proxy);
                byId.set(entity.id, proxy);
                put(proxy);
                if (Network.isHost) db._markDirty(name, entity.id, '__add', entity);
                else if (!db._isApplyingPatch) Network.act({ actionType: 'add', collection: name, entity: db.plain(entity) });
                return proxy;
            },
            splice(start, count) {
                const gone = cut.call(arr, start, count);
                for (const e of gone) {
                    delete raw[e.id];
                    byId.delete(e.id);
                    lift(e);
                    if (Network.isHost) db._markDirty(name, e.id, '__remove', true);
                    else if (!db._isApplyingPatch) Network.act({ actionType: 'remove', collection: name, id: e.id });
                }
                return gone;
            },
            remove(e) {
                const i = arr.indexOf(e);
                if (i >= 0) api.splice(i, 1);
                return i >= 0;
            },
            byId(id) {
                return byId.get(id);
            },
            near(x0, x1) {
                if (!buckets) return arr.filter(e => e.x >= x0 && e.x <= x1);
                const out = [];
                for (let k = place(x0); k <= place(x1); k++) {
                    const b = buckets.get(k);
                    if (b) for (const e of b) if (e.x >= x0 && e.x <= x1) out.push(e);
                }
                return out;
            },
            // All of it new, as when a saved game is loaded
            fill(list) {
                arr.length = 0;
                buckets?.clear();
                byId.clear();
                for (const id in raw) delete raw[id];
                for (const entity of list) { raw[entity.id] = entity; const p = wrap(entity); add.call(arr, p); byId.set(entity.id, p); put(p); }
            }
        };

        // An ordinary array to read from, as that is what happens the most
        for (const k in api) Object.defineProperty(arr, k, { value: api[k] });
        const collection = arr;
        this.collections[name] = collection;
        this._isApplyingPatch = true;
        for (const e of initialData) api.push(e);
        this._isApplyingPatch = false;
        return collection;
    },

    // Without what is only for here
    plain(entity) {
        const o = {};
        for (const k in entity) if (k[0] !== '_') o[k] = entity[k];
        return o;
    },

    snapshot() {
        const out = {};
        for (const name in this.rawCollections) if (name !== 'players') out[name] = Object.values(this.rawCollections[name]).map(this.plain);
        return out;
    },
    restore(all) {
        for (const name in all) if (this.collections[name]) this.collections[name].fill(all[name]);
    },

    _changed(name, id, prop, value) {
        if (Network.isHost) this._markDirty(name, id, prop, value);
        else if (!this._isApplyingPatch) Network.later(name, id, prop, value);
    },

    _markDirty(collection, id, prop, value) {
        if (!Network.connections.length) return; // Nobody to tell
        const from = this.dirtyFrom[collection], patches = this.dirtyPatches[collection];
        from[id] = !patches[id] || from[id] === this._from ? this._from : null;
        (patches[id] ||= {})[prop] = value;
    },

    getChunkFromX(x) {
        return Math.floor(x / this.CHUNK_SIZE);
    },

    // What is new, for each client what is near one of its players
    compileAndBroadcastPatches() {
        if (!Network.isHost) return;
        if (!Network.connections.length) {
            for (const c in this.dirtyPatches) { this.dirtyPatches[c] = {}; this.dirtyFrom[c] = {}; }
            return;
        }

        const payloads = {};
        for (const conn of Network.connections) {
            const list = payloads[conn.peer] = [];
            const chunks = new Set();
            for (const p of this.players) {
                if (p.id.split(':')[0] !== conn.peer) continue;
                const c = this.getChunkFromX(p.x || 0);
                for (let k = -3; k <= 3; k++) chunks.add(c + k);
            }
            // Changes far away were not sent. Who comes there gets all of it.
            if (conn.ready) {
                const fresh = [...chunks].filter(k => !conn.chunks?.has(k));
                for (const k of fresh) {
                    for (const name in this.collections) {
                        if (name === 'players') continue;
                        for (const e of this.collections[name].near(k * this.CHUNK_SIZE, (k + 1) * this.CHUNK_SIZE - .001)) list.push([name, e.id, { __add: this.plain(e) }]);
                    }
                }
                conn.chunks = chunks;
            }
            conn.sees = chunks;
        }

        for (const name in this.dirtyPatches) {
            for (const id in this.dirtyPatches[name]) {
                const patch = this.dirtyPatches[name][id];
                const entity = this.rawCollections[name][id];
                if (patch.__add) patch.__add = this.plain(patch.__add);
                const always = !entity || entity.x === undefined || patch.__add || name === 'players';
                for (const conn of Network.connections) {
                    if (this.dirtyFrom[name][id] === conn.peer) continue;
                    if (always || conn.sees.has(this.getChunkFromX(entity.x))) payloads[conn.peer].push([name, id, patch]);
                }
            }
            this.dirtyPatches[name] = {};
            this.dirtyFrom[name] = {};
        }
        Network.broadcastState(payloads);
    },

    applyPatches(patches) {
        this._isApplyingPatch = true;
        for (const [name, id, changes] of patches) {
            const col = this.collections[name];
            if (!col) continue;
            const e = col.byId(id);
            if (changes.__remove) {
                if (e) col.remove(e);
                continue;
            }
            const { __add: whole, ...rest } = changes;
            if (whole && !e) col.push({ ...whole, ...rest });
            else if (e) { if (whole) Object.assign(e, whole); Object.assign(e, rest); }
            else if (name !== 'players' ? rest.kind && rest.x !== undefined : rest.x !== undefined) col.push({ id, ...rest });
        }
        this._isApplyingPatch = false;
    },

    // ---- who plays

    player(id) {
        return this.players.find(p => p.id === id) || this.players.push({ id, x: 0, y: 0, facing: 1, state: 'idle', animFrame: 0 });
    },
    removePlayer(id) {
        for (let i = this.players.length - 1; i >= 0; i--) if (this.players[i].id === id || this.players[i].id.startsWith(id + ':')) this.players.splice(i, 1);
    },
    updateRemotePlayer(clientId, list) {
        const ids = list.map((d, i) => i ? `${clientId}:${i}` : clientId);
        list.forEach((d, i) => { const p = this.player(ids[i]); p.color ??= (this.players.indexOf(p)) % 4; Object.assign(p, d, { id: ids[i], look: p.color }); });
        for (let i = this.players.length - 1; i >= 0; i--) {
            const id = this.players[i].id;
            if (id.startsWith(clientId + ':') && !ids.includes(id)) this.players.splice(i, 1);
        }
    },

    handleClientAction(clientId, data) {
        if (!Network.isHost) return;
        this._from = clientId;
        if (data.actionType === 'patch') {
            for (const [name, id, changes] of data.patches) {
                const e = this.collections[name]?.byId(id);
                if (e) Object.assign(e, changes);
            }
        } else {
            const col = this.collections[data.collection];
            if (col && data.actionType === 'remove') { const e = col.byId(data.id); if (e) col.remove(e); }
            else if (col && data.actionType === 'add' && !col.byId(data.entity.id)) col.push(data.entity);
        }
        this._from = null;
    }
};
