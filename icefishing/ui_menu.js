// ui_menu.js - Generic utility for rendering standardized menus

const UIMenu = {
    // Shared dimensions
    get width() { return Seats.cur?.tall ? 560 : 620; },
    get height() { return Seats.cur?.tall || Crafting.isOpen && Crafting.known().length > 24 ? 400 : 320; },
    // Letters in this size, larger on a phone
    font(px, bold = false) { return `${bold ? 'bold ' : ''}${Math.round(px * (Seats.cur?.small ? 1.35 : 1))}px monospace`; },
    slotSize: 52,
    gap: 4,

    // Define colors used globally for menus
    colors: {
        bg: '#141e32',
        border: '#6496c8',
        title: '#99ccff',
        text: '#ececec',
        slotBg: 'rgba(40,50,70,0.8)',
        slotBorder: 'rgba(100,150,200,0.5)'
    },

    inside(b, x, y) { return !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; },
    // The same as a place for a controller, by its middle
    spot(key, b, more = {}) { return { key, x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h, ...more }; },

    // What something is, below or above it
    tip(ctx, x, y, title, lines, canvasW, canvasH) {
        // In lines that fit
        lines = lines.flatMap(l => { const out = ['']; for (const w of String(l).split(' ')) { const t = out[out.length - 1]; if (t && (t + ' ' + w).length > (Seats.cur?.small ? 46 : 90)) out.push(w); else out[out.length - 1] = t ? t + ' ' + w : w; } return out; });
        ctx.font = this.font(13, true);
        let w = ctx.measureText(title).width;
        ctx.font = this.font(11);
        for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
        w += 20;
        const k = Seats.cur?.small ? 1.35 : 1;
        const h = (26 + lines.length * 15) * k, tx = Math.max(6, Math.min(canvasW - w - 6, x - w / 2)), ty = y - h - 34 < 4 ? y + 34 : y - h - 34;
        ctx.fillStyle = '#0c1424'; ctx.strokeStyle = this.colors.border; ctx.lineWidth = 1;
        ctx.fillRect(tx, ty, w, h); ctx.strokeRect(tx, ty, w, h);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffcc66'; ctx.font = this.font(13, true); ctx.fillText(title, tx + 10, ty + 17 * k);
        ctx.fillStyle = '#b8c8d8'; ctx.font = this.font(11);
        lines.forEach((l, i) => ctx.fillText(l, tx + 10, ty + (33 + i * 15) * k));
    },

    // Helper to calculate Y position to bottom-align with a 100px margin
    calculateYPosition(canvasW, canvasH) {
        return Seats.cur.tall ? this.above(canvasW, canvasH, this.height) : canvasH - this.height - 100;
    },
    // So that it ends over the bag
    above(canvasW, canvasH, h) {
        return Inventory.getLayout(canvasW, canvasH).startY - 24 - h;
    },

    // Left edge of what is next to the inventory
    besideX(canvasW, w) {
        return Seats.cur.tall ? (canvasW - w) / 2 : (canvasW - (Inventory.WIDTH + 24 + w)) / 2 + Inventory.WIDTH + 24;
    },

    renderMenuBase(ctx, canvasW, canvasH, title, sourceObject) {
        const x = this.besideX(canvasW, this.width);
        const y = this.calculateYPosition(canvasW, canvasH);
        if (sourceObject && sourceObject.ui) Object.assign(sourceObject.ui, { x, y, w: this.width, h: this.height });

        // Background
        ctx.fillStyle = this.colors.bg;
        ctx.strokeStyle = this.colors.border;
        ctx.lineWidth = 3;
        ctx.fillRect(x, y, this.width, this.height);
        ctx.strokeRect(x, y, this.width, this.height);

        // Title
        ctx.fillStyle = this.colors.title;
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(title.toUpperCase(), x + this.width / 2, y + 25);
        ctx.textAlign = 'left';

        return { x, y, w: this.width, h: this.height };
    },

    // Renders a grid on the left side of the menu (like items for sale, or recipes)
    // Left side takes up a specific portion of the width
    renderLeftGrid(ctx, bounds, label, items, renderItemCallback) {
        const { x, y, w, h } = bounds;

        ctx.fillStyle = this.colors.text;
        ctx.font = '14px monospace';
        ctx.fillText(label, x + 15, y + 55);

        const itemsPerRow = Seats.cur.tall ? 7 : 8;
        const slotsBounds = []; // Array of slot positions for clicking

        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            const row = Math.floor(i / itemsPerRow);
            const col = i % itemsPerRow;

            const sx = x + 15 + col * (this.slotSize + this.gap);
            const sy = y + 70 + row * (this.slotSize + this.gap + 25);

            // Slot BG
            ctx.fillStyle = this.colors.slotBg;
            ctx.fillRect(sx, sy, this.slotSize, this.slotSize);
            ctx.strokeStyle = this.colors.slotBorder;
            ctx.lineWidth = 1;
            ctx.strokeRect(sx, sy, this.slotSize, this.slotSize);

            // Pass execution to callback to customize the innards (prices, red shade, etc)
            renderItemCallback(ctx, item, i, sx, sy, this.slotSize);

            slotsBounds.push({ x: sx, y: sy, w: this.slotSize, h: this.slotSize, index: i, item: item });
        }

        return slotsBounds;
    },

    // Renders the right bounding area block for interactions (selling/repairing)
    renderRightPanel(ctx, bounds, label, subLabel) {
        const { x, y, w, h } = bounds;
        const rx = x + w - 160;

        ctx.fillStyle = 'rgba(20,30,50,0.6)';
        ctx.fillRect(rx, y + 50, 145, h - 65);

        ctx.fillStyle = '#ddd';
        ctx.font = '14px monospace';
        ctx.fillText(label, rx + 15, y + 75);

        ctx.fillStyle = '#888';
        ctx.font = '10px monospace';
        ctx.fillText(subLabel, rx + 15, y + 90);

        return { rx, ry: y + 50, rw: 145, rh: h - 65 };
    },

    // Helper to draw the action slot inside the Right Panel
    renderActionSlot(ctx, panelBounds, slotSize) {
        const { rx, ry, rw, rh } = panelBounds;
        const ssx = rx + (rw - slotSize) / 2;
        const ssy = ry + 50;

        ctx.fillStyle = 'rgba(10,15,25,0.8)';
        ctx.fillRect(ssx, ssy, slotSize, slotSize);
        ctx.strokeStyle = this.colors.border;
        ctx.lineWidth = 2;
        ctx.strokeRect(ssx, ssy, slotSize, slotSize);

        return { x: ssx, y: ssy, w: slotSize, h: slotSize };
    },

    // Helper to draw standard interaction button beneath action slot
    renderActionButton(ctx, panelBounds, slotY, slotSize, label, colorHex) {
        const { rx, ry, rw, rh } = panelBounds;
        const btnW = 116;
        const btnH = 24;
        const btnX = rx + (rw - btnW) / 2;
        const btnY = slotY + slotSize + 20;

        ctx.fillStyle = colorHex;
        ctx.fillRect(btnX, btnY, btnW, btnH);
        ctx.strokeStyle = '#fff';
        ctx.strokeRect(btnX, btnY, btnW, btnH);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, btnX + btnW / 2, btnY + 17);
        ctx.textAlign = 'left';

        return { x: btnX, y: btnY, w: btnW, h: btnH };
    }
};

// Places that hold an item, in all menus: { key, x, y, s, get(), set(item) }.
// takes(item) tells whether it may lie there, with a reason if not.
const Slots = {
    at(list, x, y) { return list.find(o => x >= o.x && x < o.x + o.s && y >= o.y && y < o.y + o.s); },

    down(list, x, y, shift, ctrl, button) {
        const slot = this.at(list, x, y);
        if (!slot) return false;
        const item = slot.get();
        if (Inventory.dragItem || !item) return true;
        if (button === 2) {
            slot.set(null);
            if (slot.key === 'second' || slot.key === 'cloth') Inventory.give(item); else Inventory.moveToSecondHand(item);
        } else if (item.stackable && item.count > 1 && (shift || ctrl)) {
            const n = ctrl ? 1 : Math.max(1, Math.floor(item.count / 2));
            Inventory.dragItem = { ...item, count: n };
            slot.set({ ...item, count: item.count - n });
            Inventory.dragSource = { slot };
        } else {
            Inventory.dragItem = item;
            slot.set(null);
            Inventory.dragSource = { slot };
        }
        Sound.play('tick');
        return true;
    },

    up(list, x, y) {
        const slot = this.at(list, x, y), item = Inventory.dragItem;
        if (!slot) return false;
        const why = slot.takes ? slot.takes(item) : true;
        if (why !== true && Inventory.dragSource?.slot?.key !== slot.key) { Game.showMessage(why, 1.5); return true; }
        const there = slot.get(), src = Inventory.dragSource;
        if (src?.type === 'shop_buy') {
            if (there && !(there.id === item.id && item.stackable && there.count < there.maxStack)) { Game.showMessage('Cannot place item there!', 1.5); return true; }
            if (!Shop.pay(src.index)) return true;
        }
        Inventory.dragItem = Inventory.dragSource = null;
        if (there && there.id === item.id && item.stackable) {
            const add = Math.min(item.count, there.maxStack - there.count);
            slot.set({ ...there, count: there.count + add });
            if (item.count > add) { Inventory.dragItem = { ...item, count: item.count - add }; Inventory.dragSource = src; }
        } else {
            slot.set(item);
            if (there) { Inventory.dragItem = there; Inventory.dragSource = { slot }; }
        }
        Sound.play('tick');
        return true;
    },

    // Puts an item into some of these, first on top of the same. Gives what is left.
    fill(list, item) {
        let n = item.count || 1;
        const ok = list.filter(s => !s.takes || s.takes(item) === true);
        if (item.stackable) for (const s of ok) {
            const there = s.get();
            if (n > 0 && there && there.id === item.id && there.count < there.maxStack) { const add = Math.min(n, there.maxStack - there.count); s.set({ ...there, count: there.count + add }); n -= add; }
        }
        for (const s of ok) if (n > 0 && !s.get()) { const add = Math.min(n, item.maxStack || 1); s.set({ ...item, count: add }); n -= add; }
        return n > 0 ? { ...item, count: n } : null;
    },

    spots(list) { return list.map(o => ({ key: o.key, x: o.x + o.s / 2, y: o.y + o.s / 2, w: o.s, h: o.s, item: o.get(), slot: o })); },

    draw(ctx, o, bg, border, wide = 1) {
        ctx.fillStyle = bg; ctx.fillRect(o.x, o.y, o.s, o.s);
        ctx.strokeStyle = border; ctx.lineWidth = wide; ctx.strokeRect(o.x, o.y, o.s, o.s);
        const item = o.get();
        if (item) Inventory.renderItemIcon(ctx, item, o.x + 6, o.y + 6, o.s - 12);
    }
};
