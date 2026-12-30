// QR codes as SVG. The library is loaded only when the first code is drawn.
import { loadScript } from './util.js';

const svg = (tag, props) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  return node;
};

/** level: 'L' packs more in, 'M' survives more dirt. */
export async function drawQr(text, label, level = 'M') {
  if (!globalThis.qrcode) await loadScript('../vendor/qrcode-generator/qrcode.js');
  const qr = globalThis.qrcode(0, level);
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  const image = svg('svg', { viewBox: `-4 -4 ${size + 8} ${size + 8}`, role: 'img', 'aria-label': label, 'shape-rendering': 'crispEdges' });
  image.append(svg('path', { d: path }));
  return image;
}
