// The page's side of offline use; the work is done by ../sw.js.
import { formatTime } from './util.js';

export const canWorkOffline = () => 'serviceWorker' in navigator && window.isSecureContext;

/** `say` gets a text to keep on screen, or null when all is fresh again. */
export function startOffline(say) {
  let oldest = null;
  const show = () => say(oldest
    ? `${navigator.onLine ? 'Some sources cannot be reached' : 'No connection'}, so saved data is shown, the oldest from ${formatTime(oldest)}.`
    : navigator.onLine ? null : 'No connection. Areas you have looked at before still work.');
  window.addEventListener('saved-answer', ({ detail }) => { oldest = Math.min(oldest ?? Infinity, detail.time); show(); });
  window.addEventListener('offline', show);
  window.addEventListener('online', () => { oldest = null; show(); });
  show();
  if (canWorkOffline()) navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch((error) => console.error('Offline use is not available', error));
}

/** How much is stored: {tiles, bytes}. */
export async function storedMaps() {
  const [names, estimate] = await Promise.all([caches.keys(), navigator.storage?.estimate?.() ?? {}]);
  const tiles = names.find((name) => name.startsWith('map-tiles'));
  return { tiles: tiles ? (await (await caches.open(tiles)).keys()).length : 0, bytes: estimate.usage || 0 };
}
export async function clearStoredMaps() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => /^map-(tiles|data)/.test(name)).map((name) => caches.delete(name)));
}
