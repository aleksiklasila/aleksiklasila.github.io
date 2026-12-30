// "On this drive": what the road network says about the drive that Directions shows.
import { hoursText } from './notices.js';
import { LIGHT_COLORS, waitText, waitsText } from './lights.js';
import { CONDITIONS } from './live.js';
import { cameraImage } from './sources.js';
import { el, formatClock, formatDistance, formatTemp } from './util.js';

const PARTS = { announcements: 'accidents and other notices', roadworks: 'roadworks', roads: 'road conditions', flow: 'traffic speed', cameras: 'road cameras', signs: 'electronic road signs', lights: 'traffic lights in Oulu' };
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const until = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(new Date(time).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
const where = ({ at, passing, ahead }) => (ahead !== undefined ? (ahead < 300 ? 'here, now' : `in ${formatDistance(ahead)}, about ${formatClock(passing)}`) : at < 500 ? 'at the start' : `after ${formatDistance(at)}, about ${formatClock(passing)}`);

/** The one thing to know before leaving, or null. */
export const worstNotice = (view) => view?.notices?.find((one) => one.weight === 3 && !one.across) || view?.notices?.find((one) => one.type === 'Accident' && !one.across) || null;
export const driveHeadline = (notice) => `${notice.type === 'Accident' ? 'Accident' : 'Road closed'} ${where(notice)}`;

export function createDrivePanel({ app, button, linkButton, hint }) {
  const open = new Set(); // folded parts that somebody opened
  const fold = (key, title, ...content) => el('details', { class: 'turns', 'data-fold': key, open: open.has(key), ontoggle: (event) => { if (event.target.open) open.add(key); else open.delete(key); } }, el('summary', {}, title), ...content);
  const dot = (color) => el('i', { class: 'dot', style: `background:${color}` });

  const notice = (one) => {
    const said = [...one.effects, ...one.other];
    const hours = hoursText(one.hours);
    return el('li', {},
      el('span', {}, el('b', {}, one.weight === 3 ? 'Closed' : one.type), ' ', el('button', { type: 'button', class: 'link', onclick: () => app.showNotice(one) }, one.name)),
      said.length > 0 && el('span', {}, said.join(', ').replace(/^./, (c) => c.toUpperCase())),
      el('span', { class: 'dim' }, [
        where(one), one.sites > 1 && `${one.sites} sites`, one.across ? 'the other direction' : one.towards && `towards ${one.towards}`,
        hours && `${one.working === false ? 'no work when you pass, ' : ''}work ${hours}`,
        one.end && (one.overdue ? `was to end ${until(one.end)}, but is still listed` : `until ${until(one.end)}`),
      ].filter(Boolean).join(' · ')),
      (one.weight === 3 || one.type === 'Accident') && !one.across && one !== worstNotice(app.trip.drive.view) && el('span', {}, around(one)));
  };

  /** Main roads: one line when all is well, else the stretches that are not. */
  function surface(roads) {
    if (!roads.length) return hint('No road condition forecast for these roads. It covers main roads.');
    const bad = roads.filter((road) => road.level > 0);
    const unknown = roads.filter((road) => !road.condition);
    if (bad.length) return el('ul', { class: 'rows' }, bad.map((road) => el('li', {},
      el('span', {}, dot(CONDITIONS[road.condition].color), el('b', {}, `${CONDITIONS[road.condition].label} road conditions`), ` ${road.name}`),
      el('span', { class: 'dim' }, [where(road), `for ${formatDistance(road.to - road.from)}`, road.surface, Number.isFinite(road.road) && `road ${formatTemp(road.road)}`].filter(Boolean).join(' · ')))));
    if (unknown.length === roads.length) return hint('The road condition forecast does not reach that far ahead. It covers about 12 hours.');
    return el('p', {}, dot(CONDITIONS.NORMAL_CONDITION.color), `Normal road conditions on the main roads${unknown.length ? ' as far as the forecast reaches, about 12 hours' : ''}.`);
  }

  /** The button that looks for a way around, or how that goes. */
  function around(one) {
    const { around: search } = app.trip;
    if (search?.id === one.id && search.state === 'loading') return el('span', { role: 'status' }, 'Looking for a way around. This can take 20 seconds…');
    return [search?.id === one.id && el('span', { class: 'error', role: 'alert' }, `${search.error} `), button(search?.id === one.id ? 'Try again' : 'Find a way around', () => app.goAround(one), { 'data-kind': `around-${one.id}` })];
  }

  function onThisDrive() {
    const { drive } = app.trip;
    if (!drive) return null;
    const title = el('h3', {}, 'On this drive');
    if (drive.state === 'loading') return el('div', { class: 'drive' }, title, hint('Checking the roads…'));
    const { view: { notices, roads, slow, cameras, signs, lights }, failed, old, checked } = drive;
    const again = (words) => button(words, () => app.checkDrive(), { 'data-kind': 'check-drive' });
    const main = notices?.filter((one) => one.weight >= 2 || one.type === 'Accident') || [];
    const small = notices?.filter((one) => !main.includes(one)) || [];
    const complete = !failed.includes('announcements') && !failed.includes('roadworks');
    return el('div', { class: 'drive' }, title,
      failed.length > 0 && el('p', { class: 'error', role: 'alert' }, `Could not read ${failed.map((name) => PARTS[name]).join(', ')}. `, again('Try again')),
      old.length > 0 && el('p', { class: 'error' }, `The last check did not get ${old.map((name) => PARTS[name]).join(', ')}, so that part is older. `),
      main.length > 0 && el('ul', { class: 'rows' }, main.map(notice)),
      !main.length && complete && el('p', {}, small.length ? 'No closures, accidents or long waits announced.' : 'No closures, accidents or roadworks announced.'),
      small.length > 0 && fold('small', `${plural(small.length, 'smaller notice')}`, el('ul', { class: 'rows' }, small.map(notice))),
      roads && surface(roads),
      slow?.length > 0 && el('ul', { class: 'rows' }, slow.map((one) => el('li', {}, el('span', {}, el('b', {}, 'Slow traffic '), one.name), el('span', { class: 'dim' }, `${where(one)} · ${one.speed} km/h now, ${one.free} % of normal, in one direction at least`)))),
      lights?.length > 0 && el('p', {}, waitsText(lights)),
      lights?.some((one) => one.level > 0) && el('ul', { class: 'rows' }, lights.filter((one) => one.level > 0).map((one) => el('li', {}, el('span', {}, dot(LIGHT_COLORS[one.level]), linkButton(one.name, () => app.showLight(one))), el('span', { class: 'dim' }, `${where(one)} · busier than normal, ${waitText(one)}`)))),
      signs?.length > 0 && el('ul', { class: 'rows' }, signs.map(({ words, level, foreign, signs: [first, ...others] }) => el('li', {},
        el('span', {}, dot(Object.values(CONDITIONS)[level].color), 'A sign says: ', el('b', foreign ? { lang: 'fi' } : {}, words)),
        el('span', { class: 'dim' }, `${where(first)}${others.length ? ` · ${others.length} more` : ''} · it can be for the other direction`)))),
      cameras?.length > 0 && fold('cameras', plural(cameras.length, 'camera'), el('div', { class: 'thumbs' }, cameras.map((camera) => el('button', { type: 'button', class: 'thumb', onclick: () => app.openCamera(camera, undefined, 0, cameras) },
        el('img', { src: cameraImage(camera.presets[0], true), alt: '', loading: 'lazy' }), el('span', {}, camera.name), el('span', { class: 'dim' }, where(camera)))))),
      el('p', { class: 'hint' }, `Checked ${formatClock(checked)} from Fintraffic. Finland only, and few city streets. Checked every 5 minutes while this page is open. Watch mode keeps the screen on and sounds an alarm for a new closure or accident ahead.`),
      el('div', { class: 'actions' }, button('Watch and alarm', app.startWatch), !failed.length && again('Check again')));
  }
  onThisDrive.around = around;
  return onThisDrive;
}
