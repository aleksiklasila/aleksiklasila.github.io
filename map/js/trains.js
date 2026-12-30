// The next passenger trains from the stations around, with every stop on their way, from Fintraffic's timetables.
// Outside Finland, or when that fails, Transitous knows the trains and where they end, but not where they stop.
import { distance, fetchJson } from './util.js';
import { railStations, trainName } from './live.js';
import { fetchTransitTrains } from './transit.js';

const API = 'https://rata.digitraffic.fi/api/v2/graphql/graphql';
/** A drive to a station, in metres. */
export const STATION_REACH = 40000;
const NEAREST = 5;
/** Where the trains to other cities stop in the Helsinki region, which has many stations that they pass. */
const HUBS = ['HKI', 'PSL', 'TKL', 'LPV'];
/** Commuter trains: [stations, trains from each]. The others are few, so all the stations are asked, about a day ahead. */
const ASKED = { Commuter: [3, 12], 'Long-distance': [Infinity, 24] };

/** The passenger stations around, nearest first: [{code, name, lat, lon, distance}] */
export const stationsNear = (stations, center, reach = STATION_REACH) => [...stations.values()].filter((s) => s.passengers)
  .map((s) => ({ ...s, distance: distance(center, s) })).filter((s) => s.distance <= reach).sort((a, b) => a.distance - b.distance).filter((s, i) => i < NEAREST || HUBS.includes(s.code));

/** One question for all the stations. Of a train's stops only what a passenger needs: where it arrives, and when it leaves from here. */
export function trainsQuery(near) {
  const ask = ([category, [count, trains]]) => near.slice(0, count).map(({ code }, i) => `${category[0]}${i}:trainsByStationAndQuantity(station:${JSON.stringify(code)},arrivedTrains:0,arrivingTrains:0,departedTrains:0,departingTrains:${trains},trainCategories:["${category}"]){`
    + 'trainNumber departureDate cancelled commuterLineid trainType{name trainCategory{name}}'
    + `timeTableRows(where:{and:[{commercialStop:{equals:true}},{or:[{type:{equals:"ARRIVAL"}},{station:{shortCode:{equals:${JSON.stringify(code)}}}}]}]}){type scheduledTime liveEstimateTime cancelled commercialTrack station{shortCode}}}`);
  return `{${Object.entries(ASKED).flatMap(ask).join(' ')}}`;
}

/** The same as the departures of transit.js, and `calls`: where each stops after this station, and when. */
export function normalizeStationTrains(data, near, stations) {
  const zone = 'Europe/Helsinki';
  const at = (row) => Date.parse(row.liveEstimateTime || row.scheduledTime);
  return Object.entries(data).flatMap(([key, trains]) => (trains || []).flatMap((train) => {
    const here = near[Number(key.slice(1))];
    const rows = [...train.timeTableRows].sort((a, b) => Date.parse(a.scheduledTime) - Date.parse(b.scheduledTime));
    const index = rows.findIndex((row) => row.type === 'DEPARTURE' && row.station.shortCode === here.code);
    if (index < 0) return [];
    const leaves = rows[index];
    const calls = rows.slice(index + 1).filter((row) => row.type === 'ARRIVAL' && stations.has(row.station.shortCode))
      .map((row) => { const { name, lat, lon } = stations.get(row.station.shortCode); return { name, lat, lon, time: at(row), cancelled: Boolean(row.cancelled), zone }; });
    if (!calls.length) return [];
    return [{
      name: trainName(train), line: train.commuterLineid || '', number: String(train.trainNumber), mode: 'Train', to: calls.at(-1).name, calls, time: at(leaves), zone,
      late: leaves.liveEstimateTime ? Math.round((at(leaves) - Date.parse(leaves.scheduledTime)) / 60000) : null, cancelled: Boolean(train.cancelled || leaves.cancelled),
      id: `${train.departureDate}/${train.trainNumber}`, stop: here.name, stopId: here.code, track: leaves.commercialTrack || '', lat: here.lat, lon: here.lon, distance: here.distance,
    }];
  })).sort((a, b) => a.time - b.time);
}

/** {list, reach, stations: the ones a train can be asked for by name, rail: whether the stops are known} */
export async function fetchTrainRides(center, signal) {
  const stations = await railStations().catch(() => new Map());
  const near = stationsNear(stations, center);
  if (near.length) {
    const answer = await fetchJson(API, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Digitraffic-User': 'area-research-map' }, body: JSON.stringify({ query: trainsQuery(near) }), signal,
    }).catch((error) => { if (signal?.aborted) throw error; return null; });
    if (answer?.data) return { list: normalizeStationTrains(answer.data, near, stations), reach: STATION_REACH, stations: [...stations.values()].filter((s) => s.passengers), rail: true };
  }
  return fetchTransitTrains(center, signal);
}
