// Two maps, or satellite pictures of two dates, with a divider to drag. The left side is the map as it is;
// the right side lies over it, cut off at the divider. Layers and pins stay on top of both.
import { el } from './util.js';

const STEP = 0.02;
const EDGE = 0.03; // the divider stays this far inside, or it could not be found again

/** The clearest picture from a time of year unlike the first one's, or the oldest. */
export function unlikeDate(scenes, first) {
  const month = (scene) => new Date(scene.time).getUTCMonth();
  const apart = (scene) => { const months = Math.abs(month(scene) - month(first)); return Math.min(months, 12 - months); };
  return scenes.filter((scene) => scene.id !== first.id).reduce((best, scene) => (!best || apart(scene) > apart(best) || (apart(scene) === apart(best) && scene.cloud < best.cloud) ? scene : best), null);
}

/**
 * hooks: choices(), settled() (whether all choices are known), isPicture(key), left(), setLeft(key), known(key) (the key to use for it now), picture(key) -> Promise({url, bounds}), basemap(key, pane), changed(active).
 * choices() gives [{key, group, label}]. Pictures may still be on their way when one is chosen: refresh() tries again.
 */
export function createCompare({ map, bar, line, knob, hooks }) {
  const pane = map.createPane('compare', map.getPane('tilePane'));
  pane.style.zIndex = 4; // over the map and satellite pictures, under the layers
  const fill = el('div', { class: 'compare-fill' });
  pane.append(fill);
  let right = null; // key of the right side
  let position = 0.5;
  let layers = [];
  let turn = 0;

  const state = el('span', { class: 'hint', role: 'status' });
  const side = (label, onchange) => el('select', { 'aria-label': label, onchange: ({ target }) => onchange(target.value) });
  const selects = [side('Left side', (key) => hooks.setLeft(key)), side('Right side', (key) => set(key))];
  bar.append(el('div', { class: 'compare-sides' }, selects), state, el('button', { type: 'button', class: 'btn', onclick: () => set(null) , 'aria-label': 'Stop comparing' }, 'Stop'));

  function place() {
    if (!right) return;
    const size = map.getSize();
    const corner = map.containerPointToLayerPoint([0, 0]);
    const x = corner.x + size.x * position;
    const [top, bottom, end] = [corner.y - size.y, corner.y + 2 * size.y, corner.x + 2 * size.x];
    pane.style.clipPath = `polygon(${x}px ${top}px, ${end}px ${top}px, ${end}px ${bottom}px, ${x}px ${bottom}px)`;
    Object.assign(fill.style, { left: `${corner.x}px`, top: `${corner.y}px`, width: `${size.x}px`, height: `${size.y}px` });
    line.style.left = `${position * 100}%`;
    knob.setAttribute('aria-valuenow', String(Math.round(position * 100)));
  }
  function move(to) {
    position = Math.min(1 - EDGE, Math.max(EDGE, to));
    place();
  }

  function fillSelects() {
    const groups = Object.entries(Object.groupBy(hooks.choices(), ({ group }) => group));
    [hooks.left(), right].forEach((chosen, i) => {
      selects[i].replaceChildren(...groups.map(([label, items]) => el('optgroup', { label }, items.map((item) => el('option', { value: item.key, selected: item.key === chosen }, item.label)))));
      if (!hooks.choices().some(({ key }) => key === chosen)) selects[i].prepend(el('option', { value: chosen, selected: true }, hooks.settled() ? 'Not available' : 'Loading…'));
    });
  }

  async function draw() {
    const mine = ++turn;
    layers.forEach((layer) => layer.remove());
    layers = [];
    state.textContent = '';
    if (!right) return;
    right = hooks.known(right);
    fillSelects();
    const isPicture = hooks.isPicture(right);
    // A picture covers only the area, so the same map goes under it on both sides.
    const base = hooks.basemap(isPicture ? null : right, 'compare').addTo(map);
    base.setZIndex?.(1);
    layers.push(base);
    let failed = 0;
    base.on('tileload', () => { failed = -Infinity; });
    base.on('tileerror', () => { if (++failed === 4 && mine === turn) state.textContent = 'The map on the right is not loading here.'; });
    if (!isPicture) return;
    state.textContent = 'Loading the picture…';
    try {
      const picture = await hooks.picture(right);
      if (mine !== turn) return;
      state.textContent = picture ? '' : 'Looking for pictures…';
      if (picture) layers.push(L.imageOverlay(picture.url, picture.bounds, { pane: 'compare', zIndex: 3, attribution: 'Contains modified Copernicus Sentinel data' }).addTo(map));
    } catch (error) {
      if (mine === turn) state.textContent = `Could not show the picture: ${error.message}.`;
    }
  }

  /** key: a map mode or a picture; null stops. */
  function set(key, at) {
    const was = Boolean(right);
    right = key;
    if (at) position = at;
    bar.hidden = line.hidden = !right;
    pane.hidden = !right;
    move(position);
    draw();
    if (was !== Boolean(right)) hooks.changed(Boolean(right));
  }

  pane.hidden = true;
  map.on('move zoomend resize viewreset', place);
  knob.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    knob.focus({ preventScroll: true });
    knob.setPointerCapture(event.pointerId);
  });
  knob.addEventListener('pointermove', (event) => {
    if (!knob.hasPointerCapture(event.pointerId)) return;
    const box = map.getContainer().getBoundingClientRect();
    move((event.clientX - box.left) / box.width);
  });
  knob.addEventListener('keydown', (event) => {
    const to = { ArrowLeft: position - STEP, ArrowRight: position + STEP, Home: 0, End: 1 }[event.key];
    if (to == null) return;
    event.preventDefault();
    move(to);
  });

  return {
    set,
    get active() { return Boolean(right); },
    get right() { return right; },
    /** For the share link: how far across the divider is, in per cent, and what is on the right. */
    get link() { return right && `${Math.round(position * 100)}.${right}`; },
    /** After the left side changed, or the pictures arrived or went away. */
    refresh() {
      if (!right) return;
      if (hooks.isPicture(right)) draw();
      else fillSelects();
    },
  };
}
