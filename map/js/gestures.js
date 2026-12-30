// Zooming with one hand on a touch screen: tap twice to zoom in, tap twice and drag to zoom as far as wanted, tap with two fingers to zoom out.
// Also holding a finger on the map, which not every browser tells by itself.

const TAP = 250; // ms that a tap may last
const AGAIN = 300; // ms until the second one
const NEAR = 34; // px between the two
const STILL = 9; // px that a finger may move in a tap
const HOLD = 550; // ms
const LEVEL = 90; // px of a drag for one zoom level

/** Drag down to zoom in, up to zoom out, as in other map apps. */
export const dragZoom = (from, pixels, least, most) => Math.max(least, Math.min(most, from + pixels / LEVEL));
/** Does this touch follow a tap closely enough to belong to it? */
export const isSecond = (tap, time, x, y) => Boolean(tap) && time - tap.time < AGAIN && Math.hypot(x - tap.x, y - tap.y) < NEAR;

/**
 * ready(): may the zooming be used now. hold({latlng}): a finger has been held on the map. marking(): clicks set points, so
 * that a double click does not zoom. Uses the global L.
 */
export function createGestures(map, ready, hold, marking = () => false) {
  const box = map.getContainer();
  const fingers = new Map(); // id -> {x, y, startX, startY}
  let holding = 0; // the timer
  let held = -Infinity; // when a hold was told
  let tap = null; // the last one: {time, x, y}
  let began = 0; // when the first finger came down
  let most = 0; // fingers in this touch
  let still = true;
  let drag = null; // {y, zoom, at: the place under the finger, offset, center, to, moved, frame}
  const onMap = (target) => !target.closest('.leaflet-marker-icon, .leaflet-interactive, .leaflet-popup, .leaflet-control, button');
  const point = ({ clientX, clientY }) => { const { left, top } = box.getBoundingClientRect(); return L.point(clientX - left, clientY - top); };

  function down(event) {
    // Leaflet makes a double click of two taps by itself, which would zoom twice.
    map.doubleClickZoom[marking() || (event.pointerType === 'touch' && ready()) ? 'disable' : 'enable']();
    if (event.pointerType !== 'touch') return;
    if (!fingers.size) { began = event.timeStamp; most = 0; still = true; }
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    most = Math.max(most, fingers.size);
    clearTimeout(holding);
    if (fingers.size === 1 && onMap(event.target)) {
      const latlng = map.containerPointToLatLng(point(event));
      holding = setTimeout(() => { if (still && fingers.size === 1 && !drag?.moved) { held = performance.now(); hold({ latlng }); } }, HOLD);
    }
    if (drag) { drop(); return; }
    if (fingers.size > 1 || !ready() || !onMap(event.target) || !isSecond(tap, event.timeStamp, event.clientX, event.clientY)) return;
    map.stop();
    map.dragging.disable();
    const at = point(event);
    drag = { id: event.pointerId, y: event.clientY, zoom: map.getZoom(), to: map.getZoom(), place: map.containerPointToLatLng(at), offset: at.subtract(map.getSize().divideBy(2)), moved: false, frame: 0 };
  }
  function show() {
    // The place that was tapped stays under the finger that tapped it.
    drag.center = map.unproject(map.project(drag.place, drag.to).subtract(drag.offset), drag.to);
    cancelAnimationFrame(drag.frame);
    const { center, to } = drag;
    drag.frame = requestAnimationFrame(() => map._move(center, to, { pinch: true, round: false }));
  }
  function move(event) {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (Math.hypot(finger.x - finger.startX, finger.y - finger.startY) > STILL) still = false;
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      if (still) return;
      drag.moved = true;
      drag.y = event.clientY;
      map._moveStart(true, false);
    }
    drag.to = dragZoom(drag.zoom, event.clientY - drag.y, map.getMinZoom(), map.getMaxZoom());
    show();
  }
  /** Lets go of the zooming: the map stays as it is, or goes to a sharp level when it is set to. */
  function drop() {
    const { moved, frame, center, to } = drag;
    cancelAnimationFrame(frame);
    drag = null;
    map.dragging.enable();
    if (moved) map._animateZoom(center, map._limitZoom(to), true, map.options.zoomSnap);
    return moved;
  }
  function up(event) {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    clearTimeout(holding);
    fingers.delete(event.pointerId);
    const quick = event.type === 'pointerup' && still && event.timeStamp - began < TAP;
    if (drag?.id === event.pointerId) {
      const { place } = drag;
      tap = null;
      if (!drop() && quick) map.setZoomAround(place, map.getZoom() + 1);
      return;
    }
    if (fingers.size) return;
    if (quick && most === 2 && ready()) {
      tap = null;
      map.setZoomAround(point(event), map.getZoom() - 1);
    } else tap = quick && most === 1 && onMap(event.target) ? { time: event.timeStamp, x: event.clientX, y: event.clientY } : null;
  }
  // The browser may tell of the same hold in its own way, and letting go is not a tap that closes what has just opened.
  let letGo = false;
  const swallow = (event) => { if (event.type === 'click' ? letGo : performance.now() - held < 1500) { event.stopPropagation(); event.preventDefault(); } };
  box.addEventListener('pointerup', () => { letGo = held > began && performance.now() - held < 10000; if (letGo) setTimeout(() => { letGo = false; }, 80); }, { capture: true });
  box.addEventListener('contextmenu', swallow, { capture: true });
  box.addEventListener('click', swallow, { capture: true });
  box.addEventListener('pointerdown', down, { capture: true });
  box.addEventListener('pointermove', move, { capture: true });
  box.addEventListener('pointerup', up, { capture: true });
  box.addEventListener('pointercancel', up, { capture: true });
}
