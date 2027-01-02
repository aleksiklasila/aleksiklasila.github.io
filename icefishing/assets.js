// assets.js — Pictures. The game loads the small ones of assets/baked, which
// tools/bake_sprites.py makes from the big ones.
const Assets = {
    images: {},
    loadedCount: 0,

    // Names that differ from the file, or share one
    FILES: {
        axe: 'item_axe', hammer: 'item_hammer', fishing_rod: 'item_fishing_rod', ice_drill: 'item_ice_drill',
        scoop: 'item_scoop', flint_steel: 'item_flint_steel', tent: 'item_tent', money: 'item_money',
        wood: 'item_wood', firewood: 'item_wood', raw_fish: 'item_raw_fish', cooked_fish: 'item_cooked_fish',
        raw_fish_large: 'item_raw_fish', cooked_fish_large: 'item_cooked_fish', smoked_fish: 'smoked_fish',
        torch: 'item_torch', torch_off: 'item_torch_off', shovel: 'item_shovel', simple_bridge: 'item_simple_bridge'
    },
    PLAIN: ['player_idle', 'player_walk', 'tree', 'rock', 'item_rock', 'pickaxe', 'anvil', 'chest', 'item_chest', 'shotgun', 'hide',
        'campfire_anim', 'campfire_on', 'campfire_off', 'campfire_blue_anim', 'campfire_blue_on', 'campfire_blue_off',
        'shop', 'repair_shop', 'gate_open', 'gate_closed', 'fishing_hole', 'tombstone', 'elevator',
        'zombie', 'zombie_bat', 'polar_bear', 'skeleton', 'frost_king', 'bone_lord', 'pit_brute', 'frost_slime', 'wolf', 'ironclad', 'frozen_zombie', 'cave_spider', 'lost_miner', 'ore_golem', 'mimic',
        'inn', 'garage', 'town_hall', 'outfitter', 'smokehouse', 'house_0', 'house_1', 'house_2', 'watchtower', 'trader', 'beacon',
        'mine_entrance', 'crypt_entrance', 'scaffold', 'plot',
        'wall_wood', 'wall_stone', 'door_closed', 'door_open', 'stakes', 'cabin', 'ice_hut', 'rack', 'lamp', 'ladder',
        'iron_door', 'portcullis', 'lever_on', 'lever_off', 'trap_spikes', 'icicle', 'barrel', 'crystals', 'bones',
        'moonfish', 'fish_small_perch', 'fish_pike', 'fish_whitefish', 'fish_burbot', 'fish_trout', 'fish_old_pike', 'fish_moonfish',
        'kicksled', 'snowmobile', 'snowcat',
        'bandage', 'fuel', 'key', 'iron', 'gem', 'sword', 'coat', 'relic', 'bait', 'moon_shard', 'moon_blade', 'king_coat', 'wall_iron', 'moon_lamp', 'post',
        ...[1, 2, 3, 4, 5, 6].flatMap(i => ['player_idle_' + i, 'player_walk_' + i])],

    // Pictures of 6 frames in a 3x2 grid
    SHEETS: /^(player_|zombie|polar_bear|skeleton|frost_|bone_lord|pit_brute|wolf|ironclad|frozen_zombie|cave_spider|lost_miner|ore_golem|mimic|campfire_(blue_)?anim)/,

    init(onComplete) {
        const list = [...Object.keys(this.FILES), ...this.PLAIN];
        const byFile = {};
        for (const name of list) (byFile[this.FILES[name] || name] ||= []).push(name);
        const files = Object.keys(byFile);
        const done = () => { if (++this.loadedCount === files.length) onComplete(); };
        for (const file of files) {
            const img = new Image();
            img.onload = () => {
                for (const name of byFile[file]) this.images[name] = img;
                done();
            };
            img.onerror = () => { console.error('Failed to load asset: ' + file); done(); };
            img.src = `assets/baked/${file}.png`;
        }
    },

    get(name) {
        return this.images[name] || null;
    },

    // Draws a picture, or one frame of a sheet. What is drawn often is kept in
    // the size it is needed, which is much quicker than shrinking it each time.
    _sized: new Map(),
    // 'inn~bare' is the inn without snow, for where none falls: what is white becomes wood
    thaw(g, w, h) {
        try {
            const d = g.getImageData(0, 0, w, h), p = d.data;
            for (let i = 0; i < p.length; i += 4) {
                const low = Math.min(p[i], p[i + 1], p[i + 2]), high = Math.max(p[i], p[i + 1], p[i + 2]);
                if (low < 105 || high - low > 70 || p[i] > p[i + 2] + 12) continue;
                const v = (low - 60) / 195, grain = (i / 4 / w | 0) % 4 ? 1 : 0.8;
                p[i] = 128 * v * grain; p[i + 1] = 88 * v * grain; p[i + 2] = 56 * v * grain;
            }
            g.putImageData(d, 0, 0);
        } catch { } // Opened as a file the picture may not be read: then it keeps its snow
    },
    draw(ctx, name, x, y, w, h, frame = 0) {
        const bare = name.endsWith('~bare'), img = this.images[bare ? name.slice(0, -5) : name];
        if (!img) return false;
        const sheet = this.SHEETS.test(name);
        const k = this.sharp || 1;
        const pw = Math.max(1, Math.round(w * k)), ph = Math.max(1, Math.round(h * k));
        const key = name + '|' + (sheet ? frame % 6 : 0) + '|' + pw + '|' + ph;
        let c = this._sized.get(key);
        if (!c) {
            if (this._sized.size > 900) this._sized.clear();
            c = document.createElement('canvas');
            c.width = pw; c.height = ph;
            const g = c.getContext('2d');
            const fw = sheet ? img.width / 3 : img.width, fh = sheet ? img.height / 2 : img.height;
            const f = sheet ? frame % 6 : 0;
            g.imageSmoothingEnabled = pw < fw;
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, (f % 3) * fw, Math.floor(f / 3) * fh, fw, fh, 0, 0, pw, ph);
            if (bare) this.thaw(g, pw, ph);
            this._sized.set(key, c);
        }
        ctx.drawImage(c, x, y, w, h);
        return true;
    }
};
