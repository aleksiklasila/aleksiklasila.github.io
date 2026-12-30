// The radio: one player that keeps going while the user moves around in the page.
import { el } from './util.js';

export function createPlayer(bar, onChange) {
  const audio = new Audio();
  let station = null;
  const label = el('span', { role: 'status' });
  const toggle = el('button', { type: 'button', class: 'btn', onclick: () => (station && !audio.paused ? audio.pause() : start()) });
  bar.append(label, toggle, el('button', { type: 'button', class: 'btn', onclick: () => play(null) }, 'Close'));

  function show(state) {
    bar.hidden = !station;
    if (!station) return;
    label.textContent = `${station.name}${state ? `: ${state}` : ''}`;
    toggle.textContent = audio.paused ? 'Play' : 'Pause';
  }
  function start() {
    // A live stream that was paused goes on from now, not from where it stopped.
    audio.src = station.url;
    show('connecting…');
    audio.play().catch((error) => { if (error.name !== 'AbortError') fail(); });
  }
  function fail() {
    audio.pause();
    show('not reachable, or this browser cannot play it');
    toggle.textContent = 'Try again';
  }
  audio.addEventListener('playing', () => show());
  audio.addEventListener('waiting', () => show('connecting…'));
  audio.addEventListener('pause', () => { if (!audio.error) show('paused'); });
  audio.addEventListener('error', () => station && fail());

  function play(next) {
    station = next;
    if (next) {
      start();
      if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: next.name, artist: 'Area Research Map' });
    } else {
      audio.pause();
      audio.removeAttribute('src');
      show();
    }
    onChange();
  }
  return { play, get station() { return station; } };
}
