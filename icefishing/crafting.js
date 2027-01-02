// crafting.js - Handles the Crafting/Building Interface using the hammer
let Crafting = {
    isOpen: false,

    // UI bounds for click detection
    ui: { x: 0, y: 0, w: 0, h: 0, craftItemBounds: [] },

    // What stands somewhere is placed with Build. What has 'item' goes into the bag.
    recipes: [
        { id: 'campfire', name: 'Campfire', description: 'Warmth, light and cooked fish.', cost: { firewood: 2 }, icon: 'campfire_on' },
        { id: 'campfire_blue', name: 'Blue Campfire', description: 'Keeps most away, even under a moon.', cost: { firewood: 6 }, icon: 'campfire_blue_on' },
        { id: 'torch', name: 'Torch', description: 'A light for the hand or the ground.', cost: { firewood: 1 }, icon: 'torch', item: 'torch' },
        { id: 'chest', name: 'Chest', description: 'Store items (8x5).', cost: { firewood: 5 }, icon: 'item_chest' },
        { id: 'simple_bridge', name: 'Simple Bridge', description: 'Walk over water.', cost: { firewood: 10 }, icon: 'simple_bridge' },
        { id: 'wall_wood', name: 'Wooden Wall', description: 'Keeps monsters out for a while.', cost: { firewood: 4 }, icon: 'wall_wood' },
        { id: 'wall_stone', name: 'Stone Wall', description: 'Three times as strong as wood.', cost: { rock: 6 }, icon: 'wall_stone' },
        { id: 'door', name: 'Door', description: 'A wall that you can open.', cost: { firewood: 6 }, icon: 'door_closed' },
        { id: 'stakes', name: 'Stakes', description: 'Hurt every monster that walks over them.', cost: { firewood: 5 }, icon: 'stakes' },
        { id: 'ladder', name: 'Ladder', description: 'For holes and tunnels under the ground.', cost: { firewood: 3 }, icon: 'ladder' },
        { id: 'lamp', name: 'Lamp', description: 'A light that never goes out.', cost: { iron: 2, firewood: 2 }, icon: 'lamp' },
        { id: 'rack', name: 'Drying Rack', description: 'Turns raw fish into smoked fish by itself.', cost: { firewood: 6 }, icon: 'rack' },
        { id: 'ice_hut', name: 'Ice Hut', description: 'Shelter on the ice, warm enough to fish in.', cost: { firewood: 12 }, icon: 'ice_hut' },
        { id: 'cabin', name: 'Log Cabin', description: 'A home: the best shelter, and a bed.', cost: { firewood: 25, rock: 10 }, icon: 'cabin' },
        { id: 'axe', name: 'Axe', description: 'Chops trees. Also a weapon.', cost: { iron: 2, firewood: 2 }, icon: 'axe', item: 'axe' },
        { id: 'pickaxe', name: 'Pickaxe', description: 'Mines rocks, ore and tunnels.', cost: { iron: 2, firewood: 2 }, icon: 'pickaxe', item: 'pickaxe' },
        { id: 'ice_drill', name: 'Ice Drill', description: 'Makes a hole into the ice.', cost: { iron: 3 }, icon: 'ice_drill', item: 'ice_drill' },
        { id: 'sword', name: 'Iron Sword', description: 'The best thing against what lives below.', cost: { iron: 6, firewood: 1 }, icon: 'sword', item: 'sword' },
        { id: 'coat', name: 'Fur Coat', description: 'Much warmer than a hide. Also stops blows.', cost: { hide: 2, iron: 1 }, icon: 'coat', item: 'coat' },
        // From: under which moon, counted from 0
        { id: 'moon_blade', from: 1, name: 'Moon Blade', description: 'Cuts all in reach, and chills them.', cost: { iron: 8, moon_shard: 4 }, icon: 'moon_blade', item: 'moon_blade' },
        { id: 'king_coat', from: 2, name: 'King\'s Coat', description: 'Warm down to -45, stops half of a blow.', cost: { hide: 3, moon_shard: 5 }, icon: 'king_coat', item: 'king_coat' },
        { id: 'dragon_blade', from: 2, name: 'Dragon Blade', description: 'The strongest blade there is.', cost: { iron: 12, dragon_scale: 6 }, icon: 'dragon_blade', item: 'dragon_blade' },
        { id: 'dragon_coat', from: 3, name: 'Dragon Coat', description: 'Warm down to -58, stops most of a blow.', cost: { hide: 3, dragon_scale: 8 }, icon: 'dragon_coat', item: 'dragon_coat' },
        { id: 'wall_iron', from: 2, name: 'Iron Wall', description: 'Holds three times as long as stone.', cost: { iron: 3, rock: 4 }, icon: 'wall_iron' },
        { id: 'post', from: 1, name: 'Arrow Tower', description: 'Shoots at what comes near.', cost: { iron: 6, firewood: 15 }, icon: 'post' },
        { id: 'moon_lamp', from: 4, name: 'Moon Lamp', description: 'Most of them fear it, whatever the moon.', cost: { iron: 4, moon_shard: 3 }, icon: 'moon_lamp' }
    ],

    known() { return this.recipes.filter(r => !r.from || r.from <= Moons.stage()); },

    init() { this.isOpen = false; },

    toggle() {
        if (this.isOpen) { Game.closeMenus(); return; }
        if (!Inventory.hasItem('hammer')) { Game.showMessage('You need a hammer to build.', 1.5); return; }
        if (Build.active) Build.stop();
        this.isOpen = Inventory.isOpen = true;
        Seats.cur.focus = null;
    },
    close() { this.isOpen = false; },

    handleMouseDown(x, y, w, h, shift, ctrl, button) {
        const b = this.ui.craftItemBounds.find(b => UIMenu.inside(b, x, y));
        if (b) { this.craftItem(b.item, button); return true; }
        if (UIMenu.inside(this.ui.fix, x, y)) { Game.closeMenus(); Build.start('fix'); return true; }
        return UIMenu.inside(this.ui, x, y);
    },
    spots() {
        const out = this.ui.craftItemBounds.map((b, i) => UIMenu.spot('craft' + i, b, { recipe: b.item, first: i === 0 }));
        if (this.ui.fix) out.push(UIMenu.spot('fix', this.ui.fix));
        return out;
    },

    craftItem(recipe, button = 0) {
        if (!Inventory.canAfford(recipe.cost)) { Game.showMessage('Not enough materials!', 1.5); Sound.play('no'); return; }
        Game.closeMenus();
        if (!recipe.item) { Build.start(recipe.id); return; }
        Player.startAction(1.2, 'chopping', () => {
            if (!Inventory.payCost(recipe.cost)) return;
            const item = Inventory.createItem(recipe.item);
            if (item.id === 'torch') item.lit = false;
            if (button === 2) Inventory.moveToSecondHand(item); else Inventory.give(item);
            Inventory.damageItemById('hammer', 1);
            Quests.note('build', recipe.id, 1);
            Game.showMessage(`Crafted ${recipe.name}!`, 2);
        }, () => Sound.play('build', Player.x));
    },

    render(ctx, canvasW, canvasH) {
        if (!this.isOpen) return;
        const bounds = UIMenu.renderMenuBase(ctx, canvasW, canvasH, 'CRAFTING', this);
        this.ui.craftItemBounds = UIMenu.renderLeftGrid(ctx, bounds, 'Select an item to build:', this.known(), (c, recipe, i, sx, sy, size) => {
            const [w, h] = Build.pictureSize(recipe.id), k = Math.min((size - 12) / w, (size - 12) / h);
            Assets.draw(c, recipe.icon, sx + (size - w * k) / 2, sy + (size - h * k) / 2, w * k, h * k);
            if (!Inventory.canAfford(recipe.cost)) { c.fillStyle = 'rgba(255, 0, 0, 0.3)'; c.fillRect(sx, sy, size, size); }
            // Cost tags
            const keys = Object.keys(recipe.cost), x0 = sx + size / 2 - 14; // One below the other
            keys.forEach((key, j) => {
                Inventory.renderItemIcon(c, { id: key }, x0 - 1, sy + size + 3 + j * 13, 13);
                c.fillStyle = Inventory.hasItem(key, recipe.cost[key]) ? '#a3d2ca' : '#ff7b54';
                c.font = UIMenu.font(10);
                c.fillText(recipe.cost[key], x0 + 15, sy + size + 13 + j * 13);
            });
        });
        const panel = UIMenu.renderRightPanel(ctx, bounds, 'What you built:', 'Repair or take down');
        this.ui.fix = UIMenu.renderActionButton(ctx, panel, bounds.y + 90, 0, 'REPAIR', '#336633');
    }
};
