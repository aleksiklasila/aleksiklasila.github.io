// The panel on a phone: a sheet over the map, pulled by its grip or by the row of tabs.
// Put down with care it stays exactly there. Only a flick sends it on to the next resting place.
export const LOW = 48; // px; the strip that stays when the map has the screen
export const TABS = 107; // px; the grip and the tabs, as in style.css
export const HALF = 0.55;
const EDGE = 24; // px from the top that still mean all of it
const MOVED = 8; // px; less is a tap
const RECENT = 80; // ms before letting go that tell how fast it went
const THROW = 1; // px/ms at the end of any pull
const FLICK = 0.4; // px/ms at the end of a short one
const SHORT = 300; // ms
const GLIDE = 200; // ms

/** Was it thrown, or put down? speed: px/ms when let go. took: ms from the first touch. */
export const isFlick = (speed, took) => Math.abs(speed) > (took < SHORT ? FLICK : THROW);

/** Put down: right there, but not with the tabs cut in two. bars: px that the bars at the bottom of the panel take. */
export function putDown(height, whole, bars = 0) {
  if (height >= whole - EDGE) return { state: 'full', height: whole };
  if (height - bars < (LOW + TABS) / 2) return { state: 'map', height: LOW + bars };
  return { state: 'half', height: Math.max(TABS + bars, height) };
}

/** Thrown: on to the next resting place that way. up: upwards. chosen: px, where it was last put, for coming back up from the strip. */
export function thrown(height, up, whole, chosen, from, bars = 0) {
  if (from === 'map' && up && height < chosen) return { state: 'half', height: chosen };
  const half = whole * HALF;
  if (up) return height < half - EDGE ? { state: 'half', height: half } : { state: 'full', height: whole };
  return height > half + EDGE ? { state: 'half', height: half } : { state: 'map', height: LOW + bars };
}

/** For those who want it to snap. */
export function nearest(height, whole, bars = 0) {
  const rests = [{ state: 'map', height: LOW + bars }, { state: 'half', height: Math.max(TABS + bars, whole * HALF) }, { state: 'full', height: whole }];
  return rests.reduce((best, rest) => (Math.abs(rest.height - height) < Math.abs(best.height - height) ? rest : best));
}

/**
 * hooks: state(), manner(): 'free', 'still' when a flick does nothing either, or 'snap' to the nearest resting place, chosen(): the share of the height it was last given, set(state, {still, share, keep}): still when the map must not move,
 * keep when what is open on the map stays open, grow(): the map now reaches under the sheet, over(px): so much of the map is covered.
 * bars(): px of the bars at the bottom of the panel. active: a media query. Gives stop(): something else decides how high it is now.
 */
export function createSheet({ main, panel, grip, handles, active, state, manner, chosen, set, back, grow, over, bars }) {
  let pull = null; // {id, y, height, whole, moving, start, from, last: [[time, y]]}
  let glide = 0; // the frame that is asked for

  const show = (height) => { panel.style.height = `${height}px`; over(height); };
  function stop() {
    cancelAnimationFrame(glide);
    glide = 0;
    if (!document.body.classList.contains('sheet-pulled')) return;
    document.body.classList.remove('sheet-pulled');
    panel.style.height = '';
    over(0);
  }
  const rest = (to, whole) => set(to.state, { still: true, keep: true, share: to.state === 'half' ? to.height / whole : undefined });
  function glideTo(to, height, whole) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return rest(to, whole);
    const start = performance.now();
    const step = (now) => {
      const part = Math.min(1, Math.max(0, now - start) / GLIDE);
      if (part === 1) return rest(to, whole);
      show(height + (to.height - height) * (1 - (1 - part) ** 3));
      glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }

  function down(event) {
    if (!active.matches || pull || event.button) return;
    pull = { id: event.pointerId, y: event.clientY, height: panel.getBoundingClientRect().height, whole: main.clientHeight, moving: Boolean(glide), start: event.timeStamp, from: state(), last: [[event.timeStamp, event.clientY]] };
    // Caught on its way.
    cancelAnimationFrame(glide);
    glide = 0;
  }
  const heightAt = (y) => Math.max(LOW + bars(), Math.min(pull.whole, pull.height + pull.y - y));
  function move(event) {
    if (event.pointerId !== pull?.id) return;
    if (!pull.moving) {
      if (Math.abs(pull.y - event.clientY) < MOVED) return;
      pull.moving = true;
      pull.y = event.clientY; // from here, so that it does not jump
      event.currentTarget.setPointerCapture(event.pointerId);
      panel.style.height = `${pull.height}px`;
      document.body.classList.add('sheet-pulled');
      grow();
    }
    pull.last.push([event.timeStamp, event.clientY]);
    show(heightAt(event.clientY));
  }
  function end(event) {
    if (event.pointerId !== pull?.id) return;
    const { moving, whole, last, start, from } = pull;
    const height = heightAt(event.type === 'pointercancel' ? last.at(-1)[1] : event.clientY);
    pull = null;
    if (!moving) return;
    // A finger that has come to rest before it lets go has no speed.
    const [time, y] = last.find(([at]) => event.timeStamp - at <= RECENT) || [event.timeStamp, event.clientY];
    const speed = event.type === 'pointercancel' ? 0 : (y - event.clientY) / Math.max(16, event.timeStamp - time);
    if (manner() !== 'still' && isFlick(speed, event.timeStamp - start)) glideTo(thrown(height, speed > 0, whole, Math.max(TABS + bars(), chosen() * whole), from, bars()), height, whole);
    else if (manner() === 'snap') glideTo(nearest(height, whole, bars()), height, whole);
    else rest(putDown(height, whole, bars()), whole);
    // The click that follows a pull is not a tap.
    const swallow = (click) => { click.stopPropagation(); click.preventDefault(); };
    main.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => main.removeEventListener('click', swallow, { capture: true }), 50);
  }
  for (const handle of handles) {
    handle.addEventListener('pointerdown', down);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    // Without this the browser takes a flick for a scroll that glides on, and swallows the taps of the next half second.
    handle.addEventListener('touchmove', (event) => { if (pull) event.preventDefault(); }, { passive: false });
  }
  grip.addEventListener('click', () => (state() === 'map' ? back() : set(state() === 'half' ? 'full' : 'half', { keep: true })));
  grip.addEventListener('keydown', (event) => {
    const up = { ArrowUp: true, ArrowDown: false }[event.key];
    if (up === undefined) return;
    event.preventDefault();
    const whole = main.clientHeight;
    rest(thrown(state() === 'map' ? LOW + bars() : state() === 'full' ? whole : chosen() * whole, up, whole, Math.max(TABS + bars(), chosen() * whole), state(), bars()), whole);
  });
  return { stop };
}
