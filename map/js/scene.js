// Draws the researched area from a Sentinel-2 picture at up to 10 m per pixel. The pictures are 700 MB
// GeoTIFFs in a UTM grid; geotiff.js reads only the piece and the detail level that is needed.
import { boxAround, loadScript } from './util.js';

const MAX_SIZE = 1400;
const ROUGH = 260; // for a first look within a second or two
const GRID = 20;
const RAD = Math.PI / 180;

/** Latitude and longitude to metres in a UTM zone (EPSG 326xx north, 327xx south), after Krüger. */
export function toUtm({ lat, lon }, epsg) {
  const zone = epsg % 100;
  const n = 0.0033528106647474805 / (2 - 0.0033528106647474805);
  const A = 6378137 / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const e = 2 * Math.sqrt(n) / (1 + n);
  const s = Math.sin(lat * RAD);
  const t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s));
  const dLon = (lon - (zone * 6 - 183)) * RAD;
  const xi = Math.atan2(t, Math.cos(dLon));
  const eta = Math.atanh(Math.sin(dLon) / Math.sqrt(1 + t * t));
  let [x, y] = [eta, xi];
  alpha.forEach((a, i) => {
    const k = 2 * (i + 1);
    x += a * Math.cos(k * xi) * Math.sinh(k * eta);
    y += a * Math.sin(k * xi) * Math.cosh(k * eta);
  });
  return { x: 500000 + 0.9996 * A * x, y: (epsg >= 32700 ? 10000000 : 0) + 0.9996 * A * y };
}

const mercatorY = (lat) => Math.asinh(Math.tan(lat * RAD));

/** Winter pictures are dark, so each colour is stretched to use the whole range. */
export function stretch(pixels) {
  return [0, 1, 2].map((band) => {
    const counts = new Uint32Array(256);
    let total = 0;
    for (let i = 0; i < pixels.length; i += 3) if (pixels[i] || pixels[i + 1] || pixels[i + 2]) { counts[pixels[i + band]]++; total++; }
    const at = (share) => { let sum = 0; return counts.findIndex((count) => (sum += count) > total * share); };
    const [low, high] = [Math.max(0, at(0.01)), Math.max(1, at(0.99))];
    // Not more than four times, or noise takes over.
    const factor = Math.min(4, 255 / Math.max(1, high - low));
    return Uint8ClampedArray.from({ length: 256 }, (_, value) => (value - low) * factor);
  });
}

const opened = new Map(); // address -> the picture with its table of contents read
async function openPicture(visual) {
  if (!globalThis.GeoTIFF) await loadScript('../vendor/geotiff/geotiff.js');
  if (!opened.has(visual)) {
    const tiff = globalThis.GeoTIFF.fromUrl(visual);
    opened.set(visual, tiff);
    tiff.catch(() => opened.delete(visual));
  }
  return opened.get(visual);
}

/** -> {url, bounds} for a picture of the circle's box, or an error when there is nothing to see. rough: a small one, for while the real one loads. */
export async function drawScene({ visual, epsg }, center, radius, signal, rough = false) {
  const tiff = await openPicture(visual);
  if (signal?.aborted) throw signal.reason;
  const { west, south, east, north } = boxAround(center, radius);
  const size = Math.min(rough ? ROUGH : MAX_SIZE, Math.round(2 * radius / 10));
  const [top, bottom] = [mercatorY(north), mercatorY(south)];
  // Where a coarse grid of the output lies in the picture; in between, straight lines are close enough.
  const cells = Math.ceil(size / GRID) + 1;
  const spots = Array.from({ length: cells * cells }, (_, i) => {
    const [x, y] = [(i % cells) * GRID / size, Math.floor(i / cells) * GRID / size];
    return toUtm({ lat: Math.atan(Math.sinh(top + (bottom - top) * y)) / RAD, lon: west + (east - west) * x }, epsg);
  });

  const [left, down, right, up] = (await tiff.getImage()).getBoundingBox();
  const range = (key, low, high) => [Math.max(low, Math.min(...spots.map((s) => s[key]))), Math.min(high, Math.max(...spots.map((s) => s[key])))];
  const [x0, x1] = range('x', left, right);
  const [y0, y1] = range('y', down, up);
  if (x1 - x0 < 100 || y1 - y0 < 100) throw new Error('this picture does not reach the area');
  const step = Math.max(10, 2 * radius / size);
  const [width, height] = [Math.round((x1 - x0) / step), Math.round((y1 - y0) / step)];
  const pixels = await tiff.readRasters({ bbox: [x0, y0, x1, y1], width, height, interleave: true, signal });

  const curves = stretch(pixels);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const output = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const [row, fy] = [Math.floor(y / GRID), (y % GRID) / GRID];
    for (let x = 0; x < size; x++) {
      const at = row * cells + Math.floor(x / GRID);
      const fx = (x % GRID) / GRID;
      const [a, b, c, d] = [spots[at], spots[at + 1], spots[at + cells], spots[at + cells + 1]];
      const px = Math.floor(((a.x * (1 - fx) + b.x * fx) * (1 - fy) + (c.x * (1 - fx) + d.x * fx) * fy - x0) / step);
      const py = Math.floor((y1 - ((a.y * (1 - fx) + b.y * fx) * (1 - fy) + (c.y * (1 - fx) + d.y * fx) * fy)) / step);
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const from = (py * width + px) * 3;
      const [r, g, blue] = [pixels[from], pixels[from + 1], pixels[from + 2]];
      if (!r && !g && !blue) continue;
      output.data.set([curves[0][r], curves[1][g], curves[2][blue], 255], (y * size + x) * 4);
    }
  }
  context.putImageData(output, 0, 0);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.9));
  if (signal?.aborted) throw signal.reason;
  return { url: URL.createObjectURL(blob), bounds: [[south, west], [north, east]] };
}
