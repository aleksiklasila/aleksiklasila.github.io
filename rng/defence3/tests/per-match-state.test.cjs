'use strict';
// Every top-level variable of the page's drawing and simulation-client files is either the match's (made by perMatch,
// src/utils/utils_common.js: again at every match) or listed in per-match-kept.json as kept: the page's elements, settings and loops, scratch, caches of
// what was baked, and what only the simulation worker uses (each match has a new worker). So nothing new is left over
// from an earlier match unnoticed.
//   node tests/per-match-state.test.cjs            (LIST=1: what is neither)
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), KEPT = JSON.parse(fs.readFileSync(path.join(__dirname, 'per-match-kept.json'), 'utf8'));
const files = [...fs.readdirSync(path.join(root, 'src/audio_visual')).filter(f => f.endsWith('.js') && !/worker\.js$/.test(f)).map(f => 'src/audio_visual/' + f),
    'src/sim/sim_client.js', 'src/sim/sim_frame.js', 'src/sim/sim_frame_world.js'];
// The text with strings and comments blanked (same length), so brackets can be counted.
const bare = s => s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, m => m.replace(/[^\n]/g, ' '));
function state(src) {
    const t = bare(src), out = [];
    for (const m of t.matchAll(/^(let|var|const) /gm)) {
        let depth = 0, from = m.index + m[0].length;
        const decl = [];
        for (let i = from; ; i++) {
            const c = t[i];
            if (c === undefined || (c === ';' && !depth)) { decl.push(t.slice(from, i)); break; }
            if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (c === ',' && !depth) { decl.push(t.slice(from, i)); from = i + 1; }
        }
        for (const d of decl) {
            const [, name, init = ''] = d.match(/^\s*([A-Za-z_$][\w$]*)\s*(?:=\s*([\s\S]*))?$/) || [];
            if (!name) continue;
            // (A const: only one that holds something changeable, not a table written in capitals.)
            if (m[1] === 'const' && (/^_?[A-Z][A-Z0-9_]*$/.test(name) || !/^(new |\[|\{|Object\.create)/.test(init.trim()))) continue;
            if (!new RegExp('perMatch\\(\\(\\) => [\\s\\S]{0,4000}?(?<![\\w$.])' + name.replace(/\$/g, '\\$') + ' = ').test(t.slice(m.index, m.index + 5000))
                && !new RegExp('^perMatch\\(\\(\\) => Object\\.assign\\(' + name.replace(/\$/g, '\\$') + ',', 'm').test(t)) out.push(name);
        }
    }
    return out;
}
const neither = {}, gone = {};
for (const f of files) {
    const kept = new Set((KEPT[f] || '').split(/\s+/).filter(Boolean)), found = state(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'));
    const a = found.filter(n => !kept.has(n)), b = [...kept].filter(n => !found.includes(n));
    if (a.length) neither[f] = a.join(' ');
    if (b.length) gone[f] = b.join(' ');
}
if (process.env.LIST) { console.log(JSON.stringify(neither, null, 1)); process.exit(0); }
assert.deepEqual(neither, {}, 'state that is neither made by perMatch nor listed in tests/per-match-kept.json');
assert.deepEqual(gone, {}, 'names in tests/per-match-kept.json that are per match now, or gone');
assert.equal(state('let a = 1; perMatch(() => { b = 2; });\nlet c; perMatch(() => { c = {}; });\nconst d = new Map(), E = [];\n').join(), 'a,d', 'the check itself');
console.log('PASS per-match-state');
