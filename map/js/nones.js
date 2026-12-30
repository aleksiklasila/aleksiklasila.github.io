// Sections with nothing to tell here. They leave their place in the tab for one line at its end that names them,
// all at once and only when everything has answered, so that nothing jumps while somebody reads.

/** saved: keys left out on the last visit. keep(keys) stores them. */
export function createNones(saved, keep) {
  const none = new Set(); // what the answers of this visit say
  const away = new Set(saved);
  return {
    /** What a section says now: 'none', 'something' or 'waiting'. Something shows at once. */
    tell(key, says) {
      none[says === 'none' ? 'add' : 'delete'](key);
      if (says === 'something') away.delete(key);
    },
    /** Everything has answered. stays(key): sections somebody has opened keep their place. */
    gather(keys, stays) {
      for (const key of keys) away[none.has(key) && !stays(key) ? 'add' : 'delete'](key);
      keep([...away]);
    },
    bring: (key) => { away.delete(key); },
    isAway: (key) => away.has(key),
    /** Of these keys, those that can be named as empty. One that has not answered yet cannot. */
    named: (keys) => keys.filter((key) => away.has(key) && none.has(key)),
  };
}
