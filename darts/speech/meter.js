// Tells speech from everything else by its loudness, and a dart hitting the board from a word. The thud of a dart is louder than whoever
// is standing behind it, and the network makes a word of it ("ohi", "peru"). But it starts at once, has no pitch and
// dies away evenly in a fifth of a second, which no word does.
// const m = speechMeter(); m.add(1024 samples at 16 kHz) ... -> m.speech: any so far, m.from, m.to: samples, m.quiet: seconds since,
// m.voiced: seconds of it, m.level: 0-1. m.next(): what has been said so far is done with.
function speechMeter() {
    const RATE = 16000, B = 256, ECHO = 14; // a step is 16 ms
    const m = { speech: false, from: 0, to: 0, quiet: 0, voiced: 0, level: 0, thuds: [], hit: 0 }; // thuds: [from, to], hit: how loud the last one was
    const steps = new Float32Array(64), levels = []; // the last second
    let at = 0, count = 0, peak = 0, loud = 0, high = 0, last = 0, tail = new Float32Array(0), hit = null, echo = { to: 0, peak: 0 };

    // How clearly a sound has a pitch, 0-1.
    function pitch(x) {
        let own = 0, best = 0;
        for(const v of x) own += v * v;
        for(let lag = 45; lag < 220; lag++) {
            let s = 0;
            for(let i = lag; i < x.length; i++) s += x[i] * x[i - lag];
            best = Math.max(best, s / own * x.length / (x.length - lag));
        }
        return best;
    }

    const step = (i) => i < 0 ? 0 : steps[i & 63];
    const mean = (from, to) => { let s = 0; for(let i = from; i < to; i++) s += step(i); return s / (to - from); };

    // Follows a sudden sound until it is clear what it is.
    function follow(i, floor) {
        if(!hit) {
            if(step(i) > Math.max(0.004, floor * 4) && step(i) > 4 * mean(i - 3, i - 1)) hit = { i, was: { speech: m.speech, from: m.from, to: m.to, loud, peak }, amid: m.speech && m.quiet < 0.3 ? peak : 0 };
            return;
        }
        if(i === hit.i + 3) {
            hit.top = [0, 1, 2, 3].map(k => hit.i + k).reduce((a, k) => step(k) > step(a) ? k : a);
            if(hit.top > hit.i + 1) hit = null; // a voice takes longer to rise
        } else if(hit.top !== undefined && i === hit.top + 5) {
            const from = tail.length - (i + 1 - hit.top) * B + B / 2;
            if(from >= 0 && pitch(tail.subarray(from, from + 1024)) > 0.5) hit = null;
        } else if(hit.top !== undefined && i === hit.top + 12) {
            const top = step(hit.top);
            if(step(i - 4) < 0.42 * top && step(i) < 0.13 * top && top > 0.01 && top > 2 * hit.amid) { // the "kyt" of "kakskyt" is much like one, but no louder than the rest of it
                m.thuds.push([(hit.i - 1) * B, (hit.top + ECHO) * B]);
                m.hit = top;
                if(!hit.was.speech) m.speech = false;
                m.from = hit.was.from; m.to = hit.was.to; loud = 0; peak = hit.was.peak;
                m.quiet = (at - m.to) / RATE;
                echo = { to: (hit.top + 26) * B, peak: top };
            }
            hit = null;
        }
    }

    m.add = (chunk) => {
        // Without the rumble of the room.
        const x = new Float32Array(chunk.length);
        for(let i = 0; i < chunk.length; i++) { high = 0.89 * (high + chunk[i] - last); last = chunk[i]; x[i] = high; }
        const kept = new Float32Array(Math.min(tail.length, 4096) + x.length);
        kept.set(tail.subarray(Math.max(0, tail.length - 4096)));
        kept.set(x, kept.length - x.length);
        const older = kept.length - x.length;
        const floor = Math.max(0.0005, Math.min(0.012, ...levels));
        let all = 0;
        for(let k = 0; k + B <= x.length; k += B) {
            let sum = 0;
            for(let i = k; i < k + B; i++) sum += x[i] * x[i];
            all += sum;
            steps[count & 63] = Math.sqrt(sum / B);
            tail = kept.subarray(0, older + k + B);
            follow(count++, floor);
        }
        const rms = Math.sqrt(all / x.length), dt = x.length / RATE;
        levels.push(rms);
        if(levels.length > 60) levels.shift(); // about four seconds
        const start = Math.max(0.0022, floor * 3.2, at < echo.to ? echo.peak * 0.1 : 0);
        peak = Math.max(peak * 0.97, hit ? 0 : rms); // whoever spoke up a moment ago may speak softly now
        const on = rms > (m.speech ? Math.max(start * 0.7, peak * 0.08) : start);
        m.level = Math.min(1, rms * 10);
        if(on) {
            loud += dt;
            if(!m.speech && loud < dt * 1.5) m.from = at;
            if(loud > 0.12 && !hit) m.speech = true;
            m.to = at + x.length; m.quiet = 0; m.voiced += dt;
        } else { m.quiet += dt; if(!m.speech) loud = m.voiced = 0; }
        at += x.length;
    };

    m.next = () => {
        m.speech = false; m.from = m.to = at; m.quiet = m.voiced = loud = peak = 0;
        if(hit) hit.was = { speech: false, from: at, to: at, peak: 0 };
        m.thuds = m.thuds.slice(-8);
    };

    // The sound without the thuds; from: which sample of the meter it begins with.
    m.clean = (audio, from) => {
        for(const [a, b] of m.thuds) if(b > from && a < from + audio.length) audio.fill(0, Math.max(0, a - from), Math.min(audio.length, b - from));
        return audio;
    };
    return m;
}
if(typeof module !== 'undefined') module.exports = { speechMeter };
