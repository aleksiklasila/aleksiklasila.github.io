// Speeds are in pixels per tick, times in ticks. There are 60 ticks a second.
// hit: damage of a direct hit, blast: radius of the explosion, dmg: its damage,
// dig: radius of the hole that a bullet leaves, wait: time between shots,
// clip: shots before a reload, load: how long that takes. reach: how far away
// a bot still tries it, 0 for never.
export const WEAPONS = {
  shotgun: { name: 'Shotgun', about: 'Short range, wide', speed: 4.6, count: 9, spread: .15, hit: 5, dig: 2, grav: .012, life: 50, clip: 6, wait: 34, load: 130, kick: .4, look: 'shot', sound: 'bang' },
  chaingun: { name: 'Chaingun', about: 'Steady stream', speed: 5.2, spread: .07, hit: 4, dig: 1.6, grav: .008, life: 90, clip: 45, wait: 5, load: 190, kick: .06, look: 'shot', sound: 'tick' },
  rifle: { name: 'Rifle', about: 'One precise hit', speed: 11, spread: .005, hit: 34, dig: 2, grav: 0, life: 70, clip: 4, wait: 50, load: 170, kick: .5, look: 'long', sound: 'crack' },
  bazooka: { name: 'Bazooka', about: 'Fast rocket', speed: 1.6, push: .09, top: 5, blast: 15, dmg: 44, grav: 0, life: 240, clip: 3, wait: 40, load: 170, kick: .4, look: 'rocket', sound: 'whoosh', smoke: 1 },
  grenade: { name: 'Grenade', about: 'Bounces, then blows', speed: 3.3, bounce: .55, blast: 18, dmg: 52, grav: .045, fuse: 130, clip: 3, wait: 38, load: 190, look: 'grenade', sound: 'throw' },
  cluster: { name: 'Cluster bomb', about: 'Splits into nine', speed: 3, bounce: .4, blast: 9, dmg: 18, grav: .045, fuse: 95, split: ['bomblet', 9], clip: 2, wait: 45, load: 230, look: 'cluster', sound: 'throw' },
  mine: { name: 'Mine', about: 'Waits for a worm', speed: 1.7, bounce: 0, blast: 15, dmg: 48, grav: .045, near: 13, arm: 60, fuse: 2700, clip: 3, wait: 35, load: 240, look: 'mine', sound: 'throw', reach: 60 },
  laser: { name: 'Laser', about: 'Instant beam', beam: 230, hit: 1.5, dig: 1, clip: 45, wait: 1, load: 200, look: 'beam', sound: 'zap' },
  homing: { name: 'Homing missile', about: 'Follows a worm', speed: 1.4, push: .04, top: 2.7, turn: .055, blast: 13, dmg: 36, grav: 0, life: 330, clip: 2, wait: 50, load: 260, kick: .3, look: 'rocket', sound: 'whoosh', smoke: 1 },
  flamer: { name: 'Flamethrower', about: 'Close and hot', speed: 2.7, count: 2, spread: .13, hit: 1.1, grav: .022, life: 46, clip: 90, wait: 2, load: 210, look: 'flame', sound: 'hiss', reach: 70 },
  dripper: { name: 'Spark rocket', about: 'Rains hot shrapnel', speed: 1.8, push: .05, top: 3.6, blast: 9, dmg: 20, grav: 0, life: 200, drop: ['spark', 5], clip: 2, wait: 45, load: 210, kick: .3, look: 'rocket', sound: 'whoosh' },
  dirtball: { name: 'Dirt gun', about: 'Builds instead of digs', speed: 3.2, grav: .04, fill: 10, life: 200, clip: 5, wait: 22, load: 110, look: 'dirt', sound: 'throw', reach: 0 },
  plasma: { name: 'Plasma', about: 'Small blasts, quickly', speed: 3.4, spread: .03, blast: 6, dmg: 14, grav: 0, life: 120, clip: 12, wait: 13, load: 170, kick: .12, look: 'plasma', sound: 'plasma' },
  ricochet: { name: 'Ricochet', about: 'Bounces off walls', speed: 5, bounce: 1, touch: true, self: true, hops: 9, hit: 24, grav: 0, life: 260, clip: 5, wait: 26, load: 170, kick: .15, look: 'ricochet', sound: 'crack' },
  railgun: { name: 'Railgun', about: 'Goes through dirt and worms', beam: 320, through: 90, hit: 38, clip: 2, wait: 70, load: 260, kick: .9, look: 'beam', sound: 'rail' },
  sticky: { name: 'Sticky bomb', about: 'Clings to walls and worms', speed: 3.2, bounce: 0, touch: true, stick: true, blast: 15, dmg: 50, grav: .04, fuse: 120, clip: 3, wait: 32, load: 200, look: 'sticky', sound: 'throw' },
  spikes: { name: 'Spike ball', about: 'Bursts into spikes', speed: 3, bounce: .5, blast: 5, dmg: 10, grav: .045, fuse: 80, split: ['spike', 18], clip: 2, wait: 42, load: 210, look: 'spikes', sound: 'throw' },
  napalm: { name: 'Napalm', about: 'Sets the place on fire', speed: 2.9, blast: 8, dmg: 12, grav: .035, life: 240, split: ['fire', 28], clip: 2, wait: 45, load: 240, look: 'napalm', sound: 'throw' },
  saw: { name: 'Saw blade', about: 'Cuts dirt and comes back', speed: 3.3, saw: 46, hit: 13, dig: 3.5, grav: 0, life: 230, clip: 2, wait: 30, load: 150, look: 'saw', sound: 'saw', reach: 130 },
  hole: { name: 'Black hole', about: 'Pulls everything in', speed: 2.6, hole: 48, pull: 85, blast: 17, dmg: 46, grav: 0, fuse: 230, clip: 1, wait: 50, load: 380, look: 'hole', sound: 'plasma', reach: 130 },
  nuke: { name: 'Nuke', about: 'Slow, and best far away', speed: 1.2, push: .02, top: 2.3, blast: 38, dmg: 115, grav: .004, life: 400, clip: 1, wait: 60, load: 720, kick: .8, look: 'nuke', sound: 'whoosh', smoke: 1 },
  trap: { name: 'Booby trap', about: 'Looks like a health crate', speed: 1.3, bounce: 0, blast: 16, dmg: 62, grav: .045, near: 8, arm: 50, fuse: 3600, clip: 2, wait: 40, load: 300, look: 'trap', sound: 'throw', reach: 55 },
  blower: { name: 'Air cannon', about: 'Pushes worms, and you too', speed: 4.2, count: 5, spread: .2, hit: .8, shove: .32, grav: 0, life: 26, clip: 8, wait: 16, load: 120, kick: 1.5, look: 'puff', sound: 'whoosh', reach: 0 },
  drill: { name: 'Drill', about: 'Tunnels in a blink', speed: 5, drill: 6, hit: 12, grav: 0, life: 13, clip: 6, wait: 12, load: 110, look: 'drill', sound: 'saw', reach: 0 },
  swarm: { name: 'Swarm', about: 'Six small rockets at once', speed: 1.5, count: 6, spread: .4, push: .06, top: 3.3, turn: .03, blast: 6, dmg: 13, grav: 0, life: 190, clip: 2, wait: 55, load: 250, kick: .4, look: 'mini', sound: 'whoosh' },
  flak: { name: 'Flak', about: 'Bursts next to a worm', speed: 4.4, spread: .03, near: 17, arm: 7, blast: 7, dmg: 15, grav: .004, life: 60, split: ['shard', 10], clip: 4, wait: 28, load: 190, kick: .3, look: 'flak', sound: 'bang', reach: 180 },
  banana: { name: 'Banana bomb', about: 'Five more come out of it', speed: 3, bounce: .6, blast: 14, dmg: 40, grav: .045, fuse: 135, split: ['slice', 5], clip: 1, wait: 50, load: 430, look: 'banana', sound: 'throw' },
  buster: { name: 'Bunker buster', about: 'Digs in, then blows', speed: 2, push: .08, top: 4.2, bore: 15, blast: 19, dmg: 58, grav: 0, life: 260, clip: 2, wait: 45, load: 240, kick: .5, look: 'buster', sound: 'whoosh', smoke: 1 },
  lightning: { name: 'Lightning', about: 'Jumps from worm to worm', beam: 125, bolt: 65, hit: 10, clip: 10, wait: 14, load: 190, look: 'beam', sound: 'bolt', reach: 115 },
  freeze: { name: 'Ice gun', about: 'Slows worms down', speed: 3.8, spread: .05, hit: 5, cold: 200, dig: 1, grav: .006, life: 80, clip: 10, wait: 12, load: 170, look: 'ice', sound: 'ice', reach: 150 },
  gas: { name: 'Gas grenade', about: 'Leaves a cloud that bites', speed: 2.8, bounce: .2, touch: true, blast: 4, dmg: 5, grav: .045, fuse: 65, split: ['fume', 16], clip: 2, wait: 45, load: 270, look: 'gas', sound: 'throw', reach: 140 },
  blink: { name: 'Blink', about: 'Puts you where it lands', speed: 5.5, blink: true, grav: .015, life: 42, clip: 3, wait: 30, load: 210, look: 'blink', sound: 'plasma', reach: 0 },
  harpoon: { name: 'Harpoon', about: 'Drags a worm to you', speed: 7, hit: 20, shove: -.42, dig: 1, grav: .008, life: 32, clip: 3, wait: 36, load: 160, look: 'harpoon', sound: 'throw', reach: 170 },
  leech: { name: 'Leech gun', about: 'Heals you as it hurts', speed: 4.4, spread: .05, hit: 6, heal: .6, dig: 1, grav: 0, life: 38, clip: 16, wait: 9, load: 200, look: 'leech', sound: 'plasma', reach: 130 },
  turret: { name: 'Turret', about: 'Shoots by itself for a while', speed: 1.4, bounce: 0, sentry: 120, arm: 40, fuse: 900, blast: 6, dmg: 9, grav: .045, clip: 1, wait: 40, load: 620, look: 'turret', sound: 'throw', reach: 110 },
  frog: { name: 'Frog', about: 'Hops to a worm and blows', speed: 2, bounce: 0, leap: 18, near: 9, arm: 45, blast: 17, dmg: 54, grav: .045, fuse: 460, clip: 1, wait: 45, load: 360, look: 'frog', sound: 'croak', reach: 150 }
}

// What other weapons let go of. Nobody can pick these.
export const PARTS = {
  bomblet: { speed: 1.7, bounce: .35, blast: 9, dmg: 20, grav: .045, fuse: 55, look: 'bomblet' },
  spark: { speed: .5, hit: 7, dig: 2.5, grav: .035, life: 130, look: 'spark' },
  spike: { speed: 3.6, all: true, hit: 11, dig: 1.5, grav: .02, life: 60, look: 'long' },
  fire: { speed: 1.5, hit: 1.6, grav: .03, life: 170, look: 'flame' },
  shard: { speed: 3, all: true, hit: 5, dig: 1, grav: .01, life: 18, look: 'spark' },
  slice: { speed: 2.5, bounce: .6, blast: 14, dmg: 33, grav: .045, fuse: 78, look: 'banana' },
  fume: { speed: .75, all: true, cloud: 9, hit: 1.1, grav: 0, life: 300, look: 'fume' },
  slug: { speed: 5, hit: 5, dig: 1, grav: 0, life: 36, look: 'shot' }
}
PARTS.bomblet.from = 'cluster'
PARTS.spark.from = 'dripper'
PARTS.spike.from = 'spikes'
PARTS.fire.from = 'napalm'
PARTS.shard.from = 'flak'
PARTS.slice.from = 'banana'
PARTS.fume.from = 'gas'
PARTS.slug.from = 'turret'

for (const all of [WEAPONS, PARTS]) for (const [key, d] of Object.entries(all)) {
  d.key = key
  // Worth telling the others in a room where it is.
  d.big = !!(d.blast || d.saw || d.hops || d.hole)
}
export const DEFS = { ...WEAPONS, ...PARTS }

// What hurts, so what a bot can use.
export const LOANS = Object.keys(WEAPONS).filter(k => WEAPONS[k].reach !== 0)

export const SLOTS = 5
export const STARTERS = ['shotgun', 'bazooka', 'grenade', 'chaingun', 'laser']
