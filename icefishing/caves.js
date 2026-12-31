// caves.js — Walking, falling and climbing under the ground, between voxels
const Caves = {
    GRAVITY: 950,
    STEP: 13, // So high one steps up without a jump

    // Closed doors and walls near a place
    blocks(x) {
        const out = [];
        for (const p of World.props.near(x - 60, x + 60)) if (p.kind === 'door' && !p.open) out.push({ x: p.x, y: p.y, w: 14, h: 62 });
        for (const s of World.structures.near(x - 60, x + 60)) if (Build.blocks(s)) out.push({ x: s.x, y: s.y, w: 14, h: 60 });
        return out;
    },

    ladders(x, reach = 24) {
        return World.elevators.near(x - reach, x + reach);
    },
    ladderAt(x, y) {
        return this.ladders(x).find(l => y >= l.y - 4 && y < l.y + l.h - 1);
    },

    hits(o, x, y, blocks) {
        const w = o.w / 2;
        for (let h = 2; h < o.h; h += 7) if (Voxels.solidAt(x - w, y + h) || Voxels.solidAt(x + w, y + h)) return true;
        if (Voxels.solidAt(x - w, y + o.h) || Voxels.solidAt(x + w, y + o.h) || Voxels.solidAt(x, y + o.h)) return true;
        for (const b of blocks) if (Math.abs(b.x - x) < w + b.w / 2 && y < b.y + b.h && y + o.h > b.y) return true;
        return false;
    },

    // Moves something: { x, y (feet), vx, vy, w, h }. Tells what it met.
    move(o, dt, { down = false, fly = false } = {}) {
        const blocks = this.blocks(o.x), met = { wall: 0, ground: false, roof: false, speed: 0 };
        // Sideways, up small steps
        let dx = o.vx * dt;
        while (Math.abs(dx) > .01) {
            const s = Math.sign(dx) * Math.min(3, Math.abs(dx));
            dx -= s;
            if (!this.hits(o, o.x + s, o.y, blocks)) { o.x += s; continue; }
            let up = 0;
            if (!fly && o.vy <= 0) for (let h = 2; h <= this.STEP; h += 2) if (!this.hits(o, o.x + s, o.y + h, blocks)) { up = h; break; }
            if (!up) { met.wall = Math.sign(s); break; }
            o.x += s; o.y += up;
        }
        // Up or down
        let dy = o.vy * dt;
        const n = Math.ceil(Math.abs(dy) / 3) || 1, tops = down || fly ? [] : this.ladders(o.x);
        for (let i = 0; i < n; i++) {
            const y = o.y + dy / n;
            if (dy > 0) {
                if (this.hits(o, o.x, y, blocks)) { met.roof = true; o.vy = 0; break; }
            } else {
                // One can stand on top of a ladder
                const l = tops.find(l => o.y >= l.y + l.h - .5 && y < l.y + l.h);
                if (l) { o.y = l.y + l.h; met.ground = true; met.speed = -o.vy; o.vy = 0; break; }
                if (this.hits(o, o.x, y, blocks)) {
                    // Down to the edge of the voxel
                    let t = o.y;
                    while (t - 1 > y && !this.hits(o, o.x, t - 1, blocks)) t -= 1;
                    o.y = t; met.ground = true; met.speed = -o.vy; o.vy = 0; break;
                }
            }
            o.y = y;
        }
        return met;
    },

    // The floor below a place, or null
    floorBelow(x, y, far = 400) {
        for (let h = 0; h < far; h += 2) if (Voxels.solidAt(x, y - h)) return Math.floor((y - h) / Voxels.SIZE) * Voxels.SIZE + Voxels.SIZE;
        return null;
    },

    // Whether one can see from one place to the other
    clear(x0, y0, x1, y1) {
        const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 6);
        for (let i = 1; i < n; i++) if (Voxels.solidAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
        for (const b of this.blocks((x0 + x1) / 2)) if ((b.x - x0) * (b.x - x1) < 0 && Math.abs(b.y - y0) < 60) return false;
        return true;
    }
};
