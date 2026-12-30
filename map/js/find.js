// Finds the page's own features by name: sections, layers, map modes, activities.

const plain = (words) => String(words).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Lower is better: whole name or another name for it (`aka`), start of the name, start of a word in it, start of a keyword, inside the name. */
function rank(query, { label, words = '', aka = [] }) {
  const name = plain(label);
  if (name === query || aka.includes(query)) return 0;
  if (name.startsWith(query)) return 1;
  const starts = (text) => text.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(query));
  if (starts(name) || name.includes(` ${query}`)) return 2;
  if (` ${plain(words)}`.includes(` ${query}`) || starts(plain(words))) return 3;
  return query.length > 2 && name.includes(query) ? 4 : Infinity;
}

/** The best matches with their `rank`, in the order given when they are equally good. From 3 up only a keyword fits. */
export function findFeatures(text, items, limit = 6) {
  const query = plain(text).trim();
  if (query.length < 2) return [];
  return items.map((item, i) => ({ item, i, rank: rank(query, item) })).filter((m) => m.rank < Infinity)
    .sort((a, b) => a.rank - b.rank || a.i - b.i).slice(0, limit).map((m) => ({ ...m.item, rank: m.rank }));
}

const NEAREST = /^(nearest|closest|nearby|lahin|lahimmat|lahella)\s+/;

/** Whether that is the whole name of it. */
export const isNamed = (text, name) => plain(name || '').trim() === plain(text).trim();
/** Those with exactly that name before the others, whoever knows them; the order is kept otherwise. A bus stop has the name of what it is beside. */
export function exactFirst(text, list, read) {
  const orderOf = (one) => { const { name, kind } = read(one); return !isNamed(text, name) ? 2 : /^(bus|tram) stop/i.test(kind || '') ? 1 : 0; };
  return list.map((one) => ({ one, order: orderOf(one) })).sort((a, b) => a.order - b.order).map(({ one }) => one);
}

/**
 * Things in the area whose name or kind fits, nearest first. things: [{name, kind, words, distance}].
 * A Finnish name is often one long word, so its inside counts too, as `inside`, after the others. "Nearest" in front is left out.
 */
export function findThings(text, things, limit = 4) {
  const query = plain(text).trim().replace(NEAREST, '');
  if (query.length < 3) return [];
  const words = query.split(/\s+/);
  const fits = (thing) => {
    const name = plain(thing.name || '');
    const kinds = plain(`${thing.kind || ''} ${thing.words || ''}`).split(/[^\p{L}\p{N}]+/u);
    return words.every((word) => name.includes(word) || kinds.some((kind) => kind.startsWith(word)));
  };
  // The whole name, then the start of a word in it or its kind, then only somewhere inside a word: "ralli" in "epävirallinen".
  const rankOf = (thing) => {
    const name = plain(thing.name || '');
    if (name === query) return 0;
    const parts = plain(`${name} ${thing.kind || ''} ${thing.words || ''}`).split(/[^\p{L}\p{N}]+/u);
    return words.every((word) => parts.some((part) => part.startsWith(word))) ? 1 : 2;
  };
  return things.filter(fits).map((thing) => ({ thing, rank: rankOf(thing) })).sort((a, b) => a.rank - b.rank || a.thing.distance - b.thing.distance)
    .slice(0, limit).map(({ thing, rank }) => ({ ...thing, inside: rank === 2 }));
}
