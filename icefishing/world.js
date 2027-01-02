// world.js — The land, what stands on it, sky and mountains (terrain is in voxels.js)
const World = {
    TILE_SIZE: 40,
    WORLD_WIDTH: 5000,
    TOWN: 36,           // columns from the middle to where the last house stands
    WALL: 110,          // and to the gates. The shield of the Beacon ends just behind them.
    plus: 0,            // How often the game was won before this world
    columns: [],
    seed: 0,

    // Collections that all players share, see spatial_db.js. What stands
    // somewhere has x and y: the place of its feet.
    COLLECTIONS: ['trees', 'fishingHoles', 'campfires', 'tents', 'torches', 'groundItems', 'fishEggs', 'treeEggs', 'bridges', 'rocks',
        'rockEggs', 'chests', 'tombstones', 'gates', 'polarBearEggs', 'elevators', 'structures', 'vehicles', 'props', 'digs',
        'buildings', 'quests', 'dungeonStates', 'story', 'stock', 'people'],

    // Numbers by chance that are the same for the same seed
    random(seed) {
        let a = seed | 0;
        return () => {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    },

    // Where the town is
    originX() { return Climate.TOWN * this.TILE_SIZE; },

    // Smoothly cap terrain Y to stay within voxel grid bounds: the mines need what is below
    // Capping at [-650, 450] for a safe buffer
    smoothCapY(y) {
        const TOP_LIMIT = 450;
        const BOT_LIMIT = -650;
        const MARGIN = 100;

        if (y > TOP_LIMIT - MARGIN) {
            y = (TOP_LIMIT - MARGIN) + MARGIN * Math.tanh((y - (TOP_LIMIT - MARGIN)) / MARGIN);
        }
        if (y < BOT_LIMIT + MARGIN) {
            y = (BOT_LIMIT + MARGIN) + MARGIN * Math.tanh((y - (BOT_LIMIT + MARGIN)) / MARGIN);
        }
        return y;
    },

    generate(seed) {
        this.seed = seed || (Math.random() * 100000 | 0) + 1;
        Perlin.seed(this.seed);
        this.columns = [];
        const rng = this.random(this.seed);
        for (const name of this.COLLECTIONS) this[name] = SpatialSyncDB.createCollection(name);

        Story.generate();
        const centerCol = Climate.TOWN, { FORT, SEA, CAMP, HOLDS, PONDS } = Climate;

        // Ways into the ground: one in the town, one in the desert fortress, the
        // strongholds, and between them one about every 200 m
        const dungeonCols = [centerCol, FORT + 42, ...HOLDS];
        const clear = c => c > 60 && c < this.WORLD_WIDTH - 60 && (c < SEA[0] - 90 || c > SEA[1] + 40) && Math.abs(c - CAMP) > 45 && PONDS.every(([p]) => Math.abs(c - p) > 25) && dungeonCols.every((o, i) => Math.abs(o - c) > (i < 2 + HOLDS.length ? 150 : 130));
        for (const way of [1, -1]) {
            for (let c = centerCol; ;) {
                c += way * (200 + Math.floor((rng() - 0.5) * 40));
                if (c < 60 || c > this.WORLD_WIDTH - 60) break;
                for (const to of [0, 30, -30, 60, -60]) if (clear(c + to)) { dungeonCols.push(c + to); break; }
            }
        }
        // Small places with a trader: one on the way west, one before each stronghold
        const outposts = [1330, ...HOLDS.map(c => c - 62)].map(c => { const n = dungeonCols.slice(2 + HOLDS.length).reduce((a, b) => Math.abs(b - c) < Math.abs(a - c) ? b : a); return Math.abs(n - c) < 45 ? n + 55 : c; });

        Dungeons.init();

        // Linearly blends a plateau into the terrain
        const applyPlateau = (height, dist, flat, blend, target) => dist < flat ? target : dist < flat + blend ? target + (height - target) * (dist - flat) / blend : height;
        const nearest = (list, x) => list.reduce((d, c) => Math.min(d, Math.abs(c - x)), 9999);
        const ways = dungeonCols.slice(1);

        for (let x = 0; x < this.WORLD_WIDTH; x++) {
            const nx = x / 50;
            const elevation = Perlin.fbm(nx, 0, 5, 2.0, 0.5) * 1.2;
            const detail = Perlin.fbm(nx, 10, 3, 2.0, 0.4) * 0.3;
            const current = Math.abs(Perlin.fbm(nx, 50, 4, 3.0, 0.6));
            const zone = Climate.zoneOf(x), mild = Climate.line('mild', x), fromTown = x - centerCol, distFromCenter = Math.abs(fromTown);
            const dungeonDist = nearest(ways, x), holdDist = nearest(HOLDS, x), outpostDist = nearest(outposts, x), within = distFromCenter < this.WALL + 12;

            // The farther east, the higher the land. In the warm part it is gentle, with dunes in the desert.
            let height = (elevation + detail) * Difficulty.getTerrainMultiplier(x);
            if (mild) height += (Math.max(0.09, 0.2 + (elevation + detail) * 0.3 + (x < SEA[0] ? 0.09 * Math.sin(x / 7) : 0)) - height) * mild;
            // Within the gates there is a lake and some wood, no more
            if (within) height = Math.max(0.12, 0.22 + (elevation + detail) * 0.2);
            const lake = Math.min(fromTown - 57, 86 - fromTown);
            if (lake > 0) height = -Math.min(0.9, lake * 0.11);

            height = applyPlateau(height, dungeonDist, 10, 20, Math.max(0.15, height * 0.5 + 0.15));
            height = applyPlateau(height, holdDist, 30, 30, 0.5);
            height = applyPlateau(height, outpostDist, 9, 18, 0.3);
            height = applyPlateau(height, Math.abs(x - FORT - 4), 46, 20, 0.3);
            height = applyPlateau(height, Math.abs(x - CAMP), 12, 16, 0.25);
            height = applyPlateau(height, Math.abs(distFromCenter - this.WALL), 6, 8, 0.3);
            // The town takes precedence
            height = applyPlateau(height, distFromCenter, this.TOWN + 2, 18, 0.33 + (elevation + detail) * 0.03);
            // The sea and the ponds
            let open = false;
            const wet = Math.max(Math.min(x - SEA[0], SEA[1] - x), ...PONDS.map(([c, w]) => w / 2 - Math.abs(x - c)));
            if (wet > 0) { open = true; height = -Math.min(x < SEA[1] ? 1.6 : 0.7, 0.12 + wet * 0.13); } else if (wet > -8) height = Math.min(height, 0.05 - wet * 0.03);

            let type;
            if (height > 0.03) type = 'ground';
            else if (height > 0.01) type = 'shore';
            else type = open || (current > 0.35 && height < -0.5 && fromTown > this.WALL + 40 && zone !== 'deep') ? 'water' : 'ice';

            const surfaceY = this.smoothCapY(height * 300);
            this.columns.push({ x, surfaceY, height, type, current });

            if (type !== 'ground' || height <= 0.06 || distFromCenter < this.TOWN + 1 || outpostDist < 8 || Math.abs(x - CAMP) < 6 || Math.abs(x - FORT) < 38) continue;
            const at = x * this.TILE_SIZE + rng() * 20 - 10, wood = Perlin.fbm(nx, 100, 2, 2.0, 0.5) > 0;
            if (dungeonDist > 2 && (within ? rng() < 0.62 : zone === 'desert' ? rng() < 0.14 : wood && rng() < (zone === 'deep' ? 0.5 : 0.8))) this.trees.push({ id: 'tree_' + x, x: at, groundCol: x, type: (rng() * 3) | 0, alive: true });
            if (dungeonDist > 2 && height > 0.1 && rng() < (within ? 0.14 : 0.083)) this.rocks.push({ id: 'rock_' + x, x: at, groundCol: x, alive: true });
            if (rng() < (mild ? 0.012 : 0.035) && x > SEA[1] && distFromCenter > this.WALL + 40 && Math.abs(x - CAMP) > 60 && !Network.isClient) NPCs.spawn(NPCs.local('polar_bear', x * this.TILE_SIZE), x * this.TILE_SIZE, surfaceY, { id: 'pb_' + x });
        }

        // Old bridges, so that one gets over with a vehicle too
        for (const [id, c] of [['sea', (SEA[0] + SEA[1]) / 2], ...PONDS.map(([c], i) => ['pond_' + i, c])]) {
            let l = c, r = c;
            while (this.columns[l - 1].type === 'water') l--;
            while (this.columns[r + 1].type === 'water') r++;
            this.bridges.push({ id: 'bridge_' + id, x: (l + r) / 2 * this.TILE_SIZE, startCol: l, endCol: r, surfaceY: 6 });
        }

        // Gates at the edges of the town, with torches that never go out
        for (const [i, way] of [[1, -1], [2, 1]]) {
            const col = centerCol + way * (this.WALL - 1), x = col * this.TILE_SIZE, y = this.columns[col].surfaceY;
            this.gates.push({ id: 'gate_' + i, x, y, open: true, durability: 100, maxDurability: 100 });
            // A blue fire outside keeps most away, as long as it burns
            this.campfires.push({ id: 'fire_g' + i, x: x + way * 90, y: this.getSurfaceY(x + way * 90), fuel: 0, lit: false, isBlue: true, gate: true });
            this.torches.push({ id: 'torch_g' + i, x, y: y + 100, fuel: -1, lit: true, permanent: true });
        }
        const ogX = this.originX(), at = o => this.getSurfaceY(ogX + o);
        this.campfires.push({ id: 'fire_0', x: ogX - 120, y: at(-120), fuel: -1, lit: true, permanent: true });
        this.tents.push({ id: 'tent_0', x: ogX + 130, y: at(130), durability: -1, permanent: true });

        Town.generate(ogX, outposts.map(c => c * this.TILE_SIZE));
        for (const c of dungeonCols) Dungeons.build(c * this.TILE_SIZE);
        Story.land();
        Quests.generate();
        Shop.make();
    },

    getSurfaceY(worldX) {
        const bridge = this.getBridgeAt(worldX);
        if (bridge) return bridge.surfaceY;
        return this.groundY(worldX);
    },
    groundY(worldX) {
        const colIdx = Math.floor(worldX / this.TILE_SIZE);
        if (colIdx < 0 || colIdx >= this.WORLD_WIDTH - 1) return 0;
        const getY = col => col.type === 'ice' ? 6 : col.type === 'water' ? 2 : col.surfaceY;
        const y0 = getY(this.columns[colIdx]), y1 = getY(this.columns[colIdx + 1]);
        return y0 + (y1 - y0) * ((worldX / this.TILE_SIZE) - colIdx);
    },

    getBridgeAt(worldX) {
        if (!this.bridges.length) return null;
        const colIdx = Math.round(worldX / this.TILE_SIZE);
        for (const b of this.bridges) if (colIdx >= b.startCol && colIdx <= b.endCol) return b;
        return null;
    },
    isBridgeAt(worldX) { return !!this.getBridgeAt(worldX); },

    getColumnAt(worldX) {
        return this.columns[Math.round(worldX / this.TILE_SIZE)] || null;
    },
    isOpenWater(worldX) {
        return this.getColumnAt(worldX)?.type === 'water' && !this.isBridgeAt(worldX);
    },

    getWaterDepth(worldX) {
        const col = this.getColumnAt(worldX);
        if (!col || (col.type !== 'water' && col.type !== 'ice')) return 100; // default for non-water
        return -col.surfaceY;
    },

    // The nearest of a collection that is within reach, also up and down
    closest(collection, x, y, reach, good = null) {
        let best = null, dist = reach;
        for (const e of collection.near(x - reach, x + reach)) {
            const d = Math.abs(e.x - x), ey = e.y ?? this.columns[e.groundCol]?.surfaceY ?? 0;
            if (d < dist && Math.abs(ey - y) < 70 && (!good || good(e))) { best = e; dist = d; }
        }
        return best;
    },

    // ---- putting things somewhere (y is where one stands)

    addFishingHole(worldX) {
        const col = this.getColumnAt(worldX);
        if (!col || col.type !== 'ice' || this.fishingHoles.near(worldX - this.TILE_SIZE, worldX + this.TILE_SIZE).length) return false;
        return this.fishingHoles.push({ x: worldX, y: 0 });
    },

    addBridge(worldX, dry = false) {
        const colIdx = Math.round(worldX / this.TILE_SIZE);
        const col = this.getColumnAt(worldX);
        if (!col || col.type !== 'water') return false;

        // Check if there's already a bridge at this exact spot
        for (const b of this.bridges) {
            if (colIdx >= b.startCol && colIdx <= b.endCol) return false;
        }

        // Expand left to find start of water or an existing bridge
        let leftCol = colIdx;
        while (leftCol > 0 && this.columns[leftCol - 1].type === 'water') {
            const hasBridge = this.bridges.some(b => (leftCol - 1) >= b.startCol && (leftCol - 1) <= b.endCol);
            if (hasBridge) break;
            leftCol--;
        }

        // Expand right to find end of water or an existing bridge
        let rightCol = colIdx;
        while (rightCol < this.WORLD_WIDTH - 1 && this.columns[rightCol + 1].type === 'water') {
            const hasBridge = this.bridges.some(b => (rightCol + 1) >= b.startCol && (rightCol + 1) <= b.endCol);
            if (hasBridge) break;
            rightCol++;
        }

        if (dry) return { startCol: leftCol, endCol: rightCol };
        // Bridges always span the gap and sit at ice level (6)
        return this.bridges.push({ x: (leftCol + rightCol) / 2 * this.TILE_SIZE, startCol: leftCol, endCol: rightCol, surfaceY: 6, born: Survival.time });
    },

    addCampfire(x, y, isBlue = false) {
        return this.campfires.push({ x, y, fuel: 50, lit: false, permanent: false, isBlue, born: Survival.time });
    },
    addTorch(x, y, fuel = 100, lit = false) {
        return this.torches.push({ x, y, fuel, lit });
    },
    addGroundItem(x, item, y = null) {
        if (!item || !this.getColumnAt(x)) return false;
        return this.groundItems.push({ x, y: y ?? this.getSurfaceY(x), item: { ...item } });
    },
    addTent(x, y, durability = 5) {
        if (this.closest(this.tents, x, y, this.TILE_SIZE * 3)) return false;
        return this.tents.push({ x, y, durability });
    },
    addChest(x, y) {
        if (this.closest(this.chests, x, y, 36)) return false;
        return this.chests.push({ x, y, inventory: new Array(40).fill(null), born: Survival.time });
    },
    addTombstone(x, y, items) {
        const inventory = new Array(40).fill(null);
        items.slice(0, 40).forEach((item, i) => { inventory[i] = item; });
        // The oldest ones fall apart
        while (this.tombstones.length >= 20) this.tombstones.remove(this.tombstones[0]);
        return this.tombstones.push({ x, y, inventory });
    },

    // ---- what a place is like

    getGateNear(worldX) {
        return this.gates.near(worldX - 60, worldX + 60)[0] || null;
    },
    // What stands in the way up on the land
    blockAt(worldX) {
        for (const g of this.gates.near(worldX - 30, worldX + 30)) if (!g.open) return g;
        for (const s of this.structures.near(worldX - 12, worldX + 12)) if (Build.blocks(s) && !s.under) return s;
        return null;
    },
    // A roof over the head, and how good it is
    shelterAt(x, y) {
        for (const s of this.structures.near(x - 42, x + 42)) {
            const kind = Build.KINDS[s.kind];
            if (kind.shelter && Math.abs(s.x - x) < kind.w / 2 - 6 && Math.abs(s.y - y) < 40) return { name: kind.name, cold: kind.shelter, bed: true };
        }
        for (const t of this.tents.near(x - 30, x + 30)) if (Math.abs(t.y - y) < 40) return { name: 'TENT', cold: 0.3, bed: true };
        return null;
    },
    // Warmth of fires and torches, in points a second
    heatAt(x, y) {
        let heat = 0;
        for (const f of this.campfires.near(x - 80, x + 80)) if (f.lit && Math.abs(f.y - y) < 70) heat = 8;
        if (!heat) for (const t of this.torches.near(x - 60, x + 60)) if (t.lit && Math.abs(t.y - y) < 70) heat = 4;
        return heat;
    },

    // ---- telling all players

    // A message, for those near x or for everyone
    tell(text, time = 2, x = null, from = null) {
        this.show(text, time, x);
        if (Network.isClient) Network.sendToHost({ t: 'tell', text, time }); else Network.tell({ t: 'message', text, time, x }, from);
    },
    show(text, time, x = null) {
        Seats.each(() => { if (x === null || Math.abs(Player.x - x) < 1600) Game.showMessage(text, time); });
    },
    // Something to see and hear
    fx(what, x, y, more = {}) {
        const d = { what, x, y, ...more };
        Effects.play(d);
        if (Network.isClient) Network.sendToHost({ t: 'fx', d }); else Network.fx(d);
    },

    // ---- drawing

    render(ctx, view, timeOfDay) {
        const { camera, width, height } = view;
        const baseY = height * 0.6;
        const dayMix = Math.max(0, Math.min(1, Math.sin(timeOfDay * Math.PI)));
        // A warm haze in the desert, clear blue over the green land, pale over the snow
        const [r, g, b] = this.tint(camera.x), skyR = Math.round(10 + 174 * dayMix * r), skyG = Math.round(14 + 198 * dayMix * g), skyB = Math.round(26 + 206 * dayMix * b);
        const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
        skyGrad.addColorStop(0, `rgb(${skyR},${skyG},${skyB})`);
        skyGrad.addColorStop(1, `rgb(${Math.round(skyR * 0.7)},${Math.round(skyG * 0.7)},${Math.round(skyB * 0.8)})`);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, height);
        this.renderMountains(ctx, camera, width, height, baseY, dayMix);
    },

    tint(x) {
        const snow = Climate.snow(x), sand = Math.max(0, Math.min(1, (Climate.SEA[1] + 60 - Climate.col(x)) / 120)), green = 1 - snow - sand;
        return [snow + 1.25 * sand + 0.68 * green, snow + 1.02 * sand + 0.97 * green, snow + 0.72 * sand + 1.1 * green];
    },

    renderMountains(ctx, camera, canvasW, canvasH, baseY, dayMix) {
        const [r, g, b] = this.tint(camera.x), c = (x, y, z) => `rgb(${Math.round(x * r)},${Math.round(y * g)},${Math.round(z * b)})`;
        const farCol = Math.round(40 + 60 * dayMix);
        const farColB = Math.round(50 + 80 * dayMix);
        ctx.fillStyle = c(farCol, farCol + 10, farColB + 30);
        ctx.beginPath(); ctx.moveTo(0, canvasH);
        for (let x = 0; x < canvasW + 30; x += 30) {
            const wx = (x + camera.x * 0.1) / 200;
            // Vertical parallax for far mountains (10% tracking)
            ctx.lineTo(x, baseY + camera.y * 0.1 - Perlin.fbm(wx, 200, 3, 2.0, 0.5) * 120 - 140);
        }
        ctx.lineTo(canvasW + 30, canvasH); ctx.fill();

        const nearCol = Math.round(60 + 80 * dayMix);
        const nearColB = Math.round(70 + 90 * dayMix);
        ctx.fillStyle = c(nearCol, nearCol + 5, nearColB + 20);
        ctx.beginPath(); ctx.moveTo(0, canvasH);
        for (let x = 0; x < canvasW + 20; x += 20) {
            const wx = (x + camera.x * 0.3) / 150;
            // Vertical parallax for near mountains (30% tracking)
            ctx.lineTo(x, baseY + camera.y * 0.3 - Perlin.fbm(wx, 300, 3, 2.0, 0.5) * 80 - 30);
        }
        ctx.lineTo(canvasW + 20, canvasH); ctx.fill();
    },

    // Stars, the moon and northern lights are brighter than the dark of the
    // night, so they come on top of it, wherever no land is in front
    renderNightSky(ctx, view) {
        const t = Survival.sky, dark = Math.max(0, Math.min(1, (Math.abs(t - 0.5) - 0.27) * 9)) * (Survival.stormActive ? 0.15 : 1);
        if (dark < 0.05 || !Creative.draws('stars')) return;
        const { camera, width, height } = view, base = height * 0.6 + camera.y;
        const land = x => base - this.groundY(camera.x - width / 2 + x);
        const moon = Moons.now();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (!moon && Survival.dayCount % 2 === 0 && Climate.snow(camera.x) > 0.5) {
            for (let x = 0; x < width; x += 14) {
                const w = (x + camera.x * 0.05) / 260, y = height * 0.14 + Math.sin(w + Survival.time * 0.05) * 30 + Math.sin(w * 2.7 - Survival.time * 0.09) * 14 + camera.y * 0.1;
                const h = 60 + Math.sin(w * 5 + Survival.time * 0.4) * 26, a = dark * 0.16 * (0.6 + 0.4 * Math.sin(w * 1.7 + Survival.time * 0.13));
                if (land(x) < y + h) continue;
                const g = ctx.createLinearGradient(0, y, 0, y + h);
                g.addColorStop(0, 'rgba(90,60,190,0)'); g.addColorStop(0.5, `rgba(60,230,150,${a})`); g.addColorStop(1, 'rgba(40,220,160,0)');
                ctx.fillStyle = g; ctx.fillRect(x, y, 15, h);
            }
        }
        for (let i = 0; i < 90; i++) {
            const x = ((i * 7919 % 1000) / 1000 * (width + 60) - camera.x * 0.02 % (width + 60) + (width + 60) * 2) % (width + 60) - 30, y = (i * 104729 % 1000) / 1000 * height * 0.5 + camera.y * 0.1;
            if (y > land(x) - 40) continue;
            ctx.globalAlpha = dark * (0.35 + 0.35 * Math.sin(Survival.time * 1.5 + i * 2.1));
            ctx.fillStyle = moon ? moon.color : '#dfe9ff';
            ctx.fillRect(x, y, 1 + (i % 7 === 0), 1 + (i % 7 === 0));
        }
        const mt = ((t + 0.5) % 1 - 0.2) / 0.6, mx = width * mt, my = height * (0.34 - Math.sin(Math.max(0, Math.min(1, mt)) * Math.PI) * 0.22) + camera.y * 0.1;
        if (my < land(mx) - 60) {
            ctx.globalAlpha = dark;
            this.glow(ctx, mx, my, 60, moon ? moon.glow : '150,180,230');
            ctx.fillStyle = moon ? moon.disc : '#e8eefc';
            ctx.beginPath(); ctx.arc(mx, my, 13, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    },

    // Everything that stands around
    renderObjects(ctx, view) {
        const x0 = view.camera.x - view.width / 2 - 100, x1 = view.camera.x + view.width / 2 + 100;
        const see = (col, f) => { for (const e of col.near(x0, x1)) { const s = Game.worldToScreen(e.x, e.y ?? this.columns[e.groundCol].surfaceY); if (s.y > -200 && s.y < view.height + 200) f(e, s.x, s.y); } };
        // What has just been built comes up with a bounce
        const grow = (e, x, y, f) => {
            const t = e.born ? (Survival.time - e.born) / 0.45 : 1;
            if (!(t >= 0 && t < 1)) return f();
            const k = 1 + Math.sin(t * Math.PI) * 0.18 - (1 - t) * (1 - t);
            ctx.save(); ctx.translate(x, y); ctx.scale(2 - k > 0 ? Math.min(1.25, 2 - k) : 1, Math.max(0.05, k)); ctx.translate(-x, -y); f(); ctx.restore();
        };

        Dungeons.render(ctx, view);
        see(this.fishingHoles, (h, x, y) => Assets.draw(ctx, 'fishing_hole', x - 24, y - 12, 48, 24));
        for (const b of this.bridges) {
            const w = (b.endCol - b.startCol + 1) * this.TILE_SIZE + 24, s = Game.worldToScreen((b.startCol + b.endCol) / 2 * this.TILE_SIZE, b.surfaceY);
            if (s.x + w / 2 < -80 || s.x - w / 2 > view.width + 80) continue;
            for (let i = Math.max(0, Math.floor((w / 2 - s.x - 160) / 160) * 160); i < w && s.x - w / 2 + i < view.width; i += 160) Assets.draw(ctx, 'simple_bridge', s.x - w / 2 + i, s.y - 12, Math.min(160, w - i), 24);
        }
        for (const l of this.elevators.near(x0, x1)) {
            const s = Game.worldToScreen(l.x, l.y);
            for (let h = 0; h < l.h; h += 20) if (s.y - h > -30 && s.y - h - 20 < view.height) Assets.draw(ctx, 'ladder', s.x - 14, s.y - h - 20, 28, 20);
        }
        Town.render(ctx, x0, x1);
        for (const d of Dungeons.dungeons) if (d.worldX > x0 && d.worldX < x1) { const s = Game.worldToScreen(d.worldX, d.surfaceY); Dungeons.renderEntrance(ctx, d, s.x, s.y); }

        see(this.tents, (t, x, y) => Assets.draw(ctx, 'tent', x - 40, y - 47, 80, 52));
        see(this.trees, (t, x, y) => {
            if (t.alive) { const shake = t._shake > Survival.time ? Math.sin(Survival.time * 60) * 2 * (t._shake - Survival.time) / 0.3 : 0; this.renderTree(ctx, x, y, t.type, 1, shake, t.x); return; }
            // Falls over, then it is gone
            const age = Survival.time - (t.felled ?? -99);
            if (age >= 0 && age < 1.1) {
                ctx.save(); ctx.globalAlpha = Math.min(1, (1.1 - age) * 4);
                ctx.translate(x, y); ctx.rotate((t.fallTo || 1) * Math.PI / 2 * Math.min(1, age * age * 1.6)); this.renderTree(ctx, 0, 0, t.type, 1, 0, 0, t.x); ctx.restore();
            }
            ctx.fillStyle = '#5a3a20'; ctx.fillRect(x - 5, y - 7, 10, 8); ctx.fillStyle = '#c09060'; ctx.fillRect(x - 5, y - 8, 10, 2);
        });
        see(this.rocks, (r, x, y) => { if (r.alive) Assets.draw(ctx, Climate.snow(r.x) < 0.5 ? 'rock~bare' : 'rock', x - 24 + (r._shake > Survival.time ? Math.sin(Survival.time * 70) * 1.5 : 0), y - 42, 48, 48); });
        see(this.rockEggs, (r, x, y) => { ctx.globalAlpha = 0.6; Assets.draw(ctx, 'rock', x - 6, y - 10, 12, 12); ctx.globalAlpha = 1; });
        see(this.treeEggs, (t, x, y) => this.renderTree(ctx, x, y, t.type || 0, 0.2, 0, 0, t.x));
        see(this.structures, (s, x, y) => grow(s, x, y, () => Build.renderStructure(ctx, s, x, y)));
        see(this.props, (p, x, y) => Dungeons.renderProp(ctx, p, x, y));
        see(this.campfires, (f, x, y) => grow(f, x, y, () => this.renderCampfire(ctx, x, y, f)));
        see(this.torches, (t, x, y) => this.renderTorch(ctx, x, y, t));
        see(this.chests, (c, x, y) => grow(c, x, y, () => Assets.draw(ctx, c.loot && !c.opened ? 'item_chest' : 'chest', x - 20, y - 27, 40, 28)));
        see(this.tombstones, (t, x, y) => Assets.draw(ctx, 'tombstone', x - 24, y - 31, 48, 33));
        if (Story.lostShown) see(this.people, (p, x, y) => {
            Assets.draw(ctx, 'player_idle_' + (4 + p.look), x - 19, y - 54, 38, 54, Math.floor(Survival.time * 4 + p.look) % 6);
            ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe070'; ctx.fillText('!', x, y - 62 + Math.sin(Survival.time * 4) * 2); ctx.textAlign = 'left';
        });
        Story.renderShield(ctx, view);
        see(this.groundItems, (g, x, y) => Inventory.renderItemIcon(ctx, g.item, x - 12, y - 24 + Math.sin(Survival.time * 3 + g.x) * 2, 24));
        see(this.gates, (g, x, y) => {
            Assets.draw(ctx, g.open ? 'gate_open' : 'gate_closed', x - 64, y - 126, 128, 128);
            if (g.durability <= 0) {
                ctx.font = '10px monospace'; ctx.textAlign = 'center';
                ctx.fillStyle = 'red'; ctx.fillText('BROKEN', x, y - 145);
                ctx.fillStyle = 'white'; ctx.fillText('Repair it with firewood or rock', x, y - 132);
                ctx.textAlign = 'left';
            } else if (g.durability < g.maxDurability) this.bar(ctx, x, y - 138, 40, 5, g.durability / g.maxDurability);
        });
    },

    renderTree(ctx, x, y, type, scale = 1.0, lean = 0, seed = 0, at = seed) {
        const pic = Climate.tree(at), s = (1 + type * 0.2) * scale, sway = scale === 1 && seed ? Math.sin(Survival.time * 1.1 + seed) * (Survival.stormActive ? 2.4 : 0.7) : 0;
        if (!lean && !sway) { Assets.draw(ctx, pic, x - 24 * s, y - 96 * s + 5, 48 * s, 96 * s); return; }
        ctx.save();
        ctx.transform(1, 0, -(lean + sway) / 90, 1, x, y + 5);
        Assets.draw(ctx, pic, -24 * s, -96 * s, 48 * s, 96 * s);
        ctx.restore();
    },

    renderCampfire(ctx, x, y, fire) {
        const kind = fire.isBlue ? 'campfire_blue' : 'campfire', now = Date.now();
        if (fire.lit) {
            const t = now / 100 + x, fl = Math.sin(t) * 3;
            ctx.globalAlpha = 0.8 + fl * 0.06;
            this.glow(ctx, x, y - 15, 60, fire.isBlue ? '60,150,255' : '255,130,20');
            ctx.globalAlpha = 1;
            Assets.draw(ctx, kind + '_anim', x - 24, y - 46, 48, 48, Math.floor(now / 150 + fire.x) % 6);
            ctx.fillStyle = fire.isBlue ? '#9fe0ff' : '#ffdd44';
            for (let i = 0; i < 3; i++) ctx.fillRect(x + Math.sin(t + i * 2) * 6, y - 20 - Math.abs(Math.sin(t * 1.5 + i)) * 15, 2, 2);
        } else Assets.draw(ctx, kind + '_off', x - 24, y - 46, 48, 48);
        if (!fire.permanent) this.bar(ctx, x, y - 55, 24, 4, fire.fuel / 100, ['#ffcc00', '#cc6600', '#cc3300']);
    },

    // A soft light, painted once for each colour
    _glows: {},
    glow(ctx, x, y, r, rgb) {
        let c = this._glows[rgb];
        if (!c) {
            c = this._glows[rgb] = document.createElement('canvas');
            c.width = c.height = 64;
            const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 2, 32, 32, 32);
            f.addColorStop(0, `rgba(${rgb},0.42)`); f.addColorStop(1, `rgba(${rgb},0)`);
            g.fillStyle = f; g.fillRect(0, 0, 64, 64);
        }
        ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
    },

    bar(ctx, x, y, w, h, part, [good, less, bad] = ['#00ff00', '#ffcc00', '#cc3300']) {
        const p = Math.max(0, Math.min(1, part));
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
        ctx.fillStyle = p > 0.5 ? good : p > 0.2 ? less : bad;
        ctx.fillRect(x - w / 2, y, w * p, h);
    },

    renderTorch(ctx, x, y, torch) {
        if (torch.lit) {
            ctx.globalAlpha = 0.75 + Math.sin(Date.now() / 100 + x) * 0.08;
            this.glow(ctx, x, y - 20, 35, '255,140,30');
            ctx.globalAlpha = 1;
        }
        Assets.draw(ctx, torch.lit ? 'torch' : 'torch_off', x - 12, y - 24, 24, 24);
        if (!torch.permanent) this.bar(ctx, x, y - 34, 18, 3, torch.fuel / 100, ['#ffcc00', '#cc6600', '#cc3300']);
    },

    update(dt) {
        while ((this.digsDone || 0) < this.digs.length) { const d = this.digs[this.digsDone++]; if (!d._done) Voxels.dig(d.x, d.y, d.w, d.h, true); }
        if (!Network.isHost) return;
        for (const [col, what] of [[this.campfires, 'fire'], [this.torches, 'torch']]) {
            for (let i = col.length - 1; i >= 0; i--) {
                const f = col[i];
                if (!f.lit || f.permanent) continue;
                // Those at the gates last for three common nights
                if (f.gate && !Moons.now()) { if (!Survival.isNight) continue; f.fuel += dt * 0.53; }
                f.fuel -= dt * (Moons.has('cold') && f.y > this.groundY(f.x) - 30 ? 1.8 : 0.8);
                if (f.fuel > 0) continue;
                this.fx('poof', f.x, f.y + 8);
                if (f.gate) { f.lit = false; f.fuel = 0; } else col.splice(i, 1);
            }
        }
    }
};
