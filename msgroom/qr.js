// Built from xrscanner/src/qr.ts (types removed).

const plans = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
const exp = new Uint8Array(512), log = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = x;
  log[x] = i;
  x <<= 1;
  if (x & 256) x ^= 285;
}
const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0;
function correction(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    g.forEach((c, j) => {
      next[j] ^= c;
      next[j + 1] ^= mul(c, exp[i]);
    });
    g = next;
  }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = r[i];
    if (f) g.forEach((c, j) => {
      r[i + j] ^= mul(c, f);
    });
  }
  return r.slice(data.length);
}
function check(value, generator, bits) {
  let r = value << bits;
  const top = 31 - Math.clz32(generator);
  for (let i = 31 - Math.clz32(r || 1); i >= top; i = 31 - Math.clz32(r || 1)) r ^= generator << i - top;
  return value << bits | r;
}
const masks = [
  (x, y) => !((x + y) % 2),
  (_, y) => !(y % 2),
  (x) => !(x % 3),
  (x, y) => !((x + y) % 3),
  (x, y) => !((Math.floor(y / 2) + Math.floor(x / 3)) % 2),
  (x, y) => !(x * y % 2 + x * y % 3),
  (x, y) => !((x * y % 2 + x * y % 3) % 2),
  (x, y) => !(((x + y) % 2 + x * y % 3) % 2)
];
function penalty(m) {
  const n = m.length;
  let sum = 0, dark = 0;
  for (const turned of [false, true]) {
    const at = (a, b) => turned ? m[b][a] : m[a][b];
    for (let a = 0; a < n; a++) {
      let run = 0, last, past = 0;
      for (let b = 0; b < n; b++) {
        const v = at(a, b);
        if (v === last) {
          if (++run === 5) sum += 3;
          else if (run > 5) sum++;
        } else {
          run = 1;
          last = v;
        }
        past = (past << 1 | Number(v)) & 2047;
        if (b > 9 && (past === 1488 || past === 93)) sum += 40;
      }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += Number(m[y][x]);
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) sum += 3;
  }
  return sum + 10 * Math.floor(Math.abs(dark / (n * n) * 20 - 10));
}
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = 1 + plans.findIndex(([, a2, b2, c2 = 0, d2 = 0], i) => bytes.length + (i < 9 ? 2 : 3) <= a2 * b2 + c2 * d2);
  if (!version) return;
  const [words, a, b, c = 0, d = 0] = plans[version - 1], room = a * b + c * d, n = 17 + 4 * version;
  const bits = [], put = (v, k) => {
    while (k--) bits.push(v >> k & 1);
  };
  put(4, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const v of bytes) put(v, 8);
  put(0, Math.min(4, 8 * room - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((s, v) => s * 2 + v, 0));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  const blocks = [];
  for (let i = 0, at = 0; i < a + c; i++) {
    const size = i < a ? b : d;
    blocks.push(data.slice(at, at += size));
  }
  const checks = blocks.map((k) => correction(k, words)), all = [];
  for (let i = 0; i < Math.max(b, d); i++) for (const k of blocks) if (i < k.length) all.push(k[i]);
  for (let i = 0; i < words; i++) for (const k of checks) all.push(k[i]);
  const m = Array.from({ length: n }, () => new Array(n).fill(false)), fixed = m.map((r) => [...r]);
  const set = (x, y, v) => {
    if (x >= 0 && y >= 0 && x < n && y < n) {
      m[y][x] = v;
      fixed[y][x] = true;
    }
  };
  for (let i = 0; i < n; i++) {
    set(6, i, !(i % 2));
    set(i, 6, !(i % 2));
  }
  for (const [u, v] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const far = Math.max(Math.abs(x), Math.abs(y));
    set(u + x, v + y, far !== 2 && far !== 4);
  }
  if (version > 1) {
    const last = n - 7, places = version < 7 ? [6, last] : [6, (6 + last) / 2, last];
    for (const u of places) for (const v of places) if (!(u === 6 && v === 6 || u === 6 && v === last || u === last && v === 6))
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(u + x, v + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  if (version > 6) {
    const v = check(version, 7973, 12);
    for (let i = 0; i < 18; i++) {
      const on = !!(v >> i & 1), p = n - 11 + i % 3, q = Math.floor(i / 3);
      set(p, q, on);
      set(q, p, on);
    }
  }
  const format = (mask) => {
    const v = check(mask, 1335, 10) ^ 21522, on = (i) => !!(v >> i & 1);
    for (let i = 0; i < 6; i++) set(8, i, on(i));
    set(8, 7, on(6));
    set(8, 8, on(7));
    set(7, 8, on(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, on(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, on(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, on(i));
    set(8, n - 8, true);
  };
  format(0);
  const free = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let k = 0; k < n; k++) for (const x of [right, right - 1]) {
      const y = up ? n - 1 - k : k;
      if (!fixed[y][x]) free.push([x, y]);
    }
  }
  let best, least = Infinity;
  masks.forEach((mask, k) => {
    format(k);
    free.forEach(([x, y], i) => {
      m[y][x] = !!((all[i >> 3] ?? 0) >> 7 - i % 8 & 1) !== mask(x, y);
    });
    const p = penalty(m);
    if (p < least) {
      least = p;
      best = m.map((r) => [...r]);
    }
  });
  return best;
}
export function qrPath(rows) {
  let d = "";
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) if (r[x]) {
      let w = 1;
      while (r[x + w]) w++;
      d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`;
      x += w;
    }
  });
  return { size: rows.length + 8, d };
}
