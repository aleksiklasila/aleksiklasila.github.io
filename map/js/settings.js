// How the page behaves, where people like it differently. The first choice of each is the usual one.
import { store } from './util.js';

export const SETTINGS = {
  size: { group: 'Reading', label: 'Text size', options: { usual: 'Usual', large: 'Large', larger: 'Larger' } },
  colours: { group: 'Reading', label: 'Colours', options: { dark: 'Dark', light: 'Light, easier to read in bright light', phone: 'As in the phone or computer' } },
  news: { group: 'Reading', label: 'News first in', options: { fi: 'Finnish and English', sv: 'Swedish and English', any: 'Any language' } },
  sheet: { group: 'Panel', phone: true, label: 'When I let go of the panel', options: { free: 'It stays there, a flick moves it on', still: 'It always stays there', snap: 'It goes to the nearest of three heights' } },
  modes: { group: 'Panel', phone: true, label: 'When I draw, measure or follow a route', options: { stay: 'The panel keeps its height', map: 'The map gets the whole screen' } },
  pins: { group: 'Panel', phone: true, label: 'A tapped pin opens', options: { panel: 'In the panel', box: 'In a box at the pin' } },
  pinch: { group: 'Panel', phone: true, label: 'Two fingers apart on the panel', options: { text: 'Its text gets larger', page: 'The whole page is enlarged', off: 'Nothing' } },
  bars: { group: 'Panel', label: 'Rain timeline, legends and radio', options: { panel: 'Along the bottom of the panel', map: 'On the map' } },
  spot: { group: 'Map', label: 'What is at a spot', options: { hold: 'Hold the map, or right-click it', tap: 'Tap or click the map' } },
  zoom: { group: 'Map', phone: true, label: 'After zooming with fingers', options: { exact: 'The map stays exactly there', sharp: 'It goes to the nearest sharp level' } },
  gestures: { group: 'Map', phone: true, label: 'Zoom with one hand', options: { on: 'Tap twice and drag, two fingers to zoom out', off: 'Off' } },
  zoomButtons: { group: 'Map', phone: true, label: 'Zoom buttons on the map', options: { off: 'No', on: 'Yes' } },
  hand: { group: 'Map', label: 'Buttons on the map', options: { right: 'On the right', left: 'On the left' } },
};

const usual = (key) => Object.keys(SETTINGS[key].options)[0];
/** Only what is known and differs from the usual. */
export const cleanSettings = (value) => Object.fromEntries(Object.entries(value && typeof value === 'object' ? value : {})
  .filter(([key, choice]) => Object.hasOwn(SETTINGS, key) && typeof choice === 'string' && Object.hasOwn(SETTINGS[key].options, choice) && choice !== usual(key)));

/** changed(key): one of them has another value now, or several, without a key. */
export function createSettings(changed) {
  let own = cleanSettings(store.get('settings', {}));
  const keep = (next, key) => { own = cleanSettings(next); store.set('settings', own); changed(key); };
  return {
    get: (key) => own[key] ?? usual(key),
    set: (key, choice) => keep({ ...own, [key]: choice }, key),
    reset: () => keep({}),
    /** What differs from the usual, for the backup file. */
    get own() { return own; },
    take: (other) => keep({ ...other, ...own }),
  };
}
