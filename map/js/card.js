// On an upright phone, what somebody taps on the map opens in the panel, in the place of the list below the tabs, so that nothing
// moves and it stays in sight however high the panel is pulled. With the panel down it is a card along the bottom edge of the map.
// These are Leaflet's own popups, in another place.

const LEAST = 92; // px of a card on the map that always stay
const SLACK = 14; // px from the edges of the map that are still in sight
const MARGIN = { top: 40, side: 36, right: 64, bottom: 34 }; // px around a spot that had to be moved; right: beside the buttons

/** How far the map has to move for a spot to be in sight above the card: [x, y] for panBy. Not at all when it is in sight already. */
export function moveFor(spot, size, card) {
  const bottom = size.y - card;
  if (spot.x >= SLACK && spot.x <= size.x - SLACK && spot.y >= SLACK && spot.y <= bottom - SLACK) return [0, 0];
  const over = (at, from, to) => (at < from ? at - from : Math.max(0, at - Math.max(from, to)));
  return [over(spot.x, MARGIN.side, size.x - MARGIN.right), over(spot.y, MARGIN.top, bottom - MARGIN.bottom)];
}

/** active: a media query. room(): is there room for it in the panel. shown(), gone(): a card has come up, or no card is left. Uses the global L. */
export function createCard(map, { active, panel, room, shown, gone }) {
  const pane = map.createPane('card', map.getContainer());
  const frame = map.getContainer().parentElement;
  const ring = L.circleMarker([0, 0], { radius: 21, color: '#2563eb', weight: 4, fillColor: '#fff', fillOpacity: 0.45, interactive: false, className: 'card-spot' });
  const { getPane, _adjustPan: adjustPan } = L.Popup.prototype;
  let open = null;
  let covered = 0; // px of the map under the panel while that is pulled
  let before = null; // what had the focus in the panel

  const inPanel = () => pane.parentElement === panel;
  /** Height of the card where it covers the map. */
  const height = () => (inPanel() ? 0 : pane.offsetHeight);
  function measure() {
    frame.style.setProperty('--card', `${height()}px`);
    frame.style.setProperty('--card-room', `${Math.max(LEAST, frame.clientHeight - covered - MARGIN.top - MARGIN.bottom - 46)}px`);
  }
  function place() {
    const home = active.matches && room() ? panel : map.getContainer();
    if (pane.parentElement !== home) home.append(pane);
    panel.classList.toggle('has-card', Boolean(open) && inPanel());
    measure();
  }
  function settle(popup) {
    ring.setLatLng(popup.getLatLng()).addTo(map);
    if (map._animatingZoom) return map.once('zoomend', () => { if (open === popup) settle(popup); });
    const size = map.getSize();
    const [x, y] = moveFor(map.latLngToContainerPoint(popup.getLatLng()), { x: size.x, y: size.y - covered }, height());
    if (!x && !y) return;
    map._panAnim?.stop();
    map.panBy([x, y], { animate: !covered });
  }
  L.Popup.include({
    getPane(name) { return !name && active.matches ? pane : getPane.call(this, name); },
    // Before it is open the map may still have another size.
    _adjustPan() { if (!active.matches) adjustPan.call(this); else if (open === this) settle(this); },
  });
  const watcher = new ResizeObserver(measure);
  watcher.observe(pane);
  watcher.observe(frame);

  map.on('popupopen', ({ popup }) => {
    if (!open) before = panel.contains(document.activeElement) ? document.activeElement : null;
    open = popup;
    if (!active.matches) return;
    place();
    pane.scrollTop = 0;
    shown();
    settle(popup);
  });
  map.on('popupclose', ({ popup }) => {
    if (open !== popup) return;
    open = null;
    ring.remove();
    // From one pin to the next, the card stays.
    setTimeout(() => {
      if (open) return;
      panel.classList.remove('has-card');
      if (before?.isConnected && (document.activeElement === document.body || pane.contains(document.activeElement))) before.focus({ preventScroll: true });
      gone();
    });
  });
  // Turned, or with the keyboard up.
  map.on('resize', () => { if (open && active.matches) settle(open); });
  active.addEventListener('change', () => {
    place();
    if (!open) return;
    open.getPane().append(open.getElement());
    if (!active.matches) ring.remove();
    open.update();
  });
  return {
    get open() { return active.matches ? open : null; },
    settle() { if (open && active.matches) settle(open); },
    /** The ring around the spot, while that is being moved. */
    mark(spot) { ring.setLatLng(spot); },
    /** The panel has another height now. */
    place,
    /** The panel is being pulled over the map: the spot, and a card on the map, go up ahead of it. */
    lift(px) {
      covered = px;
      pane.style.bottom = px && !inPanel() ? `${px}px` : '';
      measure();
      if (px && open && active.matches) settle(open);
    },
  };
}
