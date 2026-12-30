// What Undo goes back to: every change to the points of a route or a measurement, also moving one.
const MOST = 50;

/** items: what they were before a change; `more`: whatever else is needed to go back. */
export function createSteps() {
  let list = [];
  return {
    get size() { return list.length; },
    keep(items, more = null) { list = [...list, { items, more }].slice(-MOST); },
    back() { const last = list.at(-1) || null; list = list.slice(0, -1); return last; },
    clear() { list = []; },
  };
}
