// Runs the speech network away from the page, so that the page stays smooth.
// In: {do: 'load', fetch: may download}, {do: 'hear', id, audio, round: a whole round may be said, names: of the players, again: a second opinion}
// Out: progress, downloaded, ready, heard and failed.
importScripts('ort.webgpu.min.js?v=1', 'grammar.js?v=5', 'letters.js?v=5');
ort.env.wasm.wasmPaths = new URL('./', location.href).href;
// Several cores only where ../isolate.js has made it possible, and not if that has failed here before.
const CORES = navigator.hardwareConcurrency || 1, THREADS = !self.crossOriginIsolated || /[?&]one/.test(location.search) ? 1 : CORES > 2 ? Math.min(4, CORES - 1) : CORES;
ort.env.wasm.numThreads = THREADS;

const CACHE = 'darts-speech-2', RATE = 16000;
// In parts: a lost connection only costs the part it was in.
const PARTS = ['finnish.1.bin', 'finnish.2.bin', 'finnish.3.bin', 'finnish.4.bin'].map(f => `${f}?v=1`), TOTAL = 95631045;

let model = null, loading = null, mayFetch = false;

async function fetchPart(url, onBytes) {
    for(let attempt = 0; ; attempt++) {
        let got = 0;
        try {
            const res = await fetch(url);
            if(!res.ok) throw new Error(`status ${res.status}`);
            const list = [], reader = res.body.getReader();
            for(;;) {
                const { done, value } = await reader.read();
                if(done) break;
                list.push(value);
                got += value.length;
                onBytes(value.length);
            }
            return new Uint8Array(await new Blob(list).arrayBuffer());
        } catch(e) {
            onBytes(-got);
            if(attempt >= 4) throw e;
            await new Promise(ok => setTimeout(ok, 1000 * 2 ** attempt));
        }
    }
}

async function load() {
    caches.delete('darts-speech-1').catch(() => {}); // the network before this one, 442 MB
    const cache = await caches.open(CACHE), file = new Uint8Array(TOTAL);
    let got = 0, shown = -1, at = 0;
    const onBytes = (n) => {
        got += n;
        const share = Math.min(100, Math.floor(got / TOTAL * 100));
        if(share !== shown) { shown = share; postMessage({ is: 'progress', share }); }
    };
    const words = SpeechLetters.readWords(await (await fetch('words.txt?v=1')).text());
    for(const url of PARTS) {
        const kept = await cache.match(url);
        let bytes = kept && new Uint8Array(await kept.arrayBuffer());
        if(bytes) onBytes(bytes.length);
        else {
            if(!mayFetch) throw new Error('gone'); // the phone cleared it: ask before downloading again
            bytes = await fetchPart(url, onBytes);
            await cache.put(url, new Response(bytes));
        }
        file.set(bytes, at);
        at += bytes.length;
    }
    if(at !== TOTAL) { await caches.delete(CACHE); throw new Error('cut short'); }
    postMessage({ is: 'downloaded' });
    const net = await ort.InferenceSession.create(file, { executionProviders: ['wasm'] });
    model = { net, words };
    const noise = Float32Array.from({ length: 2 * RATE }, () => (Math.random() - 0.5) * 0.01);
    await letters(noise);
    // The camera often starts at the same moment and takes the processor: the best of a few tries tells how fast this phone is.
    let pace = Infinity;
    for(let i = 1; i < 4 && pace > 0.3; i++) { await letters(noise.slice(i)); pace = Math.min(pace, last.pace); }
    postMessage({ is: 'ready', pace, threads: THREADS });
}

// The small net of the orders: two seconds of sound in, how likely each order was said at the end of them out. Without it all works as before.
let orders = null;
const SHORT = 2.6 * RATE; // orders are short: in a longer sentence they are only words
async function heardOrder(audio, length) { // length: of what was said, without the silence before it
    if(orders === null) orders = await ort.InferenceSession.create(new URL('orders.onnx?v=1', location.href).href, { executionProviders: ['wasm'] }).catch(() => false);
    if(!orders || length > SHORT) return null;
    const x = new Float32Array(2 * RATE), from = Math.max(0, audio.length - x.length);
    x.set(audio.subarray(from), x.length - (audio.length - from));
    try { return (await orders.run({ x: new ort.Tensor('float32', x, [1, x.length]) })).p.data; } catch(e) { orders = false; return null; }
}

let last = {};
async function letters(audio) {
    let mark = audio.length;
    for(let i = 0; i < audio.length; i += 97) mark = mark * 0.9 + audio[i];
    if(last.mark !== mark) { // the slow part; the same sound is often asked about again
        const start = performance.now();
        const { y } = await model.net.run({ x: new ort.Tensor('float32', SpeechLetters.level(audio), [1, audio.length]) });
        last = { mark, lp: y.data, pace: (performance.now() - start) / 1000 / (audio.length / RATE) }; // pace: seconds for a second of sound
    }
    return last.lp;
}

// The same sound a little faster, which the network often hears differently.
function faster(audio) {
    const out = new Float32Array(Math.floor(audio.length * 0.88));
    for(let i = 0; i < out.length; i++) {
        const at = i / 0.88, j = Math.floor(at), part = at - j;
        out[i] = audio[j] * (1 - part) + (audio[j + 1] || 0) * part;
    }
    return out;
}

let queue = Promise.resolve();
onmessage = ({ data }) => {
    if(data.do === 'load') mayFetch = data.fetch;
    queue = queue.then(async () => {
        try {
            if(!model) {
                loading = loading || load();
                await loading;
            }
            if(data.do === 'load') return;
            const start = performance.now(), short = data.audio.length < RATE * 0.1;
            const audio = data.again ? faster(data.audio) : data.audio, lp = short ? [] : await letters(audio), order = short || !data.tail ? null : await heardOrder(data.again ? faster(data.tail) : data.tail, audio.length);
            let texts = SpeechLetters.texts(lp, SpeechGrammar.sayings(data.round, data.names), model.words);
            if(order) texts = SpeechLetters.withOrder(texts, order, data.audio.length / RATE);
            postMessage({ is: 'heard', id: data.id, texts, ms: Math.round(performance.now() - start), pace: short ? Infinity : last.pace });
        } catch(e) {
            model = null; loading = null;
            postMessage({ is: 'failed', id: data.id, error: String(e && e.message || e) });
        }
    });
};
