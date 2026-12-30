// "Look around": what is in which direction, over the camera's picture or over a drawn skyline.
// The picture and the movements of the device stay in the browser.
import { blend, bearingOf, project, slopeTo, spin, turnTo, vectorOf, viewTowards, watchMotion } from './heading.js';
import { declination } from './magnetism.js';
import { bearing } from './measure.js';
import { watchPosition } from './position.js';
import { sampleRoute } from './route.js';
import { sunPlace } from './sun.js';
import { direction, distance, el, formatDistance, store } from './util.js';

const RANGES = [1, 3, 10, 30];
const EYE = 1.6; // metres above the ground
const MOST = 60; // things whose height is looked up
const SHOWN = 18; // labels at once
const FAR = 20000;
const STEPS = [60, 150, 300, 500, 800, 1200, 1800, 2600, 3600, 5000, 7000, 10000, 14000, FAR];
const EVERY = 3; // degrees between the directions of the skyline
const LONG_SIDE = 63; // degrees that the camera of a usual phone sees along its long side
const PATH = 250; // metres of the route drawn on the ground
const rad = Math.PI / 180;

export const KINDS = { route: 'Route', place: 'Places', rescue: 'Help', alert: 'Dangers', camera: 'Cameras', person: 'Team', note: 'Notes', sky: 'Sun' };

const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);
/** The point this far away in this direction. */
export function pointTowards({ lat, lon }, angle, metres) {
  const north = metres * Math.cos(angle * rad) / 111320;
  return { lat: lat + north, lon: lon + metres * Math.sin(angle * rad) / (111320 * Math.cos((lat + north / 2) * rad)) };
}

/** How high the ground reaches in every direction: slopes[direction][step], each the highest up to that distance. */
export function skylineOf(own, heights) {
  return Array.from({ length: 360 / EVERY }, (_, i) => {
    let most = -90;
    return STEPS.map((metres, k) => { most = Math.max(most, slopeTo(metres, heights[i * STEPS.length + k] - own - EYE)); return most; });
  });
}
/** Whether hills nearer than the thing cover it. The ground right around it does not count. */
export function isHidden(skyline, angle, metres, slope) {
  if (!skyline) return false;
  const last = STEPS.findLastIndex((step) => step < metres * 0.85);
  return last >= 0 && skyline[Math.round(angle / EVERY) % skyline.length][last] > slope + 0.4;
}

/** "Turn right 95°", or nothing when it is about straight ahead. */
export function howToTurn(from, to) {
  const turn = Math.round(turnTo(from, to));
  if (Math.abs(turn) < 12) return 'Straight ahead';
  return Math.abs(turn) > 150 ? 'Behind you' : `Turn ${turn > 0 ? 'right' : 'left'} ${Math.abs(turn)}°`;
}

/**
 * hooks: things() -> [{id, kind, name, note, lat, lon, urgent}], route() -> points, area() -> {center, radius},
 * position() -> where the device is, when that is known already, heights(points) for a few points, ground(points) for many, directions(thing), show(thing).
 */
export function createLook(hooks) {
  let stop = null;
  let stream = null;
  let frame = 0;
  let refused = false; // the browser keeps the motion sensors to itself
  let sensors = false; // whether the device tells which way it looks
  let view = viewTowards(0, 0);
  let free = { bearing: 0, pitch: 0 }; // when it does not
  let nudge = 0; // how far somebody has turned the labels to fit what they see
  let place = null;
  let standing = null; // where the labels are seen from
  let own = null;
  let skyline = null;
  let list = [];
  let target = null;
  let picked = null;
  let round = 0;
  let endMotion = null;
  let listed = 0;
  const heights = new Map();
  const off = new Set(store.get('lookOff', []));
  let range = RANGES.includes(store.get('lookRange')) ? store.get('lookRange') : 3;

  const video = el('video', { playsinline: true, muted: true, 'aria-hidden': 'true' });
  video.muted = true;
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const labels = el('div', { class: 'look-labels' });
  const edge = el('button', { type: 'button', class: 'look-edge', onclick: () => pick(target) });
  const scene = el('div', { class: 'look-scene', tabindex: '0', role: 'group', 'aria-label': 'View. Arrow keys turn it. The list button gives the same as text.' }, video, canvas, labels, edge);
  const heading = el('b', { class: 'look-heading' });
  const state = el('p', { class: 'look-state', role: 'status' });
  const card = el('div', { class: 'look-card' });
  const rows = el('ul', { class: 'rows look-list', hidden: true });
  const chips = el('div', { class: 'look-chips', role: 'group', 'aria-label': 'What to show' });
  const cameraButton = button('Camera', () => (stream ? endCamera() : startCamera(true)), { 'aria-pressed': 'false' });
  const listButton = button('List', () => { rows.hidden = !rows.hidden; listButton.setAttribute('aria-pressed', String(!rows.hidden)); drawList(); }, { 'aria-pressed': 'false' });
  const choose = el('select', { 'aria-label': 'How far', onchange: () => { range = Number(choose.value); store.set('lookRange', range); gather(); } }, RANGES.map((km) => el('option', { value: km, selected: km === range }, `${km} km`)));
  const dialog = el('dialog', { class: 'look', 'aria-label': 'Look around' }, scene,
    el('div', { class: 'look-top' }, heading, cameraButton, listButton, button('Close', () => dialog.close())),
    rows, el('div', { class: 'look-bottom' }, card, state, el('div', { class: 'look-row' }, chips, choose)));
  document.body.append(dialog);

  // --- Where it is seen from, and what there is ---

  function settle() {
    const { center, radius } = hooks.area();
    const near = place && distance(place, center) < radius + range * 1000;
    const now = near ? place : center;
    if (!standing || distance(standing, now) > 25) {
      const far = !standing || distance(standing, now) > 200;
      standing = { lat: now.lat, lon: now.lon };
      if (far) { own = null; skyline = null; readGround(); }
      gather();
    }
    tell();
  }
  async function readGround() {
    const mine = ++round;
    const from = standing;
    const points = Array.from({ length: 360 / EVERY }, (_, i) => STEPS.map((metres) => pointTowards(from, i * EVERY, metres))).flat();
    try {
      const [height, ...rest] = await hooks.ground([from, ...points]);
      if (mine !== round || !dialog.open) return;
      own = height;
      skyline = skylineOf(own, rest);
      gather();
    } catch { /* Without heights everything is drawn at eye level. */ }
  }
  async function gather() {
    if (!standing || !dialog.open) return;
    const all = hooks.things();
    const near = (thing) => ({ ...thing, metres: distance(standing, thing), bearing: bearing(standing, thing) });
    if (target) target = { ...near(target), target: true };
    list = all.filter((thing) => !off.has(thing.kind)).map(near)
      .filter((thing) => thing.metres > 8 && thing.id !== target?.id && (thing.metres <= range * 1000 || (thing.urgent && thing.metres < 50000)))
      .sort((a, b) => Boolean(b.urgent) - Boolean(a.urgent) || a.metres - b.metres).slice(0, MOST);
    if (target) list.unshift(target);
    if (!off.has('sky')) {
      const sun = sunPlace(Date.now(), standing);
      if (sun.height > -1) list.push({ id: 'sun', kind: 'sky', name: 'Sun', bearing: sun.bearing, slope: sun.height, metres: null });
    }
    drawChips(all);
    raise();
    drawList();
    draw();
    const unknown = list.filter((thing) => thing.metres !== null && !heights.has(thing.id));
    if (own === null || !unknown.length) return;
    unknown.forEach((thing) => heights.set(thing.id, null)); // asked for once
    try {
      const found = await hooks.heights(unknown);
      unknown.forEach((thing, i) => heights.set(thing.id, found[i]));
      raise();
      drawList();
      draw();
    } catch { /* They stay at eye level. */ }
  }
  function raise() {
    for (const thing of list) {
      if (thing.metres === null) continue;
      const height = heights.get(thing.id);
      thing.slope = Number.isFinite(height) && own !== null ? slopeTo(thing.metres, height - own - EYE + 2) : 0;
      thing.hidden = Number.isFinite(height) && isHidden(skyline, thing.bearing, thing.metres, thing.slope);
    }
  }

  // --- Which way it looks ---

  function startSensors() {
    sensors = refused = false;
    endMotion = watchMotion((seen, north) => {
      if (!north) return;
      if (!sensors) { sensors = true; nudge = 0; tell(); }
      view = blend(view, seen, 0.25);
      schedule();
    }, () => { refused = true; tell(); });
  }
  async function startCamera(asked) {
    if (!navigator.mediaDevices?.getUserMedia) return asked && tell('This browser gives no camera picture.');
    try {
      const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!dialog.open) return void got.getTracks().forEach((track) => track.stop());
      stream = got;
      video.srcObject = got;
      await video.play().catch(() => {});
    } catch {
      if (asked) tell('The camera is not available. Allow it in the browser, or go on without it.');
    }
    cameraChanged();
    if (asked) store.set('lookCamera', Boolean(stream));
  }
  function endCamera(keep = false) {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    if (!keep) store.set('lookCamera', false);
    cameraChanged();
  }
  function cameraChanged() {
    scene.classList.toggle('live', Boolean(stream));
    cameraButton.setAttribute('aria-pressed', String(Boolean(stream)));
    schedule();
  }

  // --- Drawing ---

  /** The view with true north, and turned by hand. */
  function current() {
    if (!sensors) return viewTowards(free.bearing, free.pitch);
    const turn = nudge + (standing ? declination(standing) : 0);
    return Object.fromEntries(Object.entries({ right: view.right, up: view.up, ahead: view.ahead }).map(([key, v]) => [key, spin(v, turn)]));
  }
  function schedule() { if (!frame && dialog.open) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }

  function draw() {
    if (!dialog.open) return;
    const { clientWidth: width, clientHeight: height } = scene;
    if (!width) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
    // The camera's picture is cut to fill the screen, so its long side can be longer than the screen's.
    const [vw, vh] = stream && video.videoWidth ? [video.videoWidth, video.videoHeight] : [width, height];
    const long = Math.max(vw, vh) * Math.max(width / vw, height / vh);
    const size = { width, height, focal: long / 2 / Math.tan(LONG_SIDE / 2 * rad) };
    const seen = current();
    const facing = bearingOf(seen.ahead);
    const pen = canvas.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    const trace = (spots) => {
      let down = false;
      pen.beginPath();
      for (const [angle, slope] of spots) {
        const spot = project(seen, vectorOf(angle, slope), size);
        if (!spot || Math.abs(spot.x - width / 2) > width * 3) { down = false; continue; }
        pen[down ? 'lineTo' : 'moveTo'](spot.x, spot.y);
        down = true;
      }
    };
    // The skyline, starting behind the back so that the line is whole in front.
    const behind = Math.round((facing + 180) / EVERY);
    const rim = Array.from({ length: 360 / EVERY + 1 }, (_, i) => { const at = (behind + i) % (360 / EVERY); return [at * EVERY, skyline ? skyline[at].at(-1) : 0]; });
    trace(rim);
    pen.strokeStyle = stream ? 'rgba(255,255,255,.75)' : '#9db4c8';
    pen.lineWidth = stream ? 1.5 : 2;
    pen.stroke();
    if (!stream) {
      const ends = rim.map(([angle, slope]) => project(seen, vectorOf(angle, slope), size)).filter((spot) => spot && Math.abs(spot.x - width / 2) < width * 3);
      if (ends.length > 1) {
        pen.lineTo(ends.at(-1).x, height * 4);
        pen.lineTo(ends[0].x, height * 4);
        pen.fillStyle = '#24312a';
        pen.fill();
      }
    }
    // Directions on the horizon.
    pen.font = '700 13px system-ui, sans-serif';
    pen.textAlign = 'center';
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((name, i) => {
      const spot = project(seen, vectorOf(i * 45, 0), size);
      if (!spot) return;
      pen.lineWidth = 3;
      pen.strokeStyle = '#000';
      pen.strokeText(name, spot.x, spot.y + 22);
      pen.fillStyle = '#fff';
      pen.fillText(name, spot.x, spot.y + 22);
    });
    if (!off.has('route')) drawPath(pen, trace);

    // Labels, the most important first; each moves up until it is clear of the others.
    const taken = [];
    const parts = [];
    let left = 0;
    for (const thing of [...list].sort((a, b) => Boolean(b.target || b.id === picked?.id) - Boolean(a.target || a.id === picked?.id))) {
      const spot = project(seen, vectorOf(thing.bearing, thing.slope), size);
      if (!spot || spot.x < 0 || spot.x > width || spot.y < -200 || spot.y > height + 200) continue;
      const text = thing.name.length > 26 ? `${thing.name.slice(0, 25)}…` : thing.name;
      const wide = Math.max(text.length * 7 + 18, 84);
      const box = { x: Math.max(4, Math.min(width - wide - 4, spot.x - wide / 2)), y: Math.min(height - 190, Math.max(64, spot.y - 60)), wide };
      for (let tries = 0; tries < 9 && taken.some((other) => box.x < other.x + other.wide + 4 && other.x < box.x + box.wide + 4 && Math.abs(box.y - other.y) < 42); tries++) box.y -= 42;
      if (box.y < 58 || parts.length >= SHOWN) { left++; continue; }
      taken.push(box);
      pen.beginPath();
      pen.moveTo(spot.x, Math.max(spot.y, box.y + 38));
      pen.lineTo(Math.max(box.x + 6, Math.min(box.x + wide - 6, spot.x)), box.y + 38);
      pen.strokeStyle = thing.hidden ? 'rgba(255,255,255,.35)' : '#fff';
      pen.lineWidth = 1.5;
      pen.stroke();
      parts.push([thing, text, box]);
    }
    placeLabels(parts);
    const way = target && turnTo(facing, target.bearing);
    const outside = target && !parts.some(([thing]) => thing.id === target.id);
    edge.hidden = !outside;
    if (outside) {
      edge.textContent = `${way < 0 ? '← ' : ''}${howToTurn(facing, target.bearing)}: ${target.name}${way >= 0 ? ' →' : ''}`;
      edge.classList.toggle('left', way < 0);
    }
    const text = `${Math.round(facing) % 360}° ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(facing / 45) % 8]}`;
    if (heading.textContent !== text) heading.textContent = text;
    if (left && !state.textContent) state.textContent = `${left} more are too close together. Choose fewer kinds or a shorter distance.`;
    if (!rows.hidden && Date.now() - listed > 1000) drawList();
  }
  /** The next part of the route, as it lies on level ground in front of you. */
  function drawPath(pen, trace) {
    const points = hooks.route();
    if (points.length < 2 || !standing) return;
    const spots = sampleRoute(points, Math.min(600, Math.max(20, points.length * 4)));
    const nearest = spots.reduce((best, spot, i) => { const away = distance(standing, spot); return away < best.away ? { i, away } : best; }, { away: Infinity });
    if (nearest.away > PATH) return;
    const ahead = [];
    for (let i = nearest.i; i < spots.length && spots[i].at - spots[nearest.i].at < PATH; i++) {
      const away = distance(standing, spots[i]);
      if (away > 6) ahead.push([bearing(standing, spots[i]), -Math.atan2(EYE, away) / rad]);
    }
    trace(ahead);
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = 'rgba(0,0,0,.6)';
    pen.lineWidth = 13;
    pen.stroke();
    pen.strokeStyle = '#ff5fa2';
    pen.lineWidth = 8;
    pen.stroke();
  }
  // The same buttons are moved rather than made anew, so that a tap or the focus is never lost.
  const shown = new Map();
  function placeLabels(parts) {
    const now = new Set(parts.map(([thing]) => thing.id));
    for (const [id, node] of shown) if (!now.has(id)) { node.remove(); shown.delete(id); }
    for (const [thing, text, box] of parts) {
      let node = shown.get(thing.id);
      if (!node) {
        node = el('button', { type: 'button', tabindex: '-1', onclick: () => pick(list.find((other) => other.id === thing.id)) }, el('b'), el('span'));
        shown.set(thing.id, node);
        labels.append(node);
      }
      node.className = `look-label kind-${thing.kind}${thing.hidden ? ' covered' : ''}${thing.target ? ' target' : ''}${picked?.id === thing.id ? ' picked' : ''}`;
      if (node.firstChild.textContent !== text) node.firstChild.textContent = text;
      const away = thing.metres === null ? `${Math.round(thing.slope)}° up` : formatDistance(thing.metres);
      if (node.lastChild.textContent !== away) node.lastChild.textContent = away;
      node.style.width = `${box.wide}px`;
      node.style.transform = `translate(${box.x}px, ${box.y}px)`;
    }
  }
  function about(thing) {
    return [thing.note, thing.metres !== null && `${formatDistance(thing.metres)} to the ${direction(standing, thing)}`, thing.hidden && 'behind higher ground'].filter(Boolean).join(', ');
  }
  function pick(thing) {
    picked = thing && thing.id !== picked?.id ? thing : null;
    drawCard();
    schedule();
  }
  function drawCard() {
    card.replaceChildren(...(picked ? [
      el('b', {}, picked.name), el('span', {}, about(picked)),
      picked.metres !== null && el('div', { class: 'actions' },
        button('Directions', () => { const thing = picked; dialog.close(); hooks.directions(thing); }, { class: 'btn main' }),
        button('Show on the map', () => { const thing = picked; dialog.close(); hooks.show(thing); }),
        picked.id !== target?.id && button('Point the way', () => { target = { ...picked, target: true }; picked = null; drawCard(); gather(); }),
        button('Close', () => pick(null), { 'aria-label': 'Close these details' })),
    ].filter(Boolean) : []));
  }
  function drawList() {
    if (rows.hidden) return;
    listed = Date.now();
    const facing = bearingOf(current().ahead);
    const text = (thing) => `${howToTurn(facing, thing.bearing)}. ${thing.metres === null ? `${Math.round(thing.slope)}° up` : about(thing)}`;
    const names = [...rows.querySelectorAll('button')];
    if (names.length === list.length && names.length && names.every((node, i) => node.dataset.id === list[i].id)) return names.forEach((node, i) => { node.nextSibling.textContent = text(list[i]); });
    rows.replaceChildren(...(list.length ? list.map((thing) => el('li', {}, el('button', { type: 'button', class: 'link', 'data-id': thing.id, onclick: () => { if (!sensors) { free = { bearing: thing.bearing, pitch: 0 }; } picked = null; pick(thing); } }, thing.name), el('span', { class: 'dim' }, text(thing)))) : [el('li', {}, 'Nothing this near. Choose a longer distance.')]));
  }
  function drawChips(all) {
    const counts = new Set([...all.map((thing) => thing.kind), 'sky', ...(hooks.route().length > 1 ? ['route'] : [])]);
    const kinds = Object.keys(KINDS).filter((kind) => counts.has(kind));
    if (chips.dataset.kinds === kinds.join()) return;
    chips.dataset.kinds = kinds.join();
    chips.replaceChildren(...kinds.map((kind) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(!off.has(kind)), onclick(event) {
      off[off.has(kind) ? 'delete' : 'add'](kind);
      store.set('lookOff', [...off]);
      event.currentTarget.setAttribute('aria-pressed', String(!off.has(kind)));
      gather();
    } }, KINDS[kind])));
  }
  function tell(problem) {
    const { center, radius } = hooks.area();
    state.textContent = problem || [
      place && distance(place, center) >= radius + range * 1000 ? `You are ${formatDistance(distance(place, center))} from this area, so this is the view from its centre.` : !place && 'This is the view from the centre of the area.',
      sensors ? 'Drag sideways if the labels are beside their places.' : refused && matchMedia('(pointer: coarse)').matches ? 'The browser did not allow the motion sensors, so drag to look around.' : 'Drag or use the arrow keys to look around.',
    ].filter(Boolean).join(' ');
  }

  function turn(right, up) {
    if (sensors) nudge += right;
    else free = { bearing: (free.bearing + right + 360) % 360, pitch: Math.max(-60, Math.min(60, free.pitch + up)) };
    schedule();
  }
  let grip = null;
  scene.addEventListener('pointerdown', (event) => { grip = { x: event.clientX, y: event.clientY }; });
  scene.addEventListener('pointermove', (event) => {
    if (!grip || !event.buttons) return;
    const each = LONG_SIDE / Math.max(scene.clientWidth, scene.clientHeight);
    turn((grip.x - event.clientX) * each, (event.clientY - grip.y) * each);
    grip = { x: event.clientX, y: event.clientY };
  });
  scene.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[event.key];
    if (!step) return;
    event.preventDefault();
    turn(...step);
  });
  new ResizeObserver(schedule).observe(scene);
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) endCamera(true); });
  dialog.addEventListener('close', () => {
    stop?.();
    stop = null;
    endCamera(true);
    endMotion?.();
    cancelAnimationFrame(frame);
    frame = 0;
    round++;
    [standing, target, picked, place] = [null, null, null, null];
    labels.replaceChildren();
    shown.clear();
    drawCard();
  });

  return {
    get open() { return dialog.open; },
    /** Must be called right after a tap, or a phone from Apple will not ask for the sensors. `thing`: what to point at, `from`: where the device is, if known. */
    start(thing = null, from = null) {
      if (dialog.open) return;
      target = thing && { ...thing, target: true };
      heights.clear();
      free = { bearing: thing ? bearing(hooks.area().center, thing) : 0, pitch: 0 };
      nudge = 0;
      dialog.showModal();
      const phone = matchMedia('(pointer: coarse)').matches;
      startSensors();
      if (phone && store.get('lookCamera', true)) startCamera(false);
      place = from || hooks.position();
      settle();
      stop = watchPosition({ place(now) { place = now; settle(); }, failed() { tell(); } });
      scene.focus();
    },
    /** New data arrived. */
    refresh() { if (dialog.open) gather(); },
  };
}
