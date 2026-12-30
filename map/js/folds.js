// Which sections are open. Each tab starts with what it is for; the rest is one line each that says its main fact and opens with a tap.

/** Open from the start. */
const LEADS = ['glance', 'hazards', 'now', 'roadsnow', 'nearby', 'newsnow', 'flying', 'route', 'directions', 'team', 'people', 'messages', 'routes'];
/** Their heading always states something, so an empty one means that the answer has not come yet. */
const STATES = ['residents', 'risks', 'past', 'boating', 'heritage', 'sports', 'rescue', 'power', 'garages', 'rentals', 'lightning', 'radiation', 'quakes', 'sun', 'air', 'measured', 'lakes', 'sea', 'transit', 'traffic', 'signs', 'flow', 'roadcond', 'maintenance', 'cameras', 'departures', 'conditions'];
/** Worth a look as soon as they are not calm: their heading stands out then. */
const WATCHED = ['lightning', 'radiation', 'quakes', 'roadcond', 'signs', 'flow', 'air', 'drone'];

/** The heading of a section where the answer is all there is to it. */
export const calm = (text) => ({ calm: text });

/** The same where there is nothing: 'here' in this area, or none made 'yet'. Such a section gives up its row, see js/nones.js. */
export const none = (text, kind = 'here') => ({ calm: text, none: kind });

/** saved: {closed, opened}, what somebody chose on earlier visits. keep(saved) stores it. */
export function createFolds(saved, keep) {
  const closed = new Set(saved.closed);
  const opened = new Set(saved.opened);
  const asked = new Set(); // opened by a link or the search, for this visit
  const resting = new Set(); // leads that are not what their tab is for now
  const byItself = (key) => !LEADS.includes(key) || resting.has(key);
  const isFolded = (key) => !asked.has(key) && (closed.has(key) || (!opened.has(key) && byItself(key)));
  return {
    isFolded,
    /** Somebody pressed the heading. What a section does by itself is no choice worth keeping. */
    turn(key) {
      const on = !isFolded(key);
      asked.delete(key);
      (on ? opened : closed).delete(key);
      if (on !== byItself(key)) (on ? closed : opened).add(key);
      keep({ closed: [...closed], opened: [...opened] });
    },
    open: (key) => { asked.add(key); },
    rest: (key, on) => { resting[on ? 'add' : 'delete'](key); },
    /** Whether a heading should stand out: something is up, or could not be read where that matters. */
    isLoud: (key, label, failed) => WATCHED.includes(key) && (failed || (Boolean(label) && label.calm === undefined)),
    /** The text for a heading. What could not be read must never look quiet. */
    say(key, label, failed) {
      if (failed && (!label || label.calm !== undefined || STATES.includes(key))) return 'did not load';
      return label.calm ?? (label || (STATES.includes(key) ? 'loading…' : ''));
    },
  };
}
