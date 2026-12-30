// The team's secret. It travels only in the invite link, after the #, which browsers never send to a
// server. The meeting point and the message key are both derived from it, so the connection server
// learns neither, and somebody who finds the meeting point cannot read or write anything.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const NONCE = 12;

export const isSecret = (text) => typeof text === 'string' && /^[\w-]{22}$/.test(text);

export function newSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** secret -> { id: where the team meets, seal(value) -> bytes, open(bytes) -> value }. open throws on anything not sealed with the same secret. */
export async function unlock(secret) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const from = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('area-research-map'), info: encoder.encode(info) });
  const id = Array.from(new Uint8Array(await crypto.subtle.deriveBits(from('meeting point'), material, 128)), (b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.deriveKey(from('messages'), material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return {
    id,
    async seal(value) {
      const iv = crypto.getRandomValues(new Uint8Array(NONCE));
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value))));
      const bytes = new Uint8Array(NONCE + body.length);
      bytes.set(iv);
      bytes.set(body, NONCE);
      return bytes;
    },
    async open(data) {
      const bytes = new Uint8Array(data);
      return JSON.parse(decoder.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, NONCE) }, key, bytes.slice(NONCE))));
    },
  };
}
