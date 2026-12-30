// Going through the menu with a gamepad.
import test from 'node:test'
import assert from 'node:assert/strict'
import { nearest } from '../pads.js'

const at = (n, x, y, w = 80, h = 40) => ({ n, x, y, w, h })
test('the next button is the one straight ahead, and there is none beyond the edge', () => {
  const play = at('play', 700, 40), friends = at('friends', 600, 40), tab = at('tab', 60, 100), tab2 = at('tab2', 160, 100), wide = at('wide', 300, 160, 500), low = at('low', 700, 220), all = [play, friends, tab, tab2, wide, low]
  const go = (from, x, y) => nearest(from, all, x, y)?.n
  assert.equal(go(play, -1, 0), 'friends')
  assert.equal(go(tab, 1, 0), 'tab2')
  assert.equal(go(tab2, 0, 1), 'wide')
  assert.equal(go(play, 0, 1), 'low')
  assert.equal(go(play, 1, 0), undefined)
  assert.equal(go(low, 0, 1), undefined)
})
