// game.js — Main game loop, camera, views and HUD. Keys and controllers: controls.js
const Game = {
    canvas: null,
    ctx: null,
    originX: 0,
    tick: 0,

    lastTime: 0,
    nextFrameTime: 0,
    fps: 0,
    fpsFrames: 0,
    fpsLastTime: 0,
    fpsLocked: true,
    targetFPS: 60,
    running: false,
    away: false,   // The page is not to be seen
    world: '',     // Another one for each world that was begun
    renderMode: 0, // 0 = normal lighting, 1 = full bright
    res: 1,        // Less than 1 on slow machines

    // In the view of whoever plays now
    worldToScreen(worldX, worldY) {
        const s = Seats.cur;
        return { x: worldX - s.camera.x + s.width / 2, y: s.height * 0.6 - worldY + s.camera.y };
    },

    viewY() { return Seats.cur.camera.y; },

    init(saved = null, then = null) {
        const startBtn = document.getElementById('start-btn');
        if (startBtn) startBtn.innerText = 'LOADING...';
        Assets.init(() => {
            this.canvas = document.getElementById('game');
            this.ctx = this.canvas.getContext('2d', { alpha: false });
            window.addEventListener('resize', () => this.resize());
            window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
            document.addEventListener('visibilitychange', () => this.hidden());
            window.addEventListener('pagehide', () => { Save.write(); Save.guest(); if (Network.isHost) Network.quit(); });
            Controls.init(this.canvas);
            Lighting.init();
            Menu.apply();
            this.startNewGame(saved);
            const titleScreen = document.getElementById('title-screen');
            if (titleScreen) titleScreen.style.display = 'none';
            Touch.awake();
            then?.();
        });
    },

    // Others go on playing while the host looks at another tab. Alone the world waits.
    hidden() {
        this.away = document.hidden;
        if (this.away) {
            Sound.hush(); Save.write(); Save.guest(); Touch.rest();
            // Nobody holds a key while away
            for (const s of Seats.list) { s.keys = {}; s.keysJustPressed = {}; s.axis = 0; }
            Controls.typed = {};
            if (Network.isClient && !Network.waiting) { Network.flush(); Network.report(performance.now(), true); }
            if (Network.isHost && Network.connections.length) Network.startWorker();
        } else { Network.stopWorker(); this.lastTime = performance.now(); this.slowFrom = this.lastTime + 3000; Touch.awake(); }
    },

    resize() {
        // Not more dots than a Full HD screen has: a television would have four times as many
        const w = window.innerWidth, h = window.innerHeight, small = Math.min(w, h) < 500, most = small ? 1.5e6 : 1920 * 1200, k = Math.min(window.devicePixelRatio || 1, Math.max(1, Math.sqrt(most / (w * h)))) * this.res;
        this.dots = k; // Of the canvas for each of the page
        this.canvas.width = Math.max(320, Math.round(w * k));
        this.canvas.height = Math.max(200, Math.round(h * k));
        Assets._sized.clear();
        Seats.arrange();
    },

    startNewGame(saved = null) {
        if (this.loopId !== undefined) cancelAnimationFrame(this.loopId);
        this.running = false; // Temporarily stop loop logic before full reset
        const world = Network.isClient ? World.seed : saved ? saved.seed : (new URLSearchParams(location.search).get('seed') | 0) || 0;

        Seats.start(Math.max(1, Math.min(Seats.MAX, Menu.set.players)));
        Survival.init();
        Effects.init();
        SpatialSyncDB.reset();
        SpatialSyncDB._isApplyingPatch = true;
        this.originX = Difficulty.originX = World.originX();
        World.digsDone = 0;
        if (!Network.isClient) World.plus = saved?.plus || 0;
        Creative.init();
        this.renderMode = 0;
        Object.assign(Story, { _burnt: 0, _low: 0, _since: 0, _warned: 0 });
        Moons.then = null;
        NPCs.init();
        World.generate(world);
        Voxels.generate();
        SpatialSyncDB._isApplyingPatch = false;
        // A guest only brings what it carries: the world comes from the host
        if (saved?.world) Save.restore(saved);
        else if (saved?.vehicles && Network.isHost) Story.arrive(saved);
        Lake.generate();

        Save.others = saved?.seats.slice(Seats.list.length) || [];
        Seats.each(s => {
            this.outfit();
            Player.init(this.originX + 40 + s.i * 24);
            s.fresh = !saved?.seats[s.i] || saved.seats[s.i].dead;
            if (s.fresh) Story.place(s.i);
            if (saved?.seats[s.i]) Save.seat(saved.seats[s.i]);
            s.camera.x = Player.x; s.camera.y = Player.y;
            this.showMessage(World.plus && saved && !saved.world ? `New game +${World.plus}. The same winter, but it remembers you. Go east.` : saved ? saved.world ? `Day ${Survival.dayCount}. Welcome back.` : 'Welcome back. You have what you had.' : `The last town. Its shield holds as long as the Beacon is fed. ${Controls.label('KeyE')} opens the bag.`, 6);
        });
        Controls.deal();
        this.resize();
        this.players();

        this.running = true;
        if (Network.isHost) { this.world = SpatialSyncDB.generateId(); Network.begun(); } else Network.ready();

        this.lastTime = performance.now();
        this.slowFrom = this.lastTime + 3000;
        this.loopId = requestAnimationFrame(t => this.loop(t));
    },

    // Fresh things for one who plays
    outfit() {
        for (const m of [Shop, RepairShop, Crafting, Anvil, Fishing, Board, Actions]) m.init();
        ChestUI.isOpen = false;
        ChestUI.currentChest = null;
        Build.active = false;
        Inventory.starter();
        const s = Seats.cur;
        s.gameOver = false; s.messageTimer = 0; s.tutorialShown = {}; s.grave = null;
    },
    // Everything one has goes into a tombstone
    drop() {
        this.closeMenus();
        const items = [...Inventory.hotbar, ...Inventory.bag, Inventory.secondHand, Inventory.clothing].filter(i => i), x = Player.x;
        Inventory.init();
        if (!items.length) return;
        const y = Player.under ? Caves.floorBelow(x, Player.y + 4) ?? Player.y : World.isOpenWater(x) ? 6 : World.getSurfaceY(x);
        World.addTombstone(x, y, items);
        Seats.cur.grave = { x, y };
    },

    // ---- the loop

    loop(timestamp, fromWorker = false) {
        if (!this.running) return;
        // If the worker triggered this, but the tab is currently active, ignore it so requestAnimationFrame can handle smooth vsync.
        if (fromWorker && !document.hidden) return;
        const again = () => { if (!fromWorker) this.loopId = requestAnimationFrame(t => this.loop(t)); };

        if (this.fpsLocked && !fromWorker) {
            if (!this.nextFrameTime) this.nextFrameTime = timestamp;
            const frameDelay = 1000 / this.targetFPS;
            // 40% frame delay tolerance prevents rejecting native 60Hz
            // requestAnimationFrame timings due to browser jitter,
            // while successfully throttling 120Hz/144Hz setups to 60 FPS.
            if (timestamp < this.nextFrameTime - frameDelay * 0.4) { again(); return; }
            this.nextFrameTime += frameDelay;
            // Catch up if execution paused (e.g. background tab)
            if (timestamp > this.nextFrameTime + frameDelay * 2) this.nextFrameTime = timestamp;
        } else if (!fromWorker) this.nextFrameTime = 0; // reset for clean lock re-entry

        const dt = Math.max(0.001, Math.min((timestamp - this.lastTime) / 1000, 0.05));
        this.lastTime = timestamp;

        this.fpsFrames++;
        if (!this.fpsLastTime) this.fpsLastTime = timestamp;
        if (timestamp - this.fpsLastTime >= 1000) {
            this.fps = Math.round(this.fpsFrames * 1000 / (timestamp - this.fpsLastTime));
            // Clamp jitter around the lock to 60 for consistency
            if (this.fpsLocked && Math.abs(this.fps - this.targetFPS) <= 2) this.fps = this.targetFPS;
            this.fpsFrames = 0;
            this.fpsLastTime = timestamp;
            this.pace(timestamp);
        }

        try {
            if (!fromWorker) Controls.frame(timestamp);
            if (!this.running) return;
            if (!this.paused()) this.update(dt);
            if (!document.hidden) this.render();
        } catch (e) {
            // One bad picture does not end the game
            if (this._error !== e.message) { this._error = e.message; console.error(e); }
        }
        Network.tick(timestamp);
        again();
    },
    paused() { return Network.waiting || !!Menu.open && !Network.isClient && !Network.connections.length; },

    // Too slow for some seconds: draw less
    pace(now) {
        if (Menu.set.graphics !== 'auto' || document.hidden || now < this.slowFrom || this.fps >= 48) { this._slow = 0; return; }
        if ((this._slow = (this._slow || 0) + 1) < 2) return;
        this._slow = 0;
        this.slowFrom = now + 2000;
        if (this.fps < 25) Lighting.slower(); // Two steps at once
        if (!Lighting.slower() && this.res > 0.55) { this.res -= 0.15; this.resize(); }
    },

    update(dt) {
        this.tick++;
        // Who is away stands there, and nothing happens to them
        if (!this.away) Seats.each(s => this.updateSeat(s, dt));
        this.players();

        Survival.update(dt);
        World.update(dt);
        Lake.update(dt);
        NPCs.update(dt);
        Dungeons.update(dt);
        Town.update(dt);
        Story.update(dt);
        Vehicles.update(dt);
        if (Network.isHost) Build.tick(dt);
        Effects.update(dt);

        Smooth.update(this.lastTime);
        Seats.each(s => {
            Survival.air(s, dt);
            this.follow(s, dt);
            if (Player.isDead && !s.gameOver) { this.drop(); s.gameOver = true; }
            if (s.messageTimer > 0) s.messageTimer -= dt;
            s.shake = Math.max(0, s.shake - dt * 2.2);
        });
    },

    // Everyone here, as the others see them
    players() {
        Seats.each(s => {
            const p = SpatialSyncDB.player(Seats.idOf(s)), now = Player.shown();
            for (const k in now) if (p[k] !== now[k]) p[k] = now[k];
        });
    },

    updateSeat(s, dt) {
        if (s.gameOver) return;
        const just = s.keysJustPressed, solo = !Network.online;
        if (Inventory.named > 0) Inventory.named -= dt;

        if (ChestUI.isOpen && Network.online && ChestUI.gone()) { this.closeMenus(); this.showMessage('It is gone.', 1.5); }
        if (this.menuOpen()) {
            // Walking away closes them
            const at = Board.isOpen || Shop.isOpen || RepairShop.isOpen ? (Board.isOpen ? Board : Shop.isOpen ? Shop : RepairShop).at : ChestUI.isOpen ? ChestUI.currentChest?.x : null;
            if (just.KeyF && ChestUI.isOpen) ChestUI.takeAll();
            else if (just.KeyW || just.KeyS || just.KeyA || just.KeyD || just.KeyE || just.Back || just.KeyB || at !== null && Math.abs(Player.x - at) > 130) this.closeMenus();
            Player.update(dt, {}, {});
            Survival.seat(dt);
            return;
        }

        // For testing, only alone
        if (solo && Creative.on && just.KeyY) { Creative.act('bright'); this.showMessage(this.renderMode ? 'Full Brightness ON' : 'Full Brightness OFF', 1.5); }
        if (solo && just.KeyU) { Player.debugSpeed = !Player.debugSpeed; this.showMessage(Player.debugSpeed ? 'Speed Boost ON' : 'Speed Boost OFF', 1.5); }
        if (solo && just.KeyI) { Player.godMode = !Player.godMode; this.showMessage(Player.godMode ? 'God Mode ON' : 'God Mode OFF', 1.5); }

        Fishing.update(dt, s.keys, just);
        if (just.KeyE && !Fishing.active) Inventory.toggle();
        else if (just.KeyB && !Player.ride && !Fishing.active) { if (Build.active) Build.stop(); else Crafting.toggle(); }
        // Moving stops what one is doing
        if (Math.abs(s.axis) > 0.4 && Player.actionTimer > 0) Player.cancelAction();

        Player.update(dt, s.keys, just);
        Actions.update(dt, s.keys, just);
        Build.update(dt);
        Survival.seat(dt);
        this.checkTutorials(s);
    },

    // The camera runs ahead a little when one is fast
    follow(s, dt) {
        const c = s.camera, ahead = Player.ride ? Player.vx * 0.42 : Player.vx * 0.12, k = 1 - Math.exp(-dt * 7);
        s._ahead = (s._ahead || 0) + (Math.max(-s.width * 0.25, Math.min(s.width * 0.25, ahead)) - (s._ahead || 0)) * (1 - Math.exp(-dt * 2));
        // Deep water is looked into while fishing
        const y = Fishing.active ? Player.y - Math.min(140, Fishing.baitDepth / 100 * World.getWaterDepth(Fishing.hole.x) * 0.5) : Player.y;
        if (Math.abs(Player.x - c.x) > s.width || Math.abs(Player.y - c.y) > 900) { c.x = Player.x; c.y = Player.y; s._ahead = 0; }
        // Onto a ladder one glides, and is not there at once
        s.slide = Math.abs(s.slide || 0) > 0.3 ? s.slide * Math.exp(-dt * 9) : 0;
        c.x = Player.x + s._ahead + s.slide;
        c.y += (y - c.y) * k;
    },

    checkTutorials(s) {
        const col = World.getColumnAt(Player.x), seen = s.tutorialShown, key = k => Controls.label(k);
        const tell = (name, text, time = 5) => { if (!seen[name] && s.messageTimer <= 0) { seen[name] = true; this.showMessage(text, time); } };
        if (col?.type === 'ice' && !Player.under) tell('ice', `Ice! Hold the ICE DRILL and ${key('Use')} to make a fishing hole.`);
        if (Player.stats.warmth < 45) tell('cold', `Getting cold! Build a campfire (${key('KeyB')}) and stand next to it.`);
        if (Player.stats.hunger < 40) tell('hungry', 'Getting hungry! Catch fish and hold it near a fire to cook it.');
        if (Player.stats.thirst < 40) tell('thirsty', Climate.snow(Player.x) < 0.5 ? 'Thirsty! Drink at a pond, at the sea or at a well. In the heat one needs more.' : `Thirsty! ${key('KeyF')} eats snow (costs warmth). A hole in the ice has more.`);
        if (Player.stats.sleep < 30) tell('sleepy', 'Tired! Sleep in a tent or a cabin.');
        if (Story.phase === 'town' && Survival.time > 9 && Player.ride === null) tell('town', `Feed the Beacon with wood, stone, iron and more (${key('KeyF')}), and look into the houses of the town. In the end it will fall: get ready.`, 7);
        if (Story.phase === 'road') tell('road', 'Far in the east lies what is left of the town, and a mine below it. Fish at the ponds, gather, and go on when you are ready.', 8);
        if (Story.lostShown && World.people.near(Player.x - 300, Player.x + 300).length) tell('lost', 'Someone is lost out here! Talk to them, and they find the way to the mine.', 5);
        if (Player.under && NPCs.entities.some(n => n.under && NPCs.KINDS[n.type].breath && NPCs.KINDS[n.type].boss && Math.abs(n.x - Player.x) < 500)) tell('dragon', 'A dragon! When it shakes it draws breath: jump over the flames or get behind it. After it ran into a wall it is dazed.', 7);
        if (Story.phase === 'town' && !Story.s.help && Survival.timeOfDay > 0.68 && Survival.timeOfDay < 0.8) tell('gates', 'At night monsters beat against the shield, and the Beacon weakens. A fire at each gate keeps them off. The Town Hall has soldiers.', 8);
        if (Survival.time > 30 && Survival.isNight && !Player.under) tell('night', 'Night! Zombies avoid the light of fires and torches. Only under a moon they do not care.', 6);
        if (Player.under) tell('under', `Climb with ${key('KeyW')}/${key('KeyS')}, jump with ${key('Space')}. A pickaxe digs, also with ${key('KeyW')}/${key('KeyS')}.`, 6);
    },

    showMessage(text, duration = 2) {
        this.messageText = text;
        this.messageTimer = duration;
    },

    // ---- menus of one view

    menuOpen() { return Inventory.isOpen || Shop.isOpen || RepairShop.isOpen || Crafting.isOpen || Anvil.isOpen || ChestUI.isOpen || Board.isOpen; },
    menuSize() { return Seats.cur.gameOver ? 2 : !this.menuOpen() ? 0 : Seats.cur.small && (Board.isOpen || ![Shop, RepairShop, Crafting, Anvil, ChestUI].some(m => m.isOpen)) ? 1 : 2; },
    closeMenus() {
        Inventory.putBack();
        for (const m of [Shop, RepairShop, Anvil, ChestUI, Crafting, Board]) if (m.isOpen) m.close();
        Inventory.isOpen = false;
        Seats.cur.focus = null;
    },
    // Where a controller can go
    spots() {
        const s = Seats.cur;
        if (Board.isOpen) return Board.spots();
        const out = [];
        for (const m of [ChestUI, Shop, RepairShop, Crafting, Anvil]) if (m.isOpen) out.push(...m.spots());
        out.push(...Inventory.spots(s.uiW, s.uiH));
        return out;
    },

    // ---- drawing

    render() {
        const ctx = this.ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.textAlign = 'left';
        Lighting.fit(Seats.list);
        Seats.each(s => {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.beginPath(); ctx.rect(s.px, s.py, s.pw, s.ph); ctx.clip();
            // A blow shakes the camera
            const { x, y } = s.camera, k = s.shake * 9 * Menu.set.shake;
            s.camera.x += Math.sin(Survival.time * 71) * k; s.camera.y += Math.sin(Survival.time * 83) * k;
            this.renderWorld(ctx, s);
            s.camera.x = x; s.camera.y = y;
            this.renderUI(ctx, s);
            ctx.restore();
        });
        // Lines between the views
        if (Seats.list.length > 1) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = '#0a0e1a';
            for (const s of Seats.list) { if (s.px) ctx.fillRect(s.px - 2, s.py, 4, s.ph); if (s.py) ctx.fillRect(s.px, s.py - 2, s.pw, 4); }
        }
    },

    renderWorld(ctx, s) {
        const z = s.zoom;
        ctx.setTransform(z, 0, 0, z, s.px, s.py);
        ctx.imageSmoothingEnabled = true;
        Assets.sharp = z;

        World.render(ctx, s, Survival.sky);   // Sky and mountains
        Voxels.render(ctx, s);                      // Ground, ice, water, lakebed
        ctx.imageSmoothingEnabled = true;
        Lake.render(ctx, s);
        World.renderObjects(ctx, s);
        NPCs.render(ctx, s);
        const me = Seats.idOf(s);
        for (const p of SpatialSyncDB.players) if (p.id !== me) Player.draw(ctx, p);
        ctx.save(); ctx.translate(s.slide || 0, 0); Player.draw(ctx, SpatialSyncDB.player(me)); ctx.restore();
        Vehicles.render(ctx, s);
        Fishing.render(ctx);
        Effects.render(ctx, s, false);

        this.updateLights(s);
        Lighting.render(s);
        Lighting.composite(ctx, s);
        World.renderNightSky(ctx, s);
        Survival.renderOverlays(ctx, s);

        Effects.render(ctx, s, true);
        Build.render(ctx);
        Fishing.renderHints(ctx);
        this.renderNames(ctx, s);
        this.renderPrompt(ctx, s);
        // Hurt: the edges turn red. Cold: they turn white.
        const cold = Math.max(0, 1 - Player.stats.warmth / 25), low = Math.max(0, 1 - Player.stats.health / 35), a = Math.max(Player.flash * 0.5, low * (0.3 + Math.sin(Survival.time * 5) * 0.12));
        if (a > 0.02) this.edges(ctx, s, 'red', a);
        if (cold > 0.02) this.edges(ctx, s, 'white', cold * 0.55);
    },

    _edges: {},
    edges(ctx, s, color, alpha) {
        let c = this._edges[color];
        if (!c) {
            c = this._edges[color] = document.createElement('canvas');
            c.width = c.height = 128;
            const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 34, 64, 64, 92), rgb = color === 'red' ? '190,0,0' : '215,235,255';
            f.addColorStop(0, `rgba(${rgb},0)`); f.addColorStop(1, `rgba(${rgb},1)`);
            g.fillStyle = f; g.fillRect(0, 0, 128, 128);
        }
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(c, 0, 0, s.width, s.height);
        ctx.globalAlpha = 1;
    },

    // Who the others are, also in the dark
    renderNames(ctx, s) {
        for (const p of SpatialSyncDB.players) {
            if (p.id === Seats.idOf(s) || p.dead || !p.name) continue;
            const v = p.ride && World.vehicles.byId(p.ride), at = v ? this.worldToScreen(Smooth.x(v), Smooth.y(v) + Vehicles.KINDS[v.kind].h + 18 + v.riders.indexOf(p.id) * 15) : this.worldToScreen(Smooth.x(p), Smooth.y(p) + 66);
            if (at.x > -60 && at.x < s.width + 60) Player.tag(ctx, p, at.x, at.y);
        }
    },

    // What the F key would do
    renderPrompt(ctx, s) {
        const o = Actions.near;
        if (!o || s.gameOver || this.menuOpen()) return;
        // Not in front of whoever stands there
        const p = this.worldToScreen(o.x, Math.max(o.y + Math.min(o.h || 40, 96), Player.ride ? 0 : Player.y + 58)), key = Controls.label('KeyF');
        ctx.font = 'bold 12px monospace';
        const kw = Math.max(18, ctx.measureText(key).width + 10);
        ctx.font = '12px monospace';
        const w = ctx.measureText(o.text).width + kw + 20, big = Seats.big(s), x = Math.max(4, Math.min(s.width / big - w - 4, p.x / big - w / 2)), y = Math.max(20, p.y / big - 28);
        ctx.save(); ctx.scale(big, big);
        ctx.fillStyle = 'rgba(8,14,26,0.78)'; ctx.fillRect(x, y, w, 22);
        ctx.fillStyle = '#ffcc44'; ctx.fillRect(x + 3, y + 3, kw, 16);
        ctx.fillStyle = '#141e32'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText(key, x + 3 + kw / 2, y + 15);
        ctx.fillStyle = '#eef4fa'; ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillText(o.text, x + kw + 11, y + 15);
        ctx.restore();
    },

    updateLights(s) {
        Lighting.clearLights();
        // --- Sun: directional light rotating around the player ---
        // timeOfDay: 0=midnight, 0.25=sunrise, 0.5=noon, 0.75=sunset
        // Sun angle: 0.25 (sunrise) -> left (PI), 0.5 (noon) -> up (PI/2), 0.75 (sunset) -> right (0)
        const sunAngle = Math.PI - (Survival.sky - 0.25) * Math.PI * 2;
        let sunDirX = Math.cos(sunAngle), sunDirY = -Math.sin(sunAngle); // Negative because screen Y grows downward
        // Keep sun mostly bright during the day, fading entirely at midnight
        let sun = Math.max(0, Math.sin(Survival.sky * Math.PI) * 1.5) * (Survival.stormActive ? 0.4 : 1), color = [1, 0.98, 0.92];
        const moon = Moons.now();
        if (moon) {
            // Opposite in the sky to the sun, dimmer than daytime
            sunDirX = -sunDirX; sunDirY = -sunDirY;
            color = moon.light.slice(0, 3);
            sun = (Survival.stormActive ? 0.8 : 1) * moon.light[3] * (moon.powers.has('dark') ? Math.min(1, 0.15 / moon.light[3]) : 1);
        } else if (sunDirY > -0.06) {
            // A little moonlight, so that one finds home
            sunDirX = -sunDirX * 0.6; sunDirY = -Math.max(0.5, Math.abs(sunDirY));
            sun = 0.13; color = [0.55, 0.7, 1];
        }
        Lighting.setSunDir(sunDirX, sunDirY, Math.min(1, sun), ...color);

        const me = this.worldToScreen(Player.x, Player.y + (Player.ride ? 44 : 25));
        Lighting.setPlayerVision(me.x, me.y, Math.hypot(s.width / 2, s.height * 0.6) * 1.06);

        const x0 = s.camera.x - s.width / 2 - 430, x1 = s.camera.x + s.width / 2 + 430;
        const put = (x, y, r, a, b, c, i) => { const p = this.worldToScreen(x, y); if (p.y > -r && p.y < s.height + r && p.x > -r && p.x < s.width + r) Lighting.addLight(p.x, p.y, r, a, b, c, i); };
        const flicker = 1 + Math.sin(Survival.time * 11) * 0.02 + Math.sin(Survival.time * 17) * 0.02;
        for (const f of World.campfires.near(x0, x1)) if (f.lit) put(f.x, f.y + 15, 400 * flicker, ...(f.isBlue ? [0.3, 0.7, 1] : [1, 0.65, 0.25]), 0.9);
        for (const t of World.torches.near(x0, x1)) if (t.lit) put(t.x, t.y + 20, 300 * flicker, 1, 0.7, 0.3, 0.8);
        for (const o of World.structures.near(x0, x1)) if (o.kind === 'lamp') put(o.x, o.y + 58, 320, 1, 0.85, 0.55, 0.85); else if (o.kind === 'moon_lamp') put(o.x, o.y + 58, 380, 0.75, 0.55, 1, 0.9);
        for (const b of World.buildings.near(x0, x1)) if (b.state === 'done' && (b.under || Survival.isDark) && (b.kind !== 'beacon' || Story.s.power > 0)) put(b.x, b.y + (b.kind === 'beacon' ? 175 : 50), b.kind === 'beacon' ? 300 + 5 * Story.s.power : 190, ...(b.kind === 'beacon' ? [0.5, 0.85, 1, 1] : [1, 0.75, 0.4, 0.5]));
        for (const p of SpatialSyncDB.players) if (p.light && !p.dead) put(Smooth.x(p), Smooth.y(p) + 35, 300 * flicker, 1, 0.7, 0.3, 0.8);
        for (const v of World.vehicles) if (v.riders.length && v.fuel > 0 && v.x > x0 && v.x < x1) { const x = Smooth.x(v), y = Smooth.y(v); put(x + v.facing * 120, y + 40, 260, 1, 0.95, 0.8, 0.7); put(x + v.facing * 40, y + 30, 150, 1, 0.95, 0.8, 0.6); }
        for (const n of NPCs.entities) if (NPCs.KINDS[n.type].boss && n.under) put(n.x, n.y + 50, 240, ...NPCs.KINDS[n.type].shine, 0.6);
        const deep = 1 - (s.open ?? 1);
        if (deep > 0.02) { const d = Dungeons.at(Player.x, Player.y); if (d?.theme === 'ice') put(Player.x, Player.y + 30, 260, 0.35, 0.5, 0.7, 0.35 * deep); else put(Player.x, Player.y + 30, 130, 0.5, 0.45, 0.4, 0.35 * deep); }
    },

    renderUI(ctx, s) {
        const menu = this.menuSize();
        if (s.uiMenu !== menu) Seats.scale(s, menu);
        const z = s.uiZoom, w = s.uiW, h = s.uiH;
        ctx.setTransform(z, 0, 0, z, s.px, s.py);
        Assets.sharp = z;
        ctx.textAlign = 'left';
        this.renderHUD(ctx, s);

        if (this.menuOpen()) { ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, w, h); }
        for (const m of [Shop, RepairShop, ChestUI, Inventory, Crafting, Anvil, Board]) m.render(ctx, w, h);
        if (this.menuOpen()) this.renderFocus(ctx, s);
        // Dragged item
        if (Inventory.dragItem) Inventory.renderItemIcon(ctx, Inventory.dragItem, s.uiX - (s.pointer === 'pad' ? 8 : 20), s.uiY - (s.pointer === 'mouse' ? 20 : 34), 40);

        if (s.i === 0 && Menu.set.fps && s.pointer !== 'touch') this.renderFPS(ctx, h);
        this.renderMessage(ctx, s);
        if (s.gameOver) this.renderGameOver(ctx, s);
    },

    // Where the controller is, and what lies there
    renderFocus(ctx, s) {
        const pad = s.pointer === 'pad', spots = this.spots();
        let at;
        if (pad) {
            at = s.focus && spots.find(o => o.key === s.focus.key) || spots.find(o => o.first) || spots[0];
            if (!at) return;
            ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = 3;
            if (!Board.isOpen) ctx.strokeRect(at.x - at.w / 2 - 2, at.y - at.h / 2 - 2, at.w + 4, at.h + 4);
            const p = b => Pads.name(b, Pads.get(s.pad));
            const help = at.sale ? `${p(0)} Buy   ${p(1)} Close` : Board.isOpen ? `${p(0)} Choose   ${p(1)} Close` : Crafting.isOpen ? `${p(0)} Build   ${p(7)} Into the 2nd hand   ${p(1)} Close` : Inventory.dragItem ? `${p(0)} Put here   ${p(11)} Drop   ${p(1)} Back` : `${p(0)} Take   ${p(2)} Move over   ${p(4)}+${p(0)} Half   ${p(7)} 2nd hand   ${p(1)} Close`;
            ctx.font = '12px monospace'; ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(8,14,26,0.8)'; ctx.fillRect(s.uiW / 2 - 280, s.uiH - 44, 560, 24);
            ctx.fillStyle = '#cfe0f0'; ctx.fillText(help, s.uiW / 2, s.uiH - 28); ctx.textAlign = 'left';
        } else if (s.pointer === 'touch') {
            at = s.focus && spots.find(o => o.key === s.focus.key);
            if (at) { ctx.strokeStyle = '#ffcc00'; ctx.lineWidth = 3; ctx.strokeRect(at.x - at.w / 2 - 2, at.y - at.h / 2 - 2, at.w + 4, at.h + 4); }
            // What one has just taken is told about while it waits for its place
            if (at && Inventory.dragItem && Inventory.dragSource?.slot?.key === at.key) { this.tipItem(ctx, s, at, Inventory.dragItem, 'Tap where it should go'); return; }
        } else at = spots.find(o => Math.abs(o.x - s.uiX) < o.w / 2 && Math.abs(o.y - s.uiY) < o.h / 2);
        if (!at || Inventory.dragItem) return;
        const item = at.item, sale = at.sale && Inventory.ITEMS[at.sale.id], r = at.recipe;
        if (item) this.tipItem(ctx, s, at, item);
        else if (sale) UIMenu.tip(ctx, at.x, at.y, `${sale.name}  $${Shop.price(sale.id)}`, [Inventory.ABOUT[sale.id] || '', ...(Actions.DAMAGE[sale.id] ? [`Damage ${Actions.DAMAGE[sale.id]}`] : []), `You have ${Inventory.countItem(sale.id)}`, ...(s.pointer === 'touch' ? ['Tap again to buy'] : [])], s.uiW, s.uiH);
        else if (r) UIMenu.tip(ctx, at.x, at.y, r.name, [r.description, ...Object.keys(r.cost).map(id => `${r.cost[id]} ${Inventory.ITEMS[id].name} (you have ${Inventory.countItem(id)})`), ...(s.pointer === 'touch' ? ['Tap again to make it'] : [])], s.uiW, s.uiH);
    },

    tipItem(ctx, s, at, item, more = '') {
        const lines = [Inventory.ABOUT[item.id] || ''];
        if (item.maxDurability) lines.push(`Condition ${Math.ceil(item.durability / item.maxDurability * 100)}%`);
        if (Actions.DAMAGE[item.id]) lines.push(`Damage ${Math.round(Actions.damage(item))}`);
        if (item.plus) lines.push(`Tempered ${item.plus} of ${Moons.temper()} times`);
        if (Shop.isOpen && item.cost?.money) lines.push(`Sells for $${Shop.value(item)}`);
        if (more) lines.push(more);
        UIMenu.tip(ctx, at.x, at.y, item.name + (item.count > 1 ? ' x' + item.count : ''), lines, s.uiW, s.uiH);
    },

    renderFPS(ctx, h) {
        ctx.fillStyle = this.fpsLocked ? 'rgba(50,80,50,0.6)' : 'rgba(0,0,0,0.5)';
        ctx.fillRect(5, h - 20, 58, 15);
        ctx.fillStyle = this.fps >= 50 ? '#00ff00' : this.fps >= 30 ? '#ffff00' : '#ff0000';
        ctx.font = '10px monospace';
        ctx.fillText(`FPS: ${this.fps || 0}`, 10, h - 9);
    },

    HUD_STATS: [
        { key: 'health', label: '❤️ HEALTH', color: '#e03838', bgColor: '#400808' },
        { key: 'warmth', label: '🔥 WARMTH', color: '#ff6633', bgColor: '#441100' },
        { key: 'hunger', label: '🍖 HUNGER', color: '#44bb44', bgColor: '#003300' },
        { key: 'thirst', label: '💧 THIRST', color: '#3388ff', bgColor: '#001144' },
        { key: 'sleep', label: '😴 SLEEP', color: '#bb88ff', bgColor: '#220044' }
    ],

    // Letters are slow to draw, so the ones that stay are drawn once
    _labels: {},
    label(ctx, text, x, y, font, color) {
        const k = Assets.sharp, key = text + font + color + k;
        let c = this._labels[key];
        if (!c) {
            if (Object.keys(this._labels).length > 300) this._labels = {};
            c = this._labels[key] = document.createElement('canvas');
            const g = c.getContext('2d');
            g.font = font;
            const w = Math.ceil(g.measureText(text).width) + 8;
            c.w = w; c.width = Math.ceil(w * k); c.height = Math.ceil(24 * k);
            g.scale(k, k); g.font = font; g.fillStyle = color; g.fillText(text, 2, 17);
        }
        ctx.drawImage(c, x - 2, y - 17, c.width / k, 24);
        return c.w;
    },

    renderStats(ctx, s) {
        const barW = 140, barH = 14, startX = 15, gap = 20, small = '10px monospace';
        let y = 13;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(startX - 5, y - 5, barW + 140, this.HUD_STATS.length * gap + 6);
        for (const stat of this.HUD_STATS) {
            const val = Player.stats[stat.key], bx = startX + 85;
            this.label(ctx, stat.label, startX, y + 11, small, '#ccc');
            ctx.fillStyle = stat.bgColor; ctx.fillRect(bx, y, barW, barH);
            ctx.fillStyle = val < 25 ? '#ff2200' : stat.color; ctx.fillRect(bx, y, barW * (val / 100), barH);
            if (val < 20) { ctx.fillStyle = `rgba(255,0,0,${Math.sin(Date.now() / 200) * 0.3 + 0.3})`; ctx.fillRect(bx, y, barW, barH); }
            this.label(ctx, stat.key === 'warmth' ? (34 + val / 100 * 3).toFixed(1) + '°C' : String(Math.ceil(val)), bx + barW + 5, y + 11, small, '#ccc');
            y += gap;
        }

        // Time and Temperature
        const h = Math.floor(Survival.timeOfDay * 24), m = Math.floor((Survival.timeOfDay * 24 - h) * 60), font = '12px monospace';
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(startX - 5, y + 3, 280, 56);
        let x = startX + this.label(ctx, `Day ${Survival.dayCount}  ${String(h).padStart(2, '0')}:${String(m - m % 5).padStart(2, '0')}`, startX, y + 17, font, Survival.isNight ? '#a0a0e8' : '#ffffaa') + 6;
        for (const [t, c] of this.flags()) x += this.label(ctx, t, x, y + 17, 'bold 11px monospace', c) + 4;
        const feels = Player.feelsLikeTemp, worn = World.heatAt(Player.x, Player.y) ? -99 : Inventory.safeTemp();
        x = startX + this.label(ctx, `Temp: ${Player.currentTemp.toFixed(0)}°C`, startX, y + 34, font, '#ffaa44') + 6;
        this.label(ctx, `(Feels: ${feels.toFixed(0)}°C${feels < worn ? ', too cold!' : ''})`, x, y + 34, font, feels < worn ? '#ff9080' : '#ccccff');

        // Resources (Money, wood, rock, iron)
        x = startX;
        for (const [icon, id, color] of [['💵 $', 'money', 'rgba(255,215,0,0.9)'], ['🪵 ', 'firewood', '#f2a365'], ['🪨 ', 'rock', '#bbb'], ['⛓ ', 'iron', '#c8d4e0']]) x += this.label(ctx, icon + Inventory.countItem(id), x, y + 52, 'bold 13px monospace', color) + 10;
        y += 76;
        return y;
    },

    // What makes one feel warm, cold or safe now
    flags() {
        const flags = [], moon = Moons.now();
        if (moon) flags.push(['☾ ' + moon.name.toUpperCase(), moon.color]);
        else if (Survival.stormActive && !Player.under) flags.push(['⚠ STORM', '#ff8060']);
        if (Story.phase === 'town') flags.push([`⛨ SHIELD ${Math.max(0, Math.ceil(Story.s.power))}%`, Story.s.power < 25 ? '#ff7060' : '#90d8ff']);
        if (Moons.tonight()) { const m = Moons.at(Moons.stage()); flags.push([`☾ ${m.name.toUpperCase()} TONIGHT`, m.color]); }
        if (Survival.fast) flags.push(['⏩', '#c0c0ff']);
        if (Player.shelter) flags.push([`🏕 IN ${Player.shelter.name || 'CABIN'}`, '#80d080']);
        if (Player.stats && World.heatAt(Player.x, Player.y)) flags.push(['♨ WARM', '#ffb060']);
        return flags.slice(0, Story.phase === 'town' ? 3 : 2);
    },

    // The same on a phone: the bars with a picture each, and what is said next to them
    renderSmall(ctx, s) {
        const x0 = 10 + s.safe.l, y0 = 8 + s.safe.t, gap = 18, barW = 76, font = '15px monospace';
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x0 - 5, y0 - 4, 330, this.HUD_STATS.length * gap + 6);
        this.HUD_STATS.forEach((stat, i) => {
            const val = Player.stats[stat.key], y = y0 + i * gap, bx = x0 + 22;
            this.label(ctx, stat.label.split(' ')[0], x0, y + 13, '13px monospace', '#fff');
            ctx.fillStyle = stat.bgColor; ctx.fillRect(bx, y, barW, 14);
            ctx.fillStyle = val < 25 ? '#ff2200' : stat.color; ctx.fillRect(bx, y, barW * (val / 100), 14);
            if (val < 20) { ctx.fillStyle = `rgba(255,255,255,${Math.sin(Date.now() / 200) * 0.3 + 0.3})`; ctx.fillRect(bx, y, barW, 14); }
        });
        const h = Math.floor(Survival.timeOfDay * 24), m = Math.floor((Survival.timeOfDay * 24 - h) * 60), x = x0 + barW + 32, feels = Player.feelsLikeTemp, cold = feels < (World.heatAt(Player.x, Player.y) ? -99 : Inventory.safeTemp());
        this.label(ctx, `Day ${Survival.dayCount}  ${String(h).padStart(2, '0')}:${String(m - m % 5).padStart(2, '0')}`, x, y0 + 14, font, Survival.isNight ? '#a0a0e8' : '#ffffaa');
        this.label(ctx, `Feels ${feels.toFixed(0)}°C${cold ? ' too cold!' : ''}`, x, y0 + 34, font, cold ? '#ff9080' : '#ccccff');
        let at = x;
        for (const [t, c] of this.flags()) at += this.label(ctx, t, at, y0 + 53, 'bold 13px monospace', c) + 4;
        let n = 0;
        for (const [icon, id, color] of [['💵', 'money', '#ffd700'], ['🪵', 'firewood', '#f2a365'], ['🪨', 'rock', '#ccc'], ['⛓', 'iron', '#c8d4e0']]) { this.label(ctx, icon + Inventory.countItem(id), x + n % 2 * 76, y0 + 71 + (n > 1 ? 17 : 0), 'bold 14px monospace', color); n++; }
        return y0 + this.HUD_STATS.length * gap + 18;
    },

    renderHUD(ctx, s) {
        let y = s.small ? this.renderSmall(ctx, s) : this.renderStats(ctx, s);
        const startX = s.small ? 10 + s.safe.l : 15, wide = s.small ? 15 : 11, step = s.small ? 19 : 16;

        // The work one has, small below
        const work = World.quests.filter(q => (Story.phase === 'town' || Story.phase === 'mine') && (q.done || Quests.ready(q))), goal = Menu.set.hints && Moons.goal(), lines = work.length + (goal ? 1 : 0);
        if (lines) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(startX - 5, y - 13, s.small ? 330 : 280, lines * step + 4); }
        if (goal) { this.label(ctx, goal, startX, y, wide + 'px monospace', '#d8b8ff'); y += step; }
        for (const q of work.sort((a, b) => a.i - b.i)) {
            const d = Quests.LIST[q.n], done = Quests.ready(q);
            this.label(ctx, `${done ? '✔' : '•'} ${d.text(q.need)} ${done ? '' : `${q.done}/${q.need}`}`, startX, y, wide + 'px monospace', done ? '#90e090' : 'rgba(220,230,240,0.75)');
            y += step;
        }

        s.below = y;

        if (Menu.set.hints && s.i === 0 && s.uiH > 560 && Survival.time < 60) this.label(ctx, s.pointer === 'touch' ? '' : s.pointer === 'pad' ? 'Ⓐ Jump  Ⓧ Do  Ⓨ Bag  RT Use  View Build  Menu Pause' : 'A/D Move  SPACE Jump  F Do  CLICK Use  E Inventory  B Build  ESC Pause', s.uiW - 500, s.uiH - 80, '10px monospace', 'rgba(255,255,255,0.45)');

        const mid = s.uiW / 2, bottom = s.uiH - 60 - s.safe.b;
        // Selected Item Name
        const item = Inventory.getSelectedItem();
        if (item && Inventory.named > 0 && !this.menuOpen()) {
            ctx.globalAlpha = Math.min(1, Inventory.named * 2);
            ctx.font = '12px monospace';
            const w = ctx.measureText(item.name).width + 20;
            ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(mid - w / 2, bottom - 24, w, 18);
            ctx.fillStyle = '#ddd'; ctx.textAlign = 'center'; ctx.fillText(item.name, mid, bottom - 11); ctx.textAlign = 'left';
            ctx.globalAlpha = 1;
        }

        // Player Progress Bar (Action timer), above the head
        if (Player.actionTimer > 0) {
            const k = s.zoom / s.uiZoom, p = this.worldToScreen(Player.x, Player.y + 66), w = 70, bx = p.x * k - w / 2, by = p.y * k;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 2, by - 2, w + 4, 10);
            ctx.fillStyle = '#ffcc00'; ctx.fillRect(bx, by, w * Math.min(1, 1 - Player.actionTimer / Player.actionTotal), 6);
            ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(bx - 2, by - 2, w + 4, 10);
        }

        // What one drives. In a narrow view thumbs are down there.
        const line = s.tall && s.small ? s.uiH * 0.33 : bottom - 56;
        const v = Player.ride, kind = v && Vehicles.KINDS[v.kind];
        if (v) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(mid - 110, line + 2, 220, 26);
            this.label(ctx, `${Math.round(Math.abs(v.vx) * 0.14)} km/h`, mid - 100, line + 20, 'bold 13px monospace', '#fff');
            if (kind.tank) { this.label(ctx, '⛽', mid - 16, line + 20, '12px monospace', '#fff'); World.bar(ctx, mid + 55, line + 11, 90, 8, v.fuel / kind.tank, ['#ffcc00', '#cc6600', '#cc3300']); }
        }

        // What is being built
        if (Build.active) {
            const r = Build.recipe, at = Build.spot, text = Build.kind === 'fix' ? (at?.target ? `${Build.KINDS[at.target.kind].name}${s.pointer === 'touch' ? '' : `: ${Controls.label('Use')} repair, ${Controls.label('Use2')} take down`}` : 'Go to something you built') : `${r.name}: ${at && !at.ok ? at.why : s.pointer === 'touch' ? 'PLACE it here' : `${Controls.label('Use')} to build, ${Controls.label('Back')} to stop`}`;
            ctx.font = 'bold 13px monospace';
            const w = ctx.measureText(text).width + 24;
            ctx.fillStyle = 'rgba(8,14,26,0.8)'; ctx.fillRect(mid - w / 2, line, w, 24);
            ctx.fillStyle = at && !at.ok ? '#ff9080' : '#b0f0b0'; ctx.textAlign = 'center'; ctx.fillText(text, mid, line + 16); ctx.textAlign = 'left';
        }

        // A boss
        const n = NPCs.bossNear();
        if (n) {
            const w = Math.min(420, s.uiW * 0.5), top = s.small ? s.below + 44 : 62;
            const name = (n.name || NPCs.KINDS[n.type].name).toUpperCase();
            ctx.font = 'bold 14px monospace';
            this.label(ctx, name, mid - ctx.measureText(name).width / 2, top, 'bold 14px monospace', n.mood === 'stun' ? '#ffe070' : '#a8e4ff');
            ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(mid - w / 2 - 2, top + 8, w + 4, 14);
            ctx.fillStyle = n.big ? '#e05040' : '#58b8ff'; ctx.fillRect(mid - w / 2, top + 10, w * Math.max(0, n.hp / n.maxHp), 10);
        }
        this.renderArrows(ctx, s);
        if (Network.online) this.renderFriends(ctx, s);
    },

    // The way home, and to what one has lost
    renderArrows(ctx, s) {
        const T = World.TILE_SIZE, list = [];
        const home = Story.home();
        if (Math.abs(Player.x - home.x) >= 50 * T) list.push([home.x, '#ffcc44', home.name]);
        const s0 = Story.s, next = s0.phase === 'mine' && Dungeons.dungeons.find(d => d.hold === Math.min(3, s0.stage - 1)), aim = s0.phase === 'road' ? [this.originX, '#ff9050', 'LOST TOWN'] : next ? [next.worldX, '#c090ff', `STRONGHOLD ${next.hold + 1}`] : null;
        if (aim && !Player.under && Math.abs(Player.x - aim[0]) > 300) list.push(aim);
        if (s0.phase === 'fall' && Math.abs(Player.x - this.originX) < Story.edge() + 30) list.splice(0, 9, [this.originX - Story.edge() - 60, '#ff5050', 'RUN']);
        if (s.grave && World.tombstones.near(s.grave.x - 2, s.grave.x + 2).length) { if (Math.abs(Player.x - s.grave.x) > 200) list.push([s.grave.x, '#ff8888', 'YOUR THINGS']); } else s.grave = null;
        const beast = !Player.under && NPCs.entities.find(n => n.big && n.moon);
        if (beast && Math.abs(Player.x - beast.x) > s.width / 2) list.push([beast.x, '#ff5050', 'THE BEAST']);
        let up = 0;
        // Above the thumbs, where there are some
        const low = s.pointer === 'touch' ? s.uiH * (s.tall ? 0.5 : 0.45) : s.uiH - 60;
        for (const [x, color, name] of list) {
            const left = Player.x > x, ax = left ? 48 + s.safe.l : s.uiW - 48 - s.safe.r, ay = low - up;
            up += 76;
            ctx.globalAlpha = 0.75; ctx.fillStyle = '#1a1a2e';
            ctx.beginPath(); ctx.arc(ax, ay, 24, 0, Math.PI * 2); ctx.fill();
            ctx.globalAlpha = 1; ctx.fillStyle = color;
            const d = left ? 1 : -1;
            ctx.beginPath();
            for (const [px, py] of [[-14, 0], [6, -12], [6, -4], [14, -4], [14, 4], [6, 4], [6, 12]]) ctx.lineTo(ax + px * d, ay + py);
            ctx.closePath(); ctx.fill();
            ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace';
            ctx.fillText(`${name} ${Math.round(Math.abs(Player.x - x) / T)}m`, Math.max(52, Math.min(s.uiW - 52, ax)), ay + 36);
            ctx.textAlign = 'left';
        }
    },

    // Where the others are, if one does not see them
    renderFriends(ctx, s) {
        let i = 0;
        for (const p of SpatialSyncDB.players) {
            if (Seats.mine(p.id) || p.dead) continue;
            const dx = p.x - Player.x, far = Math.abs(p.x - s.camera.x) > s.width / 2, deep = p.under !== Player.under;
            if (!far && !deep) continue;
            const left = dx < 0, text = `${left && far ? '◀ ' : ''}${p.name} ${deep ? p.under ? '▼ ' : '▲ ' : ''}${Math.round(Math.abs(dx) / World.TILE_SIZE)}m${!left && far ? ' ▶' : ''}`, y = s.uiH * 0.36 + i++ * 20;
            ctx.font = 'bold 12px monospace';
            const w = ctx.measureText(text).width + 12, x = left ? 8 + s.safe.l : s.uiW - w - 8 - s.safe.r;
            ctx.fillStyle = 'rgba(8,14,26,0.65)'; ctx.fillRect(x, y - 13, w, 18);
            ctx.fillStyle = Seats.COLORS[p.look] || '#fff'; ctx.fillText(text, x + 6, y);
        }
    },

    renderMessage(ctx, s) {
        if (this.messageTimer <= 0) return;
        // On a phone between the bars and the buttons, or under them if it is narrow
        const small = s.small, menu = this.menuOpen(), side = small && !s.tall, dot = (this.dots || 1) / s.uiZoom, x0 = side && !menu ? s.safe.l + 345 : s.safe.l + 8;
        ctx.font = s.small ? '16px monospace' : '14px monospace';
        // In lines that fit next to the bars, on a phone below them
        const most = side ? s.uiW - x0 - s.safe.r - dot * (menu ? 250 : 175) : small ? s.uiW - 16 - (menu ? 0 : dot * 64) : Math.max(240, s.uiW - 330), lines = [''];
        for (const w of this.messageText.split(' ')) { const l = lines[lines.length - 1]; if (l && ctx.measureText(l + ' ' + w).width > most - 40) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w; }
        const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 40, h = 12 + lines.length * 18, x = small ? x0 + (most - w) / 2 : s.uiW - w - 15, y = small && !side ? menu ? s.safe.t + dot * 50 : s.below || 110 : 13 + s.safe.t;
        ctx.globalAlpha = Math.min(1, this.messageTimer * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + 20 + i * 18));
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
    },

    // Back at the fire, with nothing. What one had lies in the tombstone.
    continueGame() {
        const s = Seats.cur, grave = s.grave;
        this.outfit();
        Inventory.init();
        Player.init(this.originX + 40 + s.i * 24);
        Story.place(s.i);
        Player.stats = { health: 100, warmth: 60, hunger: 50, thirst: 50, sleep: 60 };
        Player.safe = 3;
        s.grave = grave;
        s.camera.x = Player.x; s.camera.y = Player.y;
        s.tutorialShown = { ice: 1, town: 1, under: 1, night: 1 };
        this.showMessage(grave ? 'Your things lie in a tombstone where you fell. Follow the red arrow.' : 'Back to the fire.', 5);
    },
    clickGameOver(x, y) {
        const b = this.gameOverButtons;
        if (!b) return;
        if (b.newGame && UIMenu.inside(b.newGame, x, y)) this.startNewGame();
        else if (UIMenu.inside(b.continue_, x, y)) this.continueGame();
    },

    renderGameOver(ctx, s) {
        const w = s.uiW, h = s.uiH, alone = Seats.list.length < 2 && !Network.isClient && !Network.connections.length, pad = s.pointer === 'pad' && Pads.get(s.pad);
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#cc3333'; ctx.font = 'bold 48px monospace'; ctx.fillText('GAME OVER', w / 2, h / 2 - 50);
        ctx.fillStyle = '#ddd'; ctx.font = '20px monospace'; ctx.fillText(Player.deathCause, w / 2, h / 2);
        ctx.fillStyle = '#aaa'; ctx.font = '16px monospace'; ctx.fillText(`Survived ${Survival.dayCount} day${Survival.dayCount > 1 ? 's' : ''}`, w / 2, h / 2 + 35);
        const btnW = 180, btnH = 40, gap = 20, y = h / 2 + 65, x = alone ? w / 2 - btnW - gap / 2 : w / 2 - btnW / 2;
        const button = (x, text, bg, line) => {
            ctx.fillStyle = bg; ctx.fillRect(x, y, btnW, btnH);
            ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.strokeRect(x, y, btnW, btnH);
            ctx.fillStyle = '#ffcc00'; ctx.font = 'bold 16px monospace'; ctx.fillText(text, x + btnW / 2, y + 26);
            return { x, y, w: btnW, h: btnH };
        };
        s.gameOverButtons = {
            newGame: alone ? button(x, pad ? `${Pads.name(3, pad)}  New Game` : 'New Game', '#882222', '#cc4444') : null,
            continue_: button(alone ? w / 2 + gap / 2 : x, pad ? `${Pads.name(0, pad)}  Continue` : 'Continue', '#225522', '#44cc44')
        };
        ctx.textAlign = 'left';
    }
};
// What belongs to one view is kept there. Game.x means that of whoever is on.
for (const k of ['camera', 'width', 'height', 'uiW', 'uiH', 'keys', 'keysJustPressed', 'mouseX', 'mouseY', 'uiX', 'uiY', 'gameOver', 'gameOverButtons', 'messageText', 'messageTimer', 'shake']) {
    Object.defineProperty(Game, k, { get: () => Seats.cur?.[k], set: v => { Seats.cur[k] = v; } });
}
