// How the traffic runs at the traffic lights in and around Oulu: how long one waits on each way to them, and whether the
// city calls it heavier than normal (oulunliikenne.fi, CC BY 4.0). The city knows the lights only by codes, so the names
// of the streets are saved in data/oulu-lights.json; tools/update-lights.mjs makes it.
import { isMuch } from './roads-now.js';
import { askOulu, hasOulu } from './oulu.js';
import { direction, distance, fetchJson, validPoint } from './util.js';

const FIELDS = 'properties{id type name measuredTime trafficFlow giveWayDelay maxWaitCycles}';
const STALE = 30 * 60000; // some lights have not reported in years
const NONSENSE = 900; // seconds; one detector says 8 hours
const LEVELS = { TRAFFIC_FLOW_NORMAL: 0, TRAFFIC_HEAVIER_THAN_NORMAL: 1, TRAFFIC_MUCH_HEAVIER_THAN_NORMAL: 2 };
const UNNAMED = 'Traffic lights';
export const LIGHT_WORDS = ['Normal', 'Heavier than normal', 'Much heavier than normal'];
export const LIGHT_COLORS = ['#22c55e', '#facc15', '#ef4444'];

/** GeoJSON -> the points of the way to a light; it ends at the light. */
const lineOf = (geometry) => (geometry?.coordinates || []).flat().filter((spot) => Array.isArray(spot) && validPoint(spot[1], spot[0])).map(([lon, lat]) => ({ lat, lon }));

/** Where somebody comes from: the way is looked at up to 150 m before the light. */
function comingFrom(line) {
  const end = line.at(-1);
  const start = line.findLast((spot) => distance(spot, end) > 150) || line[0];
  return direction(end, start);
}

/** features: with `properties`; shapes: Map of id -> line; names: {id: [street or null, street it meets]} -> [{id, name, from, line, lat, lon, wait in seconds, again, level, time}] */
export function normalizeLights(features, shapes, names = {}, now = Date.now()) {
  const seen = new Set();
  return features.flatMap(({ properties: p }) => {
    const line = shapes.get(p.id);
    if (p.type !== 'TpmKpi' || !(line?.length > 1) || seen.has(p.id) || !Object.hasOwn(LEVELS, p.trafficFlow)) return [];
    if (!(now - Date.parse(p.measuredTime) < STALE) || !(p.giveWayDelay >= 0 && p.giveWayDelay < NONSENSE)) return [];
    seen.add(p.id);
    const [street, cross] = names[p.id] || [];
    const { lat, lon } = line.at(-1);
    return [{
      id: p.id, name: street ? `${street}${cross ? ` at ${cross}` : ''}` : cross ? `Lights on ${cross}` : UNNAMED, from: comingFrom(line),
      line, lat, lon, wait: Math.round(p.giveWayDelay), again: p.maxWaitCycles > 0, level: LEVELS[p.trafficFlow], time: p.measuredTime,
    }];
  });
}

const shapes = new Map(); // the ways do not change, so they are asked for once
let names;
/** Null outside the Oulu region. */
export async function fetchLights(center, signal) {
  if (!hasOulu(center)) return null;
  // Without the names it still says where and how long.
  names ??= fetchJson(new URL('../data/oulu-lights.json', import.meta.url).href).then(({ lights }) => lights).catch(() => { names = null; return {}; });
  const ask = async (geometry) => (await askOulu(`{trafficFluencyFeatureCollection{features{${geometry}${FIELDS}}}}`, { signal })).trafficFluencyFeatureCollection?.features || [];
  const [features, known] = await Promise.all([ask(shapes.size ? '' : 'geometry '), names]);
  for (const { geometry, properties } of features) if (geometry && properties.id && !shapes.has(properties.id)) shapes.set(properties.id, lineOf(geometry));
  return normalizeLights(features, shapes, known);
}

/** The worst first, then the longest wait. */
export const sortLights = (lights) => [...lights].sort((a, b) => b.level - a.level || b.wait - a.wait);
/** "wait about 83 s, some for a second green" */
export function waitText({ wait, again }) {
  const tens = Math.round(wait / 10) * 10;
  const long = [`${Math.floor(tens / 60)} min`, tens % 60 && `${tens % 60} s`].filter(Boolean).join(' ');
  return `wait about ${wait < 90 ? `${wait} s` : long}${again ? ', some for more than one green' : ''}`;
}
/** {level, text}, or null without lights. */
export function lightsText(lights) {
  if (!lights?.length) return null;
  const worst = sortLights(lights).find((one) => one.level > 0 && one.name !== UNNAMED);
  const heavy = lights.filter((one) => one.level > 0).length;
  if (heavy && !isMuch(heavy, lights.length)) return { level: 0, text: `Normal at most traffic lights, heavier on ${heavy} of ${lights.length} ways to them` };
  return heavy ? { level: 1, text: `Heavier than normal on ${heavy} ${heavy === 1 ? 'way' : 'ways'} to traffic lights${worst ? `, the most ${worst.name.startsWith('Lights') ? worst.name.replace('Lights ', '') : `on ${worst.name}`}` : ''}` } : { level: 0, quiet: true, text: `Normal at the city’s traffic lights` };
}

/** Those of the lights that a way goes through, the way they are measured: [{...light, at}], one for each crossing. line: from lineOf() in js/drive.js */
export function lightsOnWay(line, lights) {
  const passed = lights.flatMap((light) => {
    const end = line.nearest(light, 30);
    const before = light.line.findLast((spot) => distance(spot, light) > 40) || light.line[0];
    const start = end && line.nearest(before, 30);
    return start && start.at < end.at && end.at - start.at < 2 * distance(before, light) + 100 ? [{ ...light, at: end.at }] : [];
  }).sort((a, b) => a.at - b.at);
  // The lanes for turning are measured on their own, and which one a way takes is not known: the longest wait counts.
  return passed.reduce((kept, light) => {
    const last = kept.at(-1);
    if (!last || light.at - last.at > 60) return [...kept, light];
    return light.wait > last.wait ? [...kept.slice(0, -1), light] : kept;
  }, []);
}
/** Of the lights on a way. */
export function waitsText(lights) {
  const wait = lights.reduce((sum, one) => sum + one.wait, 0);
  return `${lights.length === 1 ? 'One traffic light' : `${lights.length} traffic lights`} on the way in Oulu, now up to about ${wait < 90 ? `${wait} s` : `${Math.round(wait / 60)} min`} of waiting${lights.length === 1 ? '' : ' in all'}.`;
}
