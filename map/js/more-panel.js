// The sections of the Traffic, Places and News tabs that load when they are looked at.
import { trailsFor } from './config.js';
import { reachOf } from './services.js';
import { A_WALK, dailyNeeds, dailyText, walkText } from './daily.js';
import { hasLayer, hasSection } from './coverage.js';
import { hasOulu, spacesText } from './oulu.js';
import { PATH_AGES, sumPaths } from './upkeep.js';
import { ACCIDENT_KINDS, harmText, ofAccidents, repeatedPlaces, YEARS } from './accidents.js';
import { peopleText, POPULATION_YEAR, POSTAL_YEAR, thousands } from './people.js';
import { BOATING_REACH } from './boating.js';
import { HERITAGE, HERITAGE_REACH, heritageText, ofHeritage } from './heritage.js';
import { facilitiesText, inSeason } from './facilities.js';
import { SPORTS, isOn, sportWords, sportsText } from './sports.js';
import { STATION_AIR, airStep, seaAhead } from './air.js';
import { CHARGING_REACH, POWERS, toPlace } from './charging.js';
import { createHappeningsSection, whenParts } from './happenings-panel.js';
import { calm, none } from './folds.js';
import { shortReading } from './camera.js';
import { cameraImage, localText } from './sources.js';
import { dayLabel } from './conditions.js';
import { describeIce, describeLevel, flowColor, seaWords } from './layers.js';
import { isSlow, CONDITIONS, roadsAt, speedsText } from './live.js';
import { busNoticesText, cityOfFeed, feedsNear, isFresh, lineChanged } from './transit-notices.js';
import { LIGHT_COLORS, lightsText, sortLights, waitText } from './lights.js';
import { closuresText, drivingText, pathsText, isMuch, poorRoads, poorTimes, sortNotices, speedText } from './roads-now.js';
import { isForeign } from './headlines.js';
import { byEffect, firstStories } from './security.js';
import { hasEvents, newsLinks, tagOf } from './media.js';
import { byName, stationText, takeable } from './rentals.js';
import { airOn, groupSigns, limitsOn, signsText } from './road-signs.js';
import { myRides, rideKey, ridesHere } from './kept.js';
import { departureTime, groupRides, inReach, lateness, leavesIn, linesOf, nextRide, nextRides, trackOf, walkMinutes } from './transit.js';
import { compassPoint, direction, distance, el, formatAgo, formatClock, formatDay, formatDistance, formatReach, formatTemp, formatTime, inFinland, formatComing, finePrint } from './util.js';

const USUAL_AIR = 60; // the European index; up to here, moderate, everybody can be outdoors as usual
/** Activities for which the state of lakes and the sea is a main thing. */
const ON_WATER = ['swimming', 'skiing'];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function createMoreSections(app, bodies, { pending, near, hint, button, linkButton, row, outside, shortList, placeState, steady }) {
  /** Outside Finland nobody has looked. */
  const nothing = () => (inFinland(app.center) ? 'none here' : 'not shown here');
  const dot = (color) => el('i', { class: 'dot', style: `background:${color}` });
  const list = (section, items, draw, limit, id) => shortList(section, items, draw, { limit, id });
  /** A button that shows or hides a section's things on the map. */
  const onMap = (layer) => button(app.layers.has(layer) ? 'Hide from the map' : 'Show on the map', () => app.toggleLayer(layer), { 'aria-pressed': String(app.layers.has(layer)) });

  /** The city's traffic lights, in and around Oulu only. */
  function cityLights() {
    const { data, state } = app.sources.lights;
    const wait = pending('lights');
    if (wait) return [el('h3', {}, 'City streets'), wait];
    const inside = near(data || []);
    const heavy = sortLights(inside).filter((one) => one.level > 0);
    return inside.length ? [el('h3', {}, 'City streets'),
      el('p', {}, heavy.length ? `Heavier than normal on ${heavy.length} of ${inside.length} ways to traffic lights.` : `Normal on all ${inside.length} ways to traffic lights.`),
      heavy.length > 0 && list('flow', heavy, (one) => row(el('span', {}, dot(LIGHT_COLORS[one.level]), linkButton(one.name, () => app.showLight(one))), `${formatDistance(one.distance)} ${direction(app.center, one)}, coming from the ${one.from}: ${waitText(one)}`), 5, 'lights'),
      finePrint('How long one waits at the lights now, measured by the City of Oulu. What is normal is the city’s own judgement.')]
      : state === 'ready' ? [el('h3', {}, 'City streets'), hint('No traffic light here has reported in the last half an hour.')] : [];
  }

  function flow() {
    const city = hasOulu(app.center);
    const streets = city ? cityLights() : [];
    const wait = pending('flow');
    if (wait) return bodies.flow('', wait, ...streets);
    const inside = near(app.sources.flow.data).sort((a, b) => a.free - b.free);
    const slow = inside.filter(isSlow).length;
    const busy = city ? near(app.sources.lights.data || []).filter((one) => one.level > 0).length : 0;
    const unread = city && !app.sources.lights.data;
    const said = [slow > 0 && `${slow} of ${inside.length} slow`, busy > 0 && `${busy} busy ${busy === 1 ? 'light' : 'lights'}`].filter(Boolean).join(', ');
    const lights = city ? near(app.sources.lights.data || []).length : 0;
    return bodies.flow((said && (isMuch(slow, inside.length) || isMuch(busy, lights) ? said : calm(said))) || (unread ? (app.sources.lights.state === 'error' ? 'city streets did not load' : '') : inside.length || city ? calm('normal') : none('not measured here')), city && el('h3', {}, 'Main roads'),
      inside.length ? [!slow && el('p', {}, `Traffic flows normally at ${inside.length === 1 ? 'the only counter' : `all ${inside.length} counters`}.`), list('flow', inside, (s) => row(el('span', {}, dot(flowColor(s.free)), linkButton(s.name, () => app.showHere('flow', s))), `${speedsText(s.speeds)}, ${s.free} % of the speed on a clear road, ${formatAgo(new Date(s.time).getTime())}`), Math.min(6, slow))]
        : hint('No traffic counters in this area. These cover main roads in Finland only.'), ...streets, el('div', { class: 'actions' }, onMap('flow')));
  }

  const at = (ms) => formatClock(ms);
  const poorLine = (road) => {
    const { first: level, label, words } = poorTimes(road.steps, at);
    return el('span', { class: 'dim' }, dot(Object.values(CONDITIONS)[level].color), `${label} ${words}`);
  };

  /** What needs a look, a line each, and in one line everything that is as it should be. Each is the way to its section. */
  /** A picture is read once it is swiped into view: those of the city of Oulu come in full size only. */
  const inView = new IntersectionObserver((seen) => seen.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.src = target.dataset.src;
    inView.unobserve(target);
  }), { rootMargin: '0px 30px' });
  const pictureRows = {};
  /** Small pictures to swipe through. The row lives on between redraws while nothing changes, so the pictures do not flicker. items: {src, title, detail, run or href, credit} */
  function pictureRow(name, label, items) {
    if (!items.length) return null;
    const key = [Math.floor(Date.now() / 600000), ...items.map((item) => `${item.src} ${item.title} ${item.detail}`)].join('|');
    if (pictureRows[name]?.key !== key) {
      pictureRows[name]?.node.querySelectorAll('img').forEach((img) => inView.unobserve(img));
      const node = el('div', { class: 'camera-strip road-strip', role: 'group', 'aria-label': label }, items.map(({ src, title, detail, run, href, credit }) => el(href ? 'a' : 'button', { class: 'thumb', title: credit || null, ...(href ? { href, target: '_blank', rel: 'noopener' } : { type: 'button', onclick: run }) },
        el('img', { 'data-src': src, alt: '' }), el('span', {}, title), el('span', { class: 'dim' }, detail))));
      node.querySelectorAll('img').forEach((img) => inView.observe(img));
      pictureRows[name] = { key, node };
    }
    return pictureRows[name].node;
  }
  /** Draws a section with rows to swipe through: they stay where they were, and so does the keyboard. */
  function redraw(key, draw) {
    const { body } = bodies[key];
    const held = body.contains(document.activeElement) && document.activeElement;
    const swiped = ['.road-strip', '.next-rides', '.line-chips'].map((one) => [one, body.querySelector(one)?.scrollLeft || 0]);
    draw();
    for (const [one, left] of swiped) if (left && body.querySelector(one)) body.querySelector(one).scrollLeft = left;
    if (held && !body.contains(document.activeElement)) (held.isConnected ? held : held.dataset.ride && body.querySelector(`[data-ride="${CSS.escape(held.dataset.ride)}"]`))?.focus?.({ preventScroll: true });
  }
  /** The nearest cameras, the kept ones first. */
  function camerasNow() {
    const { state, data } = app.sources.cameras;
    const all = state === 'ready' ? near(data) : [];
    const kept = app.keptCameras.flatMap((id) => all.filter((camera) => camera.id === id));
    return pictureRow('cameras', 'Nearest road cameras', [...kept, ...all.filter((camera) => !kept.includes(camera))].slice(0, 10).map((camera) => ({
      src: cameraImage(camera.presets[0], true), title: `${kept.includes(camera) ? '★ ' : ''}${camera.name}`, detail: shortReading(camera, app.sources.stations.data || []) || formatDistance(camera.distance), run: () => app.openCamera(camera, undefined, 0, near(app.sources.cameras.data)) })));
  }
  const isMine = (d) => app.keptRides.some((one) => rideKey(one) === rideKey(d));
  const starred = () => el('span', { class: 'star' }, el('span', { 'aria-hidden': 'true' }, '★ '), el('span', { class: 'unseen' }, 'Kept: '));
  const unread = ({ stopId }) => Boolean(app.sources.departures.data.mine?.failed.includes(stopId));
  /** Kept lines are there even when nothing leaves soon, and say that they run on time too. */
  const rideRow = (rides) => el('div', { class: 'next-rides', role: 'group', 'aria-label': 'Next departures' }, rides.map((d) => {
    const kept = isMine(d);
    const lost = d.dropped?.at(-1);
    const wrong = lost ? `${departureTime(lost)} cancelled` : d.cancelled || Math.abs(d.late) > 0 ? lateness(d) : null;
    return el('button', { type: 'button', 'data-ride': `${d.line}|${d.to}`, onclick: () => (d.time ? app.showHere('departure', d) : app.jump('roads', 'departures')) },
      el('span', {}, kept && starred(), el('span', { class: `line line-${d.mode.toLowerCase().replace(/ /g, '-')}` }, d.line || d.number || d.mode), ' ', el('b', { class: d.cancelled ? 'gone' : null }, d.time ? leavesIn(d) : unread(d) ? 'not read' : 'none soon')),
      el('span', { class: 'to' }, d.to || d.mode),
      el('span', { class: 'dim' }, wrong ? [el('span', { class: lost || d.cancelled || d.late > 2 || d.late < -1 ? 'warn' : null }, wrong), ', '] : kept && d.late === 0 && 'on time, ', d.time ? `${d.stop}, ${formatDistance(d.distance)}` : d.stop));
  }));
  /** The next of each kept line that belongs to this area. */
  const keptRides = () => { const { list: coming, mine } = app.sources.departures.data; return myRides(ridesHere(app.keptRides, app.center), [...coming, ...(mine?.list || [])]); };

  /** The place of a row to swipe through while it is on its way. */
  const emptyRow = (name, one) => el('div', { class: `${name} empty-row`, 'aria-hidden': 'true' }, [one(), one(), one()]);

  const emptyThumb = () => el('span', { class: 'thumb' }, el('img', { alt: '' }), el('span', {}, 'Picture'), el('span', { class: 'dim' }, 'loading…'));

  function roadsnow() {
    const { roadcond: roads, traffic: notices, signs: screens, flow: counters, departures: rides } = app.sources;
    const line = (label, section, source, read) => {
      const { state, data } = source;
      // Saved for use offline, or the refresh fails: what it says may no longer hold, so it says how old it is and wears no colour.
      const old = source.oldFrom ?? (source.failing ? source.read : null);
      const said = state === 'ready' ? read(data) : { text: state === 'error' ? 'did not load' : 'loading…' };
      return said && { label, failed: state === 'error' && source, open: () => app.jump('roads', section), waits: !['ready', 'error'].includes(state), quiet: said.quiet && !old, node: () => el('button', { type: 'button', class: 'brief-row', onclick: () => app.jump('roads', section) }, el('span', { class: 'dim' }, label),
        el('span', {}, said.level >= 0 && dot(old ? 'var(--text-muted)' : Object.values(CONDITIONS)[said.level].color), said.text, old && el('span', { class: 'warn' }, ` (old: read ${formatTime(old)})`))) };
    };
    const local = hasSection('roadcond', app.center, app.radius);
    const ridesWait = !['ready', 'error'].includes(rides.state) && !rides.data;
    const fresh = rides.state === 'ready' && !rides.oldFrom && !rides.failing;
    const soon = fresh ? [...keptRides(), ...nextRides(groupRides(rides.data.list)).filter((d) => !isMine(d))] : [];
    const lines = [
      ...(local ? [line('Driving', 'roadcond', roads, (data) => drivingText(data, at, Date.now(), app.keptRoads) || { text: 'No road forecast here' }),
        line('Closures', 'traffic', notices, (data) => {
          const said = closuresText(sortNotices(near(data), Date.now()), formatDistance);
          return data.cityFailed && !said.level ? { text: `${said.text} on the main roads. The city’s streets were not read` } : said;
        }),
        line('Signs', 'signs', screens, (data) => signsText(near(data), formatDistance)),
        line('Speed', 'flow', counters, (data) => speedText(near(data)))] : []),
      hasOulu(app.center) && line('City lights', 'flow', app.sources.lights, (data) => lightsText(near(data || [])) || { text: 'No recent answer from the lights' }),
      hasOulu(app.center) && line('Paths', 'traffic', notices, (data) => (data.cityFailed ? { text: 'The city’s notices did not load' } : pathsText(sortNotices(near(data), Date.now()), formatDistance))),
      soon.length === 0 && !ridesWait && line('Next ride', 'departures', rides, ({ list: coming, reach }) => {
        const next = nextRide(groupRides(coming));
        return { text: next ? `${inTime(next)}: ${next.mode} ${next.line}${next.to ? ` to ${next.to}` : ''}, from ${next.stop}, ${formatDistance(next.distance)}` : `None found within ${formatReach(reach)}` };
      }),
      feedsNear(app.center, app.radius).length > 0 && line('Changes', 'departures', app.sources.changes, (data) => busNoticesText(data || []))].filter(Boolean);
    const broken = lines.filter((one) => one.failed);
    const again = () => new Set(broken.map((one) => Object.keys(app.sources).find((key) => app.sources[key] === one.failed))).forEach((key) => app.load(key));
    const first = lines[0]?.label === 'Driving' && !lines[0].failed && (lines[0].waits || !(lines[0].quiet && lines.filter((one) => one.quiet).length > 1)) ? lines.shift().node() : null;
    const waits = lines.filter((one) => one.waits);
    // Until the quick ones have answered, one row says what is on its way.
    if (steady.waits('roadsnow', app.center, waits.length > 0, app.isTab('roads'))) lines.forEach((one) => { if (!one.failed && !one.waits) { one.waits = true; one.quiet = false; waits.push(one); } });
    const quiet = lines.filter((one) => one.quiet);
    const together = quiet.length > 1 || (quiet.length === 1 && waits.length > 0);
    const cams = camerasNow() || (app.sources.cameras.state === 'loading' && local && emptyRow('camera-strip road-strip', emptyThumb));
    redraw('roadsnow', () => bodies.roadsnow('', el('div', { class: 'brief' }, first, soon.length > 0 ? rideRow(soon) : ridesWait && emptyRow('next-rides', () => el('button', { type: 'button', disabled: true }, el('span', {}, 'Bus'), el('span', { class: 'to' }, 'loading…'), el('span', { class: 'dim' }, '…'))), cams,
      broken.length > 0 && el('div', { class: 'brief-row' }, el('span', { class: 'dim' }, 'Missing'), el('span', {}, `${broken.map((one) => one.label).join(', ')} did not load. `, button('Try again', again))),
      steady.order('roadsnow', lines.filter((one) => !one.waits && !one.failed && (!together || !one.quiet)), ({ label }) => label, app.isTab('roads')).map((one) => one.node()),
      // One row for what is fine and what has not answered, so that a name moves over to the other side and nothing else does.
      (together || waits.length > 0) && el('div', { class: 'brief-row' }, el('span', { class: 'dim' }, together ? 'All fine' : 'Loading'),
        el('span', {}, together && [dot(Object.values(CONDITIONS)[0].color), quiet.flatMap(({ label, open }, i) => [i > 0 && ', ', button(label, open, { class: 'link' })])].flat(),
          waits.length > 0 && el('span', { class: 'dim' }, `${together ? '. Loading: ' : ''}${waits.map((one) => one.label).join(', ')}`))))));
  }

  /** What the screens beside the main roads say. The same words on many signs are one row. */
  function signs() {
    const wait = pending('signs');
    if (wait) return bodies.signs('', wait);
    const inside = near(app.sources.signs.data);
    const said = groupSigns(inside);
    const warn = said.filter((one) => one.level > 0).reduce((sum, one) => sum + one.signs.length, 0);
    const limits = limitsOn(inside);
    const air = airOn(inside);
    const on = (n) => `${n} ${n === 1 ? 'sign' : 'signs'}`;
    const heading = said[0]?.words.length < 26 ? said[0].words.toLowerCase() : `${on(warn)} ${warn === 1 ? 'warns' : 'warn'}`;
    return bodies.signs(warn ? (said[0].level > 1 ? heading : calm(heading)) : inside.length ? calm('nothing special') : none('none here'), inside.length ? [
      said.length > 0 && list('signs', said, ({ words, level, foreign, signs: [first, ...others] }) => row(
        el('span', {}, level > 0 && dot(Object.values(CONDITIONS)[level].color), el('span', foreign ? { lang: 'fi' } : {}, linkButton(words, () => app.showMoving('signs', first)))),
        `${others.length ? `${on(others.length + 1)}, the nearest ` : ''}${formatDistance(first.distance)} away${first.road ? ` on road ${first.road}` : ''}${first.since ? `, since ${formatTime(first.since)}` : ''}`), 6),
      limits.length > 0 && el('p', {}, `Speed limits shown: ${limits.map(([limit, count], i) => `${limit} km/h on ${i ? count : on(count)}`).join(', ')}.`),
      air && el('p', {}, `${air}.`),
      el('div', { class: 'actions' }, onMap('signs')),
      finePrint('Each sign is for one direction of the road. Signs that are dark or faulty are left out. From Fintraffic.'),
    ] : hint('No electronic signs in this area. They stand beside some of the busiest main roads.'));
  }

  function roadcond() {
    const wait = pending('roadcond');
    if (wait) return bodies.roadcond('', wait);
    const roads = roadsAt(app.sources.roadcond.data, Date.now());
    if (!roads.length && app.sources.roadcond.data.length) return bodies.roadcond('old', hint('The road forecast that was read has run out.'));
    const worst = (road) => Math.max(...road.steps.map((step) => CONDITIONS[step.condition].level));
    const isKept = ({ id }) => app.keptRoads.includes(id);
    const sorted = [...roads].sort((a, b) => isKept(b) - isKept(a) || worst(b) - worst(a));
    const bad = roads.filter((road) => worst(road) > 0).length;
    const poor = poorRoads(roads, at, Date.now());
    const count = poor && `${bad} of ${roads.length} poor${poor.already ? '' : ` from ${at(poor.start)}`}`;
    return bodies.roadcond(poor ? (poor.near ? count : calm(count)) : calm(roads.length ? 'all normal' : 'no forecast here'),
      roads.length ? [!bad && el('p', {}, `Normal on ${roads.length === 1 ? 'the main road' : `all ${roads.length} main roads`} until ${formatClock(Math.min(...roads.map((road) => new Date(road.steps.at(-1).time).getTime())))}.`), list('roadcond', sorted, (road) => row(el('span', {}, isKept(road) && starred(), linkButton(road.name, () => app.showRoad(road))),
        worst(road) === 0 ? el('span', { class: 'dim' }, dot(CONDITIONS.NORMAL_CONDITION.color), `Normal until ${formatClock(new Date(road.steps.at(-1).time).getTime())}, road ${formatTemp(road.steps[0].road)}, then ${formatTemp(road.steps.at(-1).road)}`)
        : poorLine(road)), Math.min(5, bad)), hint('Tap a road and keep it with ☆ to see it first.')]
        : hint('No road forecasts in this area. These cover main roads in Finland only.'));
  }

  /** The walkways and cycleways of Oulu. Nothing elsewhere. */
  function pathWork() {
    if (!hasOulu(app.center)) return {};
    const title = el('h3', {}, 'Walkways and cycleways');
    const wait = pending('paths');
    const rest = el('h3', {}, 'Machines at work');
    if (wait) return { body: [title, wait, rest] };
    const paths = app.sources.paths.data;
    if (!paths.length) return {};
    const { km, share, latest } = sumPaths(paths);
    return { text: latest ? `paths ${formatTime(latest)}` : '', body: [title,
      el('p', {}, `${share} % of ${km < 10 ? km.toFixed(1) : Math.round(km)} km maintained in the last 24 h${latest ? `, latest ${formatTime(latest)}` : ''}.`),
      el('div', { class: 'legend' }, PATH_AGES.flatMap(([, color, words]) => [el('i', { style: `background:${color}` }), words])),
      el('div', { class: 'actions' }, onMap('paths')),
      finePrint('The main paths in the Oulu region. The service does not say whether it was ploughing, gritting or something else. From ', outside('https://www.oulunliikenne.fi/', 'Oulunliikenne'), ' (CC BY 4.0).'), rest] };
  }

  function maintenance() {
    const wait = pending('maintenance');
    if (wait) return bodies.maintenance('', wait, pathWork().body);
    const inside = near(app.sources.maintenance.data).sort((a, b) => new Date(b.time) - new Date(a.time));
    const { text, body } = pathWork();
    return bodies.maintenance(text || inside.length ? calm(text || `${inside.length} in the last hour`) : none(nothing()),
      body, inside.length ? list('maintenance', inside, (m) => row(linkButton(m.tasks || 'Maintenance', () => app.showHere('maintenance', m)), `${formatAgo(new Date(m.time).getTime())}, ${formatDistance(m.distance)}`), 6)
        : hint('No ploughs, gritters or other machines reported here in the last hour. This covers state roads and some towns in Finland.'));
  }

  /** One announcement of the bus companies, in Finnish. */
  function busNotice(one) {
    const now = Date.now();
    const when = [one.start > now && `from ${formatDay(one.start)}`, one.end && `until ${formatDay(one.end)}`].filter(Boolean).join(' ');
    const facts = [one.effect, one.lines.length > 0 && `${one.lines.length === 1 ? 'line' : 'lines'} ${one.lines.slice(0, 8).join(', ')}${one.lines.length > 8 ? '…' : ''}`, when].filter(Boolean).join(' · ');
    const title = one.url ? outside(one.url, one.title) : one.title;
    return row(el('span', {}, one.weight > 0 && dot(one.weight > 1 ? '#ef4444' : '#facc15'), el('span', { lang: 'fi' }, title)), facts,
      one.text && el('details', {}, el('summary', {}, 'What it says'), el('p', { lang: 'fi' }, one.text)));
  }
  function busNotices() {
    const { state, data, oldFrom } = app.sources.changes;
    if (!feedsNear(app.center, app.radius).length) return [];
    const wait = pending('changes');
    if (wait) return [el('h3', {}, 'Changes to local transport'), wait];
    if (state === 'ready' && !data) return [];
    const fresh = data.filter((one) => isFresh(one));
    const older = data.filter((one) => !isFresh(one));
    return [el('h3', {}, 'Changes to local transport'),
      oldFrom && el('p', { class: 'warn' }, `Old: read ${formatTime(oldFrom)}`),
      fresh.length ? list('departures', fresh, busNotice, 3, 'changes') : hint('Nothing new announced.'),
      older.length > 0 && el('details', {}, el('summary', {}, `${plural(older.length, 'longer-lasting change')}`), el('ul', { class: 'rows' }, older.slice(0, 40).map(busNotice))),
      finePrint(`Announced by the bus companies of ${[...new Set(feedsNear(app.center, app.radius).map(cityOfFeed))].join(', ')}, in Finnish. From `, outside('https://www.oulunliikenne.fi/', 'Oulunliikenne'), '.')];
  }

  const inTime = (d) => { const text = leavesIn(d); return / min$/.test(text) ? `in ${text}` : text; };
  /** A row as on the boards at the stops: the line, where it goes, and how soon. */
  const ride = (d, where, note) => {
    const { later, dropped } = d;
    const soon = leavesIn(d);
    const trouble = d.cancelled || d.late > 2;
    const clocks = [...(/^now$| min$/.test(soon) ? [d] : []), ...later].slice(0, 3).map((one) => departureTime(one));
    return el('li', {}, el('button', { type: 'button', class: 'ride', 'data-ride': `${d.mode}|${d.line || d.number}|${d.to}`, onclick: () => app.showHere('departure', d) },
      el('span', { class: `line line-${d.mode.toLowerCase().replace(/ /g, '-')}` }, d.line || d.number || d.mode),
      el('span', { class: 'ride-to' }, el('b', {}, isMine(d) && starred(), d.to || d.mode), el('span', { class: 'dim' }, [d.name || d.mode, !trouble && lateness(d), where].filter(Boolean).join(', ')),
        trouble && el('span', { class: 'error' }, lateness(d)),
        d.before && el('span', { class: 'dim' }, `One before it: ${leavesIn(d.before)}, too soon on foot`),
        dropped.length > 0 && el('span', { class: 'error' }, `${dropped.map((one) => departureTime(one)).join(', ')} cancelled`), note && el('span', { class: 'warn' }, note)),
      el('span', { class: 'ride-in' }, el('b', { class: d.cancelled ? 'gone' : null }, soon), clocks.length > 0 && el('span', { class: 'dim' }, clocks.join('  ')))));
  };

  /** From the nearest station that has any, with where they stop on the way. */
  function trains() {
    const { data } = app.sources.trainRides;
    if (!data?.rail) return [];
    const coming = data.list.filter((d) => d.time > Date.now() - 60000);
    const near = Math.min(...coming.map((d) => d.distance));
    const mine = coming.filter((d) => d.distance === near);
    if (!mine.length || near > app.radius) return [];
    const via = ({ calls }) => { const between = calls.slice(0, -1); return between.length ? `via ${(between.length > 3 ? [0, 1, 2].map((i) => between[Math.round((i + 1) * between.length / 4)]) : between).map(({ name }) => name).join(', ')}` : ''; };
    return [el('h3', {}, `Trains from ${mine[0].stop}, ${formatDistance(near)}`),
      list('departures', groupRides(mine), (d) => ride(d, [d.track && `track ${d.track}`, via(d)].filter(Boolean).join(', ')), 3, 'trainRides'),
      finePrint('Timetables and live times: ', outside('https://www.digitraffic.fi/en/railway-traffic/', 'Fintraffic / digitraffic.fi'), ' (CC BY 4.0). To find one by where it stops, search for example “train Tampere”.')];
  }

  const MANY_LINES = 6;
  let onlyLine = null; // 'Bus|5', the one somebody looks for
  /** The lines that leave here, to pick one from. */
  const lineChips = (lines) => lines.length >= MANY_LINES && el('div', { class: 'chips kind-chips line-chips', role: 'group', 'aria-label': 'Only one line' }, lines.map(({ key, mode, line: number }) => el('button', {
    type: 'button', class: 'chip', 'data-ride': key, 'aria-pressed': String(key === onlyLine), 'aria-label': `${number}, ${mode.toLowerCase()}`,
    onclick: () => { onlyLine = key === onlyLine ? null : key; departures(); },
  }, el('span', { class: `line line-${mode.toLowerCase().replace(/ /g, '-')}` }, number))));
  const departures = () => redraw('departures', drawDepartures);
  function drawDepartures() {
    const wait = pending('departures');
    if (wait) return bodies.departures('', wait, ...trains(), ...busNotices());
    const { data: changes } = app.sources.changes;
    const { list: coming, reach } = app.sources.departures.data;
    const source = finePrint('Timetables: ', outside('https://transitous.org/sources/', 'Transitous and its sources'), '.');
    // The trains of Finland have a list of their own, which knows more about them.
    const theirs = trains();
    const local = theirs.length ? coming.filter((d) => d.mode !== 'Train') : coming;
    const lines = linesOf(local);
    if (!lines.some(({ key }) => key === onlyLine)) onlyLine = null;
    const mine = onlyLine ? [] : keptRides();
    const rides = [...mine.filter((d) => d.time), ...inReach(groupRides(local.filter((d) => !onlyLine || `${d.mode}|${d.line}` === onlyLine))).filter((d) => onlyLine || !isMine(d))];
    const silent = mine.filter((d) => !d.time);
    const first = nextRide(rides);
    return bodies.departures(first ? `${inTime(first)}, ${formatDistance(first.distance)} away` : 'none soon',
      lineChips(lines),
      rides.length ? list('departures', rides, (d) => ride(d, `${d.stop}${trackOf(d)}, ${formatDistance(d.distance).replace(' ', '\u00a0')}`, d.tooSoon ? `${walkMinutes(d)} min on foot, so too soon` : lineChanged(changes, d.line) && 'changes on this line, see below'), Math.max(5, mine.length))
        : hint(`No departures found within ${formatReach(reach)}. A larger radius looks further.`),
      silent.map((d) => el('p', {}, starred(), `${d.mode} ${d.line} to ${d.to} from ${d.stop}: ${unread(d) ? 'did not load' : 'nothing leaves soon'}. `, linkButton('Stop keeping it', () => app.keepRide(d)))),
      rides.length > 0 && !app.keptRides.length && hint('Tap the line you use and keep it with ☆ to see it first.'), source, ...(onlyLine ? [] : theirs), ...busNotices());
  }

  /** Only the garages of Oulu tell how full they are. */
  function garages() {
    if (!hasOulu(app.center)) return bodies.garages(calm('not known here'));
    const wait = pending('garages');
    if (wait) return bodies.garages('', wait);
    const inside = near(app.sources.garages.data);
    const free = inside.reduce((sum, one) => sum + one.free, 0);
    return bodies.garages(inside.length ? calm(`${free} in ${plural(inside.length, 'garage')}`) : none('none here'),
      inside.length ? list('garages', inside, (one) => row(linkButton(one.name, () => app.showHere('garage', one)), el('span', { class: one.free ? 'dim' : 'warn' }, `${spacesText(one)}, ${formatDistance(one.distance)} away`)), 6)
        : hint('No garage inside the area tells how full it is.'),
      finePrint('Counted by the garages, every 5 to 20 minutes. From ', outside('https://www.oulunliikenne.fi/', 'Oulunliikenne'), ' (CC BY 4.0).'));
  }

  function rentals() {
    const wait = pending('rentals');
    if (wait) return bodies.rentals('', wait);
    const { reach, ...found } = app.sources.rentals.data;
    const stations = takeable({ vehicles: [], stations: found.stations });
    const [nearest] = takeable(found);
    // One line for each operator, then the stations.
    const rows = [
      ...byName(found.vehicles).map(({ name, count, nearest: one }) => row(linkButton(name, () => app.showMoving('rentals', one)), `${count} free, nearest ${formatDistance(one.distance)} away`)),
      ...stations.map((one) => row(linkButton(one.name, () => app.showMoving('rentals', one)), `${stationText(one)}, ${formatDistance(one.distance)}`))];
    return bodies.rentals(nearest ? calm(`nearest ${formatDistance(nearest.distance)} away`) : none(`none within ${formatReach(reach)}`),
      rows.length ? [list('rentals', rows, (one) => one, 5), el('div', { class: 'actions' }, onMap('rentals'))]
        : hint(found.stations.length || found.stored ? 'The bikes here seem to be put away for now, as city bikes in Finland are in winter.' : `No shared bikes or scooters found within ${formatReach(reach)} of the centre.`),
      finePrint('Only operators with open data are here. From ', outside('https://transitous.org/sources/', 'Transitous and its sources'), '.'));
  }

  /** Outside the Helsinki region: where the places are, and who tells whether they are in use. */
  function registered(items) {
    const isMain = ['skiing', 'swimming'].includes(app.activity);
    const text = facilitiesText(items);
    const kinds = ['ski', 'ice', 'swim', 'sled'].sort((a, b) => (app.activity === 'swimming' ? (b === 'swim') - (a === 'swim') : 0));
    const city = hasOulu(app.center);
    return bodies.sports(isMain ? text : calm(text),
      el('p', {}, 'Where they are, not whether they are in use now. ', city
        ? ['For that, see the city’s own ', outside('https://oulu.fluentprogress.fi/outdoors/', 'map of maintained tracks and rinks'), ' and its ', outside('https://www.ouka.fi/latukamerat', 'ski track cameras'), '.']
        : ['For ski tracks, see ', outside('https://ladulle.fi/', 'Ladulle.fi'), ' or the municipality’s own pages.']),
      items.partly && el('p', { class: 'warn' }, 'A part of the register did not answer, so some are missing. ', button('Try again', () => app.load('sports'))),
      kinds.flatMap((kind) => {
        const all = items.filter((item) => item.kind === kind);
        if (!all.length) return [];
        return [el('h3', {}, { ski: 'Ski tracks', ice: 'Skating', swim: 'Swimming places', sled: 'Sledding hills' }[kind], ` (${all.length})`),
          list('sports', kind === 'swim' ? inSeason(all) : all, (item) => row(linkButton(item.name, () => app.showMoving('sports', item)), [item.facts, `${formatDistance(item.distance)} away`].filter(Boolean).join(', ')), 4, `sports-${kind}`)];
      }),
      items.length > 0 && el('div', { class: 'actions' }, onMap('sports'),
        button(app.layers.has('trails') ? `Hide the ${trailsFor(app.activity).what}` : `Draw the ${trailsFor(app.activity).what}`, () => app.toggleLayer('trails'), { 'aria-pressed': String(app.layers.has('trails')) })),
      finePrint(`Within ${formatReach(items.reach)}. The distance to a track is to its nearest point. From Finland’s register of sports facilities, `, outside('https://www.lipas.fi/', 'LIPAS'), ', University of Jyväskylä (CC BY 4.0).'));
  }

  function sports() {
    if (!hasSection('sports', app.center, app.radius)) return bodies.sports(calm('not known here'), hint('Known in Finland only.'));
    const wait = pending('sports');
    if (wait) return bodies.sports('', wait);
    const items = app.sources.sports.data;
    if (items.listed) return registered(items);
    const isMain = ['skiing', 'swimming'].includes(app.activity);
    const kinds = Object.keys(SPORTS).sort((a, b) => (app.activity === 'swimming' ? (b === 'swim') - (a === 'swim') : 0));
    const text = sportsText(items);
    return bodies.sports(isMain ? text : calm(text),
      kinds.flatMap((kind) => {
        const all = items.filter((item) => item.kind === kind);
        const on = all.filter(isOn).sort((a, b) => Boolean(b.state?.usable) - Boolean(a.state?.usable) || a.distance - b.distance);
        const shut = all.length - on.length;
        if (!on.length && (!all.length || kind === 'swim' || kind === 'sled')) return [];
        return [el('h3', {}, SPORTS[kind].label),
          on.length > 0 && list('sports', on, (item) => row(linkButton(item.name, () => app.showMoving('sports', item)), [sportWords(item, formatTime), item.facts, `${formatDistance(item.distance)} away`].filter(Boolean).join(', ')), 4, `sports-${kind}`),
          kind !== 'swim' && shut > 0 && hint(`${on.length ? `The other ${shut}` : `All ${shut} ${SPORTS[kind].many}`} are closed${kind === 'ski' ? ', without snow' : ''} or have no recent report.`)];
      }),
      items.some(isOn) && el('div', { class: 'actions' }, onMap('sports')),
      finePrint(`Within ${formatReach(Math.max(app.radius, 15000))}. As the cities tell it, so a thaw can be ahead of them. From `, outside('https://hri.fi/data/en/dataset/paakaupunkiseudun-palvelukartan-rest-rajapinta', 'Helsinki metropolitan area Service Map APIs'), ' (CC BY 4.0).'));
  }

  function heritage() {
    const wait = pending('heritage');
    if (wait) return bodies.heritage('', wait);
    const { sites, reach, more, reserves } = app.sources.heritage.data;
    const count = (kind) => ofHeritage(sites, kind).length;
    const chosen = ofHeritage(sites, app.heritageKind);
    const picker = el('select', { 'aria-label': 'Which kinds of old places', 'data-chip': 'heritage', onchange: () => { app.chooseHeritage(picker.value); bodies.heritage.body.querySelector('[data-chip="heritage"]')?.focus({ preventScroll: true }); } },
      el('option', { value: '' }, `All kinds (${sites.length})`),
      Object.entries(HERITAGE).filter(([kind]) => count(kind) || kind === app.heritageKind).map(([kind, { label }]) => el('option', { value: kind }, `${label} (${count(kind)})`)));
    picker.value = app.heritageKind;
    return bodies.heritage(calm(reserves?.length ? `in a ${reserves[0].type}` : `${sites.length}${more ? ' or more' : ''} old places`),
      reserves?.length > 0 && el('p', {}, 'The centre lies in ', el('strong', {}, reserves.map(({ name, type }) => `${name} (${type})`).join(' and ')), '. Check its rules before you camp, make a fire or fly a drone.'),
      reserves && !reserves.length && hint('The centre does not lie in a nature reserve.'),
      !reserves && hint('Whether the centre lies in a nature reserve is not known now.'),
      sites.length ? [picker] : [hint('No ancient sites or protected buildings are registered here.')],
      sites.length > 0 && !chosen.length && hint('None of this kind here.'),
      ...list('heritage', chosen, (site) => row(linkButton(site.name, () => app.showMoving('heritage', site)), `${heritageText(site)}, ${formatDistance(site.distance)} away`), 5),
      el('div', { class: 'actions' }, sites.length > 0 && onMap('heritage'), button(app.layers.has('reserves') ? 'Hide nature reserves' : 'Show nature reserves', () => app.toggleLayer('reserves'), { 'aria-pressed': String(app.layers.has('reserves')) })),
      sites.some((site) => site.ancient) && hint('Protected by law: do not dig, move stones or use a metal detector.'),
      finePrint(`${app.radius > HERITAGE_REACH ? `Within ${formatReach(reach)} of the centre. ` : ''}Many old sites are hard to see on the ground, and some are in private yards. From the `, outside('https://www.museovirasto.fi/en/services-and-guidelines/data-systems/kulttuuriympaeristoen-tietojaerjestelmae/kulttuuriympaeristoen-paikkatietoaineistot', 'Finnish Heritage Agency'), ' and the ', outside('https://www.syke.fi/en/environmental-data', 'Finnish Environment Institute'), ' (both CC BY 4.0).'));
  }

  function charging() {
    const source = app.sources.charging;
    if (!inFinland(app.center)) return bodies.charging('', hint('What is free now is known in Finland only. ', button('Show charging stations on the map', () => app.toggleCharging(), { 'aria-pressed': String(app.kind === 'charging') })));
    const wait = pending('charging');
    // Folded and never read: nothing to say about it yet.
    if (wait) return bodies.charging('', source.state === 'loading' ? hint('Reading all charging stations of Finland, about 2 MB the first time in a day…') : wait);
    const { sites, noStatus, read } = source.data;
    const on = app.kind === 'charging' && app.layers.has('places');
    const found = sites.map((site) => toPlace(site, app.chargingPower)).filter(Boolean).map((place) => ({ ...place, distance: distance(app.center, place) }))
      .filter((place) => !app.onlyFree || place.live.open).sort((a, b) => a.distance - b.distance);
    const inside = found.filter((place) => place.distance <= app.radius);
    const chip = (label, pressed, press) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(pressed), 'data-chip': label, onclick: () => { press(); bodies.charging.body.querySelector(`[data-chip="${label}"]`)?.focus({ preventScroll: true }); } }, label);
    return bodies.charging(inside.length ? String(inside.length) : 'none here',
      el('div', { class: 'chips', role: 'group', 'aria-label': 'Which stations' }, Object.entries(POWERS).map(([kw, label]) => chip(label, app.chargingPower === Number(kw), () => app.setChargingPower(Number(kw)))),
        !noStatus && chip('Free now', Boolean(app.onlyFree), () => { app.onlyFree = !app.onlyFree; charging(); })),
      noStatus && el('p', { class: 'warn' }, `What is free now did not load (${noStatus}).`),
      !inside.length && hint(`None within ${formatReach(app.radius)}${found.length ? '. The nearest further away:' : ` or ${formatReach(Math.max(CHARGING_REACH, app.radius))}.`}`),
      list('charging', inside.length ? inside : found.slice(0, 5), (place) => row(linkButton(place.name, () => (place.distance <= app.radius ? app.showPlace(place) : app.showBeyond(place))), `${place.offer}, ${formatDistance(place.distance)}`,
        el('span', { class: place.live.open ? 'open' : place.live.open === false ? 'warn' : 'dim' }, place.live.text)), 6),
      el('div', { class: 'actions' }, button(on ? 'Hide from the map' : 'Show on the map', () => app.toggleCharging(), { 'aria-pressed': String(on) })),
      finePrint(`${read ? `Read ${formatClock(read)}. ` : ''}Prices are what the operators report for a start now, with VAT; an app or a contract can cost less. From `, outside('https://www.digitraffic.fi/en/road-traffic/afir/', 'Fintraffic / digitraffic.fi'), ', CC BY 4.0.'));
  }

  function transit() {
    const waiting = [pending('trains'), pending('ships')];
    // Those on the move first: at a big station many stand still.
    const trains = app.sources.trains.data ? near(app.sources.trains.data).sort((a, b) => (b.speed > 0) - (a.speed > 0)) : [];
    const ships = app.sources.ships.data || [];
    const moving = ships.filter((ship) => ship.knots > 0.5);
    return bodies.transit(waiting.some(Boolean) ? '' : trains.length + moving.length ? calm(`${plural(trains.length, 'train')}, ${plural(ships.length, 'ship')}`) : ships.length ? calm(`no trains, ${ships.length} ships at rest`) : none(nothing()),
      el('h3', {}, 'Trains'), waiting[0] || (trains.length
        ? list('transit', trains, (t) => row(linkButton(t.name, () => app.showMoving('trains', t)), `${t.speed > 0 ? `${t.speed} km/h` : 'standing'}, ${formatDistance(t.distance)}`), 3, 'trains') : hint('No trains on the move in this area. Covers Finland.')),
      el('h3', {}, 'Ships'), waiting[1] || (ships.length
        ? list('transit', moving.length ? moving : ships, (s) => row(linkButton(s.name, () => app.showMoving('ships', s)), [s.knots > 0.5 ? `${s.knots.toFixed(1)} knots` : 'at rest', s.destination && `to ${s.destination}`, formatDistance(s.distance)].filter(Boolean).join(', ')), 3, 'ships') : hint('No ships in this area. Covers the Baltic Sea near Finland.')));
  }

  function residents() {
    const wait = pending('residents');
    if (wait) return bodies.residents('', wait);
    const { people: here, postal, failed } = app.sources.residents.data;
    const of = (value, words) => value > 0 && `${value} % ${words}`;
    const say = (...parts) => parts.filter(Boolean).join(', ');
    const rows = !postal ? [] : [
      ['Residents', postal.residents != null && say(thousands(postal.residents), postal.age && `${postal.age} years old on average`)],
      ['Households', postal.households != null && say(thousands(postal.households), postal.size && `${postal.size} people on average`, of(postal.families, 'with children'))],
      ['Homes', postal.homes != null && say(thousands(postal.homes), of(postal.flats, 'flats'), of(postal.houses, 'detached houses'), postal.area && `${Math.round(postal.area)} m² on average`)],
      ['Living in', say(of(postal.owned, 'their own home'), of(postal.rented, 'a rented one'))],
      ['Holiday homes', postal.cottages > 0 && thousands(postal.cottages)],
      ['Income', postal.income && `${thousands(postal.income)} € a year, the median of adults`],
      ['Jobs here', postal.jobs != null && say(thousands(postal.jobs), ...postal.trades.map((one) => `${one.share} % ${one.name}`))],
    ].filter(([, value]) => value);
    return bodies.residents(calm(here ? (here.residents ? `${thousands(here.perKm2)} per km²` : 'nobody all year') : postal?.name || 'partly read'),
      failed.length > 0 && el('p', { class: 'warning' }, `Not read now: ${failed.join(' and ')}.`),
      here && el('p', {}, `${peopleText(here)}.`, here.children != null && here.old != null && ` ${here.children} % are under 15 and ${here.old} % are 65 or older.`),
      el('div', { class: 'actions' }, button(app.layers.has('residents') ? 'Hide where people live' : 'Show where people live', () => app.toggleLayer('residents'), { 'aria-pressed': String(app.layers.has('residents')) })),
      rows.length > 0 && el('h3', {}, `Around the centre: ${postal.code} ${postal.name}`),
      rows.length > 0 && el('dl', { class: 'facts-list' }, rows.flatMap(([name, value]) => [el('dt', {}, name), el('dd', {}, value)])),
      !postal && !failed.includes('the postal code area') && hint('The centre is in no postal code area, so probably on the water.'),
      finePrint(`Residents at the end of ${POPULATION_YEAR}, in squares of 1 km. The postal code area is from the ${POSTAL_YEAR} edition, whose figures are a year or more older. Source: `, outside('https://stat.fi/en/services/statistical-data-services/statistical-databases/paavo', 'Statistics Finland'), ' (CC BY 4.0).'));
  }

  function daily() {
    const { services } = app.sources;
    if (services.state === 'idle') return bodies.daily('', hint('Loading…'));
    const wait = pending('services');
    if (wait) return bodies.daily('', wait);
    const { beyond, saved } = services.data;
    const local = Date.now() + app.localOffset();
    const needs = dailyNeeds(near(services.data.places), beyond);
    const known = needs.filter(({ place }) => place);
    const reach = reachOf(services.data.places, app.center); // where a kind had more than are read
    const missing = needs.filter(({ place }) => !place).map(({ label }) => label.toLowerCase());
    return bodies.daily(dailyText(needs),
      saved && hint(`Everyday places did not load now, so these are from ${formatTime(saved)}.`),
      known.length > 0 && el('ul', { class: 'rows' }, known.map(({ label, category, place, outside: far, count }) => row(
        el('span', {}, place.name && el('span', { class: 'dim' }, `${label}: `), linkButton(place.name || label, () => (far ? app.showBeyond(place) : app.showPlace(place)))),
        [`${formatDistance(place.distance)} ${direction(app.center, place)}`, walkText(place.distance), count > 1 && `${reach[category] < A_WALK ? 'at least ' : ''}${count} within 1 km`].filter(Boolean).join(', '), placeState(place, local)))),
      missing.length > 0 && hint(`${saved ? 'Not in the saved data' : `None mapped within ${formatReach(app.radius)}`}: ${missing.join(', ')}.`),
      el('div', { class: 'actions' }, button('Departures', () => app.jump('roads', 'departures')), button('People and homes', () => app.jump('area', 'residents')), button('Compare with another area', () => app.jump('area', 'saved')), button('Print or save as PDF', () => app.openReport('living'))),
      finePrint('From the centre of the area. Walking times are estimates from the straight line. From OpenStreetMap, where small places can be missing or closed for good.'));
  }

  function accidents() {
    const wait = pending('accidents');
    if (wait) return bodies.accidents('', wait);
    const { accidents: all, reach, missing } = app.sources.accidents.data;
    const years = YEARS.filter((year) => !missing.includes(year));
    const count = (kind) => ofAccidents(all, kind).length;
    const chosen = ofAccidents(all, app.accidentKind);
    const places = repeatedPlaces(chosen);
    const picker = el('select', { 'aria-label': 'Which road accidents', 'data-chip': 'accidents', onchange: () => { app.chooseAccidents(picker.value); bodies.accidents.body.querySelector('[data-chip="accidents"]')?.focus({ preventScroll: true }); } },
      el('option', { value: '' }, `All (${all.length})`),
      Object.entries(ACCIDENT_KINDS).filter(([kind]) => count(kind) || kind === app.accidentKind).map(([kind, { label }]) => el('option', { value: kind }, `${label} (${count(kind)})`)));
    picker.value = app.accidentKind;
    return bodies.accidents(calm(`${thousands(all.length)} in ${plural(years.length, 'year')}`),
      missing.length > 0 && el('p', { class: 'warning' }, `Not read now: ${missing.join(', ')}.`),
      el('p', {}, all.length ? `${thousands(all.length)} ${all.length === 1 ? 'accident' : 'accidents'} with injuries within ${formatReach(reach)} in ${years[0]}–${years.at(-1)}. ${harmText(all)}` : `The police know of no accidents with injuries within ${formatReach(reach)} in ${years[0]}–${years.at(-1)}.`),
      all.length > 0 && el('div', { class: 'actions' }, picker, onMap('accidents')),
      places.length > 0 && el('h3', {}, 'Where they repeat'),
      ...(places.length ? list('accidents', places, (place) => row(linkButton(`${place.count} accidents, ${formatDistance(place.distance)} ${direction(app.center, place)}`, () => app.showHere('accidents', place)),
        [place.bad && `${place.bad} with death or serious injury`, place.walk && `${place.walk} with pedestrians`, place.bike && `${place.bike} with cyclists`].filter(Boolean).join(', ')), 4) : []),
      hint('Busy places have more accidents because more people pass.'),
      finePrint('Accidents within the size of one junction count as the same place. Small falls and many bicycle accidents never reach the police. Source: ', outside('https://stat.fi/en/statistics/ton', 'Statistics Finland'), ' (CC BY 4.0).'));
  }

  function boating() {
    const chart = button(app.layers.has('chart') ? 'Hide the nautical chart' : 'Show the nautical chart', () => app.toggleLayer('chart'), { 'aria-pressed': String(app.layers.has('chart')) });
    const wait = pending('boating');
    if (wait) return bodies.boating('', el('div', { class: 'actions' }, chart), wait);
    const { warnings, faults, failed } = app.sources.boating.data;
    const reach = Math.max(app.radius, BOATING_REACH);
    const [near_, broken] = [warnings, faults].map((all) => all.filter((one) => one.distance <= reach));
    const summary = failed.length ? 'partly read' : near_.length || broken.length ? [near_.length && plural(near_.length, 'warning'), broken.length && plural(broken.length, 'faulty mark')].filter(Boolean).join(', ') : 'no warnings near';
    return bodies.boating(calm(summary), el('div', { class: 'actions' }, chart, onMap('boating')),
      failed.length > 0 && el('p', { class: 'warning' }, `Not read now: ${failed.join(' and ')}.`),
      el('h3', {}, 'Navigational warnings'), near_.length
        ? list('boating', near_, (w) => row(linkButton(w.title, () => app.showMoving('boating', w)), el('span', {}, w.text), [w.place, formatDistance(w.distance), w.time && `given ${formatDay(w.time)}`].filter(Boolean).join(', ')), 3, 'boating-warnings')
        : !failed.includes('navigational warnings') && hint(`None within ${formatReach(reach)}. ${warnings.length} elsewhere in Finland.`),
      el('h3', {}, 'Faulty lights, buoys and marks'), broken.length
        ? list('boating', broken, (f) => row(linkButton(f.title, () => app.showMoving('boating', f)), [f.text, f.place, `${formatDistance(f.distance)} away`, f.time && `reported ${formatDay(f.time)}`].filter(Boolean).join(', ')), 3, 'boating-faults')
        : !failed.includes('faulty sea marks') && hint(`None reported within ${formatReach(reach)}. ${faults.length} elsewhere in Finland.`),
      hint('Not for navigation: on the water, use an official, updated chart.'),
      finePrint('Warnings and chart: ', outside('https://www.traficom.fi/en/transport-system/geoinformationsmaterial/interfaces', 'Traficom'), '. Sea marks: ', outside('https://www.digitraffic.fi/en/marine-traffic/', 'Fintraffic'), ' (both CC BY 4.0).'));
  }

  function air() {
    const wait = pending('air');
    if (wait) return bodies.air('', wait);
    const { model, station } = app.sources.air.data;
    const amounts = model && [['fine particles', model.pm25], ['coarse particles', model.pm10], ['nitrogen dioxide', model.no2], ['ozone', model.ozone]].filter(([, value]) => value != null).map(([name, value]) => `${name} ${value.toFixed(0)}`);
    const later = model?.worst && airStep(model.worst.index).label !== airStep(model.index).label && model.worst.index > model.index;
    const label = model ? airStep(model.index).label : STATION_AIR[station.index - 1];
    const text = later ? `${label}, ${airStep(model.worst.index).label.toLowerCase()} around ${model.worst.time.slice(11, 16)}` : label;
    // Worth a look by itself when it is poor, or when there is pollen.
    const fine = model ? Math.max(model.index, model.worst?.index || 0) <= USUAL_AIR && !model.pollen.length : station.index < 4;
    return bodies.air(fine ? calm(text.toLowerCase()) : text,
      model && el('p', {}, dot(airStep(model.index).color), `${airStep(model.index).label} now, index ${model.index.toFixed(0)}. ${later ? `${airStep(model.worst.index).label} around ${model.worst.time.slice(11, 16)}.` : 'No worse in the next 24 hours.'}`),
      model && amounts.length > 0 && hint(`In the air: ${amounts.join(', ')} µg/m³.`),
      model?.pollen.length > 0 && el('p', {}, `Pollen in the air: ${model.pollen.map((p) => `${p.name} ${p.amount < 1 ? 'under 1' : p.amount.toFixed(0)}`).join(', ')} grains/m³`),
      station && el('p', {}, 'Measured: ', linkButton(station.name, () => app.showHere('air', station)), ` ${STATION_AIR[station.index - 1].toLowerCase()} on the Finnish index, ${formatDistance(station.distance)} away, ${formatAgo(station.time)}`),
      !model && hint('The model for this exact place did not answer.'),
      finePrint('Model: ', outside('https://open-meteo.com/', 'Open-Meteo'), ' with CAMS data, on the European index where 0 is best.', station ? ' Station: Finnish Meteorological Institute.' : ''));
  }

  function lakes() {
    const [waitIce, waitLevels] = [pending('ice'), pending('levels')];
    const spots = near(app.sources.ice.data || [], 100000);
    const show = (kind, words) => {
      const found = spots.filter((s) => s[kind] != null).slice(0, 3);
      return found.length > 0 && el('ul', { class: 'rows' }, found.map((s) => row(linkButton(s.name, () => app.showHere('lake', s)), el('span', {}, words(s)), `${formatDistance(s.distance)}, ${formatDay(s.time)}`)));
    };
    const levels = app.sources.levels.data || [];
    const [ice] = spots.filter((s) => s.ice != null);
    const summary = ice ? `${describeIce(ice.ice)}, ${formatDistance(ice.distance)} away` : levels.length ? plural(levels.length, 'level gauge') : 'none measured near';
    return bodies.lakes(waitIce || waitLevels ? '' : ON_WATER.includes(app.activity) ? summary : calm(summary), el('div', { class: 'actions' }, onMap('ice')),
      waitIce || [
        show('ice', (s) => describeIce(s.ice)) || hint('No ice measured within 100 km in the last 30 days. Covers Finland only.'),
        spots.some((s) => s.ice) && el('p', { class: 'warning' }, 'One spot per lake, about every ten days. Ice is weaker near currents, shores and bridges, so measure it yourself before you step on it.'),
        show('water', (s) => `surface water ${formatTemp(s.water)}`),
      ],
      el('h3', {}, 'Water level'), waitLevels || (levels.length ? list('lakes', levels, (l) => row(linkButton(l.name, () => app.showHere('lake', l)), el('span', {}, describeLevel(l)), `${formatDistance(l.distance)}, ${formatDay(l.time)}`), 2, 'levels') : hint('No level gauges within 40 km. These cover Finland only.')),
      finePrint('Source: ', outside('https://www.syke.fi/en-US/Open_information', 'Finnish Environment Institute (Syke)'), ', CC BY 4.0.'));
  }

  /** The gauges and buoys tell what was measured, and the forecast fills in where or when there are none. */
  function sea() {
    const { sea: measured, seaAhead: forecast } = app.sources;
    const wait = pending('sea');
    const dateOf = (t) => localText(t, app.localOffset()).slice(0, 10);
    const ahead = seaAhead(forecast.data, dateOf);
    // Far from the sea there is nothing to miss.
    if (measured.state === 'error' && forecast.state === 'ready' && !forecast.data) return bodies.sea(none('none near'), hint('No sea near enough for a forecast.'));
    if (wait && !ahead) return bodies.sea('', wait);
    const inside = wait ? [] : near(measured.data, 100000).slice(0, 3);
    const water = inside.find((s) => Number.isFinite(s.water));
    const height = (metres) => `${metres.toFixed(1)} m`;
    // What was measured close by is truer than the forecast.
    const close = (key) => inside.find((s) => s.distance < 15000 && Number.isFinite(s[key]))?.[key];
    const words = (waves, water) => [Number.isFinite(waves) && `waves ${height(waves)}`, Number.isFinite(water) && `water ${formatTemp(water)}`].filter(Boolean).join(', ');
    const here = ahead && words(ahead.now.waves, ahead.now.water);
    const best = words(close('waves') ?? ahead?.now.waves, close('water') ?? ahead?.now.water);
    const summary = best || (water ? `water ${formatTemp(water.water)}, ${formatDistance(water.distance)} away` : inside.length ? plural(inside.length, 'gauge') : 'none near');
    return bodies.sea(!ahead && !inside.length ? none(summary) : ON_WATER.includes(app.activity) ? summary : calm(summary),
      inside.length > 0 && [el('h3', {}, 'Measured'), el('ul', { class: 'rows' }, inside.map((s) => row(linkButton(s.name, () => app.showHere('sea', s)), el('span', {}, seaWords(s).join(', ')), `${formatDistance(s.distance)}, ${formatTime(s.time)}`)))],
      ahead && el('h3', {}, 'Forecast'),
      ahead && el('p', {}, el('strong', {}, `${here[0].toUpperCase()}${here.slice(1)}`), ` now${ahead.now.waves !== null && ahead.now.from !== null ? `, waves from the ${compassPoint(ahead.now.from)}` : ''}. The point is at sea, ${formatDistance(distance(app.center, forecast.data))} to the ${direction(app.center, forecast.data)}.`),
      ahead?.days.length > 1 && el('p', {}, `Highest waves: ${ahead.days.map(({ date, waves }) => `${dayLabel(date, dateOf(Date.now())).replace(/^T/, 't')} ${height(waves)}`).join(', ')}.`),
      wait && (measured.state === 'error' ? el('p', { class: 'dim' }, 'The tide gauges and wave buoys did not load. ', linkButton('Try again', () => app.load('sea'))) : wait),
      !wait && !inside.length && hint(ahead ? 'No tide gauge or wave buoy within 100 km. They are on the Finnish coast.' : 'No sea near enough for a forecast, and no tide gauge or wave buoy within 100 km.'),
      ahead && hint('The forecast is for open water. It does not know about ice or sheltered bays.'),
      finePrint(...(ahead ? ['Forecast by ', outside('https://www.met.no/en', 'MET Norway'), ' (CC BY 4.0). '] : []), 'Measured by the ', outside('https://en.ilmatieteenlaitos.fi/open-data', 'Finnish Meteorological Institute'), ' (CC BY 4.0).'));
  }

  const happenings = createHappeningsSection(app, bodies, { hint, button, linkButton, row, outside, shortList });

  const picture = (src, title, detail, href, credit) => el('a', { class: 'thumb', href, target: '_blank', rel: 'noopener', title: credit || null }, el('img', { src, alt: '', loading: 'lazy' }), el('span', {}, title), el('span', { class: 'dim' }, detail));

  function articles() {
    const wait = pending('articles');
    if (wait) return bodies.articles('', wait);
    const inside = near(app.sources.articles.data);
    return bodies.articles(String(inside.length), el('div', { class: 'actions' }, onMap('articles')),
      inside.length ? list('articles', inside, (a) => row(outside(a.url, a.name), `${a.about ? `${a.about}, ` : ''}${formatDistance(a.distance)}${a.language === 'fi' ? ', in Finnish' : ''}`))
        : hint('No Wikipedia articles about places here.'));
  }

  /** What the region and the whole country write, without what is told already: {near, wide}. */
  const furtherNews = ({ articles = [], region, finland }) => {
    const told = new Set(articles.map((a) => a.url));
    const fresh = (list) => byEffect((list || []).filter((a) => !told.has(a.url)));
    const nearby = fresh(region?.articles);
    nearby.forEach((a) => told.add(a.url));
    return { near: nearby, wide: fresh(finland) };
  };

  /** The day of a picture, with the year when it is another one. */
  const dayTaken = (time) => {
    const date = new Date(time);
    return Number.isFinite(date.getTime()) ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', year: date.getUTCFullYear() === new Date().getUTCFullYear() ? undefined : 'numeric' }) : String(time);
  };
  /** The first headlines. */
  function steadyStories(own, wide, waiting) {
    if (steady.waits('newsnow', app.center, waiting, app.isTab('news'))) return [];
    // While there is nothing from here yet, its place is kept free.
    const next = firstStories(own, wide).slice(0, waiting && !own.length ? 1 : undefined);
    return steady.order('newsnow', next, ({ url }) => url, app.isTab('news'), [...own, ...wide]);
  }
  /** The first screen of the News tab: a few headlines, what is on next and the latest pictures. Everything else is folded below. */
  function newsnow() {
    const { news: stories, scenes, nature, street } = app.sources;
    const { place, articles: found = [], region, finland, waiting, error, linksError } = stories.data || {};
    const { near: nearby, wide } = furtherNews(stories.data || {});
    const from = (list, name) => list.map((a) => ({ ...a, from: name }));
    const own = found.length ? from(found, place.name) : from(nearby, region?.name);
    const isLooking = stories.state === 'loading' || stories.state === 'idle' || Boolean(waiting);
    const top = steadyStories(own, [...(found.length ? from(nearby, region?.name) : []), ...from(wide, 'Finland')], isLooking);
    const more = (words, section) => el('button', { type: 'button', class: 'link', onclick: () => app.jump('news', section) }, words);
    const quiet = isLooking ? 'Looking for news…' : stories.state === 'error' || (error && linksError) ? 'The news did not load.' : `Nothing found about ${place?.name || 'this area'} this week.`;
    const lists = ['happenings', 'events'].map((key) => app.sources[key].state);
    const ahead = app.happeningsNear().filter((item) => !item.cancelled);
    // Always by date, also when a slow list comes later: today's would otherwise be missing.
    const comingWait = steady.waits('coming', app.center, lists.includes('loading') || (hasEvents(app.center) && lists[1] === 'idle'), app.isTab('news'), Date.now(), 5000);
    const coming = comingWait ? [] : ahead.slice(0, 8);
    const day = dayTaken;
    const species = (nature.data || []).filter((n, i, all) => all.findIndex((other) => other.name === n.name) === i);
    const pictures = [...(scenes.data || []).slice(0, 2).map((s) => ({ src: s.picture, title: `Satellite, ${day(s.time)}`, detail: app.scene.loading === s.id ? 'Loading…' : app.scene.id === s.id ? 'On the map' : `${s.cloud} % cloud`, run: () => app.toggleScene(s) })),
      ...species.slice(0, 5).map((n) => ({ src: n.picture, title: n.name, detail: `Seen ${day(n.date)}`, href: n.url, credit: n.credit })),
      ...(street.data || []).slice(0, 3).map((s) => ({ src: s.picture, title: 'Street photo', detail: day(s.date), credit: s.credit, run: () => app.showMoving('street', s) }))];
    const picturesWait = steady.waits('pictures', app.center, [scenes, nature, street].some(({ state }) => state === 'loading' || state === 'idle'), app.isTab('news'));
    redraw('newsnow', () => bodies.newsnow('', el('div', { class: 'brief latest' },
      el('ul', { class: `headlines${isLooking && top.length < 2 ? ' waiting' : ''}` }, top.map((a) => el('li', {}, el('a', { class: 'story', href: a.url, target: '_blank', rel: 'noopener' }, a.title), el('span', { class: 'dim' }, [a.from, a.site, isForeign(a) && `in ${a.language}`, Number.isFinite(a.time) && formatAgo(a.time)].filter(Boolean).join(', ')))),
        el('li', {}, found.length === 0 && el('span', { class: 'dim' }, `${quiet} `), more('All news and searches', 'news'))),
      el('div', { class: 'next-rides next-events', role: 'group', 'aria-label': 'What’s on next' }, coming.map((item) => {
        const { top: over, big, rest } = whenParts(item);
        return el('button', { type: 'button', 'data-ride': item.id || item.name, onclick: () => (item.lat === undefined ? app.jump('news', 'events') : app.showHappening(item)) }, el('b', {}, [over, big].filter(Boolean).join(' ')), el('span', { class: 'to' }, item.name), el('span', { class: 'dim' }, [rest, item.distance != null && !(item.rough && item.distance < 10000) ? formatDistance(item.distance) : item.place].filter(Boolean).join(', ')));
      }), el('button', { type: 'button', 'data-ride': 'all', onclick: () => app.jump('news', 'events') }, el('b', {}, 'What’s on'), el('span', { class: 'to' }, coming.length ? 'All, day by day' : comingWait || lists.includes('loading') ? 'Loading…' : lists.includes('error') ? 'Did not load' : 'Nothing listed ahead'), el('span', { class: 'dim' }, 'Calendar'))),
      picturesWait ? emptyRow('camera-strip road-strip', emptyThumb) : pictureRow('latest', 'Latest pictures', steady.order('pictures', pictures, ({ src }) => src, app.isTab('news'))))));
  }
  function news() {
    const wait = pending('news');
    if (wait) return bodies.news('', wait);
    const { place, articles, region, error, linksError, waiting } = app.sources.news.data;
    // The slow source answers when somebody may be reading already.
    steady.waits('news', app.center, waiting, app.isTab('news'), Date.now(), 0);
    const found = steady.order('news', articles, ({ url }) => url, app.isTab('news'));
    const story = (a) => row(el('a', { class: 'story', href: a.url, target: '_blank', rel: 'noopener' }, a.title), [a.site, isForeign(a) && `in ${a.language}`, Number.isFinite(a.time) && formatAgo(a.time), a.shares > 1 && `shared by ${a.shares}`].filter(Boolean).join(', '));
    const { near: nearby, wide } = furtherNews(app.sources.news.data);
    const again = button('Try again', () => app.load('news'));
    const newest = Math.max(...[...found, ...nearby, ...wide].map((a) => a.time).filter(Number.isFinite));
    // Below the stories when there are some: what it says changes, and they should stay where they are.
    const any = found.length + nearby.length + wide.length > 0;
    const state = waiting ? hint('Looking for more news…')
      : error && linksError ? el('p', {}, `The news did not load: ${error}. `, again)
        : (error || linksError) && el('p', { class: 'hint' }, 'One of the two news sources did not answer, so some stories may be missing. ', again);
    return bodies.news(newest > 0 ? `newest ${formatAgo(newest)}` : waiting ? '' : 'none found',
      found.length > 0 && el('h3', {}, place.name),
      !any && state,
      found.length > 0 && list('news', found, story, 5),
      !found.length && !error && !linksError && !waiting && hint(`Nothing found about ${place.name} in the last seven days.`),
      nearby.length > 0 && [el('h3', {}, `In ${region.name}`), list('news', nearby, story, 5, 'region')],
      wide.length > 0 && [el('h3', {}, 'In Finland, what matters most first'), list('news', wide, story, 5, 'finland')],
      any && state,
      el('p', { class: 'links' }, 'Search in: ', newsLinks(place).map(([name, url]) => outside(url, name))),
      finePrint('From a search of news sites (GDELT) and from links to known news sites in public Mastodon posts. The map does not check them.'));
  }

  function posts() {
    const { state, name, list: found, error } = app.posts;
    const place = { name: name || app.sources.news.data?.place.name };
    if (!place.name) return bodies.posts('', pending('news'));
    if (state === 'idle') return bodies.posts('', el('p', {}, button(`Show posts tagged #${tagOf(place.name)}`, () => app.loadPosts(place.name))), hint('From Mastodon. Anybody can write these, and nobody has checked them.'));
    const tag = outside(`https://mastodon.social/tags/${encodeURIComponent(tagOf(place.name))}`, `#${tagOf(place.name)}`);
    return bodies.posts('',
      error && el('p', {}, `Mastodon did not answer: ${error}. `, button('Try again', () => app.loadPosts(place.name))),
      found.length > 0 && list('posts', found, (p) => row(outside(p.url, p.text), `${p.by}, ${formatAgo(p.time)}`), 8),
      !found.length && !error && hint(state === 'loading' ? 'Loading…' : 'Nothing lately.'),
      el('p', { class: 'hint' }, 'Tagged ', tag, ' on Mastodon. Anybody can write these, so check before you rely on them.'));
  }

  function radio() {
    const wait = pending('radio');
    if (wait) return bodies.radio('', wait);
    const { list: stations, partly } = app.sources.radio.data;
    const draw = (s) => {
      const on = app.player.station?.id === s.id;
      return el('li', { class: 'split' }, s.home ? outside(s.home, s.name) : s.name, el('span', { class: 'dim' }, [s.tags, s.distance > 20000 && `${formatDistance(s.distance)} away`].filter(Boolean).join(', ')),
        button(on ? 'Stop' : 'Play', () => app.player.play(on ? null : s), { 'aria-label': `${on ? 'Stop' : 'Play'} ${s.name}` }));
    };
    const [local, national] = [stations.filter((s) => !s.national), stations.filter((s) => s.national)];
    return bodies.radio(local.length ? `${local.length} near here` : '', partly && el('p', { class: 'error' }, 'The station directory did not answer in full, so some are missing. ', button('Try again', () => app.load('radio'))),
      local.length ? list('radio', local, draw, 5) : hint('No radio stations are listed near here.'),
      national.length > 0 && [el('h3', {}, `Heard all over Finland (${national.length})`), list('radio', national, draw, 3, 'radio-national')],
      finePrint('From the open Radio Browser directory', inFinland(app.center) && ' and Yle', '. Streaming uses data.'));
  }

  function images() {
    const [waitScenes, waitNature] = [pending('scenes'), pending('nature')];
    const scenes = app.sources.scenes.data || [];
    const nature = app.sources.nature.data || [];
    const street = app.sources.street.data || [];
    const { lat, lon } = app.center;
    const browser = `https://browser.dataspace.copernicus.eu/?zoom=12&lat=${lat.toFixed(4)}&lng=${lon.toFixed(4)}`;
    return bodies.images('',
      el('h3', {}, 'Satellite'), waitScenes || (scenes.length ? shortList('images', scenes, (s) => {
        const on = app.scene.id === s.id;
        const state = app.scene.loading === s.id ? 'Loading…' : on ? 'On the map' : `${s.cloud} % cloud`;
        return el('button', { type: 'button', class: 'thumb', 'aria-pressed': String(on), onclick: () => app.toggleScene(s) }, el('img', { src: s.picture, alt: '', loading: 'lazy' }),
          el('span', {}, new Date(s.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC', year: s.time.slice(0, 4) === new Date().toISOString().slice(0, 4) ? undefined : 'numeric' })), el('span', { class: 'dim' }, state));
      }, { limit: 2, kind: 'thumbs', id: 'scenes' }) : hint('No clear satellite pictures lately.')),
      app.scene.error && el('p', { class: 'error', role: 'alert' }, `Could not show it: ${app.scene.error}.`),
      scenes.length > 1 && el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: () => (app.comparing ? app.stopCompare() : app.startCompare(true)) }, app.comparing ? 'Stop comparing' : 'Compare two dates')),
      el('p', { class: 'links' }, outside(browser, 'Zoom in on the Copernicus Browser')),
      hint('Choose one to put it on the map (a few MB).'),
      finePrint('Satellite pictures show 10 m per pixel at best, and clouds may still cover your area. Copernicus Sentinel-2, brightened.'),
      el('h3', {}, 'Street photos'), street.length > 0 && el('div', { class: 'actions' }, onMap('street')),
      pending('street') || (street.length ? shortList('images', street, (s) => el('button', { type: 'button', class: 'thumb', title: s.credit, onclick: () => app.showMoving('street', s) }, el('img', { src: s.picture, alt: '', loading: 'lazy' }), el('span', {}, dayTaken(s.date)), el('span', { class: 'dim' }, s.credit)), { limit: 2, kind: 'thumbs', id: 'street' }) : hint('No open street photos here.')),
      street.length > 0 && finePrint('Street photos are from Panoramax, where anybody can add photos.'),
      el('h3', {}, 'Nature seen here'), waitNature || (nature.length ? shortList('images', nature, (n) => picture(n.picture, n.name, `${dayTaken(n.date)}${n.vague ? ', rough place' : ''}`, n.url, n.credit), { limit: 2, kind: 'thumbs', id: 'nature' }) : hint('No openly licensed sightings here.')),
      nature.length > 0 && finePrint('Nature pictures are from iNaturalist. Open a picture to see who took it and its licence.'));
  }

  return {
    renderers: { air, lakes, sea, ...happenings.renderers, roadsnow, departures, rentals, garages, sports, heritage, charging, flow, signs, roadcond, maintenance, transit, boating, residents, daily, accidents, articles, newsnow, news, posts, radio, images },
    uses: { departures: ['departures', 'roadsnow'], trainRides: ['departures'], changes: ['departures', 'roadsnow'], rentals: ['rentals'], garages: ['garages'], sports: ['sports', 'glance'], heritage: ['heritage'], residents: ['residents'], accidents: ['accidents'], boating: ['boating'], charging: ['charging', 'places'], flow: ['flow', 'roadsnow'], lights: ['flow', 'roadsnow'], signs: ['signs', 'roadsnow'], roadcond: ['roadcond', 'roadsnow', 'glance'], maintenance: ['maintenance'], paths: ['maintenance', 'glance'], trains: ['transit'], ships: ['transit'], articles: ['articles'], news: ['news', 'posts', 'newsnow'], radio: ['radio'], scenes: ['images', 'newsnow'], nature: ['images', 'newsnow'], street: ['images', 'newsnow'], ...happenings.uses, air: ['air'], sea: ['sea'], seaAhead: ['sea'], ice: ['lakes'], levels: ['lakes'] },
  };
}
