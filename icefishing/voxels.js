// voxels.js — Voxel-based terrain system
const Voxels = {
    SIZE: 4,          // pixels per voxel
    GRID_W: 0,
    GRID_H: 440,      // voxel rows
    TOP_Y: 500,       // world Y at voxel row 0

    // Tile types
    AIR: 0,
    GROUND: 1,
    ICE: 2,
    WATER: 3,
    SNOW: 4,
    LAKEBED: 5,
    CAVE_BG: 6,
    BRICK: 7,
    ORE: 8,
    CRYSTAL: 9,
    STONE_BG: 10,
    ICE_BG: 11,
    BLUE_ICE: 12,
    GRASS: 13,
    SAND: 14,
    SANDSTONE: 15,
    SAND_BG: 16,
    MOSS: 17,
    MOSS_BG: 18,
    LEAVES: 19,

    grid: null,       // Uint8Array
    solidity: null,   // Uint8Array for fast lighting checks (0=pass, 255=solid)

    // Color palette [r, g, b] for each tile type
    COLORS: [
        null,             // 0: AIR
        [110, 85, 60],    // 1: GROUND
        [180, 220, 245],  // 2: ICE
        [18, 50, 105],    // 3: WATER
        [235, 240, 248],  // 4: SNOW
        [80, 70, 45],     // 5: LAKEBED
        [58, 44, 30],     // 6: CAVE_BG
        [104, 102, 108],  // 7: BRICK
        [150, 128, 108],  // 8: ORE
        [96, 200, 235],   // 9: CRYSTAL
        [50, 50, 60],     // 10: STONE_BG
        [40, 64, 92],     // 11: ICE_BG
        [128, 172, 208],  // 12: BLUE_ICE
        [92, 138, 58],    // 13: GRASS
        [226, 196, 132],  // 14: SAND
        [176, 138, 88],   // 15: SANDSTONE
        [84, 62, 38],     // 16: SAND_BG
        [78, 98, 58],     // 17: MOSS
        [36, 50, 32],     // 18: MOSS_BG
        [158, 112, 52],   // 19: LEAVES
    ],
    SOLID: [0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 1],
    // What lies on top of the land, and what is left where something was dug away
    isTop(t) { return t === this.SNOW || t === this.GRASS || t === this.SAND || t === this.LEAVES; },
    behind(t) { return t === this.BRICK ? this.STONE_BG : t === this.BLUE_ICE ? this.ICE_BG : t === this.SANDSTONE ? this.SAND_BG : t === this.MOSS ? this.MOSS_BG : this.CAVE_BG; },
    top(c) {
        const snow = Climate.line('snow', c);
        if (snow > 0 && (snow >= 1 || Perlin.fbm(c / 9, 400, 2, 2, 0.5) + 0.5 < snow)) return this.SNOW;
        return c < Climate.SEA[1] + 14 ? this.SAND : Climate.zoneOf(c) === 'summer' ? this.GRASS : this.LEAVES;
    },

    // Tiles are drawn once and kept, one dot for each voxel
    TILE_SIZE_VX: 64, // voxels per tile side
    MAX_TILES: 220,
    _tiles: new Map(),

    generate() {
        const W = this.GRID_W = Math.ceil(World.WORLD_WIDTH * World.TILE_SIZE / this.SIZE), H = this.GRID_H, S = this.SIZE;
        if (this.grid?.length !== W * H) { this.grid = new Uint8Array(W * H); this.solidity = new Uint8Array(W * H); }
        else { this.grid.fill(0); this.solidity.fill(0); }
        this._tiles.clear();

        // For each column of the world: up to which row there is what
        const per = World.TILE_SIZE / S, n = World.WORLD_WIDTH;
        const row = y => Math.max(0, Math.min(H, Math.ceil((this.TOP_Y - y) / S)));
        const a = new Int16Array(n), b = new Int16Array(n), first = new Uint8Array(n), second = new Uint8Array(n), third = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
            const c = World.columns[i];
            if (c.type === 'ground' || c.type === 'shore') {
                a[i] = row(c.surfaceY); b[i] = row(c.surfaceY - 10);
                first[i] = this.top(i); second[i] = i < Climate.SEA[1] ? this.SANDSTONE : this.GROUND;
            } else {
                a[i] = row(c.type === 'ice' ? 6 : 2); b[i] = Math.max(a[i], row(c.surfaceY));
                first[i] = c.type === 'ice' ? this.ICE : this.WATER; second[i] = this.LAKEBED; third[i] = 1;
            }
        }
        const iceEnd = row(-6);
        for (let vy = 0; vy < H; vy++) {
            const off = vy * W;
            for (let i = 0; i < n; i++) {
                if (vy < a[i]) continue;
                let t = vy < b[i] ? first[i] : second[i];
                if (third[i] && t === this.ICE && vy >= iceEnd) t = this.WATER;
                const at = off + i * per;
                this.grid.fill(t, at, at + per);
                if (this.SOLID[t]) this.solidity.fill(255, at, at + per);
            }
        }

        this._veins();
        for (const d of Dungeons.dungeons) Dungeons.carve(d);
        this.redo();
    },

    // Iron and crystals, deep in the ground
    _veins() {
        const rng = World.random(World.seed + 77);
        for (let i = 0; i < 16500; i++) {
            const vx = Math.floor(rng() * this.GRID_W), deep = rng(), vy = Math.floor(130 + deep * (this.GRID_H - 132));
            const t = rng() < .12 + deep * .15 ? this.CRYSTAL : this.ORE, r = 1.5 + rng() * 2;
            const rock = this.get(vx, vy);
            if (rock !== this.GROUND && rock !== this.SANDSTONE || this.get(vx, vy - 14) !== rock) continue;
            for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) {
                if (Math.hypot(x * .8, y) + rng() * .8 < r && this.get(vx + x, vy + y) === rock) this.put(vx + x, vy + y, t);
            }
        }
    },

    // Again what was changed since the world was made, for a loaded or joined game
    redo() {
        for (const d of World.digs) this.dig(d.x, d.y, d.w, d.h, true);
        for (const h of World.fishingHoles) this.drillHole(h.x);
        World.digsDone = World.digs.length;
    },

    get(vx, vy) {
        if (vx < 0 || vx >= this.GRID_W || vy >= this.GRID_H) return this.GROUND;
        if (vy < 0) return this.AIR;
        return this.grid[vy * this.GRID_W + vx];
    },

    // Only the voxel, while the world is made
    put(vx, vy, type) {
        if (vx < 0 || vx >= this.GRID_W || vy < 0 || vy >= this.GRID_H) return;
        const idx = vy * this.GRID_W + vx;
        this.grid[idx] = type;
        this.solidity[idx] = this.SOLID[type] ? 255 : 0;
    },

    set(vx, vy, type) {
        if (this.get(vx, vy) === type) return;
        this.put(vx, vy, type);
        const tile = this._tiles.get(Math.floor(vx / this.TILE_SIZE_VX) * 100 + Math.floor(vy / this.TILE_SIZE_VX));
        if (tile) tile.dirty = true;
    },

    isSolid(type) {
        return !!this.SOLID[type];
    },

    solidAt(worldX, worldY) {
        const vx = Math.floor(worldX / this.SIZE), vy = Math.floor((this.TOP_Y - worldY) / this.SIZE);
        if (vx < 0 || vx >= this.GRID_W || vy >= this.GRID_H) return true;
        return vy >= 0 && this.solidity[vy * this.GRID_W + vx] !== 0;
    },

    worldToVoxel(worldX, worldY) {
        return {
            vx: Math.floor(worldX / this.SIZE),
            vy: Math.floor((this.TOP_Y - worldY) / this.SIZE)
        };
    },

    // Remove ice in a radius
    drillHole(worldX) {
        const centerVx = Math.floor(worldX / this.SIZE), iceCenterVy = Math.floor(this.TOP_Y / this.SIZE);
        for (let dx = -5; dx <= 5; dx++) {
            for (let dy = -4; dy <= 4; dy++) {
                const type = this.get(centerVx + dx, iceCenterVy + dy);
                if (type === this.ICE || type === this.SNOW) this.set(centerVx + dx, iceCenterVy + dy, this.AIR);
            }
        }
    },

    // Take away what is in a box (x, y: its middle). Gives what was found, or
    // why it can not be done.
    dig(x, y, w, h, again = false) {
        const a = this.worldToVoxel(x - w / 2, y + h / 2), b = this.worldToVoxel(x + w / 2 - .1, y - h / 2 + .1);
        if (!again) {
            if (b.vy >= this.GRID_H - 3) return { no: 'The rock is too hard here.' };
            for (let vy = a.vy - 9; vy <= b.vy + 2; vy++) for (let vx = a.vx - 3; vx <= b.vx + 3; vx++) {
                const t = this.get(vx, vy);
                if (t === this.WATER) return { no: 'Water would pour in!' };
                if (t === this.AIR || t === this.ICE || this.isTop(t)) return { no: 'The ground is too hard this high up.' };
            }
        }
        const got = { ground: 0, ore: 0, crystal: 0 };
        for (let vy = a.vy; vy <= b.vy; vy++) for (let vx = a.vx; vx <= b.vx; vx++) {
            const t = this.get(vx, vy);
            if (!this.SOLID[t]) continue;
            if (t === this.ORE) got.ore++; else if (t === this.CRYSTAL) got.crystal++; else got.ground++;
            this.set(vx, vy, this.behind(t));
        }
        return got;
    },

    // Draws in dots of the screen, so that no lines show between the tiles
    render(ctx, view) {
        const { zoom: z, px, py, width, height, camera } = view, T = this.TILE_SIZE_VX, step = T * this.SIZE;
        const left = camera.x - width / 2, top = height * 0.6 + camera.y; // world Y at the upper edge
        const tx0 = Math.max(0, Math.floor(left / step)), tx1 = Math.min(Math.ceil(this.GRID_W / T) - 1, Math.floor((left + width) / step));
        const ty0 = Math.max(0, Math.floor((this.TOP_Y - top) / step)), ty1 = Math.min(Math.ceil(this.GRID_H / T) - 1, Math.floor((this.TOP_Y - top + height) / step));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        const X = tx => Math.round(px + (tx * step - left) * z), Y = ty => Math.round(py + (top - this.TOP_Y + ty * step) * z);
        for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
            const c = this._tile(tx, ty);
            if (c) ctx.drawImage(c, X(tx), Y(ty), X(tx + 1) - X(tx), Y(ty + 1) - Y(ty));
        }
        // Below the world there is only rock
        const end = Math.round(py + (top - this.TOP_Y + this.GRID_H * this.SIZE) * z);
        if (end < py + height * z) { ctx.fillStyle = '#1c1510'; ctx.fillRect(px, end, Math.ceil(width * z), py + height * z - end); }
        ctx.restore();
    },

    _tile(tx, ty) {
        const key = tx * 100 + ty;
        let tile = this._tiles.get(key);
        if (!tile) {
            if (this._tiles.size >= this.MAX_TILES) this._tiles.delete(this._tiles.keys().next().value);
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = this.TILE_SIZE_VX;
            tile = { canvas, ctx: canvas.getContext('2d'), dirty: true, empty: false };
        } else this._tiles.delete(key);
        this._tiles.set(key, tile); // The last one used comes last
        if (tile.dirty) { this._renderTile(tx, ty, tile); tile.dirty = false; }
        return tile.empty ? null : tile.canvas;
    },

    _renderTile(tx, ty, tile) {
        const T = this.TILE_SIZE_VX, x0 = tx * T, y0 = ty * T, surf = Math.floor(this.TOP_Y / this.SIZE);
        const img = tile.ctx.createImageData(T, T), data = new Uint32Array(img.data.buffer);
        tile.empty = true;
        for (let y = 0; y < T && y0 + y < this.GRID_H; y++) {
            const vy = y0 + y;
            for (let x = 0; x < T && x0 + x < this.GRID_W; x++) {
                const vx = x0 + x, t = this.grid[vy * this.GRID_W + vx];
                if (!t) continue;
                tile.empty = false;
                const c = this.COLORS[t];
                let v = (((vx * 7919 + vy * 6271) & 255) / 255 - 0.5) * 18;
                // Stones laid in rows
                if (t === this.BRICK || t === this.STONE_BG) {
                    const r = Math.floor(vy / 4), k = (vx + (r & 1) * 4) & 7;
                    if ((vy & 3) === 3 || k === 7) v = -20; else v = v * .5 + ((r * 37 + Math.floor((vx + (r & 1) * 4) / 8) * 91) % 13) - 6 + ((vy & 3) === 0 ? 8 : 0);
                } else if (t === this.BLUE_ICE || t === this.ICE_BG) v = v * .5 + ((vx + vy * 2) % 17 < 2 ? 18 : 0);
                else if (t === this.ORE) v += ((vx * 5 + vy * 3) & 3) === 0 ? 60 : -10;
                else if (t === this.CRYSTAL) v += (vx + vy) & 1 ? 30 : -10;
                else if (t === this.SAND || t === this.SANDSTONE || t === this.SAND_BG) v = v * .5 + (vy % 7 === 0 ? -9 : 0);
                else if (t === this.GRASS || t === this.MOSS || t === this.MOSS_BG) v *= 1.5;
                if (t !== this.WATER && t !== this.ICE && !this.isTop(t)) {
                    v -= Math.min(40, Math.max(0, (vy - surf) * 0.4)) * (t >= this.BRICK ? .4 : 1);
                    // A darker rim behind walls makes rooms look deep
                    if (!this.SOLID[t] && (this.SOLID[this.get(vx, vy - 1)] || this.SOLID[this.get(vx, vy - 2)])) v -= 14;
                    // and a light edge where one can stand
                    else if (this.SOLID[t] && !this.SOLID[this.get(vx, vy - 1)] && vy > 0) v += 22;
                }
                const f = i => Math.max(0, Math.min(255, c[i] + v));
                data[y * T + x] = ((t === this.WATER ? 210 : 255) << 24) | (f(2) << 16) | (f(1) << 8) | f(0);
            }
        }
        tile.ctx.putImageData(img, 0, 0);
    },

    // Get solidity chunk for GPU lighting (0=pass-through, 255=solid)
    getSolidityChunk(startVx, startVy, width, height) {
        const n = width * height;
        if (!this._chunk || this._chunk.length < n) this._chunk = new Uint8Array(n);
        const data = this._chunk.subarray(0, n);
        for (let y = 0; y < height; y++) {
            const off = (startVy + y) * this.GRID_W + startVx;
            data.set(this.solidity.subarray(off, off + width), y * width);
        }
        return data;
    }
};
