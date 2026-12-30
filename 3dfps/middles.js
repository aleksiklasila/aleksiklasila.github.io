// What may stand in the middle, for both teams to want. m: half of how long it is.
import { GRAY, DARK, YELLOW, RUST } from './build.js'
import { pick } from './props.js'

// An old bus that one can walk through, with junk all around.
export const bus = {
  name: 'Bus', m: 7.4, w: 5.6, edge: 0,
  build(b) {
    const c = pick(b.q, ['#c9a13a', '#5a7f8c', '#a4553a', '#b9b4a2']), x = 5.2, z = 1.35, turned = b.r() < .5 ? 1 : -1
    b.take(-x - 1.4, -z, x + 1.4, z, 0, 3, 'house')
    b.box(-x, 0, -z, x, .3, z, 'steel', DARK)
    b.turned(1, turned, () => {
      b.wall('x', -z + .06, -x, x, .3, 2.9, 'paint', c, [[-x + .5, -x + 1.8, 0, 2.15], [-2.9, -.4, 1, 1.9], [0, 2.5, 1, 1.9], [2.9, 4.8, 1, 1.9]], .12)
      b.wall('x', z - .06, -x, x, .3, 2.9, 'paint', c, [[x - 1.8, x - .5, 0, 2.15], [.4, 2.9, 1, 1.9], [-2.5, 0, 1, 1.9], [-4.8, -2.9, 1, 1.9]], .12)
      for (const s of [-1, 1]) b.wall('z', s * (x - .06), -z, z, .3, 2.9, 'paint', c, s < 0 ? [[-.6, .6, 0, 2.1]] : [[-1, 1, 1, 2]], .12)
      for (const u of [-1.2, .2, 1.6]) { b.box(u, .3, -z + .14, u + .5, .8, -z + .85, 'paint', '#7a3f35'); b.box(-u - .5, .3, z - .85, -u, .8, z - .14, 'paint', '#7a3f35') }
    })
    b.box(-x, 2.9, -z, x, 3.05, z, 'paint', c)
    for (const u of [-3.4, 3.4]) for (const v of [-z - .02, z + .02]) b.tube(u, .45, v - .1, u, .45, v + .1, .46, 'paint', '#1f2224', { sides: 14 })
    b.look(-x - .05, .5, -1.1, -x, .8, 1.1, 'steel', GRAY); b.look(x, .5, -1.1, x + .05, .8, 1.1, 'steel', GRAY)
    b.spot(0, .3, 0); b.spot(-6.4, 0, 0); b.spot(6.4, 0, 0)
  }
}

// A crane that runs on two rails, with a car hanging from it. Open all around.
export const gantry = {
  name: 'Crane', m: 4.6,
  build(b) {
    const X = 3.4, Z = 5.4, H = 7.2, c = pick(b.q, [YELLOW, '#c4563a', '#5a86a0'])
    for (const z of [-Z, Z]) {
      for (const x of [-X, X]) { b.box(x - .3, 0, z - .3, x + .3, .7, z + .3, 'steel', DARK); b.box(x - .16, .7, z - .16, x + .16, 2.4, z + .16, 'paint', c); b.beam(x, 2.4, z, x * .35, H, z, .3, c); b.take(x - .35, z - .35, x + .35, z + .35, 0, 3) }
      b.beam(-X, 2.2, z, X, 2.2, z, .2, c); b.look(-15, .01, z - .06, 15, .09, z + .06, 'steel', '#8d6a55')
    }
    for (const x of [-1, 1]) b.look(x - .2, H - .5, -Z - 1.6, x + .2, H, Z + 1.6, 'panel', c)
    const z = b.r() * 4 - 2, a = pick(b.q, ['#8a5648', '#5a6f7c', '#8b8468'])
    b.look(-1.5, H, z - 1, 1.5, H + .7, z + 1, 'steel', DARK); b.tube(0, H, z, 0, 4.9, z, .05, 'steel', DARK, { sides: 5 }); b.tube(0, 4.9, z, 0, 4.5, z, .95, 'paint', '#2f3437', { sides: 16 })
    b.box(-2, 3.6, z - .8, 2, 4.2, z + .8, 'scrap', a); b.box(-1, 4.2, z - .7, .9, 4.55, z + .7, 'scrap', a)
    // Below it one can duck, but not hide.
    for (const s of [-1, 1]) { b.box(s * 1.7 - .75, 0, s * 2 - .6, s * 1.7 + .75, 1.05, s * 2 + .6, 'scrap', pick(b.q, ['#8a5648', '#5a6f7c', '#6f7a72'])); b.take(s * 1.7 - .8, s * 2 - .65, s * 1.7 + .8, s * 2 + .65, 0, 1.2) }
    b.spot(0, 0, 0); b.spot(-3, 0, 2); b.spot(3, 0, -2)
  }
}
// Pressed cars in steps. The top is the best place to see from, and to be seen.
export const heap = {
  name: 'Heap', m: 4.6,
  build(b) {
    const c = () => pick(b.q, ['#c08070', '#8fa6b4', '#c2ba96', '#a3b0a8', '#cf925e']), put = (x1, z1, x2, z2, h) => { for (let x = x1; x < x2 - .1; x += (x2 - x1) / 2) b.look(x + .03, h - 1.22, z1 + .03, x + (x2 - x1) / 2 - .03, h, z2 - .03, 'scrap', c()); b.box(x1, 0, z1, x2, h, z2) }
    b.take(-3.8, -3.6, 3.8, 3.6, 0, 3)
    put(-1.7, -1.5, 1.7, 1.5, 2.45)
    b.turned(b.r() < .5 ? 1 : -1, 1, () => { put(-3.5, -1.5, -1.7, .9, 1.2); put(1.7, -.9, 3.5, 1.5, 1.2); put(-1.7, 1.5, .5, 3.2, 1.2); put(-.5, -3.2, 1.7, -1.5, 1.2) })
    b.box(-.3, 2.45, -.3, .3, 3.3, .3, 'steel', RUST)
    b.spot(1, 2.45, 1); b.nest(-1, 2.45, -1); b.spot(-3.9, 0, 3); b.spot(3.9, 0, -3)
  }
}
