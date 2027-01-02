// shop.js — Handles the Shop Interface where players can buy and sell items
let Shop = {
    isOpen: false,
    at: null,          // Where the building stands
    kind: 'shop',

    // What is sold where: [item, how many each day]
    KINDS: {
        shop: { title: 'FISHING SHOP', pays: 0.75, items: [['ice_drill', 1], ['fishing_rod', 1], ['scoop', 1], ['bait', 20], ['axe', 1], ['pickaxe', 1], ['hammer', 1], ['anvil', 1], ['flint_steel', 1], ['tent', 1], ['firewood', 20], ['raw_fish', 3], ['cooked_fish', 4], ['raw_fish_large', 2], ['cooked_fish_large', 2], ['torch', 4], ['shovel', 1], ['shotgun', 1]] },
        outfitter: { title: 'OUTFITTER', pays: 0.75, items: [['hide', 2], ['coat', 1], ['bandage', 8], ['sword', 1], ['shotgun', 2], ['tent', 2], ['torch', 5], ['smoked_fish', 5], ['iron', 6], ['rock', 20]] },
        m_store: { title: 'MINE STORE', pays: 0.75, items: [['bait', 20], ['bandage', 6], ['fuel', 3], ['firewood', 15], ['cooked_fish', 4], ['torch', 5], ['iron', 6], ['ice_drill', 1], ['fishing_rod', 1], ['scoop', 1], ['axe', 1], ['pickaxe', 1], ['shovel', 1], ['hammer', 1], ['flint_steel', 1], ['sword', 1], ['shotgun', 1], ['coat', 1], ['tent', 1]] },
        trader: { title: 'TRADING POST', pays: 1, items: [['bait', 20], ['bandage', 5], ['fuel', 5], ['firewood', 20], ['cooked_fish_large', 3], ['torch', 4], ['iron', 10], ['ice_drill', 1], ['fishing_rod', 1], ['pickaxe', 1], ['sword', 1], ['coat', 1], ['flint_steel', 1], ['tent', 1]] }
    },
    // How many are left is the same for everyone: World.stock, one for each shop
    make() {
        const add = (key, kind) => { const e = { id: 'st_' + key, kind }; for (const [id, n] of this.KINDS[kind].items) e['c_' + id] = n; World.stock.push(e); };
        for (const kind in this.KINDS) if (kind !== 'trader') add(kind, kind);
        for (const b of World.buildings) if (Town.role(b) === 'trader') add('trader' + Math.round(b.x), 'trader');
    },
    // Each midnight, on the host
    restock() { for (const e of World.stock) for (const [id, n] of this.KINDS[e.kind].items) e['c_' + id] = n; },

    // The item stack currently placed in the sell slot
    sellSlot: null,

    // UI bounds for click detection
    ui: { x: 0, y: 0, w: 0, h: 0, sellSlotBounds: null, sellButtonBounds: null, buyItemBounds: [] },

    init() {
        this.isOpen = false;
        this.sellSlot = null;
    },
    get saleItems() {
        const e = World.stock.byId('st_' + this.key);
        return this.KINDS[this.kind].items.map(([id]) => ({ id, get count() { return e['c_' + id]; }, set count(n) { e['c_' + id] = n; } }));
    },

    open(kind, x) {
        this.kind = kind;
        this.at = x;
        this.key = kind === 'trader' ? 'trader' + Math.round(x) : kind;
        this.isOpen = Inventory.isOpen = true;
        Seats.cur.focus = null;
        Game.showMessage(kind === 'trader' ? 'The trader pays full price.' : 'Welcome to the Shop!', 2);
    },

    close() {
        this.isOpen = false;
        if (this.sellSlot) Inventory.give(this.sellSlot);
        this.sellSlot = null;
    },

    // ---- buying

    price(id) { return Inventory.ITEMS[id].cost?.money || 0; },
    pay(index) {
        const s = this.saleItems[index], def = Inventory.ITEMS[s.id], cost = this.price(s.id);
        if (!s.count) { Game.showMessage('Sold out. Come back tomorrow.', 1.5); return false; }
        if (!Inventory.payCost({ money: cost })) { Game.showMessage(`Not enough money! Need $${cost}`, 1.5); return false; }
        s.count--;
        Game.showMessage(`Bought ${def.name} for $${cost}`, 1.5);
        Sound.play('coin');
        return true;
    },
    buy(index) {
        const item = Inventory.createItem(this.saleItems[index].id);
        if (!Inventory.hasRoom(item)) { Game.showMessage('Your bag is full!', 1.5); return; }
        if (this.pay(index)) Inventory.stow(item);
    },

    // ---- selling

    slots() {
        const b = this.ui.sellSlotBounds || { x: -99, y: -99, w: 48 }, shop = this;
        return [{ key: 'sell', x: b.x, y: b.y, s: b.w, get: () => shop.sellSlot, set: v => { shop.sellSlot = v; }, takes: item => !!item.cost?.money || 'Nobody buys that here.' }];
    },
    value(item) {
        const worn = item.maxDurability ? 0.3 + 0.7 * item.durability / item.maxDurability : 1;
        return Math.floor(Math.floor((item.cost?.money || 0) * this.KINDS[this.kind].pays) * worn) * item.count;
    },
    sellItem() {
        const item = this.sellSlot;
        if (!item) return;
        const v = this.value(item);
        if (v <= 0) { Game.showMessage('This item cannot be sold.', 2); return; }
        this.sellSlot = null;
        Inventory.addItem('money', v);
        Quests.note('earn', 'money', v);
        Sound.play('coin');
        Game.showMessage(`Sold ${item.count}x ${item.name} for $${v}`, 2);
    },

    handleMouseDown(x, y, w, h, shift, ctrl, button) {
        if (UIMenu.inside(this.ui.sellButtonBounds, x, y)) { this.sellItem(); return true; }
        if (Slots.down(this.slots(), x, y, shift, ctrl, button)) return true;
        const b = this.ui.buyItemBounds.find(b => UIMenu.inside(b, x, y));
        if (b && !Inventory.dragItem) {
            // A second button or a controller buys at once. With the mouse one may also drag.
            if (button === 2 || Seats.cur.pointer === 'pad') this.buy(b.index);
            else if (this.saleItems[b.index].count) { Inventory.dragItem = Inventory.createItem(this.saleItems[b.index].id); Inventory.dragSource = { type: 'shop_buy', index: b.index }; }
            return true;
        }
        return UIMenu.inside(this.ui, x, y);
    },
    handleMouseUp(x, y) {
        const src = Inventory.dragSource, b = this.ui.buyItemBounds.find(b => UIMenu.inside(b, x, y));
        if (src?.type === 'shop_buy' && b?.index === src.index) { Inventory.dragItem = Inventory.dragSource = null; this.buy(src.index); return true; }
        return Slots.up(this.slots(), x, y);
    },
    spots() {
        const out = this.ui.buyItemBounds.map((b, i) => UIMenu.spot('buy' + i, b, { buy: b.index, first: i === 0, sale: b.item }));
        out.push(...Slots.spots(this.slots()));
        if (this.ui.sellButtonBounds) out.push(UIMenu.spot('sellbtn', this.ui.sellButtonBounds));
        return out;
    },

    render(ctx, canvasW, canvasH) {
        if (!this.isOpen) return;
        const bounds = UIMenu.renderMenuBase(ctx, canvasW, canvasH, this.KINDS[this.kind].title, this);

        // Draw Items for Sale (Left side)
        this.ui.buyItemBounds = UIMenu.renderLeftGrid(ctx, bounds, 'Items for Sale:', this.saleItems, (c, s, i, sx, sy, size) => {
            const price = this.price(s.id), can = Inventory.hasItem('money', price);
            Inventory.renderItemIcon(c, { id: s.id }, sx + 6, sy + 6, size - 12);
            c.textAlign = 'center';
            if (!s.count) {
                c.fillStyle = 'rgba(10,16,30,0.75)'; c.fillRect(sx, sy, size, size);
                c.fillStyle = '#aaa'; c.font = 'bold 12px monospace'; c.fillText('SOLD', sx + size / 2, sy + size / 2 + 4);
            } else {
                if (!can) { c.fillStyle = 'rgba(255,0,0,0.3)'; c.fillRect(sx, sy, size, size); }
                c.font = UIMenu.font(10);
                if (s.count > 1) { c.fillStyle = '#cde'; c.fillText('x' + s.count, sx + size - 11, sy + 12); }
                c.fillStyle = can ? '#ffaa44' : '#ff4444'; c.fillText(`$${price}`, sx + size / 2, sy + size + 12);
            }
            c.textAlign = 'left';
        });

        // Draw Sell Area (Right side)
        const panel = UIMenu.renderRightPanel(ctx, bounds, 'Sell Items:', '(Drag item here)');
        const b = this.ui.sellSlotBounds = UIMenu.renderActionSlot(ctx, panel, 48);
        this.ui.sellButtonBounds = null;
        if (!this.sellSlot) return;
        Inventory.renderItemIcon(ctx, this.sellSlot, b.x + 8, b.y + 8, b.w - 16);
        ctx.fillStyle = '#44ff44'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        ctx.fillText(`+ $${this.value(this.sellSlot)}`, b.x + b.w / 2, b.y + b.h + 15);
        ctx.textAlign = 'left';
        this.ui.sellButtonBounds = UIMenu.renderActionButton(ctx, panel, b.y, b.h, 'SELL', '#aa3333');
    }
};
