// How far a compass points from true north: the World Magnetic Model 2025 of NOAA and the British Geological Survey,
// which is in the public domain. Good until the end of 2029.
const G = [0, -29351.8, -1410.8, -2556.6, 2951.1, 1649.3, 1361, -2404.1, 1243.8, 453.6, 895, 799.5, 55.7, -281.1, 12.1, -233.2, 368.9, 187.2, -138.7, -142, 20.9, 64.4, 63.8, 76.9, -115.7, -40.9, 14.9, -60.7, 79.5, -77, -8.8, 59.3, 15.8, 2.5, -11.1, 14.2, 23.2, 10.8, -17.5, 2, -21.7, 16.9, 15, -16.8, 0.9, 4.6, 7.8, 3, -0.2, -2.5, -13.1, 2.4, 8.6, -8.7, -12.9, -1.3, -6.4, 0.2, 2, -1, -0.6, -0.9, 1.5, 0.9, -2.7, -3.9, 2.9, -1.5, -2.5, 2.4, -0.6, -0.1, -0.6, -0.1, 1.1, -1, -0.2, 2.6, -2, -0.2, 0.3, 1.2, -1.3, 0.6, 0.6, 0.5, -0.1, -0.4, -0.2, -1.3, -0.7];
const H = [0, 0, 4545.4, 0, -3133.6, -815.1, 0, -56.6, 237.5, -549.5, 0, 278.6, -133.9, 212, -375.6, 0, 45.4, 220.2, -122.9, 43, 106.1, 0, -18.4, 16.8, 48.8, -59.8, 10.9, 72.7, 0, -48.9, -14.4, -1, 23.4, -7.4, -25.1, -2.3, 0, 7.1, -12.6, 11.4, -9.7, 12.7, 0.7, -5.2, 3.9, 0, -24.8, 12.2, 8.3, -3.3, -5.2, 7.2, -0.6, 0.8, 10, 0, 3.3, 0, 2.4, 5.3, -9.1, 0.4, -4.2, -3.8, 0.9, -9.1, 0, 0, 2.9, -0.6, 0.2, 0.5, -0.3, -1.2, -1.7, -2.9, -1.8, -2.3, 0, -1.3, 0.7, 1, -1.4, 0, 0.6, -0.1, 0.8, 0.1, -1, 0.1, 0.2];
/** Change per year. */
const DG = [0, 12, 9.7, -11.6, -5.2, -8, -1.3, -4.2, 0.4, -15.6, -1.6, -2.4, -6, 5.6, -7, 0.6, 1.4, 0, 0.6, 2.2, 0.9, -0.2, -0.4, 0.9, 1.2, -0.9, 0.3, 0.9, 0, -0.1, -0.1, 0.5, -0.1, -0.8, -0.8, 0.8, -0.1, 0.2, 0, 0.5, -0.1, 0.3, 0.2, 0, 0.2, 0, -0.1, 0.1, 0.3, -0.3, 0, 0.3, -0.1, 0.1, -0.1, 0.1, 0, 0.1, 0.1, 0, -0.3, 0, -0.1, -0.1, 0, 0, 0, 0, 0, 0, 0, -0.1, 0, 0, -0.1, -0.1, -0.1, -0.1, 0, 0, 0, 0, 0, 0, 0.1, 0, 0, 0, -0.1, 0, -0.1];
const DH = [0, 0, -21.5, 0, -27.7, -12.1, 0, 4, -0.3, -4.1, 0, -1.1, 4.1, 1.6, -4.4, 0, -0.5, 2.2, 0.4, 1.7, 1.9, 0, 0.3, -1.6, -0.4, 0.9, 0.7, 0.9, 0, 0.6, 0.5, -0.8, 0, -1, 0.6, -0.2, 0, -0.2, 0.5, -0.4, 0.4, -0.5, -0.6, 0.3, 0.2, 0, -0.3, 0.3, -0.3, 0.3, 0.2, -0.1, -0.2, 0.4, 0.1, 0, 0, 0, -0.2, 0.1, -0.1, 0.1, 0, -0.1, 0.2, 0, 0, 0, 0.1, 0, 0.1, 0, 0, 0.1, 0, 0, 0, 0, 0, 0, 0, -0.1, 0.1, 0, 0, 0, 0, 0, 0, 0, -0.1];
const RAD = Math.PI / 180;
const [LONG, SHORT, MEAN] = [6378.137, 6356.7523142, 6371.2]; // the shape of the earth, in km

/** Degrees that magnetic north is east of true north. */
export function declination({ lat, lon }, now = Date.now()) {
  const years = Math.min(5, (now - Date.UTC(2025, 0, 1)) / 31557600000);
  // From the latitude on maps to the one seen from the middle of the earth.
  const phi = Math.min(89.9, Math.max(-89.9, lat)) * RAD;
  const across = LONG ** 2 / Math.sqrt((LONG * Math.cos(phi)) ** 2 + (SHORT * Math.sin(phi)) ** 2);
  const [x, z] = [across * Math.cos(phi), across * (SHORT / LONG) ** 2 * Math.sin(phi)];
  const radius = Math.hypot(x, z);
  const [sin, cos] = [x / radius, z / radius]; // of the angle from the pole
  const P = [[1]];
  let [north, east, down] = [0, 0, 0];
  for (let n = 1; n <= 12; n++) {
    P[n] = [];
    const share = (MEAN / radius) ** (n + 2);
    for (let m = 0; m <= n; m++) {
      const root = Math.sqrt(n * n - m * m);
      P[n][m] = m === n ? (n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n))) * sin * P[n - 1][n - 1]
        : ((2 * n - 1) * cos * P[n - 1][m] - Math.sqrt((n - 1) ** 2 - m * m) * (P[n - 2]?.[m] || 0)) / root;
      const slope = (n * cos * P[n][m] - root * (P[n - 1][m] || 0)) / sin;
      const i = n * (n + 1) / 2 + m;
      const [g, h] = [G[i] + years * DG[i], H[i] + years * DH[i]];
      const [c, s] = [Math.cos(m * lon * RAD), Math.sin(m * lon * RAD)];
      north += share * (g * c + h * s) * slope;
      east += share * m * (g * s - h * c) * P[n][m] / sin;
      down -= share * (n + 1) * (g * c + h * s) * P[n][m];
    }
  }
  const tilt = Math.atan2(z, x) - phi;
  return Math.atan2(east, north * Math.cos(tilt) - down * Math.sin(tilt)) / RAD;
}
