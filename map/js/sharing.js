// Shares this device's position for a limited time.
import { watchPosition } from './position.js';

/** on: place({lat, lon, accuracy, time}), change(), failed(message) */
export function createSharing(on) {
  let unwatch = null;
  let timer = null;
  let until = 0;

  function stop() {
    if (!unwatch) return;
    unwatch();
    unwatch = null;
    clearTimeout(timer);
    on.change();
  }

  return {
    get until() { return unwatch ? until : 0; },
    start(minutes) {
      stop();
      until = Date.now() + minutes * 60000;
      unwatch = watchPosition({
        place({ lat, lon, accuracy, time }) {
          // Timers stand still while a phone sleeps, so check the time here too.
          if (Date.now() >= until) stop();
          else on.place({ lat, lon, accuracy, time });
        },
        failed(message) {
          stop();
          on.failed(message);
        },
      });
      if (!unwatch) return;
      timer = setTimeout(stop, minutes * 60000);
      on.change();
    },
    stop,
  };
}
