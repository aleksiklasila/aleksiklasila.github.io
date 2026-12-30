// Keeps the room of a section while its answers are on their way, so that what stands below does not jump down when they come.
// The room is what the section took on the last visit, or on a first one what it usually takes.

const TYPICAL = { hazards: 290, now: 400, roadsnow: 450, newsnow: 390, flying: 530, nearby: 440 }; // px
/** Nobody looks at an empty space for longer than this. */
export const HOLD_MS = 8000;

/** saved: {section: px}; keep(saved) stores it. */
export function createHolds(saved, keep) {
  const since = new Map();
  const seen = new Set(); // one height for each visit: later ones depend on what somebody opened
  return {
    /** px to keep free for a section at this moment. */
    room(key, loading, now = Date.now()) {
      if (!loading) { since.delete(key); return 0; }
      if (!since.has(key)) since.set(key, now);
      return now - since.get(key) < HOLD_MS ? saved[key] ?? TYPICAL[key] ?? 0 : 0;
    },
    /** All answers are there, and this is how high it became. */
    settled(key, height) {
      if (!height || seen.has(key)) return;
      seen.add(key);
      if (Math.abs(height - (saved[key] || 0)) < 5) return;
      saved = { ...saved, [key]: Math.round(height) };
      keep(saved);
    },
  };
}

/** Whether a section still waits. states: those of its sources. One that is never asked here does not count, unless none was asked yet. */
export const isWaiting = (states) => states.includes('loading') || (states.length > 0 && states.every((state) => state === 'idle'));

/** Most sources have answered by then. Nobody waits longer than this for the slow ones. */
export const SETTLE_MS = 2500;

/**
 * Keeps things to press where they are while the sources answer one after the other: the quick ones are waited for, and what
 * is shown then keeps its place. What comes later follows. later(key, ms) draws the row again when the wait is over.
 */
export function createSteady(later) {
  const rows = new Map();
  return {
    /** Whether to show that the row is on its way still. of: what it is about, such as the centre of the area. seen: the wait begins when somebody looks. */
    waits(key, of, loading, seen, now = Date.now(), patience = SETTLE_MS) {
      let row = rows.get(key);
      if (!row || row.of !== of) {
        row = { of, since: null, shown: [] };
        rows.set(key, row);
      }
      if (loading && !seen) return true;
      if (loading && row.since === null) {
        row.since = now;
        later(key, patience + 50);
      }
      if (!loading) row.done = true; // a refresh hides nothing
      return Boolean(loading) && !row.done && row.shown.length === 0 && now - row.since < patience;
    },
    /** The things of a row in their order. id(one) names it. seen: whether somebody can see it; otherwise nothing is held. all: also what `next` left out. */
    order(key, next, id, seen, all = next) {
      const row = rows.get(key);
      const found = keepPlaces(seen ? row.shown : [], next, all, id);
      row.shown = seen ? found.map(id) : [];
      return found;
    },
  };
}

/** What is shown stays, in its place, and the rest follows. shown: names of what is on the screen. */
export function keepPlaces(shown, next, all, id) {
  const kept = shown.map((name) => all.find((one) => id(one) === name)).filter(Boolean);
  return [...kept, ...next.filter((one) => !kept.some((other) => id(other) === id(one)))].slice(0, Math.max(kept.length, next.length));
}
