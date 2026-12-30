// Keeps the screen on, where the browser allows it.

/** Returns {on(), stop()}; on() says whether the screen is being kept on right now. */
export function keepAwake(changed = () => {}) {
  let lock = null;
  let stopped = false;
  async function ask() {
    if (stopped || lock || document.hidden || !navigator.wakeLock) return;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (stopped) return void got.release();
      lock = got;
      got.addEventListener('release', () => { lock = null; changed(); });
      changed();
    } catch { /* For example low battery. Everything else works without this. */ }
  }
  // The browser takes the lock away whenever the page is hidden.
  document.addEventListener('visibilitychange', ask);
  ask();
  return {
    on: () => Boolean(lock),
    stop() {
      stopped = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release();
    },
  };
}
