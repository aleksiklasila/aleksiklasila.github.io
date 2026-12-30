// Everything the user has collected, as one file: to move it to another device or keep it safe.
import { cleanIds, cleanRides } from './kept.js';
import { ACTIVITIES, RADII_KM } from './config.js';
import { cleanSets } from './layer-sets.js';
import { cleanNote } from './log.js';
import { decodeRoute, encodeRoute } from './route.js';
import { MOST_ROUTES, openRoute, packRoute } from './saved-routes.js';
import { cleanSettings } from './settings.js';
import { packTrack, unpackTrack } from './tracks.js';
import { validPoint } from './util.js';

const APP = 'area-research-map';

export const writeBackup = ({ saved, notes, route, tracks = [], home = null, keptCameras = [], keptRides = [], keptRoads = [], layerSets = [], myRoutes = [], settings = {} }) => JSON.stringify({
  app: APP, version: 1, time: new Date().toISOString(), saved, notes,
  route: route.points.length > 1 ? { name: route.name, path: encodeRoute(route.points) } : null,
  tracks: tracks.map(packTrack), home, keptCameras, keptRides, keptRoads, layerSets, myRoutes: myRoutes.map(packRoute), settings,
}, null, 1);

export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('it is not a JSON file');
  }
  if (data?.app !== APP) throw new Error('it was not exported from this map');
  const list = (value) => (Array.isArray(value) ? value : []);
  return {
    saved: list(data.saved).filter((a) => a && typeof a.name === 'string' && validPoint(a.lat, a.lon) && RADII_KM.includes(a.radius / 1000))
      .map((a) => ({ name: a.name.slice(0, 60), lat: a.lat, lon: a.lon, radius: a.radius, activity: Object.hasOwn(ACTIVITIES, a.activity) ? a.activity : 'general' })),
    home: validPoint(data.home?.lat, data.home?.lon) ? { lat: data.home.lat, lon: data.home.lon, name: 'Home' } : null,
    keptCameras: cleanIds(data.keptCameras), keptRides: cleanRides(data.keptRides), keptRoads: cleanIds(data.keptRoads), layerSets: cleanSets(data.layerSets),
    notes: list(data.notes).map(cleanNote).filter(Boolean),
    route: { points: decodeRoute(String(data.route?.path || '')), name: typeof data.route?.name === 'string' ? data.route.name.slice(0, 80) : null },
    myRoutes: list(data.myRoutes).map(openRoute).filter(Boolean).slice(0, MOST_ROUTES),
    settings: cleanSettings(data.settings),
    tracks: list(data.tracks).map(unpackTrack).filter(Boolean),
  };
}
