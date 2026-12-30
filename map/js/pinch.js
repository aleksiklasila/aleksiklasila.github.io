// Two fingers outside the map. The browser would enlarge the whole page, and then every swipe moves it about.
// Here a pinch makes the text of the panel larger or smaller, and a picture is zoomed inside its own frame.
import { isSecond } from './gestures.js';

const SIZES = ['usual', 'large', 'larger'];
const STEP = 1.25; // how much further apart the fingers are for one step
const MOST = 6; // how much a picture is enlarged at most
const TAPPED = 2.5;
const STILL = 9; // px

/** The text size after a pinch. ratio: how far apart the fingers are now, of what they were. */
export function sizeAfter(size, ratio) {
  const at = SIZES.indexOf(size) + (ratio > STEP ? 1 : ratio < 1 / STEP ? -1 : 0);
  return SIZES[Math.max(0, Math.min(SIZES.length - 1, at))];
}

export const WHOLE = { scale: 1, x: 0, y: 0 };
const held = ({ scale, x, y }, wide, high) => ({ scale, x: Math.min(0, Math.max(wide * (1 - scale), x)), y: Math.min(0, Math.max(high * (1 - scale), y)) });
/** Enlarges by a factor so that what is at `x, y` of the frame stays there. Never leaves the frame partly empty. */
export function zoomedAt(view, factor, x, y, wide, high) {
  const scale = Math.max(1, Math.min(MOST, view.scale * factor));
  const by = scale / view.scale;
  return held({ scale, x: x - (x - view.x) * by, y: y - (y - view.y) * by }, wide, high);
}
export const movedBy = (view, dx, dy, wide, high) => held({ scale: view.scale, x: view.x + dx, y: view.y + dy }, wide, high);

const apart = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const between = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });

/** size(): the text size, or null when a pinch does something else. set(size). Not where `except` is: that has its own zooming. */
export function createTextPinch(root, { size, set, except }) {
  let from = 0;
  root.addEventListener('touchstart', ({ touches }) => {
    from = touches.length === 2 && size() && ![...touches].some(({ target }) => target.closest?.(except)) ? apart(touches) : 0;
  }, { passive: true });
  root.addEventListener('touchmove', ({ touches }) => {
    if (!from || touches.length !== 2) return;
    const next = sizeAfter(size(), apart(touches) / from);
    if (next === size()) return;
    from = 0; // one step at a time
    // What is between the fingers stays there.
    const { x, y } = between(touches);
    const read = document.elementFromPoint(x, y);
    const before = read?.getBoundingClientRect().top;
    set(next);
    let box = read?.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (box && read.isConnected) box.scrollTop += read.getBoundingClientRect().top - before;
  }, { passive: true });
  for (const name of ['touchend', 'touchcancel']) root.addEventListener(name, () => { from = 0; }, { passive: true });
}

/** Zooming of the picture inside `lens`: pinch, tap twice, or the keys + and −. Then it can be dragged. */
export function createLens(lens, picture, tapped = () => {}) {
  let view = WHOLE;
  let last = null; // the fingers at the last move: {x, y, d}
  let tap = null;
  let start = null;
  const size = () => [lens.clientWidth, lens.clientHeight];
  function show(next) {
    view = next;
    picture.style.transform = view.scale > 1 ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : '';
    lens.classList.toggle('is-zoomed', view.scale > 1);
  }
  const inside = ({ x, y }) => { const { left, top } = lens.getBoundingClientRect(); return [x - left, y - top]; };
  const at = (touches) => (touches.length > 1 ? { ...between(touches), d: apart(touches) } : { x: touches[0].clientX, y: touches[0].clientY, d: 0 });
  const toggle = (spot) => show(view.scale > 1 ? WHOLE : zoomedAt(view, TAPPED, ...inside(spot), ...size()));

  lens.addEventListener('touchstart', (event) => {
    last = at(event.touches);
    start = event.touches.length === 1 ? { ...last, time: event.timeStamp } : null;
  }, { passive: true });
  lens.addEventListener('touchmove', (event) => {
    const now = at(event.touches);
    if (start && Math.hypot(now.x - start.x, now.y - start.y) > STILL) start = null;
    if (event.touches.length < 2 && view.scale === 1) return;
    if (event.cancelable) event.preventDefault();
    const zoomed = now.d && last.d ? zoomedAt(view, now.d / last.d, ...inside(last), ...size()) : view;
    show(movedBy(zoomed, now.x - last.x, now.y - last.y, ...size()));
    last = now;
  }, { passive: false });
  lens.addEventListener('touchend', (event) => {
    if (event.touches.length) { last = at(event.touches); return; }
    if (view.scale < 1.05) show(WHOLE);
    if (!start) { tap = null; return; }
    if (isSecond(tap, event.timeStamp, start.x, start.y)) { toggle(start); tap = null; } else { tap = start; tapped(); }
    if (event.cancelable) event.preventDefault(); // no double click after it
  }, { passive: false });
  // With a mouse.
  lens.addEventListener('dblclick', ({ clientX, clientY }) => toggle({ x: clientX, y: clientY }));
  lens.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' && event.buttons === 1 && view.scale > 1) show(movedBy(view, event.movementX, event.movementY, ...size())); });
  picture.draggable = false;
  return {
    get isZoomed() { return view.scale > 1; },
    whole: () => show(WHOLE),
    by: (factor) => { const [wide, high] = size(); show(zoomedAt(view, factor, wide / 2, high / 2, wide, high)); },
  };
}
