// Rain radar with a two-hour timeline. FMI asks not to lean on its map service, so each step is a
// single picture of the current view, fetched only when it is shown, instead of a grid of tiles.
import { RADAR } from './config.js';

const STEP_MS = 10 * 60000;
export const STEPS = 12;
/** A new picture appears a few minutes after its time. */
const DELAY_MS = 6 * 60000;
const PLAY_MS = 700;

/** Picture times, oldest first, on the five-minute marks the service uses. */
export function radarTimes(now) {
  const latest = Math.floor((now - DELAY_MS) / 300000) * 300000;
  return Array.from({ length: STEPS + 1 }, (_, i) => latest - (STEPS - i) * STEP_MS);
}

/** onChange({time, playing, state}): state is 'loading', 'ready' or 'error'. */
export function createRadar(map, onChange) {
  const group = L.layerGroup();
  let times = radarTimes(Date.now());
  let index = STEPS;
  let playing = false;
  let timer = null;
  let pictures = new Map();
  let view = null;
  let strength = RADAR.opacity;

  const report = () => onChange({ time: times[index], index, playing, state: pictures.get(times[index])?.state || 'loading' });

  function picture(time) {
    if (pictures.has(time)) return pictures.get(time);
    const { x, y } = map.getSize();
    const corner = (point) => map.options.crs.project(point);
    const [low, high] = [corner(view.getSouthWest()), corner(view.getNorthEast())];
    const query = new URLSearchParams({
      ...RADAR.params, service: 'WMS', version: '1.3.0', request: 'GetMap', styles: '', format: 'image/png', transparent: 'true', crs: 'EPSG:3857',
      width: x, height: y, bbox: [low.x, low.y, high.x, high.y].join(), time: new Date(time).toISOString(),
    });
    const entry = { state: 'loading', layer: L.imageOverlay(`${RADAR.url}?${query}`, view, { opacity: 0, zIndex: 5, attribution: RADAR.attribution, className: 'radar' }) };
    const settle = (state) => () => {
      entry.state = state;
      if (pictures.get(time) === entry) show();
    };
    entry.layer.on('load', settle('ready')).on('error', settle('error'));
    pictures.set(time, entry);
    return entry;
  }

  function show() {
    if (!map.hasLayer(group)) return;
    const current = picture(times[index]);
    if (!group.hasLayer(current.layer)) group.addLayer(current.layer);
    // The last picture stays up until the next one has arrived, so playing does not flicker.
    if (current.state !== 'loading') for (const entry of pictures.values()) entry.layer.setOpacity(entry === current && entry.state === 'ready' ? strength : 0);
    report();
  }

  function reset() {
    if (!map.hasLayer(group)) return;
    group.clearLayers();
    pictures = new Map();
    view = map.getBounds();
    show();
  }

  function setPlaying(on) {
    playing = on;
    clearInterval(timer);
    if (on) {
      timer = setInterval(() => {
        // Wait for a slow picture instead of skipping it.
        if (pictures.get(times[index])?.state === 'loading') return;
        index = (index + 1) % times.length;
        show();
      }, PLAY_MS);
    }
    report();
  }

  map.on('moveend resize', reset);
  group.on('add', () => {
    times = radarTimes(Date.now());
    index = STEPS;
    reset();
  });
  group.on('remove', () => setPlaying(false));

  return {
    layer: group,
    setOpacity(value) { strength = value; show(); },
    togglePlay: () => setPlaying(!playing),
    seek(to) {
      if (playing) setPlaying(false);
      index = to;
      show();
    },
    /** Move the timeline up to the present; what is being looked at stays put. */
    refresh() {
      const next = radarTimes(Date.now());
      if (!map.hasLayer(group) || playing || index !== STEPS || next[STEPS] === times[STEPS]) return;
      times = next;
      show();
    },
  };
}
