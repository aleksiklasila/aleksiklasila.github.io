// Watch mode: a plain full-screen view that keeps the screen on, checks again every two minutes and gives an
// alarm when something new and serious enough appears.
import { LEVELS, adviceOn, isNow, when } from './alerts.js';
import { alertCard, badge, cannotRead, lookThere } from './alert-list.js';
import { keepAwake } from './awake.js';
import { watchPosition } from './position.js';
import { distance, el, formatClock, store } from './util.js';

export const CHECK_MS = 2 * 60000;
const SILENCE_MS = 10 * 60000; // without fresh warnings for this long, say so loudly
const REPEAT_MS = 20000;
const REPEATS = 6;
const FORGET_MS = 3600000;
const LIT_MS = 20000; // a tap on the dimmed screen shows everything for this long

/** The level the alarm starts from now: while the screen is dimmed for the night, another one can hold. */
export const alarmFrom = ({ from, night, nightFrom }) => (night ? Math.max(from, nightFrom || 0) : from);
/** What stays in sight: the user's own places and what is severe. The rest of the country is one tap away. */
export const upFront = (a, scope) => Boolean(a.here || a.underway || a.places?.length || a.level >= 3 || scope === 'finland');

export const SCOPES = { here: 'my area', saved: 'my area, saved areas and route', finland: 'all of Finland' };
/** Whether an alert is about the places the user wants to hear about. */
const concerns = (a, scope, now) => a.here || a.underway || a.unsure || now - a.hereAt < FORGET_MS || (scope !== 'here' && a.places?.length > 0) || (scope === 'finland' && (a.where !== 'abroad' || a.level >= 3));

/**
 * Which alerts deserve an alarm. The institutes send the same warning again with new words and times, so an alert
 * is only new when no earlier one of the same kind, at least as serious, covers the same time and place. What was
 * known but did not concern you then is new once it does: you moved, or it spread.
 */
export function newAlerts(alerts, seen, { from = 1, scope = 'here' } = {}, now = Date.now()) {
  const near = (a, b) => (a.from ?? 0) <= (b.until ?? Infinity) + 3 * 3600000 && (b.from ?? 0) <= (a.until ?? Infinity) + 3 * 3600000;
  return alerts.filter((a) => a.level >= from && concerns({ ...a, unsure: false }, scope, now))
    .filter((a) => !seen.some((b) => concerns(b, scope, now) && ((b.id === a.id && b.level >= a.level) || (!a.point && !b.point && a.kind === b.kind && b.level >= a.level && near(a, b) && ((a.here && b.here) || a.regions.some((id) => b.regions.includes(id)) || a.places?.some((name) => b.places?.includes(name)))))));
}
/** Remembers what is up now, and what went away less than an hour ago. */
export function remember(seen, alerts, now) {
  const ids = new Set(alerts.map((a) => a.id));
  const before = new Map(seen.map((b) => [b.id, b]));
  return [...alerts.map(({ id, kind, level, from, until, here, underway, unsure, places, where, regions, point }) => ({ id, kind, level, from, until, here, underway, unsure, places, where, regions, point, at: now, hereAt: here ? now : before.get(id)?.hereAt })), ...seen.filter((b) => !ids.has(b.id) && now - b.at < FORGET_MS)];
}

/** Barely audible noise as a sound file. Phones let a page go on with the screen off only while it plays sound. */
export function quietSound(seconds = 4, rate = 8000) {
  const size = seconds * rate;
  const view = new DataView(new ArrayBuffer(44 + size * 2));
  const word = (at, letters) => [...letters].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); view.setUint32(4, 36 + size * 2, true); word(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, size * 2, true);
  for (let i = 0; i < size; i++) view.setInt16(44 + i * 2, Math.round((Math.random() * 2 - 1) * 40), true);
  return view.buffer;
}

/** Beeps: [frequency, start, length] in seconds. */
const TONES = [[], [[660, 0, 0.2]], [[660, 0, 0.25], [660, 0.4, 0.25]], [[880, 0, 0.25], [660, 0.3, 0.25], [880, 0.6, 0.25], [660, 0.9, 0.25]], Array.from({ length: 8 }, (_, i) => [i % 2 ? 700 : 1100, i * 0.3, 0.28])];

/**
 * hooks: read() -> {all: every alert, alerts: the joined ones, known, head: {level, text, failed}, weather, checked, covered, unread: [text], official: pages to look at instead},
 * area() -> {center, radius}, move(center), check() reads the sources again, changed(on), show(alert), jump(tab, section), emergency()
 */
export function createWatch(hooks) {
  const settings = { from: 2, scope: 'here', sound: true, notify: false, night: false, background: false, follow: false, nightFrom: 0, ...store.get('watch', {}) };
  if (globalThis.Notification?.permission !== 'granted') settings.notify = false;
  const open = new Set();
  let on = false;
  let seen = [];
  let awake = null;
  let timers = [];
  let context = null;
  let quiet = null;
  let alarm = null; // {alerts, level, left}
  let toldSilence = false;
  let since = 0;
  let unfollow = null;
  let followError = '';
  let moving = false; // the area is being moved by the watch itself
  let litUntil = 0;
  let settled = true; // false: the user chose another area, so what is up there is not news

  const clock = el('b', { class: 'watch-clock' });
  const band = el('div', { class: 'watch-band' });
  const news = el('div', { role: 'alert' });
  const list = el('div', { class: 'watch-list' });
  const others = el('details', { class: 'fold-out watch-others' });
  const chips = el('div', { class: 'watch-chips' });
  const weather = el('p', { class: 'watch-weather' });
  const state = el('p', { class: 'hint', role: 'status' });
  const pages = el('div'); // where to look while something cannot be read
  const button = (label, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, label);
  const keep = () => store.set('watch', settings);
  const choice = (key, label, options) => el('label', {}, `${label} `, el('select', { onchange: (e) => { settings[key] = key === 'scope' ? e.target.value : Number(e.target.value); keep(); draw(); } },
    options.map(([value, words]) => el('option', { value: String(value), selected: String(settings[key]) === String(value) }, words))));
  const tick = (key, label, turned = () => {}) => el('label', { class: 'check' }, el('input', { type: 'checkbox', 'data-set': key, checked: settings[key], onchange: async (e) => {
    settings[key] = e.target.checked;
    await turned(e.target.checked);
    e.target.checked = settings[key];
    keep();
    draw();
  } }), label);

  const options = el('details', { class: 'watch-options' }, el('summary', {}, 'Alarm settings'),
    el('div', { class: 'watch-form' },
      choice('from', 'Alarm from level', LEVELS.slice(1).map(({ name }, i) => [i + 1, i === 3 ? `${name} only` : name])),
      choice('scope', 'For', Object.entries(SCOPES)),
      choice('nightFrom', 'When dimmed for the night', [[0, 'the same level'], [3, `only from ${LEVELS[3].name}`], [4, `${LEVELS[4].name} only`]]),
      tick('follow', 'Move the area with me', setFollow),
      tick('notify', 'Notifications', askNotify),
      tick('background', 'Try to go on with the screen off', setBackground)),
    el('div', { class: 'actions' }, button('Test the alarm', () => { ring(3); notify([{ id: 'test', level: 3, title: 'Test alarm', kind: 'other', regions: [], from: null, until: null }]); })),
    el('p', { class: 'hint' }, 'The alarm works while this view is open and the screen is on, which it keeps on where the browser allows. “Try to go on with the screen off” plays a sound too quiet to hear, because phones stop pages that make no sound. Many phones stop them anyway after a while, so do not rely on it for a night or for anything that matters: the 112 Suomi app and a radio do not depend on this page.'));

  const dialog = el('dialog', { class: 'watch', 'aria-labelledby': 'watch-title' },
    el('div', { class: 'watch-head' }, el('h2', { id: 'watch-title' }, 'Watching'), button('Map', () => dialog.close(), { title: 'Back to the map. The watch goes on.' }), button('Stop', stop)),
    news,
    el('div', { class: 'watch-now' }, el('div', { class: 'watch-time' }, clock, weather), band, state, pages, chips),
    el('div', { class: 'watch-more' }, list, others, options, el('div', { class: 'actions' }, button('Emergency: 112', () => { dialog.close(); hooks.emergency(); }, { class: 'btn sos' })), cannotRead()));
  document.body.append(dialog);

  const dimmed = () => settings.night && !alarm && Date.now() > litUntil;
  function light() {
    litUntil = Date.now() + LIT_MS;
    setTimeout(draw, LIT_MS + 50);
    draw();
  }
  // The first tap on the dimmed screen only lights it, so nothing is pressed in the dark. Later ones keep it lit.
  dialog.addEventListener('click', (event) => {
    if (!settings.night || alarm) return;
    if (dimmed()) { event.stopPropagation(); event.preventDefault(); }
    light();
  }, true);
  document.addEventListener('keydown', () => { if (dialog.open && settings.night && !alarm) light(); });
  const flip = (key, words, pressed) => el('button', { type: 'button', class: 'chip', 'data-set': key, 'aria-pressed': String(pressed), onclick: () => {
    settings[key] = !settings[key];
    if (key === 'night') litUntil = 0;
    keep();
    draw();
  } }, words);
  function drawChips() {
    const focused = chips.contains(document.activeElement) && document.activeElement.dataset.set;
    const from = alarmFrom(settings);
    chips.replaceChildren(flip('sound', settings.sound ? 'Sound on' : 'Sound off', settings.sound), flip('night', 'Dim for the night', settings.night),
      el('button', { type: 'button', class: 'chip', 'data-set': 'from', onclick: () => { options.open = true; options.scrollIntoView({ block: 'nearest' }); options.querySelector('select').focus(); } }, `Alarm: ${from === 4 ? '' : 'from '}${LEVELS[from].name}${from === 4 ? ' only' : ''}, ${SCOPES[settings.scope]}`));
    if (focused) chips.querySelector(`[data-set=${focused}]`)?.focus();
  }

  async function askNotify(wanted) {
    if (!wanted) return;
    settings.notify = Boolean(globalThis.Notification) && await Notification.requestPermission() === 'granted';
    if (!settings.notify) state.textContent = 'The browser does not allow notifications for this page.';
  }

  /** Moves the area along. Each move reads everything again, so not at every step. */
  function setFollow(wanted) {
    unfollow?.();
    unfollow = null;
    if (!wanted || !on) return;
    let last = 0;
    unfollow = watchPosition({
      place(here) {
        const { center, radius } = hooks.area();
        if (Date.now() - last < 60000 || distance(center, here) < Math.max(1000, radius / 4)) return;
        last = Date.now();
        moving = true;
        hooks.move(here);
        moving = false;
      },
      failed(message) { settings.follow = false; keep(); unfollow = null; followError = message; draw(); },
    }, { rough: true });
    followError = '';
  }

  async function setBackground(wanted) {
    quiet?.pause();
    if (!wanted || !on) return;
    if (!quiet) {
      quiet = new Audio(URL.createObjectURL(new Blob([quietSound()], { type: 'audio/wav' })));
      quiet.loop = true;
      // The pause button on the lock screen.
      quiet.addEventListener('pause', () => draw());
    }
    try { await quiet.play(); } catch { settings.background = false; }
  }

  function ring(level) {
    if (!settings.sound || !context) return;
    context.resume?.();
    for (const [frequency, start, length] of TONES[Math.max(1, level)]) {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const at = context.currentTime + start;
      tone.frequency.value = frequency;
      tone.type = 'square';
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      volume.gain.setValueAtTime(0.25, at + length - 0.03);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(volume).connect(context.destination);
      tone.start(at);
      tone.stop(at + length);
    }
    navigator.vibrate?.(level >= 3 ? [400, 150, 400, 150, 400] : [250, 150, 250]);
  }

  async function notify(alerts) {
    if (!settings.notify || globalThis.Notification?.permission !== 'granted') return;
    for (const alert of alerts.slice(0, 3)) {
      const title = `${LEVELS[alert.level].name}: ${alert.title}`;
      const extra = { body: [alert.text, alert.id !== 'test' && when(alert)].filter(Boolean).join(' '), tag: alert.id, icon: './icon-512.png', requireInteraction: alert.level >= 3 };
      try {
        const worker = await navigator.serviceWorker?.getRegistration();
        if (worker) await worker.showNotification(title, extra);
        else new Notification(title, extra);
      } catch { /* The alarm in the page still works. */ }
    }
  }

  function raise(alerts) {
    const level = Math.max(...alerts.map((a) => a.level));
    alarm = { alerts, level, left: REPEATS };
    ring(level);
    notify(alerts);
    if (!dialog.open) hooks.raised(alerts);
  }
  const accept = () => { alarm = null; light(); };
  function repeat() {
    if (!alarm || alarm.level < 3 || alarm.left <= 0) return;
    alarm.left--;
    ring(alarm.level);
  }

  /** Called whenever anything was read again. */
  function update() {
    if (!on) return;
    const now = Date.now();
    const { all, checked, covered } = hooks.read();
    const fresh = settled ? newAlerts(all, seen, { ...settings, from: alarmFrom(settings) }, now) : [];
    settled = true;
    seen = remember(seen, all, now);
    if (fresh.length) raise(fresh);
    const silent = covered && now - Math.max(checked || 0, since) > SILENCE_MS;
    if (silent && !toldSilence) { ring(1); notify([{ id: 'silence', level: 0, title: 'Warnings are not being read', text: 'The connection or the warning service is down.', from: null, until: null }]); }
    toldSilence = silent;
    draw();
  }

  function draw() {
    if (!on) return;
    const { alerts, known, head, weather: now, checked, unread, official } = hooks.read();
    const silent = toldSilence;
    clock.textContent = formatClock(Date.now());
    const worst = alerts.find((a) => a.here && a.level === head.level);
    const advice = !silent && head.level >= 2 && adviceOn(worst);
    band.className = `watch-band ${silent ? 'silent' : head.level == null ? '' : `level-${head.level}`}`;
    band.replaceChildren(el('b', {}, silent ? 'Not reading warnings' : head.level == null ? 'No alert here' : head.text), el('span', {}, silent ? 'Check your connection. This view does not know what is going on.' : head.level == null ? head.text : [badge(head.level), ` ${LEVELS[head.level].about.replace(/^./, (c) => c.toUpperCase())}`]), ...(advice ? [el('span', { class: 'watch-do' }, advice)] : []));
    news.replaceChildren(...(alarm ? [el('div', { class: `watch-new level-${alarm.level}` }, el('b', {}, 'New'), el('span', {}, alarm.alerts.slice(0, 4).map((a) => [a.title, a.text].filter(Boolean).join(': ')).join(' ')), alarm.alerts.filter((a) => a.act).slice(0, 1).map((a) => button(a.act.label, () => { accept(); dialog.close(); hooks.jump('plan', 'directions'); a.act.run(); })), button('Got it', accept))] : []));
    const shown = alerts.filter((a) => a.level > 0 || (a.here && isNow(a)));
    const front = shown.filter((a) => upFront(a, settings.scope)).slice(0, 6);
    const rest = shown.filter((a) => !front.includes(a));
    const focused = document.activeElement?.closest?.('.alert')?.dataset.id;
    const card = (a) => alertCard(a, { known, open, told: advice, near: hooks.near, show: (alert) => { dialog.close(); hooks.show(alert); }, jump: (...to) => { dialog.close(); hooks.jump(...to); } });
    list.replaceChildren(...front.map(card));
    others.hidden = rest.length === 0;
    if (rest.length) {
      const [heading] = others.children;
      const words = `${rest.length} more elsewhere, at most ${LEVELS[Math.max(...rest.map((a) => a.level))].name}`;
      if (heading) heading.textContent = words; else others.append(el('summary', {}, words));
      [...others.children].slice(1).forEach((node) => node.remove());
      others.append(el('div', { class: 'watch-list' }, rest.slice(0, 12).map(card)), ...(rest.length > 12 ? [el('p', { class: 'hint' }, `And ${rest.length - 12} more under Alerts.`)] : []));
    }
    if (focused) [...dialog.querySelectorAll('.watch-list .alert')].find((card) => card.dataset.id === focused)?.querySelector('summary').focus();
    weather.textContent = now || '';
    // What is fine is one quiet line. What is not gets a line of its own.
    const wrong = [!checked && 'Official warnings have not been read yet.', unread.length > 0 && `Not read now: ${unread.join(', ')}.`,
      !awake?.on() && 'This browser does not keep the screen on: change it in the phone’s settings.', followError,
      settings.background && !(quiet && !quiet.paused) && 'Will not go on with the screen off.'].filter(Boolean);
    const fine = [checked && `Official warnings read at ${formatClock(checked)}, again every ${CHECK_MS / 60000} minutes.`, awake?.on() && 'The screen stays on.', settings.follow && unfollow && 'The area moves with you.',
      settings.background && quiet && !quiet.paused && 'Trying to go on with the screen off.'].filter(Boolean).join(' ');
    // The same words again would be read aloud again.
    const told = [...wrong, fine].join('|');
    if (state.dataset.told !== told) {
      state.dataset.told = told;
      state.replaceChildren(...wrong.map((words) => el('span', { class: 'watch-wrong' }, words)), fine);
      pages.replaceChildren(...[unread.length > 0 && lookThere(official)].filter(Boolean));
    }
    drawChips();
    const dark = dimmed();
    if (dark && !dialog.classList.contains('dim')) dialog.scrollTop = 0;
    dialog.classList.toggle('dim', dark);
    // Moves a little every minute, so that nothing burns into the screen.
    const minute = new Date().getMinutes();
    dialog.querySelector('.watch-now').style.translate = dark ? `${(minute % 5) * 4 - 8}px ${(minute % 7) * 4 - 12}px` : '';
    if (navigator.mediaSession && quiet && !quiet.paused && globalThis.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: head.level == null ? head.text : `${LEVELS[head.level].name}: ${head.text}`, artist: `Checked ${checked ? formatClock(checked) : 'not yet'}`, album: 'Area Research Map' });
    }
  }

  function start() {
    if (!on) {
      on = true;
      since = Date.now();
      toldSilence = false;
      alarm = null;
      // What is already up is on the screen, so it needs no alarm.
      seen = remember([], hooks.read().all, Date.now());
      const Sound = globalThis.AudioContext || globalThis.webkitAudioContext;
      context ??= Sound && new Sound();
      context?.resume?.();
      awake = keepAwake(() => draw());
      timers = [setInterval(() => { hooks.check(); update(); }, CHECK_MS), setInterval(draw, 15000), setInterval(repeat, REPEAT_MS)];
      if (settings.background) setBackground(true);
      if (settings.follow) setFollow(true);
      hooks.changed(true);
      hooks.check();
    }
    if (settings.night) light();
    draw();
    if (!dialog.open) dialog.showModal();
  }
  function stop() {
    on = false;
    alarm = null;
    timers.forEach(clearInterval);
    awake?.stop();
    quiet?.pause();
    unfollow?.();
    unfollow = null;
    if (navigator.mediaSession) navigator.mediaSession.metadata = null;
    dialog.close();
    hooks.changed(false);
  }
  /** The area was changed. */
  const moved = () => { if (!moving) settled = false; };
  return { start, stop, update, moved, get on() { return on; }, get showing() { return dialog.open; } };
}
