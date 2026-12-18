'use strict';
// The full validation set: wasm build, every tests/**/*.test.cjs in
// worker mode (SIM_WORKER=1; --page-mode: SIM_WORKER=0 too), soaks/extremes/helper determinism, UI + multiplayer GUI
// fuzzers, perf fuzz (large scene + multiplayer), every benchmark, chaos
// profiles, browser/Edge probes and all balance scenarios. The build and every
// measurement run alone; the rest side by side (see scheduling below; --serial:
// one at a time). (run-all.cjs is the quick parallel pass over the .test.cjs
// files only.)
//
//   node tests/run-full.cjs [--functional] [--page-mode] [--only=regex] [--skip=regex] [--list] [--headed]
//                           [--serial] [--slots=16] [--browsers=2] [--min-free-gb=1.5]
//                           [--resume=<run dir>] [--rerun=regex] [--fuzz-minutes=60] [--mp-fuzz-minutes=30]
//
// Output: tests/test-runs/full/<stamp>/ — status.json (live), summary.md,
// results.jsonl, run.log, logs/<n>-<job>.log, manifest.json (commands + source
// hashes), artifacts/<job>/ (top-level tests/ outputs a job wrote).
// Stop: create an empty file STOP in the run dir (kills the current job tree).
// --resume=<dir>: reuse that run dir and skip the jobs that PASSed there
// (--rerun=regex: those jobs run again even so).
// --functional: only the jobs that can fail on a bug (tests,
// soaks/extremes, UI/GUI fuzzers, behaviour-checking browser tests); no benchmarks,
// profiles, tickbench, balance, perf fuzz or timing/latency/FPS probes.
// --only/--skip match job names (see --list). Failures never stop the run.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), os = require('node:os');
const { spawn, spawnSync } = require('node:child_process');

const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = k => process.argv.includes('--' + k);
const root = path.resolve(__dirname, '..');
process.chdir(root);
const resume = arg('resume', '');
const out = resume ? path.resolve(resume) : path.join(__dirname, 'test-runs', 'full', new Date().toISOString().replace(/[:.]/g, '-'));
const logs = path.join(out, 'logs');
const artifact = name => path.join(out, name);
const relative = p => path.relative(root, p).split(path.sep).join('/');
const fuzzMinutes = +arg('fuzz-minutes', 60), mpFuzzMinutes = +arg('mp-fuzz-minutes', 30);
const helpers = String(Math.max(1, Math.min(11, os.cpus().length - 1)));

// ---- Playwright: wherever it is installed (not a repo dependency) ----
function findPlaywright() {
    const dirs = [process.env.PLAYWRIGHT_DIR, ...String(process.env.NODE_PATH || '').split(path.delimiter)];
    try { dirs.push(path.dirname(path.dirname(require.resolve('playwright/package.json')))); } catch { }
    try { dirs.push(spawnSync('npm', ['root', '-g'], { shell: true, encoding: 'utf8' }).stdout.trim()); } catch { }
    const codex = path.join(os.homedir(), 'AppData/Local/OpenAI/Codex/runtimes/cua_node');
    try { for (const d of fs.readdirSync(codex)) dirs.push(path.join(codex, d, 'bin/node_modules')); } catch { }
    dirs.push('Z:/data/Antigravity/resources/app/node_modules');
    return dirs.filter(Boolean).find(d => fs.existsSync(path.join(d, 'playwright', 'package.json'))) || '';
}

// ---- jobs ----
function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory()
        ? (['test-runs', 'node_modules'].includes(e.name) ? [] : walk(path.join(dir, e.name)))
        : [path.join(dir, e.name)]);
}
const files = walk(__dirname);
const jobs = [];
const add = (name, file, args = [], env = {}, timeout = 3600) => jobs.push({ name, file, args, env, timeout });
const scenarioCount = (() => { try { return JSON.parse(fs.readFileSync('tests/scenarios/manifest.json', 'utf8')).scenarios.length; } catch { return 0; } })();
const chaosBig = ['--units=1000000', '--structures=250000', '--warmup=20', '--helpers=' + helpers, '--dk=1'];

add('wasm-build', 'wasm/build.cjs', ['--wasm32'], {}, 1800);
// First timing: the large mixed chaos workload, alone.
add('chaos-million', 'tests/chaos-spikes.bench.cjs', [...chaosBig, '--ticks=240', '--kernels', '--system-metrics', '--memory-stats', '--out=' + artifact('chaos-million.json')], {}, 7200);
// Worker mode (SIM_WORKER=1, as every real browser plays). --page-mode adds the
// page-simulation pass (SIM_WORKER=0, jobs named *-page) as well; off by default.
// (Tests that check page mode themselves still do in either pass.)
for (const [mode, tag] of flag('page-mode') ? [['1', ''], ['0', '-page']] : [['1', '']]) {
    for (const file of files.filter(f => f.endsWith('.test.cjs')).sort())
        add('regression' + tag + '-' + relative(file).replace(/^tests\//, '').replace(/[/.]/g, '-').replace(/-test-cjs$/, ''), relative(file), [], { SIM_WORKER: mode }, mode === '1' ? 3600 : 1800);
    add('chaos-helpers' + tag, 'tests/multiplayer-chaos-determinism.test.cjs', [], { SIM_WORKER: mode, CHAOS_HOST_HELPERS: '4' }, 5400);
    add('soak-300' + tag, 'tests/multiplayer-soak.test.cjs', ['300'], { SIM_WORKER: mode }, 7200);
    add('extremes-gc' + tag, 'tests/multiplayer-extremes.test.cjs', [], { SIM_WORKER: mode, EXT_GC: '3' }, 5400);
    add('extremes-dk4' + tag, 'tests/multiplayer-extremes.test.cjs', [], { SIM_WORKER: mode, EXT_DK: '4' }, 5400);
}
for (const name of ['crowd-scenarios', 'entity-storage-census', 'multiplayer-checkerboard-chaos']) add(name, 'tests/' + name + '.cjs', [], {}, 7200);
add('ui-fuzz', 'tests/ui-fuzz.cjs', [], { HEADED: flag('headed') ? '1' : '0', OUT: artifact('ui-fuzz.json') });
add('browser-mp-gui-fuzz', 'tests/browser-mp-gui-fuzz.cjs');
// (One player's computer busy and spiky meanwhile: the match still runs, in sync.)
add('browser-mp-gui-fuzz-noise', 'tests/browser-mp-gui-fuzz.cjs', ['--noise']);
add('browser-mp-join-stall', 'tests/browser-mp-join-stall.cjs');
add('browser-rtc-tick-channel', 'tests/browser-rtc-tick-channel.cjs');
// (Every control in a 2-tab Edge match, each checked for what it should do: research arrows, sliders, bottom bar...)
// (~200 checks of 2 tabs at the match's real 20 TPS: 47 min passed on 2026-11-24, one hour was not enough on 11-26 and 11-28.)
add('browser-mp-actions', 'tests/browser-mp-actions.cjs', [], {}, 7200);
add('perf-fuzz-large', 'tests/perf-fuzz.cjs', ['scenes/chaos-1m-250k.gz', '--minutes=' + fuzzMinutes, '--headless', '--seed=20261103', '--out=' + artifact('perf-fuzz-large')], {}, fuzzMinutes * 60 + 3600);
add('perf-fuzz-multiplayer', 'tests/perf-fuzz.cjs', ['50000-200.json', '--mp=2', '--minutes=' + mpFuzzMinutes, '--headless', '--seed=20261104', '--out=' + artifact('perf-fuzz-multiplayer')], {}, mpFuzzMinutes * 60 + 3600);
for (const file of files.filter(f => /(?:\.bench|-bench)\.cjs$/.test(f)).sort()) {
    const rel = relative(file), name = path.basename(file, '.cjs');
    if (name === 'chaos-spikes.bench') continue; // run above, profiled below
    const args = name === 'chaos-tps-matrix.bench' ? ['--repeats=2', '--ticks=140', '--warmup=20', '--hash', '--out=' + artifact('chaos-matrix')] : [];
    const source = fs.readFileSync(file, 'utf8');
    if (!args.length && (/\b(?:opt|option)\(['"]out['"]/.test(source) || source.includes("startsWith('--out=')"))) args.push('--out=' + artifact(name + '.json'));
    if (name === 'scenarios.bench') args.push('--out', artifact('scenarios'));
    add('benchmark-' + name, rel, args, { OUT: artifact(name + '.json') },
        name === 'scenarios.bench' ? Math.max(21600, scenarioCount * 180) : name === 'chaos-tps-matrix.bench' ? 21600 : 7200);
}
add('chaos-profile', 'tests/chaos-spikes.bench.cjs', [...chaosBig, '--ticks=100', '--kernels', '--system-metrics', '--profile', '--helper-profile', '--timeline', '--profile-start=19', '--out=' + artifact('chaos-profile.json')], {}, 7200);
add('chaos-neighbor-slices', 'tests/chaos-spike-profile.cjs', [artifact('chaos-profile.json')]);
add('chaos-allocation-profile', 'tests/chaos-spikes.bench.cjs', [...chaosBig, '--ticks=100', '--allocation-profile', '--out=' + artifact('chaos-allocations.json')], {}, 7200);
add('chaos-allocation-analysis', 'tests/chaos-allocation-profile.cjs', [artifact('chaos-allocations.json')]);
for (const [name, env] of [['base', {}], ['active', { ACTIVE: '1' }], ['battle', { BATTLE: 'mix' }], ['towers', { TOWERS: '8000' }], ['siege', { TOWERS: '8000', BATTLE: 'mix' }]])
    add('tickbench-' + name, '.claude/tickbench.cjs', ['8'], { DATA: 'tests/100000-1000.json', HELPERS: helpers, MEMSTAT: 'gc', GCSTAT: '1', KCPU: '1', KTIME: '1', ...env }, 5400);
for (const name of ['render-scale-profile', 'ui-longtask-survey', 'page-stall-tps-probe', 'motion-jitter-probe', 'view-switch-spike', 'select-all-spike-probe', 'lod-startup-browser', 'lod-strip-browser', 'pop-limit-menu.browser', 'camera-steady-trace', 'fx-ab-probe'])
    add('browser-' + name, 'tests/' + name + '.cjs', [], { OUT: artifact('browser-' + name + '.json') }, 5400);
add('edge-chaos-scene', '.claude/scene_tps_probe.cjs', ['scenes/chaos-1m-250k.gz', '60'], { QUERY: 'simtrace=1', PAGEEVAL: 'JSON.stringify(window.__simTrace)' }, 3600);
for (const name of ['click_latency_probe', 'latency_probe', 'order_marker_probe', 'panel_scroll_probe', 'place_tps_probe'])
    add('browser-' + name, '.claude/' + name + '.cjs', [], { OUT: artifact(name + '.json') }, 5400);
add('balance-all-scenarios', 'tests/balance/run-fights.cjs', ['--seconds', '60', '--scenarios', '*', '--jobs', '1', '--out', artifact('balance')], {}, 43200);

let selected = jobs.map((j, i) => ({ ...j, index: i }));
// --functional: what can fail on a bug only; no measurements (benchmarks,
// profiles, tickbench, balance, the perf fuzzers, the measurement tools without asserts (crowd-scenarios,
// entity-storage-census) and the timing/latency/FPS/stall probes).
const MEASURE = /^(benchmark-|balance-|tickbench-|perf-fuzz-|crowd-scenarios$|entity-storage-census$|browser-ui-longtask-survey$|chaos-(million|profile|neighbor|allocation)|edge-chaos-scene$|browser-(render-scale-profile|page-stall-tps-probe|motion-jitter-probe|view-switch-spike|select-all-spike-probe|camera-steady-trace|fx-ab-probe|click_latency_probe|latency_probe|order_marker_probe|panel_scroll_probe|place_tps_probe)$)/;
if (flag('functional')) selected = selected.filter(j => !MEASURE.test(j.name));
const only = arg('only', ''), skip = arg('skip', '');
if (only) selected = selected.filter(j => new RegExp(only).test(j.name));
if (skip) selected = selected.filter(j => !new RegExp(skip).test(j.name));
const rows = [];
if (resume) {
    try { for (const l of fs.readFileSync(artifact('results.jsonl'), 'utf8').split('\n')) if (l.trim()) rows.push(JSON.parse(l)); } catch { }
    // (The latest row per job wins.)
    const passed = new Set(); for (const r of rows) r.result === 'PASS' ? passed.add(r.name) : passed.delete(r.name);
    const rerun = arg('rerun', '');
    selected = selected.filter(j => !passed.has(j.name) || (rerun && new RegExp(rerun).test(j.name)));
}
// ---- scheduling ----
// Jobs that measure (MEASURE: timings, profiles, benchmarks, probes), the wasm build (it writes the module every
// other job loads) and the browser jobs run alone. (The game in Edge: a page's sim worker and its helpers, beside
// multiplayer and soak jobs, went from ~20 ticks a second to ~0.1, 2026-12-13: browser-mp-actions' match never
// reached tick 30 in 3 minutes, browser-mp-gui-fuzz played 76 ticks in 9 minutes, every control slow.) Everything
// else runs side by side, longest first (by the last runs' times), within --slots (default: the logical cores) where
// a job takes its weight: real helper threads 2 + their count, a multiplayer match 3, others 2; none started while
// free memory is under --min-free-gb (default 1.5; with nothing running, the next starts anyway). --browsers-beside:
// browser jobs side by side too (weight 4, at most --browsers, default 2, at once: the Edge CDP tools pick a random
// debugging port from a small range). A job that failed or timed out while another ran beside it is run
// again alone at the end; its result is the alone run's, and the summary lists both (load-sensitive, or a real
// failure seen twice). --serial: the old one-at-a-time order.
const SERIAL = flag('serial');
const SLOTS = Math.max(1, +arg('slots', os.cpus().length)), BROWSER_MAX = Math.max(1, +arg('browsers', 2)), MIN_FREE = +arg('min-free-gb', 1.5) * 2 ** 30, BROWSERS_BESIDE = flag('browsers-beside');
const sourceOf = f => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
function usesBrowser(job) {
    if (/^(browser-|ui-fuzz$)/.test(job.name)) return true;
    const re = /require\(['"]playwright|chromium\.launch|edge-cdp|channel: *['"]msedge|remote-debugging-port/;
    const src = sourceOf(job.file);
    if (re.test(src)) return true;
    // (One level of the job's own helpers.)
    for (const m of src.matchAll(/require\(['"](\.\/[^'"]+)['"]\)/g)) if (re.test(sourceOf(path.join(path.dirname(job.file), m[1].endsWith('.js') || m[1].endsWith('.cjs') ? m[1] : m[1] + '.js')))) return true;
    return false;
}
for (const j of selected) {
    j.browser = usesBrowser(j);
    j.exclusive = SERIAL || j.name === 'wasm-build' || MEASURE.test(j.name) || (j.browser && !BROWSERS_BESIDE);
    const helpersEnv = Number(j.env.CHAOS_HOST_HELPERS) || 0;
    j.weight = j.browser ? 4 : helpersEnv ? 2 + helpersEnv : /multiplayer|soak|extremes/.test(j.name) ? 3 : 2;
}
// (The last runs' times, newest first: longest-first order.)
const lastMs = new Map();
{
    const dir = path.join(__dirname, 'test-runs', 'full');
    let runs = []; try { runs = fs.readdirSync(dir).sort().reverse().slice(0, 12); } catch { }
    for (const d of runs) {
        let text = ''; try { text = fs.readFileSync(path.join(dir, d, 'results.jsonl'), 'utf8'); } catch { continue; }
        for (const l of text.split('\n')) { let r; try { r = l.trim() && JSON.parse(l); } catch { } if (r && !lastMs.has(r.name) && r.result === 'PASS') lastMs.set(r.name, r.elapsedMs); }
    }
}
const expectMs = j => lastMs.has(j.name) ? lastMs.get(j.name) : 60000;
if (flag('list')) {
    for (const j of selected) console.log(j.name + '  ' + j.file + ' ' + j.args.join(' ') + ' ' + JSON.stringify(j.env) + '  [' + (j.exclusive ? 'alone' : 'w' + j.weight) + (j.browser ? ' browser' : '') + ', last ' + (expectMs(j) / 1000).toFixed(0) + 's]');
    console.log(selected.length + ' jobs; ' + selected.filter(j => j.exclusive).length + ' alone; slots ' + SLOTS);
    process.exit(0);
}
fs.mkdirSync(logs, { recursive: true });
try { fs.unlinkSync(artifact('STOP')); } catch { }

// ---- environment ----
const playwright = findPlaywright();
const base = { ...process.env };
for (const key of ['SIM_WORKER', 'CHAOS_HOST_HELPERS', 'CHAOS_MAPS', 'CHAOS_SIM_EVAL', 'DEFENCE_TEST_SOURCE_OVERRIDES', 'WASM32_OVERRIDE', 'WASM64_OVERRIDE', 'PRE', 'ROWX', 'SUBPHASES', 'HEADED', 'WPROF', 'WEVAL', 'WEVAL_START', 'PAGEEVAL', 'QUERY', 'OUT', 'NODE_OPTIONS'])
    delete base[key];
if (playwright) { base.PLAYWRIGHT_DIR = playwright; base.NODE_PATH = [playwright, process.env.NODE_PATH].filter(Boolean).join(path.delimiter); }
// (Inherited by the processes each suite spawns too.)
// (--headed: real Edge windows with rendering, as the game is played; HEADED for the tests that read it, edge-cdp ones too.)
base.HEADED = flag('headed') ? '1' : '0';
if (!flag('headed')) base.NODE_OPTIONS = '--require "' + path.join(__dirname, 'run-full-headless.cjs').replace(/\\/g, '/') + '"';

const hashes = {};
for (const file of [...walk(path.join(root, 'src')), ...walk(path.join(root, 'wasm', 'src'))].filter(f => /\.(js|rs)$/.test(f)))
    hashes[relative(file)] = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
let commit = ''; try { commit = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(); } catch { }
fs.writeFileSync(artifact('manifest.json'), JSON.stringify({ created: new Date().toISOString(), root, commit, node: process.version, playwright, headless: !flag('headed'), helpers, slots: SLOTS, serial: SERIAL, jobs: selected, sourceHashes: hashes }, null, 2));

const state = { pid: process.pid, started: new Date().toISOString(), status: 'running', total: selected.length, completed: 0, passed: 0, failed: 0, timedOut: 0, retriedAlone: 0, current: null, running: [] };
const active = new Set();
function save() {
    state.updated = new Date().toISOString();
    state.running = [...active].map(j => j.live);
    state.current = state.running[0] || null;
    fs.writeFileSync(artifact('status.json'), JSON.stringify(state, null, 2));
    // (A resumed run's rerun job, a job run again alone: its latest row only.)
    const latest = [...new Map(rows.map(r => [r.name, r])).values()];
    const bad = latest.filter(r => r.result !== 'PASS');
    const again = rows.filter(r => r.retryAlone);
    fs.writeFileSync(artifact('summary.md'), '# Full validation\n\n' + state.status + ' — ' + state.completed + '/' + state.total + ' completed; ' + state.passed + ' passed, ' + state.failed + ' failed, ' + state.timedOut + ' timed out.\n\nRunning: ' + (state.running.length ? state.running.map(r => r.name).join(', ') : 'none') +
        '\n\n## Not passed\n\n' + (bad.length ? bad.map(r => '- ' + r.name + ' — ' + r.result + ' ([log](logs/' + r.log + '))').join('\n') : 'none') +
        '\n\n## Failed beside other jobs, then run alone\n\n' + (again.length ? again.map(r => { const alone = latest.find(x => x.name === r.name); return '- ' + r.name + ' — ' + r.result + ' beside others ([log](logs/' + r.log + ')); alone: ' + (alone && alone !== r ? alone.result + ' ([log](logs/' + alone.log + '))' : 'pending'); }).join('\n') : 'none') +
        '\n\n## All\n\n| Job | Result | Seconds | Log |\n|---|---|---:|---|\n' + latest.map(r => '| ' + r.name + ' | ' + r.result + ' | ' + (r.elapsedMs / 1000).toFixed(1) + ' | [log](logs/' + r.log + ') |').join('\n') + '\n');
}
function log(s) { const line = new Date().toISOString() + ' ' + s; fs.appendFileSync(artifact('run.log'), line + '\n'); console.log(line); }
function killTree(pid) { if (!pid) return; if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else try { process.kill(-pid, 'SIGKILL'); } catch { } }
// (Top-level tests/ outputs written while the job ran. Beside other jobs, a file another job wrote then is copied
// too: more than its own, never less.)
function archiveOutputs(start, name) {
    const dest = artifact('artifacts/' + name);
    for (const e of fs.readdirSync(__dirname, { withFileTypes: true })) {
        if (!e.isFile() || !/\.(json|csv|html|log|png)$/.test(e.name)) continue;
        const f = path.join(__dirname, e.name);
        if (fs.statSync(f).mtimeMs >= start) { fs.mkdirSync(dest, { recursive: true }); fs.copyFileSync(f, path.join(dest, e.name)); }
    }
}
let started = 0, stopping = false;
const alone = [];
const stopAsked = () => stopping || (stopping = fs.existsSync(artifact('STOP')));
async function run(job) {
    const n = ++started, retry = !!job.retry;
    const start = Date.now(), logName = String(job.index + 1).padStart(4, '0') + '-' + job.name + (retry ? '-alone' : '') + '.log', fd = fs.openSync(path.join(logs, logName), 'w');
    let timedOut = false, stopped = false, error = null;
    const missing = !fs.existsSync(path.join(root, job.file));
    if (missing) fs.writeSync(fd, 'missing job file: ' + job.file + '\n');
    const child = missing ? null : spawn(process.execPath, ['--max-old-space-size=8192', '--expose-gc', job.file, ...job.args], { cwd: root, env: { ...base, ...job.env }, windowsHide: true, stdio: ['ignore', fd, fd], detached: process.platform !== 'win32' });
    job.live = { name: job.name, n, pid: child && child.pid, started: new Date(start).toISOString(), timeoutSeconds: job.timeout, log: logName, alone: retry };
    job.beside = false;
    active.add(job);
    if (active.size > 1) for (const a of active) a.beside = true;
    save();
    log('START ' + n + ' ' + job.name + (retry ? ' (alone, again)' : '') + (active.size > 1 ? ' [' + active.size + ' running]' : ''));
    let code = 127;
    if (child) {
        const timer = setTimeout(() => { timedOut = true; killTree(child.pid); }, job.timeout * 1000);
        const heartbeat = setInterval(() => { save(); if (stopAsked() && !stopped) { stopped = true; killTree(child.pid); } }, 10000);
        code = await new Promise(resolve => { child.on('error', e => { error = String(e); }); child.on('close', resolve); });
        clearTimeout(timer); clearInterval(heartbeat);
    }
    fs.closeSync(fd);
    active.delete(job);
    const result = stopped ? 'STOPPED' : timedOut ? 'TIMEOUT' : code === 0 ? 'PASS' : 'FAIL';
    const again = !retry && job.beside && (result === 'FAIL' || result === 'TIMEOUT');
    const row = { name: job.name, file: job.file, args: job.args, env: job.env, exitCode: code, result, error, elapsedMs: Date.now() - start, log: logName, beside: job.beside, alone: retry, retryAlone: again };
    try { archiveOutputs(start, job.name + (retry ? '-alone' : '')); } catch (e) { row.artifactError = String(e); }
    rows.push(row); fs.appendFileSync(artifact('results.jsonl'), JSON.stringify(row) + '\n');
    if (again) { alone.push({ ...job, retry: true }); state.retriedAlone++; }
    else { state.completed++; if (result === 'PASS') state.passed++; else state.failed++; if (timedOut) state.timedOut++; }
    save();
    log('DONE ' + job.name + ' ' + result + ' exit=' + code + ' ' + ((Date.now() - start) / 1000).toFixed(1) + 's' + (again ? ' (beside others: again alone at the end)' : ''));
    return stopped;
}
// Side by side, longest first; a job that does not fit now lets a smaller one start (and waits for room).
function runPool(list) {
    const queue = list.slice().sort((a, b) => expectMs(b) - expectMs(a) || a.index - b.index);
    let used = 0, browsers = 0;
    return new Promise(resolve => {
        let done = false, timer = null;
        const finish = () => { if (!done && !queue.length && !active.size) { done = true; clearInterval(timer); resolve(); } };
        const fill = () => {
            if (done) return;
            if (stopAsked()) { queue.length = 0; finish(); return; }
            for (let i = 0; i < queue.length;) {
                const j = queue[i], w = Math.min(j.weight, SLOTS);
                const fits = !active.size || (used + w <= SLOTS && (!j.browser || browsers < BROWSER_MAX) && os.freemem() >= MIN_FREE);
                if (!fits) { i++; continue; }
                queue.splice(i, 1); used += w; if (j.browser) browsers++;
                run(j).then(() => { used -= w; if (j.browser) browsers--; fill(); finish(); }, e => { log('RUNNER ERROR ' + j.name + ' ' + (e.stack || e)); used -= w; if (j.browser) browsers--; fill(); finish(); });
            }
            finish();
        };
        // (Memory frees up without a job ending: looked at again now and then.)
        timer = setInterval(fill, 5000);
        fill();
    });
}
(async () => {
    save();
    const first = selected.filter(j => j.exclusive && j.name === 'wasm-build'), side = selected.filter(j => !j.exclusive), last = selected.filter(j => j.exclusive && j.name !== 'wasm-build').sort((a, b) => (b.browser && !MEASURE.test(b.name)) - (a.browser && !MEASURE.test(a.name)) || a.index - b.index);
    log('RUNNER PID ' + process.pid + '; ' + selected.length + ' jobs (' + (SERIAL ? 'serial' : side.length + ' side by side in ' + SLOTS + ' slots, ' + (first.length + last.length) + ' alone') + '); out ' + out + '; playwright ' + (playwright || 'NOT FOUND'));
    // The build first (every other job loads what it writes), alone; then the jobs side by side; then the browser
    // jobs alone; then the measurements alone, in their order (an analysis after the profile it reads); then the
    // jobs to run again alone.
    for (const j of first) if (stopAsked() || await run(j)) { state.status = 'stopped'; save(); return; }
    await runPool(side);
    for (const j of last) if (stopAsked() || await run(j)) { state.status = 'stopped'; save(); return; }
    for (const j of alone.sort((a, b) => a.index - b.index)) if (stopAsked() || await run(j)) { state.status = 'stopped'; save(); return; }
    if (stopAsked()) { state.status = 'stopped'; save(); return; }
    state.status = state.failed ? 'complete-with-failures' : 'complete'; save();
    const latest = [...new Map(rows.map(r => [r.name, r])).values()];
    log('ALL DONE ' + state.passed + '/' + state.total + ' passed' + (state.failed ? '; not passed: ' + latest.filter(r => r.result !== 'PASS').map(r => r.name).join(', ') : '') +
        (state.retriedAlone ? '; failed beside others, then alone: ' + rows.filter(r => r.retryAlone).map(r => r.name + ' -> ' + (latest.find(x => x.name === r.name) || {}).result).join(', ') : ''));
})().catch(e => { state.status = 'runner-failed'; state.error = String(e.stack || e); save(); log(state.error); process.exitCode = 1; });
