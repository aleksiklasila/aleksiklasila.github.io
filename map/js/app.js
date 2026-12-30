// Ties state, sources, map layers and the panel together.
import { createBackButton } from './back.js';
import { createCard } from './card.js';
import { createReveal } from './reveal.js';
import { fetchReserves } from './reserves.js';
import { HARM_TEXT, fetchAccidents, ofAccidents, fetchRouteAccidents } from './accidents.js';
import { fetchPeople } from './people.js';
import { loadSheets } from './charts.js';
import { fetchBoating } from './boating.js';
import { HERITAGE, fetchHeritage, fetchRouteHeritage, ofHeritage } from './heritage.js';
import { asksSpot, fetchSpotWarnings, fetchAway, joinSpot, plansAway } from './spot-warnings.js';
import { hasLayer, hasSection, hasSource, whereLayer, whereSection } from './coverage.js';
import { fetchCityCameras, fetchGarages, hasOulu } from './oulu.js';
import { closedAhead, fetchStreetWorks, goAround, isClosed, shutWays, worksOnWay } from './street-works.js';
import { SPORTS, fetchSports, hasSports, isOn } from './sports.js';
import { fetchFacilities } from './facilities.js';
import { locationProblem } from './position.js';
import { createRetries, isPartial, lost } from './retry.js';
import { findTowns, loadTowns, townAt, townNamed } from './towns.js';
import { ACTIVITIES, BASEMAPS, DATA_OVERLAYS, DEFAULT_AREA, DEFAULT_LAYERS, DEFAULT_SPEED, FEATURE_WORDS, LAYER_WORDS, LEGENDS, NOTE_KINDS, OSM, PLACE_CATEGORIES, RADII_KM, START_CITIES, STATION_METRICS, STEEP_STEPS, TILE_OVERLAYS, PLACE_WORDS, NEARBY, SHORTCUTS, placeKind, placeName, trailsFor } from './config.js';
import { fetchAir, fetchSea, fetchSeaForecast } from './air.js';
import { readBackup, writeBackup } from './backup.js';
import { changeTo, cleanSets, createLayerSets, isShown, readySets, withSet } from './layer-sets.js';
import { freeName, openRoute, packRoute, replaceRoute, withRoute } from './saved-routes.js';
import { createCameraViewer, measuredAt, shortReading } from './camera.js';
import { createMapFileLayer, zonePopup, notePin, assignColors, createAirfieldLayer, createAllLinesLayer, createAreaLayer, createArticleLayer, createBasemap, createCameraLayer, createFollowLayer, createImageryLayer, createLabelLayer, createLightningLayer, radiationLabels, rescuePopup, createLoopLayer, createMeasureLayer, createMovingLayer, createNotesLayer, createPlacesLayer, createRoadLayer, createRouteLayer, createSceneLayer, createTeamLayer, createMilitaryLayer, createTileOverlay, createTrackLayer, createTripLayer, createWarningLayer, createTrafficLayer, createZoneLayer, airfieldPopup, airPopup, createRunLayer, eventPopup, flowLabels, flowPopup, lakePopup, radiationPopup, runEndPopup, runPopup, seaPopup, stationPopup, strokePopup, outlineNotice, trafficPopup, placeActions, placePopup, gridLabels, iceLabels, maintenancePopup, noticePopup, shipPopup, stopPopup, stationLabels, streetPopup, createLightLayer, rentalPopup, signPopup, signTitle, trainPopup, windLabels, sportPopup, createPathLayer, garagePopup, heritagePopup, boatingPopup, accidentPopup, accidentsPopup } from './layers.js';
import { LEVELS, atPlaces, extreme, fetchWarnings, headline, joinAlerts, loadRegions, ownAlerts, placeAlerts, quietChecks, regionLevels, routePlace, smokeText, sortAlerts, unread as unreadParts, when } from './alerts.js';
import { fetchFinland, languagesRead, setLanguagesRead } from './headlines.js';
import { fetchMilitary, fetchSecurity } from './security.js';
import { createPopup } from './popup.js';
import { createGestures, isSecond } from './gestures.js';
import { createSteps } from './steps.js';
import { createTextPinch } from './pinch.js';
import { SETTINGS, createSettings } from './settings.js';
import { HALF, TABS, createSheet } from './sheet.js';
import { fetchPrices } from './power.js';
import { createWatch } from './watch.js';
import { createEmergency } from './emergency.js';
import { addressAt, doseIsOld, fetchLightning, fetchQuakes, fetchRadiation, fetchRescue, NEAR_RADIATION, officialPages, RESCUE_KINDS } from './safety.js';
import { FILTERS, passes, payThen, sortKey, switchFilter } from './facts.js';
import { ON_THE_WAY, SHORT, addDetours, bestStops, findStops, passing, stopsToKeep } from './on-the-way.js';
import { addressFirst, fetchNamed, fetchSpot, nameAsker, nearOrWorld } from './names.js';
import { TOWN_REACH, fetchKindHere, fetchKindIn, fetchServices, isService } from './services.js';
import { lastOne, nightEnd, tripEvent } from './home.js';
import { fetchAloft } from './aloft.js';
import { canKeep, cleanIds, cleanRides, rideKey, ridesHere, toggleRide } from './kept.js';
import { fetchNowcast } from './nowcast.js';
import { calendarFile } from './trip-plan.js';
import { bestParking, findParking } from './parking.js';
import { fetchCharging, toPlace } from './charging.js';
import { createAnswers, examplesFor, questionsNow, wordsFor } from './answers.js';
import { exactFirst, findFeatures, findThings, isNamed } from './find.js';
import { REACH, evidence, neededFor, unmeasured } from './evidence.js';
import { fetchIce, fetchLevels } from './lakes.js';
import { fetchDepartures, fetchFromStops, fetchWiderRides, fetchRun, fetchStopDepartures, fetchStops, fetchLater, laterOf } from './transit.js';
import { fetchRentals, takeable } from './rentals.js';
import { tripFromOpenStop } from './open-stop.js';
import { fetchBusNotices, hasClosedStop, noticesAlong, noticesAtStop, noticesOfRide } from './transit-notices.js';
import { fetchLights } from './lights.js';
import { fetchSigns, signBadge } from './road-signs.js';
import { allNotices, alongDrive, driveAlerts, drivesInFinland, fetchDrive, lineOf as wayOf } from './drive.js';
import { fetchTrainRides } from './trains.js';
import { fetchFlow, fetchMaintenance, fetchRoads, fetchShips, fetchTrain, fetchTrains } from './live.js';
import { MAX_TEXT, cleanNote, newId } from './log.js';
import { KINDS, REACHES, addDays, addMonths, chosenOnes, comingNear, dayStart, fromCity, isLong, monthStart, normalizeTickets, readCalendarFile, readHappenings, ticketUrl } from './happenings.js';
import { keepClear } from './crowd.js';
import { lackOf, createSwitches, factOf, keepUsed, shortName } from './switches.js';
import { whenText } from './happenings-panel.js';
import { fetchArticles, fetchEvents, fetchNature, fetchNews, fetchPosts, fetchScenes, fetchStreet } from './media.js';
import { fetchRadio, listenButton } from './radio.js';
import { THICK_EVERY, curveStep } from './contours.js';
import { clearStoredMaps, startOffline } from './offline.js';
import { LAYOUT, NEED_ROUTE, createPanel, sectionsOnMap } from './panel.js';
import { createPlayer } from './player.js';
import { STEPS, createRadar } from './radar.js';
import { cleanStrengths, createStrengths } from './strengths.js';
import { addFix, createMeasure } from './measure.js';
import { createPinKeys } from './pins.js';
import { createCompare, unlikeDate } from './compare.js';
import { MAX_ROUTE, ROUTE_REACH, deletePack, boxOf, lineOf, openPack, packAt, packs, savePack, saveTrail, savedWays } from './packs.js';
import { createPathfinder } from './paths.js';
import { fetchPaths } from './upkeep.js';
import { coordinates, createReport } from './report.js';
import { MAX_GROUND, SURFACES, forecastSpots, readGround } from './journey.js';
import { LOOP_COLORS, createLoopFinder } from './loops.js';
import { createRide } from './ride.js';
import { TRAVEL, fetchTrips, joinTrips, turnsOnRoute } from './directions.js';
import { paintSavedTile } from './saved-map.js';
import { readHeights } from './terrain.js';
import { createFollower, routeUntil } from './follow.js';
import { measureSides } from './side-trips.js';
import { bestOrder, joinRoute, rejoinSpot, routeFrom, sideTrip, spotAt } from './reroute.js';
import { createRecorder, trackDay, trackFacts, trackGpx } from './tracks.js';
import { isCovered, partsFor } from './nordic.js';
import { climb, flatten, mergeStops, notesToGpx, parseGpx, pullStop, routeCircle, routeLength, sampleRoute, simplifyRoute, stopIndexes, toGpx, toStops } from './route.js';
import { drawScene } from './scene.js';
import { noteName, readShare, writeShare } from './share.js';
import { createPages } from './pages.js';
import { createShareDialog } from './share-dialog.js';
import { askMap, fetchAllPlaces, fetchCameras, fetchElevations, fetchForecast, fetchImagery, fetchKp, fetchLipas, fetchObservations, fetchOutdoorIn, fetchPlaces, fetchStations, fetchTemperatures, fetchTraffic, fetchWays, fetchWaysBeside, searchPlace, fetchGround, fetchGridHeights } from './sources.js';
import { createTeamPanel, secretFrom } from './team-panel.js';
import { createTeamwork } from './teamwork.js';
import { noonSun } from './sun.js';
import { boxAround, calendarDayKey, debounce, direction, distance, el, fetchJson, finnishOffset, formatClock, formatDistance, formatTemp, formatTime, formatWind, inFinland, parseCoordinates, store, validPoint, widen, within } from './util.js';
import { parseZones, readOfficial } from './zones.js';
import { countItems, dropFile, freeColor, isMapFile, itemsAround, keepFile, keepList, openFiles, readMapFile } from './map-files.js';

const $ = (id) => document.getElementById(id);
const REFRESH_MS = 5 * 60 * 1000;
const LATE_MS = 8000;
let lastRefresh = Date.now();
const GRIDS = ['grid', 'winds'];

// --- State: the address first, then what was used last, then defaults -----------------------------

function readState() {
  const saved = store.get('state', {});
  const hash = new URLSearchParams(location.hash.slice(1));
  const pick = (key) => hash.get(key) ?? saved[key];
  const oneOf = (value, options, fallback) => (Object.hasOwn(options, value) ? value : fallback);
  const area = parseCoordinates(pick('c') || '') || DEFAULT_AREA;
  const radiusKm = Number(pick('r'));
  const overlays = { ...DATA_OVERLAYS, ...TILE_OVERLAYS };
  const activity = oneOf(pick('a'), ACTIVITIES, 'general');
  const layers = pick('l') == null ? [...DEFAULT_LAYERS, ...ACTIVITIES[activity].overlays] : pick('l').split(',').filter((key) => Object.hasOwn(overlays, key));
  // Once, when the map became calmer: the places that were on for everybody go off. A link from somebody keeps its own.
  if (!store.get('calm', false)) {
    store.set('calm', true);
    if (!hash.has('l') || hash.get('l') === saved.l) layers.splice(0, Infinity, ...layers.filter((key) => key !== 'places'));
  }
  if (!store.get('zonesOff', false)) {
    store.set('zonesOff', true);
    if ((!hash.has('l') || hash.get('l') === saved.l) && !store.get('zones', null)) layers.splice(0, Infinity, ...layers.filter((key) => key !== 'zones'));
  }
  return {
    center: area,
    radius: (RADII_KM.includes(radiusKm) ? radiusKm : 10) * 1000,
    activity,
    base: oneOf(pick('b'), BASEMAPS, 'osm'),
    metric: oneOf(pick('m'), STATION_METRICS, 'air'),
    layers: new Set(layers),
  };
}

/** Those of the roads, and of the city when it is near. */
async function fetchAllCameras() {
  const [roads, city] = await Promise.all([fetchCameras(), hasOulu(app.center) ? fetchCityCameras().catch(() => []) : []]);
  return [...roads, ...city];
}
/** For somebody who comes to the city later. */
async function addCityCameras() {
  const source = app.sources.cameras;
  if (!hasOulu(app.center) || source.state !== 'ready' || source.data.some((camera) => camera.views)) return;
  const city = await fetchCityCameras().catch(() => []);
  if (!city.length || source.data.some((camera) => camera.views)) return;
  source.data = [...source.data, ...city];
  draw.cameras(source.data);
  panel.renderSource('cameras');
}
const NATIONAL = { cameras: fetchAllCameras, observations: fetchObservations, kp: fetchKp, warnings: fetchWarnings };
const LOCAL = {
  forecast: (signal) => fetchForecast(app.center, signal),
  stations: (signal) => fetchStations(inSight, app.center, signal),
  traffic: (signal) => fetchTraffic(app.center, app.radius, signal),
  places: (signal, show) => fetchAllPlaces(app.center, app.radius, signal, show),
};
const SECOND = 1000;
/**
 * Loaded only while its tab is open or its layer is on, and repeated every `every` ms if given.
 * `wide` sources cover all of Finland, so a new area does not need a new request.
 * `alerts` sources can hold something urgent, so they are always read, after everything that is on the screen.
 */
/** Whether an alert that somebody may open now is explained by this source. */
const forAlerts = (key) => (tabOpen('safety') || watch.on) && neededFor(app.watching.alerts).has(key);
const ON_DEMAND = {
  nowcast: { tab: 'weather', every: 300 * SECOND, wanted: () => tabOpen('area'), fetch: (signal) => fetchNowcast(app.center, signal) },
  aloft: { tab: 'drone', every: 3600 * SECOND, wanted: () => app.activity === 'drone', fetch: (signal) => fetchAloft(app.center, signal) },
  imagery: { tab: 'drone', wide: true, fetch: fetchImagery },
  zones: { tab: 'drone', wide: true, wanted: () => app.activity === 'drone', fetch: async () => readOfficial(await fetchJson(new URL('../data/zones.json', import.meta.url).href), new Date().toISOString().slice(0, 10)) },
  changes: { tab: 'roads', every: 300 * SECOND, wanted: () => app.layers.has('stops'), fetch: (signal) => fetchBusNotices(app.center, app.radius, signal) },
  departures: { tab: 'roads', every: 60 * SECOND, fetch: readDepartures },
  widerRides: { every: 60 * SECOND, fetch: (signal) => fetchWiderRides(app.center, signal) },
  trainRides: { every: 60 * SECOND, wanted: () => tabOpen('roads') && panel.isOpen('departures') && inFinland(app.center), fetch: (signal) => fetchTrainRides(app.center, signal) },
  rentals: { tab: 'roads', every: 180 * SECOND, fetch: (signal) => fetchRentals(app.center, app.radius, signal) },
  stops: { fetch: (signal) => fetchStops(app.center, app.radius, signal) },
  flow: { tab: 'roads', every: 300 * SECOND, fetch: (signal) => fetchFlow(inSight, signal) },
  roadcond: { tab: 'roads', wanted: () => inFinland(app.center) && (tabOpen('area') || forAlerts('roadcond')), every: 300 * SECOND, fetch: (signal) => fetchRoads(app.center, app.radius, signal) },
  lights: { tab: 'roads', every: 120 * SECOND, wanted: () => app.layers.has('flow'), fetch: (signal) => fetchLights(app.center, signal) },
  signs: { tab: 'roads', every: 120 * SECOND, wide: true, fetch: fetchSigns },
  garages: { tab: 'roads', every: 120 * SECOND, fetch: (signal) => fetchGarages(app.center, signal) },
  paths: { tab: 'roads', every: 600 * SECOND, wanted: () => tabOpen('area') && app.activity === 'cycling', fetch: (signal) => fetchPaths(app.center, app.radius, signal) },
  maintenance: { tab: 'roads', every: 60 * SECOND, fetch: (signal) => fetchMaintenance(app.center, app.radius, signal) },
  trains: { tab: 'roads', every: 15 * SECOND, wide: true, fetch: fetchTrains },
  boating: { tab: 'roads', every: 1800 * SECOND, fetch: (signal) => fetchBoating(app.center, signal) },
  ships: { tab: 'roads', every: 60 * SECOND, fetch: (signal) => fetchShips(app.center, app.radius, signal) },
  air: { tab: 'weather', every: 1800 * SECOND, fetch: (signal) => fetchAir(app.center, signal) },
  sea: { tab: 'weather', every: 1800 * SECOND, wide: true, fetch: fetchSea },
  seaAhead: { tab: 'weather', every: 3600 * SECOND, fetch: (signal) => fetchSeaForecast(app.center, signal) },
  ice: { tab: 'weather', wide: true, fetch: fetchIce },
  levels: { tab: 'weather', wanted: () => forAlerts('levels'), fetch: (signal) => fetchLevels(app.center, Math.max(app.radius, REACH), signal) },
  rescue: { tab: 'safety', fetch: (signal) => fetchRescue(app.center, app.radius, signal) },
  spot: { alerts: true, every: 300 * SECOND, fetch: (signal) => fetchSpotWarnings(app.center, signal) },
  away: { alerts: true, every: 300 * SECOND, wide: true, fetch: (signal) => fetchAway(awayPlan = plansAway(app.center, otherPlaces()), signal) },
  lightning: { tab: 'safety', alerts: true, every: 300 * SECOND, fetch: (signal) => fetchLightning(app.center, signal) },
  radiation: { tab: 'safety', alerts: true, every: 1200 * SECOND, wide: true, fetch: fetchRadiation },
  quakes: { tab: 'safety', alerts: true, every: 1800 * SECOND, fetch: (signal) => fetchQuakes(app.center, signal) },
  prices: { tab: 'safety', every: 1800 * SECOND, fetch: async (signal) => (inFinland(app.center) ? fetchPrices(signal) : []) },
  security: { tab: 'safety', every: 1800 * SECOND, wide: true, fetch: (signal, show) => fetchSecurity(signal, show) },
  protected: { tab: 'drone', fetch: (signal) => fetchReserves(app.center, app.radius, signal) },
  military: { tab: 'safety', wanted: () => tabOpen('drone'), fetch: (signal) => fetchMilitary(app.center, app.radius, signal) },
  charging: { wanted: () => inFinland(app.center) && (app.kinds().has('charging') || panel.isOpen('charging') && tabOpen('places')), every: 120 * SECOND, fetch: (signal) => fetchCharging(app.center, app.radius, signal) },
  services: { wanted: () => (tabOpen('area') && panel.isOpen('daily')) || [...app.kinds()].some((key) => isService(key) && !(key === 'charging' && app.officialCharging())), fetch: (signal) => fetchServices(app.center, app.radius, signal) },
  residents: { tab: 'area', fetch: (signal) => fetchPeople(app.center, app.radius, signal) },
  accidents: { tab: 'roads', fetch: (signal) => fetchAccidents(app.center, app.radius, signal) },
  heritage: { tab: 'places', fetch: (signal) => fetchHeritage(app.center, app.radius, signal) },
  sports: { tab: 'places', every: 900 * SECOND, wanted: () => tabOpen('area') && ['skiing', 'swimming'].includes(app.activity), fetch: (signal) => (hasSports(app.center) ? fetchSports : fetchFacilities)(app.center, app.radius, signal) },
  articles: { tab: 'places', fetch: (signal) => fetchArticles(app.center, app.radius, signal) },
  news: { tab: 'news', fetch: (signal, show) => fetchNews(app.center, signal, app.sources.places.data?.places.find((place) => place.town)?.town || app.placeName, show) },
  finland: { every: 900 * SECOND, wide: true, wanted: () => tabOpen('area') && inFinland(app.center), fetch: fetchFinland },
  happenings: { tab: 'news', wide: true, wanted: () => tabOpen('area') && inFinland(app.center), fetch: readEventList },
  // The days that were read before stay, so that the month keeps their numbers.
  events: { tab: 'news', fetch: async (signal) => {
    const { items: before = [], days = [] } = app.sources.events.data || {};
    const [first, until] = askedDays || [app.calendar.day, app.calendar.until];
    askedDays = null;
    const found = await fetchEvents(app.center, app.radius, signal, first, until);
    const ids = new Set(found.items.map(({ id }) => id));
    return { ...found, items: [...found.items, ...before.filter(({ id }) => !ids.has(id))], days: [...new Set([...days, ...daysFrom(first, until)])] };
  } },
  tickets: { tab: 'news', fetch: fetchTickets },
  radio: { tab: 'news', fetch: (signal) => fetchRadio(app.center, signal) },
  scenes: { tab: 'news', fetch: (signal) => fetchScenes(app.center, signal) },
  nature: { tab: 'news', fetch: (signal) => fetchNature(app.center, app.radius, signal) },
  street: { tab: 'news', fetch: (signal) => fetchStreet(app.center, app.radius, signal) },
};

// Read before the first saveState(), which rewrites the address and these.
const lastArea = store.get('state', {});
/** What this area was called on the last visit. The place that the page starts with has its own name. */
function nameBefore() {
  const isAt = (place) => place && distance(place, app.center) < 100;
  if (typeof lastArea.n === 'string' && isAt(parseCoordinates(lastArea.c || ''))) return lastArea.n.slice(0, 60);
  return isAt(DEFAULT_AREA) ? DEFAULT_AREA.name : null;
}
const shared = readShare(location.hash);
const sharedLink = location.hash.slice(1);
const invitedTo = secretFrom(location.hash);
// Stays open over reloads. Somebody who follows a link came to see what is in it.
if (!location.hash && !store.get('state', null) && !store.get('welcome', null)) store.set('welcome', 'open');
const savedZones = store.get('zones', null);
function storedRoute() {
  const { points = [], name = null, stops, guide = null, from = null } = store.get('route', null) || {};
  return { points, name, guide, from, stops: toStops(points, stops) };
}
let placeList = { all: [] };
/** The departures around the centre, and those of kept lines that are not among them, from their own stops. */
async function readDepartures(signal) {
  const { center } = app;
  const found = await fetchDepartures(center, app.radius, signal);
  const known = new Set(found.list.map(rideKey));
  const missing = ridesHere(app.keptRides, center).filter((one) => !known.has(rideKey(one)));
  return missing.length ? { ...found, mine: await fetchFromStops([...new Set(missing.map(({ stopId }) => stopId))], center, signal) } : found;
}

let placesWereOn = false; // were the places on the map before somebody looked for one kind
const app = {
  ...readState(),
  sources: Object.fromEntries(Object.keys({ ...NATIONAL, ...LOCAL, ...ON_DEMAND }).map((key) => [key, { state: 'idle', data: null, error: null }])),
  ownZones: savedZones?.zones || [], // from a file somebody opened
  /** Those of the file, and the official ones of Finland unless the file has them. */
  get zones() {
    const official = inFinland(app.center) && !app.ownZones.some(({ geometry }) => { const [lon, lat] = geometry.coordinates.flat(geometry.type === 'Polygon' ? 1 : 2)[0]; return inFinland({ lat, lon }); });
    return official ? [...app.ownZones, ...(app.sources.zones.data || [])] : app.ownZones;
  },
  showZone(zone) {
    if (!app.layers.has('zones')) setLayer('zones', true);
    app.showHere('zone', zone);
  },
  zoneFile: savedZones?.file || null,
  zoneError: null,
  get shownImage() { return imagery.shownId; },
  saved: store.get('saved', []),
  keptCameras: store.get('keptCameras', []), // their numbers, the newest first
  keptRides: cleanRides(store.get('keptRides', [])), // lines from their stops
  layerSets: cleanSets(store.get('layerSets', [])),
  keptRoads: cleanIds(store.get('keptRoads', [])), // ids of forecast sections
  keepRide(ride) {
    app.keptRides = toggleRide(app.keptRides, ride);
    if (!store.set('keptRides', app.keptRides)) flash('This browser does not allow saving.');
    // One from a stop further away is not in the list yet.
    const { list = [], mine } = app.sources.departures.data || {};
    if (app.keptRides.length && ![...list, ...(mine?.list || [])].some((d) => rideKey(d) === rideKey(ride))) app.load('departures');
    panel.render('roadsnow', 'departures');
    // Where the kept ones stand.
    document.querySelector('.next-rides')?.scrollTo({ left: 0 });
  },
  keepRoad({ id }) {
    app.keptRoads = app.keptRoads.includes(id) ? app.keptRoads.filter((other) => other !== id) : [id, ...app.keptRoads];
    if (!store.set('keptRoads', app.keptRoads)) flash('This browser does not allow saving.');
    panel.render('glance', 'roadsnow', 'roadcond');
  },
  calendar: { month: calendarDayKey(Date.now()).slice(0, 7), day: null, until: null, kind: '', reach: Object.hasOwn(REACHES, store.get('reach', '')) ? store.get('reach', '') : 'far' },
  calendars: store.get('calendars', []), ticketKey: store.get('ticketKey', ''),
  weatherIn, placesIn, kindHere, eventsIn, goToWeather, goToSection, goToServices, happeningsNear, nextHappening, hasDays, chooseCalendar, showHappening, importCalendar, removeCalendar, setTicketKey,
  comparison: { state: 'idle', forecasts: [] },
  sideBySide: { state: 'idle' },
  mapFiles: [], mapFileError: null,
  notes: store.get('notes', []).map(cleanNote).filter(Boolean),
  mmlKey: store.get('mmlKey', ''),
  linkNotes: shared.notes, receivedPlan: shared.plan, receivedLink: shared.plan && sharedLink,
  scene: { id: null, loading: null, error: null },
  posts: noPosts(),
  loadPosts,
  placeName: null,
  /** Whether newer data has had its time to come since the last refresh. */
  isLate: () => Date.now() - lastRefresh > LATE_MS || navigator.onLine === false,
  follow: store.get('follow', true),
  route: { points: [], stops: [], name: null, drawing: false, error: null, elevation: { state: 'idle' }, ground: { state: 'idle' }, works: { state: 'idle' }, risks: { state: 'idle' }, past: { state: 'idle' }, ahead: { state: 'idle' }, start: null, ...storedRoute() },
  /** On a first visit: 'open' asks where, 'what' asks what for, 'done' for good. */
  welcomeStep: store.get('welcome', null),
  isNew: false, // in the first visit, until an activity is chosen
  welcome(step) {
    app.welcomeStep = step;
    store.set('welcome', step);
    panel.welcome();
  },
  startAt: (city) => setArea(city, app.radius, city.name),
  chooseActivity: setActivity,
  /** The area around the visitor. Says in a word when that did not work, or tells `failed` why. */
  async locate(failed = flash) {
    try { setArea(await whereAmI({ enableHighAccuracy: false })); } catch (error) { failed(`${error.message} You can also search for a place.`); }
  },
  openEmergency() {
    emergency.open();
    if (app.sources.rescue.state === 'idle') load('rescue');
  },
  startCompare, get comparing() { return compare.active; }, stopCompare: () => compare.set(null),
  watching: { all: [], alerts: [], known: null, head: { level: null, text: 'Checking warnings…', failed: false }, checked: null, covered: true, unread: [], official: [], weather: '' },
  accidentKind: '',
  chooseAccidents(kind) {
    app.accidentKind = kind;
    drawAccidents();
    panel.render('accidents');
  },
  heritageKind: '',
  chooseHeritage(kind) {
    app.heritageKind = kind;
    drawHeritage();
    panel.render('heritage');
  },
  openAlerts: new Set(), checkAlerts, showAlert, showFinland, startWatch: () => watch.start(),
  toggleLayer: (key) => setLayer(key, !app.layers.has(key)),
  showRoad(road) {
    setLayer('roadcond', true);
    seeMap();
    roads.show(road.id);
  },
  showLight(light) {
    seeMap();
    if (app.layers.has('flow')) lights.show(light.id);
    else lights.alone(light);
  },
  /** Opens one thing out of a list. With its layer off, only this one comes on the map. */
  showMoving(key, item) {
    focus(item, false); // a pin in a group cannot be opened while the map is still on its way
    const layer = { stops, rentals, signs, sports, heritage, accidents, boating, trains, ships, events, street, rescue, military }[key];
    if (!app.layers.has(key) || !layer.show(item.id)) layer.alone(item, map);
  },
  /** The same for one that is not among those of the area. */
  showAway(key, item) { focus(item, false); ({ events })[key].alone(item, map); },
  load, setArea, setActivity, openTab, focus, importZones, clearZones, toggleCategory,
  saveArea, savedHere, openSaved, deleteSaved, compareSaved, compareLife, areasToCompare, areaToRoute,
  loadJourney, showSurface,
  setRouteStart(start) { app.route.start = start; panel.render('onway', 'summary', 'tripplan'); },
  planLink: (plan) => shareLink({ plan }), planChanged: () => panel.render('glance'),
  download: (...file) => download(...file), flash: (text) => flash(text),
  setDrawing, undoPoint, clearRoute, importGpx, exportGpx, loadElevation,
  allNotes: () => [...app.notes.map((note) => ({ ...note, shared: false })), ...app.linkNotes.map((note) => ({ ...note, shared: false, fromLink: true })), ...app.teamwork.notes().map((note) => ({ ...note, shared: true }))],
  editNote, showNote, exportNotes, exportData, importData, sendArea, inviteLink, copyInvite, takeRoute,
  /** Everybody whose place is known, on the map at once. */
  showPeople() {
    const places = [app.teamwork.team.me, ...app.teamwork.team.people.values()].filter((person) => person.place).map(({ place }) => [place.lat, place.lon]);
    if (!places.length) return;
    setLayer('team', true);
    seeMap();
    map.fitBounds(L.latLngBounds(places), { padding: [50, 50], maxZoom: 15 });
  },
  /** Where a teammate called for help. */
  showCall({ name, at, area: { lat, lon } }) {
    const spot = { lat, lon, name };
    focus(spot);
    L.popup().setLatLng([lat, lon]).setContent(el('div', { class: 'popup' }, el('b', {}, `${name} asked for help here`), el('p', {}, `At ${formatClock(at)}. ${lat.toFixed(5)}, ${lon.toFixed(5)}`),
      el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn main', onclick: () => { map.closePopup(); app.directionsTo({ ...spot, passing: true }); } }, 'Directions')))).openOn(map);
  },
  showPerson(person) {
    setLayer('team', true);
    focus(person.place);
    teamLayer.showPerson(person.id);
  },
  showLine(points) {
    setLayer('team', true);
    seeMap();
    map.fitBounds(L.latLngBounds(points), { padding: [30, 30] });
  },
  saving: null,
  /** Saves the area for use without a connection. app.saving: {done, total, stop} or {error}. */
  async saveOffline(area = { ...app.center, radius: app.radius, name: app.placeName }) {
    const control = new AbortController();
    const { signal } = control;
    const [center, radius] = [{ lat: area.lat, lon: area.lon }, area.radius];
    app.saving = { done: 0, total: 1, stop: () => control.abort(new Error('stopped')) };
    try {
      const pack = await savePack({ ...area, activity: app.activity }, {
        signal, ask: askMap, extras: { places: () => fetchPlaces(center, radius, signal), lipas: () => fetchLipas(center, radius, signal), rescue: () => fetchRescue(center, radius, signal), services: () => fetchServices(center, radius, signal), ...(area.line && { stops: () => stopsToKeep(area.line, signal) }) },
        progress(done, total) { Object.assign(app.saving, { done, total }); panel.saving(); },
      });
      app.saving = null;
      if (app.base === 'saved') chooseBasemap('saved');
      flash(`Saved. “${pack.name}” now works without a connection.`);
    } catch (error) {
      app.saving = signal.aborted ? null : { error: error.message };
    }
    panel.render('offline');
  },
  /** The same for what lies along the route. */
  saveRouteOffline() {
    const { points, stops, name } = app.route;
    if (routeLength(points) > MAX_ROUTE) return flash(`Only routes up to ${MAX_ROUTE / 1000} km can be saved.`);
    const { center, radius } = routeCircle(points);
    app.jump('area', 'offline');
    return app.saveOffline({
      lat: center.lat, lon: center.lon, radius: RADII_KM.map((km) => km * 1000).find((metres) => metres >= radius) || RADII_KM.at(-1) * 1000,
      name: name || `Route, ${formatDistance(routeLength(points))}${app.placeName ? `, ${app.placeName}` : ''}`, line: lineOf(points), route: { points, stops: stopIndexes(stops), name },
    });
  },
  async openPack(pack) {
    openSaved(pack);
    if (pack.line) {
      const { route } = await openPack(pack.id).catch(() => ({}));
      if (route && JSON.stringify(route.points) !== JSON.stringify(app.route.points)) { keepRoute(); setStops(toStops(route.points, route.stops), route.name); }
      if (route) routeLayer.fit();
    }
    chooseBasemap('saved');
    setLayer('curves', true);
    saveState();
    seeMap();
    flash('This is the saved map. Other map modes are under Layers.');
  },
  async removePack(pack) {
    if (!confirm(`Delete the saved area “${pack.name}”?`)) return;
    await deletePack(pack.id);
    if (app.base === 'saved') chooseBasemap(packs().length ? 'saved' : 'osm');
    panel.render('offline');
  },
  async clearStored() {
    await clearStoredMaps();
    panel.render('offline');
    flash('Deleted what you had viewed. Your saved areas, notes, route and tracks are still here.');
  },
  fitRoute() {
    seeMap();
    routeLayer.fit();
  },
  async copySummary(text) {
    try {
      await navigator.clipboard.writeText(`${text}\n${shareLink()}`);
      flash('Summary copied, with a link to this view.');
    } catch {
      flash('Could not copy. Select the text instead.');
    }
  },
  showRoutePoint: (point) => routeLayer.showPoint(point),
  /** With the ones around it to step through: the area's from its centre out, or those near a camera elsewhere. */
  openCamera(camera, preset, time, list) {
    const all = app.sources.cameras.data || [];
    const here = within(all, app.center, app.radius);
    cameraViewer.open(camera, preset, time, list || (here.some(({ id }) => id === camera.id) ? here : within(all, camera, 50000)));
  },
  toggleScene, keepLinkNotes, openReport: (only) => report.open(only),
  /** find(section) -> what in it to show, when that is not its top. */
  jump(tab, key, find) {
    if (NEED_ROUTE.includes(key) && app.route.points.length < 2) {
      flash('Draw a route or open a GPX file first.');
      return app.jump(tab, 'route');
    }
    openTab(tab);
    holdSection(tab, key, find);
  },
  async copyText(text, done = 'Copied.') {
    try { await navigator.clipboard.writeText(text); flash(done); } catch { prompt('Copy this', text); }
  },
  /** What a row of a list is about, in a popup of its own at its place. No layer is switched on for it. */
  showHere(kind, item) {
    const box = L.popup();
    let way = null;
    const run = {
      later: laterRides(kind, item), open: (d) => app.showHere('departure', { ...d, distance: item.distance }),
      drawn(found) { if (!box.isOpen()) return; way = found; runLayer.set(way); box.update(); },
      // All of the line leaves no room for the list, so a short word at its end takes over.
      keep: canKeep(item) ? { isOn: () => app.keptRides.some((one) => rideKey(one) === rideKey(item)), toggle: () => app.keepRide(item) } : null,
      whole() {
        map.closePopup(box);
        runLayer.set(way);
        runLayer.fit();
        L.popup().setLatLng(way.stops.at(-1)).setContent(runEndPopup(item, way.stops.at(-1))).on('remove', () => runLayer.clear()).openOn(map);
      },
    };
    const contents = { zone: () => zonePopup(item), cameras: () => el('div', { class: 'popup' }, el('strong', {}, item.name), el('div', { class: 'popup-links' }, el('button', { type: 'button', class: 'link', onclick: () => app.openCamera(item) }, 'See the pictures'))), accidents: () => accidentsPopup(item), heritage: () => heritagePopup(item), departure: () => runPopup(item, fetchRun, run), traffic: () => trafficPopup(item), flow: () => flowPopup(item), maintenance: () => maintenancePopup(item), station: () => stationPopup(item), lake: () => lakePopup(item), sea: () => seaPopup(item), air: () => airPopup(item), airfield: () => airfieldPopup(item), radiation: () => radiationPopup(item), stroke: () => strokePopup(item), garage: () => garagePopup(item) };
    focus(item);
    box.setLatLng(item).setContent(contents[kind]()).on('remove', () => runLayer.clear()).openOn(map);
    if (kind === 'traffic') outlineNotice(item, box, map);
  },
  /** A place without a pin: outside the area, or while places are not on the map. there: the centre, name and clock of another town. */
  showBeyond(place, there = { center: app.center, offset: app.localOffset() }) {
    focus(place);
    L.popup().setLatLng(place).setContent(placePopup(place, there)).openOn(map);
  },
  isTab: (name) => tabOpen(name),
  /** What is measured near here for an alert. */
  nearHere(alert) {
    const read = (key) => (app.sources[key].state === 'ready' ? app.sources[key].data : null);
    return unmeasured(alert, (key) => app.sources[key].state === 'error' && !app.sources[key].data) || evidence(alert, { center: app.center, stations: ['stations', 'observations'].flatMap((key) => app.sources[key].data || []), levels: read('levels'), roads: read('roadcond') });
  },
  toggleImage(image) {
    imagery.toggle(image);
    panel.render('imagery');
  },
  /** How far the clocks in the area are ahead of UTC: from the forecast, or else Finland's or this device's. */
  localOffset: () => app.sources.forecast.data?.offset ?? (inFinland(app.center) ? finnishOffset() : -new Date().getTimezoneOffset() * 60000),
  /** Outdoor places and, once somebody asked for them, everyday services. The same list until either changes. */
  allPlaces() {
    const [outdoor, services, sites] = [app.sources.places.data?.places, app.sources.services.data?.places, app.sources.charging.data?.sites];
    if (placeList.outdoor !== outdoor || placeList.services !== services || placeList.sites !== sites || placeList.least !== app.chargingPower || placeList.official !== app.officialCharging()) {
      const official = app.officialCharging();
      const mapped = official ? (services || []).filter((place) => place.category !== 'charging') : services || [];
      const own = official ? (sites || []).filter((site) => distance(app.center, site) <= app.radius).map((site) => toPlace(site, app.chargingPower)).filter(Boolean) : [];
      placeList = { outdoor, services, sites, least: app.chargingPower, official, all: [...(outdoor || []), ...mapped, ...own] };
    }
    return placeList.all;
  },
  /** In Finland the operators' own list stands in for OpenStreetMap's charging stations, unless it fails. */
  officialCharging: () => inFinland(app.center) && app.sources.charging.state !== 'error',
  toggleCharging() {
    app.lookFor('charging');
    panel.render('charging');
  },
  woken: () => wake(),
  chargingPower: store.get('chargingPower', 0),
  setChargingPower(kw) {
    app.chargingPower = kw;
    store.set('chargingPower', kw);
    placesChanged();
    panel.render('charging');
  },
  kind: null, // the one kind of place that somebody looks for now, instead of all chosen ones
  kinds: () => (app.kind ? new Set([app.kind]) : app.categories),
  /** Only this kind, in the list and on the map. The same once more, or null, brings back what was there before. */
  lookFor(key) {
    if (!app.kind) placesWereOn = app.layers.has('places');
    app.kind = key === app.kind ? null : key;
    app.sort = null;
    // What another kind had on offer would leave nothing of this one.
    for (const filter of [...app.filters]) if (FILTERS[filter].offer && FILTERS[filter].offer !== app.kind) app.filters.delete(filter);
    if (app.layers.has('places') !== (app.kind ? true : placesWereOn)) setLayer('places', Boolean(app.kind) || placesWereOn);
    saveState();
    placesChanged();
  },
  /** Is a place of the chosen kinds, and not taken away by a filter? */
  isChosen: (place) => app.categories.has(place.category) && passes(place, app.filters, Date.now() + app.localOffset()),
  /** The same for the kinds that show now. */
  isWanted: (place) => app.kinds().has(place.category) && (!app.sort || sortKey(placeKind(place)) === app.sort) && passes(place, app.filters, Date.now() + app.localOffset()),
  toggleFilter(key) {
    if (!key) { app.filters.clear(); app.sort = null; }
    else switchFilter(app.filters, key);
    placesChanged();
  },
  /** Only one sort within the kind that shows, such as pharmacies: see sortKey(). null: all of them. */
  chooseSort(key) {
    app.sort = app.kind && key || null;
    placesChanged();
  },
  /** The same, with only what is open on a weekday, 0 = Monday. */
  showOpenOn(key, weekday, only) {
    const filter = Object.keys(FILTERS).find((one) => FILTERS[one].weekday === weekday);
    if (!app.filters.has(filter)) app.toggleFilter(filter);
    app.showServices(key, only);
  },
  /** One kind of everyday service, on the map and in the list. only: {sort: 'Pharmacy', filter: 'has-pizza'}, both optional. */
  showServices(key, { sort = null, filter = null } = {}) {
    if (app.kind !== key) app.lookFor(key);
    app.chooseSort(sort && sortKey(sort));
    if (filter && FILTERS[filter] && !app.filters.has(filter)) app.toggleFilter(filter);
    app.openTab('places');
    $('view-places').scrollTop = 0;
  },
  showPlace(place) {
    if (!app.layers.has('places') || !app.allPlaces().some(({ id }) => id === place.id)) return app.showBeyond(place); // only this one, not all of them
    // Whoever asks for a place gets it, also when its kind is off or a filter hides it.
    if (app.kind && app.kind !== place.category) app.lookFor(null);
    if (!app.kinds().has(place.category)) toggleCategory(place.category);
    if (!app.isWanted(place)) { app.toggleFilter(null); flash('The filters were cleared to show this place.'); }
    setLayer('places', true);
    seeMap();
    places.show(place.id);
  },
};
const sharedKinds = shared.categories?.filter((key) => Object.hasOwn(PLACE_CATEGORIES, key));
if (sharedKinds?.length === 1) {
  [app.kind] = sharedKinds;
  placesWereOn = app.layers.has('places');
  app.layers.add('places');
}
app.sort = (app.kind && shared.filters.find((key) => /^is-[a-z0-9-]+$/.test(key))?.slice(3)) || null;
app.filters = new Set(shared.filters.filter((key) => Object.hasOwn(FILTERS, key) && (!FILTERS[key].offer || FILTERS[key].offer === app.kind)));
app.categories = new Set(app.kind || !sharedKinds ? ACTIVITIES[app.activity].places : sharedKinds);
const pages = createPages({
  home: () => (inSheet() ? $('panel') : null),
  changed() {
    if (pages.inPage) { setLayerMenu(false); setMoreMenu(false); }
    document.body.classList.toggle('page-open', pages.inPage);
    backChanged();
  },
});
const cameraViewer = createCameraViewer({
  pages,
  opened: () => map.closePopup(),
  share: () => openShare(),
  measured: (camera) => measuredAt(camera, app.sources.stations.data || []),
  short: (camera) => shortReading(camera, app.sources.stations.data || []),
  isKept: ({ id }) => app.keptCameras.includes(id),
  keep({ id }) {
    app.keptCameras = app.keptCameras.includes(id) ? app.keptCameras.filter((other) => other !== id) : [id, ...app.keptCameras];
    if (!store.set('keptCameras', app.keptCameras)) flash('This browser does not allow saving.');
    panel.render('glance', 'cameras', 'roadsnow');
  },
  showOnMap: (camera) => app.showHere('cameras', camera),
});
const openShare = createShareDialog({
  pages,
  others: [['Printable report', () => report.open()], ['Trip plan for somebody at home', () => app.jump('plan', 'tripplan')], ['Invite to a team', () => app.openTab('team')]],
  makeLink: shareLink, inTeam: () => Boolean(app.teamwork.team),
  offer: () => ({ route: app.route.points.length > 1 ? routeLength(app.route.points) : 0, notes: notesInView().length }),
  async copy(link) {
    try {
      await navigator.clipboard.writeText(link);
      flash('Link copied.');
    } catch {
      prompt('Copy this link', link);
    }
  },
});
const emergency = createEmergency({
  area: () => ({ center: app.center, radius: app.radius, name: app.placeName }),
  rescue: () => app.sources.rescue.data?.points || [],
  show(point) {
    focus(point);
    map.openPopup(el('strong', {}, `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`), point);
  },
  showRescue: (point) => app.showMoving('rescue', point),
  async copy(message) {
    try {
      await navigator.clipboard.writeText(message);
      flash('Copied. Paste it into a message.');
    } catch {
      prompt('Copy this message', message);
    }
  },
});
app.teamwork = createTeamwork({
  changed: (what) => teamChanged(what),
  message: (item) => gotMessage(item),
  point: (point) => teamLayer.point(point),
  say: (text) => flash(text),
});
app.teamwork.invited(invitedTo);

function saveState() {
  const state = {
    c: `${app.center.lat.toFixed(4)},${app.center.lon.toFixed(4)}`, r: app.radius / 1000, a: app.activity, b: app.base, m: app.metric,
    // Places that show only because somebody looks for one kind are not all wanted next time.
    l: [...app.layers].filter((key) => key !== 'places' || !app.kind || placesWereOn).join(','),
  };
  // The name is for the next visit: the list of towns that would tell it comes late.
  store.set('state', { ...state, n: app.placeName });
  history.replaceState(null, '', `#${Object.entries(state).map(([k, v]) => `${k}=${v}`).join('&')}`);
}

// --- Map ----------------------------------------------------------------------------------------

// Going to a pin by keyboard must not move the map under it.
L.Marker.mergeOptions({ autoPanOnFocus: false });
// The map may stand between two zoom levels, and there redraw() would ask for pictures that do not exist.
const { _clampZoom: clampZoom } = L.GridLayer.prototype;
L.GridLayer.include({ _clampZoom(zoom) { return clampZoom.call(this, Math.round(zoom)); } });
const MIN_ROOM = 30;
const map = L.map('map', { tapHold: false, zoomControl: false, maxZoom: 20, worldCopyJump: true }).setView(app.center, 11);
// What is fitted with some room around it, such as a route, also stays clear of the round buttons at the side.
const fitBounds = map.fitBounds.bind(map);
map.fitBounds = (bounds, { padding, ...options } = {}) => {
  if (!padding || padding[0] < MIN_ROOM) return fitBounds(bounds, { ...options, ...(padding && { padding }) });
  const [whole, tools] = [map.getContainer(), document.querySelector('.map-tools')].map((box) => box.getBoundingClientRect());
  const [x, y] = padding;
  const side = { left: x, right: x, top: y };
  if (tools.width > tools.height) side.top = Math.max(y, tools.bottom - whole.top + 10); // they are in a row on a low map
  else if (tools.width) {
    const isLeft = tools.left - whole.left < whole.width / 2;
    side[isLeft ? 'left' : 'right'] = Math.max(x, (isLeft ? tools.right - whole.left : whole.right - tools.left) + 10);
  }
  return fitBounds(bounds, { ...options, paddingTopLeft: [side.left, side.top], paddingBottomRight: [side.right, y] });
};
// The scale stacks above the credits, which can be several lines high on a phone.
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
L.control.zoom({ position: 'bottomright' }).addTo(map);
// On a phone the credits fold into a button once somebody uses the map.
const credits = L.control({ position: 'bottomright' });
credits.onAdd = () => {
  const button = el('button', { type: 'button', class: 'credits-button', 'aria-label': 'Who made the map and its data', title: 'Who made the map and its data', onclick: () => { clearTimeout(timer); fold(!map.getContainer().classList.contains('credits-folded')); } }, 'i');
  const fold = (on) => { map.getContainer().classList.toggle('credits-folded', on); button.setAttribute('aria-expanded', String(!on)); };
  L.DomEvent.disableClickPropagation(button);
  map.once('dragstart', () => fold(true));
  const timer = setTimeout(() => fold(true), 6000);
  fold(false);
  return button;
};
credits.addTo(map);
map.attributionControl.addAttribution('Traffic and cameras: <a href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</a>, stations: <a href="https://en.ilmatieteenlaitos.fi/open-data">FMI</a> (CC BY 4.0)');

const cameras = createCameraLayer((camera) => app.openCamera(camera));
const traffic = createTrafficLayer();
keepClear(map);
const stations = createLabelLayer(map, '', 76);
const grid = createLabelLayer(map, '', 76);
const places = createPlacesLayer(() => ({ center: app.center, offset: app.localOffset() }));
const airfields = createAirfieldLayer();
const zones = createZoneLayer();
const imagery = createImageryLayer(map, (image) => app.toggleImage(image));
const notesLayer = createNotesLayer(noteActions);
const teamLayer = createTeamLayer(map);
const radar = createRadar(map, ({ time, index, playing, state }) => {
  const ago = Math.round((Date.now() - time) / 60000);
  $('radar-time').value = String(index);
  $('radar-play').textContent = playing ? 'Pause' : 'Play';
  $('radar-label').textContent = `${formatClock(time)}, ${state === 'error' ? 'no image' : `${ago} min ago`}`;
});
const routeLayer = createRouteLayer(map, {
  move: (index, point) => moveStop(index, point),
  add: (index, point, split) => insertStop(index, point, split),
  remove: (index) => removeStop(index),
  pick(index) { chosenStop = app.route.stops[index] === chosenStop ? null : app.route.stops[index]; drawRoute(); },
});
let chosenStop = null; // the point of the route that has been tapped while drawing
const sceneLayer = createSceneLayer(map);
const flow = createLabelLayer(map, 'speed');
const lights = createLightLayer(map);
const ice = createLabelLayer(map, 'ice', 56);
const roads = createRoadLayer(map, { isOn: ({ id }) => app.keptRoads.includes(id), toggle: (road) => app.keepRoad(road) });
const paths = createPathLayer();
const maintenance = createMovingLayer('machine', 'M', (m) => m.tasks || 'Maintenance', maintenancePopup);
/** What the list of the area knows is enough where it reaches far. */
function laterRides(kind, ride) {
  if (kind !== 'departure') return undefined;
  const known = laterOf(ride, app.sources.departures.data?.list || []);
  return known.length > 1 || !ride.stopId ? Promise.resolve(known) : fetchLater(ride);
}
const stops = createMovingLayer('stop', (s) => s.mode[1], (s) => `${s.mode[0]} stop: ${s.name}`, (s) => stopPopup(s, fetchStopDepartures, (d) => app.showHere('departure', d), noticesAtStop(app.sources.changes.data, s)), true);
stops.layer.options.attribution = '<a href="https://transitous.org/sources/">Transitous</a>';
const runLayer = createRunLayer(map);
const rentals = createMovingLayer('rental', (r) => (r.kind === 'scooter' ? 'Sc' : r.kind === 'moped' ? 'Mo' : 'Bi'), (r) => r.name, rentalPopup, true);
const signs = createMovingLayer('sign', signBadge, signTitle, signPopup, true);
const sports = createMovingLayer('sport', (s) => SPORTS[s.kind].badge, (s) => s.name, sportPopup, true);
sports.layer.options.attribution = '<a href="https://hri.fi/data/en/dataset/paakaupunkiseudun-palvelukartan-rest-rajapinta">Helsinki metropolitan area Service Map</a>, <a href="https://www.lipas.fi/">LIPAS</a> (CC BY 4.0)';
const accidents = createMovingLayer('accident', (a) => (a.walk ? 'P' : a.bike ? 'B' : a.moped ? 'M' : 'C'), (a) => `${HARM_TEXT[a.harm]}: ${a.who}`, accidentPopup, true);
/** Those in the area and those on the route, which can reach outside it. */
function drawAccidents() {
  const all = [...(app.route.risks.data?.accidents || []), ...(app.trip.beside.risks.data?.accidents || []), ...(app.sources.accidents.data?.accidents || [])];
  accidents.set(ofAccidents([...new Map(all.map((one) => [one.id, one])).values()], app.accidentKind));
}
accidents.layer.options.attribution = 'Road accidents: <a href="https://stat.fi/org/avoindata/paikkatietoaineistot/tieliikenneonnettomuudet_en.html">Statistics Finland</a> (CC BY 4.0)';
const heritage = createMovingLayer('heritage', (s) => HERITAGE[s.kind].badge, (s) => s.name, heritagePopup, true);
heritage.layer.options.attribution = 'Ancient sites and buildings: <a href="https://www.museovirasto.fi/en/">Finnish Heritage Agency</a> (CC BY 4.0)';
/** Those in the area and those on the route. */
function drawHeritage() {
  const all = [...(app.route.past.data?.sites || []), ...(app.trip.beside.past.data?.sites || []), ...(app.sources.heritage.data?.sites || [])];
  heritage.set(ofHeritage([...new Map(all.map((one) => [one.id, one])).values()], app.heritageKind));
}
rentals.layer.options.attribution = stops.layer.options.attribution;
const trains = createMovingLayer('train', 'T', (t) => t.name, (t) => trainPopup(t, fetchTrain));
const boating = createMovingLayer('boating', (b) => (b.kind === 'fault' ? 'F' : '!'), (b) => b.title, boatingPopup);
const ships = createMovingLayer('ship', 'S', (s) => s.name, shipPopup);
const articles = createArticleLayer();
const events = createMovingLayer('event', (e) => KINDS[e.kind].badge, (e) => e.name, (e) => eventPopup(e, whenText(e), KINDS[e.kind].one, () => keepHappening(e)), true);
const street = createMovingLayer('street', 'Ph', () => 'Street photo', streetPopup, true);
const rescue = createMovingLayer('rescue', (r) => RESCUE_KINDS[r.kind].badge, (r) => `${RESCUE_KINDS[r.kind].one}${r.name ? `: ${r.name}` : ''}`, rescuePopup, true);
const lightning = createLightningLayer(map);
const radiation = createLabelLayer(map, 'dose');
const winds = createLabelLayer(map, '', 76);
const warnings = createWarningLayer(map);
const military = createMilitaryLayer(map);
const area = createAreaLayer(map, (center) => setArea(center));

const TRACK_COLOR = '#7b3ff2';
const ROUTE_COLOR = '#d6237a'; // darker than the open route, which lies on top
const ownCard = (name, facts, label, open) => el('div', { class: 'popup' }, el('strong', {}, name), el('div', {}, facts),
  el('div', { class: 'popup-links' }, el('button', { type: 'button', class: 'link', onclick: () => { map.closePopup(); open(); } }, label)));
/** Your own lines, all at once: layer key -> the section with the button for it, the list, and how it is drawn. */
const OWN_LINES = {
  mytracks: { section: 'tracks', list: () => app.recorder?.list || [], ...createAllLinesLayer(TRACK_COLOR, (track) => track.parts,
    (track) => ownCard(track.name, `${trackDay(track)}: ${trackFacts(track)}`, 'Open this track', () => app.openTrack(track))) },
  keptroutes: { section: 'myroutes', list: () => app.myRoutes, ...createAllLinesLayer(ROUTE_COLOR, (route) => [route.points],
    (route) => ownCard(route.name, formatDistance(route.metres), 'Open this route', () => app.openMyRoute(route))) },
  mapfiles: { section: 'mapfiles', list: () => app.mapFiles.filter((file) => !file.hidden), ...createMapFileLayer(map) },
};
/** After a change to a list. */
function drawOwn(key) {
  if (app.layers.has(key)) OWN_LINES[key].set(OWN_LINES[key].list());
}
const overlayLayers = {
  cameras: cameras.layer, traffic: traffic.layer, stations: stations.layer, grid: grid.layer, radar: radar.layer, notes: notesLayer.layer, mytracks: OWN_LINES.mytracks.layer, keptroutes: OWN_LINES.keptroutes.layer, mapfiles: OWN_LINES.mapfiles.layer, team: teamLayer.layer, places: places.layer,
  airfields: airfields.layer, zones: zones.layer, imagery: imagery.layer,
  ice: ice.layer, flow: L.layerGroup([lights.layer, flow.layer]), roadcond: roads.layer, maintenance: maintenance.layer, paths: paths.layer, stops: stops.layer, rentals: rentals.layer, signs: signs.layer, sports: sports.layer, heritage: heritage.layer, accidents: accidents.layer, boating: boating.layer, trains: trains.layer, ships: ships.layer, articles: articles.layer, events: events.layer, street: street.layer, rescue: rescue.layer, lightning: lightning.layer, radiation: radiation.layer, winds: winds.layer, warnings: warnings.layer, military: military.layer,
  ...Object.fromEntries(Object.keys(TILE_OVERLAYS).map((key) => [key, createTileOverlay(key)])),
};

const scenePictures = new Map(); // id -> {url, bounds}
const usable = (key) => !(BASEMAPS[key].needsKey && !app.mmlKey) && !(BASEMAPS[key].saved && !packs().length);
const compare = createCompare({
  map, bar: $('compare-bar'), line: $('compare'), knob: $('compare-knob'),
  hooks: {
    choices: () => [
      ...Object.keys(BASEMAPS).filter(usable).map((key) => ({ key, group: 'Map mode', label: BASEMAPS[key].label })),
      ...(app.sources.scenes.data || []).map((scene) => ({ key: scene.id, group: 'Satellite picture', label: sceneDate(scene) })),
    ],
    settled: () => ['ready', 'error'].includes(app.sources.scenes.state),
    known: (key) => sceneLike(app.sources.scenes.data || [], key)?.id || key,
    isPicture: (key) => !Object.hasOwn(BASEMAPS, key),
    left: () => app.scene.id || app.scene.loading || app.base,
    setLeft(key) {
      if (Object.hasOwn(BASEMAPS, key)) {
        clearScene();
        chooseBasemap(key);
      } else toggleScene(app.sources.scenes.data.find((scene) => scene.id === key));
    },
    async picture(key) {
      const { state, data, error } = app.sources.scenes;
      if (state === 'error') throw new Error(error);
      if (state !== 'ready') return null; // drawn once they arrive
      const scene = data.find(({ id }) => id === key);
      if (!scene) throw new Error('it is not among the pictures of this area. Choose another');
      return scenePicture(scene);
    },
    basemap: (key, pane) => createBasemap(key || app.base, app.mmlKey, pane),
    changed: () => { wake(); setScene(app.scene); },
  },
});
let basemap = null;
let mapLost = false; // not one picture of it has come
function redrawMap() { basemap.redraw(); }
/** When everything else is missing too, another map mode would not help. */
function tellMap() {
  const { label, needsKey } = BASEMAPS[app.base];
  setNotice('basemap', document.body.classList.contains('is-lost') || navigator.onLine === false ? null : `The “${label}” map is not loading here. ${needsKey ? 'Check your key under Layers, or try' : 'Try'} another map mode.`);
}
function setBasemap(key) {
  if (BASEMAPS[key].saved && !packs().length) return setNotice('basemap', 'No area is saved yet. Save one on the Area tab, under “Offline use”.');
  const missing = Boolean(BASEMAPS[key].needsKey && !app.mmlKey);
  $('mml-form').hidden = !BASEMAPS[key].needsKey;
  if (missing) return setNotice('basemap', `The “${BASEMAPS[key].label}” needs a free key. Enter it under Layers.`);
  app.base = key;
  $('map').classList.toggle('dark-base', Boolean(BASEMAPS[key].dark));
  basemap?.remove();
  basemap = createBasemap(key, app.mmlKey).addTo(map);
  basemap.setZIndex(1);
  // One missing tile is normal; a map mode that draws nothing at all needs explaining.
  let drawn = false;
  let failed = 0;
  mapLost = false;
  basemap.on('tileload', () => {
    drawn = true;
    setNotice('basemap', null);
    if (mapLost) { mapLost = false; retries.answered('basemap'); }
  });
  basemap.on('tileerror', () => {
    if (++failed < 4 || drawn || app.base !== key) return;
    if (!navigator.onLine && packAt({ lat: map.getCenter().lat, lon: map.getCenter().lng })) { chooseBasemap('saved'); return; }
    mapLost = true;
    tellMap();
  });
  compare.refresh();
  return setNotice('basemap', null);
}

function chooseBasemap(key) {
  setBasemap(key);
  document.querySelector(`[name="base"][value="${app.base}"]`).checked = true;
  saveState();
}

/** Somebody who switches on a layer that ends before this area would wait for nothing. */
function tellReach(key) {
  if (!hasLayer(key, app.center, app.radius)) flash(`${{ ...DATA_OVERLAYS, ...TILE_OVERLAYS }[key].label.replace(/ \(.*\)$/, '')}: known only ${whereLayer(key)}, not in this area.${['radar', 'rainDay'].includes(key) ? ' Try “Rain radar, worldwide”.' : ''}`);
}
const lackHere = (key) => ($('layer-menu').hidden ? '' : lackOf(key, app.sources, app));
/** The same in the long list of layers, for those that are on. */
function tellLacks() {
  for (const box of $('overlays').querySelectorAll('input[id^="layer-"]')) {
    const key = box.id.slice('layer-'.length);
    const lack = box.checked ? lackHere(key) : '';
    const name = box.nextElementSibling;
    if ((name.querySelector('.fact')?.textContent || '') === lack) continue;
    name.querySelector('.fact')?.remove();
    if (lack) name.append(el('span', { class: 'fact' }, lack));
  }
}
let hiddenLayers = []; // those that "Hide all" turned off
const updateSwitches = createSwitches($('switches'), {
  layers: () => app.layers, used: () => store.get('switches', []), isEmpty: (key) => Boolean(OWN_LINES[key]) && !OWN_LINES[key].list().length, center: () => app.center, radius: () => app.radius, metric: () => app.metric, hidden: () => hiddenLayers.length > 0,
  drawn(any, hidden) {
    $('layers-none').textContent = any || !hidden ? 'Hide all' : 'Show again';
    $('layers-none').disabled = !any && !hidden;
    tellLacks();
    updateSets();
    updateStrengths();
  },
  isBusy: (key) => app.sources[key]?.state === 'loading',
  lack: (key) => lackHere(key),
  // Only while somebody can read it.
  fact: (key) => ($('layer-menu').hidden ? '' : factOf(key, app.sources, {
    center: app.center, radius: app.radius, metric: app.metric, now: panel.weatherNow(),
    places: app.sources.places.state === 'ready' ? within(app.allPlaces(), app.center, app.radius).filter(app.isWanted).length : null,
    events: app.sources.happenings.state === 'ready' ? within(happeningsNear().filter((item) => item.lat !== undefined), app.center, app.radius).length : null,
    warnings: app.watching.head.level == null || app.watching.head.failed ? null : app.watching.alerts.filter((alert) => alert.here && alert.level > 0).length,
  })),
  toggle(key) {
    const on = !app.layers.has(key);
    store.set('switches', keepUsed(store.get('switches', []), key));
    setLayer(key, on);
    if (on) tellReach(key);
  },
});
let beforeSet = null; // what a set took the place of: {layers, base}
const updateSets = createLayerSets($('sets'), $('set-tools'), {
  layers: () => app.layers, base: () => app.base, center: () => app.center, radius: () => app.radius, own: () => app.layerSets, choose: chooseSet,
  keep(name) {
    const sets = withSet(app.layerSets, { name, layers: [...app.layers], base: app.base });
    if (!sets) { flash('There is room for 12 sets. Delete one first.'); return false; }
    keepSets(sets);
    return true;
  },
  remove(set) {
    const before = app.layerSets;
    keepSets(before.filter((other) => other !== set));
    undoable(`Deleted “${set.name}”.`, () => keepSets(before));
  },
});
function keepSets(sets) {
  app.layerSets = sets;
  if (!store.set('layerSets', sets)) flash('This browser does not allow saving.');
  updateSwitches();
}
/** Just these layers, with their map mode. Pressed again: back to what was there before. */
function chooseSet(set) {
  const again = isShown(set, app.layers, app.base);
  const next = again ? beforeSet || { layers: [] } : set;
  beforeSet = again ? null : { layers: [...app.layers], base: app.base };
  hiddenLayers = [];
  if (next.base && next.base !== app.base) { setBasemap(next.base); offerBases(); }
  const { off, on } = changeTo({ layers: next.layers.filter((key) => overlayLayers[key]) }, app.layers);
  off.forEach((key) => setLayer(key, false));
  on.forEach((key) => setLayer(key, true));
  updateSwitches();
}
const strengths = cleanStrengths(store.get('strengths', {}));
function showStrength(key, strength) {
  const layer = { radar, scene: sceneLayer, image: imagery }[key] || overlayLayers[key];
  if (layer.setOpacity) layer.setOpacity(strength);
  else layer.eachLayer((one) => one.setOpacity(strength)); // the fires of several days
}
for (const [key, strength] of Object.entries(strengths)) showStrength(key, strength);
const updateStrengths = createStrengths($('strengths'), {
  shown: () => [...app.layers, ...(sceneLayer.id ? ['scene'] : []), ...(imagery.shownId ? ['image'] : [])],
  own: () => strengths,
  set(key, strength, done) {
    strengths[key] = strength;
    showStrength(key, strength);
    if (done) store.set('strengths', cleanStrengths(strengths));
  },
});
/** An empty map, or what was on it before. */
function hideLayers() {
  const hide = app.layers.size > 0;
  const keys = hide ? [...app.layers] : hiddenLayers;
  hiddenLayers = hide ? keys : [];
  keys.forEach((key) => setLayer(key, !hide));
  updateSwitches();
}
/** Fades the layers that have nothing here. */
function markLayers() {
  for (const key of Object.keys({ ...DATA_OVERLAYS, ...TILE_OVERLAYS })) $(`layer-${key}`)?.parentElement.classList.toggle('elsewhere', !hasLayer(key, app.center, app.radius));
  for (const key of Object.keys(OWN_LINES)) if ($(`layer-${key}`)) $(`layer-${key}`).parentElement.hidden = !OWN_LINES[key].list().length;
  updateSwitches();
  offerBases();
}
function setLayer(key, on) {
  app.layers[on ? 'add' : 'delete'](key);
  if (key === 'trails') drawTrails();
  if (OWN_LINES[key]) { drawOwn(key); panel.render(OWN_LINES[key].section); }
  if (on) overlayLayers[key].addTo(map);
  else overlayLayers[key].remove();
  const box = $(`layer-${key}`);
  if (box) box.checked = on;
  updateSwitches();
  if (GRIDS.includes(key) && on) updateGrid();
  if (key === 'warnings' && on) { nameRegions(); drawWarnings(); }
  // Rain in different colours, or two grids of numbers, cannot be read on top of each other.
  for (const group of [['radar', 'rainDay', 'rainWorld'], GRIDS]) if (on && group.includes(key)) group.filter((other) => other !== key && app.layers.has(other)).forEach((other) => setLayer(other, false));
  if (key === 'radar') $('radar-bar').hidden = !on;
  if (key === 'rainDay') $('rain-legend').hidden = !on;
  if (key === 'fireRisk') $('fire-legend').hidden = !on;
  if (key === 'residents') { $('residents-legend').hidden = !on; panel.render('residents'); }
  if (key === 'steep' || key === 'curves') $(`${key}-legend`).hidden = !on;
  if (TILE_OVERLAYS[key]?.terrain && on) watchTerrain(overlayLayers[key]);
  if (key === 'daily' && on && noonSun(app.center) < 12) flash('Yesterday’s satellite picture is dark here, because the sun barely rises at this time of year.');
  if (key === 'fires' && on) flash('Red dots are heat seen by satellites. Factories and gas flares show up too, and clouds hide fires.');
  if (sectionsOnMap(key).length) panel.render(...sectionsOnMap(key));
  if (key === 'warnings') panel.render('hazards');
  if (key === 'places') panel.render('places');
  if (key === 'accidents') panel.render('risks', 'directions');
  if (key === 'heritage') panel.render('past', 'directions');
  if (key === 'reserves') panel.render('heritage');
  if (key === 'trails') panel.render('sports');
  if (key === 'chart') {
    panel.render('boating');
    if (on) loadSheets().then((sheets) => flash(sheets.has(app.center) ? 'Nautical chart from Traficom. Not for navigation: use an official, updated chart on the water.' : 'The nautical charts cover the coast and the big lakes, but not the centre of this area.'), () => flash('The nautical chart did not load.'));
  }
  if (['radar', 'rainDay', 'rainWorld'].includes(key)) panel.render('now');
  if (ON_DEMAND[key]) {
    const section = { articles: 'articles', events: 'events', street: 'images', ice: 'lakes', rescue: 'rescue', rentals: 'rentals', signs: 'signs', sports: 'sports', heritage: 'heritage', accidents: 'accidents', boating: 'boating', paths: 'maintenance', lightning: 'lightning', radiation: 'radiation', military: 'security' }[key];
    if (section) panel.render(section);
    wake();
  }
  saveState();
}

/** Says so when no height picture arrives at all. One missing piece is normal. */
function watchTerrain(layer) {
  let drawn = false;
  let timer;
  const off = () => { layer.off('tileload', load); layer.off('tileerror', fail); clearTimeout(timer); };
  const load = () => { drawn = true; };
  let failed = 0;
  // Around a saved area some squares always fail without a connection, so give the others time to appear.
  const fail = () => { if (++failed === 4) timer = setTimeout(() => { off(); if (!drawn) flash('The ground heights are not loading right now.'); }, 3000); };
  layer.on('tileload', load);
  layer.on('tileerror', fail);
  layer.once('remove', off);
}

const POPUP_TOP = 8;
/** Popups grow upwards. Move the map when the top of one went over the edge. */
function showWhole() {
  if (card.open) return card.settle();
  const box = document.querySelector('.leaflet-popup');
  if (!box) return;
  const over = map.getContainer().getBoundingClientRect().top + POPUP_TOP - box.getBoundingClientRect().top;
  if (over > 0) map.panBy([0, -over]);
}

/** Newer data draws the pins of a layer again. What somebody is reading stays as it is until they close it. */
function keepReading(redraw) {
  const reading = opened?.isOpen() ? opened : null;
  redraw();
  if (!reading || opened.isOpen()) return;
  const [text] = reading.getElement().querySelectorAll('.leaflet-popup-content > *');
  if (text) L.popup().setLatLng(reading.getLatLng()).setContent(text).openOn(map);
}

function focus(point, animate = undefined) {
  seeMap();
  map.setView(point, Math.max(map.getZoom(), 14), { animate });
}

const spotName = ({ lat, lon }) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
let spotStop = null;
/** The address or what it lies in, the height and what is mapped close by. Every line is there from the start, so that nothing moves when the answers come. */
async function describeSpot(point, box, title) {
  spotStop?.abort();
  const { signal } = spotStop = new AbortController();
  const near = within(app.allPlaces(), point, 400).slice(0, 3);
  const inside = el('div', { class: 'popup-kind' }, 'Looking what is here…');
  const height = el('span', {});
  box.append(inside, el('div', { class: 'popup-small' }, spotName(point), height), ...(inFinland(point) ? [el('div', { class: 'popup-small' }, coordinates(point).match(/\((.*)\)/)[1])] : []), ...(near.length ? [el('div', { class: 'popup-links' }, near.map((place) => el('button', { type: 'button', class: 'link', onclick: () => app.showPlace(place) }, `${placeName(place)} ${formatDistance(place.distance)}`)))] : []));
  await Promise.all([
    fetchSpot(point, AbortSignal.any([signal, AbortSignal.timeout(10000)])).catch((error) => { if (signal.aborted) throw error; return addressAt(point, signal).then((name) => ({ name: name || '', inside: '' })); }).then(({ name, inside: words }) => {
      if (name) box.dataset.name = title.textContent = name;
      inside.textContent = words && words !== name ? `In ${words}` : name ? 'Chosen spot' : 'No address close by';
    }, () => { if (!signal.aborted) inside.textContent = 'The address did not load'; }),
    fetchElevations([point]).then(([metres]) => { if (Number.isFinite(metres)) height.textContent = `, ${Math.round(metres)} m above sea level`; }, () => {}),
  ]);
}

const NOTE_FOR = { shelter: 'camp', camp: 'camp', water: 'water', view: 'photo' };
/** A link to one place: the map around it, with the place as a note. */
function placeLink({ lat, lon, name }, kind) {
  const base = location.href.replace(/([#&]c=)[^&]*/, `$1${lat.toFixed(5)},${lon.toFixed(5)}`).replace(/([#&]b=)saved(?=&|$)/, '$1osm');
  const { south, west, north, east } = widen({ south: lat, west: lon, north: lat, east: lon }, 600);
  return base + writeShare({ view: [south, west, north, east], tab: 'area', notes: [{ lat, lon, kind: NOTE_FOR[kind] || 'note', text: name }] });
}
async function sharePlace(place, kind) {
  const url = placeLink(place, kind);
  const text = place.name === spotName(place) ? place.name : `${place.name}\n${spotName(place)}`;
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  app.copyText(`${text}\n${url}`, 'Copied: the place, its coordinates and a link.');
}

let lastClick = null;
map.on('click', (event) => {
  const { lat, lng } = event.latlng.wrap();
  // Two quick taps at one spot are one point.
  const { x, y } = event.containerPoint;
  const time = performance.now();
  const twice = isSecond(lastClick, time, x, y);
  lastClick = { time, x, y };
  if (twice && (measure.active() || app.route.drawing)) return null;
  if (measure.active()) return measure.add({ lat, lon: lng });
  if (app.route.drawing) return addStop({ lat, lon: lng });
  // A tap on the empty map only closes what is open, unless it is set to open the spot.
  return settings.get('spot') === 'tap' ? openSpot(event) : null;
});
/** Held down, or with the right button: what is at that spot. */
map.on('contextmenu', openSpot);
function openSpot(event) {
  if (measure.active() || app.route.drawing) return null;
  const { lat, lng } = event.latlng.wrap();
  const point = { lat, lon: lng };
  const title = el('strong', {}, 'Chosen spot');
  const content = el('div', { class: 'popup', 'data-spot': '', 'data-name': spotName(point), 'aria-live': 'polite' }, title);
  describeSpot(point, content, title);
  const box = L.popup().setLatLng(event.latlng);
  content.append(...placeActions(...(app.route.points.length ? [] : [['start', 'Draw route', '', 'Draw route from here']]), ...(app.teamwork.team ? [['team', 'Show team', '', 'Show team this spot']] : [])));
  box.setContent(content);
  return box.openOn(map);
}

// --- Loading ------------------------------------------------------------------------------------

let datesFor = null; // the area whose satellite pictures are awaited for a comparison
const draw = {
  cameras: (data) => cameras.set(data),
  traffic: (data) => traffic.set(data),
  stations: () => drawStations(),
  observations: () => drawStations(),
  places: () => drawPlaces(),
  services: () => drawPlaces(),
  charging: () => drawPlaces(),
  imagery: (data) => imagery.set(data.images),
  zones: () => zones.set(app.zones),
  flow: (data) => flow.set(flowLabels(data)),
  lights: (data) => lights.set(data || []),
  ice: (data) => ice.set(iceLabels(data)),
  roadcond: (data) => roads.set(data),
  maintenance: (data) => maintenance.set(data),
  paths: (data) => paths.set(data || []),
  stops: (data) => stops.set(data),
  rentals: (data) => rentals.set(takeable(data)),
  signs: (data) => signs.set(data),
  sports: (data) => sports.set((data || []).filter((item) => item.listed || isOn(item))),
  accidents: () => drawAccidents(),
  heritage: () => drawHeritage(),
  trains: (data) => trains.set(data),
  ships: (data) => ships.set(data),
  boating: (data) => boating.set([...(data.warnings || []), ...(data.faults || [])]),
  articles: (data) => articles.set(data),
  rescue(data) { rescue.set(data.points || []); emergency.refresh(); },
  lightning: (data) => lightning.set(data),
  radiation: (data) => radiation.set(radiationLabels(data)),
  military: (data) => military.set(data),
  warnings: () => nameRegions(),
  scenes() {
    compare.refresh();
    if (datesFor === app.center) { datesFor = null; startCompare(true); }
  },
  events: () => drawHappenings(), happenings: () => drawHappenings(), tickets: () => drawHappenings(),
  street: (data) => street.set(data),
};
// FMI's stations come first: there are fewer of them, so they would otherwise be crowded out.
const drawStations = () => stations.set(stationLabels(['observations', 'stations'].flatMap((key) => app.sources[key].data || []), app.metric, app.isLate() ? Date.now() : null));
const drawPlaces = () => {
  const data = app.sources.places.data;
  places.set(app.allPlaces().filter(app.isWanted));
  airfields.set(data?.airfields || []);
};

/** Which measuring stations are worth asking for: in the area or on the visible map. */
const inSight = (point) => map.getBounds().contains(point) || distance(point, app.center) <= app.radius;
/** After the map has moved: the stations that came into sight. */
const askInSight = debounce(() => {
  if (document.hidden) return;
  const shown = ['stations', 'flow'].filter((key) => app.layers.has(key));
  if (!settled || shown.some((key) => app.sources[key].state === 'loading')) return askInSight();
  shown.forEach((key) => load(key, { quiet: true }));
}, 1200);

const requests = {};
const loadLocalSoon = debounce(() => {
  Object.keys(LOCAL).forEach((key) => load(key));
  settled = true;
  wake();
  // After what is on the screen has had its turn.
  if (!app.placeName) readTowns();
  setTimeout(() => { for (const get of parts.splice(0)) get().catch(() => { /* Tried again when somebody asks for it. */ }); }, 4000);
}, 500);
let settled = false;
/** The sources that the question in the search box needs. */
let asked = new Set();
let askedDays = null; // [first, until]: days of the city's events that a question is about
let answerAgain = () => {};
let towns = [];
const townsMeant = new Set(); // what the question that is in the search box asks of which town
const askedTowns = new Map(); // what of which town -> {town, state, data, time}
/** What read(town) gives for the town somebody asks about in the search box, or null when no town has that name. */
function inTown(what, text, read, again = false) {
  const town = townNamed(towns, text);
  if (!town) return null;
  const key = `${what}/${town.name}`;
  townsMeant.add(key);
  const kept = askedTowns.get(key);
  if (kept && !again && (kept.state !== 'ready' || Date.now() - kept.time < 900000)) return kept;
  const entry = { town, state: 'loading', data: null, time: Date.now() };
  askedTowns.set(key, entry);
  // "Ii" may become "Iisalmi": asked only once the typing has stopped there.
  setTimeout(async () => {
    if (!townsMeant.has(key)) { askedTowns.delete(key); return; }
    const late = setTimeout(() => { entry.slow = true; if (townsMeant.has(key)) answerAgain(); }, 8000);
    try {
      Object.assign(entry, { data: await read(town), state: 'ready' });
    } catch (error) {
      console.error('Another town did not answer', key, error);
      entry.state = 'error';
    }
    clearTimeout(late);
    if (townsMeant.has(key)) answerAgain();
  }, again ? 0 : 400);
  return entry;
}
function weatherIn(text, again) { return inTown('weather', text, fetchForecast, again); }
/** Places of one kind there, with the clock of the town: {places, offset, reach, partial}. Outdoors people go further. */
function placesIn(kind, text, again) {
  return inTown(kind, text, async (town) => {
    const reach = isService(kind) ? TOWN_REACH : 2 * TOWN_REACH;
    const [found, offset] = await Promise.all([isService(kind) ? fetchKindIn(kind, town).then((places) => ({ places })) : fetchOutdoorIn(kind, town, reach), inFinland(town) ? finnishOffset() : fetchForecast(town).then((data) => data.offset, () => app.localOffset())]);
    return { ...found, offset, reach };
  }, again);
}
/** What is on there: {items, unread: why nothing is known, partial: a list did not load}. first, until: days, or null for the coming ones. */
function eventsIn(text, first, until, again) {
  return inTown(`events/${first}/${until}`, text, async (town) => {
    const listed = inFinland(town);
    if (!listed && !app.ticketKey) return { items: [], unread: 'Outside Finland only with your own Ticketmaster key, in the News tab' };
    const [list, city, sold] = await Promise.all([
      listed && (app.sources.happenings.data || readEventList()),
      hasSource('events', town, 0) && fetchEvents(town, 5000, undefined, first, until).catch(() => null),
      app.ticketKey && ticketsAround(town, 50000, first ? dayStart(first) : Date.now(), first ? dayStart(addDays(until || first, 1)) : Date.now() + 60 * 86400000).catch(() => null),
    ]);
    return { items: comingNear([...(list?.items || []), ...(sold?.items || []), ...(city?.items || []).map(fromCity)], town, 50000), partial: city === null || sold === null };
  }, again);
}
/** One kind of place, while the whole list is still on its way or from further away than it reaches: null until it is there, false when it did not load. */
const firstKinds = new Map();
function kindHere(kind, radius = app.radius) {
  const key = [kind, app.center.lat, app.center.lon, radius].join();
  if (!firstKinds.has(key)) {
    if (firstKinds.size > 9) firstKinds.clear();
    firstKinds.set(key, null);
    const keep = (places) => { firstKinds.set(key, places); if (radius > app.radius || !app.sources.services.data) answerAgain(); };
    (isService(kind) ? fetchKindHere(kind, app.center, radius) : fetchOutdoorIn(kind, app.center, radius).then(({ places }) => places)).then(keep, () => { keep(false); setTimeout(() => firstKinds.delete(key), 60000); });
  }
  return firstKinds.get(key);
}
function goToServices(town, kind, weekday = null, only = undefined) {
  setArea(town, app.radius, town.name);
  if (weekday === null) app.showServices(kind, only);
  else app.showOpenOn(kind, weekday, only);
}
function goToSection(town, tab, section) {
  if (town) setArea(town, app.radius, town.name);
  app.jump(tab, section);
}
function goToWeather(town) { goToSection(town, 'weather', 'now'); }
/** Read when somebody goes to a search box, so that it knows the names by the time they are typed. */
const readTowns = () => { if (!towns.length) loadTowns().then(knowTowns, () => { /* The search on the web still finds them. */ }); };
function knowTowns(list) {
  towns = list;
  answerAgain();
  if (app.placeName) return;
  // Chosen on the map or from coordinates: it gets the name of the town it is in.
  app.placeName = townAt(towns, app.center);
  store.set('state', { ...store.get('state', {}), n: app.placeName });
  nameGrip();
  if (!panel.bodies.saved.section.contains(document.activeElement)) panel.render('saved');
}

const tabOpen = (name) => !$(`view-${name}`).hidden && !document.body.classList.contains('panel-hidden');
/** Loads what somebody is looking at and is not there yet, or has become old. */
function wake() {
  if (!settled || document.hidden) return;
  for (const [key, { tab, every, alerts, wanted }] of Object.entries(ON_DEMAND)) {
    if (!alerts && !wanted?.() && !app.layers.has(key) && !(tab && tabOpen(tab) && hasSource(key, app.center, app.radius)) && !waiting[key] && !(asked.has(key) && $('results').childElementCount) && !report.wants(key) && !(key === 'scenes' && compare.active)) continue;
    const { state, time } = app.sources[key];
    if (state === 'idle') load(key);
    else if (state === 'error' || isPartial(app.sources[key])) askAgain(key);
    else if (every && state === 'ready' && Date.now() - time >= every) load(key, { quiet: true });
  }
  [...Object.keys(NATIONAL), ...Object.keys(LOCAL)].forEach((key) => { if (app.sources[key].state === 'error' || isPartial(app.sources[key])) askAgain(key); });
  if (mapLost && retries.due('basemap', Date.now())) redrawMap();
  wakeJourney();
}
/** What failed is asked for again by itself, without a word unless it works. */
const retries = createRetries();
function askAgain(key) {
  if (navigator.onLine !== false && retries.due(key, Date.now(), app.sources[key].status)) load(key, { quiet: true });
}
/** Somebody pressed "Try now", or the connection is back. */
function askAllAgain() {
  lost(app.sources).failed.forEach((key) => { if (app.sources[key].status !== 429) load(key, { quiet: true }); });
  if (mapLost) redrawMap();
}
/** One sentence when most of it is missing, instead of the same words in every row. */
const tellLost = debounce(() => {
  const { most } = lost(app.sources);
  document.body.classList.toggle('is-lost', most);
  setNotice('lost', most && navigator.onLine !== false ? ['Most of the data did not load: a poor connection, or services that are down. It is tried again by itself. ', el('button', { type: 'button', class: 'link', onclick: () => { flash('Trying again…'); askAllAgain(); } }, 'Try now')] : null);
  if (mapLost) tellMap();
}, 400);
const SLOW_MS = 10000; // from then on “Loading…” says that it takes long
async function load(key, { quiet = false } = {}) {
  requests[key]?.abort();
  const request = requests[key] = new AbortController();
  const source = app.sources[key];
  source.savedAt = source.oldFrom = null;
  if (!quiet) {
    Object.assign(source, { state: 'loading', error: null, slow: false });
    panel.renderSource(key);
    updateSwitches();
    setTimeout(() => {
      if (requests[key] !== request || source.state !== 'loading') return;
      source.slow = true;
      panel.renderSource(key);
    }, SLOW_MS);
  }
  try {
    const show = (data) => {
      if (request.signal.aborted) return;
      Object.assign(source, { state: 'ready', data, error: null, status: null, failing: false, time: Date.now(), read: Date.now() });
      if (!isPartial(source)) retries.answered(key);
      tellLost();
      keepReading(() => draw[key]?.(data));
      if (ALERT_SOURCES.includes(key)) updateAlerts();
    };
    show(await (NATIONAL[key] || LOCAL[key] || ON_DEMAND[key].fetch)(request.signal, (data) => { show(data); if (!request.signal.aborted) panel.renderSource(key); }));
    if (request.signal.aborted) return;
  } catch (error) {
    if (request.signal.aborted) return;
    console.error(`Loading ${key} failed`, error);
    // A failed background refresh keeps what is on screen; every reading carries its own time.
    source.status = error.status ?? null;
    tellLost();
    if (quiet && source.state === 'ready') {
      Object.assign(source, { time: Date.now(), failing: true });
      if (ALERT_SOURCES.includes(key)) updateAlerts();
      return;
    }
    // Tried again without a word, and still nothing: what is on the screen says so already.
    if (quiet && source.state === 'error') { source.error = error.message; return; }
    Object.assign(source, { state: 'error', error: error.message });
    if (ALERT_SOURCES.includes(key)) updateAlerts();
    if (key === 'scenes') compare.refresh();
  }
  panel.renderSource(key);
  updateSwitches();
  report.draw();
  if (asked.has(key)) answerAgain();
  showShared(key);
  look.refresh();
  model.refresh();
}

// --- Alerts --------------------------------------------------------------------------------------

/** Every source that can say that something serious is going on, and what it is called when it fails. */
const ALERT_NAMES = { warnings: 'official warnings', spot: 'official warnings here', away: 'warnings in Germany and Austria', forecast: 'forecast', lightning: 'lightning', radiation: 'radiation', quakes: 'earthquakes', kp: 'solar storms', traffic: 'accidents' };
const ALERT_SOURCES = Object.keys(ALERT_NAMES);
// An answer that was saved earlier may miss what has happened since, so it counts as not read.
const ALERT_URLS = { forecast: /\/v1\/forecast|forecast::edited|locationforecast/, radiation: /external-radiation/, quakes: /earthquake\.usgs/, kp: /planetary-k-index/, traffic: /traffic-announcements/ };
window.addEventListener('saved-answer', ({ detail }) => {
  const key = Object.keys(ALERT_URLS).find((name) => ALERT_URLS[name].test(detail.url));
  if (key) app.sources[key].savedAt = detail.time;
  // Whatever asked for it, its section says that the answer is old.
  const asker = detail.signal && Object.keys(requests).find((name) => requests[name]?.signal === detail.signal);
  if (asker) app.sources[asker].oldFrom = Math.min(app.sources[asker].oldFrom ?? Infinity, detail.time);
});
let known = null; // the outlines of the warning regions
let naming = null;

/** The outlines are big, so they are only fetched once there is a warning to place. */
function nameRegions() {
  if (known || naming || !app.sources.warnings.data?.alerts.some((a) => a.regions.length)) return;
  naming = loadRegions().then((regions) => { known = regions; }, (error) => console.error('The warning regions did not load', error)).finally(() => { naming = null; updateAlerts(); });
}

/** The route and the planned trip, as far as they leave the area: warnings there matter too. */
let onTheRoad = { key: [], places: [] };
function routePlaces() {
  const trip = app.trip?.list?.[app.trip.picked];
  const { points } = app.route;
  const key = [points, trip, app.center.lat, app.center.lon, app.radius];
  if (key.some((one, i) => one !== onTheRoad.key[i])) {
    onTheRoad = { key, places: [
      points.length > 1 && routePlace('your route', points, app.center, app.radius),
      trip && routePlace('your trip', trip.legs.flatMap((leg) => leg.points || []), app.center, app.radius),
    ].filter(Boolean) };
  }
  for (const place of onTheRoad.places) if (place.name === 'your route') place.underway = follower.active;
  return onTheRoad.places;
}

/** Where else warnings matter. The open area may be a saved one: that one is "here". */
const otherPlaces = () => [...routePlaces(), ...app.saved.filter((area) => distance(area, app.center) > 1000)];
let awayPlan = null; // what was last asked of Germany and Austria

/** Puts together everything urgent from what has loaded, and shows it everywhere it is shown. */
const updateAlerts = debounce(() => {
  const data = (key) => (app.sources[key].state === 'ready' ? app.sources[key].data : null);
  const official = data('warnings');
  const places = otherPlaces();
  const away = data('away');
  // A new route or saved area may lead somewhere that has not been asked about.
  if (awayPlan && app.sources.away.state !== 'loading' && plansAway(app.center, places).key !== awayPlan.key) load('away', { quiet: true });
  const spot = { ...data('spot'), whole: Boolean(away?.germany), asked: asksSpot(app.center), loading: ['idle', 'loading'].includes(app.sources.spot.state) || Date.now() - app.sources.spot.read > 1800 * SECOND, error: app.sources.spot.state === 'error' || (app.sources.spot.failing && Date.now() - app.sources.spot.read > 1800 * SECOND) };
  const covered = isCovered(app.center) || Boolean(spot.country);
  const own = ownAlerts({ hours: data('forecast')?.hours, strokes: data('lightning') || [], radiation: data('radiation') || [], quakes: data('quakes') || [], kp: data('kp') || [], traffic: data('traffic') || [] }, app.center, app.radius);
  const stopping = driveAlerts(app.trip?.drive?.view, isDriving()).map((alert) => ({ ...alert, act: { label: 'Find a way around', run: () => app.goAround(alert.notice) } }));
  // One that is on the way need not be told about twice.
  const onWay = new Set(stopping.map((alert) => `traffic|${alert.notice.id}`));
  const all = sortAlerts(placeAlerts(atPlaces([...(official?.alerts || []), ...joinSpot(spot.alerts, away?.alerts), ...own.filter((alert) => !onWay.has(alert.id)), ...stopping], places, known), app.center, app.radius, known, Date.now(), app.activity === 'swimming'))
    .map((alert) => (alert.kind === 'fire' && alert.point && alert.here ? { ...alert, smoke: smokeText(data('forecast')?.hours) } : alert));
  const alerts = joinAlerts(all);
  const isUnread = (key) => app.sources[key].state === 'error' || app.sources[key].failing || app.sources[key].savedAt || (key === 'radiation' && doseIsOld(data(key) || []));
  const states = Object.fromEntries(ALERT_SOURCES.map((key) => [key, isUnread(key) ? 'failed' : app.sources[key].state === 'ready' ? 'ready' : 'waiting']));
  const checks = quietChecks({ states, alerts, center: app.center, station: (data('radiation') || []).some((one) => distance(one, app.center) <= NEAR_RADIATION) });
  const missed = [...(away?.failed || []).map((name) => `warnings in ${name}`), ...unreadParts(official).map((part) => `${part.label}${part.time ? ` (last read ${formatTime(part.time)})` : ''}`), ...ALERT_SOURCES.filter(isUnread).map((key) => `${ALERT_NAMES[key]}${app.sources[key].savedAt ? ` (saved ${formatTime(app.sources[key].savedAt)})` : ''}`)];
  const times = spot.country ? [app.sources.spot.time] : partsFor(app.center).map((key) => official?.parts[key]?.time);
  const now = data('forecast')?.now;
  app.watching = {
    ready: Boolean(official), places, all, alerts, known, covered, spot, unread: missed, official: officialPages([...(away?.failed?.length ? ['away'] : []), ...(unreadParts(official).length ? ['warnings'] : []), ...ALERT_SOURCES.filter(isUnread)], app.center), quiet: checks.quiet.map((key) => ALERT_NAMES[key]), waiting: checks.waiting.map((key) => ALERT_NAMES[key]), checked: times.every(Boolean) ? Math.min(...times) : null,
    head: headline({ alerts, warnings: official, state: app.sources.warnings.state, center: app.center, known, spot, placing: Boolean(naming) }),
    weather: now ? `${formatTemp(now.temp)}, wind ${formatWind(now.wind)}` : '',
  };
  drawAlertBar();
  nameGrip();
  if (!watch.showing) popup.show(extreme(all));
  if (app.layers.has('warnings')) drawWarnings();
  panel.render('hazards', 'glance', 'saved');
  watch.update();
}, 150);

function drawAlertBar() {
  const { head } = app.watching;
  const bar = $('alert-bar');
  bar.className = `alert-bar ${head.level == null ? (head.failed ? 'failed' : '') : `level-${head.level}`}`;
  $('alert-open').replaceChildren(...[
    head.level != null && el('b', { class: head.level < 4 ? `level level-${head.level}` : null }, LEVELS[head.level].name), el('span', { class: 'alert-text' }, head.text), head.more > 0 && el('span', { class: 'alert-count' }, `+${head.more} more`),
    head.saved && el('span', { class: `alert-saved level-${head.saved.level}` }, `${LEVELS[head.saved.level].name}: ${head.saved.name}`),
    head.level != null && head.failed && el('b', { class: 'alert-count' }, app.watching.checked ? `Old: read ${formatTime(app.watching.checked)}` : 'Not all read'),
  ].filter(Boolean));
}
const drawWarnings = () => warnings.set(regionLevels(app.watching.all), known, app.watching.all.filter((a) => a.point && a.kind !== 'accident'), app.watching.all.filter((a) => a.outline && (a.level > 0 || a.grade > 0) && !(a.from > Date.now() + 24 * 3600000)));

/** Reads everything urgent again now. */
function checkAlerts() {
  ALERT_SOURCES.forEach((key) => { if (app.sources[key].state !== 'loading') load(key, { quiet: app.sources[key].state === 'ready' }); });
}
const FINLAND = [[59.4, 19.1], [70.1, 31.6]];
function showFinland() {
  setLayer('warnings', true);
  seeMap();
  map.fitBounds(FINLAND);
}
function showAlert(alert) {
  setLayer('warnings', true);
  seeMap();
  if (alert.point) return map.setView(alert.point, Math.max(6, Math.min(map.getZoom(), 9)));
  const points = [alert.outline, ...alert.regions.map((id) => known?.get(id)?.geometry)].flatMap((shape) => shape?.coordinates.flat(2) || []).map(([lon, lat]) => [lat, lon]);
  map.fitBounds(points.length ? points : FINLAND);
}
/** Danger to life comes up by itself, once. Everything less waits in the bar. */
const popup = createPopup({
  emergency: () => app.openEmergency(),
  listen: () => listenButton(app.player, app.center),
  details(alert) { app.openAlerts.add(alert.id); app.openAlerts.add(joinAlerts(app.watching.all).find((a) => a.kind === alert.kind)?.id); openAlertsNow(); },
});
const watch = createWatch({
  read: () => app.watching,
  area: () => app,
  move: (center) => setArea(center),
  check: checkAlerts,
  changed(on) {
    $('watch').textContent = on ? 'Watching' : 'Watch';
    $('watch').setAttribute('aria-pressed', String(on));
  },
  raised: (alerts) => flash(`New: ${alerts.slice(0, 3).map((a) => `${LEVELS[a.level].name}, ${a.title}, ${when(a)}`).join('. ')}`),
  show: showAlert,
  jump: (...to) => app.jump(...to),
  near: (alert) => app.nearHere(alert),
  emergency: () => app.openEmergency(),
});

function setArea(center, radius = app.radius, name = null, options = {}) {
  if (!validPoint(center.lat, center.lon)) return;
  if (app.loops.state !== 'idle') app.clearLoops();
  app.center = { lat: center.lat, lon: center.lon };
  app.radius = radius;
  app.placeName = name || townAt(towns, app.center);
  $('radius').value = String(radius / 1000);
  $('area-point').textContent = `${center.lat.toFixed(4)}, ${center.lon.toFixed(4)}`;
  $('area-hint').hidden = false;
  $('ghost')?.remove();
  area.set(app.center, radius);
  area.fit(options);
  offerSpot();
  saveState();
  watch.moved();
  updateAlerts();
  addCityCameras();
  // Drop the old area's places so they are never shown for the new one.
  app.sources.places.data = null;
  drawPlaces();
  // Marked as loading at once, but fetched after a moment, so that quick changes cause one request.
  Object.keys(LOCAL).forEach((key) => {
    requests[key]?.abort();
    app.sources[key].state = 'loading';
  });
  settled = false;
  app.posts = noPosts();
  clearScene();
  scenePictures.forEach(({ url }) => URL.revokeObjectURL(url));
  scenePictures.clear();
  for (const [key, { wide }] of Object.entries(ON_DEMAND)) {
    if (wide) continue;
    requests[key]?.abort();
    Object.assign(app.sources[key], { state: 'idle', data: null });
    draw[key]?.([]);
  }
  loadLocalSoon();
  panel.render();
  markLayers();
  // However the place was chosen, the first question is answered.
  if (started && app.welcomeStep === 'open') { app.isNew = true; app.welcome('done'); }
}
let started = false;

let gridRequest;
const updateGrid = debounce(async () => {
  if (!GRIDS.some((key) => app.layers.has(key))) return;
  gridRequest?.abort();
  const { signal } = gridRequest = new AbortController();
  const size = map.getSize();
  const steps = [1, 3, 5, 7].map((n) => n / 8);
  const points = steps.flatMap((y) => steps.map((x) => {
    const { lat, lng } = map.containerPointToLatLng([size.x * x, size.y * y]).wrap();
    return { lat: Number(lat.toFixed(3)), lon: Number(lng.toFixed(3)) };
  })).filter((p) => validPoint(p.lat, p.lon));
  try {
    const temperatures = await fetchTemperatures(points, signal);
    if (signal.aborted) return;
    grid.set(gridLabels(temperatures));
    winds.set(windLabels(temperatures));
    setNotice('grid', null);
  } catch (error) {
    if (!signal.aborted) setNotice('grid', `The weather grid did not load: ${error.message}.`);
  }
}, 700);
map.on('moveend', updateGrid);

// --- Saved areas ----------------------------------------------------------------------------------

function keepSaved() {
  app.comparison = { state: 'idle', forecasts: [] };
  lifeRequest?.abort();
  app.sideBySide = { state: 'idle' };
  if (!store.set('saved', app.saved)) flash('This browser does not allow saving.');
  panel.render('saved');
  updateAlerts();
}
/** The saved area that is on the screen, if there is one. */
function savedHere() { return app.saved.find((area) => area.radius === app.radius && distance(area, app.center) < 50); }
function saveArea(name) {
  const old = savedHere();
  if (old) Object.assign(old, { name: name || old.name, activity: app.activity });
  else app.saved.push({ name: name || app.placeName || `${app.center.lat.toFixed(3)}, ${app.center.lon.toFixed(3)}`, ...app.center, radius: app.radius, activity: app.activity });
  keepSaved();
  return old;
}
function deleteSaved(index) {
  const [area] = app.saved.splice(index, 1);
  keepSaved();
  undoable(`Deleted ${area.name}.`, () => { app.saved.splice(index, 0, area); keepSaved(); });
}
async function compareSaved() {
  app.comparison = { state: 'loading', forecasts: [] };
  panel.render('saved');
  const areas = app.saved.slice();
  const results = await Promise.allSettled(areas.map((saved) => fetchForecast(saved)));
  app.comparison = { state: 'ready', forecasts: areas.map((saved, i) => ({ area: saved, forecast: results[i].value || null })) };
  panel.render('saved');
}
/** The area on the screen and the saved ones. */
function areasToCompare() {
  const here = { ...app.center, name: app.placeName || `${app.center.lat.toFixed(3)}, ${app.center.lon.toFixed(3)}` };
  return [...(app.saved.some((area) => distance(area, here) < 100) ? [] : [here]), ...app.saved];
}
let lifeRequest = null;
async function compareLife() {
  lifeRequest?.abort();
  const { signal } = lifeRequest = new AbortController();
  const show = (state) => { if (!signal.aborted) { app.sideBySide = state; panel.render('saved'); report.draw(); } };
  const { MOST_AREAS, fetchSideBySide, sideTables } = await import('./side-by-side.js');
  const areas = areasToCompare().slice(0, MOST_AREAS);
  show({ state: 'loading' });
  try {
    show({ state: 'ready', areas, tables: sideTables(await fetchSideBySide(areas, signal)), more: areasToCompare().length > MOST_AREAS });
  } catch (error) {
    show({ state: 'error', error: error.message });
  }
}
function openSaved(saved) {
  if (Object.hasOwn(ACTIVITIES, saved.activity)) setActivity(saved.activity);
  setArea(saved, saved.radius, saved.name);
}

// --- What is on -----------------------------------------------------------------------------------

const reachMetres = () => REACHES[app.calendar.reach][1] ?? app.radius;
function happeningsNear() {
  const { happenings: list, events: city, tickets } = app.sources;
  return comingNear([...app.calendars.flatMap(({ items }) => items), ...(list.data?.items || []), ...(tickets.data?.items || []), ...(city.data?.items || []).map(fromCity)], app.center, reachMetres());
}
/** The pins are what the list shows. */
function drawHappenings() {
  events.set(chosenOnes(happeningsNear().filter((item) => item.lat !== undefined), app.calendar));
}
/** The next one worth a trip, in the coming two weeks, for the overview. */
function nextHappening() {
  const [first, ...others] = comingNear([...app.calendars.flatMap(({ items }) => items), ...app.sources.happenings.data.items], app.center, 50000).filter((item) => !isLong(item) && !item.cancelled && item.start < Date.now() + 14 * 86400000);
  return first && `${first.name}, ${whenText(first)}${others.length ? `, and ${others.length} more in two weeks` : ''}`;
}
/** change: {month, day, until, kind, reach}. Asks again only where the answer depends on it. */
function chooseCalendar(change) {
  const before = { ...app.calendar };
  Object.assign(app.calendar, 'day' in change && { until: null, evening: false }, change);
  if (change.reach) store.set('reach', change.reach);
  const { day, until, month, reach } = app.calendar;
  if ((day !== before.day || until !== before.until) && hasSource('events', app.center, app.radius)) load('events');
  if (app.ticketKey && (month !== before.month || reach !== before.reach)) load('tickets');
  drawHappenings();
  panel.render('events');
}
/** The days that one answer of the city's list covers: three from today when none is chosen. */
function daysFrom(first, until) {
  const today = calendarDayKey(Date.now());
  if (!first) return [today, addDays(today, 1), addDays(today, 2)];
  return until && until !== first ? [first, until] : [first];
}
/** Are the city's events of these days here? If not, they are asked for. For the search box, which leaves the calendar as it is. */
function hasDays(first, until) {
  const { data, state } = app.sources.events;
  if (!hasSource('events', app.center, app.radius) || state === 'error' || (data && daysFrom(first, until).every((day) => data.days?.includes(day)))) return true;
  if (data && state !== 'loading') { askedDays = [first, until]; load('events'); }
  return false;
}
async function readEventList(signal) {
  return readHappenings(await fetchJson(new URL('../data/happenings.json', import.meta.url).href, { signal }));
}
/** The month on the screen and the one after it, or nothing without a key. */
async function fetchTickets(signal) {
  if (!app.ticketKey) return { items: [], total: 0 };
  const { month } = app.calendar;
  return ticketsAround(app.center, reachMetres(), monthStart(month), monthStart(addMonths(month, 2)), signal);
}
async function ticketsAround(center, metres, from, to, signal) {
  return normalizeTickets(await fetchJson(ticketUrl(app.ticketKey, center, metres, Math.max(Date.now(), from), to), { signal }));
}
function setTicketKey(key) {
  app.ticketKey = key.trim();
  store.set('ticketKey', app.ticketKey);
  load('tickets');
}
function showHappening(item) {
  if (!app.happeningsNear().some(({ id }) => id === item.id)) return;
  // Found by a search, it may be hidden by what is chosen in the calendar.
  if (!chosenOnes([item], app.calendar).length) chooseCalendar({ day: null, kind: '' });
  app.showMoving('events', item);
}
function keepHappening(item) {
  download(`${item.name.replace(/[^\p{L}\d ]/gu, '').slice(0, 40)}.ics`, 'text/calendar', calendarFile([{ at: item.start, title: item.name, text: [item.about, item.url].filter(Boolean).join('\n'), place: item.place, until: item.end || item.start + 2 * 3600000, before: 60, ...(item.allDay && { days: [item.first, addDays(item.last, 1)] }) }]));
}
function keepCalendars() {
  if (!store.set('calendars', app.calendars)) flash('The calendar does not fit in this browser’s storage, so it is here only until you close the page.');
  drawHappenings();
  panel.render('events', 'newsnow', 'glance');
}
async function importCalendar(file) {
  try {
    const { items, repeating } = readCalendarFile(await file.text());
    if (!items.length) return flash(`${file.name} has nothing ahead.`);
    const name = file.name.replace(/\.ics$/i, '').slice(0, 60);
    app.calendars = [...app.calendars.filter((one) => one.name !== name), { name, items }];
    keepCalendars();
    flash(`${items.length} coming events from ${name}.${repeating ? ` ${repeating} repeat: only their first time is shown.` : ''}`);
  } catch (error) {
    flash(`${file.name} could not be read: ${error.message}.`);
  }
}
function removeCalendar(index) {
  app.calendars.splice(index, 1);
  keepCalendars();
}

// --- Notes: the user's own in this browser, or shared with the team ---------------------------------

const act = (text, onclick) => el('button', { type: 'button', class: 'btn', onclick }, text);

function notesChanged() {
  notesLayer.set(app.allNotes());
  panel.render('notes', 'glance');
}
function keepNotes() {
  if (!store.set('notes', app.notes)) flash('This browser does not allow saving, so export your notes before you close the page.');
  notesChanged();
}

/** A form on the map, for a new note at a point or for an existing one. */
function editNote(note) {
  seeMap();
  setLayer('notes', true);
  map.closePopup();
  const inTeam = Boolean(app.teamwork.team);
  const kind = el('select', { 'aria-label': 'Kind of note' }, Object.entries(NOTE_KINDS).map(([key, k]) => option(key, k.label, key === (note.kind || 'note'))));
  const text = el('textarea', { rows: '3', maxlength: String(MAX_TEXT), placeholder: 'What is here?', 'aria-label': 'Note' });
  text.value = note.text || '';
  const share = el('input', { type: 'checkbox', checked: note.id ? note.shared : inTeam });
  let at = { lat: note.lat, lon: note.lon };
  const box = L.popup({ closeButton: false, minWidth: 230, closeOnClick: false, autoClose: false, offset: [0, -6] }).setLatLng(at);
  const pin = notePin({ ...note, kind: note.kind || 'note' }, { draggable: true, autoPan: true }).addTo(map);
  pin.on('drag', () => {
    const { lat, lng } = pin.getLatLng();
    at = { lat, lon: lng };
    box.setLatLng(at);
    card.mark(at);
  }).on('dragend', () => card.settle());
  notesLayer.hide(note.id);
  box.on('remove', () => { pin.remove(); notesLayer.hide(null); });
  const save = (event) => {
    event.preventDefault();
    box.remove();
    putNote({ id: note.id, ...at, kind: kind.value, text: text.value, fixes: at.lat === note.lat && at.lon === note.lon ? note.fixes : undefined }, inTeam && share.checked, note.shared);
  };
  box.setContent(el('form', { class: 'note-form', onsubmit: save }, kind, text, el('p', { class: 'dim' }, 'Drag the pin to move it.'), inTeam && el('label', { class: 'check' }, share, 'Share with the team'),
    el('div', { class: 'actions' }, el('button', { type: 'submit', class: 'btn' }, 'Save'), act('Cancel', () => box.remove()))));
  box.openOn(map);
  // The keyboard would cover the pin, which may be what somebody came to move.
  if (!note.id || !matchMedia('(pointer: coarse)').matches) text.focus();
}

function putNote(note, shared, wasShared = false) {
  // Moving between "only me" and "the team" makes a new note, so that the two never share an id.
  const moved = note.id && shared !== wasShared;
  const next = cleanNote({ ...note, id: note.id && !moved ? note.id : newId(), at: Date.now() });
  if (moved) dropNote({ ...note, shared: wasShared });
  if (shared) app.teamwork.putNote(next);
  else {
    app.notes = [...app.notes.filter((n) => n.id !== next.id), next];
    keepNotes();
  }
}
function dropNote(note) {
  if (note.shared) app.teamwork.dropItem({ id: note.id, type: 'note' });
  else {
    app.notes = app.notes.filter((n) => n.id !== note.id);
    keepNotes();
  }
}
function keepLinkNotes() {
  app.notes = [...app.notes, ...app.linkNotes];
  app.linkNotes = [];
  keepNotes();
}
function noteActions(note) {
  const go = act('Directions', () => { map.closePopup(); app.directionsTo({ id: 'chosen', kind: 'place', lat: note.lat, lon: note.lon, name: noteName(note) }); });
  if (note.fromLink) {
    const drop = () => { map.closePopup(); app.linkNotes = app.linkNotes.filter((other) => other.id !== note.id); };
    return [go, act('Keep', () => { drop(); putNote({ ...note, id: null }, false); }), act('Hide', () => { drop(); notesChanged(); })];
  }
  return [
    go, act('Edit', () => editNote(note)),
    note.fixes && !note.fromLink && act('Measure again', () => { map.closePopup(); instruments.start('position', note); }),
    note.shared && act('Keep a copy', () => { map.closePopup(); putNote({ ...note, id: null }, false); flash('Copied to your own notes.'); }),
    act('Delete', () => {
      if (note.shared && !confirm('Delete this note for the whole team?')) return;
      map.closePopup();
      dropNote(note);
      if (!note.shared) undoable(`Deleted ${noteName(note)}.`, () => { app.notes = [...app.notes, note]; keepNotes(); });
    }),
  ].filter(Boolean);
}
function showNote(note) {
  setLayer('notes', true);
  focus(note);
  notesLayer.show(note.id);
}

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function exportNotes() {
  download('Notes.gpx', 'application/gpx+xml', notesToGpx(app.allNotes().map((note) => ({ ...note, title: NOTE_KINDS[note.kind].label }))));
}
function exportData() {
  download(`area-map-${new Date().toISOString().slice(0, 10)}.json`, 'application/json', writeBackup({ ...app, settings: settings.own, tracks: recorder.list, myRoutes: app.myRoutes }));
}
/** Adds to what is here; nothing is overwritten, except notes that are newer in the file. */
async function importData(file) {
  try {
    const data = readBackup(await file.text());
    const tracks = recorder.take(data.tracks); // first, because the browser may have no room for them
    panel.render('tracks');
    const same = (a, b) => a.name === b.name && a.lat === b.lat && a.lon === b.lon;
    const areas = data.saved.filter((area) => !app.saved.some((other) => same(area, other)));
    const notes = data.notes.filter((note) => !app.notes.some((other) => other.id === note.id && other.at >= note.at));
    app.saved.push(...areas);
    keepSaved();
    settings.take(data.settings);
    if (data.home && !app.home) { app.home = data.home; store.set('home', app.home); }
    app.keptCameras = [...new Set([...app.keptCameras, ...data.keptCameras])];
    store.set('keptCameras', app.keptCameras);
    for (const ride of data.keptRides) if (!app.keptRides.some((one) => rideKey(one) === rideKey(ride))) app.keptRides = [...app.keptRides, ride];
    keepSets(data.layerSets.reduce((sets, set) => withSet(sets, set) || sets, app.layerSets));
    app.keptRoads = [...new Set([...app.keptRoads, ...data.keptRoads])];
    store.set('keptRides', app.keptRides);
    store.set('keptRoads', app.keptRoads);
    app.notes = [...app.notes.filter((note) => !notes.some((other) => other.id === note.id)), ...notes];
    keepNotes();
    const lines = data.myRoutes.filter((route) => !app.myRoutes.some((other) => other.path === route.path));
    keepMyRoutes([...app.myRoutes, ...lines]);
    const route = data.route.points.length > 1 && !app.route.points.length;
    if (route) { keepRoute(); setRoute(data.route.points, data.route.name); }
    flash(`Imported. New areas: ${areas.length}, notes: ${notes.length}, tracks: ${tracks}, saved routes: ${lines.length}${route ? ', and a route' : data.route.points.length ? '. Your own route was kept' : ''}.`);
  } catch (error) {
    flash(`Could not import ${file.name}: ${error.message}.`);
  }
}

// --- Team -----------------------------------------------------------------------------------------

function teamChanged(what) {
  const { team, sharing, me } = app.teamwork;
  assignColors(team ? [me.id, ...team.people.keys()] : []);
  ({ mode: teamPanel.mode, status: teamPanel.status, people: teamPanel.people, log: teamPanel.messages })[what]();
  if (what === 'mode') setUnread(0);
  if (what === 'mode' && team) setLayer('team', true);
  if (what === 'mode' || what === 'log') {
    teamPanel.routes();
    teamLayer.setRoutes(app.teamwork.routes().filter((route) => !app.teamwork.isMine(route)));
    notesChanged();
  }
  if (what === 'mode' || what === 'people') {
    teamLayer.setPeople(team ? [sharing.until && team.me, ...team.people.values()].filter((person) => person?.place) : []);
    panel.render('glance');
  }
}

let unread = 0;
function setUnread(count) {
  unread = count;
  $('unread').hidden = !count;
  $('unread').textContent = String(count);
}
const teamTabOpen = () => !$('view-team').hidden && !document.body.classList.contains('panel-hidden') && !document.hidden;
function gotMessage(item) {
  // Old messages arrive in one go when joining; only news is worth an interruption.
  if (teamTabOpen() || Date.now() - item.at > 120000) return;
  setUnread(unread + 1);
  if (item.help) return; // It has its own window.
  const { me, sharing } = app.teamwork;
  if (item.ask === me.id && !sharing.until) return flash([`${item.name} asks where you are. `, el('button', { type: 'button', class: 'btn', onclick: () => { sharing.start(60); flash('Your team sees where you are for 1 hour.'); } }, 'Share for 1 hour')]);
  flash(`${item.name}: ${item.text.slice(0, 140)}`);
}

function sendArea() {
  const name = app.placeName || `${app.center.lat.toFixed(4)}, ${app.center.lon.toFixed(4)}`;
  app.teamwork.say(`Area: ${name}, ${app.radius / 1000} km`, { ...app.center, radius: app.radius });
}
function inviteLink() {
  const area = `c=${app.center.lat.toFixed(4)},${app.center.lon.toFixed(4)}&r=${app.radius / 1000}&a=${app.activity}`;
  return `${location.origin}${location.pathname}#${area}&t=${app.teamwork.secret}`;
}
async function copyInvite() {
  try {
    await navigator.clipboard.writeText(inviteLink());
    flash('Invite link copied. Send it only to people you want in the team.');
  } catch {
    prompt('Invite link', inviteLink());
  }
}
function takeRoute(points, name) {
  keepRoute();
  setRoute(points, name || null);
  app.fitRoute();
}

// --- Route ----------------------------------------------------------------------------------------

// The paths are OpenStreetMap's, also when the map under them is not.
let pathsCredited = false;
function creditPaths(on) {
  if (on === pathsCredited) return;
  pathsCredited = on;
  map.attributionControl[on ? 'addAttribution' : 'removeAttribution'](OSM);
}

function drawRoute() {
  const { points, drawing } = app.route;
  const chosen = drawing ? app.route.stops.indexOf(chosenStop) : -1;
  routeLayer.set(app.route.stops, drawing, chosen);
  $('draw-remove').hidden = chosen < 0;
  $('draw-remove').textContent = `Remove point ${chosen + 1}`;
  $('draw-follow').parentElement.hidden = chosen >= 0;
  $('draw-bar').hidden = !drawing;
  $('draw-length').textContent = points.length > 1 ? formatDistance(routeLength(points)) : `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} ${points.length ? 'the next point' : 'the map'}`;
  $('draw-state').textContent = seeking.size ? 'Finding the path…' : app.route.straight || '';
  $('draw-undo').disabled = !points.length && !steps.size;
  $('draw').setAttribute('aria-pressed', String(drawing));
  $('map').classList.toggle('drawing', drawing || measure.active());
  creditPaths(app.route.stops.some(({ leg }) => leg?.length));
  panel.render('glance', 'route', 'underfoot', 'risks', 'past', 'onway', 'along', 'summary', 'tripplan');
  teamPanel.routes();
}

/** Replaces the whole route. Every point becomes a stop, unless `indexes` says which are. */
const setRoute = (points, name, keep, indexes = null) => setStops(toStops(points, indexes), name, keep);

/** guide: what the trip knows that the route was made of: {turns, speed, mode, named: stops with names, changed: on the way}. */
/**
 * Of a file with hundreds of points, some can be grasped: fewer with a finger, which would hit them when it moves the map.
 * The line stays as it is, and between them more can be added.
 */
const inReach = (stops) => (stops.length > 80 ? mergeStops(stops, matchMedia('(pointer: coarse)').matches ? 15 : 40) : stops);
const storeRoute = () => {
  const { points, name, stops, guide, from } = app.route;
  store.set('route', points.length ? { points, name, stops: stopIndexes(stops), guide, from } : null);
};
const steps = createSteps(); // for Undo, until another route takes this one's place
function setStops(stops, name = app.route.name, keep = true, straight = null, guide = null, mine = false) {
  if (!mine) {
    steps.clear();
    app.route.from = null;
  }
  if (app.route.drawing && !mine) stops = inReach(stops);
  const points = flatten(stops);
  clearAhead();
  Object.assign(app.route, { points, stops, name, straight, guide, error: null, elevation: { state: points.length > 1 ? 'loading' : 'idle' }, ground: { state: 'idle' }, works: { state: 'idle' }, risks: { state: 'idle' }, past: { state: 'idle' }, ahead: { state: 'idle' } });
  drawAccidents();
  drawHeritage();
  Object.values(journeyRequests).forEach((request) => request.abort());
  if (keep) storeRoute();
  drawRoute();
  elevationRequest?.abort();
  if (points.length > 1) { loadElevationSoon(); wakeSoon(); }
  follower.routeChanged();
  updateAlerts();
}

// Steps whose path is being looked for. A step is drawn straight until its path is known.
const seeking = new Set();
/** What the city has closed, for finding ways that go around it. Null when that is not known in time. */
const closedAround = (point) => fetchStreetWorks(point, AbortSignal.timeout(8000)).catch(() => null);
const pathBetween = createPathfinder(fetchWays, async (box) => Boolean(await savedWays(box)), closedAround, shutWays);
async function followPath(stop) {
  const start = app.route.stops[app.route.stops.indexOf(stop) - 1];
  if (!app.follow || !start) return;
  const current = () => { const at = app.route.stops.indexOf(stop); return at > 0 && app.route.stops[at - 1] === start ? at : 0; };
  seeking.add(stop);
  drawRoute();
  let leg = null;
  let problem = null;
  try {
    leg = await pathBetween(start, stop, app.activity === 'cycling' ? 'bike' : 'foot');
  } catch (error) {
    problem = `Straight line: ${error.message}`;
  }
  seeking.delete(stop);
  // Somebody may have moved, undone or replaced this step in the meantime.
  const at = current();
  if (!at) return drawRoute();
  if (problem) {
    app.route.straight = problem;
    return drawRoute();
  }
  // The stop objects stay the same, because other searches still look for them.
  stop.leg = leg;
  setStops([...app.route.stops], app.route.name, true, app.route.straight, null, true);
}
/** A change made by hand. */
function editStops(next) {
  steps.keep(app.route.stops, { seeking: [...seeking], guide: app.route.guide });
  setStops(next, app.route.name, true, null, null, true);
}
function addStop(point) {
  const stop = { ...point };
  editStops([...app.route.stops, stop]);
  followPath(stop);
}
const inView = (point) => map.getBounds().contains(point);
function moveStop(index, point) {
  const { stops, moved, next } = pullStop(app.route.stops, index, point, inView);
  if (app.route.stops[index] === chosenStop) chosenStop = moved;
  editStops(stops);
  [moved, next].filter(Boolean).forEach(followPath);
}
/** A point between two others. Only tapped, not pulled out of the line (`split`), it divides the way that is there. */
function insertStop(index, point, split) {
  const old = app.route.stops[index];
  if (split) {
    const { stops, moved, next } = pullStop(app.route.stops, index, point, inView, split);
    chosenStop = moved;
    editStops(stops);
    return [moved, next].forEach(followPath);
  }
  const { lat, lon, before, after } = point;
  const stop = chosenStop = { lat, lon, leg: before };
  const next = { ...old, leg: after };
  editStops([...app.route.stops.slice(0, index), stop, next, ...app.route.stops.slice(index + 1)]);
  return seeking.has(old) && [stop, next].forEach(followPath);
}
function removeStop(index) {
  const next = app.route.stops[index + 1] && { ...app.route.stops[index + 1], leg: [] };
  editStops([...app.route.stops.slice(0, index), ...(next ? [next] : []), ...app.route.stops.slice(index + 2)]);
  if (next) followPath(next);
}

let elevationRequest;
async function loadElevation() {
  elevationRequest?.abort();
  const { signal } = elevationRequest = new AbortController();
  const samples = sampleRoute(app.route.points, 100);
  if (!samples.length) return;
  app.route.elevation = { state: 'loading' };
  panel.render('route');
  try {
    const heights = await fetchElevations(samples, signal);
    if (signal.aborted) return;
    app.route.elevation = { state: 'ready', samples: samples.map((sample, i) => ({ ...sample, height: heights[i] })) };
  } catch (error) {
    if (signal.aborted) return;
    app.route.elevation = { state: 'error', error: error.message };
  }
  panel.render('route', 'onway', 'summary');
  report.draw();
}

// What is underfoot and the weather on the way. Read only while somebody looks at them.
const journeyRequests = {};
const JOURNEY = {
  async ground(points, signal) {
    if (routeLength(points) > MAX_GROUND) throw new Error(`the route is longer than ${MAX_GROUND / 1000} km`);
    return { data: readGround(points, await fetchGround(points, signal)) };
  },
  works: async (points, signal) => ({ data: worksOnWay(points, await fetchStreetWorks(points.find(hasOulu), signal), pathMode()) }),
  risks: async (points, signal) => ({ data: await fetchRouteAccidents(points, signal) }),
  past: async (points, signal) => ({ data: await fetchRouteHeritage(points, signal) }),
  ahead: async (points, signal) => ({ places: await Promise.all(forecastSpots(points).map(async (spot) => ({ ...spot, forecast: await fetchForecast(spot, signal) }))) }),
};
async function loadJourney(key) {
  journeyRequests[key]?.abort();
  const { signal } = journeyRequests[key] = new AbortController();
  const show = (state) => {
    if (signal.aborted) return;
    app.route[key] = { time: Date.now(), ...state };
    if (key === 'ground' && state.state === 'ready') creditPaths(true);
    if (key === 'works') { follower.redraw(); return panel.render('route'); }
    if (key === 'risks') { drawAccidents(); return panel.render('risks'); }
    if (key === 'past') { drawHeritage(); return panel.render('past'); }
    panel.render('underfoot', 'onway', 'summary');
    report.draw();
  };
  show({ state: 'loading' });
  try {
    show({ state: 'ready', ...await JOURNEY[key](app.route.points, signal) });
  } catch (error) {
    show({ state: 'error', error: error.message });
  }
}
function wakeJourney() {
  if (follower.active && !seeking.size) checkClosures();
  if (app.route.points.length < 2 || seeking.size || !(tabOpen('plan') || report.wants('journey'))) return;
  if (app.route.ground.state === 'idle') loadJourney('ground');
  if (app.route.works.state === 'idle' && tabOpen('plan') && app.route.points.some(hasOulu)) loadJourney('works');
  if (app.route.risks.state === 'idle' && tabOpen('plan') && app.route.points.some((point) => hasSource('accidents', point))) loadJourney('risks');
  if (app.route.past.state === 'idle' && tabOpen('plan') && app.route.points.some((point) => hasSource('heritage', point))) loadJourney('past');
  const { state, time } = app.route.ahead;
  if (state === 'idle' || (state === 'ready' && Date.now() - time > 3600 * SECOND)) loadJourney('ahead');
}
const wakeSoon = debounce(() => wake(), 900);
const CLOSURES_EVERY = 10 * 60 * SECOND;
/** While a route is followed, what is closed on it is read whether or not the Plan tab is open, and now and then again. */
async function checkClosures() {
  const { points, works } = app.route;
  if (!points.some(hasOulu) || works.state === 'loading' || works.busy) return;
  if (works.state === 'idle') return loadJourney('works');
  if (navigator.onLine === false || Date.now() - (works.read || works.time) < (works.state === 'error' ? 60 * SECOND : CLOSURES_EVERY)) return;
  works.read = Date.now();
  try {
    // What was known stays until there is something newer.
    const { data } = await JOURNEY.works(points, AbortSignal.timeout(20000));
    if (app.route.works !== works || works.busy) return;
    app.route.works = { state: 'ready', time: Date.now(), data };
    follower.redraw();
    panel.render('route');
  } catch { /* It is tried again. */ }
}
/** Shows where the route has one kind of surface. */
function showSurface(key) {
  const { ground } = app.route;
  ground.shown = key;
  routeLayer.mark(key ? ground.data.pieces[key] : [], key ? SURFACES[key].color : '');
  if (key) { seeMap(); routeLayer.fit(); }
  panel.render('underfoot');
}
const loadElevationSoon = debounce(() => loadElevation(), 900);

const findOnRoute = (kind) => { follower.openMore(false); app.jump('plan', 'along'); app.findAhead(kind); };
const follower = createFollower({
  bar: $('follow-bar'),
  layer: createFollowLayer(map),
  hooks: {
    route: () => ({ points: app.route.points, samples: app.route.elevation.samples, speed: app.route.guide?.speed || ACTIVITIES[app.activity].speed || DEFAULT_SPEED, turns: turnsNow(), named: app.route.guide?.named || [] }),
    next: (at) => [...(app.route.guide?.named || []), ...panel.placesOnRoute()].filter((item) => item.at > at + 30).sort((a, b) => a.at - b.at)[0] || null,
    stopped, newWay, backBy: () => panel.tripPlan.backBy(),
    snapshot: () => ({ stops: app.route.stops, name: app.route.name, guide: app.route.guide }),
    restore: ({ stops, name, guide }) => setStops(stops, name, true, null, guide),
    finds: () => ON_THE_WAY[pathMode()].kinds.slice(0, 5).map((kind) => [SHORT[kind], () => findOnRoute(kind)]),
    shelter: () => (ON_THE_WAY[pathMode()].kinds.includes('shelter') ? () => findOnRoute('shelter') : null),
    closed(at) {
      if (!app.route.points.some(hasOulu)) return null;
      checkClosures();
      const { state, data } = app.route.works;
      return { state, next: closedAhead(data, at) };
    },
    round: () => pathMode() !== 'car',
    // How far it is to each, but not while somebody is using the list.
    moved(at) {
      if (!app.ahead || Math.abs(at - app.ahead.drawn) < 100 || document.activeElement?.closest?.('.on-way')) return;
      app.ahead.drawn = at;
      panel.render('along');
    },
    changed(on) {
      offerSpot();
      if (on) ride.stop();
      document.body.classList.toggle('following', on);
      tellLocate();
      routeLayer.guide(on);
      if (on) {
        measure.set(false);
        if (app.route.drawing) setDrawing(false);
        wholeMap();
        readyOffline();
      } else trailRequest?.abort();
      panel.render('route');
    },
    ready: () => {
      const { ways, stops: kept } = app.trailSaved || {};
      return `${ways ? `Without a connection, new ways are found within ${ROUTE_REACH / 1000} km of the route` : 'New ways need a connection here'}${kept ? ways ? ', and so are places ahead.' : ', but places ahead do not.' : '.'}`;
    },
    say: flash,
  },
});
map.on('dragstart', follower.letGo);
app.follower = follower;

const ride = createRide({
  bar: $('ride-bar'),
  layer: createFollowLayer(map),
  hooks: {
    changed(on, trip) {
      document.body.classList.toggle('following', on);
      tellLocate();
      offerSpot();
      panel.render('directions');
      if (!on) return;
      follower.stop();
      document.body.classList.add('following');
      measure.set(false);
      if (app.route.drawing) setDrawing(false);
      // After a reload the trip itself is not planned again.
      if (!app.trip.to) tripLayer.set(trip, trip.to, []);
      wholeMap();
    },
    stopped,
    async another() {
      const { to } = ride.trip;
      again = true;
      try { await app.planTrip({ to, via: [], from: 'me', when: null, mode: 'transit' }); } finally { again = false; }
      if (app.trip.list.length) app.goAlong(); else flash(app.trip.error || 'No other trip found.');
    },
  },
});
let again = false; // the ride itself asks for a new trip
map.on('dragstart', ride.letGo);
app.ride = ride;

let turnCache = {};
/** The turns of a planned trip come with it; those of a drawn route are where its paths meet. */
function turnsNow() {
  const { guide, points } = app.route;
  if (guide?.turns) return guide.turns;
  if (turnCache.points !== points) turnCache = { points, turns: points.length > 2 ? turnsOnRoute(points) : [] };
  return turnCache.turns;
}
/** Keeps the route for "Bring back", and the one kept before it. */
function remember({ points, stops, name, guide = null, from = null }) {
  const { before: _, ...earlier } = app.routeBefore || {};
  app.routeBefore = { points, stops: stopIndexes(stops), name, guide, from, before: earlier.points ? earlier : null };
  store.set('routeBefore', app.routeBefore);
}
function keepMyRoutes(list) {
  app.myRoutes = list;
  store.set('myRoutes', list.map(packRoute));
  drawOwn('keptroutes');
  markLayers();
  panel.render('route', 'myroutes');
}
/** Keeps your own route when another takes its place. A planned trip is easy to ask for again. */
function keepRoute() {
  if (app.route.points.length > 1 && !app.route.guide) remember(app.route);
}
const pathMode = () => app.route.guide?.mode || (app.activity === 'cycling' ? 'bike' : 'foot');
/** A way on foot or by bike, both ends included. */
async function wayBetween(from, to, mode) {
  try {
    return [from, ...await pathBetween(from, to, mode), to];
  } catch (error) {
    const [trip] = await fetchTrips(from, to, mode).catch(() => []);
    if (!trip) throw error;
    return trip.legs[0].points;
  }
}
/** How to go on from a stop that was measured, when not back the same way. */
const onFrom = (points, side) => side?.back && { spot: spotAt(points, side.back.at), way: side.back.way };
/** From the route to a stop beside it. Right next to it no path is needed. */
const wayAside = async (spot, stop, mode) => {
  const [from, to] = [spot, stop].map(({ lat, lon }) => ({ lat, lon }));
  return distance(from, to) < 25 ? [from, to] : wayBetween(from, to, mode);
};
/** Changes the followed route on the move. kind: 'back' to it, straight to its 'end', a 'stop' on the way, a 'side' trip from the route and back, 'round' what is closed, or 'home' the way you came. */
async function newWay(kind, { place: here, at, behind, stop }) {
  const place = { lat: here.lat, lon: here.lon };
  const { points, stops, name, guide } = app.route;
  const mode = pathMode();
  const since = at || 0;
  const old = { points, indexes: stopIndexes(stops), turns: guide?.turns, named: guide?.named };
  let next;
  if (kind === 'round') {
    // Without stops of its own, every point of a drawn route is one, but those of a recorded track are not.
    const indexes = old.indexes || (routeLength(points) / points.length > 100 ? null : [0, points.length - 1]);
    const { data } = app.route.works;
    next = await goAround(routeFrom({ ...old, indexes, turns: turnsNow() }, since), data.filter(isClosed), mode, pathBetween);
  } else if (kind === 'side') {
    const spot = spotAt(points, Math.max(since, stop.at));
    // The measured way starts where it was best to leave the route, which may be behind you by now.
    const side = stop.at >= since ? stop.side : null;
    const way = side?.way || await wayAside(spot, stop, mode);
    next = routeFrom(sideTrip({ ...old, turns: turnsNow() }, spot, way, stop.name, onFrom(points, side)), since);
  } else if (kind === 'home') {
    const line = [...behind, ...(at === null ? [] : routeUntil(points, at))].reverse();
    const gap = distance(place, line[0]);
    const lead = gap < 40 ? [place] : (await wayBetween(place, line[0], mode).catch(() => [place, line[0]])).slice(0, -1);
    const all = [...lead, ...line];
    next = { points: all, indexes: [0, all.length - 1], turns: null, named: [] };
  } else {
    const spot = kind === 'end' ? { ...points.at(-1), segment: points.length - 2, at: routeLength(points) } : rejoinSpot(points, stop || place, since);
    const target = { lat: spot.lat, lon: spot.lon };
    let lead = await wayBetween(place, stop || target, mode);
    const named = stop ? [{ name: stop.name, at: routeLength(lead) }] : [];
    if (stop && distance(stop, target) > 5) lead = [...lead, ...(await wayBetween(stop, target, mode)).slice(1)];
    next = joinRoute(lead, spot, old);
    next.named.unshift(...named);
  }
  // Somebody may have changed or cleared the route meanwhile.
  if (app.route.points !== points || !follower.active) return;
  keepRoute();
  const title = kind === 'home' ? 'Back to the start' : name;
  follower.carryOn(kind === 'home', () => setStops(toStops(next.points, next.indexes), title, true, null, { turns: next.turns, speed: guide?.speed, mode, named: next.named, changed: true }));
  panel.render('route');
  if (['end', 'stop', 'side', 'round'].includes(kind)) readyOffline();
}
/** Keeps the paths around the followed route, for new ways without a connection. */
let trailRequest;
async function readyOffline() {
  trailRequest?.abort();
  const { signal } = trailRequest = new AbortController();
  app.trailSaved = null;
  const ready = await saveTrail(app.route.points, askMap, stopsToKeep, signal).catch(() => null);
  if (signal.aborted) return;
  app.trailSaved = ready;
  follower.redraw();
}

/** Trips without stops in between. */
async function tripsBetween(from, to, trip, when, signal) {
  try {
    const found = await fetchTrips(from, to, trip.mode, { ...when, access: trip.access }, signal);
    if (found.length || trip.mode !== 'car') return found;
    const { longDrive } = await import('./long-drive.js');
    const long = await longDrive(from, to, when, signal);
    return long ? [long] : [];
  } catch (error) {
    // Without the planner, a short way can still be found along the paths themselves.
    if (signal.aborted || !['foot', 'bike'].includes(trip.mode)) throw error;
    const points = await pathBetween(from, to, trip.mode).then((leg) => [from, ...leg, to]).catch(() => { throw error; });
    const metres = routeLength(points);
    const seconds = metres / (trip.mode === 'bike' ? 4.2 : 1.2);
    const start = Date.now();
    trip.saved = true;
    return [{ mode: trip.mode, start, end: start + seconds * 1000, seconds, metres, changes: 0, legs: [{ ride: false, mode: TRAVEL[trip.mode].label, line: '', from: {}, until: {}, start, end: start + seconds * 1000, metres, points, turns: turnsOnRoute(points) }] }];
  }
}

// --- Directions -----------------------------------------------------------------------------------

const nothingBeside = () => ({ risks: { state: 'idle' }, past: { state: 'idle' } });
const MAX_VIA = 6; // few enough to try every order
const tripLayer = createTripLayer(map, (place) => placePopup(place, { center: app.center, offset: app.localOffset(), arrival: place.arrival }));
let tripRequest;
let stopRequest;
let driveRequest;
let parkRequest;
const OFF_DRIVE = 500; // metres; farther away than this nobody can say how much of the drive is done
const DRIVE_EVERY = 5 * 60000;
/** Whether the drive that Directions shows is under way or about to be. */
function isDriving(now = Date.now()) {
  const shown = app.trip.list?.[app.trip.picked];
  return shown?.mode === 'car' && shown.start < now + 30 * 60000 && now < shown.end + 2 * 3600000;
}
/** The roads change while one drives, so they are checked again as long as the page is open. */
function recheckDrive() {
  const { drive, around } = app.trip;
  if (drive?.state !== 'ready' || around?.state === 'loading' || (document.hidden && !watch.on) || navigator.onLine === false) return;
  if (Date.now() - drive.checked < DRIVE_EVERY || !isDriving() || drive.here > drive.view.length - 500) return;
  app.checkDrive({ quiet: true });
}
let opened = null; // the popup on the map
const whereAmI = (options) => new Promise((resolve, reject) => {
  if (!navigator.geolocation) return reject(new Error('This browser cannot tell where you are.'));
  navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
    (error) => reject(Object.assign(new Error(locationProblem(error)), { blocked: error.code === 1 })), { timeout: 15000, maximumAge: 30000, enableHighAccuracy: true, ...options });
});
function clearAhead() {
  if (!app.ahead) return;
  stopRequest?.abort();
  app.ahead = null;
  tripLayer.offer([]);
  document.body.classList.remove('has-finds');
}
Object.assign(app, {
  /** {to, mode, from: 'me' | 'center' | 'place', origin: that place, when, start, state, list, picked, error, saved, found} */
  trip: { to: null, origin: null, via: [], mode: 'foot', from: store.get('tripFrom', 'me'), access: store.get('tripAccess', 'walk'), when: null, state: 'idle', list: [], picked: 0, beside: nothingBeside() },
  routeBefore: store.get('routeBefore', null),
  directionsTo(place) {
    app.jump('plan', 'directions');
    if (!place) {
      panel.render('directions');
      if (!app.trip.to) $('trip-to')?.focus({ preventScroll: true });
      return;
    }
    // Where a teammate was stays out of what this browser remembers.
    if (place.name && place.name !== 'Home' && !place.passing) store.set('targets', app.targets = [{ lat: place.lat, lon: place.lon, name: place.name }, ...app.targets.filter(({ name }) => name !== place.name)].slice(0, 5));
    const away = distance(app.center, place);
    app.planTrip({ to: { lat: place.lat, lon: place.lon, name: place.name || 'Chosen spot', ...(place.urgent ? { urgent: true } : {}) }, via: [], adding: false, ...(app.trip.to ? {} : { mode: app.activity === 'cycling' ? 'bike' : away > 15000 ? 'car' : 'foot' }) });
  },
  /** Where the directions went last. Only in this browser. */
  targets: store.get('targets', []).filter((place) => validPoint(place?.lat, place?.lon)),
  forgetTargets() { store.set('targets', app.targets = []); panel.render('directions'); },
  /** Places with these letters in their name, of those the page has read: [{place, about}] */
  targetsLike(text) {
    const mine = [...app.saved.map((place) => ({ ...place, kind: 'Saved area' })), ...app.targets.map((place) => ({ ...place, kind: 'Lately' }))].map(({ lat, lon, name, kind }) => ({ name, kind, where: { lat, lon }, distance: distance(app.center, { lat, lon }) }));
    const seen = new Set();
    readTowns();
    const near = findThings(text, [...mine, ...thingsHere().filter(({ name, where }) => name && where)], 12).filter(({ name }) => !seen.has(name) && seen.add(name))
      .map(({ name, kind, where, distance: away }) => ({ place: { lat: where.lat, lon: where.lon, name }, about: `${kind}, ${formatDistance(away)}` }));
    const far = findTowns(towns, text, 2).filter(({ name, exact, weight }) => (exact || (weight >= 2 && near.length < 5) || !near.length) && !seen.has(name)).map((town) => ({ place: { lat: town.lat, lon: town.lon, name: town.name }, about: `${town.about}, ${formatDistance(distance(app.center, town))}`, exact: town.exact }));
    return [...far.filter(({ exact }) => exact), ...near.slice(0, 5), ...far.filter(({ exact }) => !exact)];
  },
  /** From the search field: the destination, or a stop when one is being added. */
  chooseTarget(place) { if (app.trip.adding === 'start') app.directionsFrom(place); else if (app.trip.adding) app.addVia(place); else app.directionsTo(place); },
  addVia(place) {
    if (app.trip.via.length >= MAX_VIA) return flash(`At most ${MAX_VIA} stops.`);
    // One that was found on the way goes where the way passes it, any other after the stops there already are.
    const offered = app.trip.onWay?.list?.find((one) => distance(one, place) < 1);
    app.jump('plan', 'directions');
    app.planTrip({ via: app.trip.via.toSpliced(offered ? offered.part : app.trip.via.length, 0, { lat: place.lat, lon: place.lon, name: place.name || 'Chosen spot' }), adding: false });
  },
  /** Another start than where somebody is. For this trip only: the next one starts from them again. */
  directionsFrom({ lat, lon, name }) {
    app.jump('plan', 'directions');
    const changes = { from: 'place', origin: { lat, lon, name: name || 'Chosen spot' }, adding: false };
    if (app.trip.to) return app.planTrip(changes);
    Object.assign(app.trip, changes, { asked: null, found: null });
    tripLayer.set(null, null, [], app.trip.origin);
    panel.render('directions');
    $('trip-to').focus({ preventScroll: true });
  },
  /** The way back: the start and the end change places, and the stops come in the other order. */
  swapTrip() {
    const { to, onFoot, via, from, origin, start } = app.trip;
    const goal = onFoot?.to || to;
    const back = from === 'place' ? origin : from === 'center' ? { ...app.center, name: app.placeName || 'The centre' } : { lat: start.lat, lon: start.lon, name: 'My location', me: true };
    app.planTrip({ to: back, via: via.filter((stop) => !stop.around).toReversed(), adding: false, ...(goal.me ? { from: 'me', origin: null } : { from: 'place', origin: { lat: goal.lat, lon: goal.lon, name: goal.name } }) });
  },
  /** Opens the search for a stop, when there is a trip to add it to. on: 'start' for another start. */
  addingStop(on = true) {
    parkRequest?.abort();
    Object.assign(app.trip, { adding: on, asked: null, found: null, onWay: null, parking: null });
    tripLayer.offer([]);
    panel.render('directions');
    if (on) $('trip-to').focus({ preventScroll: true });
  },
  /** Looks for a kind of stop along the shown trip. app.trip.onWay: {kind, state, list, best, partial, rough, error}. */
  async findOnWay(kind) {
    if (app.ahead) { clearAhead(); panel.render('along'); }
    stopRequest?.abort();
    const { signal } = stopRequest = new AbortController();
    const { trip } = app;
    const shown = trip.list[trip.picked];
    const onWay = trip.onWay = { kind, state: 'loading', list: [], best: [] };
    tripLayer.offer([]);
    panel.render('directions');
    try {
      const { points } = shown.legs[0];
      const { places, partial, saved } = await findStops(points, kind, shown.mode, signal, app.allPlaces());
      const { places: list, rough } = places.length ? await addDetours(shown, [trip.start, ...trip.via, trip.to], places, signal) : { places };
      if (signal.aborted) return;
      list.sort((a, b) => a.at - b.at);
      Object.assign(onWay, { state: 'ready', list, partial, saved, rough, best: bestStops(list, routeLength(points), app.localOffset()) });
      tripLayer.offer(list);
    } catch (error) {
      if (signal.aborted) return;
      Object.assign(onWay, { state: 'error', error: error.message });
    }
    panel.render('directions');
  },
  /** The same for the route: all of it, or what is ahead while it is followed. app.ahead: as onWay, and {from}. */
  ahead: null,
  pathMode,
  async findAhead(kind) {
    const again = app.ahead?.kind === kind && app.ahead.state === 'ready';
    clearAhead();
    // Pressed again: back to the list of what is chosen in the Places tab.
    if (again) return panel.render('along');
    stopRequest?.abort();
    if (app.trip.onWay) { app.trip.onWay = null; panel.render('directions'); }
    const { signal } = stopRequest = new AbortController();
    const from = follower.at;
    const found = app.ahead = { kind, state: 'loading', list: [], best: [], from, drawn: from };
    panel.render('along');
    try {
      const mode = pathMode();
      const points = from ? routeFrom({ points: app.route.points }, from).points : app.route.points;
      const { places, partial, saved } = await findStops(points, kind, mode, signal, app.allPlaces());
      if (signal.aborted) return;
      const speed = (app.route.guide?.speed || ACTIVITIES[app.activity].speed || DEFAULT_SPEED) / 3.6;
      const pass = (some) => passing(some, { from, start: Math.max(Date.now(), follower.active ? 0 : app.route.start || 0), speed }).sort((a, b) => a.at - b.at);
      const measuring = mode === 'car' ? null : measureSides(points, places, mode, (boxes) => fetchWaysBeside(points, boxes, signal), (app.route.guide?.named || []).map((stop) => stop.at - (from || 0))).then(pass, () => null);
      // Worth a moment, but not a long wait: the list comes without the distances then, and gets them later.
      const measured = await Promise.race([measuring, new Promise((resolve) => { setTimeout(resolve, 2000); })]);
      if (signal.aborted) return;
      const list = measured || pass(places);
      // On the way the next ones matter most, before it those from all along the route.
      Object.assign(found, { state: 'ready', list, partial, saved, best: follower.active ? list.slice(0, 8) : bestStops(list, routeLength(points), app.localOffset()) });
      tripLayer.offer(list);
      document.body.classList.toggle('has-finds', list.length > 0);
      if (!measured) measuring?.then((later) => {
        if (!later || signal.aborted || app.ahead !== found) return;
        const known = new Map(later.map((place) => [place.id, place]));
        for (const place of list) Object.assign(place, known.get(place.id));
        for (const some of [list, found.best]) some.sort((a, b) => a.at - b.at);
        panel.render('along');
      });
    } catch (error) {
      if (signal.aborted) return;
      Object.assign(found, { state: 'error', error: error.message });
    }
    panel.render('along');
  },
  /** Adds a side trip to a place found along the route. */
  async addAhead(place) {
    if (follower.active) return follower.newWay('side', { stop: place });
    const { points, stops, name, guide } = app.route;
    const spot = spotAt(points, place.at);
    app.ahead.adding = place.id;
    panel.render('along');
    try {
      const way = place.side?.way || await wayAside(spot, place, pathMode());
      if (app.route.points !== points) return;
      const next = sideTrip({ points, indexes: stopIndexes(stops), turns: turnsNow(), named: guide?.named }, spot, way, place.name, onFrom(points, place.side));
      const mode = pathMode();
      // The way there can be long, such as around a lake, so this can always be taken back.
      remember({ points, stops, name, guide });
      setStops(toStops(next.points, next.indexes), name, true, null, { speed: guide?.speed, mode, turns: next.turns, named: next.named, changed: true });
      panel.render('route', 'along');
      flash(`${place.name} is now on the route: ${formatDistance(routeLength(next.points) - routeLength(points))} longer.`);
    } catch (error) {
      if (app.ahead) app.ahead.adding = null;
      panel.render('along');
      flash(`No way there: ${error.message}.`);
    }
  },
  showStop(place) {
    follower.letGo();
    seeMap();
    tripLayer.show(place);
  },
  /** Looks for parking near the end of the drive. app.trip.parking: {state, list, rough, partial, all, error}. */
  async findParking() {
    parkRequest?.abort();
    stopRequest?.abort();
    const { signal } = parkRequest = new AbortController();
    const { trip } = app;
    const parking = trip.parking = { state: 'loading', list: [] };
    Object.assign(trip, { onWay: null, adding: false });
    tripLayer.offer([]);
    panel.render('directions');
    try {
      const found = await findParking(trip.onFoot?.to || trip.to, app.allPlaces(), signal);
      if (signal.aborted) return;
      const arrival = trip.list?.[trip.picked]?.end;
      Object.assign(parking, { state: 'ready', ...found, list: found.list.map((place) => ({ ...place, arrival, cost: arrival && payThen(place, arrival + app.localOffset())?.open ? 'free' : place.cost })) });
      tripLayer.offer(parking.list);
      if (parking.list.length) tripLayer.around(trip.onFoot?.to || trip.to, bestParking(parking.list));
    } catch (error) {
      if (signal.aborted) return;
      Object.assign(parking, { state: 'error', error: error.message });
    }
    panel.render('directions');
  },
  /** The drive ends here, and the rest is walked. */
  parkAt(place) {
    const end = app.trip.onFoot?.to || app.trip.to;
    app.planTrip({ to: { lat: place.lat, lon: place.lon, name: place.name || `Parking near ${end.name}` }, onFoot: { to: end, walk: place.walk } });
  },
  /** Looks for the last bus or train of the night to the same place. app.trip.last: {state, trip, gone, through, error}. */
  async lastTonight() {
    const { trip } = app;
    const { signal } = tripRequest;
    const last = trip.last = { state: 'loading' };
    panel.render('directions');
    try {
      const end = nightEnd(Date.now(), app.localOffset());
      const found = lastOne(await tripsBetween(trip.start, trip.to, trip, { time: end, arrive: true }, signal), Date.now(), end);
      Object.assign(last, { state: 'ready', ...found });
    } catch (error) {
      Object.assign(last, { state: 'error', error: error.message });
    }
    if (!signal.aborted) panel.render('directions');
  },
  /** One that is not in the list yet is added to it. */
  showTrip(chosen) {
    const { list } = app.trip;
    app.checkChanges(app.trip, [chosen]);
    let index = list.findIndex((one) => one.start === chosen.start && one.end === chosen.end);
    if (index < 0) index = list.push(chosen) - 1;
    app.pickTrip(index);
    panel.render('directions');
    app.fitTrip();
  },
  tripToCalendar: (trip) => download('Trip.ics', 'text/calendar', calendarFile([tripEvent(trip, app.trip.to.name)])),
  /** {lat, lon, name}, only in this browser and in its backup file. */
  home: store.get('home', null),
  setHome(place) {
    app.home = place && { lat: place.lat, lon: place.lon, name: 'Home' };
    store.set('home', app.home);
    panel.render('directions');
    if (place) flash('Saved as home, in this browser only.');
  },
  async homeIsHere() {
    try { app.setHome(await whereAmI()); } catch (error) { flash(error.message); }
  },
  goHome() {
    app.jump('plan', 'directions');
    if (!app.home) { app.directionsTo(null); return flash('Set your home first: press “My home is here” when you are there, or hold your finger on it on the map and choose More.'); }
    app.planTrip({ to: { ...app.home, home: true }, via: [], adding: false, from: 'me', when: null, mode: store.get('homeMode', 'transit') });
  },
  /** Where the car was left: {lat, lon, name, time}. Only in this browser. */
  car: store.get('car', null),
  setCar(car) {
    app.car = car;
    store.set('car', car);
    panel.render('directions');
  },
  async carIsHere() {
    try {
      app.setCar({ ...await whereAmI(), name: 'The car', time: Date.now() });
      flash('Remembered where the car is.');
    } catch (error) { flash(error.message); }
  },
  backToCar: () => { app.jump('plan', 'directions'); app.planTrip({ to: app.car, via: [], adding: false, mode: 'foot', from: 'me' }); },
  /** Out of the car, and on to the place itself. */
  walkOn() {
    const { lat, lon, name } = app.trip.to;
    app.setCar({ lat, lon, name, time: Date.now() });
    app.planTrip({ mode: 'foot', from: 'me' });
  },
  sortVia: () => app.planTrip({ via: bestOrder(app.trip.start || app.center, app.trip.via, app.trip.to) }),
  /** What is called so around here comes first, the world only when there is nothing or it is asked for. */
  async findTarget(text, everywhere = false) {
    const spot = parseCoordinates(text);
    if (spot) return app.chooseTarget({ ...spot, name: text });
    const [town] = findTowns(towns, text, 1);
    if (town?.exact) return app.chooseTarget({ lat: town.lat, lon: town.lon, name: town.name });
    Object.assign(app.trip, { asked: text, found: null, state: 'loading', list: [] });
    panel.render('directions');
    try {
      const named = everywhere ? Promise.resolve([]) : fetchNamed(text, app.center).then((list) => list.map(({ lat, lon, name, kind }) => ({ lat, lon, name, about: kind })));
      const { list: found, near: isNear, error } = await nearOrWorld(named, async () => (app.trip.asked === text ? addressFirst(text, await searchPlace(text, app.center)) : []));
      if (error) throw error;
      if (app.trip.asked !== text) return; // something else was asked, chosen or cleared since
      // An address that is there once needs no choice.
      if (isNear && found.length === 1 && found[0].about === 'Address') return app.chooseTarget(found[0]);
      Object.assign(app.trip, found.length ? { found, wider: isNear ? text : '', state: 'idle' } : { state: 'none', error: 'Nothing found. Try another name, or coordinates such as 60.17, 24.94.' });
    } catch (error) {
      if (app.trip.asked !== text) return;
      Object.assign(app.trip, { state: 'error', error: `The search did not work: ${error.message}.` });
    }
    panel.render('directions');
  },
  /** Goes with the shown trip by bus or train. */
  goAlong() {
    const { list, picked, to } = app.trip;
    ride.start({ legs: list[picked].legs, mode: list[picked].mode, goal: to.name, to });
  },
  async planTrip(changes) {
    if (!again) ride.stop();
    tripRequest?.abort();
    if (app.ahead) { clearAhead(); panel.render('along'); }
    stopRequest?.abort();
    tripLayer.offer([]);
    const { signal } = tripRequest = new AbortController();
    app.trip.last = null;
    // A way around a closed road is for this drive only.
    if (changes.to && !changes.onFoot) changes = { ...changes, onFoot: null };
    // Without the car the way goes to the place itself again, not to where the car stands.
    else if (app.trip.onFoot && changes.mode && changes.mode !== 'car') changes = { ...changes, to: app.trip.onFoot.to, onFoot: null };
    if (changes.to || changes.mode) { parkRequest?.abort(); app.trip.parking = null; }
    if (!changes.via && (changes.to || changes.from || changes.mode)) changes = { ...changes, via: app.trip.via.filter((stop) => !stop.around) };
    // Asked again for each new place: it may have been allowed meanwhile.
    if (changes.to && !changes.from && app.trip.blocked) changes = { ...changes, from: 'me' };
    if (changes.from) app.trip.blocked = false;
    const trip = Object.assign(app.trip, changes, { asked: null, found: null, state: 'loading', error: null, list: [], picked: 0, saved: false, start: null, onWay: null, drive: null, around: null, changes: null });
    driveRequest?.abort();
    if (trip.from !== 'place' && !trip.blocked) store.set('tripFrom', trip.from);
    store.set('tripAccess', trip.access);
    app.newBeside();
    tripLayer.set(null, trip.to, trip.via, trip.from === 'place' ? trip.origin : null);
    document.body.classList.toggle('has-trip', Boolean(trip.to));
    panel.render('directions');
    if (!trip.to) { trip.state = 'idle'; return panel.render('directions'); }
    try {
      trip.start = trip.from === 'me' ? await whereAmI().catch((error) => {
        // Seeing a way from the centre is better than an error, unless the trip only makes sense from here.
        if (signal.aborted || !error.blocked || again || trip.to.home || trip.to.urgent || trip.to === app.car || distance(app.center, trip.to) < 100) throw error;
        Object.assign(trip, { from: 'center', blocked: true });
        return { ...app.center };
      }) : { ...(trip.from === 'place' ? trip.origin : app.center) };
      if (signal.aborted) return;
      trip.known = trip.from;
      panel.render('directions');
      const spots = [trip.start, ...trip.via, trip.to];
      // Asked for at once, so that it is most often there when the trips are.
      if (trip.mode === 'transit') noticesAlong(spots).catch(() => {});
      if (spots.length === 2) trip.list = await tripsBetween(...spots, trip, trip.when, signal);
      else {
        // One part after the other, as each starts when the one before it ends. Backwards from a time to be there by.
        const parts = [];
        const backwards = Boolean(trip.when?.arrive);
        let when = trip.when;
        for (let i = 1; i < spots.length; i++) {
          const [a, b] = backwards ? spots.slice(-i - 1, spots.length - i + 1) : spots.slice(i - 1, i + 1);
          const [part] = await tripsBetween(a, b, trip, when, signal);
          if (!part) { parts.length = 0; break; }
          parts[backwards ? 'unshift' : 'push'](part);
          when = { time: backwards ? part.start : part.end, arrive: backwards };
        }
        trip.list = parts.length ? [joinTrips(parts, trip.via)] : [];
      }
      if (trip.mode === 'transit') await Promise.race([app.checkChanges(trip), new Promise((done) => { setTimeout(done, 1000); })]);
      if (signal.aborted) return;
      trip.state = 'ready';
      if (trip.to.home) store.set('homeMode', trip.mode);
      // One with a cancelled ride or a closed stop is not suggested while there is another.
      const runs = (one) => !one.legs.some((leg) => leg.cancelled);
      app.pickTrip([(one) => runs(one) && !hasClosedStop(one), runs, () => true].map((good) => trip.list.findIndex(good)).find((i) => i >= 0) ?? 0);
      tripLayer.fit();
      if (trip.to.home && trip.mode === 'transit') app.lastTonight();
    } catch (error) {
      if (signal.aborted) return;
      Object.assign(trip, { state: 'error', error: /[.]$/.test(error.message) ? error.message : `Could not find the way: ${error.message}.` });
      panel.render('directions');
    }
  },
  /** A trip counts on a closed stop: one from or to an open stop close by is put into the list and shown. */
  async useOpenStop(old = app.trip.list[app.trip.picked]) {
    const { trip } = app;
    const shown = trip.list[trip.picked];
    const { signal } = tripRequest;
    Object.assign(old, { seeking: true, problem: null });
    panel.render('directions');
    try {
      const next = await tripFromOpenStop(old, trip.start, trip.to, trip.when, trip.access, signal);
      if (signal.aborted) return;
      if (!next) old.problem = 'No bus or train found from an open stop near it.';
      else if (trip.list[trip.picked] === shown) {
        trip.list = [next, ...trip.list.filter((one) => !one.instead)];
        app.pickTrip(0);
        tripLayer.fit();
      }
    } catch (error) {
      if (signal.aborted) return;
      old.problem = `Could not look from another stop: ${error.message}.`;
    }
    old.seeking = false;
    panel.render('directions');
  },
  /** Puts what is announced about the lines and stops into the rides of the trips. trip.changes: 'ready', 'error' or null where nobody tells. */
  async checkChanges(trip, list = trip.list) {
    const rides = list.flatMap((one) => one.legs).filter((leg) => leg.ride);
    try {
      const all = await noticesAlong(rides.flatMap((leg) => [leg.stops[0], leg.stops.at(-1)]));
      for (const leg of rides) leg.changes = noticesOfRide(all, leg);
      trip.changes = all && 'ready';
    } catch {
      trip.changes = 'error';
    }
    if (trip.state === 'ready') panel.render('directions');
  },
  /** What happened and what is old beside the shown trip. app.trip.beside: {risks, past}, each {state, data, error}. */
  besideOpen: new Set(),
  openBeside(key, open) {
    app.besideOpen[open ? 'add' : 'delete'](key);
    if (open && app.trip.beside[key].state === 'idle') app.loadBeside(key);
  },
  async loadBeside(key) {
    const { beside, list, picked } = app.trip;
    const show = (state) => {
      if (app.trip.beside !== beside) return; // another trip by now
      beside[key] = state;
      if (key === 'risks') drawAccidents(); else drawHeritage();
      panel.render('directions');
    };
    show({ state: 'loading' });
    try {
      const points = list[picked].legs.flatMap((leg) => leg.points);
      show({ state: 'ready', data: await (key === 'risks' ? fetchRouteAccidents : fetchRouteHeritage)(points, AbortSignal.timeout(60000)) });
    } catch (error) {
      show({ state: 'error', error: error.message });
    }
  },
  /** The shown trip or the route, on foot or by bike, without its closed parts. */
  async roundTripWorks() {
    const { trip } = app;
    const old = trip.list[trip.picked];
    const [leg] = old.legs;
    old.busy = true;
    panel.render('directions');
    try {
      const closed = old.works.filter(isClosed);
      const next = await goAround(leg, closed, old.mode, pathBetween);
      if (trip.list[trip.picked] !== old) return;
      const metres = routeLength(next.points);
      const seconds = old.seconds * (metres / old.metres);
      const end = old.start + seconds * 1000;
      trip.list = trip.list.with(trip.picked, { ...old, before: old, works: undefined, problem: null, metres, seconds, end, legs: [{ ...leg, ...next, metres, end }], around: { metres: metres - old.metres, names: closed.map((one) => one.notice.name) } });
      app.pickTrip(trip.picked);
    } catch (error) {
      old.problem = error.message;
    } finally {
      old.busy = false;
      panel.render('directions');
    }
  },
  oldTripWay() {
    const { trip } = app;
    trip.list = trip.list.with(trip.picked, trip.list[trip.picked].before);
    app.pickTrip(trip.picked);
    panel.render('directions');
  },
  async roundRouteWorks() {
    // Somebody on the way goes on from where they are.
    if (follower.place) return follower.newWay('round');
    const { points, stops, name, guide, works } = app.route;
    works.busy = true;
    panel.render('route');
    try {
      const closed = works.data.filter(isClosed);
      const next = await goAround({ points, indexes: stopIndexes(stops) || (routeLength(points) / points.length > 100 ? points.map((_, i) => i) : undefined), turns: guide?.turns || null, named: guide?.named || [] }, closed, pathMode(), pathBetween);
      if (app.route.points !== points) return;
      remember(app.route);
      setStops(toStops(next.points, next.indexes), name, true, null, guide && { ...guide, turns: next.turns, named: next.named });
      flash('The route now goes around what is closed.');
    } catch (error) {
      works.problem = error.message;
    } finally {
      works.busy = false;
      panel.render('route');
    }
  },
  /** Works and closed paths on a trip through Oulu. trip.works: a list, or null when the city did not answer. */
  async checkWorks(trip) {
    if (!trip || trip.works || !['foot', 'bike', 'car'].includes(trip.mode)) return;
    const points = trip.legs.flatMap((leg) => leg.points);
    const there = points.find(hasOulu);
    if (!there) return;
    trip.works = await fetchStreetWorks(there, AbortSignal.timeout(20000)).then((all) => worksOnWay(points, all, trip.mode), () => null);
    if (app.trip.list.includes(trip)) panel.render('directions');
  },
  /** For the trip that shows now, if any: only what somebody has open is read. */
  newBeside() {
    app.trip.beside = nothingBeside();
    drawAccidents();
    drawHeritage();
    if (['foot', 'bike', 'car'].includes(app.trip.list[app.trip.picked]?.mode)) for (const key of app.besideOpen) app.loadBeside(key);
  },
  pickTrip(index) {
    app.trip.picked = index;
    app.newBeside();
    app.checkWorks(app.trip.list[index]);
    tripLayer.set(app.trip.list[index], app.trip.to, app.trip.via, app.trip.from === 'place' ? app.trip.origin : null);
    creditPaths(true);
    app.checkDrive();
    updateAlerts();
  },
  /**
   * Asks what the road network says about the shown drive. app.trip.drive: {state, view, read, failed, old, checked}.
   * quiet: again, while the last answer stays up; what fails then keeps what was read before, and is named in `old`.
   */
  async checkDrive({ quiet = false } = {}) {
    const { trip } = app;
    const shown = trip.list[trip.picked];
    driveRequest?.abort();
    const before = trip.drive?.shown === shown ? trip.drive : null; // of this very drive
    const last = quiet ? before : null;
    if (!last) Object.assign(trip, { drive: null, around: null });
    const points = shown?.mode === 'car' ? shown.legs.flatMap((leg) => leg.points) : [];
    if (!drivesInFinland(points)) { panel.render('directions'); return updateAlerts(); }
    const { signal } = driveRequest = new AbortController();
    if (!last) { trip.drive = { state: 'loading' }; panel.render('directions'); }
    try {
      const [{ failed, read }, me] = await Promise.all([
        fetchDrive(points, async () => app.sources.cameras.data || fetchCameras(), signal),
        // Only for somebody who let the page know where they are when the trip was planned.
        before && trip.known === 'me' ? whereAmI().catch(() => null) : null,
      ]);
      if (signal.aborted) return;
      const old = failed.filter((name) => last?.read[name]);
      for (const name of old) read[name] = last.read[name];
      const at = me && wayOf(points).nearest(me, OFF_DRIVE)?.at;
      const here = Math.max(before?.here || 0, at > 300 ? at : 0);
      const { roads, flow, cameras, signs: screens, lights: waits } = read;
      trip.drive = { state: 'ready', shown, read, here, old, failed: failed.filter((name) => !old.includes(name)), checked: Date.now(), view: alongDrive(points, { ...shown, here }, { notices: allNotices(read), roads, flow, cameras, signs: screens, lights: waits }) };
      panel.render('directions');
      updateAlerts();
    } catch (error) { if (!signal.aborted) throw error; }
  },
  /** Leads the trip around a closed road, with stops that nobody has to make. app.trip.around: {id, state, error}. */
  async goAround(notice) {
    const { trip } = app;
    const shown = trip.list[trip.picked];
    driveRequest?.abort();
    const { signal } = driveRequest = new AbortController();
    const around = trip.around = { id: notice.id, state: 'loading' };
    panel.render('directions');
    try {
      const [{ points, named = [] }] = shown.legs;
      const cuts = [0, ...named.map((stop) => stop.at), routeLength(points)];
      const { here = 0 } = trip.drive;
      const part = named.filter((stop) => stop.at <= notice.at).length;
      const passed = named.filter((stop) => stop.at < here).length; // stops that are behind already
      const { findAround } = await import('./around.js');
      const found = await findAround(points, { lines: notice.lines, from: notice.at, to: notice.to }, [Math.max(here, cuts[part]), cuts[part + 1]], signal);
      if (signal.aborted) return;
      if (!found) throw new Error('No way around found. You can add a stop on another road yourself');
      const stops = found.stops.map((stop) => ({ ...stop, name: `Around ${notice.road || 'the closed road'}`, around: { id: notice.id, by: found.road, extra: found.extra } }));
      await app.planTrip({ via: trip.via.toSpliced(part, 0, ...stops).slice(passed) });
    } catch (error) {
      if (signal.aborted) return;
      Object.assign(around, { state: 'error', error: /^[A-Z]/.test(error.message) ? `${error.message}.` : `The search did not work: ${error.message}.` });
      panel.render('directions');
    }
  },
  showNotice(notice) {
    focus(notice);
    L.popup().setLatLng(notice).setContent(noticePopup(notice)).openOn(map);
  },
  fitTrip() { seeMap(); tripLayer.fit(); },
  clearTrip() {
    ride.stop();
    tripRequest?.abort();
    stopRequest?.abort();
    driveRequest?.abort();
    document.body.classList.remove('has-trip');
    tripLayer.offer([]);
    parkRequest?.abort();
    Object.assign(app.trip, { onWay: null, parking: null, onFoot: null, drive: null, to: null, from: store.get('tripFrom', 'me'), origin: null, via: [], adding: false, asked: null, found: null, state: 'idle', list: [], error: null });
    tripLayer.set(null);
    app.newBeside();
    panel.render('directions');
    updateAlerts();
  },
  /** Makes the trip the route, so that everything about routes works for it: heights, weather on the way, following, sharing. */
  useTrip() {
    const { list, picked, to, mode } = app.trip;
    const trip = list[picked];
    const [{ points, turns, named = [] }] = trip.legs;
    keepRoute();
    setStops(toStops(points, [0, ...named.map((stop) => stop.index), points.length - 1]), `To ${to.name}`, true, null, { turns, speed: trip.metres / 1000 / (trip.seconds / 3600), mode, named });
    app.clearTrip();
    app.jump('plan', 'route');
  },
  followTrip() {
    app.useTrip();
    if (follower.active) follower.routeChanged(); else follower.start();
  },
  myRoutes: store.get('myRoutes', []).map(openRoute).filter(Boolean),
  isKept({ points }) { const { path } = packRoute({ points }); return app.myRoutes.find((one) => one.path === path); },
  /** The kept route that is on the map now, or undefined. */
  keptRoute() { return app.route.points.length > 1 ? app.isKept(app.route) : undefined; },
  saveRoute(name) {
    const { points, stops } = app.route;
    const route = openRoute(packRoute({ name: name || `${app.placeName || 'Route'}, ${formatDistance(routeLength(points))}`, points, stops: stopIndexes(stops) }));
    app.route.name = route.name;
    app.route.from = route.path;
    storeRoute();
    keepMyRoutes(withRoute(app.myRoutes, route));
    flash(`Saved as “${route.name}”. It is under Saved routes in the Plan tab.`);
  },
  freeName: (name) => freeName(name, app.myRoutes),
  /** The saved route that the one on the map was made of by changing it, or undefined. */
  changedRoute() { return app.route.from && !app.keptRoute() ? app.myRoutes.find((one) => one.path === app.route.from) : undefined; },
  saveChanges() {
    const old = app.changedRoute();
    const { points, stops } = app.route;
    const route = openRoute(packRoute({ name: old.name, points, stops: stopIndexes(stops) }));
    remember({ ...old, stops: toStops(old.points, old.stops) });
    app.route.name = old.name;
    app.route.from = route.path;
    storeRoute();
    keepMyRoutes(replaceRoute(app.myRoutes, old.path, route));
    flash(`The changes to “${old.name}” are saved.`);
  },
  openMyRoute(route) {
    if (route !== app.keptRoute()) { if (!app.keptRoute()) keepRoute(); setStops(toStops(route.points, route.stops), route.name); }
    app.jump('plan', 'route');
    routeLayer.fit();
  },
  renameMyRoute(name) {
    const old = app.keptRoute();
    if (!old || !name || name === old.name) return panel.render('route');
    const others = app.myRoutes.filter((one) => one !== old);
    const route = { ...old, name: freeName(name.slice(0, 60), others) };
    app.route.name = route.name;
    storeRoute();
    return keepMyRoutes(app.myRoutes.map((one) => (one === old ? route : one)));
  },
  deleteMyRoute(route) {
    const index = app.myRoutes.indexOf(route);
    keepMyRoutes(app.myRoutes.filter((one) => one !== route));
    undoable(`Deleted ${route.name}.`, () => keepMyRoutes(app.myRoutes.toSpliced(index, 0, route)));
  },
  restoreRoute() {
    const { points, stops, name, guide = null, from = null, before = null } = app.routeBefore;
    app.routeBefore = before;
    store.set('routeBefore', before);
    setStops(toStops(points, stops), name, true, null, guide);
    app.route.from = from;
    storeRoute();
    panel.render('route');
    routeLayer.fit();
  },
  look(thing = null, from = null) {
    look.start(thing || (follower.active && app.route.points.length ? { ...app.route.points.at(-1), id: 'goal', kind: 'route', name: 'End of the route' } : null), from);
    if (app.sources.rescue.state === 'idle') load('rescue');
  },
});

/** What "Look around" can point out. */
function thingsAround() {
  const { rescue: help, cameras: roads } = app.sources;
  const of = (kind, items, more) => (items || []).map((item) => ({ kind, lat: item.lat, lon: item.lon, id: `${kind}|${item.id}`, ...more(item) }));
  return [
    ...of('place', app.allPlaces().filter(app.isWanted), (place) => ({ name: placeName(place), note: place.name && placeKind(place) })),
    ...of('rescue', help.data?.points, (r) => ({ name: r.name || r.what, note: r.name !== r.what && r.what })),
    ...of('camera', roads.data, (camera) => ({ name: camera.name, note: 'Road camera' })),
    ...of('note', app.allNotes(), (note) => ({ name: note.text?.slice(0, 40) || NOTE_KINDS[note.kind].label, note: NOTE_KINDS[note.kind].label })),
    ...[...(app.teamwork.team?.people.values() || [])].filter((person) => person.place).map((person) => ({ kind: 'person', id: `person|${person.id}`, name: person.name, note: `Seen ${formatClock(person.place.time)}`, lat: person.place.lat, lon: person.place.lon })),
    ...app.watching.alerts.filter((alert) => alert.point).map((alert) => ({ kind: 'alert', id: `alert|${alert.id}`, name: alert.title, note: LEVELS[alert.level].name, lat: alert.point.lat, lon: alert.point.lon, urgent: alert.level >= 2 })),
    ...(app.sources.lightning.data || []).filter((stroke) => Date.now() - stroke.time < 3600000).slice(0, 20).map((stroke, i) => ({ kind: 'alert', id: `stroke|${i}|${stroke.time}`, name: 'Lightning', note: `Struck ${formatClock(stroke.time)}`, lat: stroke.lat, lon: stroke.lon, urgent: true })),
  ];
}
/**
 * A part that opens in a window of its own, read once the page has settled, or at once for whoever asks for it before that.
 * Once it is read, start() works within the tap itself, which phones from Apple require before they let a page use the sensors.
 */
const parts = [];
function later(read, create) {
  let part = null;
  let reading = null;
  const get = () => (reading ??= read().then((module) => (part = create(module)), (error) => { reading = null; throw error; }));
  parts.push(get);
  return {
    refresh: () => part?.refresh(),
    start: (...from) => (part ? part.start(...from) : get().then(() => part.start(...from), () => flash('This did not load. Check the connection and try again.'))),
  };
}
const look = later(() => import('./look.js'), ({ createLook }) => createLook({
  things: thingsAround,
  route: () => app.route.points,
  area: () => ({ center: app.center, radius: app.radius }),
  position: () => follower.place,
  heights: (points) => fetchElevations(points),
  ground: (points) => readHeights(points),
  directions: (thing) => app.directionsTo(thing),
  show: (thing) => focus(thing),
}));

const instruments = later(() => import('./instruments.js'), ({ createInstruments }) => createInstruments({
  pages,
  area: () => ({ center: app.center, name: app.placeName }),
  position: () => follower.place,
  targets: () => [
    app.trip?.to && { ...app.trip.to, id: 'trip', name: app.trip.to.name || 'Destination' },
    app.route.points.length > 1 && { ...app.route.points.at(-1), id: 'goal', name: 'End of the route' }, app.route.points.length > 1 && { ...app.route.points[0], id: 'start', name: 'Start of the route' },
    { ...app.center, id: 'centre', name: `Centre of the area${app.placeName ? ` (${app.placeName})` : ''}` },
    ...app.saved.map((area) => ({ lat: area.lat, lon: area.lon, id: `saved|${area.name}`, name: area.name })),
    ...thingsAround().filter((thing) => thing.kind === 'note' || thing.kind === 'person'),
  ].filter(Boolean),
  heights: (points) => fetchElevations(points),
  /** The slopes around where one stands, or on the map as it is. */
  slopes(at) {
    if (at) map.setView(at, Math.max(map.getZoom(), 14));
    else if (map.getZoom() < 12) map.setZoom(12);
    setLayer('steep', true);
    seeMap();
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); flash('Copied.'); } catch { prompt('Copy this', text); }
  },
  note({ lat, lon, fixes }) { seeMap(); map.setView([lat, lon], Math.max(map.getZoom(), 15)); editNote({ lat, lon, fixes }); },
  addFix(note, place) {
    const next = { ...note, ...addFix(note, place) };
    putNote(next, note.shared, note.shared);
    flash(`The note moved ${formatDistance(distance(note, next))}. Its place is now the average of ${next.fixes} visits.`);
  },
  look: (target, from) => app.look(target && { ...target, kind: 'place' }, from),
  emergency: () => app.openEmergency(),
}));
const model = later(() => import('./model.js'), ({ createModel }) => createModel({
  area: () => ({ center: app.center, radius: app.radius, name: app.placeName }),
  base: () => app.base,
  bases: () => Object.keys(BASEMAPS).filter(usable),
  key: () => app.mmlKey,
  paint: paintSavedTile,
  heights: (points, signal) => fetchGridHeights(points, signal),
  route: () => app.route.points,
  things: () => [...thingsAround(), ...(follower.place ? [{ ...follower.place, id: 'me', kind: 'person', name: 'You' }] : [])],
  directions: (thing) => app.directionsTo(thing),
  show: (thing) => focus(thing),
}));
Object.assign(app, { openTools: (key) => instruments.start(key), openModel: (options) => model.start(options) });

// --- Round trips ----------------------------------------------------------------------------------

const findRoundTrips = createLoopFinder(fetchWays, closedAround, shutWays);
const loopLayer = createLoopLayer(map, (index) => app.pickLoop(index));
let loopRequest;
Object.assign(app, {
  loops: { state: 'idle' },
  loopLength: null,
  async suggestLoops(km) {
    loopRequest?.abort();
    const { signal } = loopRequest = new AbortController();
    const again = app.loops.km === km && app.loops.list?.length > 0;
    // The next time, look in the directions in between.
    const turn = again ? (app.loops.turn + 13) % 360 : 0;
    app.loopLength = km;
    app.loops = { state: 'loading', km, turn };
    loopLayer.set([]);
    panel.render('loops');
    try {
      const list = (await findRoundTrips(app.center, km * 1000, app.activity === 'cycling' ? 'bike' : 'foot', turn, signal)).map((loop, i) => ({ ...loop, color: LOOP_COLORS[i] }));
      if (signal.aborted) return;
      app.loops = { state: 'ready', km, turn, list };
      loopLayer.set(list);
      loopLayer.fit();
      panel.render('loops');
      // The climbing comes a moment later; the suggestions are useful without it.
      await Promise.all(list.map(async (loop) => {
        const heights = await fetchElevations(sampleRoute(loop.points, 100), signal).catch(() => null);
        if (heights) loop.up = climb(heights).up;
      }));
    } catch (error) {
      if (signal.aborted) return;
      app.loops = { state: 'error', km, turn, error: error.message };
    }
    if (!signal.aborted) panel.render('loops');
  },
  clearLoops() {
    loopRequest?.abort();
    app.loops = { state: 'idle' };
    loopLayer.set([]);
    panel.render('loops');
  },
  pointAtLoop: (index) => loopLayer.highlight(index ?? app.loops.picked),
  /** A click on the map: shows which one it is in the list. */
  pickLoop(index) {
    app.loops.picked = index;
    panel.render('loops');
    app.jump('plan', 'loops');
    loopLayer.highlight(index);
  },
  takeLoop(index) {
    const { points, stops } = app.loops.list[index];
    app.clearLoops();
    keepRoute();
    setRoute(points, `Round trip${app.placeName ? `, ${app.placeName}` : ''}`, true, stops);
    app.jump('plan', 'route');
  },
});

// --- Recorded tracks ------------------------------------------------------------------------------

const walkedLayer = createTrackLayer(map, TRACK_COLOR);
const shownLayer = createTrackLayer(map, TRACK_COLOR);
const meLayer = createFollowLayer(map);
let keepInView = true;
let lastPlace = null;
const recordButton = el('button', { type: 'button', class: 'btn', onclick: () => app.record('start') }, 'Record track');
$('follow-bar').querySelector('.follow-climbs').after(recordButton);
/** The one that moves the map with you now, if any. */
const guiding = () => [follower, ride].find((one) => one.active) || (recorder.active ? recorder : null);

const recorder = createRecorder({
  bar: $('track-bar'),
  hooks: {
    title: () => app.route.name && follower.active ? app.route.name : app.placeName || `${ACTIVITIES[app.activity].label} track`,
    draw: walkedLayer.set,
    stored: () => { drawOwn('mytracks'); markLayers(); },
    /** While a route is followed, that shows you on the map already. */
    moved(place) {
      const first = !lastPlace;
      lastPlace = place;
      if (follower.active) return meLayer.clear();
      meLayer.set(place, []);
      if (first) meLayer.show(place);
      else if (keepInView && !map.getBounds().pad(-0.15).contains(place)) map.panTo(place);
    },
    changed(track) {
      recordButton.hidden = recorder.active;
      tellLocate();
      if (!recorder.active) { meLayer.clear(); lastPlace = null; }
      if (track) app.showTrack(track);
      else panel.render('tracks', 'route');
    },
    say: flash,
  },
});
map.on('dragstart', () => { keepInView = false; tellLocate(); });
Object.assign(recorder, {
  recentre() { keepInView = true; if (lastPlace) meLayer.show(lastPlace); },
});
/** While something follows you, the button for your location brings the map back to you, and is lit when the map is elsewhere. */
function tellLocate() {
  const on = guiding();
  const button = $('locate');
  button.classList.toggle('away', Boolean(on) && (on === recorder ? !keepInView : on.away));
  button.ariaLabel = button.title = on ? 'Centre on me' : 'My location';
}

Object.assign(app, {
  recorder,
  track: null,
  record(how) {
    keepInView = true;
    tellLocate();
    recorder[how]();
    if (recorder.active) wholeMap();
  },
  async showTrack(track) {
    app.track = track;
    shownLayer.set(track?.parts || []);
    if (track) shownLayer.fit(track.parts);
    app.showRoutePoint(null);
    panel.render('tracks');
    if (!track || track.elevation?.state === 'ready') return;
    track.elevation = { state: 'loading' };
    panel.render('tracks');
    try {
      const samples = sampleRoute(track.parts.flat(), 100);
      const heights = await fetchElevations(samples);
      track.elevation = { state: 'ready', samples: samples.map((sample, i) => ({ ...sample, height: heights[i] })), ...climb(heights) };
    } catch (error) {
      track.elevation = { state: 'error', error: error.message };
    }
    panel.render('tracks');
  },
  /** From the map or the search: in the list, which can be long. */
  openTrack(track) {
    if (app.track !== track) app.showTrack(track);
    app.jump('plan', 'tracks', (section) => section.querySelector('.track-details')?.closest('li'));
  },
  exportTrack: (track) => download(`${track.name} ${new Date(track.start).toISOString().slice(0, 10)}.gpx`, 'application/gpx+xml', trackGpx(track)),
  trackToRoute(track) {
    app.showTrack(null);
    keepRoute();
    setRoute(simplifyRoute(track.parts.flat(), 500).map(({ lat, lon }) => ({ lat, lon })), track.name);
    app.jump('plan', 'route');
  },
  renameTrack(track, name) {
    if (!name || name === track.name) return;
    const next = { ...track, name: name.slice(0, 80) };
    if (!recorder.replace(track, next)) return void flash('This browser does not allow saving.');
    app.track = next;
  },
  addMapFiles,
  /** What the shown files have in this area, nearest first. */
  itemsHere() {
    const files = OWN_LINES.mapfiles.list();
    const key = [app.center.lat, app.center.lon, app.radius, ...files.map(({ id }) => id)].join();
    if (itemsNear.key !== key) itemsNear = { key, list: itemsAround(files, app.center, app.radius) };
    return itemsNear.list;
  },
  showMapFile(file) {
    if (file.hidden) app.hideMapFile(file, false);
    setLayer('mapfiles', true);
    seeMap();
    map.fitBounds(OWN_LINES.mapfiles.bounds([file]), { padding: [30, 30], maxZoom: 16 });
  },
  showMapItem({ item, file }) {
    setLayer('mapfiles', true);
    focus(item, false);
    OWN_LINES.mapfiles.show(item, file);
  },
  hideMapFile(file, hidden) {
    file.hidden = hidden;
    keepMapFiles(app.mapFiles);
    if (!hidden) setLayer('mapfiles', true);
  },
  removeMapFile(file) {
    const index = app.mapFiles.indexOf(file);
    keepMapFiles(app.mapFiles.filter((one) => one !== file));
    dropFile(file);
    undoable(`Deleted ${file.name}.`, () => { keepFile(file); keepMapFiles(app.mapFiles.toSpliced(index, 0, file)); });
  },
  /** key: of OWN_LINES. All of them on the map, moved to where they are, or off it again. */
  showAll(key) {
    const on = !app.layers.has(key);
    if (on && key === 'mytracks') app.showTrack(null);
    setLayer(key, on);
    if (!on) return;
    seeMap();
    map.fitBounds(OWN_LINES[key].bounds(OWN_LINES[key].list()), { padding: [30, 30], maxZoom: 15 });
  },
  /** Shows what would be left of a track, or all of it. */
  previewCut(track, left) { shownLayer.set((left || track).parts); },
  cutTrack(track, left) {
    if (!recorder.replace(track, left)) return void flash('This browser does not allow saving.');
    app.showTrack(left);
    undoable(`Cut to ${formatDistance(left.metres)}.`, () => {
      const now = recorder.list.find((one) => one.id === track.id);
      if (now && recorder.replace(now, { ...track, name: now.name })) app.showTrack(recorder.list.find((one) => one.id === track.id));
    });
  },
  deleteTrack(track) {
    recorder.remove(track);
    app.showTrack(null);
    undoable(`Deleted ${track.name}.`, () => { recorder.take([track]); app.showTrack(track); });
  },
});

const measure = createMeasure({
  layer: createMeasureLayer(map, {
    move: (index, point) => measure.move(index, point),
    add: (index, point) => measure.insert(index, point),
    remove: (index) => measure.remove(index),
    pick: (index) => measure.pick(index),
  }),
  bar: $('measure-bar'),
  fetchHeights: fetchElevations,
  changed(on) {
    map.closePopup();
    offerSpot();
    $('measure').setAttribute('aria-pressed', String(on));
    if (on) {
      app.route.drawing = false;
      setLayerMenu(false);
      wholeMap();
    }
    drawRoute();
  },
});

/** The button for researching what is in view instead. It is always there, and dim when that would change nothing. */
function offerSpot() {
  const middle = map.getCenter().wrap();
  $('look-here').setAttribute('aria-disabled', String(map.getZoom() < 8 || map.distance(middle, app.center) < app.radius / 4));
}

let atStart = null; // the route when changing it began, for Cancel
/** Leaves the route as it was. What was drawn can be brought back. */
function cancelDrawing() {
  const { from, ...was } = atStart;
  const drawn = steps.size > 0 && app.route.points.length > 1;
  if (drawn) remember(app.route);
  setDrawing(false);
  if (!steps.size) return;
  setStops(was.stops, was.name, true, null, was.guide);
  app.route.from = from;
  storeRoute();
  panel.render('route');
  if (drawn) flash(`${was.stops.length > 1 ? 'The route is as it was.' : 'The drawing is gone.'} “Bring back the route I had” in the Plan tab returns what you drew.`);
}
function setDrawing(on) {
  if (on) measure.set(false);
  app.route.drawing = on;
  map.closePopup();
  offerSpot();
  if (on) {
    wholeMap();
    const { stops, name, guide } = app.route;
    app.route.from = app.keptRoute()?.path || app.route.from;
    atStart = { stops, name, guide, from: app.route.from };
    app.route.stops = inReach(stops);
  }
  drawRoute();
}
/** Takes back the last change. Of a route that was there before, its last point. */
function undoPoint() {
  const last = steps.back();
  setStops(last ? last.items : app.route.stops.slice(0, -1), app.route.name, true, null, last?.more.guide, true);
  // A path that was still being looked for then is looked for again.
  last?.more.seeking.filter((stop) => app.route.stops.includes(stop) && !stop.leg?.length && !seeking.has(stop)).forEach(followPath);
}
/** Research the smallest circle that holds the whole route. */
function areaToRoute() {
  const { center, radius } = routeCircle(app.route.points);
  const km = RADII_KM.find((r) => r * 1000 >= radius);
  if (!km) flash(`The route is wider than the largest area, so only its middle ${2 * RADII_KM.at(-1)} km is covered.`);
  setArea(center, (km || RADII_KM.at(-1)) * 1000);
}
function clearRoute() {
  app.route.drawing = false;
  keepRoute();
  setRoute([], null);
}

async function importGpx(file) {
  try {
    const points = parseGpx(await file.text());
    app.route.drawing = false;
    keepRoute();
    setRoute(points, file.name.replace(/\.gpx$/i, ''));
    routeLayer.fit();
  } catch (error) {
    app.route.error = `Could not import ${file.name}: ${error.message}.`;
    panel.render('route');
  }
}

function exportGpx() {
  const name = app.route.name || 'Route';
  download(`${name}.gpx`, 'application/gpx+xml', toGpx(app.route.points, name));
}

// --- Satellite picture of the area ------------------------------------------------------------------

let sceneRequest;
/** The picture with this id, or the one of the same day: two of them can cover the same place. */
const sceneLike = (scenes, id) => {
  const [day] = id.match(/_\d{8}_/) || [];
  return scenes.find((scene) => scene.id === id) || scenes.find((scene) => day && scene.id.includes(day));
};
const sceneDate = (scene) => new Date(scene.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** The picture of the area, kept until the area changes. */
async function scenePicture(scene, signal) {
  if (scenePictures.has(scene.id)) return scenePictures.get(scene.id);
  const { center, radius } = app;
  const picture = await drawScene(scene, center, radius, signal);
  if (signal?.aborted || app.center !== center || app.radius !== radius) {
    URL.revokeObjectURL(picture.url);
    throw signal?.reason || new Error('the area has changed');
  }
  scenePictures.set(scene.id, picture);
  return picture;
}
function clearScene() {
  sceneRequest?.abort();
  sceneLayer.set(null);
  setScene({});
}
let sceneAsked = null; // the picture asked for last
/** Says how it stands with the satellite picture: in the lists, and in a line along the bottom where nobody can miss it. */
function setScene({ id = null, loading = null, error = null }) {
  app.scene = { id, loading, error };
  panel.render('images', 'newsnow');
  const bar = $('scene-bar');
  bar.hidden = !(id || loading || error) || Boolean(app.comparing);
  if (bar.hidden) return;
  const name = `Satellite picture, ${sceneDate(sceneAsked)}`;
  const button = (text, onclick) => el('button', { type: 'button', class: 'btn', onclick }, text);
  const text = el('span', { class: 'scene-text', role: 'status' }, el('b', {}, name), el('span', { class: 'dim' }, error ? `Could not show it: ${error}.` : loading ? (id ? 'Getting sharper…' : 'Loading onto the map…') : `On the map, ${sceneAsked.cloud} % cloud`));
  const actions = [error && button('Try again', () => showScene(sceneAsked)),
    !loading && !error && (app.sources.scenes.data || []).length > 1 && button('Compare dates', () => startCompare(true)),
    button(loading ? 'Cancel' : error ? 'Close' : 'Remove', clearScene)];
  const focused = bar.contains(document.activeElement);
  bar.replaceChildren(...[text, ...actions].filter(Boolean));
  bar.classList.toggle('busy', Boolean(loading));
  if (focused) bar.querySelector('button:last-child').focus({ preventScroll: true });
}
function toggleScene(scene) {
  if (app.scene.id === scene.id || app.scene.loading === scene.id) clearScene();
  else return showScene(scene);
}
/** A rough picture first, which takes a second or two, and then the sharp one in its place. */
async function showScene(scene) {
  clearScene();
  const { signal } = sceneRequest = new AbortController();
  const { center, radius } = app;
  sceneAsked = scene;
  setScene({ loading: scene.id });
  seeMap();
  const box = boxAround(center, radius);
  const bounds = [[box.south, box.west], [box.north, box.east]];
  if (!map.getBounds().intersects(bounds)) map.fitBounds(bounds);
  let rough = null;
  const forget = () => { if (rough) URL.revokeObjectURL(rough.url); rough = null; };
  try {
    if (!scenePictures.has(scene.id)) {
      rough = await drawScene(scene, center, radius, signal, true);
      if (signal.aborted) return forget();
      sceneLayer.set(scene.id, rough);
      setScene({ id: scene.id, loading: scene.id });
    }
    const picture = await scenePicture(scene, signal);
    if (signal.aborted) return forget();
    sceneLayer.set(scene.id, picture);
    forget();
    setScene({ id: scene.id });
  } catch (error) {
    forget();
    if (signal.aborted) return;
    console.error('Showing the satellite picture failed', error);
    sceneLayer.set(null);
    // Every failed request inside the library is told as one of these.
    setScene({ error: /fetch|Request failed|Aggregate/i.test(`${error.name} ${error.message}`) ? 'could not reach the server' : error.message });
  }
  compare.refresh();
}

/** Starts with what differs from the map now: satellite or the plain map, or a picture from another season. */
function startCompare(dates = false) {
  const { state, data } = app.sources.scenes;
  const scenes = data || [];
  if (dates && state !== 'ready') {
    datesFor = app.center;
    if (state === 'error') load('scenes');
    return app.jump('news', 'scenes');
  }
  if (dates && scenes.length < 2) return flash('There is only one clear picture of this area, so nothing to compare it with.');
  if (dates) {
    const first = scenes.find(({ id }) => id === app.scene.id) || scenes[0];
    if (app.scene.id !== first.id) toggleScene(first);
    compare.set(unlikeDate(scenes, first).id);
  } else compare.set(app.base === 'satellite' ? 'osm' : 'satellite');
  setLayerMenu(false);
  return wholeMap();
}

// --- Public posts: only when asked for ----------------------------------------------------------------

function noPosts() { return { state: 'idle', name: null, list: [], error: null }; }
async function loadPosts(name) {
  const mine = app.posts = { ...noPosts(), state: 'loading', name };
  panel.render('posts');
  try {
    mine.list = await fetchPosts(name);
  } catch (error) {
    mine.error = error.message;
  }
  mine.state = 'ready';
  // Another area may have been chosen meanwhile.
  if (app.posts === mine) panel.render('posts');
}

// --- Sharing the view -------------------------------------------------------------------------------

const notesInView = () => app.notes.filter((note) => map.getBounds().contains([note.lat, note.lon]));
/** brief: a shorter link for a QR code, with a simpler shape of the route. */
function shareLink({ route = true, notes = false, brief = false, plan = null } = {}) {
  const bounds = map.getBounds();
  const tab = tabs.find((other) => other.getAttribute('aria-selected') === 'true').dataset.tab;
  const usual = ACTIVITIES[app.activity].places;
  // With a trip plan, the link opens on that and shows the whole route.
  if (plan) {
    const box = app.route.points.length > 1 ? widen(boxOf(app.route.points), 300) : null;
    return location.href.replace(/([#&]b=)saved(?=&|$)/, '$1osm') + writeShare({ view: box && [box.south, box.west, box.north, box.east], tab: 'plan', section: 'tripplan', name: app.placeName, route: app.route.points, plan });
  }
  const extras = writeShare({
    view: [bounds.getSouth(), bounds.getWest(), bounds.getNorth(), bounds.getEast()], tab, section: panel.sectionAt(tab), hidden: document.body.classList.contains('panel-hidden'),
    day: panel.day, name: app.placeName, categories: app.kind ? [app.kind] : usual.length === app.categories.size && usual.every((key) => app.categories.has(key)) ? null : [...app.categories], filters: [...app.filters, ...(app.sort ? [`is-${app.sort}`] : [])],
    camera: cameraViewer.current(), image: app.shownImage, scene: app.scene.id, compare: compare.link, route: route ? app.route.points : [], notes: notes ? notesInView() : [], brief,
  });
  // A saved area is only in this browser.
  return location.href.replace(/([#&]b=)saved(?=&|$)/, '$1osm') + extras;
}

let viewBefore = null;
const report = createReport(app, { head: $('report-head'), body: $('report'), bar: $('report-bar'), map: document.querySelector('.map-wrap') }, {
  facts: () => panel.facts(),
  makeLink() {
    const link = shareLink({ brief: true });
    // A long route would make a code that is too dense to read from paper.
    return link.length > 700 ? shareLink({ route: false }) : link;
  },
  resized(open) {
    if (open) viewBefore = { center: map.getCenter(), zoom: map.getZoom() };
    map.closePopup();
    setLayerMenu(false);
    map.invalidateSize({ animate: false });
    if (open) map.fitBounds(area.bounds(), { animate: false, padding: [4, 4] });
    else map.setView(viewBefore.center, viewBefore.zoom, { animate: false });
    wake();
  },
  closed: () => $('query').blur(),
});

/** Things that can only be shown once their data has arrived. Each is tried once. */
const waiting = { cameras: shared.camera, imagery: shared.image, scenes: shared.scene };
function showShared(key) {
  const wanted = waiting[key];
  if (!wanted || app.sources[key].state !== 'ready') return;
  waiting[key] = null;
  const { data } = app.sources[key];
  if (key === 'cameras') {
    const camera = data.find((other) => other.presets.includes(wanted.preset));
    if (camera) app.openCamera(camera, wanted.preset, wanted.time);
    else flash('The camera in this link is not available now.');
  }
  if (key === 'imagery') {
    const image = data.images.find((other) => other.id === wanted && other.tiles);
    if (image) app.toggleImage(image);
    if (shared.view) map.fitBounds(shared.view, { animate: false });
  }
  if (key === 'scenes') {
    const scene = sceneLike(data, wanted);
    if (scene) toggleScene(scene);
    else flash('The satellite picture in this link has been replaced by newer ones. See the News tab.');
  }
}

/** Keeps a section in sight while the ones above it fill up, until somebody takes over. */
function holdSection(tab, key, find) {
  const section = panel.bodies[key]?.section;
  const view = $(`view-${tab}`);
  if (!section || !view.contains(section)) return;
  if (!hasSection(key, app.center, app.radius)) {
    flash(`${LAYOUT[tab].find(([name]) => name === key)[1]}: known only ${whereSection(key)}.`);
    panel.showAway(tab);
    return;
  }
  panel.unfold(key);
  const watcher = new ResizeObserver(() => { view.scrollTop += (find?.(section) || section).getBoundingClientRect().top - view.getBoundingClientRect().top - 10; });
  const stop = () => watcher.disconnect();
  watcher.observe(view.firstElementChild.id ? view.firstElementChild : view.lastElementChild);
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, stop, { once: true, capture: true, passive: true }));
  setTimeout(stop, 15000);
}

// --- Drone zones ----------------------------------------------------------------------------------

let itemsNear = {};
function keepMapFiles(files) {
  app.mapFiles = files;
  keepList(files);
  drawOwn('mapfiles');
  markLayers();
  panel.render('mapfiles');
}
/** Opens map files, one after the other. What is wrong with some of them stays in the section. */
async function addMapFiles(files) {
  const wrong = [];
  for (const file of files) {
    try { await addMapFile(file); } catch (error) { wrong.push(`${file.name} could not be opened: ${error.message}.`); }
  }
  app.mapFileError = wrong.join(' ') || null;
  panel.render('mapfiles');
  if (wrong.length) app.jump('plan', 'mapfiles');
}
/** Shows a file and keeps it. One with the same name takes the place of the earlier one. */
async function addMapFile(file) {
  const { name, items, left } = await readMapFile(file);
  const before = app.mapFiles.find((one) => one.name === name);
  const added = { id: before?.id || Date.now().toString(36), name, items, left, time: Date.now(), hidden: false, color: before?.color || freeColor(app.mapFiles) };
  const kept = await keepFile(added);
  itemsNear = {};
  keepMapFiles(before ? app.mapFiles.map((one) => (one === before ? added : one)) : [...app.mapFiles, added]);
  app.showMapFile(added);
  // The list says the rest, where it can be seen.
  if (!kept) flash(`${name} is on the map, but this browser could not keep it. Open it again next time.`);
  else if (!tabOpen('plan')) flash(`${name}: ${countItems(items)}.`);
}
// On a computer a file can be dropped on the page.
addEventListener('dragover', (event) => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });
addEventListener('drop', async (event) => {
  const files = [...(event.dataTransfer?.files || [])];
  if (!files.length) return;
  event.preventDefault();
  const known = files.filter(({ name }) => isMapFile(name));
  if (!known.length) return void flash('Only map files can be dropped here: KML, KMZ, GeoJSON or GPX.');
  await addMapFiles(known);
});

async function importZones(file) {
  try {
    const parsed = parseZones(JSON.parse(await file.text()));
    app.ownZones = parsed;
    app.zoneFile = { name: file.name, time: Date.now() };
    app.zoneError = store.set('zones', { zones: parsed, file: app.zoneFile }) ? null : 'The zones are shown now, but the file is too big for this browser to remember. Import it again next time.';
    zones.set(app.zones);
    setLayer('zones', true);
  } catch (error) {
    app.zoneError = `Could not import ${file.name}: ${error instanceof SyntaxError ? 'it is not a JSON file' : error.message}.`;
  }
  panel.render('drone', 'flying');
}

function clearZones() {
  Object.assign(app, { ownZones: [], zoneFile: null, zoneError: null });
  store.set('zones', null);
  zones.set(app.zones);
  panel.render('drone', 'flying');
}

// --- Controls -------------------------------------------------------------------------------------

const notices = {};
function setNotice(key, message) {
  notices[key] = message;
  $('notice').replaceChildren(...Object.values(notices).filter(Boolean).map((said) => el('p', {}, ...[said].flat())));
}
let flashTimer;
/** What can be taken back is done at once, without a question first. */
function undoable(said, undo) {
  flash([`${said} `, el('button', { type: 'button', class: 'btn', onclick() { setNotice('flash', null); undo(); } }, 'Undo')]);
}
/** Stop is easy to hit on the move, so it can be taken back. */
function stopped(carryOn) {
  flash(['Stopped. ', el('button', { type: 'button', class: 'btn', onclick() { setNotice('flash', null); carryOn(); } }, 'Carry on')]);
}
function flash(message) {
  clearTimeout(flashTimer);
  setNotice('flash', message);
  flashTimer = setTimeout(() => setNotice('flash', null), Array.isArray(message) ? 9000 : Math.max(5000, message.length * 70));
}

function toggleCategory(key) {
  app.categories[app.categories.has(key) ? 'delete' : 'add'](key);
  placesChanged();
}
function placesChanged() {
  wake();
  drawPlaces();
  panel.render('places', 'glance', 'along');
}

/** The trails of the activity, not of all. */
function drawTrails() {
  const { layers } = trailsFor(app.activity);
  if (overlayLayers.trails.wmsParams.layers !== layers) overlayLayers.trails.setParams({ layers }, !app.layers.has('trails'));
}
function setActivity(key) {
  const before = ACTIVITIES[app.activity].overlays;
  app.activity = key;
  app.isNew = false;
  $('activity').value = key;
  if (app.kind) app.lookFor(null);
  app.categories = new Set(ACTIVITIES[key].places);
  before.forEach((overlay) => setLayer(overlay, false));
  drawTrails();
  ACTIVITIES[key].overlays.forEach((overlay) => setLayer(overlay, true));
  saveState();
  wake();
  drawPlaces();
  panel.render('glance', 'saved', 'conditions', 'places', 'lakes', 'sea', 'drone', 'flying', 'space', 'route', 'loops', 'onway', 'along', 'summary');
}

const option = (value, label, selected) => el('option', { value, selected }, label);

const tabs = [...document.querySelectorAll('[role="tab"]')];
/** Everything the search box can find on the page itself. */
function features() {
  const flip = (key, label) => {
    const on = !app.layers.has(key);
    setLayer(key, on);
    if (on) seeMap();
    flash(`${label}: ${on ? 'on' : 'off'}.`);
    if (on) tellReach(key);
  };
  const named = (key, label, where, run, more) => ({ label, where, run, words: (more?.isLayer && LAYER_WORDS[key]) || FEATURE_WORDS[key], ...more });
  const all = [
    ...app.saved.map((saved) => ({ label: saved.name, where: 'Saved area', run: () => openSaved(saved) })),
    ...app.myRoutes.map((route) => ({ label: route.name, where: `Saved route, ${formatDistance(route.metres)}`, run: () => app.openMyRoute(route) })),
    ...recorder.list.map((track) => ({ label: track.name, where: `Recorded ${trackDay(track)}`, run: () => app.openTrack(track) })),
    ...tabs.flatMap((tab) => LAYOUT[tab.dataset.tab].filter(([, title]) => title).map(([key, title]) => named(key, title, hasSection(key, app.center, app.radius) ? `${tab.firstChild.textContent} tab` : `Only ${whereSection(key)}`, () => app.jump(tab.dataset.tab, key), { id: `${tab.dataset.tab}/${key}`, group: tab.firstChild.textContent }))),
    ...Object.entries({ ...DATA_OVERLAYS, ...TILE_OVERLAYS }).filter(([key]) => !OWN_LINES[key] || OWN_LINES[key].list().length).map(([key, { label }]) => named(key, label, app.layers.has(key) ? 'Layer, on' : 'Layer, off', () => flip(key, label), { id: `layer/${key}`, on: app.layers.has(key), isLayer: true })),
    ...Object.keys(PLACE_CATEGORIES).map((key) => ({ label: PLACE_CATEGORIES[key].label, where: 'Places tab', words: PLACE_WORDS[key], id: `places/${key}`, group: isService(key) ? 'Services' : undefined, run: () => app.showServices(key) })),
    ...Object.entries(ACTIVITIES).map(([key, { label }]) => ({ label, where: 'Activity', run: () => setActivity(key) })),
    ...[...readySets(app.center, app.radius), ...app.layerSets].map((set) => named('sets', `${set.name} layers`, 'Set of layers', () => { if (!isShown(set, app.layers, app.base)) chooseSet(set); seeMap(); }, { isLayer: true })),
    ...Object.entries(BASEMAPS).map(([key, { label }]) => named(key, label, 'Map mode', () => { if (BASEMAPS[key].needsKey && !app.mmlKey) setLayerMenu(true); $('basemaps').querySelector(`[value="${key}"]`).click(); }, { isLayer: true })),
    { label: 'Emergency: call 112', where: 'Your location and numbers', words: FEATURE_WORDS.emergency, run: () => app.openEmergency() },
    { label: 'Watch and alarm', where: 'Keeps the screen on', words: FEATURE_WORDS.watch, run: () => watch.start() },
    { label: 'Save this area', where: 'Area tab', aka: ['save'], words: 'tallenna alue bookmark favourite favorite suosikki kirjanmerkki', run: () => saveHere() },
    { label: 'How strongly layers show', where: 'Layers', words: 'opacity transparency see-through transparent lapinakyvyys lapikuultava peittavyys', run() { setLayerMenu(true); if ($('strengths').hidden) flash('Turn on a picture layer first, such as rain, clouds or steep slopes.'); else requestAnimationFrame(() => { $('strengths').scrollIntoView({ block: 'center' }); $('strengths').querySelector('input').focus({ preventScroll: true }); }); } },
    { label: 'Share this view', where: 'Link or QR code', words: 'jaa qr link', run: () => openShare() },
    { label: 'Printable report', where: 'Print or PDF', words: 'tulosta raportti pdf print naapurusto asuminen neighbourhood report', run: () => report.open() },
    { label: 'Follow this route', where: 'Plan tab', words: 'navigate navigation seuraa reitti opastus gps', run: () => { if (app.route.points.length > 1) follower.start(); else { app.jump('plan', 'route'); flash('Draw a route or open a GPX file first.'); } } },
    { label: recorder.active ? 'Finish recording' : 'Record my track', where: 'Plan tab', words: 'tallenna jalki nauhoita lenkki gps log', run: () => (recorder.active ? recorder.finish() : app.record('start')) },
    { label: 'Turn back in time', where: 'While following a route', words: 'time limit turnaround back by sunset aikaraja takaisin kaannos home before dark', run: () => { if (follower.active) follower.openMore(); else { app.jump('plan', 'route'); flash('Follow a route first. The limit is under More in its bar.'); } } },
    { label: 'Find a stop on the way', where: 'Plan tab', words: 'matkan varrella pysähdys välipysähdys tauko fuel food charging break detour along the way', run: () => { if (app.trip.to) { app.jump('plan', 'directions'); app.addingStop(); } else if (app.route.points.length > 1) app.jump('plan', 'along'); else { app.directionsTo(null); flash('First choose where you are going, or draw a route.'); } } },
    { label: app.car ? 'Back to the car' : 'Remember where the car is', where: 'Plan tab', words: 'missa auto on parkissa pysakointi parkkipaikka parked car find my car', run: () => { if (app.car) app.backToCar(); else { app.directionsTo(null); app.carIsHere(); } } },
    { label: 'Parking at the destination', where: 'Plan tab', words: 'pysakointi parkkipaikka parkki parkkihalli park the car', run: () => { if (!app.trip.to) { app.directionsTo(null); return flash('First choose where you are going.'); } app.jump('plan', 'directions'); if (app.trip.mode === 'car' && app.trip.state === 'ready') app.findParking(); else flash('Choose Drive first.'); } },
    { label: 'Take me home', where: 'Plan tab', aka: ['koti', 'kotiin', 'home'], words: 'koti kotiin kotimatka vie minut home way home last bus viimeinen bussi juna illan viimeinen', run: () => app.goHome() },
    { label: 'Guide me on a bus or train trip', where: 'Plan tab', words: 'get off alert milloin jaan pois pysakki bussi juna opastus halytys follow transit trip', run: () => { app.directionsTo(null); if (app.trip.mode === 'transit' && app.trip.list?.length) app.goAlong(); else flash('Choose where to go and Bus or train, then press Guide me.'); } },
    { label: 'Directions', where: 'Plan tab', words: 'reittiohjeet ajo-ohjeet navigointi miten paasen route way to walk drive bus train', run: () => app.directionsTo(null) },
    { label: 'Look around', where: 'Camera', words: 'ar vr xr augmented reality kamera camera kompassi compass suunta ymparisto panorama', run: () => app.look() },
    { label: document.documentElement.classList.contains('light') ? 'Dark colours' : 'Light colours', where: 'Reading in bright light', words: 'vaalea tumma teema dark light mode theme bright sunlight aurinko', run: () => settings.set('colours', document.documentElement.classList.contains('light') ? 'dark' : 'light') },
    { label: 'Full screen', where: 'Tools', words: 'fullscreen koko näyttö kokoruutu maximize', run: () => { if (!fullScreen.toggle()) setMoreMenu(true); } },
    { label: '3D view', where: 'Layers', words: '3d kolmiulotteinen vr ar xr virtual augmented reality terrain model maasto maastomalli mountains shadows sun varjot aurinko fly flyover', run: () => app.openModel() },
    { label: 'Compass', where: 'Tools', words: 'kompassi suunta ilmansuunta pohjoinen north heading bearing', run: () => app.openTools('compass') },
    { label: 'GPS position and height', where: 'Tools', words: 'gps sijainti koordinaatit coordinates altitude elevation korkeus nopeus speed accuracy tarkkuus', run: () => app.openTools('position') },
    { label: 'Slope and level', where: 'Tools', words: 'kaltevuus jyrkkyys vatupassi level inclinometer avalanche lumivyory angle kulma', run: () => app.openTools('slope') },
    { label: 'Height of a tree or a building', where: 'Tools', words: 'korkeus mittaa puu clinometer hypsometer measure tall', run: () => app.openTools('height') },
    { label: 'Flashlight, SOS and whistle', where: 'Tools', words: 'taskulamppu valo torch light signal morse pilli hata sos', run: () => app.openTools('signal') },
    { label: 'My location', where: 'Map', words: 'sijainti gps', run: () => $('locate').click() },
    { label: 'Draw route', where: 'Map', words: 'reitti', run: () => setDrawing(true) },
    { label: 'Compare areas', where: 'Area tab', words: 'vertaa alueita vertailu muuttaminen asuminen moving where to live side by side places people',
      run() {
        app.jump('area', 'saved');
        if (areasToCompare().length > 1) return compareLife();
        return flash('Save this area, move to another one, and compare them here.');
      } },
    { label: 'Compare two dates', where: 'Satellite pictures', words: 'vertaa satelliittikuvia satellite before after ennen jalkeen season change', run: () => startCompare(true) },
    { label: 'Trip plan for somebody at home', where: 'Plan tab', words: 'matkasuunnitelma kotiin jaava turvallisuus safety when to call for help back by lahetys send', run: () => { app.jump('plan', 'tripplan'); panel.tripPlan.open('home'); } },
    { label: 'Trip summary for those coming along', where: 'Plan tab', words: 'yhteenveto kavereille friends companions send summary', run: () => { app.jump('plan', 'tripplan'); panel.tripPlan.open('along'); } },
    { label: compare.active ? 'Stop comparing' : 'Compare two maps', where: 'Map', words: 'compare swipe before after split vertaa vertailu ennen jalkeen', run: () => (compare.active ? compare.set(null) : startCompare()) },
    { label: 'Measure', where: 'Map', words: 'mittaa etäisyys pinta-ala distance area bearing compass suunta line of sight näkyvyys viewshed', run: () => measure.set(true) },
  ];
  const notes = app.allNotes().map((note) => ({ label: noteName(note), words: `note ${NOTE_KINDS[note.kind].label} ${note.text}`, run: () => app.showNote(note),
    where: `${note.text ? NOTE_KINDS[note.kind].label : 'Yours'}, ${formatDistance(distance(app.center, note))} ${direction(app.center, note)}` }));
  // The ones written out above are all things to do.
  return notes.concat(all.map((item) => (item.id || !item.words || item.where === 'Map mode' ? item : { ...item, id: `do/${item.label}`, group: item.where === 'Tools' ? 'Tools' : 'Do' })));
}

/** What of the area can be found by name or kind, with what has been loaded so far. */
function thingsHere() {
  const { rescue: help, cameras: roads, articles } = app.sources;
  const of = (items, more) => within(items || [], app.center, app.radius).map((item) => ({ distance: item.distance, where: item, ...more(item) }));
  return [
    ...of(app.allPlaces(), (p) => ({ name: p.name, kind: placeKind(p), words: wordsFor(p), run: () => app.showPlace(p) })),
    ...of(help.data?.points, (r) => ({ name: r.name, kind: r.what, words: `${RESCUE_KINDS[r.kind].one} ${FEATURE_WORDS.rescue}`, run: () => app.showMoving('rescue', r) })),
    ...of(roads.data, (c) => ({ name: c.name, kind: 'Road camera', words: c.name.replace(/^Road (\d+).*/, 'vt$1 kt$1 st$1 tie $1 road camera kelikamera'), run: () => app.openCamera(c) })),
    ...app.itemsHere().filter(({ name }) => name).map((one) => ({ distance: one.distance, where: one, name: one.name, kind: one.file.name, words: '', run: () => app.showMapItem(one) })),
    ...of(articles.data, (one) => ({ name: one.title, kind: 'Wikipedia article', run: () => app.jump('places', 'articles') })),
    ...happeningsNear().filter((one) => one.lat !== undefined).map((one) => ({ distance: one.distance, where: one, name: one.name, kind: KINDS[one.kind].one, words: `${KINDS[one.kind].label} ${whenText(one)}`, run: () => showHappening(one) })),
  ];
}

const TAB_COLUMNS = 5; // as in style.css
function openTab(name, showPanel = true) {
  for (const tab of tabs) {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !active;
  }
  store.tab.set('tab', name);
  if (inSheet()) { setLayerMenu(false); setMoreMenu(false); }
  if (showPanel) pages.closeAll();
  if (card.open && showPanel) map.closePopup(); // it is where the list belongs
  if (showPanel) { setPanel(true); roomFor('panel'); }
  if (name === 'area') panel.render('offline');
  panel.gather(name);
  wake();
  if (teamTabOpen()) setUnread(0);
}

function setMoreMenu(open) {
  if (open) placeMenus();
  else if ($('more-menu').contains(document.activeElement)) $('more').focus({ preventScroll: true });
  $('more-menu').hidden = !open;
  $('more').setAttribute('aria-expanded', String(open));
  if (open) { setLayerMenu(false); $('directions').focus({ preventScroll: true }); }
  backChanged();
}
/** Leaves out the map modes that show nothing here: the Finnish ones abroad, and the saved one before anything is saved. */
function offerBases() {
  for (const input of $('basemaps').querySelectorAll('input')) {
    const { needsKey, saved } = BASEMAPS[input.value];
    input.parentElement.hidden = !input.checked && Boolean((needsKey && !inFinland(app.center)) || (saved && !packs().length));
  }
}
function setLayerMenu(open) {
  if (open) setMoreMenu(false);
  // Closing it hides what has the focus, which then goes back to the button.
  if (!open && $('layer-menu').contains(document.activeElement)) $('layers').focus({ preventScroll: true });
  $('layer-menu').hidden = !open;
  if (open) { placeMenus(); updateSwitches(); offerBases(); }
  $('layers').setAttribute('aria-expanded', String(open));
  // On a phone it covers everything, so whoever uses a keyboard or a screen reader has to be taken along.
  if (open) $('layers-close').focus({ preventScroll: true });
  backChanged();
}

function buildControls() {
  const activity = $('activity');
  activity.append(...Object.entries(ACTIVITIES).map(([key, a]) => option(key, a.label, key === app.activity)));
  activity.addEventListener('change', () => setActivity(activity.value));

  const radius = $('radius');
  radius.append(...RADII_KM.map((km) => option(String(km), `${km} km`, km * 1000 === app.radius)));
  radius.addEventListener('change', () => setArea(app.center, Number(radius.value) * 1000, app.placeName));

  $('basemaps').append(...Object.entries(BASEMAPS).map(([key, base]) => el('label', { class: 'layer-chip' },
    el('input', { type: 'radio', name: 'base', value: key, checked: key === app.base, onchange: () => { setBasemap(key); saveState(); } }), el('span', {}, base.label))));

  $('mml-key').value = app.mmlKey;
  $('mml-form').addEventListener('submit', (event) => {
    event.preventDefault();
    app.mmlKey = $('mml-key').value.trim();
    store.set('mmlKey', app.mmlKey);
    setBasemap(document.querySelector('[name="base"]:checked').value);
    saveState();
  });

  const groups = Object.groupBy(Object.entries({ ...DATA_OVERLAYS, ...TILE_OVERLAYS }), ([, layer]) => layer.group);
  for (const [name, layers] of Object.entries(groups)) {
    $('overlays').append(el('fieldset', {}, el('legend', {}, name), el('div', { class: 'layer-chips' }, layers.map(([key, layer]) => el('label', { class: 'layer-chip', title: layer.label },
      el('input', { type: 'checkbox', id: `layer-${key}`, checked: app.layers.has(key), onchange: (e) => { setLayer(key, e.target.checked); if (e.target.checked) tellReach(key); } }), el('span', {}, shortName(key))))), name === 'Weather' && $('metric').parentElement));
  }

  const metric = $('metric');
  metric.append(...Object.entries(STATION_METRICS).map(([key, m]) => option(key, m.label, key === app.metric)));
  metric.addEventListener('change', () => {
    app.metric = metric.value;
    saveState();
    setLayer('stations', true);
    drawStations();
  });

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => openTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -TAB_COLUMNS, ArrowDown: TAB_COLUMNS }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = Math.abs(step) === 1 ? tabs[(i + step + tabs.length) % tabs.length] : tabs[i + step];
      if (!next) return;
      openTab(next.dataset.tab);
      next.focus();
    });
  });

  $('radar-time').max = String(STEPS);
  $('radar-time').addEventListener('input', () => radar.seek(Number($('radar-time').value)));
  $('radar-play').addEventListener('click', radar.togglePlay);
  const swatch = (color) => el('i', { style: `background:${color}` });
  $('radar-legend').append(LEGENDS.radar.from, el('span', { class: 'ramp' }, LEGENDS.radar.colors.map(swatch)), LEGENDS.radar.to);
  $('steep-legend').append('Steeper than', ...STEEP_STEPS.map(([degrees, color]) => el('span', { class: 'legend' }, swatch(color), `${degrees}°`)), el('span', { id: 'steep-far', class: 'hint' }, 'Zoom in: small slopes disappear from this far.'));
  const showFar = () => {
    $('steep-far').hidden = map.getZoom() >= 12;
    const step = curveStep(map.getZoom());
    $('curves-legend').textContent = step ? `Height curves every ${step} m, thick ones every ${step * THICK_EVERY} m` : 'Zoom in to see the height curves';
  };
  map.on('zoomend', showFar);
  showFar();
  $('residents-legend').append('People per km²', ...LEGENDS.residents.steps.map(([label, color]) => el('span', { class: 'legend' }, swatch(color), label)));
  $('fire-legend').append('Fire danger', ...LEGENDS.fireRisk.steps.map(([label, color]) => el('span', { class: 'legend' }, swatch(color), label)));
  $('rain-legend').append('Rain in 24 h', ...LEGENDS.rainDay.steps.map(([label, color]) => el('span', { class: 'legend' }, swatch(color), label)));

  $('layers').addEventListener('click', () => setLayerMenu($('layer-menu').hidden));
  $('more').addEventListener('click', () => setMoreMenu($('more-menu').hidden));
  $('more-menu').addEventListener('click', (event) => { if (event.target.closest('button') && !event.target.closest('.zoom-row, #full-screen')) setMoreMenu(false); }, true);
  $('zoom-in').addEventListener('click', () => map.zoomIn());
  $('zoom-out').addEventListener('click', () => map.zoomOut());
  // A tap on the map beside an open menu closes the menu, and does nothing else.
  $('map').parentElement.addEventListener('click', (event) => {
    if (!$('map').contains(event.target) || inSheet() || ($('layer-menu').hidden && $('more-menu').hidden)) return;
    event.stopPropagation();
    setLayerMenu(false);
    setMoreMenu(false);
  }, true);
  $('compare-start').addEventListener('click', () => startCompare());
  $('layers-none').addEventListener('click', hideLayers);
  $('settings').addEventListener('click', () => app.jump('area', 'settings'));
  $('more-close').addEventListener('click', () => { setMoreMenu(false); $('more').focus(); });
  $('layers-close').addEventListener('click', () => { setLayerMenu(false); $('layers').focus(); });
  $('draw').addEventListener('click', () => {
    if (!app.route.drawing) openTab('plan', false);
    setDrawing(!app.route.drawing);
  });
  $('measure').addEventListener('click', () => measure.set(!measure.active()));
  $('draw-follow').checked = app.follow;
  $('draw-follow').addEventListener('change', () => { app.follow = $('draw-follow').checked; store.set('follow', app.follow); });
  $('draw-undo').addEventListener('click', undoPoint);
  $('draw-cancel').addEventListener('click', () => { cancelDrawing(); openTab('plan'); });
  $('draw-remove').addEventListener('click', () => removeStop(app.route.stops.indexOf(chosenStop)));
  $('draw-done').addEventListener('click', () => {
    setDrawing(false);
    openTab('plan');
  });
  sheet = createSheet({
    main: document.querySelector('main'), panel: $('panel'), grip: $('grip'), handles: [$('grip'), document.querySelector('.tab-row')], active: onPhone,
    state: sheetState, manner: () => settings.get('sheet'), chosen: () => sheetShare, set: setSheet, back: () => setSheet('half', { keep: true }), grow: () => map.invalidateSize({ pan: false }),
    over(px) { card.lift(px); lowMap(px); }, bars: barsHeight,
  });
  nameGrip();
  $('sheet-map').addEventListener('click', () => { setSheet('map'); $(onPhone.matches ? 'grip' : 'panel-toggle').focus({ preventScroll: true }); });
  $('panel-toggle').addEventListener('click', () => setPanel(document.body.classList.contains('panel-hidden')));
  $('locate').addEventListener('click', () => {
    const on = guiding();
    if (!on) return app.locate();
    on.recentre();
    tellLocate();
  });
  $('look-here').addEventListener('click', () => {
    if ($('look-here').getAttribute('aria-disabled') === 'true') return flash(map.getZoom() < 8 ? 'Zoom in first.' : 'This is the area already. Move the map to another place first.');
    const { lat, lng } = map.getCenter().wrap();
    return setArea({ lat, lon: lng });
  });
  $('skip').addEventListener('click', (event) => {
    event.preventDefault();
    setPanel(true);
    $('panel').querySelector('[role="tab"][aria-selected="true"]').focus();
  });
  $('share').addEventListener('click', openShare);
  $('sos').addEventListener('click', app.openEmergency);
  $('directions').addEventListener('click', () => app.directionsTo(null));
  $('model').addEventListener('click', () => app.openModel());
  fullScreen.offer();
  $('tools').addEventListener('click', () => app.openTools());
  // The buttons in the popup of whatever is open on the map.
  map.on('popupopen', ({ popup }) => { opened = popup; popup.getElement().classList.remove('leaving'); backChanged(); });
  // Its box stays for a moment while it fades.
  map.on('popupclose', ({ popup }) => { popup.getElement()?.classList.add('leaving'); backChanged(); });
  document.addEventListener('popupgrown', showWhole);
  document.addEventListener('click', ({ target }) => {
    const go = target.closest?.('[data-go]')?.dataset.go;
    if (!go || !opened) return;
    const { lat, lng } = opened.getLatLng().wrap();
    const point = { lat, lon: lng };
    const content = target.closest('.popup');
    const thing = { id: 'chosen', kind: 'place', ...point, name: content.dataset.name || content.querySelector('strong').textContent };
    if (go === 'share') return sharePlace(thing, content.dataset.kind);
    map.closePopup();
    if (go === 'look') app.look(thing);
    else if (go === 'save') editNote({ ...point, kind: NOTE_FOR[content.dataset.kind], text: 'spot' in content.dataset ? '' : thing.name });
    else if (go === 'home') app.setHome(point);
    else if (go === 'research') setArea(point);
    else if (go === 'measure') measure.set(true, [point]);
    else if (go === 'team') app.teamwork.point(point);
    else if (go === 'start') { setDrawing(true); setRoute([point]); }
    else if (go === 'directions') app.directionsTo(thing);
    else if (go === 'from') app.directionsFrom(thing);
    else if (app.ahead?.list.some((one) => distance(one, point) < 1)) app.addAhead({ ...app.ahead.list.find((one) => distance(one, point) < 1), name: thing.name });
    else if (app.trip.to) app.addVia(thing);
    else follower.newWay('stop', { stop: { lat, lon: lng, name: thing.name } });
  });
  $('alert-open').addEventListener('click', openAlertsNow);
  $('watch').addEventListener('click', () => watch.start());

  const results = $('results');
  const line = (label, where, onclick) => el('button', { type: 'button', onclick }, el('span', {}, label), where && el('span', { class: 'dim' }, where));
  const choose = (place) => {
    map.closePopup(); // it was about the place before
    results.replaceChildren();
    $('query').value = '';
    if (place.name) store.set('recent', [{ lat: place.lat, lon: place.lon, name: place.name }, ...store.get('recent', []).filter((other) => other.name !== place.name)].slice(0, 5));
    setArea(place, app.radius, place.name?.split(',')[0]);
  };
  let goesThere = false; // the list was opened to change the area
  /** A place in the area, or one with that name around it, shows its card. Everything else moves the area there. */
  const see = (place, away = distance(place, app.center) > app.radius) => {
    if (goesThere || away) return choose(place);
    results.replaceChildren();
    $('query').value = '';
    app.showPlace({ id: '', category: '', facts: [], hours: '', ...place, name: place.title || place.name, kind: place.kind || (place.about || 'place').split(',')[0].replace(/^./, (c) => c.toUpperCase()) });
  };
  const namesFor = nameAsker(() => answerAgain());
  const run = (item) => {
    results.replaceChildren();
    $('query').value = '';
    if (item.id) store.set('used', [item.id, ...store.get('used', []).filter((id) => id !== item.id)].slice(0, 4));
    item.run();
  };
  const chips = (title, items) => items.length > 0 && el('div', { class: 'result-group' }, el('h3', {}, title), el('div', { class: 'chips' }, items.map((item) => el('button', { type: 'button', class: 'chip', 'aria-pressed': item.on === undefined ? null : String(item.on), onclick: () => run(item) }, item.label))));
  const show = (...lines) => results.replaceChildren(...lines.flat().filter(Boolean));
  const townLine = (town) => line(town.name, `${town.about}, ${formatDistance(distance(app.center, town))}`, () => choose(town));
  const say = (text) => el('p', { role: 'status' }, text);

  /** One tap to the areas somebody keeps, and to keep this one. */
  function myPlaces() {
    const isHere = (place) => distance(place, app.center) < 100;
    const mine = [app.home && { label: 'Take me home', run: () => app.goHome() }, app.home && { label: 'Area around home', run: () => setArea(app.home, app.radius, 'Home') }, ...app.saved.slice(0, 6).map((saved) => ({ label: saved.name, run: () => openSaved(saved) }))].filter(Boolean);
    if (app.saved.some(isHere)) return mine;
    return [...mine, { label: 'Save this area',
      run: saveHere }];
  }
  const recentPlaces = () => store.get('recent', []).filter((place) => validPoint(place.lat, place.lon)).map((place) => line(String(place.name), 'Recent', () => choose(place)));
  /** Only somewhere to go. Typing searches as usual. */
  $('area-name').addEventListener('click', () => {
    $('query').value = '';
    $('query').focus();
    goesThere = true;
    show(chips('My places', [{ label: 'Where I am', run: () => app.locate() }, ...myPlaces()]), chips('Cities', START_CITIES.map((city) => ({ label: city.name, run: () => app.startAt(city) }))), recentPlaces(), say('Or type a place, an address or coordinates.'));
  });
  /** Everything the page does, by tab. Layers and map modes have their own menu. */
  function browse() {
    const groups = Object.groupBy(features().filter((item) => item.group), (item) => item.group);
    const { Do, Tools, ...sections } = groups;
    show(chips('Do', Do), chips('Tools', Tools), Object.entries(sections).map(([name, items]) => chips(name, items)), line('Layers and map modes', 'Layers', () => { show(); setLayerMenu(true); seeMap(); }));
    results.scrollTop = 0;
    results.querySelector('button').focus();
  }

  const isKnownHere = (id) => { const [tab, key] = id.split('/'); return tab === 'layer' ? hasLayer(key, app.center, app.radius) : hasSection(key, app.center, app.radius); };
  const asks = (list) => list.map((label) => ({ label, run: () => { $('query').value = label; $('query').focus(); suggest(); } }));
  /** The question whose answer is in the list. It is kept once the list closes, for another time. */
  let lastAsked = null;
  function keepAsked() {
    const text = lastAsked;
    lastAsked = null;
    if (!text || NEARBY.includes(text)) return;
    const same = (other) => other.toLowerCase() === text.toLowerCase();
    store.set('asked', [text, ...store.get('asked', []).filter((other) => !same(other))].slice(0, 3));
  }
  function moreQuestions() {
    $('query').focus();
    show(Object.entries(examplesFor(app.center, app.radius)).map(([title, list]) => chips(title, asks(list))), store.get('asked', []).length > 0 && line('Forget what I asked', 'Asked lately', () => { store.set('asked', []); suggest(); $('query').focus(); }));
    results.scrollTop = 0;
  }

  /** While somebody types: what the page does and what is in the area. When the box is empty: what they used, shortcuts and where they went. */
  const suggest = () => {
    const query = $('query').value.trim();
    if (!query) keepAsked();
    // Somebody new came to type a place: nothing else is in the way.
    if (!query && app.welcomeStep === 'open') return show();
    if (!query) {
      const all = features();
      const pick = (ids) => ids.map((id) => all.find((item) => item.id === id)).filter(Boolean);
      const used = store.get('used', []);
      const before = store.get('asked', []);
      const now = questionsNow(app.center, app.radius, Date.now() + app.localOffset()).filter((text) => !before.includes(text)).slice(0, before.length ? 2 : 4);
      return show(chips('My places', myPlaces()), chips('Nearby', asks(NEARBY)), chips('Ask', [...asks([...before, ...now]), { label: 'More questions…', run: moreQuestions }]), chips('Used lately', pick(used)), chips('Shortcuts', pick([...SHORTCUTS.all, ...SHORTCUTS[app.activity]].map((id) => (id === 'layer/radar' && !isKnownHere(id) ? 'layer/rainWorld' : id)).filter((id) => !used.includes(id) && isKnownHere(id)).slice(0, 7))), recentPlaces(), line('Everything this page does', 'Browse', browse));
    }
    readTowns();
    if (parseCoordinates(query)) return show(line(`Go to ${query}`, 'Coordinates', () => $('search').requestSubmit()));
    townsMeant.clear();
    const answered = answers(query);
    lastAsked = answered?.rows.some(({ stay }) => !stay) ? query : null;
    asked = new Set(answered?.needs);
    if (asked.size) wake();
    const shown = new Set(answered?.places?.map((place) => place.id));
    const direct = (answered?.rows || []).map(({ title, text, note, open, stay, run: go }) => el('button', { type: 'button', class: 'answer', onclick: () => { if (!stay) return run({ run: go }); go(); $('query').focus(); suggest(); } },
      el('span', { class: 'dim' }, title), el('b', {}, text), note && el('span', { class: open ? 'open' : open === false ? 'warn' : 'dim' }, note)));
    // "All 31 in the Places tab" has the rest of that kind, and the way there.
    const whole = answered?.rows.find(({ all }) => all)?.all;
    const found = findFeatures(query, features()).filter((item) => !whole || item.id !== `places/${whole}`).map((item) => [item.rank, line(item.label, item.where, () => run(item))]);
    const things = findThings(query, thingsHere(), 12).filter((thing) => !shown.has(thing.where.id) && !(whole && thing.where.category === whole))
      // Several toilets of one building are one answer.
      .filter((thing, i, all) => thing.name || !all.slice(0, i).some((other) => !other.name && other.kind === thing.kind && Math.abs(other.distance - thing.distance) < 60 && direction(app.center, other) === direction(app.center, thing))).slice(0, 4).map((thing) => [thing.inside, line(thing.name || thing.kind, `${thing.name ? `${thing.kind}, ` : ''}${formatDistance(thing.distance)} ${direction(app.center, thing.where)}`, () => run(thing)), thing.where, thing]);
    const byName = answered ? [] : (namesFor(query, app.center).list || []).filter((place) => !things.some(([, , at, { name }]) => distance(at, place) < 60 && !(isNamed(query, place.name) && !isNamed(query, name))))
      .map((place) => [false, line(place.name, `${place.kind}, ${formatDistance(place.distance)}`, () => see(place, false)), null, place]);
    const townsNamed = findTowns(towns, query, answered ? 1 : 3).filter((town) => town.exact || !answered);
    // A small one far away is less likely than what is around here.
    const placeOf = (town) => (town.exact ? 0 : town.weight >= 2 ? 1 : 2);
    const townsWhere = (order) => townsNamed.filter((town) => placeOf(town) === order).map(townLine);
    const thingsWhere = (inside) => (inside ? things.filter(([is]) => is) : exactFirst(query, [...things.filter(([is]) => !is), ...byName], ([, , , thing]) => thing)).map(([, node]) => node);
    // A feature that has the word in its name comes before the things, one that only has it as a keyword after them. Last, names
    // with the word in the middle of another.
    return show(direct, townsWhere(0), found.filter(([rank]) => rank < 3).map(([, node]) => node), townsWhere(1), thingsWhere(false), townsWhere(2).slice(0, 2), found.filter(([rank]) => rank >= 3).map(([, node]) => node), thingsWhere(true), line(`Search places for “${query}”`, 'Everywhere', () => searchEverywhere(query)));
  };
  /** New data for the question that is still in the box. Not while somebody is choosing from the list, or it would move under them. */
  answerAgain = () => { if (results.childElementCount && document.activeElement === $('query')) suggest(); };
  $('query').addEventListener('input', suggest);
  $('query').addEventListener('focus', () => { suggest(); readTowns(); });
  // The box keeps the focus after a choice, so the next tap in it is no new focus.
  $('query').addEventListener('click', () => { if (!results.childElementCount) suggest(); });
  $('search').addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const choices = [$('query'), ...results.querySelectorAll('button')];
    if (!step || choices.length < 2 || !choices.includes(document.activeElement)) return;
    event.preventDefault();
    choices[(choices.indexOf(document.activeElement) + step + choices.length) % choices.length].focus();
  });
  $('search').addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = $('query').value.trim();
    if (!query) return;
    const point = parseCoordinates(query);
    if (point) return choose(point);
    // The answer is there already: Enter only puts the keyboard of a phone away.
    if (answers(query)) { suggest(); if (matchMedia('(pointer: coarse)').matches) $('query').blur(); return; }
    const [town] = findTowns(towns, query, 1);
    if (town?.exact) return choose(town);
    // Something around here has that name: the list of them is the answer.
    const asked = namesFor(query, app.center);
    if (asked.list?.length > 1) { suggest(); putKeyboardAway(); return; }
    await searchFor(query, asked.done);
  });
  const putKeyboardAway = () => { if (matchMedia('(pointer: coarse)').matches) $('query').blur(); };
  const searchEverywhere = (query) => searchFor(query, Promise.resolve([]));
  /** near: what has that name around here, when that counts. */
  async function searchFor(query, near) {
    show(say('Searching…'));
    const left = () => $('query').value.trim() !== query || !results.childElementCount; // something else was typed, or the list was closed
    const found = await nearOrWorld(near, async () => (left() ? [] : addressFirst(query, await searchPlace(query, app.center))));
    if (left()) return;
    // One answer needs no choice.
    if (found.list.length === 1) { see(found.list[0], found.near ? false : undefined); putKeyboardAway(); }
    else if (found.near) { suggest(); putKeyboardAway(); }
    else if (found.list.length) results.replaceChildren(...found.list.map((place) => line(place.title || place.name, [place.about, formatDistance(distance(app.center, place))].filter(Boolean).join(', '), () => see(place))));
    else show(say(!found.error ? 'Nothing found. Try another name, or coordinates such as 60.17, 24.94.' : navigator.onLine === false ? 'No connection. Only what this page has read before can be found.' : `The search did not work: ${found.error.message}.`), found.error && line('Try again', '', () => searchFor(query, near)));
  }
  new MutationObserver(() => { if (!results.childElementCount) { keepAsked(); goesThere = false; } }).observe(results, { childList: true });
  $('search').addEventListener('focusout', ({ relatedTarget }) => { if (relatedTarget && !$('search').contains(relatedTarget)) results.replaceChildren(); });
  // By its path: a button in the results may have been replaced by what it did.
  document.addEventListener('click', (event) => { if (![$('search'), $('area-name')].some((one) => event.composedPath().includes(one))) results.replaceChildren(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      // The browser would empty the box as well, which would open the list again.
      if (event.target === $('query') && results.childElementCount) event.preventDefault();
      report.close();
      if ($('layer-menu').hidden && $('more-menu').hidden) pages.close();
      results.replaceChildren();
      setLayerMenu(false);
      if (!$('more-menu').hidden) { setMoreMenu(false); $('more').focus(); }
      if (app.route.drawing) setDrawing(false);
      measure.set(false);
    }
    if (event.key === '/' && !event.target.closest('input, select, textarea')) {
      event.preventDefault();
      $('query').focus();
    }
  });
}

/** Under its own name where it has one. Otherwise somebody has to give it one. */
async function saveHere() {
  if (!app.placeName) await loadTowns().then(knowTowns, () => { /* It gets its coordinates as the name. */ });
  const old = saveArea();
  const { name } = savedHere();
  flash(old ? `Already saved as “${name}”. The name can be changed under Saved areas.` : `Saved as “${name}”. It is in the search box and under Saved areas.`);
}

/** From the bar: the worst alert of here, opened, and in the panel. */
function openAlertsNow() {
  const worst = app.watching.alerts.find((a) => a.here && a.level >= 1);
  if (worst) app.openAlerts.add(worst.id);
  app.jump('safety', 'hazards');
  panel.render('hazards');
  $('view-safety').scrollTop = 0;
}

/** The panel: 'half' beside the map, 'map' without it, and on a phone 'full' over the map. */
const sheetState = () => (document.body.classList.contains('panel-hidden') ? 'map' : document.body.classList.contains('panel-full') ? 'full' : 'half');
const GRIP = { map: 'Show the panel', half: 'Make the panel taller', full: 'Make the panel lower' };
/** While the panel is away its strip tells where this is and the weather. */
function nameGrip(state = sheetState()) {
  const name = app.placeName || (distance(app.center, DEFAULT_AREA) < 100 ? DEFAULT_AREA.name : 'Chosen area');
  if ($('area-name').textContent !== name) {
    $('area-name').textContent = name;
    $('area-name').setAttribute('aria-label', `${name}. Choose another place`);
  }
  $('grip-text').replaceChildren(el('b', {}, name), ` ${app.watching.weather || ''}`);
  $('grip').setAttribute('aria-label', state !== 'map' ? GRIP[state] : `${$('grip-text').textContent}. ${GRIP.map}`);
}
const backChanged = createBackButton(() => {
  if (!$('layer-menu').hidden) return () => setLayerMenu(false);
  if (!$('more-menu').hidden) return () => setMoreMenu(false);
  if (!anyPhone.matches) return null;
  if (pages.inPage) return () => pages.close();
  if (document.querySelector('.leaflet-popup:not(.leaving)')) return () => map.closePopup();
  return sheetState() === 'full' ? () => setSheet('half') : null;
}, matchMedia('(pointer: coarse)').matches ? globalThis.CloseWatcher : null);
let sheet = null; // only its stop() is needed here
let sheetShare = store.get('sheet', HALF);
if (!(sheetShare > 0 && sheetShare < 1)) sheetShare = HALF;
const LEAST_MAP = 150; // px of the map in which something can be shown
const CARD_ROOM = 130; // px below the tabs that a card needs to be read there
const mapWrap = document.querySelector('.map-wrap');
function shareSheet(share) {
  sheetShare = share;
  document.body.style.setProperty('--sheet', `${(share * 100).toFixed(2)}%`);
}
shareSheet(sheetShare);
/** covered: px of it under the panel while that is pulled. */
const lowMap = (covered = 0) => document.body.classList.toggle('map-low', onPhone.matches && mapWrap.clientHeight - covered < 230);
new ResizeObserver(() => { if (!document.body.classList.contains('sheet-pulled')) lowMap(); }).observe(mapWrap);
/** Is there a panel with enough room for what opens in it: a tapped pin, the layers, the tools. */
const inSheet = () => (sideways.matches && sheetState() !== 'map') || onPhone.matches && (sheetState() === 'full' || (sheetState() === 'half' && sheetShare * mapWrap.parentElement.clientHeight >= TABS + CARD_ROOM + barsHeight()));
// The rain timeline, legends, radio and what is being drawn, measured or followed: along the bottom of the panel, so that nothing lies on the map.
// Only beside a panel that is put away on a wide screen they have no other place.
const dock = $('dock');
const settings = createSettings((key) => {
  if (key !== 'size') map.closePopup();
  applySettings();
  panel.render('settings', ...(key === 'news' || !key ? ['news', 'newsnow', 'glance'] : []));
});
app.settings = settings;
const phoneLight = matchMedia('(prefers-color-scheme: light)');
phoneLight.addEventListener('change', () => applyLooks());
/** Text size and colours. The same is done in the head of index.html, before anything is drawn. */
function applyLooks() {
  const root = document.documentElement;
  const colours = settings.get('colours');
  root.classList.toggle('light', colours === 'light' || (colours === 'phone' && phoneLight.matches));
  root.dataset.size = settings.get('size');
  document.querySelector('[name="theme-color"]').content = root.classList.contains('light') ? '#ffffff' : '#101216';
}
function applySettings() {
  applyLooks();
  setLanguagesRead(languagesRead(settings.get('news'), navigator.languages || []));
  placeDock();
  const touch = matchMedia('(pointer: coarse)').matches;
  map.options.zoomSnap = touch && settings.get('zoom') === 'exact' ? 0 : 1;
  const left = settings.get('hand') === 'left';
  document.body.classList.toggle('left-hand', left);
  // Beside the buttons on the map.
  Object.assign(L.Popup.prototype.options, { autoPanPaddingTopLeft: [left ? 66 : 8, POPUP_TOP], autoPanPaddingBottomRight: [left ? 8 : 66, 8] });
  keepScale();
  document.body.classList.toggle('with-zoom', settings.get('zoomButtons') === 'on');
}
function keepScale() { document.documentElement.classList.toggle('page-zoom', settings.get('pinch') === 'page' || window.visualViewport?.scale > 1.01); }
const barsHeight = () => (dock.parentElement === $('panel') ? dock.offsetHeight : 0);
new ResizeObserver(() => document.body.style.setProperty('--bars', `${barsHeight()}px`)).observe(dock);
function placeDock() {
  const home = settings.get('bars') === 'map' || (!onPhone.matches && sheetState() === 'map') ? mapWrap : $('panel');
  if (dock.parentElement !== home) home.append(dock, $('notice'));
}
const menuPlaces = ['layer-menu', 'more-menu'].map((id) => { const mark = document.createComment(id); $(id).before(mark); return [$(id), mark]; });
/** The menus open in the panel, at the height it has. Without room there they are boxes over the map. */
function placeMenus() {
  for (const [menu, mark] of menuPlaces) {
    if (inSheet() === (menu.parentElement === $('panel'))) continue;
    if (inSheet()) $('panel').append(menu);
    else mark.after(menu);
  }
}
/** The height of the panel is the user's own. It changes by itself only when what was asked for could not be seen at all.
 * Makes room in the panel, or on the map, when it was put too low or too high for what is opened now. */
function roomFor(what) {
  if (!onPhone.matches || sheetState() !== 'half') return;
  const whole = mapWrap.parentElement.clientHeight;
  const height = sheetShare * whole;
  const inTabs = height - TABS - barsHeight(); // what is left for the list
  const wanted = what === 'panel' ? height + (inTabs < 40 ? CARD_ROOM - inTabs : 0) : Math.min(height, whole - LEAST_MAP);
  if (wanted !== height) setSheet('half', { share: wanted / whole, keep: true, still: true });
}
/** still: the map must not move. keep: the card on the map stays open above the panel. share: how much of the height it takes, when put there by hand. */
function setSheet(state, { still = false, keep = false, share } = {}) {
  sheet?.stop();
  if (share) { shareSheet(share); store.set('sheet', share); }
  const before = sheetState();
  document.body.classList.toggle('panel-hidden', state === 'map');
  document.body.classList.toggle('panel-full', state === 'full');
  nameGrip(state);
  $('panel-toggle').setAttribute('aria-expanded', String(state !== 'map'));
  $('panel-toggle').textContent = state === 'map' ? 'Show panel' : 'Hide panel';
  // Behind a full sheet nobody sees the map.
  placeDock();
  card.place();
  placeMenus();
  if (state !== 'full') map.invalidateSize({ pan: !still });
  if (state === before) return;
  if (before === 'map') {
    if (card.open && !keep) map.closePopup();
    nameGrip(state);
    wake();
  }
  backChanged();
  if (teamTabOpen()) setUnread(0);
}
const setPanel = (open) => { if (open === (sheetState() === 'map')) setSheet(open ? 'half' : 'map'); };
/** Without the browser's own bars. iPhones allow it only for videos, and there the page has to be on the home screen instead. */
const fullScreen = {
  on: () => Boolean(document.fullscreenElement || document.webkitFullscreenElement),
  /** False when the browser has no such thing; the menu then says what to do. */
  toggle() {
    const page = document.documentElement;
    const enter = page.requestFullscreen || page.webkitRequestFullscreen;
    if (!enter) { $('full-hint').hidden = false; return false; }
    if (this.on()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else Promise.resolve(enter.call(page, { navigationUI: 'hide' })).catch(() => flash('The browser did not allow full screen.'));
    return true;
  },
  offer() {
    const button = $('full-screen');
    // Opened from the home screen of an iPhone it fills the screen already.
    button.hidden = !document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen && Boolean(navigator.standalone);
    $('full-hint').textContent = 'This browser cannot do it for a page. Choose Share and “Add to Home Screen”, then open the map from there: it fills the screen.';
    button.addEventListener('click', () => { if (this.toggle()) setMoreMenu(false); });
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(name, () => {
      button.setAttribute('aria-pressed', String(this.on()));
      button.textContent = this.on() ? 'Leave full screen' : 'Full screen';
    });
  },
};
/** The panel is a sheet over the map: upright phones. On its side it stands beside the map. As in style.css. */
const onPhone = matchMedia('(max-width: 559.98px), (max-width: 760px) and (min-height: 480.02px)');
const SIDEWAYS = '(min-width: 560px) and (max-width: 960px) and (max-height: 480px)';
const sideways = matchMedia(SIDEWAYS);
const anyPhone = matchMedia(`${onPhone.media}, ${SIDEWAYS}`);
/** Something is shown on the map next: enough of it has to be in sight. The panel moves only if it covers too much. */
function seeMap() {
  if (!onPhone.matches) return;
  if (sheetState() === 'full') setSheet('half', { keep: true });
  roomFor('map');
}
/** For drawing, measuring, comparing and following. */
function wholeMap() {
  if (onPhone.matches && settings.get('modes') === 'map') setSheet('map');
  else seeMap();
}
onPhone.addEventListener('change', () => { if (sheetState() === 'full') setSheet('half'); placeDock(); placeMenus(); pages.settle(); });
sideways.addEventListener('change', placeMenus);
applySettings();
createReveal(document);
createTextPinch(document, {
  size: () => (settings.get('pinch') === 'text' ? settings.get('size') : null),
  set(size) { settings.set('size', size); flash(`Text size: ${SETTINGS.size.options[size].toLowerCase()}`); },
  except: '#map, #dock, .look, .model, .camera-lens, .xr-overlay, #compare-bar',
});
// A page that is enlarged after all, by the browser itself, can be made small again.
window.visualViewport?.addEventListener('resize', () => keepScale());
createGestures(map, () => settings.get('gestures') === 'on' && !app.route.drawing && !measure.active(), openSpot, () => app.route.drawing || measure.active());
/** Where the tabs end: what opens in the panel begins there. */
const tabRow = document.querySelector('.tab-row');
new ResizeObserver(() => document.body.style.setProperty('--tabs', `${tabRow.offsetTop + tabRow.offsetHeight}px`)).observe(tabRow);
const card = createCard(map, {
  active: { get matches() { return anyPhone.matches && settings.get('pins') === 'panel'; }, addEventListener: (...rest) => anyPhone.addEventListener(...rest) }, panel: $('panel'),
  // Once it is in the panel it stays there, however low that is pulled.
  room: () => inSheet() || (sheetState() === 'half' && $('panel').classList.contains('has-card')),
  shown() { setLayerMenu(false); setMoreMenu(false); pages.closeAll(); backChanged(); },
  gone() { backChanged(); },
});

// --- Start ----------------------------------------------------------------------------------------

app.player = createPlayer($('player'), () => { panel.render('radio'); panel.render('hazards'); });
const panel = createPanel(app);
const answers = createAnswers(app, panel.inWords);
panel.day = shared.day;
const teamPanel = createTeamPanel(app, panel.bodies);
buildControls();
if ((BASEMAPS[app.base].needsKey && !app.mmlKey) || (BASEMAPS[app.base].saved && !packs().length)) setBasemap('osm');
setBasemap(app.base);
zones.set(app.zones);
notesLayer.set(app.allNotes());
teamPanel.mode();
[...app.layers].forEach((key) => setLayer(key, true));
// Not animated: the animation would end after, and undo, the view that a link asks for below.
setArea(app.center, app.radius, shared.name || nameBefore(), { animate: false });
if (shared.compare && (!Object.hasOwn(BASEMAPS, shared.compare.right) || usable(shared.compare.right))) compare.set(shared.compare.right, shared.compare.at);
panel.welcome();
started = true;
createPinKeys(map);
Object.keys(NATIONAL).forEach((key) => load(key));
map.on('moveend', askInSight);
map.on('moveend', offerSpot);
if (shared.view) map.fitBounds(shared.view, { animate: false });
if (shared.route.length) {
  const own = app.route.points.length > 1;
  setRoute(shared.route, null, !own);
  if (own) flash('This is the route from the link. Your own route comes back when you reload, unless you change this one.');
} else {
  setStops(app.route.stops, app.route.name, true, null, app.route.guide, true);
}
follower.resume();
ride.resume();
// From the icon on the home screen.
if (/(^|&)go=home(&|$)/.test(sharedLink)) app.goHome();
recorder.resume();
panel.render('tracks', 'loops', 'myroutes', 'mapfiles');
openFiles().then((files) => { if (!files.length) return; app.mapFiles = [...files, ...app.mapFiles]; drawOwn('mapfiles'); markLayers(); panel.render('mapfiles'); });

const lastTab = app.teamwork.invite ? 'team' : shared.tab || store.tab.get('tab');
if (tabs.some((tab) => tab.dataset.tab === lastTab)) openTab(lastTab, Boolean(app.teamwork.invite));
if (shared.section && lastTab === shared.tab) holdSection(shared.tab, shared.section);
if (shared.hidden) setPanel(false);
// What came with the link is not left behind a closed heading.
if (app.receivedPlan) panel.unfold('tripplan');
if (app.linkNotes.length) {
  panel.unfold('notes');
  setLayer('notes', true);
  // One note in the very centre is somebody showing a place: open it.
  if (app.linkNotes.length === 1 && distance(app.linkNotes[0], app.center) < 20) { focus(app.linkNotes[0]); notesLayer.show(app.linkNotes[0].id); }
  else flash(app.linkNotes.length > 1 ? `This link came with ${app.linkNotes.length} notes. Keep them on the Plan tab, or they are gone when you close the page.` : 'This link came with a note. Keep it on the Plan tab, or it is gone when you close the page.');
}
app.teamwork.resume();
startOffline((text) => setNotice('offline', text));
window.addEventListener('offline', () => tellLost());
window.addEventListener('online', () => { retries.hurry(Date.now()); tellLost(); if (settled) askAllAgain(); });

// A picture that its server does not give leaves words instead of an empty frame.
document.addEventListener('error', ({ target }) => {
  if (target instanceof HTMLImageElement && target.closest('.thumb, .popup')) target.replaceWith(el('span', { class: 'no-picture' }, 'No picture'));
}, true);
window.addEventListener('hashchange', () => location.reload());
// Leaving frees the team's meeting point at once, so that somebody else can host.
window.addEventListener('pagehide', () => app.teamwork.closing());
window.addEventListener('pageshow', (event) => { if (event.persisted && app.teamwork.team) location.reload(); });

function refresh() {
  if (!document.hidden) radar.refresh();
  if (document.hidden || Date.now() - lastRefresh < REFRESH_MS) return;
  const slept = Date.now() - lastRefresh > 3600 * SECOND;
  lastRefresh = Date.now();
  // "Today" may have become yesterday, in every section and heading.
  if (slept) {
    Object.keys(app.sources).filter((key) => app.sources[key].state === 'ready').forEach((key) => panel.renderSource(key));
  }
  ['warnings', 'stations', 'observations', 'traffic', 'forecast', 'kp'].forEach((key) => load(key, { quiet: true }));
  // What was calm before the page slept is not known to be so now.
  updateAlerts();
  // On a slow connection, what is still old by then says so.
  setTimeout(() => { nowDrawn = 0; redrawNow(); }, LATE_MS + 200);
  for (const [key, layer] of Object.entries(TILE_OVERLAYS)) if (layer.refresh && app.layers.has(key)) overlayLayers[key].setParams({ _t: lastRefresh });
  if (app.layers.has('rainWorld')) overlayLayers.rainWorld.reload();
  if (app.allPlaces().length) placesChanged(); // what is open changes with the clock
}
setInterval(refresh, 30000);
let nowDrawn = Date.now();
/** What is said about now goes stale by itself, also without a connection. Not while somebody is on a button in it. */
function redrawNow() {
  if (document.hidden || Date.now() - nowDrawn < 60 * SECOND) return;
  nowDrawn = Date.now();
  if (app.isLate()) drawStations();
  // The departures keep the focus where it is: minutes that stand still after a tap would be wrong.
  for (const key of ['glance', 'now', 'roadsnow', 'departures']) if (['roadsnow', 'departures'].includes(key) || !panel.bodies[key].section.contains(document.activeElement)) panel.render(key);
}
setInterval(redrawNow, 10000);
setInterval(() => panel.tripPlan.tick(), 20000);
setInterval(wake, 5000);
setInterval(recheckDrive, 20000);
if (navigator.onLine === false) panel.unfold('offline');
window.addEventListener('offline', () => panel.unfold('offline'));
document.addEventListener('visibilitychange', () => { refresh(); wake(); redrawNow(); recheckDrive(); });
