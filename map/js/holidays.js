// Finland's public holidays and the eves on which shops close early, by date and by the names people use for them.
// A date here is a Date whose UTC parts are the local ones.
const DAY_MS = 86400000;

/** Easter Sunday of a year, in ms. */
function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = (b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 19 * a + 15) % 30;
  const d = c - Math.floor(c / 28) * (1 - Math.floor(29 / (c + 1)) * Math.floor((21 - a) / 11));
  const back = d - ((year + Math.floor(year / 4) + d + 2 - b + Math.floor(b / 4)) % 7);
  const month = 3 + Math.floor((back + 40) / 44);
  return Date.UTC(year, month - 1, back + 28 - 31 * Math.floor(month / 4));
}
const fixed = (month, day) => (year) => Date.UTC(year, month - 1, day);
const fromEaster = (days) => (year) => easter(year) + days * DAY_MS;
/** The first of a weekday (0 = Sunday) from a date on. */
const firstFrom = (month, day, weekday) => (year) => { const start = Date.UTC(year, month - 1, day); return start + ((weekday - new Date(start).getUTCDay() + 7) % 7) * DAY_MS; };

/** names: what people write, without accents and apostrophes. An eve comes before its day, whose name it holds. early: usual hours do not tell that shops close early. */
const HOLIDAYS = [
  { label: 'New Year’s Eve', at: fixed(12, 31), early: true, names: 'uudenvuoden ?aatto(na)?|new years? eve' },
  { label: 'New Year’s Day', at: fixed(1, 1), open: false, names: 'uudenvuoden ?paiva(na)?|uutena ?vuotena|uusi ?vuosi|new years? day|new year$' },
  { label: 'Epiphany', at: fixed(1, 6), open: false, names: 'loppiai(nen|sena)|epiphany' },
  { label: 'Good Friday', at: fromEaster(-2), open: false, names: 'pitkaperjantai(na)?|good friday' },
  { label: 'Easter Monday', at: fromEaster(1), open: false, names: '(toinen|toisena|2) paasiaispaiva(na)?|paasiaismaanantai(na)?|easter monday' },
  { label: 'Easter Sunday', at: fromEaster(0), open: false, names: 'paasiai(nen|sena)|paasiais(paiva|sunnuntai)(na)?|easter( sunday| day)?' },
  { label: 'May Day Eve', at: fixed(4, 30), names: 'vapun ?aatto(na)?|may day eve' },
  { label: 'May Day', at: fixed(5, 1), open: false, names: 'vappu(na)?|vapunpaiva(na)?|may day' },
  { label: 'Ascension Day', at: fromEaster(39), open: false, names: 'helatorstai(na)?|ascension( day)?' },
  { label: 'Whit Sunday', at: fromEaster(49), open: false, names: 'helluntai(na)?|whit sunday|pentecost' },
  { label: 'Midsummer Eve', at: firstFrom(6, 19, 5), early: true, names: 'juhannusaatto(na)?|midsummers? eve' },
  { label: 'Midsummer Day', at: firstFrom(6, 20, 6), open: false, names: 'juhannus|juhannuksena|juhannuspaiva(na)?|midsummers?( day)?' },
  { label: 'All Saints’ Day', at: firstFrom(10, 31, 6), open: false, names: 'pyhainpaiva(na)?|all saints( day)?' },
  { label: 'Independence Day', at: fixed(12, 6), open: false, names: 'itsenaisyyspaiva(na)?|independence day' },
  { label: 'Christmas Eve', at: fixed(12, 24), early: true, names: 'jouluaatto(na)?|christmas eve' },
  { label: 'Boxing Day', at: fixed(12, 26), open: false, names: 'tapaninpaiva(na)?|boxing day' },
  { label: 'Christmas Day', at: fixed(12, 25), open: false, names: 'jouluna|joulupaiva(na)?|christmas day|(at|on|during) christmas$' },
].map(({ names, open, ...one }) => ({ early: false, ...one, isPublic: open === false, said: new RegExp(`(?<![\\p{L}\\p{N}])(${names})(?![\\p{L}\\p{N}])`, 'u') }));

const on = (date) => HOLIDAYS.filter(({ at }) => at(date.getUTCFullYear()) === Math.floor(date.getTime() / DAY_MS) * DAY_MS);
export const isHoliday = (date) => on(date).some(({ isPublic }) => isPublic);
/** "New Year’s Day", or null. */
export const holidayName = (date) => on(date).find(({ isPublic }) => isPublic)?.label || null;
/** The eve of a holiday, when shops in Finland close early although their usual hours do not say so: its name, or null. */
export const eveOf = (date) => on(date).find(({ early }) => early)?.label || null;

/** The first public holiday in the days to come, tomorrow at the earliest: its name, or null. */
export function comingHoliday(date, days = 7) {
  for (let n = 1; n <= days; n++) { const name = holidayName(new Date(date.getTime() + n * DAY_MS)); if (name) return name; }
  return null;
}
/** "kauppa auki uudenvuodenpäivänä" -> {text: the same with "in2days" for the holiday, isPublic}, or null when there is none in it. */
export function readHoliday(text, date) {
  const words = text.toLowerCase().normalize('NFD').replace(/[\p{M}'’]/gu, '');
  const holiday = HOLIDAYS.find(({ said }) => said.test(words));
  if (!holiday) return null;
  const today = Math.floor(date.getTime() / DAY_MS) * DAY_MS;
  const next = [0, 1].map((n) => holiday.at(date.getUTCFullYear() + n)).find((at) => at >= today);
  return { text: words.replace(holiday.said, ` in${(next - today) / DAY_MS}days `).replace(/\s+$/, /\s$/.test(text) ? ' ' : ''), isPublic: holiday.isPublic };
}
