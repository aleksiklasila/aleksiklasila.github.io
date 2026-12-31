// anvil.js — Repairs with materials instead of money, wherever one is
let Anvil = Object.assign(Object.create(RepairBase), {
    title: 'ANVIL REPAIR',
    welcome: 'Anvil Repair Menu Opened',
    help: ['Put in a worn tool, weapon or', 'piece of clothing.', '', 'It takes wood and rock, and wears', 'the anvil a little.'],
    ui: structuredClone(RepairBase.ui),
    cost(item) {
        const n = Math.max(1, Math.floor((item.cost?.money || 0) / 30));
        return { firewood: n, rock: n };
    },
    used() { Inventory.damageItemById('anvil', 1); if (!Inventory.hasItem('anvil')) this.close(); }
});
