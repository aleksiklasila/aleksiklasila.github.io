// Reads drone zone files the user imports: plain GeoJSON or ED-269 (the EU format for UAS zones).
import { distance as apart, nearestOnSegment } from './util.js';

function circleRing([lon, lat], radius, steps = 64) {
  const dLat = radius / 111320;
  const dLon = dLat / Math.cos(lat * Math.PI / 180);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((i % steps) / steps) * 2 * Math.PI;
    return [lon + dLon * Math.sin(angle), lat + dLat * Math.cos(angle)];
  });
}

const HIGHEST = 120; // metres: as high as one may fly without a permit
const METRES = { M: 1, FT: 0.3048 };
/** From how high up a zone matters. Heights above the sea are not known above the ground, so those count from the ground up. */
const startOf = (value, unit, reference) => (value > 0 && !/MSL/i.test(reference || '') ? value * (METRES[String(unit || 'M').toUpperCase()] || 1) : 0);
/** What the codes of ED-269 and ED-318 mean for somebody without a permit. */
const kindOf = (restriction) => { const code = String(restriction).toUpperCase(); return /PROHIB/.test(code) ? 'forbidden' : /^NO_RESTRICTION/.test(code) ? 'free' : /AUTHORI/.test(code) ? 'permit' : /CONDITION/.test(code) ? 'conditions' : 'other'; };
export const KIND_TEXT = { forbidden: 'Drones are forbidden', permit: 'Only with permission', conditions: 'Only on conditions', free: 'No restriction', other: 'A restriction' };

const limitText = (value, unit, reference) => (value == null ? null : `${value} ${(unit || 'm').toLowerCase()}${reference ? ` ${reference}` : ''}`);

function fromEd269(feature) {
  return (feature.geometry || []).flatMap((part) => {
    const shape = part.horizontalProjection;
    let coordinates = null;
    if (shape?.type === 'Polygon') coordinates = shape.coordinates;
    if (shape?.type === 'Circle' && Array.isArray(shape.center) && shape.radius > 0) coordinates = [circleRing(shape.center, shape.radius)];
    if (!coordinates) return [];
    const unit = part.uomDimensions;
    return [{
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates },
      properties: {
        name: String(feature.name || feature.identifier || 'Unnamed zone'),
        restriction: String(feature.restriction || 'not stated'),
        kind: kindOf(feature.restriction),
        start: startOf(part.lowerLimit, unit, part.lowerVerticalReference),
        lower: limitText(part.lowerLimit, unit, part.lowerVerticalReference),
        upper: limitText(part.upperLimit, unit, part.upperVerticalReference),
        message: feature.message ? String(feature.message) : null,
      },
    }];
  });
}

function fromGeoJson(feature) {
  if (!['Polygon', 'MultiPolygon'].includes(feature?.geometry?.type)) return [];
  const p = feature.properties || {};
  return [{
    type: 'Feature',
    geometry: feature.geometry,
    properties: {
      name: String(p.name || p.identifier || p.id || feature.id || 'Unnamed zone'),
      restriction: String(p.restriction || p.type || 'not stated'),
      kind: kindOf(p.restriction || p.type),
      start: startOf(p.lowerLimit, p.uomDimensions, p.lowerVerticalReference),
      lower: p.lower != null ? String(p.lower) : limitText(p.lowerLimit, p.uomDimensions, p.lowerVerticalReference),
      upper: p.upper != null ? String(p.upper) : limitText(p.upperLimit, p.uomDimensions, p.upperVerticalReference),
      message: p.message ? String(p.message) : null,
    },
  }];
}

const isPosition = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
const position = ([lon, lat]) => ({ lat, lon });
const rings = (geometry) => (geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat());

/** Parsed file content -> GeoJSON polygon features. Throws when there is nothing usable in it. */
export function parseZones(data) {
  // Some publishers wrap the feature list in one more object.
  const list = [data?.features, data?.UASZoneList, data?.zones].find(Array.isArray);
  if (!list) throw new Error('this is not a GeoJSON or ED-269 zone file');
  const zones = list
    .flatMap((f) => (Array.isArray(f?.geometry) ? fromEd269(f) : fromGeoJson(f)))
    .filter((f) => Array.isArray(f.geometry.coordinates) && rings(f.geometry).length > 0
      && rings(f.geometry).every((ring) => Array.isArray(ring) && ring.length >= 4 && ring.every(isPosition)));
  if (!zones.length) throw new Error('the file has no zones with an outline');
  return zones;
}

function insideRing({ lat, lon }, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function insideZone(point, geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(([outer, ...holes]) => insideRing(point, outer) && !holes.some((hole) => insideRing(point, hole)));
}

/** Metres from the point to the nearest edge of an outline, 0 inside it. */
export function distanceToOutline(point, geometry) {
  if (insideZone(point, geometry)) return 0;
  let nearest = Infinity;
  for (const ring of rings(geometry)) {
    for (let i = 1; i < ring.length; i++) nearest = Math.min(nearest, nearestOnSegment(point, position(ring[i - 1]), position(ring[i])).distance);
  }
  return nearest;
}

/** The corner of an outline that is the nearest: a place to put a card. */
export const nearestOn = (point, geometry) => rings(geometry).flat().map(position).reduce((a, b) => (apart(point, b) < apart(point, a) ? b : a));

/** Zones that touch the circle, nearest first; distance 0 means the centre is inside. */
export function zonesInArea(zones, center, radius) {
  return zones
    .map((zone) => ({ ...zone.properties, geometry: zone.geometry, distance: distanceToOutline(center, zone.geometry) }))
    .filter((zone) => zone.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
}

/** The saved copy of the official zones of Finland (tools/update-zones.mjs) as features, with those of today only. today: "2026-12-30" */
export function readOfficial({ edition, texts, zones }, today) {
  const height = (limit) => limit && limitText(limit[0], limit[1], { AGL: 'above the ground', AMSL: 'above the sea' }[limit[2]]);
  return zones.filter(({ from, until }) => (!from || from <= today) && (!until || until >= today)).map((zone) => ({
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: zone.rings },
    properties: { name: zone.name, kind: zone.kind, restriction: KIND_TEXT[zone.kind], start: zone.lower ? startOf(...zone.lower) : 0, lower: height(zone.lower), upper: height(zone.upper), message: texts[zone.text] ?? null, official: edition },
  }));
}

export const zoneHeights = ({ lower, upper }) => (!lower && !upper ? 'At any height' : !lower ? `From the ground to ${upper}` : `From ${lower} ${upper ? `to ${upper}` : 'up'}`);
const NEXT_TO = 1000; // metres: a drone is soon there
/**
 * May one fly here without a permit? zones: from zonesInArea. -> {level: 0 yes, 1 with care, 2 no, title, detail, zone}
 * formatDistance(m) names a distance.
 */
export function zoneVerdict(zones, formatDistance) {
  const strict = zones.filter((zone) => zone.kind !== 'free' && zone.start < HIGHEST);
  const here = strict.filter((zone) => zone.distance === 0).sort((a, b) => (b.kind === 'forbidden') - (a.kind === 'forbidden') || a.start - b.start);
  const others = here.length > 1 ? `, and ${here.length - 1} more` : '';
  const ground = here.find((zone) => zone.start === 0);
  if (ground) return { level: 2, title: { forbidden: 'Drones are forbidden here', permit: 'Permission needed here', conditions: 'Conditions apply here' }[ground.kind] || 'A drone zone covers this spot', detail: `${ground.name}${others}`, zone: ground };
  if (here.length) {
    const lowest = here.reduce((a, b) => (b.start < a.start ? b : a));
    return { level: 1, title: `Stay below ${Math.floor(lowest.start)} m here`, detail: `higher up ${lowest.kind === 'forbidden' ? 'drones are forbidden' : 'needs permission'}: ${lowest.name}`, zone: lowest };
  }
  const [next] = strict.filter((zone) => zone.distance <= NEXT_TO && zone.start === 0);
  if (next) return { level: 1, title: `A drone zone begins ${formatDistance(next.distance)} away`, detail: `${KIND_TEXT[next.kind].toLowerCase()}: ${next.name}`, zone: next };
  return { level: 0, title: `No drone zone here up to ${HIGHEST} m`, detail: '', zone: null };
}
