"use strict";
// A helper of the simulation worker: runs its parallel jobs (sim_parallel.js).
// (The page's state per match, utils_common.js perMatch: made once here, a match's threads end with it.)
globalThis.perMatch = make => make();
importScripts('sim_parallel.js?v=20261219-clouds');
// The Rust kernels (instantiated over the simulation's memory at init).
importScripts('sim_wasm_bin.js?v=20261219-clouds');
importScripts('sim_wasm.js?v=20261204-ui');
importScripts('sim_frame.js?v=20261218-newgame2');
// The navigation build's kernels (flow navigation, see flownav.js).
importScripts('../game/flownav.js?v=20261219-clouds');
simParallelHelperMain();
