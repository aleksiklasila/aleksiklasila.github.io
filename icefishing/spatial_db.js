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
    EVERYWHERE: { players: 1, buildings: 1, dungeonStates: 1 }, // News of these also gets to who is far away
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
                    const old = target[prop];
                    if (old === value) return true;
                    if (typeof prop === 'string' && prop[0] === '_') { target[prop] = value; return true; }
                    if (prop === 'x' && buckets && place(value) !== target._at) { lift(proxy); target.x = value; put(proxy); } else target[prop] = value;
                    db._changed(name, target.id, prop, value, old);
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
                else if (!db._isApplyingPatch && name !== 'players') Network.act({ t: 'add', c: name, entity: db.plain(entity) });
                return proxy;
            },
            splice(start, count) {
                const gone = cut.call(arr, start, count);
                for (const e of gone) {
                    delete raw[e.id];
                    byId.delete(e.id);
                    lift(e);
                    if (Network.isHost) db._markDirty(name, e.id, '__remove', true);
                    else if (!db._isApplyingPatch && name !== 'players') Network.act({ t: 'remove', c: name, id: e.id });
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
        Object.defineProperty(arr, 'kind', { value: name });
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

    _changed(name, id, prop, value, old) {
        // What burns or is about to strike changes all the time: now and then is enough
        if (prop === 'fuel' && Math.floor(value) === Math.floor(old) || prop === 'wind' && value > 0 === old > 0) return;
        if (Network.isHost) this._markDirty(name, id, prop, value);
        else if (!this._isApplyingPatch && name !== 'players') Network.later(name, id, prop, value, old);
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

        // Who still builds the world gets all of it at once when that is done
        const links = Network.connections.filter(l => l.ready);
        for (const link of links) {
            const list = link.news = [], chunks = new Set(), mine = this.players.filter(p => p.id.split(':')[0] === link.pid);
            for (const p of mine) {
                const c = this.getChunkFromX(p.x || 0);
                for (let k = -3; k <= 3; k++) chunks.add(c + k);
            }
            // Changes far away were not sent. Who comes there gets all of it.
            for (const k of chunks) {
                if (link.sees?.has(k)) continue;
                for (const name in this.collections) {
                    if (name === 'players') continue;
                    for (const e of this.collections[name].near(k * this.CHUNK_SIZE, (k + 1) * this.CHUNK_SIZE - .001)) if (!this.drives(link.pid, name, e)) list.push([name, e.id, { __add: this.plain(e) }]);
                }
            }
            link.sees = chunks;
        }

        for (const name in this.dirtyPatches) {
            for (const id in this.dirtyPatches[name]) {
                const patch = this.dirtyPatches[name][id], entity = this.rawCollections[name][id], from = this.dirtyFrom[name][id];
                if (patch.__add) patch.__add = this.plain(patch.__add);
                if (this.MOVING[name]) for (const k of ['x', 'y', 'vx', 'vy']) if (k in patch) patch[k] = Math.round(patch[k] * (k[0] === 'v' ? 1 : 10)) / (k[0] === 'v' ? 1 : 10);
                const always = !entity || entity.x === undefined || patch.__add || this.EVERYWHERE[name];
                for (const link of links) {
                    if (from === link.pid) continue;
                    if (always || link.sees.has(this.getChunkFromX(entity.x))) link.news.push([name, id, patch]);
                }
            }
            this.dirtyPatches[name] = {};
            this.dirtyFrom[name] = {};
        }
        for (const link of links) Network.news(link, link.news);
    },
    // Whoever drives knows best where the vehicle is
    drives(pid, name, e) { return name === 'vehicles' && !!e.riders[0] && e.riders[0].split(':')[0] === pid; },

    applyPatches(patches) {
        this._isApplyingPatch = true;
        for (const [name, id, changes] of patches) {
            const col = this.collections[name];
            if (!col) continue;
            const e = col.byId(id);
            if (name === 'players' && Seats.mine(id)) continue;
            if (changes.__remove) {
                if (e) col.remove(e);
                continue;
            }
            const { __add: whole, ...rest } = changes;
            if (e && this.drives(Network.myId, name, e)) for (const o of [whole, rest]) if (o) for (const k of ['x', 'y', 'vx', 'vy', 'facing']) delete o[k];
            if (whole && !e) { col.push({ ...whole, ...rest }); if (name === 'fishingHoles') Voxels.drillHole(whole.x); }
            else if (e) { if (whole) Object.assign(e, whole); Object.assign(e, rest); }
            else if (name !== 'players' ? rest.kind && rest.x !== undefined : rest.x !== undefined) col.push({ id, ...rest });
        }
        this._isApplyingPatch = false;
    },

    // ---- who plays

    player(id) {
        return this.players.byId(id) || this.players.push({ id, x: 0, y: 0, facing: 1, state: 'idle', animFrame: 0 });
    },
    removePlayer(id) {
        for (let i = this.players.length - 1; i >= 0; i--) if (this.players[i].id === id || this.players[i].id.startsWith(id + ':')) this.players.splice(i, 1);
    },
    // What a guest tells about those at its screen
    updateRemotePlayer(pid, list) {
        if (!Array.isArray(list) || !list.length || list.length > Seats.MAX) return;
        const ids = list.map((d, i) => i ? `${pid}:${i}` : pid), looks = [];
        this._from = pid;
        list.forEach((d, i) => {
            const p = this.player(ids[i]), now = Guard.player(d);
            now.look = p._given ?? Seats.freeLook(ids[i]);
            p._given = now.look;
            looks.push(now.look);
            for (const k in now) if (p[k] !== now[k]) p[k] = now[k];
        });
        for (let i = this.players.length - 1; i >= 0; i--) {
            const id = this.players[i].id;
            if (id.startsWith(pid + ':') && !ids.includes(id)) this.players.splice(i, 1);
        }
        this._from = null;
        return looks;
    },

    // What a guest did. What can not be is taken back there.
    handleClientAction(link, m) {
        const col = m.c !== 'players' && Object.hasOwn(this.collections, m.c) ? this.collections[m.c] : null, e = col && typeof m.id === 'string' && col.byId(m.id), undo = (name, id, e) => link.send({ t: 'sync', p: [[name, id, e ? { __add: this.plain(e) } : { __remove: true }]] });
        if (!col && m.t !== 'patch') return;
        this._from = link.pid;
        if (m.t === 'patch' && Array.isArray(m.p)) {
            for (const [name, id, changes] of m.p.slice(0, 400).filter(Array.isArray)) {
                const e = name !== 'players' && Object.hasOwn(this.collections, name) && this.collections[name].byId(id);
                if (!e) continue;
                const now = Guard.patch(name, e, changes);
                for (const k in now) {
                    // The outcome of two who both take from it is news for both
                    this._from = Guard.delta(name, k) ? null : link.pid;
                    e[k] = now[k];
                }
            }
        } else if (m.t === 'add') {
            const now = Guard.entity(m.c, m.entity);
            if (now && !col.byId(now.id) && col.length < 20000) { col.push(now); if (m.c === 'fishingHoles') Voxels.drillHole(now.x); }
            else if (!now && Guard.id(m.entity?.id)) undo(m.c, m.entity.id);
        } else if (m.t === 'remove' && e) {
            if (Object.hasOwn(Guard.ADD, m.c) && !e.permanent || m.c === 'props' && e.kind === 'barrel') col.remove(e); else undo(m.c, m.id, e);
        } else if (m.t === 'take') {
            const ok = !!e && ['groundItems', 'torches', 'tents', 'people'].includes(m.c) && !e.permanent;
            if (ok) col.remove(e);
            link.send({ t: 'took', id: m.id, ok });
        }
        this._from = null;
    }
};
