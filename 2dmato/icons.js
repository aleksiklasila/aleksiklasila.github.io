// A small picture of each weapon, one letter a pixel.
const INK = { k: '#5d6670', g: '#98a2ab', w: '#e6ebef', b: '#a06b3a', d: '#6f4a28', r: '#e5533d', o: '#ff9a3c', y: '#ffd65c', n: '#7cc04f', e: '#4b7d34', c: '#6fe3f0', l: '#4f9dff', p: '#b06bff', u: '#6a35b0' }
const ART = {
  shotgun: ['............', 'gggggggggggg', '.bbkkkkkkkk.', 'bbbbk.......', 'bb..........'],
  chaingun: ['..kkkkgwgwgw', '.kkkkkgggggg', '..kkkkgwgwgw', '...yk.......', '..yy........', '.yy.........'],
  rifle: ['....kkkk....', '.....kk.....', '.bbkkkkggggw', 'bbbbkk......', 'bb..k.......'],
  bazooka: ['....k.......', 'k.eeeeeee.rr', 'keeeeeeeewrr', 'k.eeeeeee.rr', '...k..k.....'],
  grenade: ['....kkg.....', '....nn.g....', '...nnnn.....', '..nnnwnn....', '..nennen....', '..nnnnnn....', '...nnnn.....'],
  cluster: ['...oo.......', '..oooo..kk..', '..oowo.kkkk.', '...oo...kk..', '......oo....', '.kk..oooo...', 'kkkk.oowo...', '.kk...oo....'],
  mine: ['.....r......', '....kkk.....', '..kkgggkk...', '.kkkkkkkkk..', '.g.g.g.g.g..'],
  laser: ['............', '.kkkkkgg....', 'bkkkkkkgrrrr', 'bbkk........', 'bb..........'],
  homing: ['r...........', 'rrwwwwwww...', '.wwwwlwwwrr.', 'rrwwwwwww...', 'r...........'],
  flamer: ['.......o..y.', 'rrkkkkgooyyo', 'rr.kk..oyywy', 'rr.k...ooyyo', '........o.o.'],
  dripper: ['r...........', 'rwwwwwww....', '.wwwwwwwoo..', 'rwwwwwww....', 'r.y..y..y...', '..o.y...o...', '....o.y.....'],
  dirtball: ['....bbb.....', '..bbbdbb....', '.bbdbbbbb...', '.bbbbbdbb...', '..bdbbbb....', '....bbb.....'],
  plasma: ['....cc......', '..clllc.....', '.cllwwlc.c..', '.cllwwlc..c.', '..clllc.c...', '....cc......'],
  ricochet: ['w..........w', '.w........w.', '..w..k...w..', '...w.k..y...', '....wkw.....', '.....k......', '.....k......'],
  railgun: ['.kkkkkkkkkkk', 'kkkcccccccc.', '.kkkkkkkkkkk', '..bk........', '.bb.........'],
  sticky: ['....pp......', '..pppppp....', '..ppwppp....', '.pppppppp...', '..pppppp....', '..p.pp.p....', '..p..p......'],
  spikes: ['.....w......', '.w..kk..w...', '..wkkkkw....', '..kkgkkk....', 'wwkkkkkkww..', '..wkkkkw....', '.w..kk..w...', '.....w......'],
  napalm: ['.....y......', '...oyo..o...', '..ooyyo.....', '.ooyyyoo.o..', '.oyywyyo....', '.ooywwyo....', '..oooooo....'],
  saw: ['...g..g.....', '.g.gwwg.g...', '..wgggggw...', '.ggkkkggg...', '.ggkkkggg...', '..wgggggw...', '.g.gwwg.g...', '...g..g.....'],
  hole: ['...pppp.....', '.pp....pp...', 'p..uuuu..p..', 'p.uu..uu.p..', '..uu..uu.p..', '...uuuu..p..', '.......pp...', '....ppp.....'],
  nuke: ['yy..........', 'yyyeeeeeee..', '..eeeywyeee.', '..eeeeyeeeee', '..eeeywyeee.', 'yyyeeeeeee..', 'yy..........'],
  trap: ['.wwwwwww....', '.wwwrwww....', '.wrrrrrw....', '.wwwrwww.k..', '.wwwwwwwk.r.', '..........r.'],
  blower: ['.......c....', 'kkkkgg..ccc.', 'kkkkggcc....', 'kkkkgg..cccc', '.b.....c....', '.b......ccc.'],
  swarm: ['..r.........', 'rwwwo..r....', '..r..rwwwo..', '.......r....', '...r........', '.rwwwo.r....', '...r..rwwwo.', '.......r....'],
  flak: ['.........o..', '.kkkkkkk..o.', 'bkkkkkkkgo.o', 'bbkk...k..o.', 'bb.k.....o..'],
  banana: ['........d...', '.......yy...', '......yyy...', '.....yyyy...', '..yyyyyy....', 'dyyyyy......', '..yy........'],
  buster: ['r...........', 'rrddddddg...', '.dddddddggg.', '.dddwdddgggg', '.dddddddggg.', 'rrddddddg...', 'r...........'],
  lightning: ['......yyy...', '.....yyy....', '....yyy.....', '...yyyyyy...', '.....yyy....', '....yyy.....', '...yy.......', '...y........'],
  freeze: ['.....c......', '.c.w.c.w.c..', '..c..c..c...', '...ccwcc....', '.cccwwwccc..', '...ccwcc....', '..c..c..c...', '.c.w.c.w.c..'],
  gas: ['....kk......', '...kggk.....', '..nnnnnn.y..', '..nnwnnn..y.', '..nyyynn.y..', '..nnwnnn..y.', '..nnnnnn....'],
  blink: ['...cccc.....', '..c....c....', '.c..ww..c...', '.c.wccw.c...', '.c.wccw.c...', '.c..ww..c...', '..c....c....', '...cccc.....'],
  harpoon: ['.........w..', '.........ww.', 'bdbdbdgggwww', '.........ww.', '.........w..'],
  leech: ['............', '.kkkkrr.....', 'kkkrrrrkk.r.', 'bkkkrrkkkrrr', 'bb..k.....r.', 'b...........'],
  turret: ['..rrr.......', '.kkkkggggww.', '..kkk.......', '...k........', '..ggg.......', '.g.g.g......', 'g..g..g.....'],
  frog: ['..nn...nn...', '.nwkn.nwkn..', '.nnnnnnnnn..', 'nnnnnnnnnnn.', 'nnyyyyyyynn.', '.nnyyyyynn..', 'nn.nnnnn.nn.', 'n.........n.'],
  drill: ['............', '.kkkgw......', 'rkkkgwgw....', 'rkkkgwgwgw..', 'rkkkgwgw....', '.kkkgw......', '.b..........']
}

const made = new Map()
export function icon(key) {
  if (made.has(key)) return made.get(key)
  const c = document.createElement('canvas')
  c.width = 12; c.height = 8
  const g = c.getContext('2d'), rows = ART[key], y0 = (8 - rows.length) >> 1
  rows.forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') { g.fillStyle = INK[p]; g.fillRect(x, y0 + y, 1, 1) } }))
  made.set(key, c.toDataURL())
  return made.get(key)
}
