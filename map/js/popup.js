// The window that comes up by itself for danger to life here and now, and for nothing else.
import { adviceOn, placeText, when } from './alerts.js';
import { el, formatTime, store } from './util.js';

/** hooks: emergency(), details(alert), listen() -> a button for the radio, or null */
export function createPopup(hooks) {
  const box = el('div');
  const dialog = el('dialog', { class: 'extreme', role: 'alertdialog', 'aria-labelledby': 'extreme-title', 'aria-describedby': 'extreme-do' }, box);
  document.body.append(dialog);
  let shown = null;
  // The wind can be known later than the fire. Its line has room from the start, so that no button moves under a finger.
  const where = el('p');
  const tellWhere = (alert) => { where.textContent = [`${placeText(alert)}.`, alert.smoke].filter(Boolean).join(' '); };
  const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);
  // Remembered over reloads, so that the same danger does not come up again and again.
  const seen = (alert) => (store.get('extremeSeen', []) || []).includes(alert.id);
  function accept() {
    store.set('extremeSeen', [...new Set([...(store.get('extremeSeen', []) || []), shown.id])].slice(-30));
    dialog.close();
  }
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); accept(); });
  return {
    /** The dangers that hold now, the worst first. */
    show(alerts) {
      const next = alerts.find((alert) => !seen(alert));
      if (!next) { if (dialog.open && !alerts.some((alert) => alert.id === shown.id)) dialog.close(); return; }
      if (dialog.open && shown.id === next.id) return tellWhere(next);
      shown = next;
      tellWhere(next);
      where.className = `extreme-where${next.kind === 'fire' ? ' with-wind' : ''}`;
      box.replaceChildren(...[
        el('p', { class: 'extreme-word' }, 'Danger to life here'),
        el('h2', { id: 'extreme-title' }, next.title),
        el('p', { id: 'extreme-do', class: 'extreme-do' }, adviceOn(next) || 'Follow what the authorities say.'),
        next.point && where,
        next.text && el('p', {}, next.text),
        el('p', {}, `${when(next).replace(/^./, (c) => c.toUpperCase())}. From ${next.source}${next.sent ? `, sent ${formatTime(next.sent)}` : ''}.`),
        el('div', { class: 'extreme-buttons' },
          button('Emergency: 112', () => { accept(); hooks.emergency(); }, { class: 'btn call' }),
          !next.country && hooks.listen(),
          button('Details', () => { const alert = shown; accept(); hooks.details(alert); }),
          button('I have seen this', accept)),
        el('p', { class: 'hint' }, `Check ${next.country ? 'the warning app of the country' : 'the 112 Suomi app, Yle'} or local radio as well. Do not call 112 only to ask for information.`),
      ].filter(Boolean));
      if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([400, 150, 400, 150, 400]);
      if (!dialog.open) dialog.showModal();
    },
  };
}
