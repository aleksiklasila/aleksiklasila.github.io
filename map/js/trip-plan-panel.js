// The Plan tab's "Send the trip": a summary for those coming along, and the trip plan for somebody at home: writing one, being on the way, and one that came in a link.
import { routeLength } from './route.js';
import { LANGUAGES, MAX_PLAN_TEXT, WAITS, calendarFile, callTime, cleanPlan, guessBack, homeText, linkText, planState, planText, planTime } from './trip-plan.js';
import { distance, el, formatDistance, inFinland, store } from './util.js';

const HOUR = 3600000;
const QUARTER = HOUR / 4;
const ROUND_TRIP = 300; // metres between the ends
const FIELD = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const passed = (ms) => { const minutes = Math.round((Date.now() - ms) / 60000); return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} h`; };

/** actions: {link(plan) -> address, download(name, type, text), flash, tripHours() -> hours or 0} */
export function createTripPlan(app, bodies, { hint, button, companions }, { link, download, flash, tripHours }) {
  const kept = store.get('tripPlan', null) || {};
  let own = kept.sent ? cleanPlan(kept) : null; // the plan that somebody has
  let lang = Object.hasOwn(LANGUAGES, kept.lang) ? kept.lang : 'en';
  let changing = false;
  let backChosen = false;
  let startChosen = false;
  let toldState = own && planState(own);

  const received = app.receivedPlan;
  let theirs = null;
  function takeReceived() {
    const saved = store.get('tripPlanReceived', null);
    const isOwn = received && own && ['start', 'back', 'who'].every((key) => received[key] === own[key]);
    const plan = received && !isOwn ? { ...received, link: app.receivedLink } : saved && cleanPlan(saved) && { ...cleanPlan(saved), link: String(saved.link || ''), number: String(saved.number || '112'), route: String(saved.route || '') };
    // Long over: nobody needs it any more.
    theirs = plan && (plan.link === app.receivedLink || Date.now() < callTime(plan) + 72 * HOUR) ? plan : null;
    store.set('tripPlanReceived', theirs);
  }
  takeReceived();
  let theirState = theirs && planState(theirs);

  const field = (label, input) => el('label', { class: 'field' }, label, input);
  const text = (key, placeholder) => el('input', { type: 'text', maxlength: MAX_PLAN_TEXT[key], placeholder, value: String(kept[key] || ''), oninput: preview });
  const who = text('who', 'Names, and a phone number');
  const car = text('car', 'Car, number plate, where it is left');
  const other = text('other', 'Equipment, health, another route if plans change');
  const start = el('input', { type: 'datetime-local', step: 300, oninput: () => { startChosen = true; suggest(); preview(); } });
  const back = el('input', { type: 'datetime-local', step: 300, oninput: () => { backChosen = true; preview(); } });
  const wait = el('select', { onchange: preview }, WAITS.map((hours) => el('option', { value: hours, selected: hours === (WAITS.includes(kept.wait) ? kept.wait : 2) }, `${hours} h after that`)));
  const language = el('select', { onchange: () => { lang = language.value; preview(); } }, Object.entries(LANGUAGES).map(([key, label]) => el('option', { value: key, selected: key === lang }, label)));
  const problem = el('p', { class: 'error', role: 'status' });
  const message = el('div', { class: 'summary' });
  const send = navigator.share && button('Send…', () => give(true));
  const copy = button('Copy the plan', () => give(false));
  const cancel = button('Cancel', () => { changing = false; render(); });
  const form = el('div', {},
    hint('For somebody who stays at home. It tells them where you are, when you will be back and when to call for help.'),
    field('Who is going', who),
    el('div', { class: 'two' }, field('Leaving', start), field('Back by', back)),
    el('div', { class: 'two' }, field('They get help if they hear nothing', wait), field('Language of the message', language)),
    field('How you get there', car), field('Good to know', other),
    problem, message,
    hint('The message ends with a link that opens the route and these instructions. The link holds everything written here, so send it only to people you trust.'),
    el('div', { class: 'actions' }, send, copy, cancel));

  const aside = el('details', { class: 'fold-out' }, el('summary', {}, 'To somebody at home: a trip plan'), form);
  const along = el('details', { class: 'fold-out' }, el('summary', {}, 'To those coming along: a summary, or a report to print'), companions);
  let cards = false;

  /** Times that the user has not chosen follow the route. */
  function suggest() {
    if (!startChosen) start.value = FIELD(app.route.start > Date.now() ? app.route.start : Math.ceil(Date.now() / QUARTER) * QUARTER);
    const from = Date.parse(start.value);
    if (!backChosen && Number.isFinite(from)) back.value = FIELD(guessBack(from, tripHours() || 3));
  }
  const draft = () => ({ who: who.value, car: car.value, other: other.value, start: Date.parse(start.value), back: Date.parse(back.value), wait: Number(wait.value) });
  function trip() {
    const { points } = app.route;
    const [first, last] = [points[0] || app.center, points.at(-1)];
    return { name: app.placeName || (points.length > 1 ? app.route.name : ''), metres: points.length > 1 ? routeLength(points) : 0, start: first, end: points.length > 1 && distance(first, last) > ROUND_TRIP ? last : null };
  }
  function preview() {
    const values = draft();
    const plan = cleanPlan(values);
    problem.textContent = plan ? plan.back < Date.now() ? 'The time to be back has already passed.' : '' : !(values.back > values.start) ? 'Choose a time to be back that is after you leave.' : 'Trips of up to 60 days fit in a plan.';
    const good = plan && !problem.textContent;
    problem.hidden = Boolean(good);
    message.hidden = !good;
    if (good) message.textContent = planText(plan, trip(), lang);
    for (const act of [send, copy]) if (act) act.disabled = !good;
    keep();
  }
  /** What was typed stays for the next trip; the times only once the plan is with somebody. */
  function keep() {
    store.set('tripPlan', { who: who.value, car: car.value, other: other.value, wait: Number(wait.value), lang, ...(own && { ...own, sent: true }) });
  }

  async function pass(words, share) {
    if (share) {
      try {
        await navigator.share({ text: words });
        return true;
      } catch (error) {
        if (error.name === 'AbortError') return false;
      }
    }
    try {
      await navigator.clipboard.writeText(words);
      flash('Copied. Paste it into a message.');
      return true;
    } catch {
      flash('Could not copy. Select the text instead.');
      return false;
    }
  }
  async function give(share) {
    const plan = cleanPlan(draft());
    if (!plan || !await pass(`${planText(plan, trip(), lang)}\n\n${linkText(lang)}:\n${link(plan)}`, share)) return;
    own = plan;
    toldState = planState(own);
    changing = aside.open = false;
    keep();
    render();
    app.planChanged();
  }
  function over() {
    own = null;
    startChosen = backChosen = false;
    keep();
    render();
    app.planChanged();
  }
  const calendar = (events) => download('Trip plan.ics', 'text/calendar', calendarFile(events));

  function mine() {
    const state = planState(own);
    const until = planTime(own.back);
    return el('div', { class: `plan-card plan-${state}` },
      el('p', { class: 'verdict' }, { before: `Back by ${until}`, out: `Back by ${until}`, late: `You said you would be back by ${until}`, call: 'Your contact may be calling for help now' }[state]),
      el('p', {}, state === 'call' ? 'Tell them at once if you are fine, and call 112 if they already did.' : `They get help from ${planTime(callTime(own))} if they hear nothing. Tell them as soon as you are back${state === 'late' ? ', or that you are late' : ''}.`),
      el('div', { class: 'actions' },
        navigator.share && button('I am back: send…', async () => { if (await pass(homeText(lang), true)) over(); }),
        button('I am back: copy a message', async () => { if (await pass(homeText(lang), false)) over(); }),
        button('Remind me in my calendar', () => calendar([{ at: own.back, title: 'Tell that you are back', text: `Your trip plan says that you are back by now. Your contact gets help from ${planTime(callTime(own))} if they hear nothing.` }])),
        button('Change it', () => { for (const [input, value] of [[start, own.start], [back, own.back]]) input.value = FIELD(value); wait.value = own.wait; startChosen = backChosen = changing = true; render(); }),
        button('Delete', () => { if (confirm('Delete the plan here? Whoever has it still waits for you to tell that you are back.')) over(); })),
      hint('A web page cannot remind you when it is closed, but your calendar can. If you change your plans, send the new one.'));
  }
  function fromLink() {
    const state = planState(theirs);
    const name = theirs.who || 'Somebody';
    const [until, help] = [planTime(theirs.back), planTime(callTime(theirs))];
    const here = theirs.link === app.receivedLink;
    if (here) {
      // Kept with the plan, for when it is opened later without the link.
      const { points } = app.route;
      const [from, to] = [points[0] || app.center, points.at(-1)].map((point) => point && `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`);
      theirs.route = [app.placeName, points.length > 1 ? `${formatDistance(routeLength(points))} from ${from} to ${to}` : from].filter(Boolean).join(', ');
      theirs.number = inFinland(points[0] || app.center) ? '112' : 'the emergency number of that country (112 in Europe)';
      store.set('tripPlanReceived', theirs);
    }
    const { number } = theirs;
    const facts = [['Leaves', planTime(theirs.start)], ['Back by', until], ['Get help from', help], theirs.route && ['Where', theirs.route], theirs.car && ['Getting there', theirs.car], theirs.other && ['Good to know', theirs.other]].filter(Boolean);
    return el('div', { class: `plan-card plan-${state}` },
      el('p', { class: 'verdict' }, `Trip plan of ${name}`),
      el('p', {}, { before: 'Not left yet.', out: `On the way. There is nothing to do before ${until}.`, late: `Late by ${passed(theirs.back)}. Call them now. If you hear nothing by ${help}, call ${number}.`, call: `Should have been back ${passed(theirs.back)} ago. If you have heard nothing and they do not answer, call ${number} now and tell them what is here.` }[state]),
      state === 'call' && el('a', { class: 'call', href: 'tel:112' }, 'Call 112'),
      el('dl', { class: 'facts-list' }, facts.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, value)])),
      el('div', { class: 'actions' },
        !here && theirs.link && button('Show it on the map', () => { location.hash = theirs.link; }),
        button('Remind me in my calendar', () => calendar([
          { at: theirs.back, title: `${name}: should be back`, text: `If you have heard nothing, call them. If they do not answer, get help from ${help}.` },
          { at: callTime(theirs), title: `${name}: no word? Call for help`, text: `If you have heard nothing and they do not answer, call ${number} and tell them what is in the trip plan.\n${facts.map((fact) => fact.join(': ')).join('\n')}` }])),
        button('They are back', () => { theirs = null; store.set('tripPlanReceived', null); render(); app.planChanged(); })),
      hint('This page cannot see where they are or whether they are back: only they can tell you. It cannot remind you when it is closed either, so add the reminders to your calendar.'));
  }

  function render() {
    const editing = !own || changing;
    if (editing) {
      suggest();
      cancel.hidden = !changing;
      preview();
    }
    if (changing) aside.open = true;
    aside.hidden = !editing;
    // The fields stay in the page, so that typing in them is not cut short.
    const now = [theirs && fromLink(), own && !changing && mine()].filter(Boolean);
    if (!now.length && !cards && aside.isConnected) return;
    cards = now.length > 0;
    bodies.tripplan(own ? `back by ${planTime(own.back)}` : theirs ? 'from a link' : '', ...now, aside, along);
  }

  /** Now and then: tells when a time has passed while the page is open. */
  function tick() {
    let changed = false;
    if (own && planState(own) !== toldState) {
      toldState = planState(own);
      changed = true;
      if (toldState === 'late') flash('You said you would be back by now. Tell your contact how it goes.');
    }
    if (theirs && planState(theirs) !== theirState) {
      theirState = planState(theirs);
      changed = true;
      if (theirState !== 'out') flash(`${theirs.who || 'Somebody'} should have been back. See the trip plan on the Plan tab.`);
    }
    if (changed) { render(); app.planChanged(); }
  }
  /** For the Area tab: [value, note] or null. */
  function card() {
    const plan = theirs || own;
    if (!plan) return null;
    const state = planState(plan);
    return [{ before: 'Planned', out: 'On the way', late: 'Late', call: 'Get help' }[state], `${theirs ? theirs.who || 'from a link' : 'you'}, back by ${planTime(plan.back)}`];
  }
  /** 'home': the plan for somebody at home. 'along': the summary for those who come along. */
  function open(which) {
    aside.open = which === 'home';
    along.open = which === 'along';
  }
  return { renderers: { tripplan: render }, open, card, tick, backBy: () => (own && own.back > Date.now() ? own.back : null) };
}
