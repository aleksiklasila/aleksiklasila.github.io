import assert from 'node:assert/strict';
import test from 'node:test';
import { byEffect, firstStories, topStory } from '../js/security.js';
import { isForeign, joinStories, languageName, languagesRead, normalizeLinks, setLanguagesRead, siteOf } from '../js/headlines.js';
import { formatAgo } from '../js/util.js';

const NOW = Date.parse('2026-12-29T06:00:00Z');
const post = (url, title, by, hours = 1, more = {}) => ({ created_at: new Date(NOW - hours * 3600000).toISOString(), account: { acct: by }, card: { url, title }, ...more });

test('only links to known news sites count', () => {
  assert.equal(siteOf('https://yle.fi/a/74-1'), 'yle.fi');
  assert.equal(siteOf('https://www.hs.fi/x'), 'hs.fi');
  assert.equal(siteOf('https://news.bbc.co.uk/x'), 'bbc.co.uk');
  for (const url of ['https://areena.yle.fi/1-2', 'https://yle.fi.example.com/a', 'https://notyle.fi/a', 'https://youtu.be/x', 'nonsense']) assert.equal(siteOf(url), null, url);
});

test('stories from posts: one each, with how many people shared it', () => {
  const list = normalizeLinks([
    post('https://yle.fi/a/1?utm=x', 'Yksi', 'a', 2), post('https://yle.fi/a/1', 'Yksi', 'b', 5), post('https://yle.fi/a/1', 'Yksi', 'b', 6),
    post('https://hs.fi/2', 'Kaksi', 'a'), post('https://hs.fi/3', 'Vanha', 'a', 8 * 24), post('https://hs.fi/4', 'Piilotettu', 'a', 1, { sensitive: true }),
    post('javascript:alert(1)', 'Paha', 'a'), { created_at: '', account: {}, card: null },
  ], NOW);
  assert.deepEqual(list.map((s) => [s.title, s.shares]), [['Kaksi', 1], ['Yksi', 2]]);
  assert.equal(list[1].time, NOW - 6 * 3600000, 'as old as the first who linked to it');
  assert.deepEqual(byEffect(list, NOW).map((s) => s.title), ['Yksi', 'Kaksi']);
});

test('the same story from both sources is told once', () => {
  const story = (url, title, time) => ({ url, title, time });
  assert.deepEqual(joinStories([story('https://a.fi/1', 'A', 1)], [story('https://a.fi/1?x', 'A2', 3), story('https://b.fi/1', 'a', 2), story('https://b.fi/2', 'B', 4)]).map((s) => s.title), ['B', 'A']);
});

test('ages are told in minutes, hours or days', () => {
  assert.deepEqual([0, 5, 90, 47 * 60, 133 * 60].map((minutes) => formatAgo(Date.now() - minutes * 60000)), ['just now', '5 min ago', '2 h ago', '47 h ago', '6 days ago']);
});

test('what matters for the country is on the first screen, beside something from here', () => {
  const story = (title, hours, shares = 1) => ({ title, time: NOW - hours * 3600000, shares });
  const own = [story('Uusi silta avattiin', 5), story('Kauppa muuttaa', 9)];
  const country = [story('Tähdet karttavat Suomea', 3), story('Suomi ampui alas ohjuksen', 20, 3)];
  assert.deepEqual(firstStories(own, country, 2, NOW).map((s) => s.title), ['Suomi ampui alas ohjuksen', 'Uusi silta avattiin']);
  assert.equal(firstStories(own, [], 3, NOW).length, 2);
  assert.equal(firstStories([], country, 3, NOW)[0].title, 'Suomi ampui alas ohjuksen');
  assert.equal(firstStories([story('Vanha', 100)], [story('Liian vanha', 90)], 1, NOW)[0].title, 'Vanha', 'something from here even when it is old');
  assert.equal(topStory([story('Vanha', 80, 9)], NOW), null);
});

test('stories in a language that is read come first', () => {
  assert.deepEqual(['it', 'fi-FI', 'xx', '', null].map(languageName), ['Italian', 'Finnish', '', '', '']);
  const story = (title, language, hours, shares = 1) => ({ title, language, time: NOW - hours * 3600000, shares });
  const list = [story('Putin si scusa per il missile', 'Italian', 1), story('A near-apology after the missile', 'English', 24), story('Reflexer', 'Swedish', 2)];
  assert.equal(topStory(list, NOW).language, 'English');
  assert.equal(topStory([story('Tutti ne parlano', 'Italian', 1, 9), ...list], NOW).shares, 9, 'what very many share comes through');
  assert.deepEqual(list.map(isForeign), [true, false, true]);
  assert.equal(isForeign({ language: '' }), false);
  setLanguagesRead(languagesRead('any'));
  assert.equal(topStory(list, NOW).language, 'Italian');
  setLanguagesRead(languagesRead('sv', ['it-IT']));
  assert.deepEqual(list.map(isForeign), [false, false, false]);
  setLanguagesRead(languagesRead('fi'));
});
