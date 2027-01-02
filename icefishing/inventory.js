// inventory.js — Inventory system with bag and hotbar
let Inventory = {
    BAG_SIZE: 24,
    HOTBAR_SIZE: 8,
    WIDTH: 512,        // with the slots at the side
    bag: [],
    hotbar: [],
    selectedSlot: 0,
    isOpen: false,
    dragItem: null,
    dragSource: null,  // { slot } it came from, or { type: 'shop_buy', index }
    secondHand: null,
    clothing: null,

    getLayout(canvasW, canvasH) {
        const slotSize = 52, gap = 4, bagCols = 8, bagRows = 3;
        const totalW = bagCols * (slotSize + gap), totalH = (bagRows + 1) * (slotSize + gap) + 60;
        const beside = ChestUI.isOpen ? ChestUI.COLS * (ChestUI.SLOT_SIZE + ChestUI.GAP) : Shop.isOpen || RepairShop.isOpen || Crafting.isOpen || Anvil.isOpen ? UIMenu.width : 0;
        const left = beside ? (canvasW - (this.WIDTH + 24 + beside)) / 2 : (canvasW - this.WIDTH) / 2;
        // In a narrow view what belongs to it is above it
        if (Seats.cur.tall) { const x = (canvasW - this.WIDTH) / 2; return { startX: x + this.WIDTH - totalW, startY: canvasH - 85 - totalH - 15 - (beside ? 0 : canvasH * 0.12), totalW, totalH, slotSize, gap, bagCols, bagRows, sideX: x }; }
        const startY = beside ? canvasH - 100 - totalH - 15 : Math.min(canvasH - 100 - totalH - 15, (canvasH - totalH) / 2);
        return { startX: left + this.WIDTH - totalW, startY, totalW, totalH, slotSize, gap, bagCols, bagRows, sideX: left };
    },

    ITEMS: {
        money: { id: 'money', name: 'Money', stackable: true, maxStack: 1000, usable: false, category: 'currency', cost: {} },
        ice_drill: { id: 'ice_drill', name: 'Ice Drill', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 100 }, maxDurability: 5 },
        fishing_rod: { id: 'fishing_rod', name: 'Fishing Rod', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 50 }, maxDurability: 10 },
        scoop: { id: 'scoop', name: 'Scoop', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 20 }, maxDurability: 10 },
        bait: { id: 'bait', name: 'Bait', stackable: true, maxStack: 20, usable: true, category: 'consumable', cost: { money: 5 } },
        axe: { id: 'axe', name: 'Axe', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 80 }, maxDurability: 20 },
        hammer: { id: 'hammer', name: 'Hammer', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 120 }, maxDurability: 50 },
        flint_steel: { id: 'flint_steel', name: 'Flint & Steel', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 30 }, maxDurability: 10 },
        tent: { id: 'tent', name: 'Tent', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 250 }, maxDurability: 5 },
        firewood: { id: 'firewood', name: 'Firewood', stackable: true, maxStack: 30, usable: true, category: 'resource', cost: { money: 7 } },
        raw_fish: { id: 'raw_fish', name: 'Raw Fish', stackable: true, maxStack: 10, usable: true, category: 'food', cost: { money: 10 } },
        cooked_fish: { id: 'cooked_fish', name: 'Cooked Fish', stackable: true, maxStack: 10, usable: true, category: 'food', cost: { money: 15 } },
        raw_fish_large: { id: 'raw_fish_large', name: 'Large Raw Fish', stackable: true, maxStack: 5, usable: true, category: 'food', cost: { money: 25 } },
        cooked_fish_large: { id: 'cooked_fish_large', name: 'Large Cooked Fish', stackable: true, maxStack: 5, usable: true, category: 'food', cost: { money: 35 } },
        torch: { id: 'torch', name: 'Torch', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 15 }, maxDurability: 100, lit: false },
        shovel: { id: 'shovel', name: 'Shovel', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 50 }, maxDurability: 50 },
        simple_bridge: { id: 'simple_bridge', name: 'Simple Bridge', stackable: true, maxStack: 10, usable: true, category: 'building', cost: { money: 20 } },
        moonfish: { id: 'moonfish', name: 'Moonfish', stackable: true, maxStack: 5, usable: true, category: 'food', cost: { money: 140 } },
        fish_egg: { id: 'fish_egg', name: 'Fish Egg', stackable: true, maxStack: 10, usable: false, category: 'material', cost: { money: 10 } },
        tree_egg: { id: 'tree_egg', name: 'Tree Sapling', stackable: true, maxStack: 10, usable: false, category: 'material', cost: { money: 5 } },
        polar_bear_egg: { id: 'polar_bear_egg', name: 'Polar Bear Egg', stackable: true, maxStack: 10, usable: false, category: 'material', cost: { money: 100 } },
        rock: { id: 'rock', name: 'Rock', stackable: true, maxStack: 30, usable: false, category: 'resource', cost: { money: 10 } },
        pickaxe: { id: 'pickaxe', name: 'Pickaxe', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 90 }, maxDurability: 20 },
        anvil: { id: 'anvil', name: 'Anvil', stackable: false, maxStack: 1, usable: true, category: 'tool', cost: { money: 200 }, maxDurability: 50 },
        chest: { id: 'chest', name: 'Chest', stackable: false, maxStack: 1, usable: true, category: 'building', cost: { firewood: 5 } },
        shotgun: { id: 'shotgun', name: 'Shotgun', stackable: false, maxStack: 1, usable: true, category: 'weapon', cost: { money: 70 }, maxDurability: 10 },
        hide: { id: 'hide', name: 'Hide', stackable: false, maxStack: 1, usable: false, category: 'clothing', cost: { money: 50 }, maxDurability: 100 },
        coat: { id: 'coat', name: 'Fur Coat', stackable: false, maxStack: 1, usable: false, category: 'clothing', cost: { money: 320 }, maxDurability: 220 },
        sword: { id: 'sword', name: 'Iron Sword', stackable: false, maxStack: 1, usable: true, category: 'weapon', cost: { money: 240 }, maxDurability: 80 },
        bandage: { id: 'bandage', name: 'Bandage', stackable: true, maxStack: 10, usable: true, category: 'consumable', cost: { money: 25 } },
        fuel: { id: 'fuel', name: 'Fuel Can', stackable: true, maxStack: 5, usable: true, category: 'consumable', cost: { money: 30 } },
        smoked_fish: { id: 'smoked_fish', name: 'Smoked Fish', stackable: true, maxStack: 10, usable: true, category: 'food', cost: { money: 40 } },
        iron: { id: 'iron', name: 'Iron', stackable: true, maxStack: 20, usable: false, category: 'resource', cost: { money: 25 } },
        gem: { id: 'gem', name: 'Ice Gem', stackable: true, maxStack: 10, usable: false, category: 'material', cost: { money: 160 } },
        key: { id: 'key', name: 'Old Key', stackable: true, maxStack: 5, usable: false, category: 'material', cost: {} },
        relic: { id: 'relic', name: 'Frost Relic', stackable: true, maxStack: 5, usable: false, category: 'material', cost: {} },
        moon_shard: { id: 'moon_shard', name: 'Moon Shard', stackable: true, maxStack: 30, usable: false, category: 'material', cost: { money: 60 } },
        moon_blade: { id: 'moon_blade', name: 'Moon Blade', stackable: false, maxStack: 1, usable: true, category: 'weapon', cost: { money: 600 }, maxDurability: 160 },
        king_coat: { id: 'king_coat', name: 'King\'s Coat', stackable: false, maxStack: 1, usable: false, category: 'clothing', cost: { money: 700 }, maxDurability: 400 },
        dragon_scale: { id: 'dragon_scale', name: 'Dragon Scale', stackable: true, maxStack: 20, usable: false, category: 'material', cost: { money: 120 } },
        dragon_blade: { id: 'dragon_blade', name: 'Dragon Blade', stackable: false, maxStack: 1, usable: true, category: 'weapon', cost: { money: 1100 }, maxDurability: 260 },
        dragon_coat: { id: 'dragon_coat', name: 'Dragon Coat', stackable: false, maxStack: 1, usable: false, category: 'clothing', cost: { money: 1300 }, maxDurability: 700 }
    },

    // What one reads about them
    ABOUT: {
        ice_drill: 'Makes a hole into the ice.', fishing_rod: 'Fish at a hole. Needs bait.', scoop: 'Water from a hole, or snow to drink.', bait: 'For the fishing rod.',
        axe: 'Chops trees. Also a weapon.', hammer: 'Opens the crafting menu.', flint_steel: 'Lights fires and torches.', tent: 'Shelter from the cold, and a place to sleep.',
        firewood: 'Builds things and feeds fires.', raw_fish: 'Hold it near a fire to cook it.', raw_fish_large: 'Hold it near a fire to cook it.', cooked_fish: 'Fills 30 hunger.', cooked_fish_large: 'Fills 50 hunger.', smoked_fish: 'Fills 40 hunger and 10 health. Sells well.',
        torch: 'Light in the hand or on the ground.', shovel: 'Digs up bait. Under the ground it digs tunnels.', simple_bridge: 'Walk over water.', rock: 'Builds things.', pickaxe: 'Mines rocks, ore and tunnels.',
        anvil: 'Repairs tools with wood and rock.', chest: 'Keeps 40 stacks.', shotgun: 'Strong when close. Wears out.', hide: 'Wear it: warm down to -25.', coat: 'Wear it: warm down to -32.',
        sword: 'The best thing against what lives below.', bandage: 'Heals 40 health.', moonfish: 'Eaten raw it heals 80 health.', fuel: 'Fills the tank of a vehicle.', iron: 'From ore below. For better tools and lamps.', gem: 'Worth a lot in a shop.', key: 'Opens an iron door below.', relic: 'Burns long in the Beacon. Bosses below keep them.', moon_shard: 'Fell from a moon. For the Beacon and the best gear.',
        moon_blade: 'Cuts all in reach, and chills them.', king_coat: 'Wear it: warm down to -45. Stops half of each blow.',
        dragon_scale: 'Hard and always warm. Dragons below leave them.', dragon_blade: 'The strongest blade there is. It cuts all in reach.', dragon_coat: 'Wear it: warm down to -58. Stops most of each blow.',
        fish_egg: 'Hatches in water.', tree_egg: 'Grows into a tree.', polar_bear_egg: 'Better leave it alone.', money: 'Buys things.'
    },



    // Clothes: down to how many degrees, and what part of a blow comes through
    WARM: { hide: -25, coat: -32, king_coat: -45, dragon_coat: -58 },
    GUARD: { hide: 0.8, coat: 0.65, king_coat: 0.5, dragon_coat: 0.38 },
    safeTemp() { const c = this.clothing; return (this.WARM[c?.id] ?? -10) - (c?.plus || 0) * 1.5; },
    guard() { const c = this.clothing; return (this.GUARD[c?.id] ?? 1) / (1 + 0.06 * (c?.plus || 0)); },

    init() {
        this.bag = new Array(this.BAG_SIZE).fill(null);
        this.hotbar = new Array(this.HOTBAR_SIZE).fill(null);
        this.selectedSlot = 0;
        this.isOpen = false;
        this.dragItem = this.dragSource = this.secondHand = this.clothing = null;
    },

    // What one starts with
    starter() {
        this.init();
        ['ice_drill', 'fishing_rod', 'scoop', 'hammer', 'axe', 'flint_steel', 'shovel', 'torch'].forEach((id, i) => { this.hotbar[i] = this.createItem(id); });
        this.bag[0] = this.createItem('bait', 10);
        ['pickaxe', 'anvil', 'tent', 'shotgun'].forEach((id, i) => { this.bag[i + 1] = this.createItem(id); });
        this.addItem('money', 100);
        this.addItem('firewood', 30);
        this.addItem('rock', 30);
        this.addItem('bandage', 2);
    },

    createItem(id, count = 1, durability = undefined) {
        const def = this.ITEMS[id];
        if (!def) return null;
        const item = { ...def, count };
        if (durability !== undefined) item.durability = durability;
        else if (def.maxDurability) item.durability = def.maxDurability;
        return item;
    },

    // ---- where things lie

    _slot(key, x, y, s, list, i) {
        const inv = this;
        return { key, x, y, s, home: true, get: () => inv[list][i], set: v => { inv[list][i] = v; } };
    },
    _own(key, x, y, s) {
        const inv = this, name = key === 'second' ? 'secondHand' : 'clothing', o = { key, x, y, s, home: true, get: () => inv[name], set: v => { inv[name] = v; } };
        if (key === 'cloth') o.takes = item => item.category === 'clothing' || 'Only a hide or a coat can be worn!';
        return o;
    },
    all() {
        const out = [];
        for (let i = 0; i < this.HOTBAR_SIZE; i++) out.push(this._slot('hot' + i, 0, 0, 0, 'hotbar', i));
        for (let i = 0; i < this.BAG_SIZE; i++) out.push(this._slot('bag' + i, 0, 0, 0, 'bag', i));
        return out;
    },
    // The row at the bottom of the screen
    barSlots(canvasW, canvasH) {
        // On a phone there is only just room for all nine
        const few = Seats.cur.small, s = 48, gap = few ? 2 : 4, x0 = (canvasW - (this.HOTBAR_SIZE * (s + gap) - gap)) / 2 + (few ? 28 : 0), y = canvasH - s - 12 - Seats.cur.safe.b;
        const out = [this._own('second', x0 - s - (few ? 8 : 20), y, s)];
        for (let i = 0; i < this.HOTBAR_SIZE; i++) out.push(this._slot('hot' + i, x0 + i * (s + gap), y, s, 'hotbar', i));
        return out;
    },
    // The open bag
    bagSlots(canvasW, canvasH) {
        const { startX, startY, slotSize: s, gap, bagCols, bagRows, sideX } = this.getLayout(canvasW, canvasH), out = [];
        for (let i = 0; i < this.BAG_SIZE; i++) out.push(this._slot('bag' + i, startX + (i % bagCols) * (s + gap), startY + 30 + Math.floor(i / bagCols) * (s + gap), s, 'bag', i));
        const y = startY + 30 + bagRows * (s + gap) + 18;
        out.push(this._own('second', sideX, y, s), this._own('cloth', sideX, startY + 30 + (s + gap), s));
        for (let i = 0; i < this.HOTBAR_SIZE; i++) out.push(this._slot('hot' + i, startX + i * (s + gap), y, s, 'hotbar', i));
        return out;
    },
    inside(x, y, w, h) { const l = this.getLayout(w, h); return this.isOpen && UIMenu.inside({ x: l.sideX - 15, y: l.startY - 15, w: this.WIDTH + 30, h: l.totalH + 30 }, x, y); },
    // With a controller only one of the two rows
    spots(canvasW, canvasH) { return Slots.spots(this.isOpen ? this.bagSlots(canvasW, canvasH) : []); },

    getSelectedItem() { return this.hotbar[this.selectedSlot]; },
    getHandItem(isSecondHand) { return isSecondHand ? this.secondHand : this.hotbar[this.selectedSlot]; },
    removeHandItem(isSecondHand) {
        if (isSecondHand) this.secondHand = null;
        else this.hotbar[this.selectedSlot] = null;
    },

    // ---- in and out

    // Puts it away as it is. What does not fit is given back.
    stow(item) { return item ? Slots.fill(this.all(), item) : null; },
    // Puts it away, or lets it fall down
    give(item) {
        const rest = this.stow(item);
        if (!rest) return true;
        World.addGroundItem(Player.x + (Math.random() - 0.5) * 30, rest, Player.y);
        Game.showMessage(`No room for ${rest.name}: it lies on the ground.`, 2);
        return false;
    },
    addItem(id, count = 1, durability = undefined) { return this.give(this.createItem(id, count, durability)); },
    hasRoom(item) {
        let n = item.count || 1;
        for (const s of this.all()) { const there = s.get(); n -= !there ? item.maxStack : there.id === item.id && item.stackable ? there.maxStack - there.count : 0; }
        return n <= 0;
    },

    removeItem(id, count = 1) {
        if (Creative.endless) return true;
        const take = there => {
            if (!there || there.id !== id || count <= 0) return there;
            const n = Math.min(count, there.count);
            count -= n;
            there.count -= n;
            return there.count > 0 ? there : null;
        };
        for (const list of [this.hotbar, this.bag]) for (let i = 0; i < list.length; i++) list[i] = take(list[i]);
        this.secondHand = take(this.secondHand);
        return count <= 0;
    },

    consumeHandItem(isSecondHand, amount = 1) {
        const item = this.getHandItem(isSecondHand);
        if (!item || Creative.endless) return;
        if (item.durability !== undefined) this.wear(item, amount, () => this.removeHandItem(isSecondHand));
        else if (item.stackable) {
            item.count -= amount;
            if (item.count <= 0) this.removeHandItem(isSecondHand);
        }
    },
    wear(item, amount, gone) {
        if (Creative.endless) return;
        item.durability -= amount;
        if (item.durability > 0) return;
        gone();
        Sound.play('break', Player.x);
        Game.showMessage(`${item.name} broke!`, 2);
    },

    damageItemById(id, amount = 1) {
        for (const c of [this.hotbar, this.bag]) for (let i = 0; i < c.length; i++) if (c[i]?.id === id && c[i].durability !== undefined) { this.wear(c[i], amount, () => { c[i] = null; }); return true; }
        if (this.secondHand?.id === id) { this.wear(this.secondHand, amount, () => { this.secondHand = null; }); return true; }
        return false;
    },

    hasItem(id, count = 1) { return this.countItem(id) >= count; },
    countItem(id) {
        if (Creative.endless) return 999;
        let total = 0;
        for (const item of [...this.hotbar, ...this.bag, this.secondHand]) if (item && item.id === id) total += item.count;
        return total;
    },
    canAfford(costObj) {
        for (const id in costObj) if (!this.hasItem(id, costObj[id])) return false;
        return true;
    },
    payCost(costObj) {
        if (!this.canAfford(costObj)) return false;
        for (const id in costObj) this.removeItem(id, costObj[id]);
        return true;
    },

    moveToSecondHand(item) {
        if (!item) return;
        const old = this.secondHand;
        this.secondHand = item;
        if (old) this.give(old);
    },

    scrollSlot(delta) {
        this.selectedSlot = ((this.selectedSlot + delta) % this.HOTBAR_SIZE + this.HOTBAR_SIZE) % this.HOTBAR_SIZE;
        this.named = 2;
        Sound.play('tick');
    },

    toggle() {
        if (this.isOpen) Game.closeMenus(); else { this.isOpen = true; Seats.cur.focus = null; }
    },

    // With one button of a controller: to where it is wanted
    quickMove(spot) {
        if (spot.buy !== undefined) { Shop.buy(spot.buy); return; }
        const slot = spot.slot, item = slot?.get();
        if (!item) return;
        const to = !slot.home ? this.all() : ChestUI.isOpen ? ChestUI.slots() : Shop.isOpen ? Shop.slots() : RepairShop.isOpen ? RepairShop.slots() : Anvil.isOpen ? Anvil.slots()
            : item.category === 'clothing' && slot.key !== 'cloth' ? [this._own('cloth', 0, 0, 0)] : this.all().filter(s => s.key.startsWith(slot.key.startsWith('bag') ? 'hot' : 'bag'));
        slot.set(null);
        slot.set(Slots.fill(to, item));
        Sound.play('tick');
    },

    // Back to where it was
    putBack() {
        const item = this.dragItem, src = this.dragSource;
        this.dragItem = this.dragSource = null;
        if (!item || src?.type === 'shop_buy') return;
        const there = src?.slot && src.slot.get();
        if (src?.slot && !there) src.slot.set(item);
        else if (there && there.id === item.id && item.stackable && there.count + item.count <= there.maxStack) src.slot.set({ ...there, count: there.count + item.count });
        else this.give(item);
    },
    dropDragged() {
        const item = this.dragItem, src = this.dragSource;
        this.dragItem = this.dragSource = null;
        if (!item || src?.type === 'shop_buy') return;
        this.drop(item);
    },
    // Onto the ground in front
    drop(item) {
        const x = Player.x + Player.facing * 24, there = Player.under && Voxels.solidAt(x, Player.y + 10) ? Player.x : x;
        World.addGroundItem(there, item, Player.under ? Caves.floorBelow(there, Player.y + 4, 200) ?? Player.y : null);
        Game.showMessage(`Dropped ${item.name}`, 1.5);
    },

    handleMouseDown(x, y, w, h, shift = false, ctrl = false, button = 0) {
        if (this.dragItem) return true;
        if (this.isOpen) {
            if (Slots.down(this.bagSlots(w, h), x, y, shift, ctrl, button)) return true;
            const l = this.getLayout(w, h);
            if (UIMenu.inside({ x: l.sideX - 15, y: l.startY - 15, w: this.WIDTH + 30, h: l.totalH + 30 }, x, y)) return true;
        }
        const bar = this.barSlots(w, h), slot = Slots.at(bar, x, y);
        // With the bag closed a click on the row selects
        if (!this.isOpen && slot && button === 0 && slot.key.startsWith('hot')) { this.selectedSlot = +slot.key.slice(3); this.named = 2; }
        return Slots.down(bar, x, y, shift, ctrl, button);
    },
    handleMouseUp(x, y, w, h) {
        if (!this.dragItem) return false;
        if (this.isOpen && Slots.up(this.bagSlots(w, h), x, y)) return true;
        if (Slots.up(this.barSlots(w, h), x, y)) return true;
        if (this.dragSource?.type === 'shop_buy') { this.dragItem = this.dragSource = null; return true; }
        // Between the slots of the bag nothing is lost
        const l = this.getLayout(w, h);
        if (this.isOpen && UIMenu.inside({ x: l.sideX - 15, y: l.startY - 15, w: this.WIDTH + 30, h: l.totalH + 30 }, x, y)) { this.putBack(); return true; }
        return false;
    },

    // ---- drawing

    render(ctx, canvasW, canvasH) {
        if (this.isOpen) this.renderBag(ctx, canvasW, canvasH); else this.renderHotbar(ctx, canvasW, canvasH);
    },

    renderHotbar(ctx, canvasW, canvasH) {
        ctx.font = '10px monospace';
        for (const o of this.barSlots(canvasW, canvasH)) {
            const i = o.key === 'second' ? -1 : +o.key.slice(3), on = i === this.selectedSlot;
            Slots.draw(ctx, { ...o, get: () => null }, on ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.5)', on ? '#ffcc00' : i < 0 ? '#a3a3a3' : 'rgba(255,255,255,0.3)', on ? 2 : 1);
            const item = o.get();
            if (item) this.renderItemIcon(ctx, item, o.x + 4, o.y + 4, o.s - 8);
            ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '10px monospace';
            ctx.fillText(i < 0 ? '2nd' : i + 1, o.x + 3, o.y + 12);
        }
    },

    renderBag(ctx, canvasW, canvasH) {
        const { startX, startY, totalH, sideX } = this.getLayout(canvasW, canvasH), pad = 15;
        ctx.fillStyle = '#141e32'; // Solid color, no transparency
        ctx.strokeStyle = '#6496c8';
        ctx.lineWidth = 2;
        ctx.fillRect(sideX - pad, startY - pad, this.WIDTH + pad * 2, totalH + pad * 2);
        ctx.strokeRect(sideX - pad, startY - pad, this.WIDTH + pad * 2, totalH + pad * 2);
        ctx.fillStyle = '#b0c8e0'; ctx.font = '16px monospace';
        ctx.fillText('INVENTORY', startX, startY + 20);
        const slots = this.bagSlots(canvasW, canvasH);
        for (const o of slots) {
            const on = o.key === 'hot' + this.selectedSlot, own = o.key === 'second' || o.key === 'cloth';
            Slots.draw(ctx, o, on ? 'rgba(60,70,90,0.9)' : 'rgba(40,50,70,0.8)', on ? '#ffcc00' : own ? '#a3a3a3' : 'rgba(80,100,140,0.6)', on ? 2 : 1);
            if (own) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '10px monospace'; ctx.fillText(o.key === 'second' ? '2nd' : 'Cloth', o.x + 3, o.y + 12); }
        }
        ctx.fillStyle = '#8090a0'; ctx.font = '12px monospace';
        ctx.fillText('HOTBAR', startX, slots[slots.length - 1].y - 5);
    },

    PICTURES: { rock: 'item_rock', chest: 'item_chest' },
    renderItemIcon(ctx, item, x, y, size) {
        const name = item.id === 'torch' && !item.lit ? 'torch_off' : this.PICTURES[item.id] || item.id, s = size / 32;
        // Eggs have no picture of their own
        if (!Assets.draw(ctx, name, x, y, size, size)) {
            const [a, b] = { fish_egg: ['#ff9a6a', '#d46a3a'], tree_egg: ['#5fae5a', '#2f6e34'], polar_bear_egg: ['#eef2f8', '#a8b8cc'] }[item.id] || ['#d4956a', '#b37548'];
            ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(x + 16 * s, y + 17 * s, 9 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(x + 15 * s, y + 15 * s, 7 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Count badge
        if (item.stackable && item.count > 1) {
            ctx.font = `${10 * s}px monospace`;
            const w = (String(item.count).length * 6 + 3) * s;
            ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x + size + 2 * s - w, y + 22 * s, w, 12 * s);
            ctx.fillStyle = '#fff'; ctx.fillText(item.count, x + size + 3.5 * s - w, y + 32 * s);
        }
        // Durability bar
        if (item.maxDurability && item.durability !== undefined && item.durability < item.maxDurability) {
            const pct = Math.max(0, item.durability / item.maxDurability), barW = size * 0.8, barH = 4 * s, bx = x + (size - barW) / 2, by = y + size - barH - 2 * s;
            ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx, by, barW, barH);
            ctx.fillStyle = pct > 0.5 ? '#44cc44' : pct > 0.2 ? '#ccaa33' : '#cc3333'; ctx.fillRect(bx, by, barW * pct, barH);
            ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, barW, barH);
        }
    }
};
