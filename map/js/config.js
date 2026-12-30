// Everything that is data rather than behaviour: map modes, overlays, place types, activities.
import { POPULATION_YEAR } from './people.js';

export const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const MML = '&copy; <a href="https://www.maanmittauslaitos.fi/en">National Land Survey of Finland</a> (CC BY 4.0)';
// The survey's open map service wants a free personal key from everybody, so each user enters their own.
const mml = (layer, type) => ({ url: `https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/${layer}/default/WGS84_Pseudo-Mercator/{z}/{y}/{x}.${type}?api-key={key}`, needsKey: true, maxNativeZoom: 18, attribution: MML });

export const DEFAULT_AREA = { lat: 60.2941, lon: 24.5567, name: 'Nuuksio' };
/** To start with on a first visit, without telling where one is. */
export const START_CITIES = [
  { name: 'Helsinki', lat: 60.1699, lon: 24.9384 }, { name: 'Tampere', lat: 61.4978, lon: 23.761 }, { name: 'Turku', lat: 60.4518, lon: 22.2666 },
  { name: 'Oulu', lat: 65.0121, lon: 25.4651 }, { name: 'Jyväskylä', lat: 62.2426, lon: 25.7473 }, { name: 'Rovaniemi', lat: 66.5039, lon: 25.7294 },
];
export const RADII_KM = [2, 5, 10, 20, 30];

export const BASEMAPS = {
  osm: { label: 'Standard', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, attribution: OSM },
  dark: { label: 'Dark', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19, attribution: OSM, className: 'tiles-dark', dark: true },
  topo: {
    label: 'Topographic', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', maxNativeZoom: 17,
    attribution: `${OSM}, SRTM | &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)`,
  },
  cycle: {
    label: 'Cycling', url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', subdomains: 'abc', maxNativeZoom: 19,
    attribution: `${OSM} | <a href="https://github.com/cyclosm/cyclosm-cartocss-style">CyclOSM</a>`,
  },
  satellite: {
    label: 'Satellite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maxNativeZoom: 18, dark: true,
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
  saved: { label: 'Saved areas (offline)', saved: true, attribution: OSM },
  mmlTopo: { label: 'Terrain map (Finland)', ...mml('maastokartta', 'png') },
  mmlPhoto: { label: 'Aerial photo (Finland)', ...mml('ortokuva', 'jpg'), dark: true },
};

const FMI = '&copy; <a href="https://en.ilmatieteenlaitos.fi/open-data">Finnish Meteorological Institute</a> (CC BY 4.0)';
const FMI_WMS = 'https://openwms.fmi.fi/geoserver/Radar/wms';

const WMT = (kind) => ({
  url: `https://tile.waymarkedtrails.org/${kind}/{z}/{x}/{y}.png`, maxNativeZoom: 18,
  attribution: `${OSM} | <a href="https://waymarkedtrails.org">Waymarked Trails</a> (CC-BY-SA)`,
});

/** Overlays that are only tiles. `group` is the heading they are listed under. */
/** Which of the register's trails are drawn: those of the activity, or all. Together they would cover the map in ten colours. */
export const TRAILS = {
  all: { layers: 'lipas_kaikki_reitit', what: 'trails and tracks' },
  skiing: { layers: 'lipas_4402_latu', what: 'ski tracks' },
  hiking: { layers: 'lipas_4403_kavelyreitti,lipas_4404_luontopolku,lipas_4405_retkeilyreitti', what: 'walking and hiking trails' },
  cycling: { layers: 'lipas_4412_pyorailyreitti', what: 'cycling routes' },
};
export const trailsFor = (activity) => (Object.hasOwn(TRAILS, activity) ? TRAILS[activity] : TRAILS.all);

export const TILE_OVERLAYS = {
  hiking: { label: 'Hiking routes', group: 'Routes', ...WMT('hiking') },
  cycling: { label: 'Cycling routes', group: 'Routes', ...WMT('cycling') },
  slopes: { label: 'Ski tracks and slopes', group: 'Routes', ...WMT('slopes') },
  trails: {
    label: 'Trails and tracks (Finland)', group: 'Routes', url: 'https://lipas.fi/geoserver/lipas/wms',
    wms: { layers: 'lipas_kaikki_reitit', format: 'image/png', transparent: true, version: '1.3.0' }, attribution: '<a href="https://www.lipas.fi/">LIPAS</a>, University of Jyv&auml;skyl&auml; (CC BY 4.0)',
  },
  chart: {
    label: 'Nautical chart (Finland)', group: 'Routes', chart: true, zIndex: 1, minNativeZoom: 5, maxNativeZoom: 15,
    url: 'https://julkinen.traficom.fi/rasteripalvelu/wmts?service=WMTS&request=GetTile&version=1.0.0&layer=Traficom:Merikarttasarjat%20public&style=&tilematrixset=WGS84_Pseudo-Mercator&format=image/png&tilematrix=WGS84_Pseudo-Mercator:{z}&tilerow={y}&tilecol={x}',
    attribution: 'Chart: <a href="https://www.traficom.fi/en/transport-system/geoinformationsmaterial/interfaces">Traficom</a> (CC BY 4.0). Not for navigational use. Does not meet the requirements for official nautical charts.',
  },
  reserves: {
    label: 'Nature reserves (Finland)', group: 'Area', zIndex: 3, opacity: 0.4, className: 'reserves', url: 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_ps/wms',
    wms: { layers: 'PS.ProtectedSitesValtionOmistamaLuonnonsuojelualue,PS.ProtectedSitesYksityistenMaillaOlevaLuonnonsuojelualue,PS.ProtectedSitesEramaaAlue', format: 'image/png', transparent: true, version: '1.3.0' }, attribution: 'Nature reserves: <a href="https://www.syke.fi/en/environmental-data">Syke</a> (CC BY 4.0)',
  },
  residents: {
    label: 'Where people live (Finland)', group: 'Area', zIndex: 3, opacity: 0.5, minZoom: 9, className: 'residents', url: 'https://geo.stat.fi/geoserver/wms',
    wms: { layers: `vaestoruutu:vaki${POPULATION_YEAR}_1km`, format: 'image/png', transparent: true, version: '1.3.0' }, attribution: 'Population: <a href="https://stat.fi/en/services/statistical-data-services/geographic-data/population-grid-data-1-km">Statistics Finland</a> (CC BY 4.0)',
  },
  shade: { label: 'Hill shading', group: 'Terrain', terrain: 'shade', zIndex: 4 },
  curves: { label: 'Height curves', group: 'Terrain', terrain: 'curves', zIndex: 6 },
  steep: { label: 'Steep slopes', group: 'Terrain', terrain: 'steep', zIndex: 5, opacity: 0.6 },
  clouds: {
    label: 'Clouds now', group: 'Weather', zIndex: 2, opacity: 0.65, refresh: true, url: 'https://view.eumetsat.int/geoserver/wms',
    wms: { layers: 'mtg_fd:ir105_hrfi', format: 'image/jpeg', version: '1.3.0' }, attribution: '&copy; <a href="https://www.eumetsat.int/">EUMETSAT</a>',
  },
  rainWorld: { label: 'Rain radar, worldwide', group: 'Weather', rainviewer: true, maxNativeZoom: 7, opacity: 0.6, attribution: '<a href="https://www.rainviewer.com/">RainViewer</a>' },
  fires: {
    label: 'Fires seen from space, 2 days', group: 'Safety', days: 2, zIndex: 7, url: 'https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi',
    wms: { layers: 'VIIRS_NOAA20_Thermal_Anomalies_375m_All,VIIRS_NOAA21_Thermal_Anomalies_375m_All', format: 'image/png', transparent: true, version: '1.3.0' }, attribution: 'NASA EOSDIS GIBS',
  },
  fireRisk: {
    label: 'Fire danger today (Europe)', group: 'Safety', zIndex: 3, opacity: 0.5, url: 'https://maps.effis.emergency.copernicus.eu/effis', today: true,
    wms: { layers: 'mf010.fwi', format: 'image/png', transparent: true, version: '1.3.0' }, attribution: '<a href="https://forest-fire.emergency.copernicus.eu/">EFFIS</a>, European Union',
  },
  daily: {
    label: 'Satellite picture of yesterday', group: 'Weather', maxNativeZoom: 9, zIndex: 2,
    url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/{day}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg', attribution: 'NASA EOSDIS GIBS',
  },
  rainDay: {
    label: 'Rain in the last 24 h (Finland)', group: 'Weather', url: FMI_WMS, opacity: 0.6, refresh: true,
    wms: { layers: 'suomi_rr24h_eureffin', format: 'image/png', transparent: true, version: '1.3.0' }, attribution: FMI,
  },
};

/** The radar layer; see radar.js. */
export const RADAR = { url: FMI_WMS, params: { layers: 'suomi_dbz_eureffin' }, opacity: 0.6, attribution: FMI };

/** Colours as FMI draws them, for the legends. */
export const LEGENDS = {
  radar: { from: 'Light', to: 'Heavy', colors: ['#6cebf3', '#58c797', '#409857', '#f1f35a', '#dfc40a', '#eb951a', '#e85616', '#ce0202', '#830a46', '#fa51a5'] },
  fireRisk: { steps: [['Low', '#9fffbf'], ['Moderate', '#cbe04b'], ['High', '#e6a800'], ['Very high', '#dc6f0c'], ['Extreme', '#b80a14'], ['Very extreme', '#3a0412']] },
  residents: { steps: [['1–4', '#ffedaa'], ['5–19', '#fece7a'], ['20–49', '#fd9a51'], ['50–499', '#f77245'], ['500–4,999', '#ed1c3a'], ['5,000+', '#87456b']] },
  rainDay: { steps: [['0.5 mm', '#025044'], ['1 mm', '#d4eaf6'], ['2.5 mm', '#5da9d5'], ['5 mm', '#cef532'], ['10 mm', '#6b0b01'], ['15 mm', '#36023d'], ['25 mm', '#2b0355']] },
};

/** From how many degrees a slope gets which colour. Most avalanches start on slopes of 30 to 45 degrees. */
export const STEEP_STEPS = [[10, '#ffe97a'], [15, '#ffb52e'], [20, '#f5761a'], [25, '#dd2c1c'], [30, '#a3107c'], [45, '#3a1a6e']];

/** Overlays the tool draws itself. */
export const DATA_OVERLAYS = {
  cameras: { label: 'Road cameras (Finland)', group: 'Live' },
  traffic: { label: 'Traffic notices (Finland)', group: 'Live' },
  flow: { label: 'Traffic speed (Finland), city lights (Oulu)', group: 'Live' },
  roadcond: { label: 'Road conditions (Finland)', group: 'Live' },
  signs: { label: 'Electronic road signs (Finland)', group: 'Live' },
  maintenance: { label: 'Ploughs and maintenance (Finland)', group: 'Live' },
  paths: { label: 'Maintained walkways and cycleways (Oulu)', group: 'Live' },
  stops: { label: 'Public transport stops', group: 'Live' },
  rentals: { label: 'Shared bikes and scooters', group: 'Live' },
  sports: { label: 'Ski tracks, rinks and swimming (Finland)', group: 'Live' },
  trains: { label: 'Trains (Finland)', group: 'Live' },
  ships: { label: 'Ships (Finland)', group: 'Live' },
  boating: { label: 'Boating warnings and faulty sea marks (Finland)', group: 'Live' },
  stations: { label: 'Weather stations (Finland)', group: 'Weather' },
  radar: { label: 'Rain radar, last 2 h (Finland)', group: 'Weather' },
  ice: { label: 'Lake ice (Finland)', group: 'Weather' },
  grid: { label: 'Temperature grid (worldwide)', group: 'Weather' },
  winds: { label: 'Wind grid (worldwide)', group: 'Weather' },
  places: { label: 'Places in the area', group: 'Area' },
  articles: { label: 'Wikipedia articles', group: 'Area' },
  accidents: { label: 'Road accidents with injuries (Finland)', group: 'Area' },
  heritage: { label: 'Ancient sites and protected buildings (Finland)', group: 'Area' },
  events: { label: 'Happenings', group: 'Area' },
  street: { label: 'Street photos', group: 'Area' },
  warnings: { label: 'Warning areas (Nordic)', group: 'Safety' },
  military: { label: 'Military areas', group: 'Safety' },
  rescue: { label: 'Rescue and health points', group: 'Safety' },
  lightning: { label: 'Lightning, last 6 h (northern Europe)', group: 'Safety' },
  radiation: { label: 'Radiation (Finland)', group: 'Safety' },
  notes: { label: 'Notes', group: 'Area' },
  mytracks: { label: 'My recorded tracks', group: 'Area' },
  keptroutes: { label: 'My saved routes', group: 'Area' },
  mapfiles: { label: 'My map files', group: 'Area' },
  team: { label: 'Team: people and routes', group: 'Area' },
  airfields: { label: 'Airfields and helipads', group: 'Drone' },
  zones: { label: 'Drone zones (Finland, or your own file)', group: 'Drone' },
  imagery: { label: 'Open aerial imagery (Finland)', group: 'Drone' },
};

/** Besides 112. Checked on the official pages of 112.fi, HUS, the Border Guard and Fintraffic in December 2026. */
export const EMERGENCY_NUMBERS = [
  { name: 'Medical Helpline', number: '116 117', call: '116117', about: 'Urgent, but nobody is in danger. Free, day and night, in most of Finland. It tells you where to go.' },
  { name: 'Poison Information Centre', number: '0800 147 111', call: '0800147111', about: 'Sudden poisonings: what to do, and whether to go to a doctor. Free, day and night.' },
  { name: 'Maritime rescue', number: '0294 1000', call: '+3582941000', about: 'Emergencies at sea. 112 works too.' },
  { name: 'Road users’ line', number: '0200 2100', call: '02002100', about: 'Something dangerous on a main road, such as ice, water or a stuck lorry. Day and night, at the price of an ordinary call.' },
];

/** Besides those of the activity. Few, so that the map can be read: the rest is a tap away. */
export const DEFAULT_LAYERS = ['cameras', 'stations', 'notes', 'team'];

export const NOTE_KINDS = {
  note: { label: 'Note', badge: 'N' },
  meet: { label: 'Meeting point', badge: 'M' },
  hazard: { label: 'Hazard', badge: '!' },
  camp: { label: 'Camp or shelter', badge: 'Ca' },
  water: { label: 'Water', badge: 'W' },
  photo: { label: 'Photo spot', badge: 'Ph' },
  find: { label: 'Find or sighting', badge: 'F' },
};

/**
 * Tells browsers their own address as others see it, so that a team's browsers can find each other.
 * Two strict networks also need a relay ("turn:" entry with a login), which takes an account somewhere.
 */
export const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

export const PERSON_COLORS = ['#8bb8ff', '#ffb454', '#6ee7a0', '#ff9acb', '#c9a7ff', '#5fe0e0', '#ffe27a', '#ff9a8b'];

/** What a place is, as exactly as is known, and what to call it when it has no name. */
export const placeKind = (place) => place.kind || PLACE_CATEGORIES[place.category].one;
export const placeName = (place) => place.name || placeKind(place);

/** `match` lists OSM tag sets, `lipas` type codes of the Finnish register; a place belongs to the first category with a match. `*` means any value. */
/** For the row of kinds to swipe through on a phone. The others are short already. */
export const SHORT_KINDS = {
  shelter: 'Shelters', fire: 'Fire spots', view: 'Views', nature: 'Nature', camp: 'Camping', swim: 'Swimming', ski: 'Winter sports', bike: 'Bike repair', model: 'Model aircraft', water: 'Water',
  info: 'Information', food: 'Cafés', gear: 'Sports shops', health: 'Health care', market: 'Markets', school: 'Schools', indoor: 'Swimming halls, gyms',
};
export const PLACE_CATEGORIES = {
  shelter: { label: 'Shelters and huts', one: 'Shelter or hut', badge: 'Sh', match: [{ amenity: 'shelter', shelter_type: 'lean_to' }, { amenity: 'shelter', shelter_type: 'basic_hut' }, { tourism: 'wilderness_hut' }], lipas: [301, 302, 304] },
  fire: { label: 'Fire and barbecue spots', one: 'Fire or barbecue spot', badge: 'Fi', match: [{ leisure: 'firepit' }, { amenity: 'bbq' }], lipas: [206] },
  view: { label: 'Viewpoints and towers', one: 'Viewpoint or tower', badge: 'Vi', match: [{ tourism: 'viewpoint' }, { man_made: 'tower', 'tower:type': 'observation' }], lipas: [204] },
  peak: { label: 'Peaks', one: 'Peak', badge: 'Pk', match: [{ natural: 'peak' }] },
  nature: { label: 'Nature reserves and parks', one: 'Nature reserve or park', badge: 'Na', match: [{ boundary: 'national_park' }, { leisure: 'nature_reserve' }] },
  camp: { label: 'Camp sites', one: 'Camp site', badge: 'Ca', match: [{ tourism: 'camp_site' }], lipas: [202] },
  swim: { label: 'Beaches and swimming', one: 'Beach or swimming spot', badge: 'Sw', match: [{ leisure: 'swimming_area' }, { leisure: 'bathing_place' }, { natural: 'beach' }], lipas: [3220, 3230, 3240] },
  boat: { label: 'Slipways', one: 'Slipway', badge: 'Sl', match: [{ leisure: 'slipway' }], lipas: [203] },
  ski: { label: 'Winter sports areas', one: 'Winter sports area', badge: 'Sk', match: [{ landuse: 'winter_sports' }], lipas: [4110, 4630, 4640, 1190, 1520, 1530, 1540, 1550] },
  bike: { label: 'Bike rental and repair', one: 'Bike rental or repair', badge: 'Bi', match: [{ amenity: 'bicycle_rental' }, { amenity: 'bicycle_repair_station' }] },
  model: { label: 'Model aircraft fields', one: 'Model aircraft field', badge: 'Mo', match: [{ sport: 'model_aerodrome' }] },
  water: { label: 'Drinking water and springs', one: 'Drinking water or spring', badge: 'Wa', match: [{ amenity: 'drinking_water' }, { natural: 'spring' }] },
  toilet: { label: 'Toilets', one: 'Toilet', badge: 'WC', match: [{ amenity: 'toilets' }] },
  trailhead: { label: 'Trailheads', one: 'Trailhead', badge: 'Th', match: [{ highway: 'trailhead' }] },
  sport: { label: 'Outdoor sports', one: 'Outdoor sports ground', badge: 'Sp', match: [], lipas: [1120, 1130, 1140, 1150, 1160, 1180, 1310, 1320, 1330, 1340, 1350, 1370, 1390, 4710, 4720] },
  fishing: { label: 'Fishing spots', one: 'Fishing spot', badge: 'Fs', match: [{ leisure: 'fishing' }], lipas: [201] },
  info: { label: 'Information points', one: 'Information point', badge: 'In', match: [], lipas: [207] },
  parking: { label: 'Parking', one: 'Parking', badge: 'P', match: [{ amenity: 'parking' }] },
  // Everyday services, fetched by services.js. service: OpenStreetMap's key -> its values and what each is called.
  grocery: { label: 'Food shops', one: 'Food shop', badge: 'Gr', match: [], service: { shop: { supermarket: 'Supermarket', convenience: 'Small food shop', kiosk: 'Kiosk', bakery: 'Bakery' } } },
  food: { label: 'Cafés and restaurants', one: 'Café or restaurant', badge: 'Ea', match: [], service: { amenity: { cafe: 'Café', restaurant: 'Restaurant', fast_food: 'Fast food', pub: 'Pub', bar: 'Bar' } } },
  fuel: { label: 'Fuel', one: 'Fuel station', badge: 'Fu', match: [], service: { amenity: { fuel: 'Fuel station' } } },
  charging: { label: 'EV charging', one: 'EV charging', badge: 'Ev', match: [], service: { amenity: { charging_station: 'Charging station' } } },
  sleep: { label: 'Places to stay', one: 'Place to stay', badge: 'Be', match: [], service: { tourism: { hotel: 'Hotel', hostel: 'Hostel', guest_house: 'Guest house', chalet: 'Cottage', apartment: 'Holiday flat' } } },
  market: { label: 'Markets and second-hand', one: 'Market or second-hand shop', badge: 'Ma', match: [], service: { amenity: { marketplace: 'Market place' }, shop: { second_hand: 'Second-hand shop', charity: 'Charity shop', antiques: 'Antiques', farm: 'Farm shop' } } },
  gear: { label: 'Sports and bike shops', one: 'Sports or bike shop', badge: 'Ge', match: [], service: { shop: { sports: 'Sports shop', outdoor: 'Outdoor shop', bicycle: 'Bike shop' } } },
  cash: { label: 'Cash and post', one: 'Cash or post', badge: '€', match: [], service: { amenity: { atm: 'Cash machine', bank: 'Bank', post_office: 'Post office', parcel_locker: 'Parcel locker' } } },
  alcohol: { label: 'Alcohol shops', one: 'Alcohol shop', badge: 'Al', match: [], service: { shop: { alcohol: 'Alcohol shop' } } },
  culture: { label: 'Museums and culture', one: 'Museum or culture', badge: 'Mu', match: [], service: { tourism: { museum: 'Museum', gallery: 'Art gallery', zoo: 'Zoo', aquarium: 'Aquarium', theme_park: 'Amusement park' }, amenity: { cinema: 'Cinema', theatre: 'Theatre', arts_centre: 'Arts centre' } } },
  recycling: { label: 'Recycling', one: 'Recycling', badge: 'Re', match: [], service: { amenity: { recycling: 'Recycling point' } } },
  library: { label: 'Libraries', one: 'Library', badge: 'Li', match: [], service: { amenity: { library: 'Library' } } },
  school: { label: 'Schools and daycare', one: 'School or daycare', badge: 'Sc', match: [], service: { amenity: { school: 'School', kindergarten: 'Daycare' } } },
  health: { label: 'Health care and pharmacies', one: 'Health care or pharmacy', badge: 'He', match: [], service: { amenity: { pharmacy: 'Pharmacy', clinic: 'Clinic', doctors: 'Doctor', hospital: 'Hospital', dentist: 'Dentist' } } },
  // named: only those with a name, as most saunas on the map are of a house. kinds: what js/services.js makes of a sports centre.
  indoor: { label: 'Swimming halls and indoor sports', one: 'Indoor sports', badge: 'Gy', match: [], named: ['sauna'], kinds: ['Swimming hall', 'Ice hall', 'Climbing hall', 'Spa'],
    service: { leisure: { fitness_centre: 'Gym', sports_centre: 'Sports centre', sports_hall: 'Sports hall', ice_rink: 'Ice rink', bowling_alley: 'Bowling alley', water_park: 'Water park', sauna: 'Sauna' } } },
  play: { label: 'Playgrounds', one: 'Playground', badge: 'Pl', match: [], service: { leisure: { playground: 'Playground' } } },
};

/**
 * What each activity shows and which hourly conditions suit it. speed (km/h on flat ground) is for route times.
 * ground: what it needs from the ground: 'grip' or 'snow'.
 * limits: temp [min, max] °C, outside of which it is poor, and ok [min, max], outside of which it is marginal;
 * chill: the cold counts with the wind, as the wind chill index; coldWhy: words for the cold when it is not about people;
 * wind/gust/wind120 max m/s, rain and snow max mm/h, marginal from half of it (snow as water; without `snow` it counts as rain), visibility min m (seen: not knowing it is a reason to doubt),
 * icing: doubt when moisture can freeze on propellers, or clouds hang below 120 m,
 * cloud max %, kp max, aurora (Kp must reach this latitude), dark,
 * daylight 'preferred' (dark hours are marginal), 'lamp' (the same, but told apart, as a lamp helps) or 'required' (dark hours are poor).
 *   It is light until the sun is 6 degrees down (civil twilight), as in the rules for drones.
 * These are rules of thumb, shown to the user next to the result. Edit freely. What they lean on: the Finnish Meteorological
 * Institute warns of heat above 27 and 30 °C; frostbite is likely on a longer trip at a wind chill of -25; ski races stop
 * at -20 °C; many drones are made for -10 to 40 °C, with batteries warmed before a flight in the cold.
 */
export const ACTIVITIES = {
  general: { label: 'Outdoors', places: ['shelter', 'fire', 'view', 'nature', 'swim', 'camp', 'trailhead'], overlays: [], speed: 4.5, ground: 'grip', limits: { temp: [-25, 30], ok: [-15, 27], chill: true, wind: 10, gust: 17, rain: 1, snow: 1, daylight: 'lamp' } },
  hiking: { label: 'Hiking', places: ['shelter', 'fire', 'view', 'peak', 'nature', 'camp', 'water', 'toilet', 'trailhead'], overlays: ['hiking', 'trails'], speed: 4, ground: 'grip', limits: { temp: [-25, 30], ok: [-15, 25], chill: true, wind: 12, gust: 18, rain: 1, snow: 1, daylight: 'lamp' } },
  cycling: { label: 'Cycling', places: ['bike', 'water', 'toilet', 'view', 'shelter'], overlays: ['cycling'], speed: 16, ground: 'grip', limits: { temp: [-20, 32], ok: [-10, 27], chill: true, wind: 8, gust: 14, rain: 0.5, snow: 0.5, daylight: 'lamp' } },
  swimming: { label: 'Swimming', places: ['swim', 'toilet', 'parking'], overlays: [], limits: { temp: [15, 35], ok: [20, 32], wind: 8, gust: 14, rain: 0.5, daylight: 'preferred' } },
  skiing: { label: 'Skiing', places: ['ski', 'shelter', 'fire', 'parking'], overlays: ['slopes', 'trails'], speed: 8, ground: 'snow', limits: { temp: [-25, 5], ok: [-15, 1], chill: true, wind: 10, gust: 16, rain: 1, snow: 2 } },
  photography: { label: 'Photography', places: ['view', 'peak', 'nature', 'swim'], overlays: [], limits: { temp: [-25, 32], ok: [-15, 27], chill: true, wind: 8, gust: 14, rain: 0.3, snow: 0.5, visibility: 5000, daylight: 'preferred' } },
  drone: { label: 'Drone flying', places: ['model', 'view', 'nature', 'parking'], overlays: ['airfields', 'imagery'], limits: { temp: [-10, 40], ok: [0, 35], coldWhy: 'cold for batteries', wind: 8, gust: 10, wind120: 10, rain: 0, visibility: 3000, seen: true, icing: true, kp: 5, daylight: 'required' } },
  aurora: { label: 'Northern lights', places: ['view', 'shelter', 'fire', 'parking'], overlays: [], limits: { cloud: 40, aurora: true, dark: true } },
};

export const STATION_METRICS = {
  air: { label: 'Air temperature', short: 'Temperature', unit: '°' },
  road: { label: 'Road surface temperature', short: 'Road temperature', unit: '°' },
  wind: { label: 'Average wind (m/s)', short: 'Measured wind', unit: '' },
  snow: { label: 'Snow depth (cm)', short: 'Snow depth', unit: '' },
};

export const DEFAULT_SPEED = 4.5;

/** The same area in other tools. */
export const OTHER_TOOLS = [
  // Their warnings feed does not let other websites read it, so a link has to do.
  ['Weather warnings (Finland)', () => 'https://en.ilmatieteenlaitos.fi/warnings'],
  ['Windy', ({ lat, lon }) => `https://www.windy.com/?${lat},${lon},11`],
  ['OpenStreetMap', ({ lat, lon }) => `https://www.openstreetmap.org/#map=13/${lat}/${lon}`],
  ['Google Maps', ({ lat, lon }) => `https://www.google.com/maps/@${lat},${lon},13z`],
  ['Mapillary street photos', ({ lat, lon }) => `https://www.mapillary.com/app/?lat=${lat}&lng=${lon}&z=13`],
];

/** Other words people may search a section or layer with, some of them Finnish. Keys as in panel.js and above. */
export const FEATURE_WORDS = {
  saved: 'suosikit favourites bookmarks compare areas neighbourhoods side by side vertaa alueita vertailu naapurustot missa asua',
  daily: 'arki palvelut lahella koulu paivakoti kauppa apteekki terveysasema leikkipaikka kirjasto naapurusto walk score neighbourhood amenities school daycare pharmacy',
  residents: 'vaesto asukkaat asukasluku asukasmaara vaestotiheys postinumero tilastot tulot asunnot mokit population residents density postal code statistics income homes cottages',
  past: 'historia reitilla muinaisjaannokset reitti vanhat paikat old places along the route history ruins forts trenches on the way',
  risks: 'liikenneonnettomuudet reitilla onnettomuudet reitti vaaralliset paikat crash history accident prone route dangerous junctions',
  accidents: 'liikenneonnettomuudet onnettomuudet onnettomuus kolari kolarit vaarallinen risteys suojatie crash crashes collision dangerous junction pedestrian cyclist',
  chart: 'merikartta vesikartta syvyys syvyyskartta vayla veneily melonta nautical sea chart depth fairway boat kayak lake',
  boating: 'veneily merivaroitus merivaroitukset turvalaite poiju loisto majakka navigational warnings buoy light lighthouse fairway vayla melonta kayak',
  heritage: 'historia muinaisjaannos muinaismuisto kivikausi rautakausi pronssikausi hautaroykkio kalmisto hylky linnoitus juoksuhauta tervahauta muinaislinna suojeltu rakennus archaeology ancient monument stone age ruins wreck trenches grave cave',
  reserves: 'luonnonsuojelualue kansallispuisto suojelualue eramaa national park protected nature conservation',
  myroutes: 'omat reitit tallennetut saved my routes',
  keptroutes: 'omat reitit tallennetut kaikki all my routes',
  mapfiles: 'omat kartat karttatiedosto tuo avaa tiedosto kml kmz geojson gpx google my maps google earth import open file own map oma kartta',
  mytracks: 'omat jaljet lenkit kaikki lenkit historia heatmap lampokartta missa olen kaynyt where have i been all my walks activity recorded',
  extras: 'kattavuus missa toimii saatavuus coverage available regions countries local data',
  emergency: 'sos 112 hata hatanumero help apua police ambulance myrkytys poison paivystys', hazards: 'warnings varoitukset vaara danger alert alarm storm myrsky tulva flood watch', watch: 'keep awake screen on alarm halytys valvonta vahti night',
  security: 'military armeija puolustusvoimat sotilas defence drone airspace ilmatila gps jamming hairinta border raja nato sabotage turvallisuus', military: 'armeija puolustusvoimat ampuma-alue shooting range danger area', warnings: 'varoitukset alert flood tulva storm myrsky',
  clouds: 'pilvet satellite saa', rainWorld: 'sade sadetutka precipitation snow', winds: 'tuuli', fires: 'maastopalo metsapalo wildfire hotspots smoke savu', fireRisk: 'metsapalovaroitus maastopalo wildfire dry kuiva', rescue: 'defibrillator aed defibrillaattori sairaala hospital apteekki pharmacy pelastus poliisi police fire life ring pelastusrengas doctor',
  power: 'sahkokatko sahko sahkon hinta porssisahko outage blackout price spot fingrid',
  lightning: 'ukkonen salama thunder storm', radiation: 'sateily stuk nuclear', quakes: 'maanjaristys seismic',
  cameras: 'kelikamerat kamera webcam weathercam', traffic: 'liikenne tiedotteet road works tietyot accidents', flow: 'nopeus jam ruuhka congestion liikennevalot traffic lights sujuvuus', roadcond: 'ajokeli keli slippery liukas ice', signs: 'muuttuvat opasteet opaste liikennemerkki nopeusrajoitus variable message speed limit tunnel tunneli suljettu slippery',
  maintenance: 'aura aurauskalusto snowplough gritting pyoratie pyoratiet kevyen liikenteen vayla hiekoitus auraus cycleway winter maintenance', transit: 'junat laivat', charging: 'sahkoauto lataus latausasema latauspiste laturi ev charger charging station electric car tesla ionity plugit recharge', rentals: 'kaupunkipyora kaupunkipyorat sahkopotkulauta potkulauta skuutti city bike escooter dott voi lime bolt', departures: 'oma linja pysakki suosikki kept favourite my bus bussi bussit raitiovaunu metro juna aikataulu pysakki lahdot timetable bus tram train poikkeusreitti hairio ratikka disruption detour closed stop', stops: 'pysakit bussi raitiovaunu metro bus tram', trains: 'junat rail vr', ships: 'laivat boats ais vessels', conditions: 'forecast ennuste saa week viikko coming days hour by hour tunneittain paivat', 
  settings: 'uutisten kieli news language tekstin koko fontti text font size larger light dark mode theme vaalea tumma teema kontrasti contrast bright sunlight asetukset options preferences snap gestures zoom left hand vasen',
  roadsnow: 'liikenne nyt tie tiet suljettu ajokeli keli roads closed traffic driving', now: 'saa nyt sade alkaa loppuu milloin sataa rain soon nowcast feels like tuntuu kuin weather today tanaan', sun: 'aurinko sunrise sunset auringonlasku golden hour', air: 'ilmanlaatu pollen siitepoly pollution', measured: 'temperature lampotila stations', stations: 'temperature lampotila wind tuuli snow depth lumi',
  lakes: 'jaa ice jarvi vesi water level vedenkorkeus', ice: 'jaa jaatilanne', sea: 'meri waves aallot aallokko aallonkorkeus merivesi uimavesi vedenlampo sea forecast tide', radar: 'sade sadetutka precipitation snow', rainDay: 'sade precipitation', grid: 'lampotila',
  nearby: 'lahin lahimmat nearest closest', places: 'paikat filter suodata open now auki free ilmainen maksuton wheelchair accessible esteeton pyoratuoli', articles: 'history sights nahtavyydet', news: 'uutiset yle', events: 'tapahtumat tapahtuma kalenteri menovinkit calendar happenings events whats on tonight tanaan illalla tana iltana concerts konsertti lapsille lapset children kids elokuva cinema festivaali festival ralli rally rallicross drifting motorsport kisat markkinat tori markets fair teatteri theatre sports today weekend viikonloppu ics ticketmaster liput', posts: 'mastodon social', images: 'satellite photos kuvat nature luonto street',
  sports: 'latu ladut latutilanne hiihto luistelu luistelukentta jaakentta tekojaa pulkkamaki uimavesi avanto talviuinti ski track groomed ice rink skating sledding winter swimming water temperature',
  garages: 'parkkihalli pysakointihalli parkkitalo vapaat paikat pysakointi parking garage car park free spaces',
  street: 'katukuva panoramax', radio: 'music musiikki listen kuuntele yle radiokanavat paikallisradio local stations', drone: 'airfields lentokentta uas zones no-fly geozone kieltoalue lennatyskielto ilmatilavyohyke traficom luonnonsuojelualue kansallispuisto sotilasalue rajavyohyke nature reserve national park military border adiz permit', flying: 'drone dji wind height altitude tuuli korkeus icing jaatyminen visibility nakyvyys cloud base pilvikorkeus lennatys', space: 'kp aurora revontulet northern lights', imagery: 'drone ortho ilmakuva', notes: 'muistiinpanot marker waypoint', route: 'reitti gpx elevation distance', loops: 'round trip loop circular lenkki rengasreitti kierros suggest ehdota', tracks: 'record tallenna jalki lenkki walk history', underfoot: 'surface paallyste asfaltti sora polku gravel lit valaistu', onway: 'route weather reitin saa headwind vastatuuli arrival',
  directions: 'reittiohje ajo-ohje navigate route drive tietyot roadworks road closed tie suljettu ajokeli matkalla', along: 'reitti', tripplan: 'trip plan summary text yhteenveto print report retkisuunnitelma safety contact emergency overdue return time paluu lahtoilmoitus', trails: 'latu polku ski tracks hiit lipas', slopes: 'latu hiihto', hiking: 'vaellus retkeily', cycling: 'pyoraily', offline: 'download cache', data: 'export import backup varmuuskopio', elsewhere: 'windy google maps warnings varoitukset',
  team: 'share location live peer', messages: 'chat viestit', people: 'location sijainti', shade: 'hillshade relief terrain maasto korkeus varjo', curves: 'contour lines isolines korkeuskayrat topographic', steep: 'steepness slope angle avalanche jyrkkyys rinne lumivyory', mmlTopo: 'maastokartta', mmlPhoto: 'ilmakuva ortokuva',
};

/** The same for map modes and layers that share their key with a section above. */
export const LAYER_WORDS = { saved: 'offline download lataa', daily: 'nasa viirs satellite eilen satelliitti' };

/** Finnish and other words for the kinds of places. */
export const PLACE_WORDS = {
  shelter: 'laavu laavut kota kodat autiotupa autiotuvat tupa lean-to cabin', fire: 'nuotiopaikka nuotiopaikat tulentekopaikka tulipaikka grilli grillikatos campfire bbq', view: 'näköala näkötorni näkötornit näköalapaikka lintutorni lintutornit tower', peak: 'huippu mäki vuori hill summit',
  nature: 'luonnonsuojelualue puisto kansallispuisto reserve', camp: 'leirintä leirintäalue telttailu tent', swim: 'uimaranta uimarannat uimapaikka uimapaikat uinti', boat: 'veneluiska vene boat ramp', ski: 'hiihto latu laskettelu', bike: 'pyörä bicycle',
  model: 'lennokki', water: 'juomavesi vesi lähde kaivo well', toilet: 'vessa vessat wc käymälä restroom', trailhead: 'lähtöpaikka polku', sport: 'ulkokuntosali frisbee urheilu playground', fishing: 'kalastus kalapaikka kala', info: 'opastus info', parking: 'pysäköinti parkkipaikka car park',
  market: 'tori kauppahalli markkinat market hall flea market farmers market second hand kirppis kirpputori kirpputorit kierratyskeskus thrift vintage used antiikki antique tilamyymala farm lahiruoka',
  grocery: 'ruokakauppa kauppa supermarket market kioski leipomo grocery groceries shop store', food: 'kahvila ravintola ruoka lounas pikaruoka baari pub cafe coffee eat lunch', fuel: 'bensa bensiini diesel huoltoasema tankkaus petrol gas station', charging: 'sähköauto lataus latauspiste latausasema charger electric car',
  sleep: 'hotelli hostelli majoitus mökki majatalo accommodation hotel cabin', school: 'koulu koulut päiväkoti päiväkodit tarha esikoulu lukio kindergarten nursery preschool', health: 'apteekki lääkäri terveysasema terveyskeskus sairaala hammaslääkäri doctor pharmacy hospital dentist', play: 'leikkipaikka leikkipuisto playpark', gear: 'urheilukauppa pyöräkauppa retkeilyvarusteet', cash: 'pankki pankkiautomaatti otto posti pakettiautomaatti atm bank mail', library: 'kirjasto',
  indoor: 'uimahalli uimahallit kuntosali kuntosalit gym sauna saunat kylpylä spa keilahalli keilaus bowling jäähalli kiipeily kiipeilyhalli boulder boulderointi climbing liikuntahalli liikuntakeskus urheiluhalli vesipuisto waterpark',
  alcohol: 'alko viinakauppa viini wine liquor off-licence', culture: 'museo museot museum galleria teatteri elokuvat elokuvateatteri leffa leffateatteri kino cinema movies zoo eläintarha huvipuisto', recycling: 'kierrätys kierrätyspiste ekopiste jäteasema sortti roskat recycling waste',
};

/** Questions that the search box shows as examples, by what they are about: js/answers.js answers them. {town} becomes one further away. A second word is the source they need. */
export const EXAMPLES = {
  Weather: ['Weather tonight', 'Rain tomorrow morning', 'Weather this weekend', 'Wind on Saturday', ['Snow', 'happenings'], 'Northern lights'],
  'Opening hours': ['Pharmacy open now', 'Food shop open on Sunday', 'Fuel open at night', 'Museum open on Saturday', 'Pizza open tonight', 'Swimming hall open tomorrow'],
  'Right now': ['Next bus', ['Train to {town}', 'trains'], ['Road conditions', 'roadcond'], ['Electricity price', 'prices']],
  'What’s on': [['What’s on tonight', 'happenings'], ['Events this weekend', 'happenings'], ['Concert', 'happenings'], ['Rally', 'happenings']],
  'In another town': ['Weather in {town} tomorrow', 'Pharmacy in {town}', ['Events in {town}', 'happenings'], 'Hotel in {town}', 'Beach in {town}'],
  'In Finnish': ['sää viikonloppuna', 'apteekki auki sunnuntaina', 'uimahalli auki huomenna', 'laavu huomenna', ['seuraava bussi', 'happenings'], ['konsertti huomenna', 'happenings'], 'frisbeegolf', ['sähkön hinta', 'prices']],
};
/** Kinds of place that an empty search box offers. */
export const NEARBY = ['Food shop', 'Pharmacy', 'Fuel', 'Café', 'Toilet', 'Cash machine'];
/** What an empty search box offers: for everybody, then for the activity. Ids as features() in app.js makes them. */
export const SHORTCUTS = {
  general: ['plan/loops'], hiking: ['plan/loops', 'do/Compass'], cycling: ['plan/loops', 'layer/winds', 'roads/maintenance'], swimming: ['weather/sea', 'weather/lakes', 'places/sports'], skiing: ['places/sports', 'layer/slopes', 'layer/trails'],
  photography: ['weather/sun', 'news/images'], drone: ['drone/drone', 'drone/space'], aurora: ['drone/space', 'layer/clouds'],
  all: ['plan/directions', 'roads/departures', 'layer/radar', 'roads/cameras', 'safety/rescue'],
};
