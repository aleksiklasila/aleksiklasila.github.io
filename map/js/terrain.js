// Ground heights read from open terrain pictures: for profiles, line of sight, hill shading and steepness.
// Each pixel's colour is a height: red * 256 + green + blue / 256 - 32768 metres.
const MAX_TILES = 16;
/** In Finland and much of Europe these are ground models without trees; elsewhere treetops and buildings count as ground. */
const MAPTERHORN = { url: (z, x, y) => `https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, size: 512, finest: () => 12 };
/** Closer in, north of 60°, this one mixes two height systems, which makes false steps of 10 to 20 m along shores. */
const AWS = { url: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, size: 256, finest: (points) => (points.some(({ lat }) => lat > 59.9) ? 10 : 13) };
export const TERRAIN_ZOOM = 12;

export const heightOf = (r, g, b) => r * 256 + g + b / 256 - 32768;

/** Where a point is at a zoom level: tile numbers and the pixel inside the tile. */
export function pixelOf({ lat, lon }, z, size = 256) {
  const n = 2 ** z;
  const rad = lat * Math.PI / 180;
  const x = ((lon + 180) / 360) * n;
  const y = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n;
  const inside = (value) => Math.min(size - 1, Math.floor((value - Math.floor(value)) * size));
  return { x: Math.floor(x), y: Math.floor(y), px: inside(x), py: inside(y) };
}

/** The finest level at which the points need only a few pictures. */
export function planTiles(points, source = AWS) {
  for (let z = source.finest(points); ; z--) {
    const spots = points.map((point) => pixelOf(point, z, source.size));
    const tiles = [...new Set(spots.map(({ x, y }) => `${x}/${y}`))];
    if (tiles.length <= MAX_TILES || z === 5) return { z, spots, tiles };
  }
}

/** Every picture that a box needs, from an overview to the finest level. */
export function terrainUrls({ west, south, east, north }) {
  const urls = [];
  for (let z = 7; z <= TERRAIN_ZOOM; z++) {
    const [a, b] = [pixelOf({ lat: north, lon: west }, z), pixelOf({ lat: south, lon: east }, z)];
    for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) urls.push(MAPTERHORN.url(z, x, y));
  }
  return urls;
}

async function readTile({ url, size }, z, x, y, signal) {
  const response = await fetch(url(z, x, y), { signal });
  if (!response.ok) throw new Error(`the terrain server answered ${response.status}`);
  const picture = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(picture, 0, 0);
  const pixels = context.getImageData(0, 0, size, size).data;
  const heights = new Float32Array(size * size);
  for (let i = 0; i < heights.length; i++) heights[i] = heightOf(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
  return heights;
}

async function readFrom(source, points, signal) {
  const { z, spots, tiles } = planTiles(points, source);
  const heights = new Map(await Promise.all(tiles.map(async (key) => [key, await readTile(source, z, ...key.split('/'), signal)])));
  return spots.map(({ x, y, px, py }) => heights.get(`${x}/${y}`)[py * source.size + px]);
}
export const readHeights = (points, signal) => readFrom(MAPTERHORN, points, signal);
export const readBackupHeights = (points, signal) => readFrom(AWS, points, signal);

// Both layers paint from the same heights, so the latest tiles are kept for a moment.
const recent = new Map();
export function terrainTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  const found = recent.get(key) || readTile(MAPTERHORN, z, x, y);
  recent.delete(key);
  recent.set(key, found);
  found.catch(() => recent.delete(key));
  if (recent.size > 36) recent.delete(recent.keys().next().value);
  return found.then((heights) => ({ heights, size: MAPTERHORN.size }));
}

/** Metres on the ground per pixel, halfway down a tile. */
export function metresPerPixel(z, y, size) {
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / 2 ** z)));
  return 40075016.7 * Math.cos(lat) / 2 ** z / size;
}

/** Calls paint(pixel, rise to the east, rise to the south) in metres per metre. */
function eachSlope(heights, size, metres, paint) {
  for (let y = 0; y < size; y++) {
    const [up, down] = [Math.max(0, y - 1), Math.min(size - 1, y + 1)];
    for (let x = 0; x < size; x++) {
      const [left, right] = [Math.max(0, x - 1), Math.min(size - 1, x + 1)];
      paint(y * size + x, (heights[y * size + right] - heights[y * size + left]) / ((right - left) * metres), (heights[down * size + x] - heights[up * size + x]) / ((down - up) * metres));
    }
  }
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** steps: [[degrees, colour]] from gentle to steep. Fills RGBA pixels; gentler ground stays clear. */
export function paintSteepness(heights, size, metres, steps, pixels) {
  const levels = steps.map(([degrees, color]) => [Math.tan(degrees * Math.PI / 180), rgb(color)]).reverse();
  eachSlope(heights, size, metres, (at, east, south) => {
    const rise = Math.hypot(east, south);
    const level = levels.find(([least]) => rise >= least);
    if (level) pixels.set([...level[1], 255], at * 4);
  });
}

/** Light from the north-west, as on paper maps: slopes away from it get darker, slopes towards it lighter. */
export function paintShade(heights, size, metres, z, pixels) {
  // Low hills need help to be seen, the more so from far away.
  const boost = Math.max(2, 2 + (12 - z) * 1.2);
  const flat = Math.SQRT1_2;
  eachSlope(heights, size, metres, (at, east, south) => {
    const [e, s] = [east * boost, south * boost];
    const light = (0.5 * e + 0.5 * s + flat) / Math.sqrt(1 + e * e + s * s);
    const change = light - flat;
    const strength = Math.min(1, Math.abs(change) * (change < 0 ? 1.1 : 2));
    pixels.set(change < 0 ? [0, 0, 0, strength * 200] : [255, 255, 255, strength * 150], at * 4);
  });
}
