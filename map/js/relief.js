// The numbers behind the 3D view: heights in a grid, map pictures around an area, and where things go in the model.
// In the model the area reaches from -1 to 1: x to the east, y up, z to the south.
const METRES = 111320; // per degree of latitude
const rad = Math.PI / 180;

/** The frame of a model: its middle and half its width in metres. */
export function frameOf({ lat, lon }, radius) {
  const along = METRES * Math.cos(lat * rad);
  return {
    radius,
    box: { north: lat + radius / METRES, south: lat - radius / METRES, west: lon - radius / along, east: lon + radius / along },
    place: (point) => ({ x: (point.lon - lon) * along / radius, z: (lat - point.lat) * METRES / radius }),
    point: (x, z) => ({ lat: lat - z * radius / METRES, lon: lon + x * radius / along }),
  };
}

/** The points of a grid of `count` × `count`, row by row from the north-west. */
export function gridOf(frame, count) {
  const at = (i) => (i / (count - 1)) * 2 - 1;
  return Array.from({ length: count * count }, (_, i) => frame.point(at(i % count), at(Math.floor(i / count))));
}

/** Height in the grid at a place in the model, between its points. */
export function heightAt(heights, count, x, z) {
  const [column, row] = [x, z].map((value) => Math.min(count - 1.001, Math.max(0, (value + 1) / 2 * (count - 1))));
  const [i, j] = [Math.floor(column), Math.floor(row)];
  const [s, t] = [column - i, row - j];
  const h = (a, b) => heights[(j + b) * count + i + a];
  return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t;
}

/** Position on the map of the whole world, in tiles. */
export function tileAt({ lat, lon }, z) {
  const n = 2 ** z;
  return { x: (lon + 180) / 360 * n, y: (1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) / 2 * n };
}
/** The closest map pictures that cover the box with at most `most` of them. */
export function picturesFor(box, most, deepest = 18) {
  for (let z = deepest; ; z--) {
    const [a, b] = [tileAt({ lat: box.north, lon: box.west }, z), tileAt({ lat: box.south, lon: box.east }, z)];
    const [left, top] = [Math.floor(a.x), Math.floor(a.y)];
    const [columns, rows] = [Math.floor(b.x) - left + 1, Math.floor(b.y) - top + 1];
    if (columns * rows > most && z > 1) continue;
    const list = Array.from({ length: columns * rows }, (_, i) => ({ x: left + i % columns, y: top + Math.floor(i / columns), column: i % columns, row: Math.floor(i / columns) }));
    // Where a point is in the whole picture, from 0 to 1.
    return { z, columns, rows, list, spot: (point) => { const { x, y } = tileAt(point, z); return { u: (x - left) / columns, v: (y - top) / rows }; } };
  }
}

/** How much to stretch heights so that the ground can be read: 1, 2, 3 or 5 times. */
export function stretchFor(heights, radius) {
  let [low, high] = [Infinity, -Infinity];
  for (const h of heights) { if (h < low) low = h; if (h > high) high = h; }
  const wanted = radius * 0.16 / Math.max(1, high - low);
  return { low, high, stretch: [1, 2, 3].find((n) => n >= wanted) || 5 };
}

/** Where light comes from in the model. Stretching the ground stretches the light too, so that shadows stay as long as they are. */
export function lightFrom({ bearing, height }, stretch) {
  const flat = Math.cos(height * rad);
  const v = [Math.sin(bearing * rad) * flat, Math.sin(height * rad) * stretch, -Math.cos(bearing * rad) * flat];
  const length = Math.hypot(...v);
  return v.map((n) => n / length);
}

const RAMP = [[0, [92, 138, 98]], [0.25, [150, 176, 112]], [0.5, [214, 200, 138]], [0.75, [176, 134, 98]], [1, [244, 242, 238]]];
/** Colour from 0 (the lowest) to 1 (the highest). */
export function rampColor(share) {
  share = Math.min(1, Math.max(0, share));
  const i = Math.max(1, RAMP.findIndex(([at]) => share <= at));
  const [[a, from], [b, to]] = [RAMP[i - 1], RAMP[i]];
  const t = Math.min(1, Math.max(0, (share - a) / (b - a)));
  return from.map((n, k) => Math.round(n + (to[k] - n) * t));
}
