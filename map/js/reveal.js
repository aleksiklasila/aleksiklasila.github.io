// What a tap opens comes into sight. Without it, a heading at the bottom edge of a low panel opens below that edge, and seems to do nothing.

const PART = 0.6; // of the height of the list, that is shown of something long
const EDGE = 6;

/** How far to scroll, in px, after something opened at `from` (what was pressed is above it, from `top`) and made the list `growth` longer. */
export function howFar({ top, from }, growth, view) {
  const wanted = Math.min(growth + EDGE, PART * (view.bottom - view.top));
  const short = from + wanted - view.bottom;
  // What was pressed stays in sight.
  return growth > 0 && short > 1 ? Math.round(Math.max(0, Math.min(short, top - view.top - EDGE))) : 0;
}

function listAround(node) {
  let at = node.parentElement;
  while (at && !/auto|scroll/.test(getComputedStyle(at).overflowY)) at = at.parentElement;
  return at;
}

/** For everything that opens: headings, "Show all", "About this" and the browser's own <details>. */
export function createReveal(root) {
  root.addEventListener('click', ({ target }) => {
    const pressed = target.closest?.('button[aria-expanded="false"], details:not([open]) > summary');
    // The buttons of a card open upwards, where they stay in sight.
    const list = pressed && !pressed.closest('.card-foot') && listAround(pressed);
    if (!list) return;
    const { top, bottom } = pressed.getBoundingClientRect();
    const [height, scrolled] = [list.scrollHeight, list.scrollTop];
    requestAnimationFrame(() => {
      if (!list.isConnected || Math.abs(list.scrollTop - scrolled) > 1) return; // something else has moved it
      // The rows of a longer list come in the place of its button.
      const far = howFar({ top, from: pressed.isConnected ? bottom : top }, list.scrollHeight - height, list.getBoundingClientRect());
      if (far) list.scrollBy({ top: far, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }, true);
}
