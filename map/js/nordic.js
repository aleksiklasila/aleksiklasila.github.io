// Official warnings of Norway (MET Norway) and Sweden (SMHI), and where official warnings are read at all.
import { safeUrl } from './util.js';
import { insideZone } from './zones.js';

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const LEVEL_OF = { MESSAGE: 0, YELLOW: 1, ORANGE: 2, RED: 3 };

/**
 * Any GeoJSON as one MultiPolygon with short coordinates. A line, such as a warned stretch of coast, becomes an
 * outline without an inside: there and back again.
 */
export function outlineOf(geo) {
  const short = (line) => line.map(([lon, lat]) => [Math.round(lon * 1e3) / 1e3, Math.round(lat * 1e3) / 1e3]);
  const areas = (g) => {
    switch (g?.type) {
      case 'Feature': return areas(g.geometry);
      case 'FeatureCollection': return g.features.flatMap(areas);
      case 'GeometryCollection': return g.geometries.flatMap(areas);
      case 'Polygon': return [g.coordinates.map(short)];
      case 'MultiPolygon': return g.coordinates.map((rings) => rings.map(short));
      case 'LineString': return [[[...short(g.coordinates), ...short(g.coordinates).reverse()]]];
      case 'MultiLineString': return g.coordinates.flatMap((line) => areas({ type: 'LineString', coordinates: line }));
      default: return [];
    }
  };
  const coordinates = areas(geo);
  return coordinates.length ? { type: 'MultiPolygon', coordinates } : null;
}

const NORWAY_KINDS = {
  gale: 'sea-wind', wind: 'wind', icing: 'icing', ice: 'traffic', blowingsnow: 'snow', snow: 'snow', rain: 'rain', rainflood: 'flood', flood: 'flood', landslide: 'landslide',
  lightning: 'thunder', forestfire: 'fire', stormsurge: 'sealevel', polarlow: 'storm',
};
export const normalizeNorway = (data) => data.features.flatMap(({ geometry, properties: p, when }) => {
  const level = LEVEL_OF[text(p.riskMatrixColor).toUpperCase()];
  const outline = outlineOf(geometry);
  if (!(level >= 1) || !outline || p.status !== 'Actual' || p.type === 'Cancel') return [];
  const [from, until] = (when?.interval || []).map(Date.parse);
  return [{
    id: `met|${p.id}`, kind: NORWAY_KINDS[text(p.event).toLowerCase()] || 'other', level, name: text(p.eventAwarenessName), regions: [], outline, area: `${text(p.area)}, Norway`,
    text: [p.description, p.consequences].map(text).filter(Boolean).join(' '), from: from || null, until: until || Date.parse(p.eventEndingTime) || null, sent: null,
    source: 'MET Norway', url: safeUrl(p.web) || 'https://www.met.no/en', official: true,
  }];
});

const SWEDEN_KINDS = {
  THUNDER: 'thunder', WIND: 'wind', WIND_MOUNTAINS: 'wind', STRONG_COOLING: 'cold', SNOW: 'snow', BLACK_ICE: 'traffic', RAIN: 'rain', HIGH_TEMPERATURES: 'heat', WIND_SEA: 'sea-wind',
  ICE_ACCRETION: 'icing', LOW_SEA_LEVEL: 'lowsea', HIGH_SEALEVEL: 'sealevel', WATER_SHORTAGE: 'drought', HIGH_FLOW: 'flood', FLOODING: 'flood', FIRE: 'fire',
};
export const normalizeSweden = (list) => list.flatMap(({ event, warningAreas }) => (warningAreas || []).flatMap((a) => {
  const level = LEVEL_OF[a.warningLevel?.code];
  const outline = outlineOf(a.area);
  if (level == null || !outline) return [];
  // What happens comes first in the list, then what it does.
  const said = (a.descriptions || []).slice(0, 2).map((d) => text(d.text?.en) || text(d.text?.sv)).filter(Boolean);
  const places = (a.affectedAreas || []).map((x) => text(x.sv)).filter(Boolean);
  return [{
    id: `smhi|${a.id}|${a.warningLevel.code}`, kind: SWEDEN_KINDS[event?.code] || 'other', level, name: text(event?.en), regions: [], outline,
    area: `${places.length && places.length < 4 ? places.join(', ') : text(a.areaName?.sv)}, Sweden`, text: said.join(' '),
    from: Date.parse(a.approximateStart) || null, until: Date.parse(a.approximateEnd) || null, sent: Date.parse(a.published) || null,
    source: 'SMHI, Sweden', url: 'https://www.smhi.se/en/weather/warnings-and-forecasts/warnings', official: true,
  }];
}));

/** Roughly Finland, Sweden and Norway with their waters. Estonia, Denmark and Russia are outside. */
const COVERED = { type: 'Polygon', coordinates: [[
  [27.3, 60.0], [25, 59.78], [23.2, 59.55], [21.2, 59.0], [20, 58], [18.6, 56.4], [15.5, 55.5], [14.4, 55.2], [12.85, 55.25], [12.82, 55.75], [12.55, 56.08], [11.6, 57], [10.8, 57.85], [9, 57.6], [6, 57.4],
  [3.5, 58.5], [3, 62], [9, 67], [18, 71.3], [28, 71.8], [31.6, 70.9], [31.2, 69.85], [30.2, 69.55], [29.3, 69.2], [28.95, 69.05], [28.55, 68.92], [28.9, 68.9], [28.85, 68.65], [28.6, 68.2], [28.9, 68.25],
  [29.45, 68.1], [30.1, 67.7], [30.05, 67.43], [29.2, 66.95], [30.2, 66.1], [30.12, 65.9], [30.2, 65.75], [30.2, 65.64], [29.9, 65.6], [29.95, 65.1], [30.15, 64.8], [30.2, 64.6], [30.65, 64.25], [30.62, 64.05],
  [30.35, 63.8], [30.6, 63.7], [31.32, 63.27], [31.7, 62.95], [31.3, 62.3], [29.9, 61.5], [29.85, 61.45], [29.5, 61.4], [29.35, 61.31], [29.29, 61.25], [29.05, 61.17], [28.97, 61.13], [28.82, 61.06], [28.74, 60.95], [27.9, 60.55], [27.3, 60.0],
]] };
export const isCovered = (point) => insideZone(point, COVERED);
/** The parts that must have been read before anybody may say that there are no warnings here. */
export const partsFor = ({ lat, lon }) => [
  'weather', 'floods',
  (lon < 19.6 || (lat > 63.2 && lon < 21.3) || (lat > 65 && lon < 24.3)) && 'sweden',
  (lat > 68.3 || (lon < 17 && lat > 57)) && 'norway',
].filter(Boolean);
