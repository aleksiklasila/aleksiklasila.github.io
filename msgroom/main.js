import { qr, qrPath } from './qr.js'
import { Net, post } from './net.js'

const $ = id => document.getElementById(id)
const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789', KEEP = 500, LONG = 2000
const random = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => CHARS[v % CHARS.length]).join('')
const load = (s, k) => { try { return s.getItem(k) } catch { return null } }
const save = (s, k, v) => { try { s.setItem(k, v) } catch { /* private browsing */ } }
const tidy = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 24) : ''

const me = load(sessionStorage, 'msgroom-me') || random(12)
save(sessionStorage, 'msgroom-me', me)
let name = tidy(load(localStorage, 'msgroom-name')) || 'Guest ' + (10 + crypto.getRandomValues(new Uint8Array(1))[0] % 90)
let net, log, sent, people, names

// --- The room
// Every phone keeps the messages. On connecting, both sides send all of theirs,
// so nothing is lost with the host, or while the connection was down.
const valid = m => m && typeof m.id === 'string' && m.id.length > 0 && m.id.length <= 40 && typeof m.from === 'string' && m.from.length <= 40 &&
  typeof m.text === 'string' && m.text.trim() && m.text.length <= LONG && Number.isFinite(m.at) && Math.abs(m.at) < 8e15
const hello = () => ({ t: 'hello', name, log: [...log.values()] })

function enter(key) {
  net?.stop()
  log = new Map(); sent = new Set(); people = new Map(); names = [name]
  history.replaceState(null, '', '#' + key)
  const { size, d } = qrPath(qr(location.href))
  $('qr').setAttribute('viewBox', `0 0 ${size} ${size}`)
  $('qr').firstElementChild.setAttribute('d', d)
  panel(true)
  $('log').replaceChildren()
  net = new Net(key, { open: c => post(c, hello()), message, change })
  change()
}
function message(c, m) {
  const host = net.status === 'host'
  if (m.t === 'hello' || m.t === 'name') {
    if (host) { people.set(c, tidy(m.name) || 'Guest'); change() }
  }
  if (m.t === 'who' && !host && Array.isArray(m.names)) {
    names = m.names.slice(0, 100).map(n => tidy(n) || 'Guest')
    show()
  }
  if ((m.t === 'hello' || m.t === 'add') && Array.isArray(m.log)) add(m.log.slice(0, KEEP), host)
}
function add(list, relay) {
  const fresh = []
  let drawn = false
  for (const m of list) {
    if (!valid(m)) continue
    // Whatever comes from the host is in the room.
    if (!sent.has(m.id)) { sent.add(m.id); drawn = true }
    if (log.has(m.id)) continue
    const clean = { id: m.id, from: m.from, name: tidy(m.name) || 'Guest', text: m.text, at: m.at }
    log.set(m.id, clean); fresh.push(clean)
  }
  if (fresh.length) log = new Map([...log].sort(([, a], [, b]) => a.at - b.at || (a.id < b.id ? -1 : 1)).slice(-KEEP))
  // The sender too: that is how it knows.
  if (relay && fresh.length) net.all({ t: 'add', log: fresh })
  if (drawn || fresh.length) draw()
}
function say(text) {
  // Later than anything seen here, even if the clocks differ.
  const last = [...log.values()].at(-1)
  const m = { id: random(16), from: me, name, text, at: Math.max(Date.now(), (last?.at ?? 0) + 1) }
  if (net.status === 'host') add([m], true)
  else { log.set(m.id, m); net.all({ t: 'add', log: [m] }) }
  draw(true)
}

// --- The page
let joined = 0
function change() {
  if (!net) return
  if (net.status === 'host') {
    for (const c of people.keys()) if (!net.links.has(c)) people.delete(c)
    names = [name, ...people.values()]
    // What waited for a host is in the room now.
    if ([...log.keys()].some(id => !sent.has(id))) { for (const id of log.keys()) sent.add(id); draw() }
    net.all({ t: 'who', names })
  } else people.clear()
  show()
}
function show() {
  const online = net.status !== 'wait', n = online ? names.length : 1
  $('people').textContent = online ? names.join(', ') : name
  $('status').textContent = online ? n > 1 ? n + ' people here' : 'Waiting for others'
    : net.failed > 1 ? "Can't reach the room's host. Try the same Wi-Fi." : navigator.onLine === false ? 'Offline' : 'Connecting…'
  if (n > 1 && joined < 2 && document.activeElement !== $('name')) panel(false)
  joined = n
}
function draw(down) {
  const box = $('log'), low = down || box.scrollHeight - box.scrollTop - box.clientHeight < 60
  const old = new Map([...box.children].map(li => [li.dataset.id, li]))
  const rows = [...log.values()].map(m => {
    let li = old.get(m.id)
    if (!li) {
      li = document.createElement('li')
      li.dataset.id = m.id
      const head = document.createElement('small'), text = document.createElement('span')
      const time = new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      head.textContent = m.from === me ? time : m.name + ' · ' + time
      text.textContent = m.text
      li.append(head, text)
      if (m.from === me) li.classList.add('mine')
    }
    li.classList.toggle('unsent', !sent.has(m.id))
    li.title = sent.has(m.id) ? '' : 'Not sent yet'
    return li
  })
  for (const li of old.values()) if (!log.has(li.dataset.id)) li.remove()
  // Only what is new or out of place moves, so screen readers read just that.
  rows.forEach((li, i) => { if (box.children[i] !== li) box.insertBefore(li, box.children[i] ?? null) })
  if (low) box.scrollTop = box.scrollHeight
}
function panel(on) {
  $('panel').hidden = !on
  $('invite').setAttribute('aria-expanded', on)
  $('invite').textContent = on ? 'Close' : 'Invite'
}
$('invite').onclick = () => panel($('panel').hidden)

$('share').hidden = !navigator.share
$('share').onclick = async () => {
  try { await navigator.share({ title: 'Join my message room', url: location.href }) }
  catch (e) { if (e.name !== 'AbortError') copy() }
}
let told
async function copy() {
  try { await navigator.clipboard.writeText(location.href); $('copy').textContent = 'Copied' }
  catch { prompt('Invite link', location.href) }
  clearTimeout(told)
  told = setTimeout(() => { $('copy').textContent = 'Copy link' }, 2000)
}
$('copy').onclick = copy
$('fresh').onclick = () => { if (!log.size && names.length < 2 || confirm('Leave this room? Its messages will be gone from this device.')) { joined = 0; enter(random(12)) } }

$('name').value = name
$('name').onchange = () => {
  name = tidy($('name').value) || name
  $('name').value = name
  save(localStorage, 'msgroom-name', name)
  if (net.status === 'guest') net.all({ t: 'name', name })
  change()
}
$('name').onkeydown = e => { if (e.key === 'Enter') $('name').blur() }

$('form').onsubmit = e => {
  e.preventDefault()
  const text = $('text').value.trim()
  if (text) say(text)
  $('text').value = ''
  $('text').focus()
}
$('text').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit() }
}

const invited = () => /^#([a-z0-9]{12})$/.exec(location.hash)?.[1]
addEventListener('hashchange', () => { const key = invited(); if (key && key !== net.key) { joined = 0; enter(key) } })
// Leaving frees the room's name at once, so another can host.
addEventListener('pagehide', () => net.stop())
addEventListener('pageshow', e => { if (e.persisted) { const l = log, s = sent; enter(net.key); log = l; sent = s; draw(true) } })
addEventListener('online', () => { if (net.status === 'wait') { net.tries = 0; net.again() } })
addEventListener('offline', show)
enter(invited() ?? random(12))
