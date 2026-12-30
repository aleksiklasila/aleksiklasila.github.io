// The Team tab. Unlike the other tabs it is updated piece by piece: people type here while news arrives.
import { beep } from './follow.js';
import { MAX_TEXT, OK_NOW, lastAsk, tidyName } from './log.js';
import { isSecret } from './secret.js';
import { routeLength } from './route.js';
import { personColor } from './layers.js';
import { drawQr } from './qr.js';
import { distance, el, formatAgo, formatClock, formatDistance, formatTime, finePrint } from './util.js';

const hint = (...text) => el('p', { class: 'hint' }, ...text);
const button = (text, onclick, props = {}) => el('button', { type: 'button', class: 'btn', onclick, ...props }, text);
const linkButton = (text, onclick) => el('button', { type: 'button', class: 'link', onclick }, text);
const QUICK = ['On my way', 'Arrived', 'Wait for me', 'All well', 'Turning back'];
const ASK_AGAIN = 120000;
const SHARE_FOR = [[15, '15 minutes'], [60, '1 hour'], [240, '4 hours'], [600, '10 hours']];

/** The secret in an invite link, or null. */
export function secretFrom(text) {
  const secret = new URLSearchParams(text.trim().split('#')[1] || '').get('t');
  return isSecret(secret) ? secret : null;
}

export function createTeamPanel(app, bodies) {
  const { teamwork } = app;
  let parts = null; // the live pieces while in a team

  function nameField() {
    const input = el('input', { type: 'text', maxlength: '24', value: teamwork.me.name, placeholder: 'Optional, shown to your team', autocomplete: 'nickname' });
    input.addEventListener('change', () => {
      teamwork.setName(input.value);
      input.value = teamwork.me.name;
    });
    return { input, label: el('label', { class: 'field' }, 'Your name', input) };
  }

  // --- Before joining ---

  function outside() {
    const { invite, kept, busy, error } = teamwork;
    const { input, label } = nameField();
    // Without a name one is a guest with a number, and can choose a name later.
    const enter = (action) => () => {
      if (tidyName(input.value)) teamwork.setName(input.value);
      action();
    };
    const count = kept?.items?.filter((item) => !item.gone).length || 0;
    /** Only one team is remembered at a time. */
    const replacing = (action) => () => {
      if (!count || confirm(`This replaces the team kept in this browser, and what was shared in it (${count}). Continue?`)) action();
    };
    const joinInvite = () => teamwork.join(invite);
    const link = el('input', { type: 'text', placeholder: 'Paste an invite link', 'aria-label': 'Invite link', autocomplete: 'off' });
    const problem = el('p', { class: 'error', role: 'alert' }, error ? `Could not join: ${error}.` : '');
    const joinLink = (event) => {
      event.preventDefault();
      const secret = secretFrom(link.value);
      if (secret) enter(kept?.secret === secret ? () => teamwork.join(secret) : replacing(() => teamwork.join(secret)))();
      else problem.textContent = 'That is not an invite link. It ends in &t= and 22 characters.';
    };
    bodies.team('',
      invite ? el('p', { class: 'verdict' }, 'You are invited to a team.') : el('p', {}, 'Research an area together: see each other on the map, and share notes, routes and messages.'),
      label,
      invite
        ? el('div', { class: 'actions' }, button('Join the team', enter(kept?.secret === invite ? joinInvite : replacing(joinInvite)), { class: 'btn main', disabled: busy }), button('Not now', () => teamwork.declineInvite()))
        : [
          el('div', { class: 'actions' }, button('Start a team', enter(replacing(() => teamwork.start())), { class: 'btn main', disabled: busy })),
          el('form', { class: 'inline', onsubmit: joinLink }, link, el('button', { type: 'submit', class: 'btn', disabled: busy }, 'Join')),
        ],
      busy && hint('Connecting…'),
      problem,
      kept && !invite && [
        el('h3', {}, 'Your last team'),
        el('p', {}, count ? `Kept in this browser, shared items: ${count}.` : 'Nothing was shared in it yet.'),
        el('div', { class: 'actions' }, button('Rejoin', enter(() => teamwork.join(kept.secret)), { disabled: busy }),
          button('Forget it', () => { if (!count || confirm('Delete this team and what it shared from this browser?')) teamwork.forget(); })),
      ],
      hint('Anyone with the invite link can join and read everything. Your location is shared only when you turn it on.'),
      finePrint('Everything is encrypted between your browsers with a key that is only in the invite link. Your teammates and the connection servers can see your IP address.'));
  }

  // --- In a team ---

  function inviteBox() {
    const code = el('div', { class: 'qr' });
    const box = el('div', { class: 'invite', hidden: true },
      el('div', { class: 'actions' },
        navigator.share && button('Send the invite', () => navigator.share({ title: 'Join my team on the map', url: app.inviteLink() }).catch((e) => { if (e.name !== 'AbortError') app.copyInvite(); }), { class: 'btn main' }),
        button('Copy invite link', () => app.copyInvite(), { class: navigator.share ? 'btn' : 'btn main' })),
      el('p', {}, 'Send the link, or let them scan this. Anyone with it can join.'), code);
    const draw = async () => {
      try {
        code.replaceChildren(await drawQr(app.inviteLink(), 'QR code of the invite link'));
      } catch (error) {
        console.error('Drawing the QR code failed', error);
        code.replaceChildren();
      }
    };
    const toggle = button('Invite', () => show(box.hidden), { 'aria-expanded': 'false' });
    const show = (open) => {
      box.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) draw();
    };
    return { box, toggle, show };
  }

  function inside() {
    const invite = inviteBox();
    const status = el('p', { class: 'verdict', role: 'status' });
    const { input: name, label } = nameField();
    const lead = el('div');
    const doors = el('div', { class: 'actions' }, invite.toggle, button('Leave', () => teamwork.leave()));
    bodies.team('', lead, invite.box, label, doors);

    const time = el('select', { 'aria-label': 'Share for' }, SHARE_FOR.map(([minutes, text]) => el('option', { value: String(minutes), selected: minutes === 60 }, text)));
    const start = el('div', { class: 'inline' }, button('Share my location', () => teamwork.sharing.start(Number(time.value)), { class: 'btn main' }), time);
    const until = el('span', {});
    const stop = el('div', { class: 'sharing' }, until, button('Stop sharing', () => teamwork.sharing.stop()));
    const asked = el('div', { class: 'sharing asked', hidden: true });
    const people = el('ul', { class: 'rows' });
    const everyone = el('div', { class: 'actions' }, button('Show everyone on the map', () => app.showPeople()));
    const top = el('div');
    bodies.people('', top, asked, start, stop, people, everyone, finePrint('Your location updates only while this page is open on your screen.'));

    const list = el('ol', { class: 'chat', 'aria-live': 'polite', 'aria-label': 'Messages', tabindex: '0' });
    const text = el('textarea', { rows: '2', maxlength: String(MAX_TEXT), placeholder: 'Message', 'aria-label': 'Message', enterkeyhint: 'send' });
    const send = (event) => {
      event.preventDefault();
      const value = text.value.trim();
      if (value) teamwork.say(value);
      text.value = '';
      text.focus();
    };
    const form = el('form', { class: 'inline', onsubmit: send }, text, el('button', { type: 'submit', class: 'btn' }, 'Send'));
    text.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) send(event);
    });
    const quick = el('div', { class: 'chips kind-chips', role: 'group', 'aria-label': 'Quick messages' },
      [...QUICK.map((words) => [words, () => teamwork.say(words)]), ['Send this area', () => app.sendArea()]].map(([words, onclick]) => el('button', { type: 'button', class: 'chip', onclick }, words)));
    const help = button('', () => {
      if (teamwork.calls().some(teamwork.isMine)) teamwork.say(OK_NOW);
      else if (confirm('Tell everybody in the team that you need help, and where you are? This does not call 112.')) teamwork.askHelp();
    }, { class: 'btn sos' });
    bodies.messages('', list, quick, form, el('div', { class: 'actions' }, help));
    parts = { invite, name, doors, asked, status, lead, top, start, stop, until, people, everyone, list, help, rows: new Map() };
    order(teamwork.team.people.size > 0);
    invite.show(!parts.together);
  }

  /** Alone, the invite comes first. Once somebody has come, it goes last: people and messages are what the tab is opened for. */
  function order(together) {
    parts.together = together;
    // Alone, the invite is open and is what to do. Later it opens under its button.
    parts.invite.toggle.hidden = !together;
    if (together) parts.invite.box.before(parts.doors); else parts.name.closest('label').after(parts.doors);
    (together ? parts.top : parts.lead).append(parts.status);
    const { section } = bodies.team;
    if (together ? !section.nextElementSibling : !section.previousElementSibling) return;
    const focused = section.contains(document.activeElement) && document.activeElement;
    if (together) section.parentNode.append(section); else section.parentNode.prepend(section);
    if (focused) focused.focus({ preventScroll: true });
  }

  function status() {
    if (!parts) return;
    const { team } = teamwork;
    const here = 1 + [...team.people.values()].filter((person) => person.online).length;
    const away = `The connection service does not answer now. It is tried again by itself, and ${parts.together ? 'what you share is sent then' : 'the invite works once it answers'}.`;
    const waiting = team.unreachable
      ? 'Your team is there, but the networks do not let you through. Try the same Wi-Fi or a phone hotspot.'
      : navigator.onLine === false ? 'Offline. What you share is sent when you are back.' : team.serverDown ? away : 'Connecting…';
    parts.status.textContent = team.status !== 'online' ? waiting : here > 1 ? `Connected, ${here} people here` : team.serverDown ? away : 'Waiting for others. Send them the invite.';
    // Once somebody has come, the code has done its job.
    if (here > 1 && parts.here === 1) parts.invite.show(false);
    if (here > 1 && !parts.together) order(true);
    parts.here = here;
  }

  function nameMe() {
    app.jump('team', 'team');
    parts.name.focus();
    parts.name.select();
  }
  let refused = ''; // the id of the question that was put aside
  /** Somebody asks where this one is: the answer is one tap away, and nothing is shared without it. */
  function ask() {
    const item = lastAsk(teamwork.messages(), teamwork.me.id);
    // Who has shared has answered, also after they stop.
    if (item && teamwork.sharing.until) refused = item.id;
    const open = item && !teamwork.isMine(item) && item.id !== refused;
    parts.asked.hidden = !open;
    parts.start.hidden = Boolean(open || teamwork.sharing.until);
    if (!open || parts.asked.dataset.id === item.id) return;
    parts.asked.dataset.id = item.id;
    parts.asked.replaceChildren(el('span', {}, `${item.name} asks where you are.`), el('div', { class: 'actions' },
      button('Share for 1 hour', () => teamwork.sharing.start(60), { class: 'btn main' }), button('Not now', () => { refused = item.id; people(); })));
  }

  function people() {
    if (!parts) return;
    const { team, sharing, me } = teamwork;
    const everyone = [team.me, ...team.people.values()];
    parts.stop.hidden = !sharing.until;
    parts.until.textContent = sharing.until ? (team.me.place ? `Sharing until ${formatClock(sharing.until)}` : 'Looking for your location…') : '';
    parts.everyone.hidden = !everyone.some((person) => person.place);
    ask();
    const messages = teamwork.messages();
    const askedLately = (person) => { const item = lastAsk(messages, person.id); return item && teamwork.isMine(item) && Date.now() - item.at < ASK_AGAIN; };
    const calls = new Map(teamwork.calls().map((item) => [item.from, item]));
    parts.help.textContent = calls.has(me.id) ? 'Tell them that I am OK now' : 'I need help';
    // Somebody who looks for the way to a teammate keeps the button under the finger.
    const held = parts.people.contains(document.activeElement) && document.activeElement.dataset.who;
    parts.people.replaceChildren(...everyone.map((person) => {
      const mine = person.id === me.id;
      const { place } = person;
      const from = !mine && place && team.me.place ? `, ${formatDistance(distance(team.me.place, place))} from you` : '';
      const where = place ? `Located ${formatAgo(place.time)}${from}` : 'Location not shared';
      const name = `${person.name}${mine ? ' (you)' : ''}`;
      const call = calls.get(person.id);
      return el('li', { class: 'who' }, el('i', { style: `background:${personColor(person.id)}` }), place ? el('button', { type: 'button', class: 'link', 'data-who': person.id, onclick: () => app.showPerson(person) }, name) : el('span', {}, name),
        el('span', { class: 'dim' }, person.online ? where : `Left ${formatAgo(person.seen)}. ${where}`),
        mine && /^Guest \d+$/.test(person.name) && el('button', { type: 'button', class: 'btn', 'data-who': 'name', onclick: nameMe }, 'Add your name'),
        !mine && !place && person.online && (askedLately(person) ? el('span', { class: 'dim asked-now' }, 'Asked') : el('button', { type: 'button', class: 'btn', 'data-who': `${person.id}-ask`, 'aria-label': `Ask where ${person.name} is`, onclick: () => teamwork.askPlace(person) }, 'Ask where')),
        call && el('span', { class: 'warn' }, `Asked for help at ${formatClock(call.at)}`),
        !mine && place && el('button', { type: 'button', class: 'btn', 'data-who': `${person.id}-go`, 'aria-label': `Directions to ${person.name}`, onclick: () => app.directionsTo({ ...place, name: person.name, passing: true }) }, 'Directions'));
    }));
    if (held) [...parts.people.querySelectorAll('[data-who]')].find((one) => one.dataset.who === held)?.focus({ preventScroll: true });
    status();
  }

  function messages() {
    if (!parts) return;
    const { list, rows } = parts;
    const low = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    const items = teamwork.messages();
    const ids = new Set(items.map((item) => item.id));
    for (const [id, node] of rows) if (!ids.has(id)) { node.remove(); rows.delete(id); }
    items.forEach((item, i) => {
      const mine = teamwork.isMine(item);
      let node = rows.get(item.id);
      // A call for help gets its place a little later.
      if (node && node.dataset.at !== String(item.at)) { node.remove(); node = null; }
      if (!node) {
        node = el('li', { class: [mine && 'mine', item.help && 'help'].filter(Boolean).join(' ') || null, 'data-at': String(item.at) }, el('span', { class: 'dim' }, mine ? formatTime(item.at) : `${item.name}, ${formatTime(item.at)}`),
          item.help && item.area ? linkButton(item.text, () => app.showCall(item))
            : item.area ? linkButton(item.text, () => app.setArea(item.area, item.area.radius)) : el('span', {}, item.text));
        rows.set(item.id, node);
      }
      const waiting = teamwork.team.unsent.has(item.id);
      node.classList.toggle('unsent', waiting);
      node.title = waiting ? 'Not sent yet' : '';
      // Only what is new or out of place moves, so that screen readers read just that.
      if (list.children[i] !== node) list.insertBefore(node, list.children[i] || null);
    });
    if (low || teamwork.isMine(items.at(-1) || {})) list.scrollTop = list.scrollHeight;
    people();
    callWindow();
  }

  // --- Somebody needs help ---

  const box = el('div');
  const dialog = el('dialog', { class: 'extreme', role: 'alertdialog', 'aria-labelledby': 'help-title', 'aria-describedby': 'help-text' }, box);
  document.body.append(dialog);
  const answered = new Set();
  let shown = '';
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); answered.add(shown.split(' ')[0]); dialog.close(); callWindow(); });

  /** A teammate's call for help comes up by itself, whatever else is open, until it is answered or taken back. */
  function callWindow() {
    const call = teamwork.calls().find((item) => !teamwork.isMine(item) && !answered.has(item.id));
    if (!call) { shown = ''; if (dialog.open) dialog.close(); return; }
    const state = `${call.id} ${call.at}`;
    if (shown === state) return;
    const isNew = shown.split(' ')[0] !== call.id;
    shown = state;
    const done = (action) => () => { answered.add(call.id); dialog.close(); action(); callWindow(); };
    const spot = call.area && { lat: call.area.lat, lon: call.area.lon, name: call.name };
    box.replaceChildren(...[
      el('p', { class: 'extreme-word' }, 'From your team'),
      // Not a button: who is typing when it opens must not answer by accident.
      el('h2', { id: 'help-title', tabindex: '-1', autofocus: true }, `${call.name} needs help`),
      el('p', { id: 'help-text', class: 'extreme-do' }, `${call.text}.`.replace(/\.\.$/, '.')),
      el('p', {}, `Sent at ${formatClock(call.at)}${spot && teamwork.team.me.place ? `, ${formatDistance(distance(teamwork.team.me.place, spot))} from you` : ''}.`),
      el('div', { class: 'extreme-buttons' },
        button('I am coming', done(() => { teamwork.say(`${call.name}, I am coming`); if (spot) app.directionsTo({ ...spot, passing: true, urgent: true }); }), { class: 'btn main' }),
        spot && button('Show on the map', done(() => app.showCall(call))),
        button('Emergency: 112', done(() => app.openEmergency()), { class: 'btn call' }),
        button('I have seen this', done(() => teamwork.say(`${call.name}, I have seen your message`)))),
    ].filter(Boolean));
    if (isNew) {
      if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.([400, 150, 400, 150, 400]);
      beep();
    }
    if (!dialog.open) dialog.showModal();
    else box.querySelector('h2').focus();
  }

  function routes() {
    if (!parts) return;
    const { points } = app.route;
    const mine = teamwork.routes().find(teamwork.isMine);
    bodies.routes('',
      teamwork.routes().length > 0 && el('ul', { class: 'rows' }, teamwork.routes().map((route) => {
        const line = teamwork.routePoints(route);
        const own = teamwork.isMine(route);
        return el('li', {}, linkButton(route.title || `${route.name}’s route`, () => app.showLine(line)), el('span', { class: 'dim' }, `${formatDistance(routeLength(line))}, by ${own ? 'you' : route.name}`),
          el('div', { class: 'actions' }, own ? button('Stop sharing', () => teamwork.dropItem(route)) : button('Use as my route', () => app.takeRoute(line, route.title))));
      })),
      points.length > 1 ? button(mine ? 'Share my route again' : 'Share my route', () => teamwork.putRoute(app.route)) : hint('Draw a route on the Plan tab to share it here.'));
  }

  let wasIn = null;
  function mode() {
    const joined = Boolean(teamwork.team);
    // Another view begins at its top, where it says how things are.
    if (joined !== wasIn) document.getElementById('view-team').scrollTop = 0;
    wasIn = joined;
    if (!joined) { bodies.team.section.parentNode.prepend(bodies.team.section); callWindow(); }
    for (const key of ['people', 'messages', 'routes']) bodies[key].section.hidden = !joined;
    parts = null;
    if (!joined) return outside();
    inside();
    people();
    messages();
    return routes();
  }

  // Ages such as "2 min ago" move on by themselves.
  setInterval(() => { if (!document.hidden) people(); }, 20000);
  addEventListener('online', status);
  addEventListener('offline', status);
  return { mode, status, people, messages, routes };
}
