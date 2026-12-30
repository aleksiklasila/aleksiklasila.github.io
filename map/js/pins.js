// The map's pins from the keyboard: Tab stops at one of them, arrow keys go to the next one in that direction,
// Enter opens it and Escape comes back. Without this, every pin would be a Tab stop of its own.

const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/** The nearest of `spots` ({x, y}) from one of them in a direction, or -1. What is off to the side counts as farther. */
export function nextInDirection(from, spots, [dx, dy]) {
  let best = -1;
  let least = Infinity;
  spots.forEach(({ x, y }, i) => {
    const ahead = (x - from.x) * dx + (y - from.y) * dy;
    const aside = Math.abs((x - from.x) * dy) + Math.abs((y - from.y) * dx);
    // Within 60 degrees of the arrow, so that four arrows reach everything around.
    if (ahead < 1 || aside > ahead * 1.75) return;
    const far = ahead + aside * 1.5;
    if (far < least) [best, least] = [i, far];
  });
  return best;
}

export function createPinKeys(map) {
  const pane = map.getPane('markerPane');
  const container = map.getContainer();
  let current = null; // the pin that Tab goes to
  let last = null; // where the focused pin was, for when it disappears
  let opener = null; // the pin whose popup was opened with a key

  const middle = (pin) => {
    const box = pin.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };
  const inView = () => {
    const box = container.getBoundingClientRect();
    return [...pane.children].filter((pin) => pin.classList.contains('leaflet-interactive')).map((pin) => ({ pin, ...middle(pin) }))
      .filter(({ x, y }) => x > box.left && x < box.right && y > box.top && y < box.bottom);
  };
  const nearest = (to) => inView().reduce((best, spot) => {
    const away = Math.hypot(spot.x - to.x, spot.y - to.y);
    return !best || away < best.away ? { ...spot, away } : best;
  }, null)?.pin;

  function choose(pin) {
    if (current && current !== pin) current.tabIndex = -1;
    current = pin || null;
    if (current) current.tabIndex = 0;
  }
  function tidy(pins) {
    for (const pin of pins) {
      if (pin.nodeType !== 1) continue;
      if (pin !== current) pin.tabIndex = -1;
      // The letter on a pin would be read out instead of its name.
      if (pin.title && !pin.hasAttribute('aria-label')) pin.setAttribute('aria-label', pin.classList.contains('value-label') ? `${pin.title}, ${pin.textContent}` : pin.title);
    }
    if (current?.isConnected) return;
    const lost = last && [document.body, null].includes(document.activeElement);
    choose(lost ? nearest(last) || null : pane.querySelector('.area-handle') || pane.firstElementChild);
    if (lost) current?.focus({ preventScroll: true });
  }
  new MutationObserver((changes) => tidy(changes.flatMap(({ addedNodes }) => [...addedNodes]))).observe(pane, { childList: true });
  tidy([...pane.children]);

  pane.addEventListener('focusin', ({ target }) => {
    const pin = target.closest('.leaflet-marker-icon');
    if (!pin) return;
    choose(pin);
    last = middle(pin);
  });
  // When a pin goes away, nothing else gets the focus. When somebody moves on, something does.
  document.addEventListener('focusin', ({ target }) => { if (!pane.contains(target)) last = null; });
  document.addEventListener('pointerdown', () => { last = null; }, true);
  // Zooming in on a group takes its pin away before the new ones are in their places.
  map.on('moveend zoomend', () => setTimeout(() => tidy([]), 300));
  pane.addEventListener('keydown', (event) => {
    const pin = event.target.closest('.leaflet-marker-icon');
    if (!pin || event.altKey || event.ctrlKey || event.metaKey) return;
    if (ARROWS[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      const spots = inView();
      spots[nextInDirection(middle(pin), spots, ARROWS[event.key])]?.pin.focus({ preventScroll: true });
    } else if (event.key === 'Enter' || event.key === ' ') {
      // Leaflet opens popups with Enter, but does not tell pins that do something else.
      event.preventDefault();
      event.stopPropagation();
      opener = pin;
      pin.click();
      if (opener === pin) setTimeout(() => { if (opener === pin) opener = null; }, 400);
    }
  });

  map.on('popupopen', ({ popup }) => {
    if (!opener) return;
    const pin = opener;
    opener = null;
    const box = popup.getElement();
    const content = box.querySelector('.leaflet-popup-content');
    content.tabIndex = -1;
    content.focus({ preventScroll: true });
    box.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      popup.close();
    });
    popup.once('remove', () => {
      if (!box.contains(document.activeElement) && document.activeElement !== document.body) return;
      (pin.isConnected ? pin : current)?.focus({ preventScroll: true });
    });
  });
}
