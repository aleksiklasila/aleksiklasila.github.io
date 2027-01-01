// smooth.js — News of who moves elsewhere comes some times a second. Between
// them each glides from where it was seen to where it is said to be.
const Smooth = {
    // Where to draw it
    x(e) { return e._x ?? e.x; },
    y(e) { return e._y ?? e.y; },

    update(now) {
        if (!Network.online) { if (this.on) { this.on = false; this.all(e => { e._x = e._y = undefined; }); } return; }
        this.on = true;
        this.all((e, name) => { if (this.remote(e, name)) this.step(e, now); else if (e._x !== undefined) e._x = e._y = e._nx = undefined; });
    },
    all(f) {
        for (const p of SpatialSyncDB.players) f(p, 'players');
        for (const v of World.vehicles) f(v, 'vehicles');
        for (const n of NPCs.entities) f(n, 'npcs');
    },
    // Whether it is moved on another machine
    remote(e, name) {
        if (name === 'players') return !Seats.mine(e.id);
        if (name === 'vehicles') return e.riders.length ? !Seats.mine(e.riders[0]) : Network.isClient;
        return Network.isClient;
    },

    step(e, now) {
        if (e._nx === undefined || Math.abs(e.x - e._nx) + Math.abs(e.y - e._ny) > 260) { e._x = e._nx = e._fx = e.x; e._y = e._ny = e._fy = e.y; e._nt = now; e._len = 70; return; }
        if (e.x !== e._nx || e.y !== e._ny) {
            const gap = now - e._nt;
            // After a rest it starts at once
            e._len = gap > 220 ? 80 : Math.max(45, gap) * 1.15;
            e._fx = e._x; e._fy = e._y; e._nx = e.x; e._ny = e.y; e._nt = now;
        }
        const k = Math.min(1, (now - e._nt) / e._len);
        e._x = e._fx + (e._nx - e._fx) * k; e._y = e._fy + (e._ny - e._fy) * k;
    }
};
