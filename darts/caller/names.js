// Says a name in the voice of the clips (caller.mp3), away from the page. In: {id, text}, out: {id, sound, from} or {id, error}.
// from: where the name itself begins, after the word "pelaaja". Everything stays on the device.
importScripts('../vision/ort.wasm.min.js', 'sounds.js?v=1');
ort.env.wasm.wasmPaths = new URL('../vision/', location.href).href;
ort.env.wasm.numThreads = 1;
const NET = 'names.onnx?v=1', STORE = 'darts-names-1', HOP = 256, RATE = 22050;
const IDS = {"_": 0, "^": 1, "$": 2, " ": 3, ",": 8, ".": 10, "a": 14, "b": 15, "d": 17, "e": 18, "f": 19, "g": 154, "h": 20, "i": 21, "j": 22, "k": 23, "l": 24, "m": 25, "n": 26, "o": 27, "p": 28, "q": 29, "r": 30, "s": 31, "t": 32, "u": 33, "v": 34, "y": 37, "æ": 39, "ø": 42, "ŋ": 44, "ɡ": 66, "ɪ": 74, "ˈ": 120, "ː": 122, "ʲ": 119}; // the network's number for each sound
let net = null;

async function load() {
    const cache = await caches.open(STORE).catch(() => null), kept = cache && await cache.match(NET);
    let bytes = kept && await kept.arrayBuffer();
    if(!bytes) {
        const res = await fetch(NET);
        if(!res.ok) throw new Error(`${res.status}`);
        bytes = await res.arrayBuffer();
        if(cache) cache.put(NET, new Response(bytes.slice(0))).catch(() => {});
    }
    return ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] });
}

// Alone a short word comes out unclear, so it is said at the end of a sentence and cut out where the network says it begins.
const BEFORE = ['n', 'ˈ', 'o', ' ', 'n', 'ˈ', 'i', 'ː', 'n', ',', ' '], WORD = ['p', 'ˈ', 'e', 'l', 'a', 'ː', 'j', 'a', ' '];
async function say(text) {
    const name = CallerSounds.of(text);
    if(!name) return null;
    net = net || load().catch(e => { net = null; throw e; });
    const all = [...BEFORE, ...WORD, ...name, '.'].filter(c => c in IDS), ids = [1, 0, ...all.flatMap(c => [IDS[c], 0]), 2];
    const out = await (await net).run({
        input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
        scales: new ort.Tensor('float32', Float32Array.of(0.15, 1.12, 0.333), [3])
    });
    const [sound, long] = net && (await net).outputNames.map(n => out[n].data), start = (n) => long.slice(0, 2 + 2 * n).reduce((a, v) => a + v, 0) * HOP;
    return trim(sound, start(BEFORE.length), start(BEFORE.length + WORD.length));
}

// Without the silence around it, as loud as the clips, and with soft ends.
function trim(x, a, name) {
    const N = 110, loud = [];
    for(let i = a; i + N <= x.length; i += N) { let s = 0; for(let k = 0; k < N; k++) s += x[i + k] ** 2; loud.push(Math.sqrt(s / N)); }
    const top = Math.max(...loud), on = loud.map(v => v > top * 0.03), from = Math.max(a, a + on.indexOf(true) * N - 900), to = Math.min(x.length, a + (on.lastIndexOf(true) + 1) * N + 1500);
    const out = x.slice(from, to), peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    let sum = 0, n = 0;
    for(const v of out) if(Math.abs(v) > 0.02 * peak) { sum += v * v; n++; }
    const gain = Math.min(0.09 / Math.sqrt(sum / n), 0.89 / peak);
    for(let i = 0; i < out.length; i++) out[i] *= gain * Math.min(1, i / 200) * Math.min(1, (out.length - i) / 1100) ** 2;
    return { sound: out, from: Math.max(0, name - from - 300) / RATE };
}

let queue = Promise.resolve();
onmessage = ({ data: { id, text } }) => {
    queue = queue.then(async () => {
        try { postMessage({ id, ...await say(text) }); } catch(e) { postMessage({ id, error: String(e && e.message || e) }); }
    });
};
