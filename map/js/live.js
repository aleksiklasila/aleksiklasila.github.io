// Things that move or change by the minute: traffic speeds, road conditions, maintenance, trains, ships.
// All from Fintraffic's Digitraffic. Fetched only while somebody is looking; see ON_DEMAND in app.js.
import { createReadings, roadJson } from './sources.js';
import { boxAround, distance, fetchJson, validPoint, inFinland, roadName } from './util.js';

const text = (value) => (value == null ? '' : String(value));
const FRESH_MS = 30 * 60000;
/** A request made once and kept, but tried again after a failure. */
function once(make) {
  let kept;
  return () => (kept ??= make().catch((error) => { kept = undefined; throw error; }));
}
const boxQuery = (center, radius) => {
  const { west, south, east, north } = boxAround(center, radius);
  return new URLSearchParams({ xMin: west, yMin: south, xMax: east, yMax: north });
};

// --- Traffic speed from counters in the road ------------------------------------------------------

/** [slower or first, other direction] in km/h */
export const speedsText = ([a, b]) => (b === undefined || a === b ? `${a} km/h${b === undefined ? '' : ' both ways'}` : `${a} and ${b} km/h`);

/** `free` is the slower direction's speed as a share (%) of what it is in free traffic. */
export function normalizeFlow(list, data, now = Date.now()) {
  const readings = new Map(data.stations.map((station) => {
    const value = (name) => {
      const sensor = (station.sensorValues || []).find((s) => s.name === name);
      return sensor && sensor.value > 0 && now - new Date(sensor.measuredTime) < FRESH_MS ? sensor : null;
    };
    const directions = [1, 2].map((n) => ({ speed: value(`KESKINOPEUS_5MIN_LIUKUVA_SUUNTA${n}`), free: value(`KESKINOPEUS_5MIN_LIUKUVA_SUUNTA${n}_VVAPAAS${n}`), cars: value(`OHITUKSET_5MIN_LIUKUVA_SUUNTA${n}`) }))
      .filter((d) => d.speed && d.free);
    return [station.id, directions];
  }));
  return list.features.flatMap(({ geometry, properties }) => {
    const [lon, lat] = geometry?.coordinates || [];
    const directions = readings.get(properties.id);
    if (!validPoint(lat, lon) || !directions?.length) return [];
    const slowest = directions.reduce((a, b) => (b.free.value < a.free.value ? b : a));
    return [{
      id: properties.id, lat, lon, name: roadName(properties.name), speed: slowest.speed.value, free: slowest.free.value,
      speeds: directions.map((d) => d.speed.value), cars: directions.reduce((sum, d) => sum + (d.cars?.value || 0), 0), time: slowest.speed.measuredTime,
    }];
  });
}
/** Slow because of traffic: at night one lorry can be all that has passed. `cars` is how many pass in an hour. */
export const isSlow = (counter) => counter.free < 80 && counter.cars >= 200;
const counters = createReadings('/tms/v1/stations', (name) => /_5MIN_/.test(name));
export const fetchFlow = async (wanted, signal) => normalizeFlow(...await counters(wanted, signal));

// --- Road conditions and their forecast ------------------------------------------------------------

export const CONDITIONS = {
  NORMAL_CONDITION: { label: 'Normal', level: 0, color: '#4ade80' },
  POOR_CONDITION: { label: 'Poor', level: 1, color: '#facc15' },
  EXTREMELY_POOR_CONDITION: { label: 'Very poor', level: 2, color: '#ef4444' },
};
const sentence = (code) => text(code).toLowerCase().replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

/** The road forecast as it stands at `now`: steps that have passed go, so that last night's reading is never "now". Roads whose forecast has run out go too. */
export const roadsAt = (roads, now) => roads.flatMap((road) => {
  if (Date.parse(road.steps.at(-1).time) <= now) return [];
  const next = road.steps.findIndex((step) => Date.parse(step.time) > now);
  return next < 2 ? [road] : [{ ...road, steps: [{ ...road.steps[next - 1], observed: true }, ...road.steps.slice(next)] }];
});

export function normalizeRoads(shapes, data) {
  const forecasts = new Map(data.forecastSections.map((section) => [section.id, (section.forecasts || []).map((f) => ({
    time: f.time, observed: f.type === 'OBSERVATION', condition: Object.hasOwn(CONDITIONS, f.overallRoadCondition) ? f.overallRoadCondition : null,
    surface: f.roadCondition ? sentence(f.roadCondition).toLowerCase() : null, road: f.roadTemperature, air: f.temperature,
  })).filter((f) => f.condition)]));
  return shapes.features.flatMap(({ id, geometry, properties }) => {
    const line = (geometry?.coordinates || []).filter(([lon, lat]) => validPoint(lat, lon)).map(([lon, lat]) => ({ lat, lon }));
    const steps = forecasts.get(id);
    return line.length > 1 && steps?.length ? [{ id, name: roadName(properties.description), line, steps }] : [];
  });
}
export async function fetchRoads(center, radius, signal) {
  if (!inFinland(center)) return [];
  const box = boxQuery(center, radius);
  return normalizeRoads(...await Promise.all([roadJson(`/weather/v2/forecast-sections-simple?${box}`, { signal }), roadJson(`/weather/v2/forecast-sections-simple/forecasts?${box}`, { signal })]));
}

// --- Ploughs, gritters and other maintenance -------------------------------------------------------

export const normalizeMaintenance = (data) => data.features.flatMap(({ geometry, properties }) => {
  const [lon, lat] = geometry?.type === 'Point' ? geometry.coordinates : geometry?.coordinates?.at(-1) || [];
  return validPoint(lat, lon) ? [{ id: properties.id, lat, lon, tasks: (properties.tasks || []).map(sentence).join(', '), time: properties.time }] : [];
}).sort((a, b) => new Date(b.time) - new Date(a.time));
export const fetchMaintenance = async (center, radius, signal) => (inFinland(center) ? normalizeMaintenance(await roadJson(`/maintenance/v1/tracking/routes/latest?${boxQuery(center, radius)}`, { signal })) : []);

// --- Trains ----------------------------------------------------------------------------------------

const RAIL = 'https://rata.digitraffic.fi/api/v1';
const railJson = (path, options) => fetchJson(RAIL + path, { ...options, headers: { 'Digitraffic-User': 'area-research-map' } });

const TRAINS = { IC: 'IC', S: 'Pendolino', PYO: 'Night train', HL: 'Commuter train', HV: 'Empty commuter train', MUS: 'Museum train', T: 'Freight train', TYO: 'Track machine' };
const TRAIN_CATEGORIES = { 'Long-distance': 'Regional train', Commuter: 'Commuter train', Cargo: 'Freight train', Locomotive: 'Engine', Shunting: 'Shunting engine', 'On-track machines': 'Track machine' };
const station = (name) => (name === 'Lentoasema' ? 'Airport (Lentoasema)' : text(name).replace(/ asema$/, ''));
/** "IC 28", "Commuter train K" */
export const trainName = ({ trainNumber, commuterLineid: line, trainType: type }) => `${TRAINS[type?.name] || TRAIN_CATEGORIES[type?.trainCategory?.name] || 'Train'} ${line || trainNumber}`;
/** The running trains as the timetables know them -> Map of id -> "IC 28 to Helsinki" */
export const nameTrains = (list) => new Map(list.map((train) => {
  const [last] = train.timeTableRows;
  return [`${train.departureDate}/${train.trainNumber}`, `${trainName(train)}${last?.station?.name ? ` to ${station(last.station.name)}` : ''}`];
}));
const NAMES_QUERY = '{currentlyRunningTrains{departureDate trainNumber commuterLineid trainType{name trainCategory{name}} timeTableRows(where:{type:{equals:"ARRIVAL"}},take:1,orderBy:{scheduledTime:DESCENDING}){station{name}}}}';
let trainNames = new Map();
let namesAsked = -Infinity;
/** Asked for again when a train has set out since, at most once a minute. Without the names there are still the numbers. */
async function namesFor(positions, signal) {
  if (positions.some(({ id }) => !trainNames.has(id)) && Date.now() - namesAsked > 60000) {
    namesAsked = Date.now();
    const answer = await fetchJson('https://rata.digitraffic.fi/api/v2/graphql/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Digitraffic-User': 'area-research-map' }, body: JSON.stringify({ query: NAMES_QUERY }), timeout: 8000, signal,
    }).catch(() => { if (signal?.aborted) namesAsked = -Infinity; return null; });
    if (answer?.data?.currentlyRunningTrains) trainNames = nameTrains(answer.data.currentlyRunningTrains);
  }
  return trainNames;
}

export const normalizeTrains = (data, now = Date.now()) => data.flatMap(({ location, speed, trainNumber, departureDate, timestamp }) => {
  const [lon, lat] = location?.coordinates || [];
  return validPoint(lat, lon) && now - new Date(timestamp) < 10 * 60000 ? [{ id: `${departureDate}/${trainNumber}`, lat, lon, name: `Train ${trainNumber}`, speed, time: timestamp }] : [];
});
export async function fetchTrains(signal) {
  const trains = normalizeTrains(await railJson('/train-locations/latest/', { signal }));
  const names = await namesFor(trains, signal);
  return trains.map((train) => ({ ...train, name: names.get(train.id) || train.name }));
}

/** Map of code -> {code, name, lat, lon, passengers} */
export const railStations = once(async () => new Map((await railJson('/metadata/stations')).map((s) => [s.stationShortCode, { code: s.stationShortCode, name: station(s.stationName), lat: s.latitude, lon: s.longitude, passengers: s.passengerTraffic }])));
/** Type, route and lateness of one train. */
export async function fetchTrain(id) {
  const [[train], stations] = await Promise.all([railJson(`/trains/${id}`), railStations()]);
  const rows = train?.timeTableRows || [];
  if (!rows.length) throw new Error('nothing is known about this train');
  const name = (row) => stations.get(row.stationShortCode)?.name || row.stationShortCode;
  const next = rows.find((row) => !row.actualTime && row.type === 'ARRIVAL' && row.commercialStop);
  const late = rows.filter((row) => row.actualTime).at(-1)?.differenceInMinutes;
  return { type: train.commuterLineID ? `Commuter train ${train.commuterLineID}` : `${train.trainType} ${train.trainNumber}`, from: name(rows[0]), to: name(rows.at(-1)), late, next: next && { name: name(next), time: next.liveEstimateTime || next.scheduledTime } };
}

// --- Ships -----------------------------------------------------------------------------------------

const SEA = 'https://meri.digitraffic.fi/api/ais/v1';
const seaJson = (path, options) => fetchJson(SEA + path, { ...options, headers: { 'Digitraffic-User': 'area-research-map' } });
const vessels = once(() => seaJson('/vessels'));

/** Crews write in capitals. Codes such as FIOUL and routes such as FI HEL>EE TLL stay as they are. */
export const portName = (value) => (/^(?:FI|SE|EE|LV|LT|DE|PL|DK|NO|NL|BE|GB|RU) ?[A-Z]{3}$|[^\p{L} .-]/u.test(value) || value !== value.toUpperCase() ? value : value.toLowerCase().replace(/(?<=^|[ .-])\p{L}/gu, (c) => c.toUpperCase()));

export function normalizeShips(data, list, center) {
  const known = new Map(list.map((vessel) => [vessel.mmsi, vessel]));
  return data.features.flatMap(({ mmsi, geometry, properties }) => {
    const [lon, lat] = geometry?.coordinates || [];
    if (!validPoint(lat, lon)) return [];
    const vessel = known.get(mmsi);
    return [{ id: mmsi, lat, lon, name: text(vessel?.name) || `Ship ${mmsi}`, destination: portName(text(vessel?.destination)), knots: properties.sog < 102 ? properties.sog : null, time: properties.timestampExternal, distance: distance(center, { lat, lon }) }];
  }).sort((a, b) => (b.knots > 0.5) - (a.knots > 0.5) || a.distance - b.distance);
}
export async function fetchShips(center, radius, signal) {
  const query = new URLSearchParams({ latitude: center.lat, longitude: center.lon, radius: radius / 1000, from: Date.now() - 3600000 });
  // Without the names there are still the positions.
  return normalizeShips(...await Promise.all([seaJson(`/locations?${query}`, { signal }), vessels().catch(() => [])]), center);
}
