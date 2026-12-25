// The link holds the room's key, and the part after # never leaves the browser.
// The name on the PeerJS server and the encryption key both come from it, and
// neither leads back: whoever runs the server can't join or read.
const text = new TextEncoder(), un = new TextDecoder()
const { subtle } = crypto
const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'
const KEY = 22 // characters, 109 bits
export const random = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => CHARS[v % CHARS.length]).join('')
export const newKey = () => random(KEY)
export const isKey = k => k.length === KEY && [...k].every(c => CHARS.includes(c))
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

// Raise with any change to the messages, so versions don't mix.
const VERSION = 'msgroom2'
export async function room(key) {
  const hash = what => subtle.digest('SHA-256', text.encode(`${VERSION} ${what} ${key}`))
  const name = VERSION + '-' + Array.from(new Uint8Array(await hash('name')).slice(0, 20), v => v.toString(16).padStart(2, '0')).join('')
  const aes = await subtle.importKey('raw', await hash('seal'), 'AES-GCM', false, ['encrypt', 'decrypt'])
  return {
    name,
    async seal(m) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), data = await subtle.encrypt({ name: 'AES-GCM', iv }, aes, text.encode(JSON.stringify(m)))
      const all = new Uint8Array(12 + data.byteLength)
      all.set(iv); all.set(new Uint8Array(data), 12)
      return all
    },
    // Throws at anything not sealed with this room's key.
    async open(data) {
      const all = data instanceof ArrayBuffer ? new Uint8Array(data) : data
      if (!(all instanceof Uint8Array)) throw Error('not sealed')
      return JSON.parse(un.decode(await subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, aes, all.slice(12))))
    },
  }
}

// Each tab signs what it writes, so nobody in the room, its host included, can
// write or delete in another's name.
const curve = { name: 'ECDSA', namedCurve: 'P-256' }, how = { name: 'ECDSA', hash: 'SHA-256' }
const said = (room, m) => text.encode(JSON.stringify([room, m.id, m.from, m.at, m.name, m.text, m.img, m.re, m.del].map(v => v ?? null)))
export async function identity(saved) {
  let pair
  try {
    const { d, ...open } = JSON.parse(saved)
    pair = { privateKey: await subtle.importKey('jwk', { ...open, d, key_ops: ['sign'] }, curve, true, ['sign']), publicKey: await subtle.importKey('jwk', { ...open, key_ops: ['verify'] }, curve, true, ['verify']) }
  } catch { pair = await subtle.generateKey(curve, true, ['sign', 'verify']) }
  return {
    id: b64(await subtle.exportKey('raw', pair.publicKey)),
    saved: JSON.stringify(await subtle.exportKey('jwk', pair.privateKey)),
    sign: async (room, m) => ({ ...m, sig: b64(await subtle.sign(how, pair.privateKey, said(room, m))) }),
  }
}
const known = new Map()
export async function genuine(room, m) {
  try {
    let key = known.get(m.from)
    if (!key) {
      key = await subtle.importKey('raw', bytes(m.from), curve, false, ['verify'])
      if (known.size > 200) known.clear()
      known.set(m.from, key)
    }
    return await subtle.verify(how, key, bytes(m.sig), said(room, m))
  } catch { return false }
}
