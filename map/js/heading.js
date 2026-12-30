// Which way the device looks, from its motion sensors, and where on the screen a direction falls.
// Directions are [east, north, up]; bearings are degrees from north, pitches degrees above the horizon.
const RAD = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const length = Math.hypot(...v) || 1; return v.map((n) => n / length); };
const wrap = (angle) => ((angle % 360) + 360) % 360;
export const turnTo = (from, to) => wrap(to - from + 180) - 180;

export const vectorOf = (bearing, pitch) => [Math.sin(bearing * RAD) * Math.cos(pitch * RAD), Math.cos(bearing * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD)];
export const bearingOf = (v) => wrap(Math.atan2(v[0], v[1]) / RAD);
export const pitchOf = (v) => Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD;

/** The view {right, up, ahead} of a camera on the back of the device. `screen`: how far the picture is turned, in degrees. */
export function viewOf({ alpha, beta, gamma }, screen = 0) {
  const [a, b, c] = [alpha * RAD, beta * RAD, gamma * RAD];
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  // The device's own axes: to its right, to its top, out of its screen.
  const x = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, -cb * sc];
  const y = [-sa * cb, ca * cb, sb];
  const z = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, cb * cc];
  const [cs, ss] = [Math.cos(screen * RAD), Math.sin(screen * RAD)];
  return { right: x.map((n, i) => n * cs - y[i] * ss), up: x.map((n, i) => n * ss + y[i] * cs), ahead: z.map((n) => -n), top: y };
}
/** The view of somebody who looks a way without tilting the head. */
export function viewTowards(bearing, pitch) {
  const ahead = vectorOf(bearing, pitch);
  const right = vectorOf(bearing + 90, 0);
  return { right, up: cross(right, ahead), ahead };
}
/** Between two views, so that the picture does not shake. */
export function blend(from, to, share) {
  if (!from) return to;
  const mix = (key) => from[key].map((n, i) => n + (to[key][i] - n) * share);
  const ahead = unit(mix('ahead'));
  const right = unit(cross(ahead, mix('up')));
  return { ahead, right, up: cross(right, ahead) };
}
/** {x, y} on a screen of this size, or null when it is behind. `focal`: how many pixels away the screen seems to be. */
export function project(view, vector, { width, height, focal }) {
  const depth = dot(vector, view.ahead);
  if (depth < 0.02) return null;
  return { x: width / 2 + focal * dot(vector, view.right) / depth, y: height / 2 - focal * dot(vector, view.up) / depth };
}

/**
 * Turns sensor events into views. A phone from Apple gives angles from an unknown direction plus a compass that
 * is only right while the phone is not upright, so the difference between the two is learnt whenever it can be.
 */
export function createCompass() {
  let shift = null;
  return {
    /** The view from magnetic north, or null when the device does not know where north is. */
    read(event, screen) {
      if (![event.alpha, event.beta, event.gamma].every(Number.isFinite)) return null;
      const view = viewOf(event, screen);
      if (Number.isFinite(event.webkitCompassHeading) && event.webkitCompassAccuracy !== -1) {
        const flat = Math.hypot(view.top[0], view.top[1]) > 0.35;
        if (flat || shift === null) shift = turnTo(bearingOf(flat ? view.top : view.ahead), event.webkitCompassHeading);
      } else if (event.absolute) shift = 0;
      if (shift === null) return null;
      return shift ? Object.fromEntries(['right', 'up', 'ahead'].map((key) => [key, spin(view[key], shift)])) : view;
    },
  };
}
/** Turns a direction clockwise around the vertical. */
export function spin([e, n, u], degrees) {
  const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  return [e * c + n * s, n * c - e * s, u];
}

/** How far above the horizon something is seen, with the bend of the earth and of light. */
export const slopeTo = (metres, rise) => Math.atan2(rise - metres * metres * 0.87 / 12742000, metres) / RAD;

/**
 * Follows how the device is held until the returned function is called. Must start right after a tap, or a phone from
 * Apple will not ask. seen(view, north): `north` is false when the device cannot tell where north is, and then only
 * how it is tilted is right. refused(): the browser keeps its sensors to itself.
 */
export function watchMotion(seen, refused = () => {}) {
  const compass = createCompass();
  let [stopped, north] = [false, false];
  function sensed(event) {
    if (![event.alpha, event.beta, event.gamma].every(Number.isFinite)) return;
    const turned = screen.orientation?.angle ?? window.orientation ?? 0;
    const view = compass.read(event, turned);
    // Some browsers send both kinds of events: once one knows north, the others would only confuse.
    if (view) north = true; else if (north) return;
    seen(view || viewOf(event, turned), north);
  }
  (async () => {
    try {
      // `true`: with the compass.
      if (globalThis.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission(true) !== 'granted') return void refused();
    } catch { return void refused(); }
    if (stopped) return;
    window.addEventListener('deviceorientationabsolute', sensed);
    window.addEventListener('deviceorientation', sensed);
  })();
  return () => {
    stopped = true;
    window.removeEventListener('deviceorientationabsolute', sensed);
    window.removeEventListener('deviceorientation', sensed);
  };
}

/** Where the top of a phone in the hand points, also when it is held upright. */
export const headingOf = (view) => bearingOf(Math.hypot(view.up[0], view.up[1]) > 0.5 ? view.up : view.ahead);
/** How steep the ground is under a device that lies on it, and how much its sides lean: {steep, along, across} in degrees. */
export function tiltOf(view) {
  const steep = Math.acos(Math.min(1, Math.abs(view.ahead[2]))) / RAD;
  return { steep, along: pitchOf(view.up), across: pitchOf(view.right) };
}
/** Metres from the bottom to the top of something, seen at these angles. Without a distance it is worked out from the height of the eyes. */
export function heightFrom(bottom, top, { metres, eyes = 1.6 } = {}) {
  const away = metres > 0 ? metres : bottom < -1 ? eyes / Math.tan(-bottom * RAD) : NaN;
  return { away, height: away * (Math.tan(top * RAD) - Math.tan(bottom * RAD)) };
}
