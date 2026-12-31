// repair_shop.js — Repairs items for money. The anvil is the same for materials.
const RepairBase = {
    isOpen: false,
    repairSlot: null, // The item currently placed in the repair slot
    ui: { x: 0, y: 0, w: 0, h: 0, repairSlotBounds: null, repairButtonBounds: null },

    init() {
        this.isOpen = false;
        this.repairSlot = null;
    },
    open(x) {
        this.at = x;
        this.isOpen = Inventory.isOpen = true;
        Seats.cur.focus = null;
        Game.showMessage(this.welcome, 1.5);
    },
    close() {
        this.isOpen = false;
        if (this.repairSlot) Inventory.give(this.repairSlot);
        this.repairSlot = null;
    },
    slots() {
        const b = this.ui.repairSlotBounds || { x: -99, y: -99, w: 48 }, me = this;
        return [{ key: 'repair', x: b.x, y: b.y, s: b.w, get: () => me.repairSlot, set: v => { me.repairSlot = v; } }];
    },
    handleMouseDown(x, y, w, h, shift, ctrl, button) {
        if (UIMenu.inside(this.ui.repairButtonBounds, x, y)) { this.repairItem(); return true; }
        return Slots.down(this.slots(), x, y, shift, ctrl, button) || UIMenu.inside(this.ui, x, y);
    },
    handleMouseUp(x, y) { return Slots.up(this.slots(), x, y); },
    spots() {
        const out = Slots.spots(this.slots());
        if (this.ui.repairButtonBounds) out.push(UIMenu.spot('repairbtn', this.ui.repairButtonBounds));
        return out;
    },

    repairItem() {
        const item = this.repairSlot;
        if (!item || !item.maxDurability || item.durability >= item.maxDurability) return;
        const cost = this.cost(item);
        if (!Inventory.payCost(cost)) { Game.showMessage(`Not enough! Need ${this.words(cost)}.`, 2); return; }
        item.durability = item.maxDurability;
        this.used();
        Sound.play('build', Player.x);
        Game.showMessage(`Repaired ${item.name} for ${this.words(cost)}!`, 2);
    },
    words(cost) { return Object.keys(cost).map(k => k === 'money' ? `$${cost[k]}` : `${cost[k]} ${k === 'firewood' ? 'Wood' : 'Rock'}`).join(' + '); },
    used() { },

    render(ctx, canvasW, canvasH) {
        if (!this.isOpen) return;
        const bounds = UIMenu.renderMenuBase(ctx, canvasW, canvasH, this.title, this);
        ctx.fillStyle = '#b8c8d8'; ctx.font = '13px monospace';
        this.help.forEach((l, i) => ctx.fillText(l, bounds.x + 20, bounds.y + 70 + i * 20));
        const panel = UIMenu.renderRightPanel(ctx, bounds, 'Repair Tool:', '(Drag item here)');
        const b = this.ui.repairSlotBounds = UIMenu.renderActionSlot(ctx, panel, 48), item = this.repairSlot;
        this.ui.repairButtonBounds = null;
        if (!item) return;
        Inventory.renderItemIcon(ctx, item, b.x + 8, b.y + 8, b.w - 16);
        ctx.textAlign = 'center';
        if (item.maxDurability && item.durability < item.maxDurability) {
            const cost = this.cost(item), can = Inventory.canAfford(cost);
            ctx.fillStyle = can ? '#a3d2ca' : '#ff7b54'; ctx.font = '10px monospace';
            ctx.fillText(this.words(cost), b.x + b.w / 2, b.y + b.h + 14);
            ctx.textAlign = 'left';
            this.ui.repairButtonBounds = UIMenu.renderActionButton(ctx, panel, b.y, b.h, 'REPAIR', can ? '#336633' : '#663333');
        } else {
            ctx.fillStyle = '#888'; ctx.font = '12px monospace';
            ctx.fillText(item.maxDurability ? 'Fully repaired' : 'Cannot repair', b.x + b.w / 2, b.y + b.h + 36);
        }
        ctx.textAlign = 'left';
    }
};
let RepairShop = Object.assign(Object.create(RepairBase), {
    title: 'REPAIR STATION',
    welcome: 'Welcome to the Repair Station!',
    help: ['Put in a worn tool, weapon or', 'piece of clothing.', '', 'It costs a quarter of a new one.'],
    ui: structuredClone(RepairBase.ui),
    cost(item) { return { money: Math.max(1, Math.floor((item.cost?.money || 0) / 4)) }; }
});
