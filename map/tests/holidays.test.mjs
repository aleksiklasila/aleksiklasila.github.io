import assert from 'node:assert/strict';
import test from 'node:test';
import { readQuestion, questionsNow } from '../js/answers.js';
import { stateOnDay } from '../js/facts.js';
import { comingHoliday, eveOf, holidayName, isHoliday, readHoliday } from '../js/holidays.js';

const day = (text) => new Date(`${text}T00:00Z`);
const wednesday = new Date('2026-12-30T09:00Z');
const ask = (text, date = wednesday) => readQuestion(text, date.getUTCDay(), date);

test('the public holidays of Finland', () => {
  const list = [];
  for (let at = Date.UTC(2027, 0, 1); at < Date.UTC(2028, 0, 1); at += 86400000) if (isHoliday(new Date(at))) list.push(new Date(at).toISOString().slice(5, 10));
  assert.deepEqual(list, ['01-01', '01-06', '03-26', '03-28', '03-29', '05-01', '05-06', '05-16', '06-26', '11-06', '12-06', '12-25', '12-26']);
  assert.deepEqual(['2027-06-25', '2027-12-24', '2027-12-31', '2027-04-30'].map((one) => eveOf(day(one))), ['Midsummer Eve', 'Christmas Eve', 'New Year’s Eve', null]);
  assert.equal(holidayName(day('2027-03-26')), 'Good Friday');
  assert.deepEqual([comingHoliday(wednesday), comingHoliday(day('2027-01-07'))], ['New Year’s Day', null]);
});

test('a holiday is a day in a question', () => {
  for (const [text, days] of [['kauppa auki uudenvuodenpäivänä', 2], ['kauppa uudenvuodenaattona', 1], ['food shop open on New Year’s Day', 2], ["pharmacy new year's eve", 1], ['apteekki auki loppiaisena', 7], ['Alko auki pitkäperjantaina', 86], ['ravintola auki vappuna', 122], ['museum open on midsummer eve', 177]]) {
    const question = ask(text);
    assert.equal(question?.topic, 'place', text);
    assert.equal(question.day, days, text);
  }
  assert.deepEqual([ask('kauppa auki uudenvuodenpäivänä').holiday, ask('kauppa auki uudenvuodenaattona').holiday], [true, undefined]);
  assert.deepEqual([ask('sää uudenvuodenaattona').topic, ask('sää uudenvuodenaattona').day], ['weather', 1]);
  assert.deepEqual([ask('tapahtumat uudenvuodenaattona Helsinki').topic, ask('tapahtumat uudenvuodenaattona Helsinki').where], ['events', 'helsinki']);
  assert.equal(ask('kauppa auki jouluna', day('2026-12-26')).day, 364);
  assert.equal(readHoliday('joulumarkkinat', wednesday), null);
  assert.ok(questionsNow({ lat: 65, lon: 25.5 }, 5000, wednesday.getTime()).every((text) => ask(text)));
});

test('hours on a holiday', () => {
  const shop = (hours, lon = 25.5) => ({ lat: 65, lon, hours, seasons: '', facts: [] });
  assert.deepEqual(stateOnDay(shop('Mo-Su 08:00-21:00'), 7, wednesday.getTime()), { open: null, text: 'Wednesday 6 January is Epiphany: check the hours, usually 08:00–21:00' });
  assert.deepEqual(stateOnDay(shop('Mo-Su 08:00-21:00; PH 10:00-18:00'), 2, wednesday.getTime()), { open: true, text: 'Friday 10:00–18:00' });
  assert.equal(stateOnDay(shop('Mo-Su 08:00-21:00', -100), 2, wednesday.getTime(), null, true).open, null, 'outside Finland when somebody names it');
});
