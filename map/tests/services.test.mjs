import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACE_CATEGORIES } from '../js/config.js';
import { SERVICES, SERVICE_CAP, normalizeServices, reachOf, slim, splitByArea, whole, servicesQuery, servicesSql } from '../js/services.js';
import { placesQuery, placesSql } from '../js/sources.js';

const center = { lat: 60.17, lon: 24.94 };

test('both servers are asked for every kind, and the outdoor query for none of them', () => {
  const [sql, query] = [servicesSql(center, 5000), servicesQuery(center, 5000)];
  for (const kind of SERVICES) for (const values of Object.values(PLACE_CATEGORIES[kind].service)) for (const value of Object.keys(values)) {
    assert.ok(sql.includes(`'${value}'`), value);
    assert.ok(query.includes(value), value);
    assert.ok(!placesSql(center, 5000).includes(`'${value}'`) && !placesQuery(center, 5000).includes(`"${value}"`), value);
  }
  // PostgreSQL takes at most 100 arguments.
  const calls = [...sql.matchAll(/jsonb_build_object\(([^)]*)\)/g)].map(([, list]) => list.split(', ').length);
  assert.ok(calls.length > 1 && calls.every((count) => count <= 100), calls.join());
});

test('rows of either server become places with what they are called', () => {
  const [shop, charger, unnamed] = normalizeServices([
    { type: 'N', id: 1, lat: '60.17', lon: '24.94', tags: { shop: 'supermarket', name: 'K-Market', operator: 'Kesko', opening_hours: 'Mo-Su 07:00-22:00' } },
    { type: 'way', id: 2, center: { lat: 60.18, lon: 24.95 }, tags: { amenity: 'charging_station', operator: 'Virta', 'socket:type2_combo': '2', 'socket:type2_combo:output': '150 kW;50 kW', 'socket:type2': '1', capacity: '3' } },
    { type: 'node', id: 3, lat: 60.1, lon: 24.9, tags: { amenity: 'restaurant', cuisine: 'pizza;ice_cream' } },
    { type: 'node', id: 3, lat: 60.1, lon: 24.9, tags: { amenity: 'restaurant' } },
    { type: 'node', id: 4, lat: 60.1, lon: 24.9, tags: { shop: 'hairdresser' } },
  ]);
  assert.deepEqual([shop.id, shop.category, shop.kind, shop.name, shop.url, shop.facts], ['service/node/1', 'grocery', 'Supermarket', 'K-Market', 'https://www.openstreetmap.org/node/1', ['Run by Kesko']]);
  assert.deepEqual([charger.name, charger.facts], ['Virta', ['3 charging points', 'Up to 150 kW', 'Type 2, CCS']]);
  assert.deepEqual([unnamed.name, unnamed.facts], ['', ['Pizza, ice cream']]);
});

test('says how far the list reaches when there were more than fit', () => {
  const at = (lat, category) => ({ lat, lon: 24.94, category });
  const reach = reachOf([...Array.from({ length: SERVICE_CAP }, (_, i) => at(60.17 + i / 1e5, 'food')), at(60.2, 'fuel')], center);
  assert.deepEqual(Object.keys(reach), ['food']);
  assert.ok(Math.abs(reach.food - 444) < 2);
});

test('names the nearest one further away only for kinds that the area has none of', () => {
  const at = (lat, category, more) => ({ lat, lon: 24.94, category, ...more });
  const { places, beyond } = splitByArea([at(60.3, 'grocery'), at(60.25, 'grocery'), at(60.21, 'grocery', { shut: true }), at(60.171, 'food'), at(60.3, 'food')], center, 1000);
  assert.deepEqual(places, [at(60.171, 'food')]);
  assert.deepEqual(beyond.map((p) => [p.category, p.lat, Math.round(p.distance / 1000)]), [['grocery', 60.25, 9]]);
});

test('what is kept for later comes back as it was', () => {
  const places = normalizeServices([
    { type: 'N', id: 1, lat: 60.17, lon: 24.94, tags: { leisure: 'playground' } },
    { type: 'W', id: 2, lat: 60.17, lon: 24.94, tags: { amenity: 'pharmacy', name: 'Apteekki', opening_hours: 'Mo-Fr 09:00-18:00', website: 'https://example.org/' } },
  ]);
  assert.deepEqual(places.map(({ category, kind }) => [category, kind]), [['play', 'Playground'], ['health', 'Pharmacy']]);
  assert.deepEqual(JSON.parse(JSON.stringify(places.map(slim))).map(whole), places);
  assert.ok(JSON.stringify(slim(places[0])).length < JSON.stringify(places[0]).length * 0.65);
});

test('markets: a hall is told apart from a square, and a square is not "open all the time"', () => {
  const rows = [
    { amenity: 'marketplace', name: 'Kauppahalli', opening_hours: 'Mo-Fr 08:00-18:00' }, { amenity: 'marketplace', name: 'Suupantori', opening_hours: '24/7' },
    { amenity: 'marketplace', name: 'Tori', building: 'yes' }, { shop: 'second_hand', name: 'Jättikirppis' },
  ].map((tags, id) => ({ type: 'N', id, lat: 65, lon: 25.5, tags }));
  const found = normalizeServices(rows);
  assert.deepEqual(found.map((place) => [place.category, place.kind, place.hours]), [['market', 'Market hall', 'Mo-Fr 08:00-18:00'], ['market', 'Market place', ''], ['market', 'Market hall', ''], ['market', 'Second-hand shop', '']]);
  assert.equal(rows[1].tags.opening_hours, '24/7', 'the answer itself is left as it was');
});

test('one kind can be asked for alone', () => {
  const town = { lat: 66.5, lon: 25.7 };
  const sql = servicesSql(town, 10000, ['alcohol'], 200);
  assert.ok(sql.includes("tags->>'shop' IN ('alcohol')") && !sql.includes("'pharmacy'") && sql.endsWith('place <= 200'));
  assert.equal(servicesQuery(town, 10000, ['alcohol'], 200).match(/nwr/g).length <= 2, true);
});

test('one outdoor kind can be asked for alone', () => {
  const town = { lat: 62.9, lon: 27.7 };
  const sql = placesSql(town, 20000, 'swim');
  assert.ok(sql.includes("'swimming_area'") && !sql.includes('aeroway') && !sql.includes("'peak'") && !sql.includes('UNION'));
  const query = placesQuery(town, 20000, 'swim');
  assert.ok(query.includes('"swimming_area"') && !query.includes('aeroway') && !query.includes('"peak"'));
});

test('from further away only the few nearest of each kind are asked for', () => {
  const center = { lat: 60.29, lon: 24.55 };
  assert.match(servicesSql(center, 30000, SERVICES, SERVICE_CAP, 5000), /WHERE place <= 400 AND \(away <= 5050 OR place <= 5\)$/);
  assert.match(servicesSql(center, 5000), /WHERE place <= 400$/);
});

test('swimming halls and other indoor sports', () => {
  const row = (tags, id) => ({ type: 'W', id, lat: 65, lon: 25.5, tags });
  const kinds = normalizeServices([
    { leisure: 'sports_centre', sport: 'swimming', name: 'Raatti' }, { leisure: 'sauna', name: 'Hakunilan uimahalli' }, { leisure: 'sauna' }, { leisure: 'sauna', name: 'Olosauna' },
    { leisure: 'fitness_centre', name: 'Uimahallin kuntosali' }, { leisure: 'ice_rink', name: 'Raksilan harjoitusjäähalli' }, { leisure: 'ice_rink' }, { leisure: 'sports_centre', sport: 'climbing', name: 'Cave' }, { leisure: 'sports_hall' },
  ].map(row)).map(({ kind }) => kind);
  assert.deepEqual(kinds, ['Swimming hall', 'Swimming hall', 'Sauna', 'Gym', 'Ice hall', 'Ice rink', 'Climbing hall', 'Sports hall'], 'a sauna without a name is of a house');
  assert.match(servicesSql({ lat: 65, lon: 25.5 }, 5000, ['indoor']), /tags->>'leisure' IN \('sauna'\) AND tags->>'name' IS NOT NULL/);
  assert.match(servicesQuery({ lat: 65, lon: 25.5 }, 5000, ['indoor']), /\["leisure"~"\^\(sauna\)\$"\]\["name"\]/);
});
