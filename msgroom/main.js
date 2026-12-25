import { qr, qrPath } from './qr.js'
import { Net } from './net.js'
import { genuine, identity, isKey, newKey, random, room } from './keys.js'
import { words } from './words.js'
import { isPicture, picture } from './picture.js'

const $ = id => document.getElementById(id)
const KEEP = 500, PICTURES = 30, LONG = 4000, DAY = 864e5
const load = (s, k) => { try { return s.getItem(k) } catch { return null } }
const save = (s, k, v) => { try { s.setItem(k, v) } catch { /* private browsing */ } }
// One line, and nothing that turns the text around it backwards.
const tidy = v => typeof v === 'string' ? v.replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24) : ''

let me, name = tidy(load(localStorage, 'msgroom-name')) || 'Guest ' + (10 + crypto.getRandomValues(new Uint8Array(1))[0] % 90)
// key and place: the room, from its link. net: its connections.
// log: id -> message. sent: ids the host has. gone: author and id of the deleted.
let key, place, net, log = new Map(), sent = new Set(), gone = new Map(), people = new Map(), names = [], clock = 0, replyTo

// --- The room
// Every device keeps the messages. On connecting, both sides tell which they
// have and send what the other lacks, so nothing is lost with the host, or while
// the connection was down.
const short = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n
const valid = m => m && short(m.id, 40) && short(m.from, 90) && short(m.sig, 90) && short(m.name, 24) && Number.isFinite(m.at) && m.at > 0 && m.at < Date.now() + DAY &&
  (m.re === undefined || short(m.re, 40)) &&
  (short(m.del, 40) || m.del === undefined && (short(m.text, LONG) && m.text.trim() || m.text === undefined && isPicture(m.img)) && (m.img === undefined || isPicture(m.img)))
const grave = (from, id) => from + ' ' + id

async function enter(to, keep) {
  net?.stop()
  net = undefined
  key = to
  if (!keep) { log = new Map(); sent = new Set(); gone = new Map(); clock = 0; reply(); unseen = missed = 0; $('log').replaceChildren(); panel(true) }
  people = new Map(); names = [name]; joined = 0; typing.clear()
  history.replaceState(null, '', '#' + key)
  const { size, d } = qrPath(qr(location.href))
  $('qr').setAttribute('viewBox', `0 0 ${size} ${size}`)
  $('qr').firstElementChild.setAttribute('d', d)
  show()
  const made = await room(key)
  if (key !== to || net || away) return
  place = made
  net = new Net(place, { open: c => net.post(c, { t: 'hello', name, have: [...log.keys(), ...gone.values()] }), message, change })
  change()
}
async function message(c, m) {
  const host = net.status === 'host'
  if (m.t === 'hello' || m.t === 'name') {
    if (host) { people.set(c, tidy(m.name) || 'Guest'); change() }
  }
  if (m.t === 'hello' && Array.isArray(m.have)) {
    const have = new Set(m.have)
    if (!host) for (const id of log.keys()) if (have.has(id)) sent.add(id)
    for (const e of log.values()) if (!have.has(e.id)) net.post(c, { t: 'add', m: e })
    draw()
  }
  if (m.t === 'who' && !host && Array.isArray(m.names)) { names = m.names.slice(0, 100).map(n => tidy(n) || 'Guest'); show() }
  if (m.t === 'got' && !host && log.has(m.id)) { sent.add(m.id); draw() }
  if (m.t === 'typing') {
    const who = host ? people.get(c) : tidy(m.name)
    if (who) { typed(who); if (host) net.all({ t: 'typing', name: who }, c) }
  }
  if (m.t === 'add') {
    const e = m.m, net0 = net
    if (!valid(e) || !log.has(e.id) && !await genuine(place.name, e) || net !== net0) return
    if (host) net.post(c, { t: 'got', id: e.id })
    // Whatever comes from the host is in the room.
    sent.add(e.id)
    if (add(e)) {
      if (host) net.all({ t: 'add', m: e }, c)
      if (!e.del && e.from !== me.id) { typing.delete(e.name); noticed() }
      show()
    }
    draw()
  }
}
// Whether it was new.
function add({ id, from, at, name, text, img, re, del, sig }) {
  if (log.has(id) || gone.has(grave(from, id))) return false
  log.set(id, { id, from, at, name, text, img, re, del, sig })
  clock = Math.max(clock, at)
  if (del) {
    gone.set(grave(from, del), del)
    if (log.get(del)?.from === from) log.delete(del)
  }
  const all = [...log.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  let pictures = 0
  const kept = all.reverse().filter((m, i) => i < KEEP && !(m.img && ++pictures > PICTURES)).reverse()
  log = new Map(kept.map(m => [m.id, m]))
  return log.has(id)
}
async function say(what) {
  // Later than anything seen here, even if the clocks differ.
  clock = Math.max(Date.now(), clock + 1)
  const to = key, m = await me.sign(place.name, { id: random(16), from: me.id, at: clock, name, ...what })
  if (key !== to) return
  add(m)
  if (net?.status === 'host') sent.add(m.id)
  net?.all({ t: 'add', m })
  draw(!m.del)
}
function change() {
  if (!net) return
  if (net.status === 'host') {
    for (const c of people.keys()) if (!net.links.has(c)) people.delete(c)
    names = [name, ...people.values()]
    net.all({ t: 'who', names })
    // What waited for a host is in the room now.
    for (const id of log.keys()) sent.add(id)
    draw()
  } else people.clear()
  show()
}

// --- Who is here
let joined = 0
const typing = new Map()
function typed(who) {
  clearTimeout(typing.get(who))
  typing.set(who, setTimeout(() => { typing.delete(who); show() }, 4000))
  show()
}
function show() {
  const online = !!net && net.status !== 'wait', n = online ? names.length : 1
  $('people').textContent = online ? names.join(', ') : name
  $('status').textContent = !online ? net?.full ? 'The room is full' : net?.failed > 1 ? "Can't reach the room's host. Try the same Wi-Fi." : navigator.onLine === false ? 'Offline' : 'Connecting…'
    : typing.size ? [...typing.keys()].join(', ') + (typing.size > 1 ? ' are typing…' : ' is typing…')
    : n > 1 ? n + ' people here' : 'Waiting for others'
  if (n > 1 && joined < 2 && document.activeElement !== $('name')) panel(false)
  if (online) joined = n
}
let unseen = 0, missed = 0
function noticed() {
  if (document.hidden) missed++
  if (!low()) unseen++
  heading()
}
function heading() {
  document.title = (missed ? `(${missed}) ` : '') + 'Message room'
  $('newer').hidden = !unseen
  $('newer').textContent = unseen === 1 ? '1 new message ↓' : unseen + ' new messages ↓'
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { missed = 0; heading() } })

// --- Messages on the page
const low = () => { const b = $('log'); return b.scrollHeight - b.scrollTop - b.clientHeight < 60 }
const make = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; return e }
const brief = m => m ? `${m.from === me.id ? 'You' : m.name}: ${m.text ?? 'Picture'}`.slice(0, 120) : 'Message no longer here'
let drawing, bottom = false
function draw(down) {
  bottom ||= !!down
  drawing ??= setTimeout(() => { drawing = undefined; paint() }, 15)
}
function row(m) {
  const li = make('li', m.from === me.id ? 'mine' : ''), head = make('div', 'head'), more = make('button', 'more', '⋯')
  const time = new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  li.dataset.id = m.id
  more.setAttribute('aria-label', 'Message actions')
  more.setAttribute('aria-expanded', 'false')
  more.onclick = () => acts(li, m, more)
  head.append(make('span', '', m.from === me.id ? time : m.name + ' · ' + time), more)
  li.append(head)
  if (m.re) {
    const q = make('button', 'quote')
    q.onclick = () => {
      const there = [...$('log').children].find(x => x.dataset.id === m.re)
      if (!there) return
      there.scrollIntoView({ block: 'center' })
      there.classList.add('found')
      setTimeout(() => there.classList.remove('found'), 1200)
    }
    li.append(q)
  }
  if (m.img) {
    const b = make('button', 'photo'), i = make('img')
    b.setAttribute('aria-label', 'Open picture')
    i.alt = 'Picture'
    // Its size is known only now.
    const was = low()
    i.onload = () => { if (was || low()) $('log').scrollTop = $('log').scrollHeight }
    i.src = m.img
    b.onclick = () => { $('viewer').firstElementChild.src = $('save').href = m.img; $('viewer').showModal() }
    b.append(i); li.append(b)
  }
  if (m.text) { const t = make('div', 'text'); t.append(words(m.text)); li.append(t) }
  return li
}
function paint() {
  const box = $('log'), stay = !bottom && !low(), top = box.scrollTop
  bottom = false
  const old = new Map([...box.children].map(li => [li.dataset.id, li]))
  const rows = [...log.values()].filter(m => !m.del).map(m => {
    const li = old.get(m.id) ?? row(m)
    old.delete(m.id)
    li.classList.toggle('unsent', !sent.has(m.id))
    li.title = sent.has(m.id) ? '' : 'Not sent yet'
    if (m.re) li.querySelector('.quote').textContent = brief(log.get(m.re))
    return li
  })
  for (const li of old.values()) li.remove()
  // Only what is new or out of place moves, so screen readers read just that.
  rows.forEach((li, i) => { if (box.children[i] !== li) box.insertBefore(li, box.children[i] ?? null) })
  box.scrollTop = stay ? top : box.scrollHeight
  if (!stay) unseen = 0
  if (replyTo && !log.has(replyTo)) reply()
  heading()
}
$('log').onscroll = () => { if (unseen && low()) { unseen = 0; heading() } }
$('newer').onclick = () => { $('log').scrollTop = $('log').scrollHeight }

function acts(li, m, more) {
  const was = li.querySelector('.acts')
  for (const a of document.querySelectorAll('.acts')) { a.parentNode.querySelector('.more').setAttribute('aria-expanded', 'false'); a.remove() }
  if (was) return
  const box = make('div', 'acts'), act = (label, fn) => { const b = make('button', '', label); b.onclick = () => fn(b); box.append(b) }
  act('Reply', () => { acts(li, m, more); reply(m) })
  if (m.text) act('Copy', async b => { if (await clip(m.text)) { b.textContent = 'Copied'; setTimeout(() => { if (box.isConnected) acts(li, m, more) }, 900) } })
  if (m.from === me.id) act('Delete for everyone', () => say({ del: m.id }))
  li.append(box)
  more.setAttribute('aria-expanded', 'true')
  box.scrollIntoView({ block: 'nearest' })
}
function reply(m) {
  replyTo = m?.id
  $('reply').hidden = !m
  if (m) { $('reply').firstElementChild.textContent = 'Reply to ' + brief(m); $('text').focus() }
}
$('unreply').onclick = () => { reply(); $('text').focus() }
$('shut').onclick = () => $('viewer').close()
$('viewer').onclick = e => { if (e.target === $('viewer')) $('viewer').close() }
$('viewer').onclose = () => { $('viewer').firstElementChild.removeAttribute('src') }

// --- Inviting
function panel(on) {
  $('panel').hidden = !on
  $('invite').setAttribute('aria-expanded', on)
  $('invite').textContent = on ? 'Close' : 'Invite'
}
$('invite').onclick = () => panel($('panel').hidden)
$('people').onclick = () => panel($('panel').hidden)
async function clip(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { prompt('Copy this', text); return false }
}
let told
async function copyLink() {
  if (!await clip(location.href)) return
  $('copy').textContent = 'Copied'
  clearTimeout(told)
  told = setTimeout(() => { $('copy').textContent = 'Copy link' }, 2000)
}
$('copy').onclick = copyLink
$('share').hidden = !navigator.share
$('share').onclick = async () => {
  try { await navigator.share({ title: 'Join my message room', url: location.href }) }
  catch (e) { if (e.name !== 'AbortError') copyLink() }
}
$('fresh').onclick = () => { if (!log.size && names.length < 2 || confirm('Leave this room? Its messages will be gone from this device.')) enter(newKey()) }
$('name').value = name
$('name').onchange = () => {
  name = tidy($('name').value) || name
  $('name').value = name
  save(localStorage, 'msgroom-name', name)
  if (net?.status === 'guest') net.all({ t: 'name', name })
  change()
}
$('name').onkeydown = e => { if (e.key === 'Enter') $('name').blur() }
let hush
function notice(text) {
  $('notice').textContent = text
  $('notice').hidden = false
  clearTimeout(hush)
  hush = setTimeout(() => { $('notice').hidden = true }, 7000)
}

// --- Writing
const touch = matchMedia('(pointer: coarse)').matches
$('form').onsubmit = e => {
  e.preventDefault()
  const text = $('text').value.trim()
  if (text && place) { say({ text, re: replyTo }); $('text').value = ''; reply(); hinted = 0 }
  $('text').focus()
}
// On a phone Enter makes a new line, as there is no Shift+Enter there.
$('text').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch) { e.preventDefault(); $('form').requestSubmit() }
  if (e.key === 'Escape' && replyTo) reply()
}
let hinted = 0
$('text').oninput = () => {
  if ($('text').value && Date.now() - hinted > 2500) { hinted = Date.now(); net?.all({ t: 'typing', name }) }
}
async function sendPicture(file) {
  const to = key, re = replyTo
  try {
    const img = await picture(file)
    if (key === to && place) { say({ img, re }); reply() }
  } catch { notice("That picture can't be opened.") }
}
$('attach').onclick = () => $('file').click()
$('file').onchange = () => { const f = $('file').files[0]; $('file').value = ''; if (f) sendPicture(f) }
const pictureIn = d => [...d?.files ?? []].find(f => f.type.startsWith('image/'))
$('text').onpaste = e => { const f = pictureIn(e.clipboardData); if (f) { e.preventDefault(); sendPicture(f) } }
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() })
addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); const f = pictureIn(e.dataTransfer); if (f) sendPicture(f) } })

// --- Coming and going
let away = false
function arrive() {
  const said = location.hash.slice(1)
  if (said === key) return
  if (said && !isKey(said)) notice('That invite link is incomplete, so this is a new room.')
  enter(isKey(said) ? said : newKey())
}
addEventListener('hashchange', arrive)
// Leaving frees the room's name at once, so another can host.
addEventListener('pagehide', () => { away = true; net?.stop() })
addEventListener('pageshow', e => { if (e.persisted) { away = false; enter(key, true) } })
addEventListener('online', () => { if (net?.status === 'wait') { net.tries = 0; net.again() } })
addEventListener('offline', show)
if (!crypto.subtle) $('status').textContent = 'Open this page over https.'
else {
  me = await identity(load(sessionStorage, 'msgroom-me'))
  save(sessionStorage, 'msgroom-me', me.saved)
  arrive()
}
