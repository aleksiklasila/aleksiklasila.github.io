// This device's position while it is needed. Browsers only report it while the page is open and on
// screen, so the screen is kept on meanwhile where the browser allows it.
import { keepAwake } from './awake.js';

/** Why the browser did not tell where this device is, and what helps. */
export function locationProblem({ code } = {}) {
  if (code === 1) return 'This page may not see your location. Allow it from the icon beside the address, or in the settings of the browser.';
  if (code === 3) return 'Finding your location took too long. Try again, outdoors if you can.';
  return 'Your device could not tell where it is. Check that location is turned on, and try again.';
}

/** Where this device is, once: {lat, lon, accuracy}, or null when it cannot be told in time. */
export const whereAmI = (timeout = 12000) => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve(null);
  return navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude, accuracy: Math.round(coords.accuracy) }), () => resolve(null), { enableHighAccuracy: true, maximumAge: 30000, timeout });
});

/** on: place({lat, lon, accuracy, heading, time, more: {altitude, altitudeAccuracy, speed}}), failed(message). Returns a function that stops it. */
export function watchPosition(on, { rough = false } = {}) {
  if (!navigator.geolocation) {
    on.failed('This browser cannot tell where you are.');
    return null;
  }
  let watch = null;
  const awake = keepAwake();
  let stopped = false;

  function stop() {
    stopped = true;
    navigator.geolocation.clearWatch(watch);
    awake.stop();
  }

  watch = navigator.geolocation.watchPosition(
    ({ coords, timestamp }) => !stopped && on.place({
      lat: coords.latitude, lon: coords.longitude, accuracy: Math.round(coords.accuracy),
      heading: Number.isFinite(coords.heading) && coords.speed > 0.5 ? coords.heading : null, time: Math.min(timestamp, Date.now()),
      more: { altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy, speed: coords.speed },
    }),
    (error) => {
      if (stopped || error.code !== error.PERMISSION_DENIED) return; // no fix yet; it keeps trying
      stop();
      on.failed(locationProblem(error));
    },
    { enableHighAccuracy: !rough, maximumAge: rough ? 30000 : 5000 },
  );
  return stop;
}
