// The sections of the Safety tab.
import { numberList } from './emergency.js';
import { LEVELS, SORTS, dayLevels, groupAlerts, sortAlerts } from './alerts.js';
import { alertCard, badge, cannotRead, lookThere } from './alert-list.js';
import { stateNow } from './facts.js';
import { calm } from './folds.js';
import { newsLinks } from './media.js';
import { isCovered } from './nordic.js';
import { DOSE, LIGHTNING, NEAR_RADIATION, QUAKES, RESCUE_KINDS, nearestHelp, officialPages, seesLightning } from './safety.js';
import { POWER_CUTS, ahead, cents, cheapest, renderPrices, span } from './power.js';
import { listenButton } from './radio.js';
import { isForeign } from './headlines.js';
import { TOPICS, securityLinks } from './security.js';
import { direction, distance, el, formatAgo, formatClock, formatDay, formatDistance, formatTime, inFinland, store, finePrint } from './util.js';

const SEVERE = 3; // of LEVELS
const SORTABLE = 4; // alerts from which on an order is worth choosing
const FRESH_QUAKE = 7 * 86400000;

export function createSafetySections(app, bodies, { pending, near, hint, button, linkButton, row, outside, shortList }) {
  const onMap = (layer) => button(app.layers.has(layer) ? 'Hide from the map' : 'Show on the map', () => app.toggleLayer(layer), { 'aria-pressed': String(app.layers.has(layer)) });

  function emergency() {
    bodies.emergency('', el('button', { type: 'button', class: 'call', onclick: () => app.openEmergency() }, 'Emergency: call 112, find where you are'),
      inFinland(app.center) ? el('details', { class: 'fold-out' }, el('summary', {}, 'Other numbers: medical help 116 117, poisons, sea, roads'), numberList(app.center).slice(1)) : numberList(app.center));
  }

  const openGroups = new Set(); // folded groups that somebody opened, until the page is closed
  /** A group of alerts on one line that says what is in it. It opens with a tap, or when one of its alerts was asked for from elsewhere. */
  function foldedAlerts(key, title, list, card) {
    const kinds = [...new Set(list.map((a) => a.title.toLowerCase()))];
    const details = el('details', { class: 'fold-out alert-fold', 'data-id': `group-${key}`, open: openGroups.has(key) || list.some((a) => app.openAlerts.has(a.id)) },
      el('summary', {}, el('span', {}, el('b', {}, `${title} (${list.length})`), ' ', el('span', { class: 'dim' }, `${kinds.slice(0, 3).join(', ')}${kinds.length > 3 ? ' and more' : ''}`)), badge(list[0].level)),
      ...shortList('hazards', list, card, { limit: 5, kind: 'alerts', id: `hazards-${key}` }));
    details.addEventListener('toggle', () => {
      if (details.open) return openGroups.add(key);
      openGroups.delete(key);
      list.forEach((a) => app.openAlerts.delete(a.id));
    });
    return details;
  }

  /** Everything that matters now, the most serious first, however it was found out. */
  function hazards() {
    const { ready, alerts, known, head, checked, unread, covered, quiet = [], waiting = [] } = app.watching;
    const source = app.sources.warnings;
    const choose = el('select', { onchange: (e) => { store.set('alertSort', e.target.value); hazards(); } }, Object.entries(SORTS).map(([key, { label }]) => el('option', { value: key, selected: key === sortKey() }, label)));
    const [minor, main] = [alerts.filter((a) => a.level === 0), alerts.filter((a) => a.level > 0)];
    const card = (a) => alertCard(a, { known, open: app.openAlerts, show: app.showAlert, jump: app.jump, near: app.nearHere });
    const [count, onWay] = [main.filter((a) => a.here).length, main.filter((a) => !a.here && a.onRoute).length];
    const listed = (names) => names.join(', ').replace(/, ([^,]+)$/, ' and $1');
    // A quiet page has to say what it looked at, or it looks the same as one that has read nothing.
    const looked = [checked && covered && `Official warnings read ${formatTime(checked)}.`, quiet.length > 0 && `Nothing ${count ? 'else ' : ''}serious in: ${listed(quiet)}.`, waiting.length > 0 && `Still reading: ${listed(waiting)}.`].filter(Boolean).join(' ');
    // By time it is one list, but by weight what is about you stands apart from the rest.
    const byWeight = sortKey() === 'weight' || main.length < SORTABLE;
    const groups = byWeight ? groupAlerts(main, inFinland(app.center)) : null;
    const nothing = ready && groups?.length > 0 && !count && el('p', {}, head.failed ? 'Not everything could be read, so there may be something here.' : covered ? 'Nothing serious here.' : 'Nothing found here, but this page reads no official warnings for this country.');
    const europe = el('p', { class: 'hint' }, 'Official warnings are read for Finland, Sweden, Norway, Germany and Austria only. For the rest of Europe: ', outside('https://meteoalarm.org/', 'Meteoalarm'), '.');
    // What is far away and not severe takes one line.
    const parts = groups?.map(({ key, title, list }) => (['finland', 'abroad'].includes(key) && list[0].level < SEVERE ? foldedAlerts(key, title, list, card) : el('div', { class: 'alert-group', 'data-group': key },
      el('h3', {}, `${title} (${list.length})`, !['here', 'danger'].includes(key) && [' ', badge(list[0].level)]),
      shortList('hazards', list, card, { limit: key === 'here' ? 5 : 2, kind: 'alerts', id: `hazards-${key}` }))));
    const focused = document.activeElement?.closest('.alert, .alert-fold')?.dataset.id;
    bodies.hazards(main.length ? `${count} here${onWay ? `, ${onWay} on your way` : ''}, ${main.length - count - onWay} elsewhere` : '',
      unread.length > 0 && el('p', { class: 'error' }, `Not read now: ${unread.join(', ')}. `, button('Try again', () => app.checkAlerts())),
      unread.length > 0 && lookThere(app.watching.official),
      !ready && source.state !== 'error' && hint('Loading…'),
      !main.length && (ready || source.state === 'error') && el('p', {}, head.failed ? 'Not everything could be read, so there may be something here.' : covered ? 'Nothing serious in what this page reads.' : 'Nothing found, but this page reads no official warnings for this country.'),
      nothing, !covered && europe,
      ...(count ? [] : [looked && hint(looked)]), ...(parts || (main.length ? shortList('hazards', sortAlerts(main, sortKey()), card, { limit: 5, kind: 'alerts' }) : [])),
      minor.length > 0 && foldedAlerts('minor', inFinland(app.center) || minor.some((a) => a.here) ? 'Good to know' : 'Good to know elsewhere', sortAlerts(minor), card),
      count > 0 && looked && hint(looked),
      el('div', { class: 'actions' }, button('Watch and alarm', () => app.startWatch(), { class: 'btn main' }), onMap('warnings'), button('All of Finland', () => app.showFinland())),
      main.length >= SORTABLE && el('label', { class: 'inline-choice' }, 'Order ', choose),
      ready && known && days(),
      finePrint('Disasters abroad come with the official warnings. Lightning is read for northern Europe, radiation and accidents for Finland.'),
      app.watching.spot?.country && el('p', { class: 'hint' }, app.watching.spot.whole && app.watching.spot.country === 'Germany' ? 'The official warnings are from ' : `The official warnings are those for ${app.watching.spot.place}, at the centre of the area. From `, outside(app.watching.spot.web, app.watching.spot.source), '.'),
      cannotRead(),
      !app.watching.spot?.country && el('div', { class: 'actions' }, listenButton(app.player, app.center)));
    if (focused) [...bodies.hazards.body.querySelectorAll('.alert, .alert-fold')].find((node) => node.dataset.id === focused)?.querySelector('summary').focus({ preventScroll: true });
  }
  /** The next days at a glance, here and in the saved areas. */
  function days() {
    const { all, places } = app.watching;
    const rows = [app.watching.covered && ['Here', null], ...places.filter((area) => isCovered(area) || all.some((a) => a.places?.includes(area.name))).slice(0, 6).map((area) => [area.route ? linkButton(area.name.replace(/^y/, 'Y'), () => (area.name === 'your trip' ? app.fitTrip() : app.fitRoute())) : linkButton(area.name, () => app.openSaved(area)), area.name])].filter(Boolean)
      .map(([label, name]) => [label, dayLevels(all, name)]);
    // Today alone is in the list above.
    if (!rows.length || (rows.length === 1 && !rows[0][1].slice(1).some((d) => d.level))) return null;
    return el('table', { class: 'alert-days' },
      el('caption', { class: 'unseen' }, 'The worst level of each day'),
      el('thead', {}, el('tr', {}, el('td'), rows[0][1].map((d, i) => el('th', { scope: 'col' }, i ? new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today')))),
      el('tbody', {}, rows.map(([label, list]) => el('tr', {}, el('th', { scope: 'row' }, label),
        list.map((d) => el('td', { class: d.level ? `level-${d.level}` : null, title: d.titles.join(', ') || null }, d.level ? LEVELS[d.level].name : '–'))))));
  }
  const sortKey = () => { const key = store.get('alertSort', 'weight'); return Object.hasOwn(SORTS, key) ? key : 'weight'; };

  function security() {
    const { state, data, error } = app.sources.security;
    const newest = store.get('newsSort', 'weight') === 'sent';
    const articles = state === 'ready' ? (newest ? data.articles.toSorted((a, b) => b.time - a.time) : data.articles) : [];
    const areas = app.sources.military;
    const latest = Math.max(...articles.map((a) => a.time).filter(Number.isFinite));
    bodies.security(latest > 0 ? `news ${formatAgo(latest)}` : '',
      el('h3', {}, 'In the news, last 3 days'),
      state === 'error' ? el('p', { class: 'error' }, `The news did not load: ${error}. `, button('Try again', () => app.load('security'))) : state !== 'ready' && hint('Loading…'),
      state === 'ready' && data.partial && hint('Only a part of the sources has answered so far.'),
      state === 'ready' && data.saved && hint(`The news service does not answer. This was read ${formatTime(data.saved)}.`),
      articles.length > 1 && el('label', { class: 'inline-choice' }, 'Order ', el('select', { onchange: (e) => { store.set('newsSort', e.target.value); security(); } }, [['weight', 'Most relevant first'], ['sent', 'Newest first']].map(([key, label]) => el('option', { value: key, selected: (key === 'sent') === newest }, label)))),
      articles.length > 0 && shortList('security', articles, (a) => row(outside(a.url, a.title), `${TOPICS[a.topic].label}, ${a.site}, ${isForeign(a) ? `in ${a.language}, ` : ''}${formatTime(a.time)}`), { limit: 5 }),
      state === 'ready' && !articles.length && hint('No matching headlines.'),
      hint('Headlines found by words, not confirmed alerts. Search more: ', newsLinks({ name: 'Suomi puolustusvoimat ilmatila', country: 'fi' }).flatMap(([label, href], i) => [i > 0 && ', ', outside(href, label)]), '.'),
      el('h3', {}, 'Military areas nearby'),
      areas.state === 'error' ? el('p', { class: 'error' }, `Did not load: ${areas.error}. `, button('Try again', () => app.load('military'))) : areas.state !== 'ready' ? hint('Loading…')
        : areas.data.length ? [...shortList('security', areas.data, (a) => row(linkButton(a.name, () => app.showMoving('military', a)), [a.what !== a.name && a.what, `${a.km2} km²`, `${formatDistance(a.distance)} ${direction(app.center, a)}`].filter(Boolean).join(', ')), { limit: 4, id: 'military' }), el('div', { class: 'actions' }, onMap('military'))]
          : hint('None on OpenStreetMap in this area.'),
      finePrint('Military areas are from OpenStreetMap, so some can be missing. Shooting times are in the Defence Forces’ notices.'),
      el('h3', {}, 'Look closer'),
      el('ul', { class: 'links' }, securityLinks(app.center).map(([href, label]) => el('li', {}, outside(href, label)))));
  }

  function rescue() {
    const wait = pending('rescue');
    if (wait) return bodies.rescue('', wait);
    const { points, saved } = app.sources.rescue.data;
    const inside = near(points);
    const groups = Object.entries(RESCUE_KINDS).map(([kind, { label }]) => [kind, label, inside.filter((r) => r.kind === kind)]).filter(([, , list]) => list.length);
    const [closest] = groups; // the kind that matters most
    bodies.rescue(calm(closest ? `${closest[2][0].what.toLowerCase()} ${formatDistance(closest[2][0].distance)} away` : 'none here'),
      saved && hint(`The servers did not answer. This is what was saved ${formatDay(saved)}.`),
      inside.length > 0 && el('div', { class: 'actions' }, onMap('rescue')),
      groups.flatMap(([kind, label, sorted]) => { const { list, first } = nearestHelp(sorted); const [rows, more] = shortList('rescue', list, (r) => row(linkButton(r.name || r.what, () => app.showMoving('rescue', r)),
        [`${formatDistance(r.distance)} ${direction(app.center, r)}`, r.name && r.name !== r.what && r.what.toLowerCase(), r.about?.replace(/\.(?=,|$)/g, ''), r.hours && (stateNow(r, Date.now() + app.localOffset())?.text.toLowerCase() || r.hours)].filter(Boolean).join(', ')), { limit: first, id: `rescue-${kind}` }); return [el('div', { class: 'heading-row' }, el('h3', {}, label), more), rows]; }),
      !inside.length && hint('OpenStreetMap has no rescue or health points in this area. Try a larger radius.'),
      hint('Many defibrillators are missing here, and some are behind locked doors.'),
      finePrint('Distances are from the centre of the area. From OpenStreetMap.'));
  }

  function power() {
    const links = [[POWER_CUTS, 'Power cuts now, all of Finland (Sähkökatkokartta)'], ['https://www.suomi.fi/guides/preparedness/how-to-prepare-for-incidents-and-crises/power-cut', 'What to do in a power cut (Suomi.fi)'], ['https://www.fingrid.fi/en/grid/information-regarding-electricity-shortages/', 'Is there enough electricity (Fingrid)']];
    const about = [
      el('ul', { class: 'links' }, links.map(([href, label]) => el('li', {}, outside(href, label)))),
      hint('Keep well away from a fallen line and treat it as live. Call 112 if anybody is in danger, otherwise the local network company.'),
      el('h3', {}, 'Market price')];
    if (!inFinland(app.center)) return bodies.power(calm('not shown here'), hint('Shown for Finland only.'));
    const wait = pending('prices');
    // A price that is missing is no reason to open the section.
    if (wait) return bodies.power(app.sources.prices.state === 'error' ? calm('price did not load') : '', about, el('div', {}, wait));
    const hours = ahead(app.sources.prices.data);
    if (!hours.length) return bodies.power(calm('no price for now'), about, hint('The prices read last have run out. '), button('Try again', () => app.load('prices')));
    const [now] = hours;
    const best = cheapest(hours);
    const dearest = hours.reduce((a, b) => (b.price > a.price ? b : a));
    const rest = `Now ${cents(now.price)}/kWh.${best ? ` Cheapest three hours in a row ${span(best.from, best.to, now.day)}, ${cents(best.price)}.` : ''} Dearest ${span(dearest, dearest, now.day)}, ${cents(dearest.price)}.`;
    return bodies.power(calm(`${cents(now.price)}/kWh now`), about,
      hours.length > 2 ? renderPrices(hours, rest) : el('p', {}, rest),
      el('details', { class: 'fold-out' }, el('summary', {}, 'All hours as a table'), el('div', { class: 'hours', tabindex: '0', role: 'region', 'aria-label': 'Prices as a table' }, el('table', {},
        el('thead', {}, el('tr', {}, ['Hour', 'c/kWh'].map((name) => el('th', { scope: 'col' }, name)))),
        el('tbody', {}, hours.map((hour) => el('tr', {}, el('th', { scope: 'row' }, span(hour, hour, now.day)), el('td', {}, hour.price.toFixed(1)))))))),
      finePrint('This page cannot read power cuts itself. Prices are means of each hour, with VAT, without transfer and your seller’s margin. Tomorrow’s prices come in the afternoon. From ', outside('https://spot-hinta.fi/', 'spot-hinta.fi'), '.'));
  }

  function lightning() {
    if (!seesLightning(app.center)) return bodies.lightning(calm('not shown here'), hint('Lightning is shown for northern Europe only.'));
    const wait = pending('lightning');
    if (wait) return bodies.lightning('', wait, app.sources.lightning.state === 'error' && lookThere(officialPages(['lightning'], app.center)));
    const strokes = app.sources.lightning.data.map((s) => ({ ...s, distance: distance(app.center, s) })).filter((s) => s.distance <= LIGHTNING.reach);
    if (!strokes.length) return bodies.lightning(calm(`none within ${LIGHTNING.reach / 1000} km`), el('p', {}, `None within ${LIGHTNING.reach / 1000} km in the last ${LIGHTNING.hours} hours.`));
    const closest = strokes.reduce((a, b) => (b.distance < a.distance ? b : a));
    const hour = strokes.filter((s) => Date.now() - s.time < 3600000);
    return bodies.lightning(String(strokes.length),
      el('ul', { class: 'rows' },
        row(`Last one ${formatAgo(strokes[0].time)}`, `${formatDistance(strokes[0].distance)} ${direction(app.center, strokes[0])}`),
        row(linkButton(`Closest one ${formatDistance(closest.distance)} ${direction(app.center, closest)}`, () => app.showHere('stroke', closest)), formatTime(closest.time)),
        row(`${hour.length} in the last hour`, `${strokes.length} in ${LIGHTNING.hours} hours, ${strokes.filter((s) => !s.cloud).length} of them down to the ground`)),
      el('div', { class: 'actions' }, onMap('lightning')),
      hint('If you hear thunder, you are close enough to be struck: go into a building or a car.'),
      finePrint('Within 100 km, updated every 5 minutes.'));
  }

  function radiation() {
    if (!inFinland(app.center)) return bodies.radiation(calm('not shown here'), hint('Radiation is shown for Finland only.'));
    const wait = pending('radiation');
    if (wait) return bodies.radiation('', wait, app.sources.radiation.state === 'error' && lookThere(officialPages(['radiation'], app.center)));
    const [first, ...rest] = near(app.sources.radiation.data, NEAR_RADIATION).slice(0, 3);
    if (!first) return bodies.radiation(calm('no station near'), hint('No radiation station within 100 km.'));
    const all = [first, ...rest];
    const level = all.some((s) => s.dose >= DOSE.shelter) ? 'dangerous' : all.some((s) => s.dose >= DOSE.avoid) ? 'high' : all.every((s) => s.dose <= DOSE.usual[1]) ? 'usual' : 'higher than usual';
    const usual = level === 'usual';
    return bodies.radiation(usual ? calm(`usual, ${first.dose.toFixed(2)} µSv/h`) : level,
      usual && el('p', {}, `${first.dose.toFixed(2)} µSv/h in ${first.name}, ${formatDistance(first.distance)} away, at ${formatClock(first.time)}. That is usual.`),
      shortList('radiation', all, (s) => row(linkButton(s.name, () => app.showHere('radiation', s)), el('span', {}, `${s.dose.toFixed(2)} µSv/h`), `${formatDistance(s.distance)}, ${formatTime(s.time)}`), { limit: usual ? 0 : 3 }),
      el('div', { class: 'actions' }, onMap('radiation')),
      // What the figures mean is only small print while they are usual.
      (usual ? finePrint : hint)(`In Finland ${DOSE.usual[0]} to ${DOSE.usual[1].toFixed(2)} µSv/h is usual. Rain and snow can lift it for a while. A station reports itself at ${DOSE.alarm}, which is not dangerous. Staying indoors is advised from ${DOSE.avoid} and needed from ${DOSE.shelter}. Measured by the Radiation and Nuclear Safety Authority: `, outside('https://stuk.fi/en/', 'stuk.fi'), '.'));
  }

  function quakes() {
    const wait = pending('quakes');
    if (wait) return bodies.quakes('', wait);
    const list = app.sources.quakes.data;
    const latest = Math.max(...list.map((q) => q.time)); // -Infinity without any
    return bodies.quakes(!list.length ? calm('none in a year') : latest < Date.now() - FRESH_QUAKE ? calm(`last one ${formatDay(latest)}`) : `last one ${formatAgo(latest)}`,
      list.length ? shortList('quakes', list, (q) => row(q.url ? outside(q.url, `Magnitude ${q.magnitude.toFixed(1)}, ${q.place}`) : `Magnitude ${q.magnitude.toFixed(1)}, ${q.place}`, `${formatTime(q.time)}, ${formatDistance(q.distance)} away`), { limit: 4 })
        : el('p', {}, `None listed within ${QUAKES.km} km in the past year.`),
      finePrint(`Within ${QUAKES.km} km in the past year, from the `, outside('https://earthquake.usgs.gov/earthquakes/map/', 'U.S. Geological Survey'), '. Outside the United States it lists mostly those above magnitude 4.'));
  }

  return {
    renderers: { emergency, hazards, security, rescue, power, lightning, radiation, quakes },
    // The alerts themselves are drawn by app.js, which puts them together from many sources.
    uses: { warnings: ['hazards'], levels: ['hazards'], roadcond: ['hazards'], security: ['security'], military: ['security', 'drone'], rescue: ['rescue'], lightning: ['lightning'], radiation: ['radiation'], quakes: ['quakes'], prices: ['power'] },
  };
}
