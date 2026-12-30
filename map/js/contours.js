// Height curves, drawn here from the same ground heights as the hill shading.
import { TERRAIN_ZOOM, terrainTile } from './terrain.js';

const SIZE = 256; // of a map square
const SOURCE = 512; // of a terrain picture
const CELLS = 128;
const CELL = SIZE / CELLS;
const LABEL_EDGE = 44; // pixels to keep free, so that a number is not cut in two
const MIN_GAP = 3; // pixels between thin lines; closer than this only the thick ones are drawn
export const THICK_EVERY = 5;
// Curves run a little above the round number, or a lake at exactly that height would fill with lines.
const ABOVE = 0.05;

/** Metres between curves at a zoom level, or null from too far away. */
export const curveStep = (z) => (z < 10 ? null : { 10: 50, 11: 20, 12: 20, 13: 10 }[z] || 5);

/** Cubic B-spline weights: they also smooth out the small errors that would make the curves jagged. */
const weights = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6];

/** Heights at the corners of the cells: (CELLS + 1) squared. `heightAt(x, y)` reads a pixel of the terrain level. */
export function sampleGrid(heightAt, left, top, step) {
  const side = CELLS + 1;
  const grid = new Float32Array(side * side);
  const across = Array.from({ length: side }, (_, i) => { const u = left + i * step - 0.5; return [Math.floor(u), weights(u - Math.floor(u))]; });
  for (let j = 0; j < side; j++) {
    const v = top + j * step - 0.5;
    const y = Math.floor(v);
    const down = weights(v - y);
    for (let i = 0; i < side; i++) {
      const [x, along] = across[i];
      let sum = 0;
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) sum += heightAt(x + a - 1, y + b - 1) * along[a] * down[b];
      grid[j * side + i] = sum;
    }
  }
  return grid;
}

/** Calls line(level, x1, y1, x2, y2, gap) for each piece of curve; gap is the space to the next curve in pixels. */
export function traceCurves(grid, step, line) {
  const side = CELLS + 1;
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    // Clockwise from the top left.
    const h = [grid[j * side + i], grid[j * side + i + 1], grid[(j + 1) * side + i + 1], grid[(j + 1) * side + i]];
    const [low, high] = [Math.min(...h), Math.max(...h)];
    if (!(high > low)) continue; // also skips cells with a missing height
    const gap = (step * CELL) / (high - low);
    for (let k = Math.ceil((low - ABOVE) / step); k * step + ABOVE <= high; k++) {
      if (!k) continue; // the sea is at about 0 m, and its shore is on the map already
      const level = k * step + ABOVE;
      const cross = [];
      for (let e = 0; e < 4; e++) {
        const [a, b] = [h[e], h[(e + 1) % 4]];
        if ((a < level) === (b < level)) continue;
        const t = (level - a) / (b - a);
        cross.push([[i + t, j], [i + 1, j + t], [i + 1 - t, j + 1], [i, j + 1 - t]][e]);
      }
      // Four crossings are a saddle: which corners belong together depends on the middle.
      if (cross.length === 4 && ((h[0] + h[1] + h[2] + h[3]) / 4 < level) === (h[0] < level)) cross.push(cross.shift());
      for (let c = 0; c + 1 < cross.length; c += 2) line(k * step, ...[...cross[c], ...cross[c + 1]].map((v) => v * CELL), gap);
    }
  }
}

export async function paintCurves(canvas, { x, y, z }) {
  const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = canvas.height = SIZE * ratio;
  const step = curveStep(z);
  if (!step) return;
  const level = Math.min(z, TERRAIN_ZOOM);
  const scale = SOURCE / 2 ** (z - level); // terrain pixels across this square
  const [left, top] = [x * scale, y * scale];
  // The curves must meet those of the next square, so the edges need its heights as well.
  const tiles = new Map();
  const reach = (from) => [Math.floor((from - 2) / SOURCE), Math.floor((from + scale + 2) / SOURCE)];
  const home = `${Math.floor(left / SOURCE)}/${Math.floor(top / SOURCE)}`;
  const jobs = [];
  for (let ty = reach(top)[0]; ty <= reach(top)[1]; ty++) for (let tx = reach(left)[0]; tx <= reach(left)[1]; tx++) {
    const key = `${tx}/${ty}`;
    jobs.push(terrainTile(level, tx, ty).then(({ heights }) => tiles.set(key, heights), (error) => { if (key === home) throw error; }));
  }
  await Promise.all(jobs);
  const heightAt = (px, py) => tiles.get(`${Math.floor(px / SOURCE)}/${Math.floor(py / SOURCE)}`)?.[(py - Math.floor(py / SOURCE) * SOURCE) * SOURCE + (px - Math.floor(px / SOURCE) * SOURCE)] ?? NaN;

  const pen = canvas.getContext('2d');
  pen.scale(ratio, ratio);
  const [thin, thick] = [new Path2D(), new Path2D()];
  let label = null;
  traceCurves(sampleGrid(heightAt, left, top, scale / CELLS), step, (height, x1, y1, x2, y2, gap) => {
    const main = height % (step * THICK_EVERY) === 0;
    if (!main && gap < MIN_GAP) return;
    const path = main ? thick : thin;
    path.moveTo(x1, y1);
    path.lineTo(x2, y2);
    // One number per square, on the thick curve nearest to the middle.
    if (!main || Math.min(x1, y1) < LABEL_EDGE || Math.max(x1, y1) > SIZE - LABEL_EDGE) return;
    const away = Math.hypot(x1 - SIZE / 2, y1 - SIZE / 2);
    if (!label || away < label.away) label = { away, height, x: x1, y: y1, angle: Math.atan((y2 - y1) / (x2 - x1 || 1e-6)) };
  });
  pen.lineCap = 'round';
  pen.strokeStyle = 'rgba(138, 75, 31, .6)';
  pen.lineWidth = 0.9;
  pen.stroke(thin);
  pen.strokeStyle = 'rgba(138, 75, 31, .9)';
  pen.lineWidth = 1.5;
  pen.stroke(thick);
  if (!label) return;
  pen.translate(label.x, label.y);
  pen.rotate(label.angle);
  Object.assign(pen, { font: 'bold 10px Verdana, Tahoma, sans-serif', textAlign: 'center', textBaseline: 'middle', lineWidth: 3.5, strokeStyle: 'rgba(255, 255, 255, .9)', fillStyle: 'rgb(110, 56, 20)' });
  pen.strokeText(String(label.height), 0, 0);
  pen.fillText(String(label.height), 0, 0);
}
