// Which squares of the map the nautical charts cover. Elsewhere the chart server sends white ones, or an error.
// Without Leaflet, so that it can be tested by itself.

const lonAt = (x, z) => (x / 2 ** z) * 360 - 180;
const latAt = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
export const tileBox = ({ x, y, z }) => ({ west: lonAt(x, z), east: lonAt(x + 1, z), north: latAt(y, z), south: latAt(y + 1, z) });

/** Whether a line from a to b, both [lon, lat], touches the box. */
function crosses([ax, ay], [bx, by], { west, east, south, north }) {
  let [from, to] = [0, 1];
  for (const [start, step, low, high] of [[ax, bx - ax, west, east], [ay, by - ay, south, north]]) {
    if (!step) { if (start < low || start > high) return false; continue; }
    const [one, two] = [(low - start) / step, (high - start) / step];
    from = Math.max(from, Math.min(one, two));
    to = Math.min(to, Math.max(one, two));
  }
  return from <= to;
}
function holds(ring, lon, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** sheets: [[[lon, lat], ...]], closed rings */
export function readSheets(sheets) {
  const all = sheets.map((ring) => ({ ring, west: Math.min(...ring.map((p) => p[0])), east: Math.max(...ring.map((p) => p[0])), south: Math.min(...ring.map((p) => p[1])), north: Math.max(...ring.map((p) => p[1])) }));
  return {
    /** Whether any sheet reaches into this square of the map. */
    covers(tile) {
      const box = tileBox(tile);
      return all.some(({ ring, west, east, south, north }) => west < box.east && east > box.west && south < box.north && north > box.south
        && (holds(ring, box.west, box.south) || ring.some((point, i) => i > 0 && crosses(ring[i - 1], point, box))));
    },
    has: ({ lat, lon }) => all.some(({ ring, west, east, south, north }) => lon >= west && lon <= east && lat >= south && lat <= north && holds(ring, lon, lat)),
  };
}

let loading = null;
export function loadSheets() {
  loading ||= fetch('./data/charts.json').then((response) => { if (!response.ok) throw new Error('the outlines of the charts did not load'); return response.json(); }).then(({ sheets }) => readSheets(sheets));
  loading.catch(() => { loading = null; });
  return loading;
}
