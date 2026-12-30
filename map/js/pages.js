// Windows that belong in the panel of a phone: they take the height the panel has and leave the map in sight. Elsewhere,
// and when there is no room, the same window opens over the page. What fills the screen for a reason (emergency, watching, the
// camera view, 3D) does not use this.

/** home() -> the element to open in, or null for a window of its own; changed() runs when one opens or closes. */
export function createPages({ home, changed }, page = document.body) {
  let inside = []; // in the page, the one on top last
  const forget = (dialog) => { inside = inside.filter((one) => one !== dialog); };
  function show(dialog, place = home()) {
    const to = place || page;
    if (dialog.open && dialog.parentElement === to) return;
    const again = dialog.open;
    if (again) dialog.close();
    forget(dialog);
    to.append(dialog);
    if (place) {
      dialog.show();
      dialog.scrollTop = 0;
      inside.push(dialog);
    } else dialog.showModal();
    // A film stops when it is moved.
    if (again) dialog.dispatchEvent(new Event('moved'));
    changed();
  }
  return {
    /** Registers a window. gone() runs when it is closed, but not when it only moves to another place. */
    add(dialog, gone = () => {}) {
      page.append(dialog);
      dialog.addEventListener('click', (event) => { if (event.target === dialog && !inside.includes(dialog)) dialog.close(); });
      // The event comes later, when it may be open again in another place.
      dialog.addEventListener('close', () => { if (dialog.open) return; forget(dialog); gone(); changed(); });
    },
    show,
    isInside: (dialog) => dialog.open && inside.includes(dialog),
    get inPage() { return inside.some((one) => one.open); },
    /** The one on top. What it lay on shows again. */
    close: () => inside.findLast((one) => one.open)?.close(),
    closeAll: () => inside.filter((one) => one.open).forEach((one) => one.close()),
    /** The phone has been turned. */
    settle: () => [...document.querySelectorAll('dialog.camera[open]:not(.emergency)')].forEach((dialog) => show(dialog)),
  };
}
