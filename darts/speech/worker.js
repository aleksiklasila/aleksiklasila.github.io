// Runs the speech network away from the page, so that the page stays smooth.
// {do: 'guess', id, audio, round} gives {texts, gap, free}: the likeliest of all that can be said in the game.
// {do: 'which', id, audio, words: {word: meaning}} tells which one of them it was, if any.
// In: {do: 'load', fetch: may download} and {do: 'hear', id, audio, before: the last round, finnish: likely spoken}. Out: progress, ready, heard and failed.
importScripts('ort.webgpu.min.js?v=1', 'core.js?v=15');
ort.env.wasm.wasmPaths = new URL('./', location.href).href;
// Several cores only where ../isolate.js has made it possible, and not if that has failed here before.
const CORES = navigator.hardwareConcurrency || 1, THREADS = !self.crossOriginIsolated || /[?&]one/.test(location.search) ? 1 : CORES > 2 ? Math.min(4, CORES - 1) : CORES;
ort.env.wasm.numThreads = THREADS;

const HF = 'https://huggingface.co', PIECE = 32 * 1024 * 1024, CACHE = 'darts-speech-1';
const PARAKEET = `${HF}/ryusei-46/parakeet-ultra-ONNX-WebGPU/resolve/9c2bb9be4df050e495f0765470fff9335d8a3bd0/int4`;
const FILES = {
    graph: { url: `${PARAKEET}/encoder.onnx`, size: 536722 },
    weights: { url: `${PARAKEET}/encoder.onnx.data`, size: 423788544 },
    decoder: { url: `${HF}/Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx/resolve/1024c48eabd5238be40858ec784ddd2c67ab0a5a/int8/decoder_joint-model.int8.onnx`, size: 18203490 }
};
const TOTAL = Object.values(FILES).reduce((a, f) => a + f.size, 0);

// Files are fetched and kept in pieces: a lost connection only costs the piece it was in.
async function fetchFile(cache, { url, size }, onBytes) {
    const out = new Uint8Array(size);
    for(let from = 0; from < size; from += PIECE) {
        const to = Math.min(size, from + PIECE), key = `${url}?piece=${from}`, kept = await cache.match(key);
        let bytes = kept && new Uint8Array(await kept.arrayBuffer());
        if(!bytes || bytes.length !== to - from) {
            if(!mayFetch) throw new Error('gone'); // the phone cleared it: ask before downloading again
            bytes = await fetchPiece(url, from, to, size, onBytes);
            await cache.put(key, new Response(bytes));
        } else onBytes(bytes.length);
        out.set(bytes, from);
    }
    return out;
}

async function fetchPiece(url, from, to, size, onBytes) {
    for(let attempt = 0; ; attempt++) {
        let got = 0;
        try {
            const whole = from === 0 && to === size;
            const res = await fetch(url, whole ? {} : { headers: { Range: `bytes=${from}-${to - 1}` } });
            if(res.status !== (whole ? 200 : 206)) throw new Error(`status ${res.status}`);
            const bytes = new Uint8Array(to - from), reader = res.body.getReader();
            for(;;) {
                const { done, value } = await reader.read();
                if(done) break;
                bytes.set(value, got);
                got += value.length;
                onBytes(value.length);
            }
            if(got !== bytes.length) throw new Error('cut short');
            return bytes;
        } catch(e) {
            onBytes(-got);
            if(attempt >= 4) throw e;
            await new Promise(ok => setTimeout(ok, 1000 * 2 ** attempt));
        }
    }
}

let model = null, loading = null, mayFetch = false;

async function load() {
    const cache = await caches.open(CACHE);
    let got = 0, shown = -1;
    const onBytes = (n) => {
        got += n;
        const share = Math.floor(got / TOTAL * 100);
        if(share !== shown) { shown = share; postMessage({ is: 'progress', share }); }
    };
    const vocab = SpeechCore.readVocab(await (await fetch('vocab.txt?v=1')).text());
    const lead = Float32Array.from(new Int16Array(await (await fetch('finnish.pcm?v=1')).arrayBuffer()), v => v / 32768);
    const graph = await fetchFile(cache, FILES.graph, onBytes), dec = await fetchFile(cache, FILES.decoder, onBytes);
    let weights = await fetchFile(cache, FILES.weights, onBytes);
    postMessage({ is: 'downloaded' });
    const decoder = await ort.InferenceSession.create(dec, { executionProviders: ['wasm'] });
    const open = async (provider) => {
        const m = {
            ort, decoder, vocab, lead, provider,
            encoder: await ort.InferenceSession.create(graph, { executionProviders: [provider], externalData: [{ path: 'encoder.onnx.data', data: weights }] })
        };
        await SpeechCore.transcribe(m, Float32Array.from({ length: 24000 }, () => (Math.random() - 0.5) * 0.01)); // compiles the shaders
        return m;
    };
    let gpu = null;
    try { gpu = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); } catch(e) {}
    try {
        if(!gpu || new URLSearchParams(location.search).has('cpu')) throw new Error('no GPU');
        model = await open('webgpu');
    } catch(e) { model = await open('wasm'); }
    weights = null;
    postMessage({ is: 'ready', provider: model.provider, threads: THREADS });
}

const oneWord = () => model.lead.subarray(-1.5 * SpeechCore.RATE);

// What to hear the sound after, and how sure is enough. A few words of Finnish keep a lone "viis" from coming out as "peace".
// One word of it works best. One processor core alone is slow, so it gets fewer goes.
function goes({ audio, before }) {
    const word = oneWord(), quick = model.provider === 'webgpu' || THREADS > 2;
    return quick ? [before ? [word, null, before] : [word, null], 0.95] : [audio.length < 64000 ? [word, null] : [word], 0.8];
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
            if(data.do === 'which') {
                const word = await SpeechCore.which(model, data.audio, data.words, oneWord(), data.least);
                postMessage({ is: 'heard', id: data.id, texts: word ? [{ text: word.replace('meni', ' meni'), p: 1 }] : [] });
            }
            if(data.do === 'guess') postMessage({ is: 'heard', id: data.id, texts: await SpeechCore.guess(model, data.audio, oneWord(), data.round) });
            if(data.do === 'hear') {
                const start = performance.now(), texts = data.again ? await SpeechCore.again(model, data.audio, oneWord(), data.likely)
                    : await SpeechCore.listen(model, data.audio, ...goes(data), data.likely);
                postMessage({ is: 'heard', id: data.id, texts, ms: Math.round(performance.now() - start) });
            }
        } catch(e) {
            model = null; loading = null;
            postMessage({ is: 'failed', id: data.id, error: String(e && e.message || e) });
        }
    });
};
