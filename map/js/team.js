// One team session: who is here, where they are and what they share. Speaks over a Net, encrypts with
// the unlocked secret, and trusts nothing it receives. No page or map code in here.
import { TeamLog, tidyName } from './log.js';
import { validPoint } from './util.js';

const MAX_BYTES = 3_000_000;
const MAX_PEOPLE = 30;
/** How long somebody who dropped out stays on the map at their last known place. */
const REMEMBER_MS = 6 * 3600000;
const PROVE_MS = 10000;
const SEND_MS = 2500;

const age = (value) => (Number.isFinite(value) ? Math.min(Math.max(0, value), REMEMBER_MS) : 0);
/** Times go out as ages, because the clocks of two devices rarely agree. */
function packPerson({ id, name, online, seen, place }) {
  const now = Date.now();
  return { id, name, online, age: online ? 0 : now - seen, place: place && { lat: place.lat, lon: place.lon, accuracy: place.accuracy, age: now - place.time } };
}
export function readPerson(raw) {
  if (!raw || typeof raw.id !== 'string' || !/^[\w-]{1,60}$/.test(raw.id)) return null;
  const now = Date.now();
  const place = raw.place && validPoint(raw.place.lat, raw.place.lon)
    ? { lat: raw.place.lat, lon: raw.place.lon, accuracy: age(raw.place.accuracy), time: now - age(raw.place.age) } : null;
  return { id: raw.id, name: tidyName(raw.name) || 'Guest', online: raw.online !== false, seen: now - age(raw.age), place };
}

export class Team {
  /** on: people(), log(changedItems), status(), point({lat, lon, name}) */
  constructor({ Net, room, me, items = [], on }) {
    this.room = room;
    this.me = { ...me, online: true, seen: Date.now(), place: null };
    this.log = new TeamLog(items);
    this.on = on;
    this.people = new Map(); // everybody but me
    this.members = new Map(); // links that have proved they know the secret -> person id
    this.unsent = new Set();
    this.reading = new Map();
    this.writing = Promise.resolve();
    this.net = new Net(room.id, {
      opened: (link) => this.opened(link),
      closed: (link) => this.closed(link),
      frame: (link, data) => this.frame(link, data),
      status: () => this.statusChanged(),
    });
  }

  /** 'connecting' until there is somebody to talk to or this browser hosts. */
  get status() {
    if (this.net.status === 'host') return 'online';
    return this.net.status === 'guest' && this.members.size ? 'online' : 'connecting';
  }
  get hosting() { return this.net.status === 'host'; }
  /** Nobody new gets in, and who is not connected yet cannot be. */
  get serverDown() { return this.net.down; }
  get unreachable() { return this.net.unreachable > 1; }

  statusChanged() {
    if (!this.net) return; // still being built
    if (this.hosting) {
      // What waited for a host is with the team now, and whoever has not come back yet is away.
      this.unsent.clear();
      for (const person of this.people.values()) this.away(person);
      this.on.log([]);
      this.on.people();
    }
    this.on.status();
  }

  away(person) {
    person.online = false;
    if (!person.place) this.people.delete(person.id);
  }

  opened(link) {
    if (this.net.status !== 'host') this.write([link], this.hello());
    // Whoever cannot prove that they know the secret is sent away again.
    setTimeout(() => { if (!this.members.has(link)) this.net.close(link); }, PROVE_MS);
  }

  closed(link) {
    const id = this.members.get(link);
    this.members.delete(link);
    this.reading.delete(link);
    if (!this.hosting || !id || [...this.members.values()].includes(id)) return;
    const person = this.people.get(id);
    if (person) {
      person.seen = Date.now();
      this.away(person);
      this.peopleChanged();
    }
  }

  frame(link, data) {
    // Decrypting takes a moment, so frames queue up to stay in order.
    const next = (this.reading.get(link) || Promise.resolve()).then(async () => {
      if (!this.net.links.has(link)) return;
      let message;
      try {
        if (!(data?.byteLength <= MAX_BYTES)) throw new Error('not a message');
        message = await this.room.open(data);
      } catch {
        this.net.close(link);
        return;
      }
      if (this.net.links.has(link) && message && typeof message === 'object') this.receive(link, message);
    });
    this.reading.set(link, next);
  }

  receive(link, message) {
    const known = this.members.has(link);
    if (!known) {
      // A guest introduces itself first, and a room is not endless.
      if (this.hosting && (message.t !== 'hello' || this.members.size >= MAX_PEOPLE)) { this.net.close(link); return; }
      this.members.set(link, null);
      this.net.confirmed();
      this.on.status();
    }
    const actions = {
      hello: () => {
        if (this.hosting) {
          this.meet(link, message.me);
          const changed = this.log.merge(message.log);
          this.write([link], this.hello());
          this.spread(changed, link);
        } else {
          const host = readPerson(message.me);
          if (host) this.members.set(link, host.id);
          this.arrived(message.log);
        }
      },
      me: () => this.hosting && this.meet(link, message.me),
      people: () => {
        if (this.hosting || !Array.isArray(message.people)) return;
        const people = message.people.slice(0, 200).map(readPerson).filter((person) => person && person.id !== this.me.id);
        this.people = new Map(people.map((person) => [person.id, person]));
        this.on.people();
      },
      add: () => {
        if (this.hosting) this.spread(this.log.merge(message.log));
        else this.arrived(message.log);
      },
      point: () => {
        if (!validPoint(message.lat, message.lon)) return;
        const point = { t: 'point', lat: message.lat, lon: message.lon, name: tidyName(message.name) || 'Guest' };
        if (this.hosting) this.write([...this.members.keys()].filter((other) => other !== link), point);
        this.on.point(point);
      },
      bye: () => {
        this.people.delete(this.members.get(link));
        this.members.set(link, null);
        if (this.hosting) this.peopleChanged(true);
        else this.on.people();
        this.net.close(link);
      },
    };
    if (Object.hasOwn(actions, message.t)) actions[message.t]();
  }

  meet(link, raw) {
    const person = readPerson(raw);
    if (!person || person.id === this.me.id) return;
    person.online = true;
    this.members.set(link, person.id);
    const old = this.people.get(person.id);
    this.people.set(person.id, person);
    // Only movement can wait a moment.
    this.peopleChanged(!old?.online || old.name !== person.name || !person.place);
  }

  /** Items from the host: whatever it sends has reached the team. */
  arrived(log) {
    if (!Array.isArray(log)) return;
    log.forEach((item) => this.unsent.delete(item?.id));
    this.on.log(this.log.merge(log));
  }

  /** As the host, pass on what was new. The sender gets it back too, which tells it that it arrived. */
  spread(changed, except) {
    if (!changed.length) return;
    this.write([...this.members.keys()].filter((link) => link !== except), { t: 'add', log: changed });
    this.on.log(changed);
  }

  hello() { return { t: 'hello', me: packPerson(this.me), log: this.log.all() }; }

  write(links, message) {
    if (!links.length) return this.writing;
    this.writing = this.writing.then(async () => {
      const bytes = await this.room.seal(message);
      links.forEach((link) => this.net.send(link, bytes));
    });
    return this.writing;
  }
  toAll(message) { return this.write([...this.members.keys()], message); }

  /** Tell the others who is here, at most every few seconds: everybody's place changes all the time. */
  peopleChanged(now = false) {
    this.on.people();
    if (now) {
      clearTimeout(this.tellSoon);
      this.tellSoon = null;
    }
    this.tellSoon ??= setTimeout(() => {
      this.tellSoon = null;
      if (this.stopped) return;
      for (const person of this.people.values()) if (!person.online && Date.now() - person.seen > REMEMBER_MS) this.people.delete(person.id);
      if (this.hosting) this.toAll({ t: 'people', people: [this.me, ...this.people.values()].map(packPerson) });
      else if (this.net.status === 'guest') this.toAll({ t: 'me', me: packPerson(this.me) });
    }, now ? 0 : SEND_MS);
  }

  // --- What the user does ---

  setMe(change) {
    Object.assign(this.me, change);
    // A new name, or an end to sharing, should not wait.
    this.peopleChanged('name' in change || change.place === null);
  }

  add(item) {
    const [added] = this.log.merge([{ ...item, from: this.me.id, name: this.me.name, at: this.log.stamp() }]);
    if (!added) return null;
    if (this.hosting) this.spread([added]);
    else {
      this.unsent.add(added.id);
      this.toAll({ t: 'add', log: [added] });
      this.on.log([added]);
    }
    return added;
  }

  point({ lat, lon }) {
    const point = { t: 'point', lat, lon, name: this.me.name };
    this.toAll(point);
    this.on.point(point);
  }

  /** Say goodbye, so that the others do not take it for a lost connection. */
  async leave() {
    this.stopped = true;
    await this.toAll({ t: 'bye' });
    await new Promise((done) => setTimeout(done, 300));
    this.net.stop();
  }

  /** The page is closing: free the meeting point's name at once. */
  stop() {
    this.stopped = true;
    this.net.stop();
  }
}
