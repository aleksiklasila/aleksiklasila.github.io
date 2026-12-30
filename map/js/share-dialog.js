// The Share window: choose what goes along, then a QR code or a link.
import { drawQr } from './qr.js';
import { el, formatDistance } from './util.js';

/** Longer codes get so dense that phones struggle to read them from a screen. */
const MAX_QR = 800;

/** makeLink({route, notes, brief}) -> address; offer() -> {route: metres, notes: count}; others: [[label, open]] what else can be sent */
export function createShareDialog({ pages, makeLink, offer, copy, inTeam, others }) {
  const withRoute = el('input', { type: 'checkbox' });
  const withNotes = el('input', { type: 'checkbox' });
  const routeLabel = el('span');
  const notesLabel = el('span');
  // Longer codes are too fine to read when small: a tap gives them the whole width.
  const code = el('button', { type: 'button', class: 'qr', 'aria-label': 'Larger QR code', onclick: () => pages.show(dialog, null) });
  const problem = el('p', { class: 'hint', role: 'status' });
  const address = el('input', { type: 'text', readonly: true, 'aria-label': 'Link', onfocus: () => address.select() });
  const team = el('p', { class: 'hint' }, 'This link does not let anybody into your team. For that, use Invite on the Team tab.');
  const choose = (box, label) => el('label', { class: 'check' }, box, label);
  const choices = [choose(withRoute, routeLabel), choose(withNotes, notesLabel)];
  const send = navigator.share && el('button', { type: 'button', class: 'btn main', onclick: () => navigator.share({ title: 'Area Research Map', url: address.value }).catch((error) => { if (error.name !== 'AbortError') copy(address.value); }) }, 'Send…');
  const dialog = el('dialog', { class: 'camera share' },
    el('div', { class: 'camera-head' }, el('h2', { tabindex: '-1', autofocus: true }, 'Share this view'), el('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Close')),
    el('p', {}, 'Opens what you see now on any device.'),
    choices, el('div', { class: 'share-main' }, el('div', { class: 'actions grid-actions' }, send, el('button', { type: 'button', class: 'btn main', onclick: () => copy(address.value) }, 'Copy link')), code), problem, team,
    el('h3', {}, 'Or share something else'),
    el('div', { class: 'chips' }, others.map(([label, open]) => el('button', { type: 'button', class: 'chip', onclick: () => { dialog.close(); open(); } }, label))),
    el('details', { class: 'fold-out' }, el('summary', {}, 'What the link holds'), address, el('p', { class: 'hint' }, 'It is only a link: nobody gets connected to you, and later changes are not sent. It holds the centre of your area. It leaves out drone zones you imported, your team and your live location. Weather, traffic and cameras are loaded fresh when somebody opens it.')));
  pages.add(dialog);
  dialog.addEventListener('moved', () => size());

  /** Whole pixels per square keep the edges sharp, which is what a camera needs. */
  function size() {
    const image = code.querySelector('svg');
    if (!image) return;
    const inside = pages.isInside(dialog);
    const beside = getComputedStyle(code.parentElement).display === 'grid';
    dialog.classList.toggle('beside', beside);
    const room = beside ? Math.min(dialog.clientWidth - 144, Math.max(150, (inside ? dialog.clientHeight : innerHeight - 16) - 90)) : Math.min(380, innerWidth - 60, innerHeight - 90);
    const squares = image.viewBox.baseVal.width;
    image.style.width = `${squares * Math.max(2, Math.floor(room / squares))}px`;
    code.disabled = !inside;
  }

  let run = 0;
  async function update() {
    const mine = ++run;
    address.value = makeLink({ route: withRoute.checked, notes: withNotes.checked });
    const short = makeLink({ route: withRoute.checked, notes: withNotes.checked, brief: true });
    if (short.length > MAX_QR) {
      code.replaceChildren();
      problem.textContent = `This is too much for a QR code. Send the link instead${withNotes.checked || withRoute.checked ? ', or leave something out' : ''}.`;
      return;
    }
    problem.textContent = short === address.value ? '' : 'The code holds a simpler shape of the route than the link.';
    try {
      const image = await drawQr(short, 'QR code of the link', 'L');
      if (mine !== run) return;
      code.replaceChildren(image);
      size();
    } catch (error) {
      console.error('Drawing the QR code failed', error);
      code.replaceChildren();
      problem.textContent = 'The QR code could not be drawn. The link works.';
    }
  }
  withRoute.addEventListener('change', update);
  withNotes.addEventListener('change', update);

  return function open() {
    const { route, notes } = offer();
    choices[0].hidden = !route;
    choices[1].hidden = !notes;
    routeLabel.textContent = `My route, ${formatDistance(route)}`;
    notesLabel.textContent = `My notes on the visible map (${notes})`;
    withRoute.checked = route > 0;
    // Notes are private until somebody chooses otherwise, every time.
    withNotes.checked = false;
    team.hidden = !inTeam();
    pages.show(dialog);
    update();
  };
}
