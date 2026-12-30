// What OpenStreetMap's tags say about a place, in words, and whether it is open now.
import { eveOf, holidayName, isHoliday } from './holidays.js';
import { distance, inFinland } from './util.js';

const text = (value, longest = 80) => String(value ?? '').trim().slice(0, longest);
const YES = ['yes', 'designated', 'permissive'];
const ACCESS = { private: 'Private', no: 'Not open to the public', customers: 'For customers only', permit: 'With a permit only', members: 'For members only', residents: 'For residents only' };
const SHUT = ['private', 'no', 'members', 'residents'];
const DRY = ['pitlatrine', 'bucket', 'dry_toilet', 'compost', 'composting', 'long_drop'];

/** "X @ (Mo-Fr 08:00-18:00)" -> [X, the hours], or null when there is more than one rule. */
const conditional = (value) => /^([^@;]+?) ?@ ?\(([^()@]+)\)$/.exec(String(value || '').trim())?.slice(1);
/** The hours in which parking costs money, or ''. */
function paidHours(tags) {
  const [means, hours] = conditional(tags['fee:conditional']) || [];
  const value = /^(yes|no)?$/.test(tags.fee || '') ? means === 'yes' && tags.fee !== 'yes' && hours : tags.fee;
  return value && readHours(value, () => false) ? text(value) : '';
}
/** How long one may stay, in words, or ''. */
function stayWords(tags) {
  const disc = tags['parking:condition'] === 'disc' ? ' with a parking disc' : '';
  const [most, hours] = conditional(tags['maxstay:conditional']) || [tags['parking:condition:maxstay'], tags['parking:condition:time_interval']];
  if (most && readHours(hours, () => false)) return `At most ${text(most, 30)}${disc}, ${hoursWords(hours)}`;
  return tags.maxstay && !['no', 'none', 'unlimited'].includes(tags.maxstay) ? `At most ${text(tags.maxstay, 30)}${disc}` : disc && 'With a parking disc';
}

const KINDS = {
  shelter: [['shelter_type', 'lean_to', 'Lean-to shelter'], ['shelter_type', 'basic_hut', 'Simple hut'], ['tourism', 'wilderness_hut', 'Simple hut']],
  fire: [['leisure', 'firepit', 'Fire spot'], ['amenity', 'bbq', 'Barbecue spot']],
  view: [['tourism', 'viewpoint', 'Viewpoint'], ['man_made', 'tower', 'Observation tower']],
  nature: [['boundary', 'national_park', 'National park'], ['leisure', 'nature_reserve', 'Nature reserve']],
  swim: [['natural', 'beach', 'Beach'], ['leisure', 'swimming_area', 'Swimming spot'], ['leisure', 'bathing_place', 'Swimming spot']],
  bike: [['amenity', 'bicycle_rental', 'Bike rental'], ['amenity', 'bicycle_repair_station', 'Bike repair stand']],
  water: [['amenity', 'drinking_water', 'Drinking water'], ['natural', 'spring', 'Spring']],
};
const FUELS = [['e10', '95 E10'], ['octane_95', '95'], ['octane_98', '98'], ['diesel', 'diesel'], ['e85', 'E85'], ['biogas', 'biogas'], ['cng', 'natural gas'], ['lpg', 'LPG']];
const TAKES = [['glass', 'glass_bottles', 'glass'], ['metal', 'cans', 'scrap_metal'], ['paper', 'paper'], ['cardboard', 'cardboard'], ['plastic', 'plastic_packaging', 'plastic'], ['clothes', 'clothes'], ['batteries', 'batteries'], ['electrical appliances', 'electrical_appliances'], ['mixed waste', 'waste']];
/** What there is to eat, and how. */
function foodFacts(tags, add, is) {
  add(tags.cuisine, text(tags.cuisine, 60).split(';').slice(0, 3).map((word) => word.trim().replaceAll('_', ' ')).join(', ').replace(/^./, (c) => c.toUpperCase()));
  const has = (diet) => is(`diet:${diet}`, 'yes', 'only');
  const diets = [has('vegan') ? 'vegan' : has('vegetarian') && 'vegetarian', has('gluten_free') && 'gluten-free', has('halal') && 'halal'].filter(Boolean);
  add(diets.length, `Has ${diets.join(', ')} food`);
  add(is('lunch', 'yes'), 'Lunch');
  add(is('takeaway', 'yes'), 'Takeaway');
  add(is('takeaway', 'only'), 'Takeaway only');
  add(is('delivery', 'yes', 'only'), 'Delivers');
  add(is('drive_through', 'yes'), 'Drive-through');
  add(tags.outdoor_seating && !is('outdoor_seating', 'no'), 'Tables outside');
  add(is('reservation', 'recommended'), 'Better to book');
  add(is('microbrewery', 'yes'), 'Brews its own beer');
}

/** Which of the kinds in a category of places it is, or undefined. */
export const kindFromTags = (tags, category) => KINDS[category]?.find(([key, value]) => tags[key] === value)?.[2];

/** tags -> {facts, warn, shut, seasons, phone, about, checked, paid}, without what the tags do not say. shut: no use to a visitor. paid: the hours in which it costs money. */
export function readFacts(tags, category) {
  const facts = [];
  const add = (condition, words) => condition && facts.push(words);
  const is = (key, ...values) => values.includes(tags[key]);
  foodFacts(tags, add, is);
  const broken = is('operational_status', 'broken', 'out_of_order', 'closed');
  const warn = [ACCESS[tags.access], broken && 'Reported out of order', is('operational_status', 'needs_maintenance') && 'Reported to need repair'];

  if (category === 'water') {
    if (is('drinking_water', 'no')) warn.push('Not drinking water');
    else if (is('drinking_water', 'yes') || is('amenity', 'drinking_water')) facts.push('Drinking water');
    else warn.push('Not known whether the water is safe to drink');
  } else {
    add(is('drinking_water', 'yes'), 'Drinking water');
    add(is('drinking_water', 'no') && ['shelter', 'camp', 'fire'].includes(category), 'No drinking water');
  }
  add(is('fee', 'no') && !paidHours(tags), 'Free');
  const paid = category === 'parking' ? paidHours(tags) : '';
  add(paid || (tags.fee && !is('fee', 'no')), `${tags.charge ? `Costs ${text(tags.charge, 30)}` : 'Costs money'}${paid && ` ${hoursWords(paid)}`}`);
  add(is('toilets:disposal', ...DRY), 'Dry toilet');
  add(is('toilets:disposal', 'flush'), 'Flush toilet');
  add(is('toilets', 'yes', 'outhouse'), 'Toilet');
  add(is('changing_table', 'yes'), 'Changing table');
  add(is('fireplace', 'yes', 'fireplace', 'stove'), 'Fireplace');
  add(is('wood_provided', 'yes') || is('firewood', 'yes'), 'Firewood provided');
  add(is('wood_provided', 'no'), 'Bring your own firewood');
  add(is('openfire', 'no'), 'No open fire');
  add(category === 'fire' && is('covered', 'yes'), 'Roofed');
  add(is('shower', 'yes', 'hot'), 'Shower');
  if (category === 'camp') {
    add(is('tents', 'yes') && is('caravans', 'no'), 'Tents only');
    add(is('power_supply', 'yes'), 'Electricity');
  }
  add(is('reservation', 'required'), 'Has to be booked');
  add(is('dog', 'no'), 'No dogs');
  add(is('supervised', 'yes'), 'Supervised');
  add(category === 'swim' && is('surface', 'sand'), 'Sand');
  add(category === 'swim' && is('surface', 'rocky', 'rock', 'stone', 'pebblestone'), 'Rocky');
  const capacity = Number(tags.capacity);
  if (capacity > 0) add(true, ({ parking: `${capacity} ${capacity === 1 ? 'space' : 'spaces'}`, charging: `${capacity} charging points`, food: `${capacity} seats`, bike: `Room for ${capacity} bikes`, shelter: `Room for ${capacity}`, camp: `Room for ${capacity}` })[category] || `Room for ${capacity}`);
  const height = tags.ele == null ? NaN : Number.parseFloat(tags.ele);
  add(['peak', 'view'].includes(category) && Number.isFinite(height), `${Math.round(height)} m above sea level`);
  if (category === 'parking') {
    add(is('parking', 'underground', 'multi-storey'), is('parking', 'underground') ? 'Underground' : 'Parking house');
    add(is('parking', 'lane', 'street_side', 'on_kerb', 'half_on_kerb'), 'Along the street');
    add(stayWords(tags), stayWords(tags));
    add(Number(tags['capacity:disabled']) > 0, `Reserved for disabled visitors: ${Number(tags['capacity:disabled'])}`);
    add(Number.parseFloat(tags.maxheight) > 0, `Height limit ${Number.parseFloat(tags.maxheight)} m`);
    add(is('park_ride', 'yes', 'train', 'bus', 'metro'), 'Park and ride');
  }
  add(is('wheelchair', ...YES), 'Wheelchair access');
  add(is('wheelchair', 'limited'), 'Limited wheelchair access');
  add(is('wheelchair', 'no'), 'No wheelchair access');
  add(is('toilets:wheelchair', 'yes'), 'Accessible toilet');
  add(is('lit', 'yes', '24/7'), 'Lit');
  if (category === 'charging') {
    const power = Math.max(0, ...Object.entries(tags).filter(([key]) => key.endsWith(':output')).flatMap(([, value]) => String(value).split(';').map((part) => Number.parseFloat(part))).filter((kw) => kw > 0 && kw < 2000));
    add(power, `Up to ${power} kW`);
    const plugs = [tags['socket:type2'] || tags['socket:type2_cable'] ? 'Type 2' : '', tags['socket:type2_combo'] && 'CCS', tags['socket:chademo'] && 'CHAdeMO'].filter(Boolean);
    add(plugs.length, plugs.join(', '));
  }
  if (['charging', 'fuel'].includes(category) && is('motorcar', 'no')) warn.push('Not for cars');
  if (category === 'fuel') {
    const fuels = FUELS.filter(([key]) => is(`fuel:${key}`, 'yes')).map(([, name]) => name);
    add(fuels.length, `Sells ${fuels.join(', ')}`);
    add(is('compressed_air', 'yes'), 'Air for tyres');
  }
  if (category === 'recycling') {
    const takes = TAKES.filter(([, ...keys]) => keys.some((key) => is(`recycling:${key}`, 'yes'))).map(([word]) => word);
    add(takes.length, `Takes ${takes.join(', ')}`);
  }
  add(is('payment:cash', 'no'), 'No cash');
  add(is('payment:cash', 'only') || (is('payment:credit_cards', 'no') && is('payment:debit_cards', 'no') && !is('payment:cash', 'no')), 'Cash only');
  add(is('cash_in', 'yes'), 'Takes cash in too');
  add(/^[1-5]S?$/.test(tags.stars || ''), `${Number.parseInt(tags.stars, 10)} stars`);
  add(is('internet_access', 'yes', 'wlan', 'wifi'), 'Wi-Fi');
  add(is('automated', 'yes'), 'Unmanned');
  add(tags.operator, `Run by ${text(tags.operator, 60)}`);

  const all = {
    facts, warn: warn.filter(Boolean).join('. '), seasons: is('seasonal', 'no') ? '' : text(tags.seasonal, 40), phone: text(tags.phone || tags['contact:phone'], 40).split(';')[0],
    about: text(tags['description:en'] || tags.description, 300), checked: /^\d{4}-\d\d/.exec(tags.check_date || '')?.[0], paid,
  };
  return { ...Object.fromEntries(Object.entries(all).filter(([, value]) => value?.length)), ...((broken || is('access', ...SHUT)) && { shut: true }) };
}

const SEASONS = { winter: [12, 1, 2], spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11], fall: [9, 10, 11] };
/** "spring;summer" -> {text, off}: off when this month is outside it. */
export function readSeasons(value, month) {
  const names = String(value || '').toLowerCase().split(';').map((name) => name.trim()).filter((name) => SEASONS[name]);
  if (!names.length) return value ? { text: 'Only part of the year', off: false } : null;
  const list = names.join(', ').replace(/, ([^,]+)$/, ' and $1');
  const off = !names.some((name) => SEASONS[name].includes(month));
  return { text: off ? `Out of season: only in ${list}` : `Only in ${list}`, off };
}

/** What stands in the way of using a place now: {open, text}, or null when nothing is known. `local` as in openState(). */
export function stateNow(place, local) {
  const seasons = readSeasons(place.seasons, new Date(local).getUTCMonth() + 1);
  if (seasons?.off) return { open: false, text: seasons.text };
  return openState(place.hours, local, inFinland(place) ? isHoliday : undefined);
}

/** Whether parking costs money at a time: {open: true when it is free, text}, or null when the map does not tell the hours. `local` as in openState(). */
export function payNow(place, local) {
  const state = place.paid && spansAt(place.paid, local, inFinland(place) ? isHoliday : undefined);
  if (!state || state.always) return null;
  if (state.unsure) return { open: null, text: 'Public holiday today: check the signs for the price' };
  if (state.now) return { open: null, text: `Costs money now, free from ${state.at(state.now[1])}` };
  return { open: true, text: state.next ? `Free now, costs money from ${state.at(state.next[0])}` : 'Free now' };
}

/** The same said about the time when somebody gets there. */
export const payThen = (place, local) => {
  const state = payNow(place, local);
  return state && { ...state, text: state.text.replace(/^(Free|Costs money) now/, '$1 when you get there').replace('holiday today', 'holiday then') };
};

/** The same said about a later time, when somebody gets there. */
export const stateThen = (place, local) => {
  const state = stateNow(place, local);
  return state && { ...state, text: state.text.replace(/^(Open|Closed) now/, '$1 when you get there').replace(/^Closes in (\d+ min)/, 'Closes $1 after you get there').replace('holiday today', 'holiday then') };
};

const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** The next of a weekday (0 is Monday), today included: {date, name: 'today', 'tomorrow' or 'Saturday'}. */
export const comingWeekday = (weekday, local) => comingDay((weekday - (new Date(local).getUTCDay() + 6) % 7 + 7) % 7, local);
/** The same for a number of days from today. More than a week away it has its date: 'Wednesday 6 January'. */
function comingDay(ahead, local) {
  const date = new Date((Math.floor(local / DAY_MS) + ahead) * DAY_MS);
  const weekday = LONG_DAYS[(date.getUTCDay() + 6) % 7];
  return { ahead, date, name: ['today', 'tomorrow'][ahead] || (ahead < 7 ? weekday : `${weekday} ${date.getUTCDate()} ${date.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}`) };
}
/** Hours of the day that words such as "in the evening" stand for. A night goes on into the next day. */
export const DAY_PARTS = { morning: [6, 11], afternoon: [12, 18], evening: [18, 24], night: [22, 31] };
/** The hours of a place on the next of a weekday: {open, text}, or null when nothing is known. open: null for a public holiday nobody tells about.
 * during: [from, to, least] in hours, to know whether it is open for that long in that part of the day. until: when it closes for the last time that day, in minutes. */
export const stateOn = (place, weekday, local, during = null) => stateOnDay(place, comingWeekday(weekday, local).ahead, local, during);
/** The same for a number of days from today. holiday: whoever asks says that it is a public holiday, also outside Finland. */
export function stateOnDay(place, ahead, local, during = null, holiday = false) {
  const { date, name } = comingDay(ahead, local);
  const seasons = readSeasons(place.seasons, date.getUTCMonth() + 1);
  if (seasons?.off) return { open: false, text: seasons.text };
  const known = readHours(place.hours, inFinland(place) ? isHoliday : (day) => holiday && day.getTime() === date.getTime());
  if (!known) return null;
  const day = name.replace(/^./, (c) => c.toUpperCase());
  const spans = known.on(date);
  const at = (minutes) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const said = spans.map(([from, to]) => (to - from >= 1440 ? 'all day' : `${at(from)}–${at(to)}`)).join(', ') || 'closed';
  if (known.unsure(date)) return { open: null, text: `${day} is ${holidayName(date) || 'a public holiday'}: check the hours, usually ${said}` };
  const next = during?.[1] > 24 ? known.on(new Date(date.getTime() + DAY_MS)).map(([from, to]) => [from + 1440, to + 1440]) : [];
  const inside = during && [...spans, ...next].reduce((sum, [from, to]) => sum + Math.max(0, Math.min(to, during[1] * 60) - Math.max(from, during[0] * 60)), 0);
  const open = during ? spans.length > 0 && inside >= (during[2] ?? 0.5) * 60 : spans.length > 0;
  const eve = inFinland(place) && spans.some(([from, to]) => to <= 1440 && to - from < 1440 && to > AFTERNOON * 60) && eveOf(date);
  return { ...(during && { until: Math.max(0, ...spans.map(([, to]) => to)) }), open, text: `${day} ${said}${eve ? `, may close earlier: ${eve}` : ''}` };
}

/** What a place has, by its everyday names: what to call it, the group of services, and what its name or what it says about itself must have. */
export const OFFERS = [
  ['pizza pizzaa pizzeria', 'Pizza', /pizz/i], ['burger burgers burgeri hampurilainen hamburger hampurilaisia', 'Burgers', /burger|hampurila/i], ['kebab kebabia kebap', 'Kebab', /keba[bp]/i],
  ['sushi sushia', 'Sushi', /sushi/i], ['chinese kiinalainen', 'Chinese food', /chinese/i], ['thai thaimaalainen thairuoka', 'Thai food', /\bthai/i], ['indian intialainen nepalese nepalilainen curry', 'Indian or Nepalese food', /indian|nepal/i],
  ['italian italialainen pasta pastaa', 'Italian food', /italian|\bpasta/i], ['asian aasialainen', 'Asian food', /asian|chinese|\bthai|vietnam|japan|sushi|korea/i], ['mexican meksikolainen taco tacos burrito', 'Mexican food', /mexican|taco|burrito/i],
  ['vietnamese vietnamilainen', 'Vietnamese food', /vietnam/i], ['japanese japanilainen ramen', 'Japanese food', /japan|sushi|ramen/i], ['greek kreikkalainen gyros', 'Greek food', /greek|gyros/i],
  ['jaatelo jaateloa gelato icecream', 'Ice cream', /ice.?cream|jäätelö|gelato/i], ['vegan vegaani vegaaninen vegaanista', 'Vegan food', /\bvegan|vegaani/i], ['vegetarian kasvisruoka kasvisruokaa kasvis veggie', 'Vegetarian food', /\bvegan|vegaani|vegetarian|kasvis/i],
  ['gluteeniton gluteenitonta glutenfree gluten', 'Gluten-free food', /gluten-free/i], ['halal', 'Halal food', /halal/i], ['takeaway noutoruoka', 'Takeaway', /takeaway/i], ['terassi terrace', 'Tables outside', /tables outside|terassi/i],
  ['taidemuseo taidemuseot art', 'Art', /\bart\b|taide|ateneum|kiasma|amos rex|emma/i, 'culture'],
  ['lasinkerays lasi glass', 'Takes glass', /takes .*glass/i, 'recycling'], ['metallinkerays metalli metal tolkit', 'Takes metal', /takes .*metal/i, 'recycling'], ['muovinkerays muovi muovia plastic', 'Takes plastic', /takes .*plastic/i, 'recycling'],
  ['pahvinkerays pahvi pahvia kartonki cardboard', 'Takes cardboard', /takes .*cardboard/i, 'recycling'], ['paperinkerays paperi paperia', 'Takes paper', /takes .*paper/i, 'recycling'], ['vaatekerays', 'Takes clothes', /takes .*clothes/i, 'recycling'],
  ['paristot paristonkerays paristoja batteries', 'Takes batteries', /takes .*batteries/i, 'recycling'],
  ['biokaasu biogas kaasutankkaus cng', 'Biogas', /biogas|natural gas/i, 'fuel'], ['e85 etanoli', 'E85', /e85/i, 'fuel'],
].map(([names, label, test, category = 'food']) => ({ names: names.split(' '), label, test, category }));
export const hasOffer = (place, { test }) => test.test(`${place.name || ''} ${(place.facts || []).join(' ')}`);

/** Ways to narrow the places down. Few places tell their hours, so the first one takes away what is known to be closed. */
export const FILTERS = {
  open: { label: 'Open now', test: (place, local) => !place.shut && Boolean(stateNow(place, local)?.open), missing: 'their hours' },
  usable: { label: 'Hide closed', test: (place, local) => !place.shut && stateNow(place, local)?.open !== false },
  free: { label: 'Free', test: (place, local) => Boolean(place.facts?.includes('Free') || payNow(place, local)?.open), missing: 'the price' },
  wheelchair: { label: 'Wheelchair access', test: (place) => Boolean(place.facts?.includes('Wheelchair access')), missing: 'wheelchair access' },
  // Only for one kind of places. The key is the first of its names: "has-pizza".
  ...Object.fromEntries(OFFERS.map((offer) => [`has-${offer.names[0]}`, { label: offer.label, offer: offer.category, test: (place) => hasOffer(place, offer) }])),
  // One at a time, and not with the first ones, which are about now.
  ...Object.fromEntries(LONG_DAYS.map((name, weekday) => [name.slice(0, 3).toLowerCase(), { label: `Open on ${name}`, weekday, test: (place, local) => !place.shut && stateOn(place, weekday, local)?.open !== false }])),
};
/** Turns one on or off, and off what does not go with it. */
export function switchFilter(filters, key) {
  if (filters.delete(key)) return;
  const aboutTime = (one) => ['open', 'usable'].includes(one) || FILTERS[one].weekday !== undefined;
  if (aboutTime(key)) for (const one of [...filters]) if (aboutTime(one)) filters.delete(one);
  filters.add(key);
}
const FEW = 2;
const MOST = 8;
/** The filters that make a difference to a list of one kind of places: a filter that is on, and what some but not all of them have. */
export function usefulFilters(places, category, filters, local) {
  const offers = Object.keys(FILTERS).filter((key) => FILTERS[key].offer === category).map((key) => ({ key, count: places.filter((place) => FILTERS[key].test(place, local)).length }))
    .filter(({ key, count }) => filters.has(key) || (count >= FEW && count < places.length)).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).filter(({ key }, i) => i < MOST || filters.has(key)).map(({ key }) => key);
  const plain = ['open', 'free', 'wheelchair'].filter((key) => filters.has(key) || (places.some((place) => FILTERS[key].test(place, local) || (key === 'open' && place.hours)) && !places.every((place) => FILTERS[key].test(place, local))));
  return [...plain, ...(filters.has('usable') ? ['usable'] : []), ...offers];
}
/** A sort of place within its kind, for a link: "Swimming hall" -> "swimming-hall". */
export const sortKey = (name) => String(name).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The sorts in a list of one kind of places, the most common first: [{key, name, count}]. nameOf: place -> what it is. */
export function sortsOf(places, nameOf) {
  const all = Object.groupBy(places, (place) => sortKey(nameOf(place)));
  return Object.entries(all).map(([key, some]) => ({ key, name: nameOf(some[0]), count: some.length })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
/** The weekday that was chosen, or null. */
export const chosenDay = (filters) => [...filters].map((key) => FILTERS[key].weekday).find((weekday) => weekday !== undefined) ?? null;
export const passes = (place, filters, local) => [...filters].every((key) => FILTERS[key].test(place, local));
/** Does the map say anything about it? */
export const isKnown = (place, key) => (key === 'open' ? Boolean(place.hours) : (place.facts || []).some((fact) => (key === 'free' ? /^(Free$|Costs )/ : /wheelchair/i).test(fact)));

// --- Opening hours: the common part of the notation. Whatever is not understood gives null. ---

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86400000;
const SOON = 45; // minutes before it closes
const MONTH = MONTHS.join('|');
const DATE = ' \\d{1,2}(?!\\d|:\\d)'; // "Oct 08:00" is a time, not the 8th
const RULE = new RegExp(`^(?:((?:${MONTH})(?:${DATE})?(?:-(?:(?:${MONTH})(?:${DATE})?|\\d{1,2}))?):? ?)?((?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:[-, ]+(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH))*)?:? ?(.*)$`);

function readMonths(value) {
  if (!value) return () => true;
  const [from, to = from] = value.split('-');
  const [startMonth, startDay] = from.split(' ');
  // "Jun 1-15" stays in one month.
  const [endMonth, endDay] = /^\d/.test(to) ? [startMonth, to] : to.split(' ');
  const start = (MONTHS.indexOf(startMonth) + 1) * 100 + Number(startDay || 1);
  const end = (MONTHS.indexOf(endMonth) + 1) * 100 + Number(endDay || 31);
  return (date) => { const at = (date.getUTCMonth() + 1) * 100 + date.getUTCDate(); return start <= end ? at >= start && at <= end : at >= start || at <= end; };
}

function readDays(value) {
  if (!value) return { days: DAYS.map((_, i) => i), only: false };
  const days = new Set();
  let known = false;
  for (const part of value.split(/ ?, ?/)) {
    const [first, last = first] = part.split('-').map((day) => DAYS.indexOf(day.trim()));
    if (first < 0 || last < 0) continue; // public and school holidays
    known = true;
    for (let day = first; ; day = (day + 1) % 7) { days.add(day); if (day === last) break; }
  }
  return { days: [...days], only: !known };
}

function readTimes(value) {
  if (/^(off|closed)$/i.test(value)) return [];
  if (!value || value === '24/7' || value === 'open') return [[0, 1440]];
  const spans = value.split(/ ?, ?/).map((span) => /^(\d{1,2}):(\d\d) ?- ?(\d{1,2}):(\d\d)$/.exec(span)?.slice(1).map(Number));
  if (!spans.every((span) => span && span[0] < 25 && span[2] < 29)) return null;
  return spans.map(([h1, m1, h2, m2]) => { const [from, to] = [h1 * 60 + m1, h2 * 60 + m2]; return [from, to <= from ? to + 1440 : to]; });
}

const HOUR_WORDS = { ...Object.fromEntries(DAYS.map((day, i) => [day, DAY_NAMES[i]])), PH: 'public holidays', SH: 'school holidays', off: 'closed' };
/** The notation, easier to read: "Mo-Fr 08:00-18:00; PH off" -> "Mon–Fri 08:00–18:00, public holidays closed". */
export const hoursWords = (hours) => String(hours).trim().replace(/;$/, '').replace(/\s*;\s*/g, ', ').replace(/(\d),(?=[A-Z])/g, '$1, ').replace(/\bMo-Su(, ?PH)?\b/g, 'every day').replace(/(\w) ?- ?(?=\w)/g, '$1–')
  .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH|off)\b/g, (word) => HOUR_WORDS[word]);

const AFTERNOON = 13;

/** The rules of the notation, or null. -> the spans in minutes that hold on a date, whose UTC parts are the local ones. */
function readHours(hours, holidays) {
  const value = String(hours || '').trim().replace(/;\s*$/, '');
  if (!value) return null;
  const rules = [];
  const special = []; // for public holidays
  // "Mo-Fr 10:00-18:00, Sa 10:00-14:00": after a comma a rule adds to those before it, after a semicolon it takes their place.
  const parts = value.replace(/(\d|off)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/g, '$1; +').split(/\s*;\s*/);
  for (const one of parts) {
    const adds = one.startsWith('+');
    const part = adds ? one.slice(1) : one;
    const [, months, days, times] = RULE.exec(part) || [];
    const spans = times == null ? null : readTimes(times.trim());
    if (!spans || (!months && !days && !times)) return null;
    const { days: which, only } = readDays(days);
    const rule = { inSeason: readMonths(months), days: which, spans, adds };
    if (/PH/.test(days || '')) special.push(rule);
    if (!only) rules.push(rule);
  }
  if (!rules.length) return null;
  // The last rule for a day is the one that holds, with what was added to it.
  const on = (date) => {
    const holiday = holidays(date) && special.filter((r) => r.inSeason(date));
    const day = (date.getUTCDay() + 6) % 7;
    const found = holiday?.length ? holiday : rules.filter((r) => r.inSeason(date) && r.days.includes(day));
    return found.reduce((spans, r) => (r.adds ? [...spans, ...r.spans] : r.spans), []);
  };
  // Many hours do not say what holds on a public holiday, and then nobody can tell.
  return { on, unsure: (date) => holidays(date) && !special.length };
}

/** The hours around a time: {now, next: [from, to] in ms or undefined, always, unsure, at(ms) -> "18:00", "tomorrow 08:00"}, or null when nobody can read them. */
function spansAt(hours, local, holidays = () => false) {
  const known = readHours(hours, holidays);
  if (!known) return null;
  const midnight = Math.floor(local / DAY_MS) * DAY_MS;
  const spans = [];
  for (let i = -1; i <= 7; i++) {
    const date = new Date(midnight + i * DAY_MS);
    for (const [from, to] of known.on(date)) spans.push([date.getTime() + from * 60000, date.getTime() + to * 60000]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const joined = [];
  for (const [from, to] of spans) {
    const last = joined.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else joined.push([from, to]);
  }
  const at = (ms) => {
    const days = Math.floor(ms / DAY_MS) - midnight / DAY_MS;
    const clock = new Date(ms).toISOString().slice(11, 16);
    if (days <= 1 && clock === '00:00') return 'at midnight';
    return days === 0 ? clock : days === 1 ? `tomorrow ${clock}` : `${DAY_NAMES[(new Date(ms).getUTCDay() + 6) % 7]} ${clock}`;
  };
  const now = joined.find(([from, to]) => local >= from && local < to);
  return { now, next: joined.find(([from]) => from > local), always: Boolean(now) && now[1] - local > 6 * DAY_MS, unsure: known.unsure(new Date(local)), at };
}

/**
 * `local`: milliseconds as if the clock at the place were UTC. -> {open, text} or null.
 * holidays: is a day a public holiday there? Without it, rules for those ("PH off") are left out.
 */
export function openState(hours, local, holidays) {
  const state = spansAt(hours, local, holidays);
  if (!state) return null;
  const { now, next, at } = state;
  if (state.always) return { open: true, text: 'Open all the time' };
  if (state.unsure) return { open: null, text: 'Public holiday today: check the hours' };
  if (now) {
    const eve = holidays && now[1] - now[0] < DAY_MS && new Date(now[1]).getUTCHours() >= AFTERNOON && eveOf(new Date(local));
    const early = eve ? `. May close earlier: ${eve}` : '';
    const left = Math.ceil((now[1] - local) / 60000);
    return left <= SOON ? { open: true, soon: true, text: `Closes in ${left} min, ${at(now[1])}${early}` } : { open: true, text: `Open now, closes ${at(now[1])}${early}` };
  }
  return { open: false, text: next ? `Closed now, opens ${at(next[0])}` : 'Closed now' };
}

/**
 * The nearest place of each kind that can be used now, the nearest first: [{place, count, nearer}]. Where all of a kind
 * are closed it is the nearest of those. nearer: how many closed ones lie nearer. places: sorted by distance.
 */
export function nearestOfKinds(places, local) {
  return Object.values(Object.groupBy(places, (place) => place.category)).map((some) => {
    const at = some.findIndex((place) => FILTERS.usable.test(place, local));
    return { place: some[Math.max(at, 0)], count: some.length, nearer: Math.max(at, 0) };
  }).sort((a, b) => a.place.distance - b.place.distance);
}

const TOGETHER = 60; // metres
/** Several toilets without a name in one building count as one: [{place, beside}], where beside is how many more there are. places: nearest first. */
export function apartPlaces(places) {
  const found = [];
  for (const place of places) {
    const same = !place.name && found.find((one) => !one.place.name && one.place.kind === place.kind && one.place.category === place.category && one.place.paid === place.paid && distance(one.place, place) < TOGETHER);
    if (same) same.beside += 1;
    else found.push({ place, beside: 0 });
  }
  return found;
}
