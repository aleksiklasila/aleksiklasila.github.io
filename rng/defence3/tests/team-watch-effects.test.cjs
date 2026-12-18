const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (relativePath) => fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8');
const renderer = read('src/audio_visual/renderer.js');
const unit = read('src/things/unit.js');
const towerRs = read('wasm/src/tower.rs');
const dataStatic = read('src/data/data_static.js');
const dataDynamic = read('src/data/data_dynamic.js');
const main = read('src/main.js');

const statusStart = renderer.indexOf('function ensureStatusState(');
const statusEnd = renderer.indexOf('function ensureLevelTextCanvas(', statusStart);
assert.ok(statusStart >= 0 && statusEnd > statusStart, 'status-effect implementation should be extractable');

const context = {
    BASE_UNIT_STATS: { scout: { watchDuration: 5 } },
    localPlayerId: 0, simDk: 1,
    clampThingLevel: value => Math.max(1, Math.floor(Number(value) || 1)),
    getUnitStatForOwner: (_owner, type, level, stat) => type === 'scout' && stat === 'watchDuration' ? 4 + level : NaN,
    getBuildingStatForOwner: (_owner, type, level, stat) => type === 'watch_tower' && stat === 'watchDuration' ? 4 + level : NaN,
    secondsToTicks: seconds => Math.round(seconds * 10),
    recordDamageVisual: () => {}, shrineDamageTaken: () => {},
};
vm.createContext(Object.assign(context, { perMatch: f => f() }));
vm.runInContext(renderer.slice(statusStart, statusEnd), context);

const target = { energy: 10 };
context.applyStatusEffect(target, 'watch', 1, 0, 2, 'watch_tower');
assert.equal(target.watched, 50);
assert.equal(target.watchedByTeam, 2);

target.watched = 40;
context.applyStatusEffect(target, 'watch', 1, 0, 2, 'watch_tower');
assert.equal(target.watched, 50, 'same team should extend to the longer duration');
assert.equal(target.watchedByTeam, 2);

target.watched = 49;
context.applyStatusEffect(target, 'watch', 3, 0, 1, 'scout');
assert.equal(target.watched, 70, 'another team should replace the previous duration');
assert.equal(target.watchedByTeam, 1, 'another team should take exclusive ownership of reveal');

target.watched = 1;
context.tickStatusEffects(target);
assert.equal(target.watched, 0);
assert.equal(target.watchedByTeam, -1, 'expired reveal should clear its team');

assert.match(renderer, /watchedByTeam\)\) === targetId/);
// (Scouts' watches come from their hits in the kernels: style code 5, the watch key in the slot's columns.)
assert.match(unit, /st === 'swoop' && a\.unitType === 'scout'\) \? 5/);
assert.match(unit, /c\.atkSty\[s\] = _hitStyleCode\(u\); c\.atkWatch\[s\] = _unitWatchTicks\(u\)/);
// (A watch tower prefers units its own team does not watch: the kernel's.)
assert.match(towerRs, /m&affected!=0&&\(ty!=7\|\|\*wt\.add\(su\) as i32==own as i32\)/);
assert.match(dataStatic, /scout: \{[\s\S]*?watchDuration: \{base: 5/);
assert.match(dataStatic, /PRECOMPUTED_UNIT_STAT_KEYS = \[[^\]]*'watchDuration'/);
assert.match(dataDynamic, /watchDuration: Math\.max\(0, Number\(values\.watchDuration\) \|\| 0\)/);
assert.match(main, /watchedByTeam:/, 'team watch ownership should be covered by the lockstep digest');

console.log('PASS: watch effects are team-exclusive, replaceable, deterministic, and granted by scouts.');
