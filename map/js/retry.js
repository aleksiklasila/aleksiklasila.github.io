// What to do about sources that did not answer: ask again by itself, ever more seldom, and tell in one sentence when it is most of them.
const SECOND = 1000;
const WAITS = [15, 45, 120, 300].map((s) => s * SECOND);
const LIMITED = 300 * SECOND; // "too many requests": asking again soon only makes it worse
const MANY = 4;

/** Remembers how often each source has been asked again. */
export function createRetries() {
  const kept = new Map();
  return {
    /** Whether a failed source should be asked again now. The first time it is only noted. */
    due(key, now, status) {
      const one = kept.get(key);
      if (!one) {
        kept.set(key, { tries: 0, next: now + (status === 429 ? LIMITED : WAITS[0]) });
        return false;
      }
      if (now < one.next) return false;
      one.tries += 1;
      // A little apart, so that they do not all ask in the same second.
      one.next = now + (status === 429 ? LIMITED : WAITS[Math.min(one.tries, WAITS.length - 1)]) * (0.9 + 0.2 * Math.random());
      return true;
    },
    answered: (key) => kept.delete(key),
    /** The connection is back: all may be asked at once, but for those that want to be left alone. */
    hurry(now) { for (const one of kept.values()) if (one.next - now <= WAITS.at(-2) * 1.1) one.next = now; },
  };
}

/** Answers that came without one of their parts: a part of the warnings, the city's own notices, the map's places. */
export const isPartial = ({ state, data }) => state === 'ready' && Boolean(data && (data.cityFailed || data.osmError || Object.values(data.parts || {}).some((part) => part?.error)));

/** The states of the sources -> {failed: keys, most: whether that is most of what was asked}. */
export function lost(sources) {
  const asked = Object.entries(sources).filter(([, { state }]) => state === 'ready' || state === 'error');
  const failed = asked.filter(([, source]) => source.state === 'error' || source.failing || isPartial(source)).map(([key]) => key);
  return { failed, most: failed.length >= MANY && failed.length >= asked.length * 0.6 };
}
