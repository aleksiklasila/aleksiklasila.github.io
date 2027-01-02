// effects.js — Sparks, snow, smoke and numbers that fly about for a moment
const Effects = {
    bits: [],
    later: [],
    MAX: 500,

    init() { this.bits = []; },
    add(b) {
        if (this.bits.length >= this.MAX) this.bits.shift();
        b.max = b.life;
        this.bits.push(b);
    },

    burst(x, y, color, n = 8, speed = 100, more = {}) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI, v = speed * (0.4 + Math.random() * 0.8);
            this.add({ kind: 'bit', x: x + (Math.random() - 0.5) * 10, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 420, size: 1.5 + Math.random() * 2.5, color, life: 0.35 + Math.random() * 0.4, ...more });
        }
    },
    puff(x, y, vx, size = 8, color = '#e8eef4') { this.add({ kind: 'smoke', x, y, vx, vy: 10, g: 0, size, color, life: 0.9 }); },
    number(x, y, n, color = '#fff') {
        if (n) this.add({ kind: 'text', text: String(n), x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 30, vy: 70, g: 110, color, life: 0.9 });
    },

    // The nearest players feel it
    shake(x, y, much) {
        for (const s of Seats.list) { const d = Math.hypot(s.player.x - x, s.player.y - y); if (d < 500) s.shake = Math.max(s.shake, much * (1 - d / 500)); }
    },

    // Something that all players see. See World.fx
    play(d) {
        const { what, x, y } = d;
        switch (what) {
            case 'slam': this.burst(x, y + 6, '#a09080', 12, 120); this.shake(x, y, 0.5); Sound.play('door', x); break;
            case 'poof': for (let i = 0; i < 7; i++) this.puff(x + (Math.random() - 0.5) * 26, y + Math.random() * 20, (Math.random() - 0.5) * 50, 10); Sound.play('poof', x); break;
            case 'wood': this.burst(x, y, '#a07040', 9, 130); Sound.play('chop', x); break;
            case 'stone': this.burst(x, y, '#9a9aa2', 9, 130); Sound.play('mine', x); break;
            case 'build': this.burst(x, y, '#e8d8b0', 10, 110); this.puff(x - 12, y, -30); this.puff(x + 12, y, 30); Sound.play('built', x); break;
            case 'blood': this.burst(x, y, d.color || '#b02020', 7, 130); if (d.n) this.number(x, y + 26, d.n, d.crit ? '#ffd040' : '#ffffff'); Sound.play('hit', x); break;
            case 'pound': NPCs.quake(x, y); this.burst(x, y + 3, '#bfe6ff', 26, 230); this.shake(x, y, 1); Sound.play('pound', x); break;
            case 'gold': this.burst(x, y, '#ffd84a', 18, 160); Sound.play('coin', x); break;
            case 'snow': this.burst(x, y, '#ffffff', 14, 150); break;
            case 'splash': this.burst(x, y, '#7ab8e8', 16, 190); Sound.play('splash', x); break;
            case 'boom': this.burst(x, y, '#ff9030', 26, 260); for (let i = 0; i < 6; i++) this.puff(x, y + i * 6, (Math.random() - 0.5) * 90, 16, '#777'); this.shake(x, y, 1); Sound.play('shot', x); break;
            case 'shot': {
                const dx = d.dx, dy = d.dy;
                this.add({ kind: 'flash', x: x + dx * 22, y: y + dy * 22, vx: 0, vy: 0, g: 0, size: 12, color: '#ffffa0', life: 0.08 });
                for (let i = 0; i < 6; i++) { const a = (Math.random() - 0.5) * 0.16, v = 900 + Math.random() * 400; this.add({ kind: 'trace', x: x + dx * 20, y: y + dy * 20, vx: (dx - dy * a) * v, vy: (dy + dx * a) * v, g: 0, size: 3, color: '#ffe844', life: 0.14 + Math.random() * 0.1 }); }
                for (let i = 0; i < 3; i++) this.puff(x + dx * 26, y + dy * 26, dx * 40, 7, '#bbb');
                Sound.play('shot', x);
                break;
            }
            case 'arrow': this.add({ kind: 'trace', x, y, vx: d.vx, vy: d.vy, g: 0, size: 2, color: '#f0e0b0', life: d.life }); Sound.play('swing', x); break;
            case 'bone': this.add({ kind: 'bone', x, y, vx: d.vx, vy: d.vy, g: 420, size: 4, color: '#f4ecd0', life: 2.2, dmg: d.dmg }); Sound.play('swing', x); break;
            case 'breath': this.add({ kind: 'flame', x, y, vx: d.vx, vy: d.vy, g: 60, size: 9, color: d.color, life: 1.1, dmg: d.dmg, cold: d.cold }); Sound.play('swing', x); break;
            case 'shield': this.burst(x, y, '#a8e4ff', 9, 150); Sound.play('ice', x); break;
            case 'growl': Sound.play('growl', x); break;
            case 'howl': Sound.play('howl', x); break;
        }
    },

    update(dt) {
        const l = this.bits;
        let n = 0;
        for (const b of l) {
            b.life -= dt;
            if (b.life <= 0) continue;
            b.vy -= b.g * dt;
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.kind === 'smoke') { b.vx *= 1 - dt * 2; b.vy += 14 * dt; }
            // What was thrown ends at rock or at a player. Each screen looks after its own.
            if (b.dmg) {
                if (Voxels.solidAt(b.x, b.y)) { this.later.push(b); continue; }
                let hit = false;
                Seats.each(() => { if (!hit && Player.under && !Player.isDead && Math.abs(Player.x - b.x) < 14 && b.y > Player.y - 2 && b.y < Player.y + 52) { hit = true; if (Player.hurt(b.dmg, b.kind === 'flame' ? 'Killed by the breath of a dragon' : 'Struck by a bone', b.x - b.vx, 0.4) && b.cold) Player.stats.warmth = Math.max(0, Player.stats.warmth - b.cold); } });
                if (hit) { this.later.push(b); continue; }
            }
            l[n++] = b;
        }
        l.length = n;
        for (const b of this.later.splice(0)) this.burst(b.x, b.y, b.kind === 'flame' ? b.color : '#e8e0c0', 5, 90);
    },

    render(ctx, view, front) {
        for (const b of this.bits) {
            // Numbers and fire shine in the dark
            if ((b.kind === 'text' || b.kind === 'trace' || b.kind === 'flash' || b.kind === 'bone' || b.kind === 'flame') !== front) continue;
            const s = Game.worldToScreen(b.x, b.y), t = b.life / b.max;
            if (s.x < -30 || s.x > view.width + 30 || s.y < -30 || s.y > view.height + 30) continue;
            ctx.fillStyle = b.color;
            if (b.kind === 'bit') { ctx.globalAlpha = Math.min(1, t * 2); ctx.fillRect(s.x - b.size / 2, s.y - b.size / 2, b.size, b.size); }
            else if (b.kind === 'trace') { const l = Math.hypot(b.vx, b.vy) || 1; ctx.globalAlpha = t; ctx.strokeStyle = b.color; ctx.lineWidth = b.size; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - b.vx / l * 12, s.y + b.vy / l * 12); ctx.stroke(); }
            else if (b.kind === 'bone') { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(b.life * 14); ctx.fillStyle = '#4a4030'; ctx.fillRect(-9, -3.5, 18, 7); ctx.fillStyle = b.color; ctx.fillRect(-7, -1.5, 14, 3); for (const x of [-8, 5]) { ctx.fillRect(x, -3, 3, 6); } ctx.restore(); }
            else if (b.kind === 'flame') { ctx.globalAlpha = 0.35 + 0.5 * t; ctx.beginPath(); ctx.arc(s.x, s.y, b.size * (1.5 - t * 0.6), 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, b.size * 0.4, 0, Math.PI * 2); ctx.fill(); }
            else if (b.kind === 'text') { ctx.globalAlpha = Math.min(1, t * 2); ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText(b.text, s.x, s.y); ctx.fillText(b.text, s.x, s.y); ctx.textAlign = 'left'; }
            else { ctx.globalAlpha = b.kind === 'flash' ? t : t * 0.35; ctx.beginPath(); ctx.arc(s.x, s.y, b.kind === 'flash' ? b.size : b.size * (0.5 + (1 - t)), 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
    }
};
