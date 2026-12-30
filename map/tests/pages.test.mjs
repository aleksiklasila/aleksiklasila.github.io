import assert from 'node:assert/strict';
import test from 'node:test';
import { createPages } from '../js/pages.js';

/** Just enough of a <dialog>. Its close event comes later, as in a browser. */
class Dialog extends EventTarget {
  open = false;
  modal = false;
  parentElement = null;
  show() { this.open = true; this.modal = false; }
  showModal() { this.open = true; this.modal = true; }
  close() { if (this.open) { this.open = false; queueMicrotask(() => this.dispatchEvent(new Event('close'))); } }
}
const place = () => ({ append(dialog) { dialog.parentElement = this; } });
const later = () => new Promise((done) => { setTimeout(done); });

test('a window opens in the panel, or by itself where there is no room', async () => {
  const [page, panel] = [place(), place()];
  let room = true;
  const pages = createPages({ home: () => (room ? panel : null), changed() {} }, page);
  const share = new Dialog();
  pages.add(share);
  pages.show(share);
  assert.ok(pages.isInside(share) && !share.modal && share.parentElement === panel);
  share.close();
  await later();
  assert.equal(pages.inPage, false);
  room = false;
  pages.show(share);
  assert.ok(share.modal && share.parentElement === page && !pages.inPage);
});

test('moving a window does not end what it does, closing it does', async () => {
  const [page, panel] = [place(), place()];
  let [gone, moved] = [0, 0];
  const pages = createPages({ home: () => panel, changed() {} }, page);
  const tools = new Dialog();
  pages.add(tools, () => { gone += 1; });
  tools.addEventListener('moved', () => { moved += 1; });
  pages.show(tools);
  pages.show(tools, null);
  await later();
  assert.deepEqual([gone, moved, tools.open, tools.modal], [0, 1, true, true]);
  tools.close();
  await later();
  assert.equal(gone, 1);
});

test('closing the one on top shows what it lay on', async () => {
  const [page, panel] = [place(), place()];
  const pages = createPages({ home: () => panel, changed() {} }, page);
  const [camera, share] = [new Dialog(), new Dialog()];
  for (const one of [camera, share]) { pages.add(one); pages.show(one); }
  pages.close();
  assert.deepEqual([camera.open, share.open], [true, false]);
  pages.show(share);
  pages.closeAll();
  assert.deepEqual([camera.open, share.open], [false, false]);
});
