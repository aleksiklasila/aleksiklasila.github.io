// save.js — Keeps the game in the browser: at each dawn, when pausing and when leaving
const Save = {
    KEY: 'icefishing.save',
    VERSION: 1,
    others: [], // Those who played before and do not now

    // Only what is one's own: a world of someone else is saved there
    can() { return Game.running && !Network.isClient && !Seats.list.every(s => s.gameOver); },

    write() {
        if (!this.can()) return false;
        try {
            const world = SpatialSyncDB.snapshot();
            // Monsters come again by themselves
            world.npcs = world.npcs.filter(n => n.type === 'polar_bear');
            for (const v of world.vehicles) v.riders = [];
            const seats = Seats.list.map(s => ({
                x: s.player.x, y: s.player.y, under: s.player.under && !s.player.isDead, stats: s.player.stats, dead: s.player.isDead,
                bag: s.Inventory.bag, hotbar: s.Inventory.hotbar, second: s.Inventory.secondHand, cloth: s.Inventory.clothing, drag: s.Inventory.dragItem
            })).concat(this.others);
            localStorage.setItem(this.KEY, JSON.stringify({ v: this.VERSION, seed: World.seed, clock: Survival.clock(), world, seats }));
            return true;
        } catch (e) { console.warn('Could not save', e); return false; }
    },
    read() {
        try { const d = JSON.parse(localStorage.getItem(this.KEY)); return d?.v === this.VERSION ? d : null; } catch { return null; }
    },
    clear() { try { localStorage.removeItem(this.KEY); } catch { } },

    // After the same world was made from its seed again
    restore(d) {
        SpatialSyncDB.restore(d.world);
        Voxels.redo();
        World.digsDone = World.digs.length;
        Survival.setClock(d.clock);
    },
    // What each one had. Someone new gets what everyone starts with.
    seat(d) {
        Inventory.init();
        Object.assign(Inventory, { bag: d.bag, hotbar: d.hotbar, secondHand: d.second, clothing: d.cloth });
        if (d.drag) Inventory.give(d.drag);
        if (d.dead) return;
        Object.assign(Player, { x: d.x, y: d.y, under: d.under, stats: d.stats, grounded: !d.under });
    }
};
