// chest_ui.js — Shared UI for Chest and Tombstone inventory
let ChestUI = {
    isOpen: false,
    currentChest: null,  // reference to a chest, a tombstone or a vehicle with room for things
    isLocked: false,     // tombstone mode: can take but not place items
    isTombstone: false,

    COLS: 8,
    ROWS: 5,
    SLOT_SIZE: 52,
    GAP: 4,

    // UI bounds for click detection
    ui: { x: 0, y: 0, w: 0, h: 0 },

    // Two at the same chest would each put back what the other took
    user(c) { const me = Seats.idOf(Seats.cur); return c.id && SpatialSyncDB.players.find(p => p.busy === c.id && p.id !== me && !p.dead); },

    open(container, isTombstone = false, title = null) {
        const other = this.user(container);
        if (other) { Game.showMessage(`${other.name || 'Someone'} is looking into it.`, 1.5); return; }
        this.currentChest = container;
        this.isLocked = this.isTombstone = isTombstone;
        this.title = title || (isTombstone ? 'TOMBSTONE' : container.loot ? 'TREASURE' : 'CHEST');
        this.isOpen = Inventory.isOpen = true;
        Seats.cur.focus = null;
        if (container.loot && !container.opened) { container.opened = true; Quests.note('open', 'chest', 1); }
        Sound.play('door', container.x);
    },

    close() {
        const c = this.currentChest;
        this.isOpen = this.isLocked = this.isTombstone = false;
        this.currentChest = null;
        // An empty treasure chest is gone when one leaves it
        if (c?.loot && !c.inventory.some(i => i)) { World.chests.remove(c); World.fx('poof', c.x, c.y + 10); }
    },

    // Someone else may have taken it away
    gone() { const c = this.currentChest; return !!c && ![World.chests, World.tombstones, World.vehicles].some(l => l.byId(c.id) === c); },

    // Check if tombstone is empty and auto-destroy
    checkTombstoneEmpty() {
        if (!this.isTombstone || !this.currentChest || this.currentChest.inventory.some(item => item)) return;
        const c = this.currentChest;
        this.close();
        World.tombstones.remove(c);
        World.fx('poof', c.x, c.y + 10);
        Game.showMessage('The tombstone crumbles away.', 2);
    },

    getLayout(canvasW, canvasH) {
        const totalW = this.COLS * (this.SLOT_SIZE + this.GAP), totalH = this.ROWS * (this.SLOT_SIZE + this.GAP) + 30;
        return { startX: UIMenu.besideX(canvasW, totalW) + 8, startY: Seats.cur.tall ? UIMenu.above(canvasW, canvasH, totalH + 15) : canvasH - 100 - totalH - 15, totalW, totalH };
    },
    slots() {
        const { startX, startY } = this.getLayout(Seats.cur.uiW, Seats.cur.uiH), out = [], me = this, step = this.SLOT_SIZE + this.GAP;
        for (let i = 0; i < this.COLS * this.ROWS; i++) out.push({
            key: 'chest' + i, x: startX + (i % this.COLS) * step, y: startY + 30 + Math.floor(i / this.COLS) * step, s: this.SLOT_SIZE,
            get: () => me.currentChest?.inventory[i],
            // The whole list is new, so that other players get to know it
            set: v => { if (!me.currentChest) return; const inv = [...me.currentChest.inventory]; inv[i] = v; me.currentChest.inventory = inv; me.checkTombstoneEmpty(); },
            takes: () => me.isLocked ? 'Cannot place items in the tombstone!' : true
        });
        return out;
    },
    spots() { return Slots.spots(this.slots()).map((o, i) => ({ ...o, first: i === 0 })); },

    // All of it at once
    takeAll() {
        for (const s of this.slots()) {
            const item = s.get();
            if (!item) continue;
            const rest = Inventory.stow(item);
            if (rest) { s.set(rest); Game.showMessage('Your bag is full!', 1.5); return; }
            s.set(null);
            if (!this.isOpen) return;
        }
        Sound.play('tick');
        Game.closeMenus();
    },

    handleMouseDown(x, y, w, h, shift, ctrl, button) {
        if (!this.currentChest) return false;
        if (UIMenu.inside(this.ui.all, x, y)) { this.takeAll(); return true; }
        return Slots.down(this.slots(), x, y, shift, ctrl, button) || UIMenu.inside(this.ui, x, y);
    },
    handleMouseUp(x, y) {
        if (!this.currentChest) return false;
        if (Slots.up(this.slots(), x, y)) return true;
        if (UIMenu.inside(this.ui, x, y) && Inventory.dragSource?.type !== 'shop_buy') { Inventory.putBack(); return true; }
        return false;
    },

    render(ctx, canvasW, canvasH) {
        if (!this.isOpen || !this.currentChest) return;
        const { startX, startY, totalW, totalH } = this.getLayout(canvasW, canvasH), pad = 15, grave = this.isTombstone;
        Object.assign(this.ui, { x: startX - pad, y: startY - pad, w: totalW + pad * 2, h: totalH + pad * 2 });
        ctx.fillStyle = grave ? '#2a1a1a' : '#1a2a14';
        ctx.strokeStyle = grave ? '#884444' : '#4a8a3a';
        ctx.lineWidth = 2;
        ctx.fillRect(this.ui.x, this.ui.y, this.ui.w, this.ui.h);
        ctx.strokeRect(this.ui.x, this.ui.y, this.ui.w, this.ui.h);
        ctx.fillStyle = grave ? '#cc8888' : '#88cc88';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(this.title, startX, startY + 20);
        const b = this.ui.all = { x: startX + totalW - 134, y: startY - 2, w: 130, h: 27 };
        ctx.fillStyle = grave ? '#553030' : '#2f5526'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        ctx.fillText(Seats.cur.pointer === 'touch' ? 'TAKE ALL' : `TAKE ALL (${Controls.label(Seats.cur.pointer === 'pad' ? 'KeyB' : 'KeyF')})`, b.x + b.w / 2, b.y + 16);
        ctx.textAlign = 'left';
        for (const o of this.slots()) Slots.draw(ctx, o, grave ? 'rgba(50,30,30,0.8)' : 'rgba(40,50,30,0.8)', grave ? 'rgba(120,60,60,0.6)' : 'rgba(60,100,40,0.6)');
    }
};
