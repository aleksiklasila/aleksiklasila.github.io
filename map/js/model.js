// The 3D view: the area as a model of its ground with a map on it, the route, pins, the sun and its shadows.
// VR and AR use the same model, see model-xr.js. three.js is only loaded when somebody opens this.
import { BASEMAPS } from './config.js';
import { startXr, xrModes } from './model-xr.js';
import { frameOf, gridOf, heightAt, lightFrom, picturesFor, rampColor, stretchFor } from './relief.js';
import { routeLength, sampleRoute } from './route.js';
import { sunPlace } from './sun.js';
import { el, formatDistance, store } from './util.js';

const PICTURES = 100;
const LIFT = 0.004; // of the route above the ground, in the model
const COLORS = { route: '#ff5fa2', place: '#8bb8ff', rescue: '#6ee7a0', alert: '#fb923c', camera: '#c6a6ff', person: '#facc15', note: '#facc15', end: '#ff5fa2' };
/** What gets its name written; the rest are dots that tell it when tapped. */
const NAMED = ['end', 'alert', 'person', 'note'];
const MOST = 80;
const HEIGHTS = 'heights';
const REACH = 26; // points of the route that the flight looks ahead, about an eighth of the radius
const TERRAIN_BY = 'heights: <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a>';

const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);
const picture = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('a map picture did not load'));
  image.src = url;
});

/**
 * hooks: area() -> {center, radius, name}, base() -> key of the map mode, bases() -> keys that work, key() -> for the Finnish maps,
 * paint(canvas, tile) for saved areas, heights(points), route() -> points, things() -> as for "Look around", directions(thing), show(thing)
 */
export function createModel(hooks) {
  let T = null; // three.js
  let stage = null; // everything that belongs to the open view
  let request = null;
  let xr = null;
  let flight = null;
  let sunny = false;

  const scene = el('div', { class: 'model-scene', tabindex: '0', role: 'application', 'aria-label': '3D model. Arrow keys turn it, plus and minus zoom.' });
  const state = el('p', { class: 'model-state', role: 'status' });
  const card = el('div', { class: 'look-card' });
  const credit = el('p', { class: 'model-credit' });
  const skin = el('select', { onchange: () => { store.set('modelSkin', skin.value); if (stage) dress(stage); } });
  const stretch = el('select', { onchange: () => { if (stage) { stage.stretch = Number(stretch.value); raise(stage); } } }, [1, 2, 3, 5].map((n) => el('option', { value: n }, n === 1 ? 'True' : `${n} ×`)));
  const light = button('Sun and shadows', () => { sunny = !sunny; sunRow.hidden = !sunny; light.setAttribute('aria-pressed', String(sunny)); if (stage) shine(stage); }, { 'aria-pressed': 'false' });
  const day = el('input', { type: 'date', 'aria-label': 'Day', oninput: () => stage && shine(stage) });
  const time = el('input', { type: 'range', min: 0, max: 1435, step: 5, 'aria-label': 'Time of day', oninput: () => stage && shine(stage) });
  const sunText = el('span', { class: 'model-sun' });
  const sunRow = el('div', { class: 'model-row', hidden: true }, day, time, sunText);
  const pins = button('Places', () => { store.set('modelPins', !store.get('modelPins', true)); if (stage) pin(stage); }, { 'aria-pressed': String(store.get('modelPins', true)) });
  const fly = button('Fly along the route', () => (flight ? land() : takeOff()));
  const xrButtons = el('span', { class: 'model-xr' });
  const xrHint = el('p', { class: 'hint' });
  const north = button('North up', () => stage && look(stage));
  const above = button('From above', () => stage && look(stage, true));
  const controls = el('div', { class: 'model-bottom' }, card, state, sunRow,
    el('div', { class: 'model-row' }, el('label', {}, 'Map ', skin), el('label', {}, 'Heights ', stretch), pins, light, fly, north, above, xrButtons), xrHint, credit);
  // In AR only this stays over the camera's picture.
  const overlay = el('div', { class: 'xr-overlay', hidden: true });
  const dialog = el('dialog', { class: 'look model', 'aria-label': '3D view' }, scene,
    el('div', { class: 'look-top' }, el('b', { class: 'look-heading' }, '3D view'), button('Close', () => dialog.close())), controls, overlay);
  document.body.append(dialog);

  // --- Building it

  async function build(mine) {
    const { center, radius } = hooks.area();
    const count = matchMedia('(pointer: coarse)').matches ? 225 : 321;
    const frame = frameOf(center, radius);
    const [heights] = await Promise.all([hooks.heights(gridOf(frame, count), mine.signal), T || import('../vendor/three/three.min.js').then((module) => { T = module; })]);
    if (mine.signal.aborted) return;
    const known = heights.map((h) => (Number.isFinite(h) ? h : 0));
    const range = stretchFor(known, radius);
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { throw new Error('this browser or device cannot draw in 3D'); }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.shadowMap.type = T.PCFShadowMap;
    const world = new T.Scene();
    const camera = new T.PerspectiveCamera(45, 1, 0.005, 40);
    const root = new T.Group(); // moved, turned and sized as one in VR and AR
    const sky = new T.HemisphereLight('#ffffff', '#8f9bab', 1.6);
    const sun = new T.DirectionalLight('#fff4dd', 2);
    sun.shadow.mapSize.set(2048, 2048);
    world.add(root, sky, sun, sun.target);
    const geometry = new T.BufferGeometry();
    const position = new Float32Array(count * count * 3);
    for (let i = 0; i < count * count; i++) position.set([(i % count) / (count - 1) * 2 - 1, 0, Math.floor(i / count) / (count - 1) * 2 - 1], i * 3);
    const index = new Uint32Array((count - 1) ** 2 * 6);
    let k = 0;
    for (let row = 0; row < count - 1; row++) for (let i = row * count; i < row * count + count - 1; i++) { index.set([i, i + count, i + 1, i + 1, i + count, i + count + 1], k); k += 6; }
    geometry.setAttribute('position', new T.BufferAttribute(position, 3));
    geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * count * 2), 2));
    geometry.setIndex(new T.BufferAttribute(index, 1));
    const ground = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: '#ffffff' }));
    ground.castShadow = ground.receiveShadow = true;
    // Walls around it, down to under the lowest point.
    const edge = [...Array.from({ length: count }, (_, i) => i), ...Array.from({ length: count - 1 }, (_, i) => (i + 2) * count - 1), ...Array.from({ length: count - 1 }, (_, i) => count * count - 2 - i), ...Array.from({ length: count - 1 }, (_, i) => (count - 2 - i) * count)];
    const wall = new T.BufferGeometry();
    wall.setAttribute('position', new T.BufferAttribute(new Float32Array(edge.length * 6), 3));
    wall.setIndex(edge.slice(1).flatMap((_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]));
    root.add(ground, new T.Mesh(wall, new T.MeshBasicMaterial({ color: '#3a4353', side: 2 })));
    const orbit = new T.OrbitControls(camera, renderer.domElement);
    Object.assign(orbit, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: Math.PI * 0.495, minDistance: 0.05, maxDistance: 8 });
    const made = { T, renderer, world, camera, root, sun, sky, ground, wall, edge, orbit, frame, count, heights: known, ...range, center, radius, things: new T.Group(), pins: [], line: null, dirty: true };
    root.add(made.things);
    orbit.addEventListener('change', () => { made.dirty = true; });
    made.heightOf = (x, z) => (heightAt(made.heights, count, x, z) - made.low) * made.stretch / radius;
    stage = made;
    stretch.value = String(made.stretch);
    scene.replaceChildren(renderer.domElement);
    size();
    raise(made);
    look(made);
    shine(made);
    renderer.setAnimationLoop((ms, xrFrame) => tick(made, ms, xrFrame));
    await dress(made);
  }

  /** Puts the heights into the shapes, and everything that stands on the ground back onto it. */
  function raise(made) {
    const { ground, wall, edge, count, heights, low, radius } = made;
    const spots = ground.geometry.attributes.position;
    for (let i = 0; i < heights.length; i++) spots.setY(i, (heights[i] - low) * made.stretch / radius);
    spots.needsUpdate = true;
    ground.geometry.computeVertexNormals();
    ground.geometry.computeBoundingSphere();
    const sides = wall.attributes.position;
    edge.forEach((at, i) => {
      sides.setXYZ(i * 2, spots.getX(at), spots.getY(at), spots.getZ(at));
      sides.setXYZ(i * 2 + 1, spots.getX(at), -0.04, spots.getZ(at));
    });
    sides.needsUpdate = true;
    wall.computeBoundingSphere();
    drawRoute(made);
    pin(made);
    shine(made);
  }

  /** Puts the chosen map on the ground. */
  async function dress(made) {
    const key = skin.value;
    const turn = made.turn = (made.turn || 0) + 1;
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d');
    const base = BASEMAPS[key];
    let spot;
    if (base) {
      const grid = picturesFor(made.frame.box, PICTURES, base.maxNativeZoom || 16);
      state.textContent = 'Loading the map…';
      [canvas.width, canvas.height] = [grid.columns * 256, grid.rows * 256];
      let missing = 0;
      await Promise.all(grid.list.map(async ({ x, y, column, row }) => {
        try {
          let part;
          if (base.saved) { part = document.createElement('canvas'); await hooks.paint(part, { x, y, z: grid.z }); }
          else part = await picture(base.url.replace('{s}', 'a').replace('{z}', grid.z).replace('{x}', x).replace('{y}', y).replace('{key}', encodeURIComponent(hooks.key())));
          pen.drawImage(part, column * 256, row * 256, 256, 256);
        } catch { missing++; }
      }));
      if (stage !== made || turn !== made.turn) return;
      if (missing === grid.list.length) {
        skin.value = HEIGHTS;
        await dress(made);
        tell(`The map “${base.label}” does not load here, so the colours show heights.`);
        return;
      }
      spot = grid.spot;
    } else {
      // One pixel for each point of the grid.
      canvas.width = canvas.height = made.count;
      const pixels = pen.createImageData(made.count, made.count);
      made.heights.forEach((h, i) => pixels.data.set([...rampColor((h - made.low) / Math.max(1, made.high - made.low)), 255], i * 4));
      pen.putImageData(pixels, 0, 0);
    }
    const uv = made.ground.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const [x, z] = [made.ground.geometry.attributes.position.getX(i), made.ground.geometry.attributes.position.getZ(i)];
      const { u, v } = spot ? spot(made.frame.point(x, z)) : { u: (x + 1) / 2, v: (z + 1) / 2 };
      uv.setXY(i, u, 1 - v);
    }
    uv.needsUpdate = true;
    const texture = new made.T.CanvasTexture(canvas);
    texture.colorSpace = made.T.SRGBColorSpace;
    texture.anisotropy = Math.min(8, made.renderer.capabilities.getMaxAnisotropy());
    made.ground.material.map?.dispose();
    made.ground.material.map = texture;
    made.ground.material.needsUpdate = true;
    // Only the page's own words from config.js.
    credit.innerHTML = [base?.attribution, TERRAIN_BY].filter(Boolean).join(' | ');
    made.dirty = true;
    tell(base ? '' : `From ${Math.round(made.low)} m (green) to ${Math.round(made.high)} m (white).`);
  }

  function clear(made, group) {
    for (const child of [...group.children]) {
      group.remove(child);
      child.geometry?.dispose();
      child.material?.map?.dispose();
      child.material?.dispose();
    }
  }
  function drawRoute(made) {
    if (made.line) { made.root.remove(made.line); clear(made, made.line); made.line = null; }
    const points = hooks.route();
    const inside = points.length > 1 ? sampleRoute(points, Math.min(1500, Math.max(60, Math.round(routeLength(points) / made.radius * 220)))).map((point) => ({ ...made.frame.place(point), at: point.at })).filter(({ x, z }) => Math.abs(x) < 1 && Math.abs(z) < 1) : [];
    made.way = inside.map(({ x, z, at }) => ({ at, spot: new made.T.Vector3(x, made.heightOf(x, z) + LIFT, z) }));
    fly.hidden = made.way.length < 2;
    if (made.way.length < 2) return;
    const spots = made.way.map(({ spot }) => spot);
    const curve = new made.T.CatmullRomCurve3(spots, false, 'centripetal');
    // A wide one to be seen from far away, and a narrow one for close by.
    made.line = new made.T.Group();
    for (const width of [0.0045, 0.0013]) made.line.add(new made.T.Mesh(new made.T.TubeGeometry(curve, Math.min(3000, spots.length * 2), width, 6), new made.T.MeshBasicMaterial({ color: COLORS.route })));
    made.root.add(made.line);
  }

  // --- Pins

  function sign(made, thing, named) {
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d');
    const text = thing.name.length > 28 ? `${thing.name.slice(0, 27)}…` : thing.name;
    const font = '700 34px system-ui, sans-serif';
    pen.font = font;
    [canvas.width, canvas.height] = named ? [Math.ceil(pen.measureText(text).width) + 40, 60] : [48, 48];
    pen.font = font;
    pen.fillStyle = named ? 'rgba(14,16,20,.9)' : COLORS[thing.kind];
    if (named) {
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.fillStyle = COLORS[thing.kind];
      pen.fillRect(0, 0, 12, canvas.height);
      pen.fillStyle = '#fff';
      pen.textBaseline = 'middle';
      pen.fillText(text, 26, 31);
    } else {
      pen.beginPath();
      pen.arc(24, 24, 19, 0, Math.PI * 2);
      pen.fill();
      pen.lineWidth = 5;
      pen.strokeStyle = '#14171d';
      pen.stroke();
    }
    const map = new made.T.CanvasTexture(canvas);
    map.colorSpace = made.T.SRGBColorSpace;
    const node = new made.T.Sprite(new made.T.SpriteMaterial({ map, depthTest: !named, transparent: true }));
    node.userData = { thing, wide: canvas.width / canvas.height, tall: named ? 0.032 : 0.015 };
    node.center.set(0.5, 0);
    if (named) node.renderOrder = 2;
    return node;
  }
  function pin(made) {
    clear(made, made.things);
    const points = hooks.route();
    const ends = points.length > 1 ? [{ ...points[0], id: 'start', kind: 'end', name: 'Start' }, { ...points.at(-1), id: 'goal', kind: 'end', name: 'End' }] : [];
    const { name } = hooks.area();
    const wanted = store.get('modelPins', true);
    pins.setAttribute('aria-pressed', String(wanted));
    const all = [...ends, ...hooks.things().filter(({ kind }) => wanted || NAMED.includes(kind)), ...(points.length > 1 ? [] : [{ ...made.center, id: 'centre', kind: 'end', name: name || 'Centre of the area' }])];
    const inside = all.map((thing) => ({ thing, ...made.frame.place(thing) })).filter(({ x, z }) => Math.abs(x) < 1 && Math.abs(z) < 1)
      .sort((a, b) => NAMED.includes(b.thing.kind) - NAMED.includes(a.thing.kind) || Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, MOST);
    const stems = [];
    made.pins = inside.map(({ thing, x, z }) => {
      const named = NAMED.includes(thing.kind);
      const node = sign(made, thing, named);
      const y = made.heightOf(x, z);
      const top = y + (named ? 0.07 : 0.02);
      node.position.set(x, top, z);
      stems.push(x, y, z, x, top, z);
      made.things.add(node);
      return node;
    });
    const line = new made.T.BufferGeometry();
    line.setAttribute('position', new made.T.BufferAttribute(new Float32Array(stems), 3));
    made.things.add(new made.T.LineSegments(line, new made.T.LineBasicMaterial({ color: '#dfe5ee' })));
    made.dirty = true;
  }
  /** Signs stay the same size to the eye, near and far. */
  function sizeSigns(made, camera, near) {
    made.line?.children.forEach((line, i) => { line.visible = (i === 1) === near; });
    const [eye, spot] = made.vectors ||= [new made.T.Vector3(), new made.T.Vector3()];
    eye.setFromMatrixPosition(camera.matrixWorld);
    for (const node of made.pins) {
      const away = eye.distanceTo(node.getWorldPosition(spot));
      const { tall, wide } = node.userData;
      const share = away * (made.renderer.xr.isPresenting ? 0.8 : Math.min(1, 0.45 + made.camera.aspect * 0.5));
      node.scale.set(tall * wide * share / made.root.scale.x, tall * share / made.root.scale.y, 1);
    }
  }
  function drawCard(thing) {
    card.replaceChildren(...(thing ? [
      el('b', {}, thing.name), thing.note && el('span', {}, thing.note),
      el('div', { class: 'actions' },
        thing.kind !== 'end' && button('Directions', () => { dialog.close(); hooks.directions(thing); }, { class: 'btn main' }),
        button('Show on the map', () => { dialog.close(); hooks.show(thing); }),
        button('Close', () => drawCard(null), { 'aria-label': 'Close these details' })),
    ].filter(Boolean) : []));
  }

  // --- Light

  function shine(made) {
    const { sun, sky, renderer, root } = made;
    const when = new Date(`${day.value}T00:00`);
    when.setMinutes(time.valueAsNumber);
    const place = sunPlace(when.getTime() || Date.now(), made.center);
    const up = sunny && place.height > 0;
    const [x, y, z] = sunny ? lightFrom({ ...place, height: Math.max(place.height, 0.3) }, made.stretch) : lightFrom({ bearing: 315, height: 45 }, 1);
    const far = 3 * root.scale.x;
    const away = new made.T.Vector3(x, y, z).applyQuaternion(root.quaternion).multiplyScalar(far);
    root.getWorldPosition(sun.target.position);
    sun.position.copy(sun.target.position).add(away);
    sun.intensity = sunny ? (up ? 3 : 0) : 2;
    sky.intensity = sunny ? (up ? 1 : place.height > -6 ? 0.7 : 0.4) : 1.6;
    if (renderer.shadowMap.enabled !== up) { renderer.shadowMap.enabled = sun.castShadow = up; made.ground.material.needsUpdate = true; }
    Object.assign(sun.shadow.camera, { left: -far / 2, right: far / 2, top: far / 2, bottom: -far / 2, near: far / 100, far: far * 2 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.006 * root.scale.x;
    made.world.background = made.clear ? null : new made.T.Color(sunny && !up ? '#0d1420' : '#26384d');
    if (sunny) {
      const clock = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
      sunText.textContent = `${clock}, ${up ? `sun ${Math.round(place.height)}° up` : 'the sun is down'}`;
      if (!flight) tell(up ? 'Shadows of the ground only, not of trees or buildings.' : '');
    }
    made.dirty = true;
  }

  // --- Moving

  function tell(text) { state.textContent = text; }
  function size() {
    if (!stage || stage.renderer.xr.isPresenting) return;
    const { clientWidth: width, clientHeight: height } = scene;
    if (!width) return;
    stage.renderer.setSize(width, height, false);
    stage.camera.aspect = width / height;
    stage.camera.updateProjectionMatrix();
    stage.dirty = true;
  }
  new ResizeObserver(size).observe(scene);
  function look(made, straight = false) {
    land();
    const tall = Math.max(1, 0.95 / made.camera.aspect);
    made.orbit.target.set(0, made.heightOf(0, 0) * 0.5, 0.08);
    made.camera.position.set(0, straight ? 2.7 * tall : 1.35 * tall, straight ? 0.09 : 2.05 * tall);
    made.orbit.update();
    made.dirty = true;
  }
  function takeOff() {
    if (!stage || stage.way.length < 2) return;
    const total = stage.way.length;
    flight = { from: performance.now(), ms: Math.min(90000, Math.max(20000, total * 60)), told: 0 };
    stage.orbit.enabled = false;
    fly.textContent = 'Stop flying';
  }
  function land() {
    if (!flight) return;
    flight = null;
    fly.textContent = 'Fly along the route';
    if (!stage) return;
    stage.orbit.enabled = true;
    tell('');
  }
  function glide(made, ms) {
    const share = (performance.now() - flight.from) / flight.ms;
    if (share >= 1) { land(); return; }
    const at = share * (made.way.length - 1);
    const spotAt = (i) => { const j = Math.min(made.way.length - 1, Math.max(0, i)); const k = Math.floor(j); return made.way[k].spot.clone().lerp(made.way[Math.min(made.way.length - 1, k + 1)].spot, j - k); };
    const here = spotAt(at);
    const to = spotAt(at + REACH * 0.6);
    const back = here.clone().sub(spotAt(at + REACH)).setY(0);
    if (back.lengthSq() < 1e-8) back.copy(flight.back || here.clone().set(0, 0, 1));
    back.normalize();
    // Turns slowly, so that bends do not throw the view around.
    flight.back = flight.back ? flight.back.lerp(back, 0.03).normalize() : back;
    const eye = here.clone().addScaledVector(flight.back, 0.16);
    eye.y = Math.max(here.y + 0.08, made.heightOf(Math.max(-1, Math.min(1, eye.x)), Math.max(-1, Math.min(1, eye.z))) + 0.05);
    made.camera.position.copy(flight.eye ? flight.eye.lerp(eye, 0.08) : (flight.eye = eye));
    flight.to = flight.to ? flight.to.lerp(to, 0.08) : to;
    made.camera.lookAt(flight.to);
    made.orbit.target.copy(flight.to);
    if (ms - flight.told > 250) { flight.told = ms; tell(`${formatDistance(made.way[Math.floor(at)].at)} from the start, ${Math.round(here.y / made.stretch * made.radius + made.low)} m above the sea`); }
    made.dirty = true;
  }
  function tick(made, ms, xrFrame) {
    if (stage !== made) return;
    if (made.renderer.xr.isPresenting) {
      xr?.frame(ms, xrFrame);
      sizeSigns(made, made.renderer.xr.getCamera(), xr?.standing);
      made.renderer.render(made.world, made.camera);
      return;
    }
    if (flight) glide(made, ms); else made.orbit.update();
    if (!made.dirty) return;
    made.dirty = false;
    made.camera.updateMatrixWorld();
    sizeSigns(made, made.camera, made.camera.position.distanceTo(made.orbit.target) < 0.7);
    made.renderer.render(made.world, made.camera);
  }
  let pressed = null;
  scene.addEventListener('pointerdown', (event) => { pressed = { x: event.clientX, y: event.clientY }; if (flight) land(); });
  scene.addEventListener('pointerup', (event) => {
    if (!stage || !pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 6) return;
    const { left, top, width, height } = scene.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2), stage.camera);
    drawCard(ray.intersectObjects(stage.pins, false)[0]?.object.userData.thing || null);
  });
  scene.addEventListener('keydown', (event) => {
    if (!stage) return;
    const { camera, orbit } = stage;
    const arm = camera.position.clone().sub(orbit.target);
    const round = new T.Vector3(0, 1, 0);
    const step = { ArrowLeft: -0.12, ArrowRight: 0.12 }[event.key];
    if (step) arm.applyAxisAngle(round, step);
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const side = arm.clone().cross(round).normalize();
      const now = Math.acos(arm.y / arm.length());
      arm.applyAxisAngle(side, Math.min(1.5, Math.max(0.05, now + (event.key === 'ArrowUp' ? -0.1 : 0.1))) - now > 0 ? -0.1 : 0.1);
    } else if (event.key === '+' || event.key === '=') arm.multiplyScalar(0.85);
    else if (event.key === '-') arm.multiplyScalar(1 / 0.85);
    else return;
    event.preventDefault();
    land();
    camera.position.copy(orbit.target).add(arm);
    orbit.update();
    stage.dirty = true;
  });

  // --- VR and AR

  async function offerXr() {
    const modes = await xrModes();
    xrButtons.replaceChildren(...modes.map((mode) => button(mode === 'immersive-vr' ? 'VR' : 'AR: on a table', () => enter(mode), { class: 'btn main' })));
    xrHint.textContent = modes.length ? '' : 'VR and AR need a headset’s browser, or Chrome on an Android phone with AR.';
    xrHint.hidden = modes.length > 0;
  }
  async function enter(mode) {
    if (!stage || xr) return;
    const made = stage;
    land();
    drawCard(null);
    try {
      // Called right in the tap, as browsers demand.
      xr = await startXr(mode, { made, overlay, shine: () => shine(made), ended() {
        xr = null;
        made.clear = false;
        made.root.position.set(0, 0, 0);
        made.root.quaternion.identity();
        made.root.scale.set(1, 1, 1);
        made.root.visible = true;
        Object.assign(made.camera, { near: 0.005, far: 40, fov: 45 });
        size();
        shine(made);
        look(made);
      } });
    } catch (error) {
      xr = null;
      tell(`${mode === 'immersive-vr' ? 'VR' : 'AR'} did not start: ${error.name === 'NotAllowedError' ? 'it was not allowed' : error.message}.`);
    }
  }

  dialog.addEventListener('close', () => {
    request?.abort();
    land();
    xr?.end();
    const made = stage;
    stage = null;
    if (!made) return;
    made.renderer.setAnimationLoop(null);
    clear(made, made.things);
    clear(made, made.root);
    made.orbit.dispose();
    made.renderer.dispose();
    made.renderer.forceContextLoss();
    scene.replaceChildren();
    drawCard(null);
  });

  return {
    get open() { return dialog.open; },
    async start({ flying = false } = {}) {
      if (dialog.open) return;
      const mine = request = new AbortController();
      const now = new Date();
      day.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      time.value = now.getHours() * 60 + now.getMinutes();
      const bases = hooks.bases().filter((key) => key !== 'dark');
      const wanted = [store.get('modelSkin'), hooks.base()].find((key) => key === HEIGHTS || bases.includes(key)) || 'osm';
      skin.replaceChildren(...[...bases.map((key) => [key, BASEMAPS[key].label]), [HEIGHTS, 'Colours of heights']].map(([key, label]) => el('option', { value: key, selected: key === wanted }, label)));
      dialog.showModal();
      fly.hidden = true;
      tell('Loading the ground…');
      offerXr();
      try {
        await build(mine);
        if (flying && stage) takeOff();
      } catch (error) {
        if (!mine.signal.aborted) tell(`The 3D view did not open: ${error.message}.`);
      }
    },
    /** Something on the map has changed. */
    refresh() { if (stage && !flight && !xr) { drawRoute(stage); pin(stage); } },
  };
}
