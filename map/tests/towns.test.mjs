import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { findTowns, readTowns, townAt, townNamed } from '../js/towns.js';

const towns = readTowns(JSON.parse(readFileSync(new URL('../data/towns.json', import.meta.url), 'utf8')));
const first = (query) => findTowns(towns, query)[0];

test('a town is found by its Finnish, Swedish or English name, and by its beginning', () => {
  for (const [query, name] of [['Rovaniemi', 'Rovaniemi'], ['rovan', 'Rovaniemi'], ['uleåborg', 'Oulu'], ['Åbo', 'Turku'], ['jakobstad', 'Pietarsaari'], ['hanko', 'Hanko'], ['tukholma', 'Stockholm'], ['TOKIO', 'Tokyo'], ['tromso', 'Tromsø'], ['kiimin', 'Kiiminki'], ['raasepori', 'Raasepori'], ['haaparanta', 'Haparanda']]) {
    assert.equal(first(query)?.name, name, query);
  }
  assert.equal(first('rovan').exact, false);
  assert.equal(first('oulu').exact, true);
  assert.deepEqual(findTowns(towns, 'o'), []);
  assert.deepEqual(findTowns(towns, 'zzzz'), []);
});

test('a town says what it is and lies where it should', () => {
  const place = first('Haukipudas');
  assert.equal(place.about, 'Town, Oulu');
  assert.ok(Math.abs(place.lat - 65.18) < 0.05 && Math.abs(place.lon - 25.35) < 0.05);
  assert.equal(first('Oulu').about, 'City');
  assert.ok(towns.length > 4000 && towns.every(({ lat, lon }) => Math.abs(lat) <= 85 && Math.abs(lon) <= 180));
});

test('a spot gets the name of the town it is in, or of the closest one', () => {
  assert.equal(townAt(towns, { lat: 65.012, lon: 25.468 }), 'Oulu');
  assert.equal(townAt(towns, { lat: 60.17, lon: 24.94 }), 'Helsinki');
  assert.match(townAt(towns, { lat: 60.294, lon: 24.557 }), /^(Near )?\p{Lu}/u);
  assert.equal(townAt(towns, { lat: 0, lon: -30 }), null);
  assert.equal(townAt([], { lat: 65, lon: 25 }), null);
});

test('a town is known by its whole name, also with the ending for where', () => {
  for (const [text, name] of [['Rovaniemi', 'Rovaniemi'], ['rovaniemellä', 'Rovaniemi'], ['Helsingissä', 'Helsinki'], ['tampereella', 'Tampere'], ['Oulussa', 'Oulu'], ['turussa', 'Turku'], ['Lahdessa', 'Lahti'], ['lappeenrannassa', 'Lappeenranta'], ['Helsingin', 'Helsinki'], ['kempeleen', 'Kempele'], ['lahden', 'Lahti'], ['London', 'London'], ['seinäjoella', 'Seinäjoki'], ['Kempeleessä', 'Kempele'], ['vantaalla', 'Vantaa'], ['Limingassa', 'Liminka']]) assert.equal(townNamed(towns, text)?.name, name, text);
  for (const text of ['radar', 'rovan', 'x']) assert.equal(townNamed(towns, text), null, text);
});

test('ski resorts and other well-known spots count when somebody names them', () => {
  assert.deepEqual(['Levi', 'levin', 'ylläs', 'syöte', 'Nuuksiossa'].map((text) => townNamed(towns, text)?.about), ['Ski resort, Kittilä', 'Ski resort, Kittilä', 'Ski resort, Kolari', 'Ski resort, Pudasjärvi', 'National park, Espoo']);
  assert.notEqual(townAt(towns, { lat: 65.03, lon: 25.412 }), 'Nallikari');
});
