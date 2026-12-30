// The model of js/model.js in VR (a headset) and AR (on a table through a phone's camera).
import { el } from './util.js';

const TABLE = 0.6; // metres from the middle of the model to its side
const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);

/** What this device can do: 'immersive-vr', 'immersive-ar', both or none. */
export async function xrModes() {
  const modes = ['immersive-vr', 'immersive-ar'];
  if (!navigator.xr) return [];
  const works = await Promise.all(modes.map((mode) => navigator.xr.isSessionSupported(mode).catch(() => false)));
  return modes.filter((_, i) => works[i]);
}

/** Must be called right in a tap. made: from model.js. shine(): light after the model has moved. */
export async function startXr(mode, { made, overlay, shine, ended }) {
  const { T, renderer, world, camera, root, ground } = made;
  const inAr = mode === 'immersive-ar';
  overlay.hidden = !inAr;
  let session;
  try {
    session = await navigator.xr.requestSession(mode, inAr ? { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'local-floor'], domOverlay: { root: overlay } } : { optionalFeatures: ['local-floor'] });
  } catch (error) { overlay.hidden = true; throw error; }
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType(inAr ? 'local' : 'local-floor');
  try { await renderer.xr.setSession(session); } catch (error) { await session.end().catch(() => {}); overlay.hidden = true; throw error; }
  made.clear = inAr;

  const hands = [0, 1].map((i) => renderer.xr.getController(i));
  const extras = [...hands];
  const spin = new T.Matrix4();
  const ray = new T.Raycaster();
  let standing = false; // in the landscape instead of beside the model
  let finder = null; // looks for tables in AR
  let placed = !inAr;
  let since = null;
  let held = null;
  let [snap, before] = [0, 0];

  function onTable({ x = 0, y = 0.85, z = -0.95 } = {}) {
    standing = false;
    root.position.set(x, y, z);
    root.scale.setScalar(TABLE);
    root.quaternion.identity();
    root.visible = true;
    Object.assign(camera, { near: 0.05, far: 200 });
    shine();
  }
  /** The model as large as the real land, with this spot of it under the feet. */
  function standAt({ x, z }) {
    standing = true;
    const size = made.radius;
    // Heights are true here, however much the model stretches them.
    root.scale.set(size, size / made.stretch, size);
    root.quaternion.identity();
    root.position.set(-x * size, -made.heightOf(x, z) * size / made.stretch, -z * size);
    Object.assign(camera, { near: 0.2, far: size * 4 });
    shine();
  }
  function aimed(hand) {
    spin.identity().extractRotation(hand.matrixWorld);
    ray.ray.origin.setFromMatrixPosition(hand.matrixWorld);
    ray.ray.direction.set(0, 0, -1).applyMatrix4(spin);
    ray.far = Infinity;
    return ray.intersectObject(ground, false)[0];
  }

  // --- AR: find a table, tap to put the model there
  const ring = new T.Mesh(new T.RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff' }));
  ring.matrixAutoUpdate = false;
  ring.visible = false;
  const words = el('p', { role: 'status' });
  const say = (text) => { if (words.textContent !== text) words.textContent = text; };
  const scaleBy = (factor) => { root.scale.multiplyScalar(factor); shine(); };
  const turnBy = (angle) => { root.rotateY(angle); shine(); };
  const again = () => { placed = false; since = null; root.visible = false; };
  const front = () => {
    const eye = new T.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld);
    const ahead = new T.Vector3(0, 0, -1).transformDirection(renderer.xr.getCamera().matrixWorld).setY(0).normalize();
    put(eye.addScaledVector(ahead, 0.9).setY(eye.y - 0.45));
  };
  function put(spot) {
    const fresh = root.userData.size || 0.35;
    root.position.copy(spot);
    root.scale.setScalar(fresh);
    root.visible = placed = true;
    Object.assign(camera, { near: 0.05, far: 200 });
    ring.visible = false;
    shine();
  }
  const placing = el('div', { class: 'xr-buttons' }, button('Put it in front of me', front));
  const moving = el('div', { class: 'xr-buttons' }, button('Smaller', () => scaleBy(1 / 1.25)), button('Bigger', () => scaleBy(1.25)), button('Turn', () => turnBy(Math.PI / 8)), button('Move it', () => { root.userData.size = root.scale.x; again(); }));
  if (inAr) {
    overlay.replaceChildren(words, placing, moving, button('Leave AR', () => session.end(), { class: 'btn main' }));
    // A tap on a button is not a tap on the table.
    overlay.addEventListener('beforexrselect', stopTap);
    world.add(ring);
    extras.push(ring);
    again();
    (async () => {
      const eyes = await session.requestReferenceSpace('viewer');
      finder = await session.requestHitTestSource({ space: eyes });
    })().catch(() => say('This device does not find surfaces.'));
    // The device has lost its bearings, so the model is no longer where it was put.
    renderer.xr.getReferenceSpace()?.addEventListener('reset', again);
  } else onTable();
  function stopTap(event) { if (event.target.closest('button')) event.preventDefault(); }

  // --- VR: a sign with help, rays from the hands
  if (!inAr) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1024, 300];
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#14171d';
    pen.fillRect(0, 0, 1024, 300);
    pen.fillStyle = '#e8ecf3';
    pen.font = '700 44px system-ui, sans-serif';
    ['Trigger at the land: stand there', 'Trigger at the sky: back to the table', 'Side button: hold to move the model', 'Stick: turn, and make bigger or smaller'].forEach((line, i) => pen.fillText(line, 36, 66 + i * 64));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const help = new T.Mesh(new T.PlaneGeometry(0.9, 0.264), new T.MeshBasicMaterial({ map, side: 2 }));
    help.position.set(0, 1.5, -1.7);
    world.add(help);
    extras.push(help);
    made.help = help;
  }
  hands.forEach((hand) => {
    world.add(hand);
    if (!inAr) hand.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(0, 0, -3)]), new T.LineBasicMaterial({ color: '#8bb8ff' })));
    hand.addEventListener('select', () => {
      if (inAr) { if (!placed && ring.visible) put(new T.Vector3().setFromMatrixPosition(ring.matrix)); return; }
      const hit = aimed(hand);
      if (hit) { const spot = root.worldToLocal(hit.point.clone()); standAt({ x: spot.x, z: spot.z }); } else if (standing) onTable();
    });
    hand.addEventListener('squeezestart', () => { if (!standing && placed) { held = hand; hand.attach(root); } });
    hand.addEventListener('squeezeend', () => { if (held === hand) { world.attach(root); held = null; shine(); } });
  });

  function sticks(ms) {
    const passed = Math.min(0.1, (ms - before) / 1000);
    before = ms;
    for (const { gamepad } of session.inputSources) {
      if (!gamepad || gamepad.axes.length < 4 || held) continue;
      const [x, y] = [gamepad.axes[2], gamepad.axes[3]];
      if (standing) {
        // In steps, which is easier on the stomach. Around the person, not around the model's middle.
        if (Math.abs(x) < 0.4) snap = Math.abs(x) < 0.2 ? 0 : snap;
        else if (!snap) {
          snap = 1;
          const angle = Math.sign(x) * Math.PI / 6;
          const eye = new T.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld).setY(0);
          root.position.sub(eye).applyAxisAngle(new T.Vector3(0, 1, 0), angle).add(eye);
          root.rotateY(angle);
          shine();
        }
      } else {
        if (Math.abs(x) > 0.2) root.rotateY(x * passed * 1.2);
        if (Math.abs(y) > 0.2) root.scale.setScalar(Math.min(4, Math.max(0.1, root.scale.x * (1 - y * passed))));
        if (Math.abs(x) > 0.2 || Math.abs(y) > 0.2) shine();
      }
    }
  }

  session.addEventListener('end', () => {
    finder?.cancel?.();
    if (held) world.attach(root);
    for (const extra of extras) {
      world.remove(extra);
      extra.traverse((part) => { part.geometry?.dispose(); part.material?.map?.dispose(); part.material?.dispose(); });
    }
    overlay.removeEventListener('beforexrselect', stopTap);
    overlay.replaceChildren();
    overlay.hidden = true;
    renderer.xr.enabled = false;
    ended();
  }, { once: true });

  return {
    end: () => session.end().catch(() => {}),
    get standing() { return standing; },
    get placed() { return placed; },
    frame(ms, frame) {
      if (made.help) made.help.visible = !standing;
      if (!inAr) return sticks(ms);
      placing.hidden = placed;
      moving.hidden = !placed;
      if (placed) { say('Walk around it. Lean in to look closer.'); return sticks(ms); }
      since ??= ms;
      const pose = finder && frame?.getHitTestResults(finder)[0]?.getPose(renderer.xr.getReferenceSpace());
      ring.visible = Boolean(pose);
      if (pose) ring.matrix.fromArray(pose.transform.matrix);
      return say(pose ? 'Tap to put the model on the ring.' : ms - since > 9000 ? 'No surface found. Try a table with some pattern and more light, or put the model in front of you.' : 'Point at a table or the floor and move the phone slowly.');
    },
  };
}
