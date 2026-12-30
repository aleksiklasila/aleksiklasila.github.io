// What the phone's own back button closes.

/**
 * The back button or gesture of Android closes what is on top instead of leaving the page, where the browser has CloseWatcher.
 * next() gives what to close now, or null.
 */
export function createBackButton(next, Watcher = globalThis.CloseWatcher) {
  let watcher = null;
  let planned = false;
  function look() {
    planned = false;
    const wanted = Boolean(next());
    if (!wanted) { watcher?.destroy(); watcher = null; }
    if (!wanted || watcher) return;
    watcher = new Watcher();
    watcher.onclose = () => {
      watcher = null;
      next()?.();
      look();
    };
  }
  /** Something has opened or closed. */
  return () => {
    if (!Watcher || planned) return;
    planned = true;
    queueMicrotask(look);
  };
}
