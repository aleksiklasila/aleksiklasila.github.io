// How strongly the pictures that lie over the map show: rain, clouds, slopes, a satellite picture. A slider for each that is on.
import { RADAR, TILE_OVERLAYS } from './config.js';
import { shortName } from './switches.js';
import { el } from './util.js';

const LEAST = 0.1; // weaker than this it would look as if it were off
/** Not layers of the menu, but pictures over the map too. */
const PICTURES = { scene: 'Satellite picture', image: 'Drone picture' };

export const isPicture = (key) => key === 'radar' || Object.hasOwn(TILE_OVERLAYS, key) || Object.hasOwn(PICTURES, key);
export const usualStrength = (key) => (key === 'radar' ? RADAR.opacity : TILE_OVERLAYS[key]?.opacity ?? 1);
/** From the browser's storage: {key: 0.1 to 1}, without what is as usual. */
export const cleanStrengths = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {})
  .filter(([key, value]) => isPicture(key) && Number.isFinite(value) && value >= LEAST && value <= 1 && value !== usualStrength(key)));

/** hooks: {shown() -> the keys that are on the map, own() -> {key: strength}, set(key, strength, done)} */
export function createStrengths(root, hooks) {
  let drawn = '';
  const words = (strength) => `${Math.round(strength * 100)} %`;
  function row(key) {
    const name = PICTURES[key] || shortName(key);
    const now = hooks.own()[key] ?? usualStrength(key);
    const slider = el('input', { type: 'range', min: LEAST * 100, max: 100, step: 5, value: Math.round(now * 100), 'aria-label': `How strongly it shows: ${name}` });
    const said = el('output', {}, words(now));
    const usual = el('button', { type: 'button', class: 'link', 'aria-label': `Usual strength: ${name}`, onclick() { slider.value = usualStrength(key) * 100; tell(true); slider.focus({ preventScroll: true }); } }, 'Usual');
    const tell = (done) => {
      const strength = Number(slider.value) / 100;
      said.textContent = words(strength);
      slider.setAttribute('aria-valuetext', words(strength));
      usual.style.visibility = strength === usualStrength(key) ? 'hidden' : ''; // keeps its room
      hooks.set(key, strength, done);
    };
    slider.addEventListener('input', () => tell(false));
    slider.addEventListener('change', () => tell(true));
    usual.style.visibility = now === usualStrength(key) ? 'hidden' : '';
    return el('div', { class: 'strength' }, el('span', {}, name), slider, said, usual);
  }
  return function update() {
    const keys = hooks.shown().filter(isPicture);
    if (keys.join() === drawn) return;
    drawn = keys.join();
    root.hidden = !keys.length;
    root.replaceChildren(...(keys.length ? [el('h2', {}, 'How strongly they show'), ...keys.map(row)] : []));
  };
}
