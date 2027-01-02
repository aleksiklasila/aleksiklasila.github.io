// actions.js — What one can do: with what is near, and with what is in the hand
let Actions = {
    near: null,        // The nearest thing to do something with
    ready: 0,          // When the hand is free again
    cookingTimer: 0,

    DAMAGE: { dragon_blade: 84, moon_blade: 58, sword: 36, axe: 24, pickaxe: 20, hammer: 15, ice_drill: 15, shovel: 15 },

    init() {
        this.near = null;
        this.ready = 0;
        this.cookingTimer = 0;
    },

    // ---- things around: { x, y, w, h, text, key, act }

    list() {
        const out = [], x = Player.x, y = Player.y, held = Inventory.getHandItem(false);
        const add = (o, reach, w, h, text, act, more = {}) => { if (Math.abs(o.x - x) <= reach && Math.abs(o.y - y) < 60) out.push({ x: o.x, y: o.y, w, h, text, act, far: Math.abs(o.x - x) + (more.last || 0), ...more }); };
        const see = (col, f, r = 80) => { for (const o of col.near(x - r, x + r)) f(o); };

        see(World.groundItems, o => add(o, 45, 30, 34, `Pick up ${o.item.name}${o.item.count > 1 ? ' x' + o.item.count : ''}`, second => this.pick(o, second), { last: -15 }));
        see(World.chests, o => add(o, 45, 44, 34, o.loot && !o.opened ? 'Open the treasure' : 'Open chest', () => ChestUI.open(o)));
        see(World.tombstones, o => add(o, 45, 48, 36, 'Look into the tombstone', () => ChestUI.open(o, true)));
        see(World.props, o => {
            if (o.kind === 'lever' && !o.on) add(o, 40, 30, 34, 'Pull the lever', () => Dungeons.pull(o), { last: -20 });
            if (o.kind === 'door' && !o.open) add(o, 48, 26, 62, o.lock === 'beacon' ? 'Touch the seal' : Dungeons.behind(o) ? 'Open the door' : o.lock === 'key' ? 'Unlock the iron door' : 'Try the gate', () => Dungeons.unlock(o));
            if (o.kind === 'barrel') add(o, 34, 30, 34, 'Smash the barrel', () => { Player.swing = 1; Dungeons.smash(o); }, { last: 10 });
        });
        see(World.structures, o => {
            if (o.kind === 'door') add(o, 44, 26, 64, o.open ? 'Close the door' : 'Open the door', () => { if (!o.open || Math.abs(o.x - Player.x) > 15) { o.open = !o.open; Sound.play('door', o.x); } });
            if (o.kind === 'rack') {
                const raw = Inventory.countItem('raw_fish');
                if (o.done) add(o, 40, 56, 46, `Take ${o.done} smoked fish`, () => { Inventory.addItem('smoked_fish', o.done); o.done = 0; Sound.play('tick'); });
                else if ((o.fish || 0) < 5 && raw) add(o, 40, 56, 46, 'Hang up a raw fish', () => { Inventory.removeItem('raw_fish', 1); o.fish = (o.fish || 0) + 1; Sound.play('tick'); });
            }
            const k = Build.KINDS[o.kind];
            if (k.shelter) add(o, k.w / 2 - 6, k.w, k.h, 'Sleep', () => this.sleep(), { last: 25 });
        });
        see(World.campfires, o => {
            if (!o.lit) add(o, 48, 48, 48, Inventory.hasItem('flint_steel') ? 'Light the fire' : 'Needs flint & steel', () => this.light(o));
            else if (!o.permanent && o.fuel < 70 && Inventory.hasItem('firewood')) add(o, 48, 48, 48, 'Add firewood', () => { Inventory.removeItem('firewood', 1); o.fuel = 100; Sound.play('fire', o.x); });
        });
        see(World.torches, o => {
            if (o.permanent) return;
            if (!o.lit && Inventory.hasItem('flint_steel')) add(o, 40, 26, 34, 'Light the torch', () => this.light(o));
            add(o, 40, 26, 34, 'Pick up torch', second => Network.take(World.torches, o, () => {
                const item = Inventory.createItem('torch', 1, o.fuel);
                item.lit = !!o.lit;
                if (second) Inventory.moveToSecondHand(item); else Inventory.give(item);
            }), { last: 12 });
        });
        see(World.tents, o => {
            const tired = Player.stats.sleep < 85;
            if (tired || o.permanent) add(o, 34, 80, 50, 'Sleep', () => this.sleep(), { last: 20 });
            if (!o.permanent) add(o, 34, 80, 50, 'Pack up the tent', second => Network.take(World.tents, o, () => {
                if (o.durability <= 0) { Game.showMessage('The tent fell apart as you picked it up!', 2); return; }
                const item = Inventory.createItem('tent', 1, o.durability);
                if (second) Inventory.moveToSecondHand(item); else Inventory.give(item);
            }), { last: tired ? 60 : 20 });
        });
        Town.offers(add);
        if (!Player.under) {
            see(World.gates, o => add(o, 70, 80, 120, this.gateText(o, held), () => this.gate(o, held), { last: 10 }));
            for (const v of World.vehicles) if (Math.abs(v.x - x) < 90) Vehicles.offers(v, add);
            const d = Dungeons.entranceNear(x), wet = this.water();
            if (d) add({ x: d.worldX, y }, 44, 100, 90, Dungeons.shut(d) ? `${d.name} is sealed` : `Go down: ${d.name}`, () => Player.enter(d), { last: 5 });
            if (Story.lostShown) see(World.people, o => add(o, 50, 44, 60, '"Help me!" Bring them home', () => Story.save(o), { last: -10 }));
            if (wet) { if (held?.id === 'fishing_rod') add({ x: wet.x, y }, 110, 48, 24, 'Fish here', () => Fishing.startFishing(wet), { last: 15 }); else if (Player.stats.thirst < 92) add({ x: wet.x, y }, 110, 48, 24, 'Drink', () => this.drink(wet), { last: 30 }); }
            for (const h of World.fishingHoles.near(x - 50, x + 50)) if (held?.id === 'fishing_rod') add({ x: h.x, y }, 50, 48, 24, 'Fish here', () => Fishing.startFishing(h)); else if (!held || held.id === 'scoop') add({ x: h.x, y }, 50, 48, 24, 'Drink', () => this.drink(h));
        }
        return out;
    },

    find() {
        this.near = null;
        if (Player.isDead || Player.actionTimer > 0 || Fishing.active || Game.menuOpen() || Build.active || Player.state === 'sleeping') return;
        if (Player.ride) { if (Math.abs(Player.vx) < 90) this.near = { x: Player.ride.x, y: Player.ride.y + 40, text: 'Get off', act: () => Vehicles.leave() }; else if (Seats.cur.keysJustPressed.KeyF) Vehicles.leave(); return; }
        for (const o of this.list()) if (!this.near || o.far < this.near.far) this.near = o;
    },

    // ---- once for each picture and seat

    update(dt, keys, just) {
        this.find();
        this.cook(dt);
        if (Player.isDead || Fishing.active || Player.state === 'sleeping') return;
        for (let i = 1; i <= Inventory.HOTBAR_SIZE; i++) if (just['Digit' + i]) { Inventory.selectedSlot = i - 1; Inventory.named = 2; }
        if (just.KeyF) {
            if (this.near) this.near.act(false);
            else if (!Player.under && Player.actionTimer <= 0) this.snow();
        } else if (just.KeyG) {
            const item = Inventory.getHandItem(false);
            if (item) { Inventory.removeHandItem(false); Inventory.drop(item); }
        } else if (keys.Use && !just.Use && !Build.active && Player.actionTimer <= 0 && Survival.time > this.ready + 0.05 && ['axe', 'pickaxe', 'sword', 'moon_blade', 'dragon_blade', 'shovel'].includes(Inventory.getHandItem(false)?.id)) this.use(false, true);
    },

    // A click of the mouse in the world
    click(button) {
        const s = Seats.cur, wx = s.camera.x + s.mouseX - s.width / 2, wy = s.height * 0.6 + s.camera.y - s.mouseY;
        if (Player.isDead || Fishing.active) return;
        if (Build.active || Player.ride || Player.state === 'sleeping') { this.use(button === 2); return; }
        if (Math.abs(wx - Player.x) > 6) Player.facing = Math.sign(wx - Player.x);
        const weapon = this.enemy(70);
        if (!weapon && Player.actionTimer <= 0) {
            let best = null;
            const wide = s.pointer === 'touch' ? 14 : 0; // A finger hides what it points at
            for (const o of this.list()) {
                if (Math.abs(o.x - wx) > o.w / 2 + wide || wy < o.y - 8 - wide || wy > o.y + o.h + wide) continue;
                if (!best || Math.abs(o.x - wx) + (o.last || 0) < Math.abs(best.x - wx) + (best.last || 0)) best = o;
            }
            if (best) { best.act(button === 2); return; }
        }
        this.use(button === 2);
    },

    // ---- with the hands

    enemy(reach) {
        let best = null, dist = reach;
        for (const n of NPCs.entities) {
            const dx = n.x - Player.x, k = NPCs.KINDS[n.type];
            if (!k || n.hp <= 0 || !!n.under !== Player.under || dx * Player.facing < -14) continue;
            const d = Math.abs(dx) - k.w / 2;
            if (d < dist && n.y < Player.y + 62 && n.y + k.h > Player.y - 14) { best = n; dist = d; }
        }
        return best;
    },

    // Each tempering adds a tenth
    damage(item) { return (this.DAMAGE[item?.id] || 8) * (1 + 0.1 * (item?.plus || 0)); },

    strike(item, isSecondHand) {
        const dmg = this.damage(item), blade = ['sword', 'moon_blade', 'dragon_blade'].includes(item?.id);
        Player.swing = 1;
        this.ready = Survival.time + (blade ? 0.32 : 0.42);
        Sound.play('swing', Player.x);
        // A sword reaches all that stand there
        let hits = 0;
        for (const n of [...NPCs.entities]) {
            const dx = n.x - Player.x, k = NPCs.KINDS[n.type];
            if (n.hp <= 0 || !!n.under !== Player.under || dx * Player.facing < -14 || Math.abs(dx) - k.w / 2 > (blade ? 62 : 50) || n.y > Player.y + 62 || n.y + k.h < Player.y - 14) continue;
            const crit = Math.random() < 0.12 || !Player.grounded && Player.vy < -60;
            NPCs.hurt(n, Math.round(dmg * (crit ? 1.8 : 0.9 + Math.random() * 0.2)), Player.facing, crit);
            if (item?.id === 'moon_blade') n.chill = Survival.time + 1.5;
            if (++hits && !blade) break;
        }
        if (hits) { if (item?.durability !== undefined) Inventory.consumeHandItem(isSecondHand, blade ? 0.6 : 1); Pads.rumble(Seats.cur, 0.35, 70); }
        return hits;
    },

    say(text, held) { if (!held) Game.showMessage(text, 1.5); },

    // Use selected item
    use(isSecondHand = false, held = false) {
        if (Player.isDead || Fishing.active || Game.menuOpen()) return;
        if (Build.active) { Build.use(isSecondHand); return; }
        if (Player.state === 'sleeping') { if (Player.stats.sleep > 5) Player.state = 'idle'; return; }
        if (Player.actionTimer > 0 || Survival.time < this.ready) return;
        const item = Inventory.getHandItem(isSecondHand), x = Player.x, y = Player.y, id = item?.id;
        if (Player.ride) { if (id === 'fuel') Vehicles.refuel(Player.ride, isSecondHand); else if (id === 'shotgun') this.shoot(item, isSecondHand); return; }
        if (this.eat(item, isSecondHand)) return;

        // Whoever stands in front comes first
        if ((!item || this.DAMAGE[id]) && this.enemy(50)) { this.strike(item, isSecondHand); return; }

        switch (id) {
            case undefined: this.gather(null, isSecondHand, held); break;
            case 'axe': case 'pickaxe': if (!this.gather(id, isSecondHand, held) && id === 'pickaxe') this.dig(item, isSecondHand, held); else if (id === 'axe' && Player.actionTimer <= 0) this.strike(item, isSecondHand); break;
            case 'sword': case 'moon_blade': case 'dragon_blade': this.strike(item, isSecondHand); break;
            case 'shovel': this.dig(item, isSecondHand, held); break;
            case 'shotgun': this.shoot(item, isSecondHand); break;
            case 'hammer': Crafting.toggle(); break;
            case 'anvil': Anvil.open(x); break;
            case 'flint_steel': {
                const cold = o => !o.lit, target = World.closest(World.campfires, x, y, 60, cold) || World.closest(World.torches, x, y, 60, cold);
                if (target) this.light(target);
                else if (Inventory.secondHand?.id === 'torch' && !Inventory.secondHand.lit) { Inventory.secondHand.lit = true; Inventory.consumeHandItem(isSecondHand, 1); Sound.play('fire', x); Game.showMessage('Your torch burns.', 1.5); }
                else this.say('No unlit campfire or torch nearby!');
                break;
            }
            case 'ice_drill': {
                const col = World.getColumnAt(x);
                if (Player.under || col?.type !== 'ice') { this.say('Can only drill on ice!'); return; }
                if (World.isBridgeAt(x)) { this.say('Cannot drill through the bridge!'); return; }
                if (World.fishingHoles.near(x - 40, x + 40).length) { this.say('Too close to another hole!'); return; }
                Player.startAction(2.2, 'chopping', () => {
                    if (!World.addFishingHole(x)) return;
                    Voxels.drillHole(x);
                    Inventory.consumeHandItem(isSecondHand, 1);
                    World.fx('snow', x, 8);
                    Game.showMessage('Made a fishing hole! Use your rod here.', 2);
                }, () => { Sound.play('ice', x); Effects.burst(x + Player.facing * 14, 8, '#d8ecff', 5, 90); });
                break;
            }
            case 'fishing_rod': {
                const hole = this.hole();
                if (hole) Fishing.startFishing(hole); else this.say('No fishing hole nearby! Drill one into the ice.');
                break;
            }
            case 'scoop': { const hole = this.hole(); if (hole) this.drink(hole, isSecondHand); else if (!Player.under) this.snow(isSecondHand); break; }
            case 'firewood': {
                const f = World.closest(World.campfires, x, y, 80, f => f.lit);
                if (!f) this.say('Use near a campfire to add fuel.');
                else if (f.permanent) this.say('This fire never dies.');
                else { Inventory.consumeHandItem(isSecondHand, 1); f.fuel = 100; Sound.play('fire', f.x); this.say('Added fuel to fire.'); }
                break;
            }
            case 'tent': {
                if (Player.under && Voxels.solidAt(x, y + 52)) { this.say('No room for a tent.'); return; }
                const left = (item.durability ?? 5) - 1;
                if (!World.addTent(x, y, left)) { this.say('Too close to another tent!'); return; }
                Inventory.removeHandItem(isSecondHand);
                World.fx('build', x, y + 10);
                Game.showMessage(left <= 0 ? 'Pitched tent! (It looks very fragile...)' : 'Pitched tent! Stand inside for shelter.', 2);
                break;
            }
            case 'torch': {
                World.addTorch(x + Player.facing * 14, Player.under ? Caves.floorBelow(x, y + 4) ?? y : World.getSurfaceY(x + Player.facing * 14), item.durability ?? 100, !!item.lit);
                Inventory.removeHandItem(isSecondHand);
                break;
            }
            case 'fuel': {
                const v = World.vehicles.find(v => Math.abs(v.x - x) < 90 && Vehicles.KINDS[v.kind].tank);
                if (v) Vehicles.refuel(v, isSecondHand); else this.say('Use it at a vehicle with an engine.');
                break;
            }
            case 'hide': case 'coat': case 'king_coat': case 'dragon_coat': {
                const old = Inventory.clothing;
                Inventory.removeHandItem(isSecondHand);
                Inventory.clothing = item;
                if (old) Inventory.give(old);
                Game.showMessage(`You put on the ${item.name.toLowerCase()}.`, 1.5);
                break;
            }
            default: if (!held) Game.showMessage(Inventory.ABOUT[id] || item.name, 2);
        }
    },

    FOOD: { // hunger, thirst, warmth, health
        cooked_fish: [30, 5, 0, 0], cooked_fish_large: [50, 10, 0, 4], smoked_fish: [40, 0, 0, 10], raw_fish: [10, 0, -5, 0], raw_fish_large: [20, 0, -5, 0], moonfish: [45, 20, 20, 80]
    },
    eat(item, isSecondHand) {
        const p = Player.stats, add = (k, n) => { p[k] = Math.max(0, Math.min(100, p[k] + n)); };
        if (item?.id === 'bandage') {
            if (p.health >= 99) { Game.showMessage('You are not hurt.', 1.2); return true; }
            Player.startAction(1, 'idle', () => { Inventory.consumeHandItem(isSecondHand, 1); add('health', 40); Sound.play('good', Player.x); Game.showMessage('Bandaged. (+40 health)', 1.5); });
            return true;
        }
        const f = item && this.FOOD[item.id];
        if (!f) return false;
        const [hunger, thirst, warmth, health] = f;
        add('hunger', hunger); add('thirst', thirst); add('warmth', warmth); add('health', health);
        Inventory.consumeHandItem(isSecondHand, 1);
        this.ready = Survival.time + 0.4;
        Sound.play('eat', Player.x);
        Game.showMessage(`Ate ${item.name.toLowerCase()}${warmth < 0 ? '... (-5 warmth)' : item.id === 'moonfish' ? '. It is warm, and your wounds close.' : `! (+${hunger} hunger)`}`, 1.5);
        return true;
    },

    hole() { return World.closest(World.fishingHoles, Player.x, Player.under ? -999 : 0, 50) || this.water(); },
    // Open water in front of one's feet, or under a bridge
    water() {
        if (Player.under) return null;
        const T = World.TILE_SIZE, c = Math.round(Player.x / T), wet = i => World.columns[i]?.type === 'water' && World.columns[i].surfaceY < -30;
        if (wet(c)) return { x: Player.x, y: 0 };
        for (const d of [1, 2]) for (const way of [Player.facing, -Player.facing]) if (wet(c + d * way)) return { x: (c + d * way) * T, y: 0 };
        return null;
    },
    drink(hole, isSecondHand = false) {
        Player.startAction(1.2, 'chopping', () => {
            Player.stats.thirst = Math.min(100, Player.stats.thirst + 40);
            if (Inventory.getHandItem(isSecondHand)?.id === 'scoop') Inventory.consumeHandItem(isSecondHand, 1);
            Sound.play('splash', hole.x);
            Game.showMessage('Clear and cold. (+40 thirst)', 2);
        });
    },
    snow(isSecondHand = null) {
        if (Climate.snow(Player.x) < 0.5) { if (isSecondHand !== null) this.say('There is no snow here. Use it at the water.'); return; }
        if (isSecondHand === null && Player.stats.thirst > 92) return;
        Player.startAction(1.2, 'chopping', () => {
            Player.stats.thirst = Math.min(100, Player.stats.thirst + 4);
            Player.stats.warmth = Math.max(0, Player.stats.warmth - 4);
            if (isSecondHand !== null) Inventory.consumeHandItem(isSecondHand, 1);
            Sound.play('eat', Player.x);
            Game.showMessage('Ate snow: a little water, -4 warmth. A hole in the ice has more.', 1.5);
        });
    },
    sleep() {
        if (Player.stats.sleep > 97) { Game.showMessage('You are not tired.', 1.2); return; }
        if (Moons.now()) { Game.showMessage(`No one sleeps under the ${Moons.now().name}.`, 2); return; }
        Player.state = 'sleeping';
        Game.showMessage(SpatialSyncDB.players.length > 1 ? 'Good night. The night is short when all of you sleep.' : 'Good night. Time flies while you sleep.', 2.5);
    },
    light(o) {
        if (!Inventory.hasItem('flint_steel')) { Game.showMessage('You need flint & steel!', 1.5); return; }
        if (o.gate && !Inventory.hasItem('firewood', 2)) { Game.showMessage('The fire at the gate needs 2 firewood.', 1.5); return; }
        Player.startAction(1, 'chopping', () => {
            if (o.gate) Inventory.removeItem('firewood', 2);
            o.lit = true; o.fuel = 100;
            Inventory.damageItemById('flint_steel', 1);
            Sound.play('fire', o.x);
            Game.showMessage('Fire started!', 1.5);
        }, () => Effects.burst(o.x, o.y + 10, '#ffd060', 4, 80));
    },
    pick(o, second) {
        Network.take(World.groundItems, o, () => {
            if (second) Inventory.moveToSecondHand({ ...o.item }); else Inventory.give({ ...o.item });
            Sound.play('tick');
            if (!second) Game.showMessage('Picked up ' + o.item.name, 1.2);
        });
    },

    gateText(g, held) {
        const mends = held && (held.id === 'firewood' || held.id === 'rock') && g.durability < g.maxDurability;
        return mends ? `Repair the gate with ${held.name.toLowerCase()}` : g.durability <= 0 ? 'The gate is broken' : g.open ? 'Close the gate' : 'Open the gate';
    },
    gate(g, held) {
        if (held && (held.id === 'firewood' || held.id === 'rock') && g.durability < g.maxDurability) {
            Player.startAction(0.4, 'chopping', () => {
                if (g.durability <= 0) g.open = false;
                g.durability = Math.min(g.maxDurability, g.durability + 10);
                Inventory.consumeHandItem(false, 1);
                Game.showMessage(`Repaired gate with ${held.name}! (+10 hp)`, 1.5);
            }, () => Sound.play('build', g.x));
        } else if (g.durability > 0) {
            g.open = !g.open;
            Sound.play('door', g.x);
            Game.showMessage(g.open ? 'Gate opened.' : 'Gate closed.', 1.5);
        } else Game.showMessage('Gate is broken! Hold firewood or rock to repair it.', 2);
    },

    // Trees and rocks, and what one has built. Bare hands take five times as long.
    gather(tool, isSecondHand, held) {
        const x = Player.x, y = Player.y, slow = tool ? 1 : 5, alive = o => o.alive;
        const tree = tool !== 'pickaxe' && !Player.under && World.closest(World.trees, x, y, 60, alive), rock = !tree && tool !== 'axe' && !Player.under && World.closest(World.rocks, x, y, 60, alive);
        const worn = () => { if (tool) Inventory.consumeHandItem(isSecondHand, 1); };
        if (tree) {
            Player.facing = Math.sign(tree.x - x) || 1;
            Player.startAction(1.3 * slow, 'chopping', () => {
                if (!tree.alive) return;
                tree.alive = false; tree.felled = Survival.time; tree.fallTo = tree.x >= x ? 1 : -1;
                Inventory.addItem('firewood', Math.max(1, Difficulty.gain(2 + (Math.random() * 2 | 0) + (tree.type || 0))));
                World.treeEggs.push({ x: tree.x, y: World.groundY(tree.x), type: tree.type });
                World.fx('wood', tree.x, y + 20);
                worn();
                Quests.note('chop', 'tree', 1);
            }, () => { tree._shake = Survival.time + 0.3; Sound.play('chop', tree.x); Effects.burst(tree.x, y + 18, '#c09060', 4, 90); Effects.burst(tree.x, y + 80, '#ffffff', 4, 40); });
            return true;
        }
        if (rock) {
            Player.facing = Math.sign(rock.x - x) || 1;
            Player.startAction(1.7 * slow, 'chopping', () => {
                if (!rock.alive) return;
                rock.alive = false;
                Inventory.addItem('rock', Math.max(1, Difficulty.gain(3 + (Math.random() * 6 | 0))));
                if (Math.random() < 0.25) { Inventory.addItem('iron', 1); Game.showMessage('There was iron in it!', 1.5); }
                World.rockEggs.push({ x: rock.x, groundCol: rock.groundCol, y: World.groundY(rock.x) });
                World.fx('stone', rock.x, y + 14);
                worn();
            }, () => { rock._shake = Survival.time + 0.25; Sound.play('mine', rock.x); Effects.burst(rock.x, y + 20, '#b0b0b8', 5, 110); });
            return true;
        }
        if (held) return false;
        const chest = tool !== 'pickaxe' && World.closest(World.chests, x, y, 40, c => !c.loot), grave = tool === 'pickaxe' && World.closest(World.tombstones, x, y, 40), tomb = chest || grave;
        if (tomb && (tool || chest)) {
            Player.startAction(1.5 * slow, 'chopping', () => {
                if (!(chest ? World.chests : World.tombstones).remove(tomb)) return;
                for (const item of tomb.inventory) if (item) World.addGroundItem(tomb.x + (Math.random() - 0.5) * 40, item, Player.under ? tomb.y : null);
                if (chest) Inventory.addItem('firewood', 3);
                World.fx(chest ? 'wood' : 'stone', tomb.x, tomb.y + 14);
                worn();
            }, () => Sound.play(chest ? 'chop' : 'mine', tomb.x));
            return true;
        }
        if (tool === 'axe') return false;
        if (!tool || Player.under) return false;
        this.say('No rocks nearby to mine. Tunnels are dug below the ground.', held);
        return true;
    },

    // Tunnels under the ground. On the land a shovel finds bait.
    dig(item, isSecondHand, held) {
        const s = Seats.cur, x = Player.x, y = Player.y;
        if (!Player.under) {
            if (item.id !== 'shovel') return;
            Player.startAction(1.3, 'chopping', () => {
                Inventory.consumeHandItem(isSecondHand, 1);
                World.fx('snow', x + Player.facing * 14, y + 4);
                if (Math.random() < 0.45) { Inventory.addItem('bait', 1 + (Math.random() * 2 | 0)); Game.showMessage('Dug up some bait!', 2); }
                else Game.showMessage('Dug around, found nothing.', 1.5);
            }, () => { Sound.play('step', x); Effects.burst(x + Player.facing * 16, y + 4, '#ffffff', 5, 100); });
            return;
        }
        // Where to: up and down with the keys or the stick, else straight on
        let up = (s.keys.KeyW ? 1 : 0) - (s.keys.KeyS ? 1 : 0);
        if (Controls.aims(s) && !up) { const my = s.height * 0.6 + s.camera.y - s.mouseY - y - 25, mx = s.camera.x + s.mouseX - s.width / 2 - x; if (Math.abs(my) > Math.abs(mx) * 1.2 && Math.abs(my) > 30) up = Math.sign(my); }
        const box = up > 0 ? [x, y + 56, 32, 24] : up < 0 ? [x, y - 10, 32, 24] : [x + Player.facing * 22, y + 26, 28, 56];
        const solid = [[-10, 20], [-10, 0], [-10, -20], [10, 20], [10, 0], [10, -20], [0, 0]].some(([a, b]) => Voxels.solidAt(box[0] + a, box[1] + Math.max(-box[3] / 2 + 2, Math.min(box[3] / 2 - 2, b))));
        if (!solid) { if (!held) this.strike(item, isSecondHand); return; }
        const wall = World.props.near(x - 40, x + 40).find(p => p.kind === 'door' && !p.open && Math.abs(p.y - y) < 60 && (p.x - x) * Player.facing > 0);
        if (wall) { this.say('That door is stronger than your tool.', held); return; }
        Player.startAction(item.id === 'pickaxe' ? 0.7 : 1.1, 'chopping', () => {
            if (Dungeons.sealed(box[0], box[1] - box[3] / 2)) { this.say('The rock glows, and the tool does not touch it. Something keeps it shut.'); return; }
            const got = Voxels.dig(...box);
            if (got.no) { this.say(got.no); return; }
            World.digs.push({ x: box[0], y: box[1], w: box[2], h: box[3], _done: true });
            Inventory.consumeHandItem(isSecondHand, 0.35);
            World.fx('stone', box[0], box[1]);
            const iron = Math.floor((got.ore / 14 + Math.random() * (got.ore ? 0.8 : 0)) * Difficulty.of('inc')), gem = got.crystal > 6 && Math.random() < 0.5 ? 1 : 0;
            if (iron) { Inventory.addItem('iron', iron); Effects.number(box[0], box[1], `+${iron} iron`, '#e8c8a0'); }
            if (gem) { Inventory.addItem('gem', 1); Effects.number(box[0], box[1] + 12, '+1 gem', '#90e8ff'); }
            if (Math.random() < got.ground / 260) Inventory.addItem('rock', 1);
        }, () => { Sound.play('mine', x); Effects.burst(box[0] - Player.facing * 8, box[1], '#907860', 5, 90); });
    },

    shoot(item, isSecondHand) {
        const s = Seats.cur, x = Player.x, y = Player.y + 30;
        let dx = Player.facing, dy = 0;
        if (Controls.aims(s)) { dx = s.camera.x + s.mouseX - s.width / 2 - x; dy = s.height * 0.6 + s.camera.y - s.mouseY - y; }
        else if (s.aim.m) { dx = s.aim.x; dy = -s.aim.y; }
        else { const n = this.enemyNear(430); if (n) { dx = n.x - x; dy = n.y + NPCs.KINDS[n.type].h / 2 - y; } }
        const l = Math.hypot(dx, dy) || 1;
        dx /= l; dy /= l;
        if (Math.abs(dx) > 0.1) Player.facing = Math.sign(dx);
        this.ready = Survival.time + 0.65;
        Player.swing = 0.5;
        s.shake = Math.max(s.shake, 0.35);
        Pads.rumble(s, 0.8, 120);
        World.fx('shot', x, y, { dx, dy });
        NPCs.damageInLine(x, y, dx, dy, 480, 62 * (1 + 0.1 * (item.plus || 0)), Player.under);
        Inventory.consumeHandItem(isSecondHand, 0.5);
    },
    // Without a mouse one aims at who is in front
    enemyNear(reach) {
        let best = null, dist = reach;
        for (const n of NPCs.entities) {
            const d = Math.abs(n.x - Player.x);
            if (n.hp > 0 && !!n.under === Player.under && (n.x - Player.x) * Player.facing > 0 && d < dist && Math.abs(n.y - Player.y) < d * 0.7 + 40) { best = n; dist = d; }
        }
        return best;
    },

    // Cook fish automatically over time when held near fire or torch
    cook(dt) {
        const second = !/^raw_fish/.test(Inventory.getSelectedItem()?.id || ''), item = second ? Inventory.secondHand : Inventory.getSelectedItem();
        if (!item || !/^raw_fish/.test(item.id) || Player.isDead || !World.heatAt(Player.x, Player.y)) { this.cookingTimer = 0; return; }
        this.cookingTimer += dt;
        if (this.cookingTimer < 2) return;
        this.cookingTimer = 0;
        const done = item.id.replace('raw', 'cooked');
        Inventory.consumeHandItem(second, 1);
        Inventory.addItem(done, 1);
        Sound.play('fire', Player.x);
        Quests.note('cook', 'fish', 1);
        Game.showMessage(done.endsWith('large') ? 'Cooked a large fish!' : 'Cooked a fish!', 1.5);
    }
};
