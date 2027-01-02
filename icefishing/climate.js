// climate.js — The world from the west to the east: desert, a small sea, summer,
// autumn, winter, the town, and then ever colder. What depends on how far one is
// along that way is asked for here. Places are in columns, each is a metre wide.
const Climate = {
    FORT: 220, SEA: [420, 500], CAMP: 620, TOWN: 2000,
    // The strongholds, each with the boss that keeps the next moon
    HOLDS: [2650, 3300, 3950, 4700],
    // Ponds on the way, [middle, how wide], with a bridge over each
    PONDS: [[760, 10], [1030, 12]],

    // Columns -> a value, straight between the points
    LINES: {
        // Degrees warmer than in the town
        warm: [[0, 30], [430, 29], [620, 20], [850, 14], [1250, 5], [1700, 1], [1900, 0], [2100, 0], [5000, -38]],
        // Half of the night, as a part of a day: 0.2 is from 19:12 to 4:48
        night: [[0, 0.11], [620, 0.12], [1300, 0.17], [1900, 0.2], [2110, 0.2], [3300, 0.28], [4700, 0.4]],
        // How strong monsters are. Below 0 they are weaker than in the town.
        danger: [[0, -3], [850, -2.6], [1300, -1.4], [1880, 0], [2110, 0], [4700, 13], [5000, 14]],
        // How much of the ground lies under snow
        snow: [[850, 0], [1300, 1]],
        // Gentle land without lakes, in the warm part
        mild: [[1000, 1], [1180, 0]]
    },
    col(x) { return x / World.TILE_SIZE; },
    line(name, c) {
        const l = this.LINES[name];
        if (c <= l[0][0]) return l[0][1];
        for (let i = 1; i < l.length; i++) if (c < l[i][0]) { const [a, v] = l[i - 1], [b, w] = l[i]; return v + (w - v) * (c - a) / (b - a); }
        return l[l.length - 1][1];
    },
    warm(x) { return this.line('warm', this.col(x)); },
    night(x) { return this.line('night', this.col(x)); },
    danger(x) { return this.line('danger', this.col(x)); },
    snow(x) { return this.line('snow', this.col(x)); },

    zoneOf(c) { return c < this.SEA[1] ? 'desert' : c < 850 ? 'summer' : c < 1250 ? 'autumn' : c < 3000 ? 'winter' : 'deep'; },
    zone(x) { return this.zoneOf(this.col(x)); },
    NAMES: { desert: 'The Desert', summer: 'The Summer Land', autumn: 'The Autumn Woods', winter: 'The Winter Land', deep: 'The Deep Cold' },

    // The tree that grows there
    TREES: { desert: 'cactus', summer: 'tree_summer', autumn: 'tree_autumn', winter: 'tree', deep: 'tree_deep' },
    tree(x) { const c = this.col(x); return c > this.SEA[0] - 40 && c < this.SEA[1] + 30 || Math.abs(c - this.FORT) < 45 ? 'palm' : this.TREES[this.zoneOf(c)]; },
    // What flies up from the ground
    dust(x) { const c = this.col(x); return c < this.SEA[1] ? '#dcc490' : this.line('snow', c) < 0.5 ? '#8f9a58' : '#ffffff'; },

    // The hour as the sky shows it there: long nights take from the day. Under
    // a moon no night is short.
    half(x) { return Math.max(this.night(x), Moons.now() ? 0.2 : 0); },
    sky(t, x) {
        const n = this.half(x), m = t > 0.5 ? 1 - t : t, s = m < n ? m / n * 0.2 : 0.2 + (m - n) / (0.5 - n) * 0.3;
        return t > 0.5 ? 1 - s : s;
    },
    dark(t, x) { const n = this.half(x); return t < n || t > 1 - n; }
};
