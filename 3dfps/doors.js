// Shutters that rise for whoever comes near, and come down again behind them. All
// devices work it out from where everybody is, so that nothing has to be sent.
// A map has them in doors: { x, z, y, h, near, boxes, open }.
const WAIT = .3, UP = .55, DOWN = 1.1

// Moves all shutters on by dt seconds.
export function run(map, soldiers, dt) {
  for (const d of map.doors || []) {
    const who = soldiers.some(p => p.alive && Math.abs(p.x - d.x) < d.dx + d.near && Math.abs(p.z - d.z) < d.dz + d.near && p.y > d.y - 1 && p.y < d.y + d.h)
    // It takes a moment to start, so that one hears it before one is seen.
    d.wait = who ? Math.min(WAIT, d.wait + dt) : Math.max(0, d.wait - dt)
    const to = d.wait >= WAIT || who && d.open > 0 ? 1 : d.wait > 0 ? d.open : 0, was = d.open
    d.open = to > d.open ? Math.min(to, d.open + dt / UP) : Math.max(to, d.open - dt / DOWN)
    d.starts = !was && d.open > 0 || was === 1 && d.open < 1
    if (d.open !== was) set(d)
  }
}
function set(d) { for (const [b, y1, y2] of d.boxes) { b.y1 = y1 + d.open * d.h; b.y2 = y2 + d.open * d.h } }
// While ways are looked for, they are as good as open.
export const lift = (map, on) => { for (const d of map.doors || []) for (const [b] of d.boxes) b.off = on }
