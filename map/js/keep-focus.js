// A section that is drawn again while somebody uses it: the keyboard stays where it was, and what is being typed is kept.

const nameOf = (node) => node.getAttribute('aria-label') || node.textContent;

/** The one in `after` that stands for `had`, which was number `index` in `before`: by its id, its name or its place. */
export function sameOne(had, before, after) {
  if (had.id) return after.find((node) => node.id === had.id) || null;
  const alike = (list) => list.filter((node) => node.tagName === had.tagName && nameOf(node) === nameOf(had));
  return alike(after)[alike(before).indexOf(had)] || (before.length === after.length && after[before.indexOf(had)]?.tagName === had.tagName ? after[before.indexOf(had)] : null);
}

const usable = (body) => [...body.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex="0"]')];

/** Runs redraw(), which replaces what is in `body`. Fields with data-keep also keep what was typed. */
export function keepFocus(body, redraw) {
  const had = document.activeElement;
  if (!had || had === body || !body.contains(had)) return redraw();
  const before = usable(body);
  const [value, from, to] = 'keep' in had.dataset ? [had.value, had.selectionStart, had.selectionEnd] : [];
  redraw();
  if (document.activeElement !== had && document.activeElement !== document.body) return undefined; // it went elsewhere on purpose
  const next = body.contains(had) ? had : sameOne(had, before, usable(body));
  if (!next || next === document.activeElement) return undefined;
  next.focus({ preventScroll: true });
  if (value !== undefined && next !== had && 'keep' in next.dataset) {
    next.value = value;
    next.setSelectionRange(from, to);
  }
  return undefined;
}
