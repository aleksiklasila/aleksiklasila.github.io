// The camera window: every view of one station, its last 24 hours to drag through or play, and the cameras around it in a row of small pictures.
import { createLens } from './pinch.js';
import { cameraImage, fetchCameraHistory, fetchCameraViews } from './sources.js';
import { svg } from './profile.js';
import { distance, el, formatDistance, formatTemp, formatTime } from './util.js';

const SWIPE = 50; // pixels
const STATION_NEAR = 2000;
const STRIP = 12; // cameras on either side in the row
const PLAY_EVERY = 3; // of the pictures, which come every ten minutes: small ones for a day are then under 1 MB
const PLAY_MS = 200;
/** The same picture in a small size, a twentieth of the bytes. */
const small = (url) => `${url}${url.includes('?') ? '&' : '?'}thumbnail=true`;
const nearestReading = (camera, stations) => stations.filter((s) => Number.isFinite(s.air) || Number.isFinite(s.road)).map((s) => ({ s, away: distance(camera, s) })).filter(({ away }) => away <= STATION_NEAR)
  .sort((a, b) => a.away - b.away)[0];
/** For a small picture: the road's temperature, or the air's where only that is measured. */
export function shortReading(camera, stations) {
  const { s } = nearestReading(camera, stations) || {};
  return !s ? '' : Number.isFinite(s.road) ? `road ${formatTemp(s.road)}` : `air ${formatTemp(s.air)}`;
}
/** What was measured close to a camera: "air 0.9 °C, road 0.4 °C, 300 m away", or '' */
export function measuredAt(camera, stations) {
  const near = nearestReading(camera, stations);
  if (!near) return '';
  const { s, away } = near;
  return [Number.isFinite(s.air) && `Air ${formatTemp(s.air)}`, Number.isFinite(s.road) && `${Number.isFinite(s.air) ? 'road' : 'Road'} ${formatTemp(s.road)}`, away < 100 ? 'measured here' : `measured ${formatDistance(away)} away`].filter(Boolean).join(', ');
}
/** The cameras that come before and after this one: {before, after, place: its number, of} */
export function besides(camera, list) {
  const at = list.findIndex((other) => other.id === camera.id);
  return at < 0 ? { of: 0 } : { before: list[at - 1], after: list[at + 1], place: at + 1, of: list.length };
}

/** The part of a long list that goes into the row: those around one place in it. */
export function around(list, at, reach = STRIP) {
  const from = Math.max(0, Math.min(at - reach, list.length - 2 * reach - 1));
  return list.slice(from, from + 2 * reach + 1);
}

/**
 * hooks: home() gives where it opens in the page, or null for a window over it, opened() and closed(),
 * share() for the window's own Share button, because the window covers the toolbar, measured(camera) and short(camera) say what the
 * weather is there, isKept(camera), keep(camera), showOnMap(camera)
 */
export function createCameraViewer(hooks) {
  const title = el('h2', {});
  const views = el('div', { class: 'chips' });
  const image = el('img', { class: 'camera-picture', alt: '' });
  const frame = el('div', { class: 'camera-lens' }, image);
  // In the panel a tap on the picture is a wish to see it larger.
  const enlarge = () => { if (hooks.pages.isInside(dialog) && !lens.isZoomed) hooks.pages.show(dialog, null); };
  const lens = createLens(frame, image, enlarge);
  const caption = el('p', { class: 'hint', 'aria-live': 'polite' });
  const slider = el('input', { type: 'range', min: '0', 'aria-label': 'Time of the image' });
  const source = el('p', { class: 'hint' });
  const weather = el('p', { class: 'camera-weather' });
  const others = el('div', { class: 'camera-strip', role: 'group', 'aria-label': 'Cameras around it' });
  const button = (text, onclick, props) => el('button', { type: 'button', class: 'btn', onclick, ...props }, text);
  const star = button('☆', () => { hooks.keep(shown); drawStar(); }, { 'aria-label': 'Keep this camera', class: 'btn star' });
  const drawStar = () => { const on = hooks.isKept(shown); star.textContent = on ? '★' : '☆'; star.setAttribute('aria-pressed', String(on)); star.title = on ? 'Kept: listed first' : 'Keep this camera: it is then listed first'; };
  const play = button('▶ Play the day', () => (playing ? stop(true) : start()));
  const time = el('div', { class: 'camera-time' }, play, slider);
  const larger = button('', () => hooks.pages.show(dialog, null), { class: 'larger', 'aria-label': 'Larger picture', title: 'Larger picture' });
  larger.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7' })));
  const dialog = el('dialog', { class: 'camera has-picture', tabindex: '-1' },
    el('div', { class: 'camera-head' }, title, el('div', { class: 'actions' }, star, button('Share', () => hooks.share()), button('Close', () => dialog.close()))),
    el('div', { class: 'camera-frame' }, frame, larger), el('div', { class: 'camera-side' }, weather, time, caption, views, el('div', { class: 'foot' }, source, el('button', { type: 'button', class: 'link', onclick: () => { dialog.close(); hooks.showOnMap(shown); } }, 'Show on the map'))), others);
  hooks.pages.add(dialog, () => { stop(); request?.abort(); });

  let request = null;
  let history = {};
  let historyState = 'loading';
  let preset = null;
  let wanted = 0;
  let list = []; // the cameras one can step through
  let playing = 0; // counts up, so that an old run knows it is over
  let shown = null;
  let own = null; // the views of a city's camera, which has no history

  image.addEventListener('error', () => { caption.textContent = 'This image could not be loaded.'; });
  function turn(way) {
    const camera = besides(shown, list)[way];
    if (camera) open(camera, undefined, 0, list);
  }
  image.addEventListener('click', enlarge); // with a mouse
  let from = null;
  image.addEventListener('touchstart', ({ touches }) => { from = touches.length === 1 && !lens.isZoomed ? { x: touches[0].clientX, y: touches[0].clientY } : null; }, { passive: true });
  image.addEventListener('touchend', ({ changedTouches: [to] }) => {
    const [across, down] = from ? [to.clientX - from.x, to.clientY - from.y] : [0, 0];
    if (Math.abs(across) > SWIPE && Math.abs(across) > 2 * Math.abs(down)) turn(across < 0 ? 'after' : 'before');
    from = null;
  });
  dialog.addEventListener('keydown', (event) => {
    if (['+', '-'].includes(event.key)) return lens.by(event.key === '+' ? 1.5 : 1 / 1.5);
    if (event.target === slider || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    turn(event.key === 'ArrowLeft' ? 'before' : 'after');
  });

  let runs = 0;
  /** Stops the playing. `keep`: on the picture it had come to, now in full. */
  function stop(keep = false) {
    if (!playing) return;
    playing = 0;
    play.textContent = '▶ Play the day';
    if (keep) showFrame();
  }
  async function start() {
    const mine = playing = ++runs;
    const frames = history[preset];
    play.textContent = '❚❚ Pause';
    // From where the slider is, or from the start when that is the end.
    for (let i = Number(slider.value) < frames.length - 1 ? Number(slider.value) : 0; i < frames.length; i += PLAY_EVERY) {
      const ahead = new Image();
      ahead.src = small(frames[i].url);
      const [loaded] = await Promise.all([ahead.decode().then(() => true, () => false), new Promise((done) => { setTimeout(done, PLAY_MS); })]);
      if (playing !== mine) return;
      slider.value = String(i);
      if (loaded) showFrame(true);
    }
    slider.value = slider.max;
    stop(true);
  }

  /** `quick`: a small picture, while the time is changing. */
  function showFrame(quick = false) {
    const frames = history[preset] || [];
    const frame = frames[Number(slider.value)];
    image.src = frame ? (quick ? small(frame.url) : frame.url) : cameraImage(preset);
    if (frame) caption.textContent = `${formatTime(frame.time)}${Number(slider.value) === frames.length - 1 ? ', the latest' : ''}`;
    else if (own) caption.textContent = `Latest image, from ${formatTime(own[preset].time)} or later. The city shares no earlier ones.`;
    else caption.textContent = { loading: 'Latest image. Loading earlier ones…', failed: 'Latest image. Earlier ones could not be loaded.', ready: 'Latest image. No earlier ones available.' }[historyState];
  }

  function selectView(id, at0 = 0) {
    stop();
    if (preset !== id) lens.whole();
    preset = id;
    for (const button of views.children) button.setAttribute('aria-pressed', String(button.dataset.preset === id));
    const count = (history[id] || []).length;
    time.hidden = count < 2;
    views.hidden = views.children.length < 2;
    slider.max = String(Math.max(0, count - 1));
    slider.value = slider.max;
    const at = at0 ? (history[id] || []).findIndex((frame) => Math.abs(new Date(frame.time) - at0) < 60000) : -1;
    if (at >= 0) slider.value = String(at);
    showFrame();
    if (at0 && at < 0 && historyState === 'ready') caption.textContent = `The shared picture is no longer kept. ${caption.textContent}`;
  }
  slider.addEventListener('input', () => { wanted = 0; stop(); showFrame(true); });
  slider.addEventListener('change', () => showFrame());

  /** What is being looked at, for a link: {preset, time}. No time means the latest picture. */
  function current() {
    const frames = history[preset] || [];
    return dialog.open ? { preset, time: Number(slider.value) < frames.length - 1 ? new Date(frames[Number(slider.value)].time).getTime() : 0 } : null;
  }

  function drawStrip(hadFocus) {
    const at = list.findIndex(({ id }) => id === shown.id);
    others.hidden = at < 0 || list.length < 2;
    if (others.hidden) return;
    others.replaceChildren(...around(list, at).map((camera) => el('button', { type: 'button', class: 'thumb', 'aria-pressed': String(camera.id === shown.id), 'data-camera': camera.id, onclick: () => open(camera, undefined, 0, list) },
      el('img', { src: cameraImage(camera.presets[0], true), alt: '', loading: 'lazy' }), el('span', {}, camera.name), el('span', { class: 'dim' }, hooks.short(camera)))));
    const mine = others.querySelector('[aria-pressed="true"]');
    if (hadFocus) mine.focus({ preventScroll: true });
    others.scrollLeft = mine.offsetLeft - (others.clientWidth - mine.offsetWidth) / 2;
  }

  /** `cameras`: the ones to step through, in their order. */
  async function open(camera, presetId = camera.presets[0], at = 0, cameras = []) {
    const hadFocus = others.contains(document.activeElement);
    [shown, list] = [camera, cameras];
    lens.whole();
    drawStar();
    weather.textContent = hooks.measured(camera);
    weather.hidden = !weather.textContent;
    wanted = at;
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    history = {};
    historyState = 'loading';
    own = camera.views || null;
    source.textContent = own ? 'Images: City of Oulu / Oulunliikenne, CC BY 4.0' : 'Images: Fintraffic / digitraffic.fi, CC BY 4.0';
    title.textContent = camera.name;
    image.alt = `Road camera ${camera.name}`;
    views.replaceChildren(...camera.presets.map((id, i) => el('button', { type: 'button', class: 'chip', 'data-preset': id, onclick: () => selectView(id) }, own?.[id].name || `View ${i + 1}`)));
    selectView(presetId);
    if (!dialog.open) { hooks.pages.show(dialog); dialog.focus({ preventScroll: true }); if (hooks.pages.isInside(dialog)) hooks.opened(); }
    drawStrip(hadFocus);
    if (own) return;

    // Both are extras: the latest image is already on screen when they fail.
    fetchCameraViews(camera.id, signal).then((names) => {
      if (signal.aborted) return;
      for (const button of views.children) if (names[button.dataset.preset]) button.textContent = names[button.dataset.preset];
    }).catch(() => {});
    try {
      const loaded = await fetchCameraHistory(camera.id, signal);
      if (signal.aborted) return;
      history = loaded;
      historyState = 'ready';
    } catch {
      if (signal.aborted) return;
      historyState = 'failed';
    }
    selectView(preset, wanted);
  }
  return { open, current };
}
