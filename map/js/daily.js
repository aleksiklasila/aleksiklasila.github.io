// What everyday life needs nearby: the nearest of each, and how many are within a walk. Without Leaflet, so that it can
// be tested by itself. The places come from services.js.

import { PLACE_CATEGORIES } from './config.js';

/** kinds: words of the category as in config.js; left out where all of them count. */
export const NEEDS = [
  { label: 'Food shop', category: 'grocery', kinds: ['Supermarket', 'Small food shop'] },
  { label: 'Daycare', category: 'school', kinds: ['Daycare'] },
  { label: 'School', category: 'school', kinds: ['School'] },
  { label: 'Pharmacy', category: 'health', kinds: ['Pharmacy'] },
  { label: 'Health care', category: 'health', kinds: ['Clinic', 'Doctor', 'Hospital'] },
  { label: 'Playground', category: 'play' },
  { label: 'Library', category: 'library' },
  { label: 'Café or restaurant', category: 'food' },
];
export const DAILY_CATEGORIES = [...new Set(NEEDS.map(({ category }) => category))];
/** What OpenStreetMap calls them: [[index of the need, key, [value]]] */
export const needTags = () => NEEDS.flatMap(({ category, kinds }, need) => Object.entries(PLACE_CATEGORIES[category].service).map(([key, words]) => [need, key, Object.keys(words).filter((value) => !kinds || kinds.includes(words[value]))]).filter(([, , values]) => values.length));
export const A_WALK = 1000; // metres

/** near: places in the area with their distance; beyond: the nearest ones outside it. -> [{label, category, place or null, outside, count}] */
export function dailyNeeds(near, beyond = []) {
  return NEEDS.map(({ label, category, kinds }) => {
    const fits = (place) => place.category === category && !place.shut && (!kinds || kinds.includes(place.kind));
    const nearest = (list) => list.filter(fits).reduce((best, one) => (best && best.distance <= one.distance ? best : one), null);
    const place = nearest(near);
    return { label, category, place: place || nearest(beyond), outside: !place, count: near.filter((one) => fits(one) && one.distance <= A_WALK).length };
  });
}

const PACE = 80; // metres a minute, 4.8 km/h
const DETOUR = 1.3; // streets and paths are longer than the straight line
/** 'about 8 min on foot', or '' when it is too far for everyday walking. */
export const walkText = (metres) => (metres > 3000 ? '' : `about ${Math.max(1, Math.round((metres * DETOUR) / PACE))} min on foot`);

/** For the heading: '6 of 8 within 1 km' */
export const dailyText = (needs) => `${needs.filter(({ count }) => count).length} of ${needs.length} within 1 km`;
