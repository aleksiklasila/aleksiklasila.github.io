// Sunrise and sunset from the standard low-precision solar position formulas (good to a minute or two).
const RAD = Math.PI / 180;
const DAY = 86400000;
const TILT = 23.4397 * RAD;

/** Rough height of the sun above the horizon at noon, in degrees. */
export function noonSun({ lat }, now = Date.now()) {
  const day = (now - Date.UTC(new Date(now).getUTCFullYear(), 0, 1)) / 86400000;
  return 90 - Math.abs(lat + 23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365));
}

/**
 * Times the sun passes `altitude` degrees on the solar day nearest to `ms`.
 * {rise, set} in ms, or {always: 'up' | 'down'} when it never passes that height.
 */
export function sunTimes(ms, { lat, lon }, altitude = -0.833) {
  const west = -lon / 360;
  const cycle = Math.round(ms / DAY - 10957.5 - 0.0009 - west); // 10957.5: days from 1970 to J2000
  const transit = (turn) => 0.0009 + west + turn + cycle;
  const anomaly = (357.5291 + 0.98560028 * transit(0)) * RAD;
  const center = (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly)) * RAD;
  const longitude = anomaly + center + 102.9372 * RAD + Math.PI;
  const declination = Math.asin(Math.sin(longitude) * Math.sin(TILT));
  const correction = 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * longitude);
  const cos = (Math.sin(altitude * RAD) - Math.sin(lat * RAD) * Math.sin(declination)) / (Math.cos(lat * RAD) * Math.cos(declination));
  if (cos > 1) return { always: 'down' };
  if (cos < -1) return { always: 'up' };
  const half = Math.acos(cos) / (2 * Math.PI);
  const toMs = (turn) => (transit(turn) + correction + 10957.5) * DAY;
  return { rise: toMs(-half), set: toMs(half) };
}

/** Is the sun higher than `altitude` degrees? The default is sunrise and sunset. */
export function isSunUp(ms, point, altitude) {
  const { always, rise, set } = sunTimes(ms, point, altitude);
  return always ? always === 'up' : ms >= rise && ms < set;
}

/** Where the sun is: {bearing, height} in degrees. */
export function sunPlace(ms, { lat, lon }) {
  const days = ms / DAY - 10957.5;
  const anomaly = (357.5291 + 0.98560028 * days) * RAD;
  const center = (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly)) * RAD;
  const longitude = anomaly + center + 102.9372 * RAD + Math.PI;
  const up = Math.asin(Math.sin(longitude) * Math.sin(TILT));
  const along = Math.atan2(Math.sin(longitude) * Math.cos(TILT), Math.cos(longitude));
  const hour = (280.16 + 360.9856235 * days + lon) * RAD - along;
  const height = Math.asin(Math.sin(lat * RAD) * Math.sin(up) + Math.cos(lat * RAD) * Math.cos(up) * Math.cos(hour));
  const south = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(lat * RAD) - Math.tan(up) * Math.cos(lat * RAD));
  return { bearing: (south / RAD + 540) % 360, height: height / RAD };
}
