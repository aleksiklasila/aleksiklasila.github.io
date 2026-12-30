// The team as the rest of the app sees it: joining and leaving, what is remembered, and what is shared.
import { newId, openCalls, tidyName } from './log.js';
import { Net } from './net.js';
import { whereAmI } from './position.js';
import { decodeRoute, encodeRoute, sampleRoute } from './route.js';
import { isSecret, newSecret, unlock } from './secret.js';
import { createSharing } from './sharing.js';
import { Team } from './team.js';
import { debounce, loadScript, store } from './util.js';

const MAX_ROUTE_POINTS = 300;

/** hooks: changed(what) for 'mode', 'status', 'people', 'log'; message(item); point(point); say(text) to the user. */
export function createTeamwork(hooks) {
  let team = null;
  let me = store.get('me', null);
  if (!isId(me?.id)) me = { id: newId(), name: '' };
  let kept = store.get('team', null);
  if (!isSecret(kept?.secret)) kept = null;
  let busy = false;
  let error = null;

  const keep = () => {
    if (!team || !kept) return;
    kept.items = team.log.all();
    store.set('team', kept);
  };
  const keepSoon = debounce(keep, 800);
  const isMine = (item) => item.from === me.id;

  const sharing = createSharing({
    place: (place) => team?.setMe({ place }),
    change() {
      if (!sharing.until) team?.setMe({ place: null });
      hooks.changed('people');
    },
    failed: hooks.say,
  });

  const self = {
    get team() { return team; },
    get me() { return me; },
    get busy() { return busy; },
    get error() { return error; },
    /** The team this browser was in last, to go back to. */
    get kept() { return team ? null : kept; },
    get invite() { return store.tab.get('invite'); },
    get secret() { return team && kept.secret; },
    get sharing() { return sharing; },
    isMine,

    setName(value) {
      const name = tidyName(value);
      if (!name || name === me.name) return;
      me = { ...me, name };
      store.set('me', me);
      team?.setMe({ name });
    },

    start: () => self.join(newSecret()),
    async join(secret) {
      if (busy || team) return;
      busy = true;
      error = null;
      hooks.changed('mode');
      try {
        if (!globalThis.crypto?.subtle) throw new Error('this browser only encrypts on https pages');
        if (!globalThis.RTCPeerConnection) throw new Error('this browser cannot connect to others');
        const [room] = await Promise.all([unlock(secret), globalThis.Peer || loadScript('../vendor/peerjs/peerjs.min.js')]);
        if (!me.name) self.setName(`Guest ${10 + Math.floor(Math.random() * 90)}`);
        if (kept?.secret !== secret) kept = { secret, items: [] };
        store.tab.set('invite', null);
        store.tab.set('team', secret);
        team = new Team({
          Net, room, me, items: kept.items,
          on: {
            people: () => hooks.changed('people'),
            status: () => hooks.changed('status'),
            point: hooks.point,
            log(changed) {
              keepSoon();
              hooks.changed('log');
              for (const item of changed) if (item.type === 'msg' && !isMine(item)) hooks.message(item);
            },
          },
        });
        keep();
      } catch (problem) {
        console.error('Joining the team failed', problem);
        error = problem.message;
      }
      busy = false;
      hooks.changed('mode');
    },

    leave() {
      sharing.stop();
      keep();
      const old = team;
      team = null;
      store.tab.set('team', null);
      hooks.changed('mode');
      return old?.leave();
    },
    forget() {
      kept = null;
      store.set('team', null);
      hooks.changed('mode');
    },
    declineInvite() {
      store.tab.set('invite', null);
      hooks.changed('mode');
    },
    /** After a reload this tab goes straight back to its team. */
    resume() {
      const secret = store.tab.get('team');
      if (isSecret(secret) && !self.invite) self.join(secret);
    },
    invited(secret) {
      if (!isSecret(secret)) return false;
      if (store.tab.get('team') !== secret) store.tab.set('invite', secret);
      return true;
    },
    closing() {
      keep();
      team?.stop();
    },

    // --- Sharing ---

    messages: () => team?.log.list('msg') || [],
    notes: () => team?.log.list('note') || [],
    routes: () => team?.log.list('route') || [],
    say: (text, area) => team?.add({ id: newId(), type: 'msg', text, area }),
    /** Asks one of the team to share where they are. Only they can turn it on. */
    askPlace: (person) => team?.add({ id: newId(), type: 'msg', text: `${person.name}, where are you?`, ask: person.id }),
    calls: () => openCalls(self.messages()),
    /** Goes out at once. The place follows in the same message when it is found, as that can take a while. */
    async askHelp() {
      const id = newId();
      const say = (text, place) => team?.add({ id, type: 'msg', help: true, text, ...(place && { area: { lat: place.lat, lon: place.lon, radius: 2000 } }) });
      const known = team?.me.place;
      const now = known && Date.now() - known.time < 60000 ? known : null;
      say(now ? helpAt(now) : 'I need help', now);
      if (now) return;
      const found = await whereAmI();
      if (openCalls(self.messages()).some((item) => item.id === id)) say(found ? helpAt(found) : 'I need help. This device cannot tell where I am.', found);
    },
    putNote: (note) => team?.add({ ...note, type: 'note' }),
    dropItem: (item) => team?.add({ id: item.id, type: item.type, gone: true }),
    putRoute({ points, name }) {
      const line = points.length > MAX_ROUTE_POINTS ? sampleRoute(points, MAX_ROUTE_POINTS) : points;
      return team?.add({ id: `route-${me.id}`, type: 'route', title: name || '', path: encodeRoute(line) });
    },
    routePoints: (route) => decodeRoute(route.path),
    point: (point) => team?.point(point),
  };
  return self;
}

const helpAt = ({ lat, lon, accuracy }) => `I need help. I am at ${lat.toFixed(5)}, ${lon.toFixed(5)}, within ${Math.max(10, accuracy)} m`;
const isId = (value) => typeof value === 'string' && /^[\w-]{1,60}$/.test(value);
