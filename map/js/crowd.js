// Room on the map when many layers are on. Pins of every kind share one counter where they are close together,
// and number labels step aside for pins.
import { el } from './util.js';

/** What a counter holds, in this order around its ring. Colours as in .pin-<kind>. */
export const KINDS = {
  camera: ['road camera', '#8bb8ff'], place: ['place', '#a7e08a'], traffic: ['traffic notice', '#ffb454'], stop: ['stop', '#ffffff'], event: ['event', '#ffd166'], rescue: ['rescue or health point', '#ff7b7b'],
  sport: ['place for sports', '#a9d4ff'], rental: ['bike or scooter', '#5fd9c4'], sign: ['road sign', '#fde047'], heritage: ['old place', '#e3bd8f'], accident: ['road accident', '#d9c3e8'], article: ['article', '#d9dee8'], street: ['street photo', '#d3c6ff'],
};
const PLURAL = { event: 'events', rescue: 'rescue and health points', sport: 'places for sports', rental: 'bikes and scooters' };
const counted = (kind, n) => `${n} ${n === 1 ? KINDS[kind][0] : PLURAL[kind] || `${KINDS[kind][0]}s`}`;

/** counts: {kind: number} -> {text: '3 places, 1 stop', ring: the colours of a conic gradient} */
export function describe(counts) {
  const here = Object.keys(KINDS).filter((kind) => counts[kind]);
  const total = here.reduce((sum, kind) => sum + counts[kind], 0);
  // Every kind keeps a piece that can be seen, also one stop among two hundred places.
  const least = 0.12;
  const shares = here.map((kind) => Math.max(least, counts[kind] / total));
  const whole = shares.reduce((a, b) => a + b, 0);
  let at = 0;
  const ring = here.map((kind, i) => {
    const from = at;
    at += shares[i] / whole;
    return `${KINDS[kind][1]} ${Math.round(from * 360)}deg ${Math.round(at * 360)}deg`;
  }).join(', ');
  return { total, text: here.map((kind) => counted(kind, counts[kind])).join(', '), ring };
}

const shared = new WeakMap(); // map -> its one cluster group
const asked = new WeakMap(); // map -> the pin that is to open
function clusterOf(map) {
  if (!shared.has(map)) {
    shared.set(map, L.markerClusterGroup({
      maxClusterRadius: 56, showCoverageOnHover: false,
      iconCreateFunction(group) {
        const counts = {};
        for (const { options } of group.getAllChildMarkers()) counts[options.kind] = (counts[options.kind] || 0) + 1;
        const { total, text, ring } = describe(counts);
        const face = el('span', { title: `${text} close together, zoom in`, style: `background: conic-gradient(${ring})` }, el('b', {}, total), el('span', { class: 'unseen' }, `: ${text} close together, zoom in`));
        return L.divIcon({ className: `pin pin-cluster ${Object.keys(counts).map((kind) => `cluster-${kind}`).join(' ')}`, html: face, iconSize: [30, 30] });
      },
    }).addTo(map));
  }
  return shared.get(map);
}

/** One kind of pins. A layer like any other, but its pins stand in the counters of all kinds together. */
export function createCrowd(kind) {
  const Crowd = L.LayerGroup.extend({
    onAdd(map) { clusterOf(map).addLayers(this.getLayers()); },
    onRemove(map) { clusterOf(map).removeLayers(this.getLayers()); },
    addLayers(markers) {
      for (const marker of markers) {
        marker.options.kind = kind;
        this._layers[this.getLayerId(marker)] = marker;
      }
      if (this._map && markers.length) clusterOf(this._map).addLayers(markers);
    },
    removeLayers(markers) {
      for (const marker of markers) delete this._layers[this.getLayerId(marker)];
      if (this._map && markers.length) clusterOf(this._map).removeLayers(markers);
    },
    addLayer(marker) { this.addLayers([marker]); return this; },
    removeLayer(marker) { this.removeLayers([marker]); return this; },
    clearLayers() { this.removeLayers(this.getLayers()); return this; },
    /**
     * Goes to the pin, only as close as it takes for it to stand by itself, and opens it. The library's own zoomToShowLayer()
     * goes to the counter instead, and waits for ever when the pin is then out of sight.
     */
    open(marker, done) {
      const map = this._map;
      if (!map) return;
      const all = clusterOf(map);
      asked.set(map, marker); // the last one asked for wins
      const show = () => { done?.(); marker.openPopup(); };
      const arrive = () => {
        if (asked.get(map) !== marker || !this.hasLayer(marker)) return;
        // Counters are still splitting after the change of zoom.
        if (all._inZoomAnimation) { all.once('animationend', arrive); return; }
        if (map.hasLayer(marker)) { show(); return; }
        // Pins on the very same spot never part: the counter spreads them out.
        const holder = all.getVisibleParent(marker);
        if (!holder || holder === marker) return;
        all.once('spiderfied', show);
        holder.spiderfy();
      };
      if (map.hasLayer(marker) && !all._inZoomAnimation && map.getBounds().contains(marker.getLatLng())) { show(); return; }
      const alone = Math.min((marker.__parent?._zoom ?? -1) + 1, map.getMaxZoom());
      map.once('moveend', arrive);
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), alone));
    },
  });
  return new Crowd();
}

// --- Labels ---------------------------------------------------------------------------------------

const over = (a, b) => Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)) * Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));

/** How far each label steps aside, as [x, y]: at most one step, and only if that helps. All by their middle: {x, y, w, h}. */
export function stepAside(labels, pins) {
  const taken = [...pins];
  return labels.map((label) => {
    const [across, along] = [label.w / 2 + 17, label.h / 2 + 17];
    const steps = [[0, 0], [0, -along], [0, along], [across, 0], [-across, 0], [across, -along], [-across, -along], [across, along], [-across, along]];
    let best = steps[0];
    let least = Infinity;
    for (const step of steps) {
      const there = { ...label, x: label.x + step[0], y: label.y + step[1] };
      const covered = taken.reduce((sum, other) => sum + over(there, other), 0);
      if (covered < least - 1) [best, least] = [step, covered];
      if (covered < 1) break;
    }
    taken.push({ ...label, x: label.x + best[0], y: label.y + best[1] });
    return best;
  });
}

/** Keeps the labels of a map clear of its pins. */
export function keepClear(map) {
  const pane = map.getPane('markerPane');
  let timer;
  const run = () => {
    const labels = [];
    const pins = [];
    for (const one of pane.children) {
      const at = L.DomUtil.getPosition(one);
      if (!at) continue;
      const isLabel = one.classList.contains('value-label');
      if (isLabel) labels.push({ one, x: at.x, y: at.y, w: one.firstElementChild?.offsetWidth || 42, h: 18 });
      else pins.push({ x: at.x, y: at.y, w: 28, h: 28 });
    }
    const steps = stepAside(labels, pins);
    labels.forEach(({ one }, i) => { one.style.translate = steps[i][0] || steps[i][1] ? `${Math.round(steps[i][0])}px ${Math.round(steps[i][1])}px` : ''; });
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(run, 150); };
  map.on('moveend zoomend layeradd layerremove', soon);
  clusterOf(map).on('animationend', soon);
}
