// Where each kind of data exists. Sections that cannot say anything about an area are left out there, and one line at the
// end of the tab names them, so that nobody mistakes a missing section for good news.
import { distanceToOutline } from './zones.js';

/** Finland with its waters, drawn by hand a little outside the border: [lat, lon]. Tallinn and Haparanda's inland are out. */
const FINLAND = { type: 'Polygon', coordinates: [[
  [60.5, 19.0], [59.7, 19.6], [59.6, 21.2], [59.65, 23.2], [59.78, 24.8], [59.95, 26.4], [60.2, 27.6], [60.55, 27.95], [60.85, 28.5], [61.2, 29.2], [61.6, 30], [62.2, 31], [62.9, 31.65],
  [63.4, 31.3], [63.8, 30.4], [64.3, 30.6], [64.8, 30], [65.6, 30], [66.2, 30.1], [66.9, 29.3], [67.7, 30.1], [68.1, 28.8], [68.6, 28.7], [69, 29], [69.4, 29.4], [69.75, 29.2], [70.15, 28], [69.95, 26.6],
  [69.6, 25.7], [69, 25.7], [68.6, 24.9], [68.7, 23.6], [69.05, 22.2], [69.35, 21.4], [69.1, 20.5], [68.5, 22], [68.1, 23.2], [67.5, 23.4], [66.8, 23.8], [66.2, 23.7], [65.75, 24.1], [65.2, 23.4],
  [64, 21.3], [63.3, 20.3], [62, 19.6], [60.5, 19],
].map(([lat, lon]) => [lon, lat])] };

const box = (south, north, west, east) => ({ lat, lon }) => lat > south && lat < north && lon > west && lon < east;
const nearFinland = (point, metres) => distanceToOutline(point, FINLAND) <= metres;

/** `covers({lat, lon}, radius)`: whether an area of that size reaches into it. */
export const REGIONS = {
  oulu: { name: 'around Oulu', covers: box(64.6, 65.25, 24.6, 26.5) },
  sports: { name: 'in the Helsinki region', covers: box(59.9, 60.5, 23.8, 25.5) },
  events: { name: 'in the Helsinki region', covers: box(59.9, 60.7, 24, 25.7) },
  finland: { name: 'in Finland', covers: (point, radius) => nearFinland(point, radius) },
  // Stations are looked for within 100 km.
  stations: { name: 'in Finland', covers: (point, radius) => nearFinland(point, Math.max(radius, 100000)) },
  baltic: { name: 'in Finland and on the northern Baltic Sea', covers: box(57, 70.2, 16, 32) },
  sea: { name: 'on the Nordic coasts', covers: box(53.5, 72, -1, 33) },
  lightning: { name: 'in northern Europe', covers: box(54, 72, 3, 36) },
};

/** Section -> its region. A section that is not here works everywhere, or says itself what is missing. */
const SECTIONS = {
  residents: 'finland', accidents: 'finland', heritage: 'finland', boating: 'finland', roadcond: 'finland', traffic: 'finland', signs: 'finland', flow: 'finland', cameras: 'finland', maintenance: 'finland', transit: 'baltic', garages: 'oulu',
  measured: 'stations', lakes: 'stations', sea: 'sea', power: 'finland', radiation: 'finland', lightning: 'lightning', sports: 'finland', imagery: 'finland',
};
/** Layers that are not named like their section. */
const LAYERS = { stations: 'stations', ice: 'stations', trains: 'finland', ships: 'baltic', paths: 'oulu', radar: 'finland', rainDay: 'finland', reserves: 'finland', chart: 'finland', trails: 'finland' };
/** Sources that only their section shows. */
const SOURCES = { lights: 'oulu', events: 'events', happenings: 'finland', paths: 'oulu', trains: 'baltic', ships: 'baltic', levels: 'stations', ice: 'stations', prices: 'finland' };

const regionOf = (key, kind) => REGIONS[(kind && kind[key]) || SECTIONS[key]];
export const hasSection = (key, center, radius = 0) => regionOf(key)?.covers(center, radius) ?? true;
export const hasLayer = (key, center, radius = 0) => regionOf(key, LAYERS)?.covers(center, radius) ?? true;
export const hasSource = (key, center, radius = 0) => regionOf(key, SOURCES)?.covers(center, radius) ?? true;
/** 'in Finland' */
export const whereSection = (key) => regionOf(key)?.name || 'everywhere';
export const whereLayer = (key) => regionOf(key, LAYERS)?.name || 'everywhere';

/** Titles that say little without their tab around them. */
const PLAIN = { measured: 'weather stations', sea: 'sea level, waves and water temperature', lakes: 'lake ice and water levels' };
const plain = ([key, title]) => PLAIN[key] || title[0].toLowerCase() + title.slice(1);

/** sections: [[key, title]] -> 'Known only in Finland: road conditions, road cameras. Only around Oulu: free parking spaces.' or ''. */
export function missingText(sections, center, radius) {
  const groups = Map.groupBy(sections.filter(([key, title]) => title && !hasSection(key, center, radius)), ([key]) => whereSection(key));
  return [...groups].map(([where, list], i) => `${i ? 'Only' : 'Known only'} ${where}: ${list.map(plain).join(', ')}.`).join(' ');
}

/** What few places have. [tab, section, link, what it tells] */
const EXTRAS = {
  oulu: [
    ['roads', 'garages', 'Free parking spaces', 'how full the garages are now'],
    ['roads', 'cameras', 'Street cameras', 'the city’s own, among the road cameras'],
    ['roads', 'maintenance', 'Maintained paths', 'when walkways and cycleways were last worked on'],
    ['roads', 'traffic', 'Closed streets and paths', 'the city’s own notices, also on the way in Directions'],
    ['weather', 'measured', 'Cycleway weather', 'surface temperature and snow on three main cycleways'],
  ],
  sports: [['places', 'sports', 'Ski tracks, rinks and water', 'which are in use, and how warm the water is']],
  events: [['news', 'events', 'City events', 'the cities’ own events, day by day']],
};
export const extrasHere = (center, radius = 0) => Object.entries(EXTRAS).filter(([region]) => REGIONS[region].covers(center, radius)).flatMap(([, list]) => list);

/** For the overview of what is known where: [place, what]. */
export const EVERYWHERE = [
  ['Helsinki region', 'which ski tracks and rinks are in use and how warm the water is, city events day by day'],
  ['Oulu region', 'free parking spaces, street cameras, closed streets and paths, weather on the cycleways, maintained walkways and cycleways'],
  ['18 Finnish cities, Oulu included', 'announced changes to buses and trams'],
  ['Finland', 'ski tracks, rinks and swimming places, road cameras, conditions, closures, electronic signs and speeds, ploughs, trains, weather stations, lake ice, water levels, radiation, electricity prices, free car chargers, population, road accidents, ancient sites, nature reserves, nautical charts and boating warnings, festivals, races and markets'],
  ['Finland, Sweden, Norway', 'official weather warnings'],
  ['Germany and Austria', 'official weather warnings, in Austria for single places'],
  ['Northern Europe', 'lightning, and a forecast of waves and sea temperature'],
  ['Worldwide', 'forecast, air quality, places, directions, news, radio, satellite pictures, earthquakes, and departures and shared bikes where they are open data'],
];
