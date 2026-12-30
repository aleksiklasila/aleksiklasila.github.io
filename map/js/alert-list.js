// One alert as a row that opens into everything known about it. Used on the Alerts tab and in watch mode.
import { KINDS, LEVELS, adviceOn, gradeText, placeText, regionNames, tellsWhatToDo, when } from './alerts.js';
import { newsLinks } from './media.js';
import { POWER_CUTS } from './power.js';
import { el, formatTime } from './util.js';

/** Weather that brings trees and snow down on the lines. */
const CUTS_POWER = ['wind', 'thunder', 'snow'];

const outside = (href, words) => el('a', { href, target: '_blank', rel: 'noopener' }, words);
export const badge = (level) => el('span', { class: `level level-${level}` }, LEVELS[level].name);

/** What is measured near here for the warning. */
const measuredHere = (said) => said && el('div', { class: 'alert-near' }, el('b', {}, said.title), said.detail && el('span', { class: 'dim' }, said.detail),
  said.rows && el('ul', {}, said.rows.map(([name, words, away]) => el('li', {}, el('span', { lang: 'fi' }, name), el('b', {}, words), el('span', { class: 'dim' }, away)))));

/** actions: {known, open: Set of ids, show(alert)?, jump(tab, section), near(alert)?: see evidence.js}. `told` is advice that stands next to the list already. */
export function alertCard(alert, { known, open, show, jump, told, near }) {
  const advice = adviceOn(alert);
  const upFront = tellsWhatToDo(alert) && advice !== told;
  const kind = KINDS[alert.kind] || KINDS.other;
  const names = regionNames(alert, known);
  const fact = (name, value) => value && el('p', {}, el('span', { class: 'dim' }, `${name}: `), value);
  const abroad = alert.where === 'abroad' || Boolean(alert.country);
  const more = () => [
    // What to do comes first: somebody in a hurry may read no further.
    advice && !upFront && el('p', { class: 'advice' }, advice),
    alert.smoke && el('p', {}, alert.smoke),
    alert.text && el('p', {}, alert.text),
    measuredHere(near?.(alert)),
    el('div', { class: 'actions' },
      alert.act && el('button', { type: 'button', class: 'btn main', onclick: () => { jump('plan', 'directions'); alert.act.run(); } }, alert.act.label),
      show && (alert.regions.length > 0 || alert.point || alert.outline) && el('button', { type: 'button', class: 'btn', onclick: () => show(alert) }, 'Show on the map'),
      kind.section && !(kind.section[1] === 'hazards') && el('button', { type: 'button', class: 'btn', onclick: () => jump(...kind.section) }, 'More data')),
    alert.also?.length > 0 && el('ul', { class: 'rows' }, alert.also.toSorted((a, b) => a.from - b.from).map((other) => el('li', {}, `Also ${when(other)}`, other.text && el('span', { class: 'dim' }, other.text)))),
    fact('Level', `${LEVELS[alert.level].name}: ${LEVELS[alert.level].about}`),
    alert.grade > 0 && fact('Official grade', alert.gradeWords || gradeText(alert.grade)),
    Number.isFinite(alert.chance) && fact('Chance', `${alert.chance} %`),
    names.length > 0 && fact('Areas', names.join(', ')),
    alert.sent && fact('Sent', formatTime(alert.sent)),
    fact('From', alert.url ? outside(alert.url, alert.source) : alert.source),
    CUTS_POWER.includes(alert.kind) && !abroad && fact('Power cuts', outside(POWER_CUTS, 'map of all of Finland')),
    el('p', { class: 'dim' }, 'News about it: ', newsLinks({ name: abroad ? `${alert.title} ${alert.country || ''}`.trim() : `${kind.fi || alert.title} ${names[0] || ''}`.trim(), country: abroad ? '' : 'fi' }).flatMap(([label, href], i) => [i > 0 && ', ', outside(href, label)])),
  ];
  const body = el('div', { class: 'alert-more' });
  const details = el('details', { class: `alert alert-${alert.level}`, 'data-id': alert.id },
    el('summary', {}, badge(alert.level), el('span', { class: 'alert-main' }, el('b', {}, alert.title), el('span', { class: 'dim' }, `${placeText(alert, known)}: ${when(alert)}${alert.also?.length ? `, and ${alert.also.length} more ${alert.also.length > 1 ? 'times' : 'time'}` : ''}`), upFront && el('span', { class: 'alert-do' }, advice))), body);
  // Filled when somebody opens it: there can be a hundred of these.
  const fill = () => { if (!body.childNodes.length) body.append(...more().filter(Boolean)); };
  if (open.has(alert.id)) { details.open = true; fill(); }
  details.addEventListener('toggle', () => { open[details.open ? 'add' : 'delete'](alert.id); if (details.open) fill(); });
  return details;
}

/** What could not be read here can be read where it comes from. pages: see officialPages() in safety.js. */
export const lookThere = (pages) => pages?.length > 0 && el('p', {}, 'See for yourself: ', pages.flatMap(([what, url], i) => [i > 0 && ', ', outside(url, what)]), '.');

/** What no web page can read, and where to get it. */
export const cannotRead = (listen) => el('p', { class: 'hint' }, 'Not here: emergency warnings (vaaratiedote), air raid alarms and rescue missions. Use the ',
  outside('https://112.fi/en/112-suomi-application', '112 Suomi app'), ', ', outside('https://112.fi/en/emergency-warnings', '112.fi'), ' and Yle.', listen && [' ', listen]);
