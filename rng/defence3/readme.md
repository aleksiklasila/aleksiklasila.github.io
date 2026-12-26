# Note
* If clients cannot find games created by the host:
  * This uses peerjs, and does not have turn, etc servers -> you may need to use tailscale (or something similar, google what fits you best) if one or more players are behind nat / firewalls from the point of view of any of the other players.

# Solo scene snapshots
* Both **Export Settings** and the offline **Export Snapshot** button open choices for **Uncompressed** (editable `.json`) or **Compressed** (`.gz` for compact sharing). **Play Offline** opens **New** and **Load**; loading accepts the portable scene snapshots. Both importers detect gzip from the file contents, including `.json.gz` files. Scene import also accepts older `.jsonl` / `.jsonl.gz` files and rebuilds the scene with the current game rules.
* Includes settings, seed, terrain/areas/mines, player resources and research levels, building types/tiles/stacks/health/rally destinations, unit types/positions/levels/stacks/health/move or attack-move destinations/hold orders, and camera position. Positions use tile units. Unit-target building rallies become the target's captured position.
* These are benchmark setups, not exact saved games: the clock restarts at zero, paths and AI are recomputed, and combat targets, projectiles, effects, production queues, pending input and internal simulation caches are omitted. The source tick is informational. Simulation rule revisions do not block import; removed unit/building types produce an explicit error.
* Scene schema version 1 is a standard JSON array: a `defence3-scene` header, bounded records containing `terrain`, `areas`, `mines`, `buildings` or `units`, then an `end` record with counts. Terrain rows contain runs of `[type, owner, areaId, count]`. Building rows are `[type, owner, gx, gy, stacks, energy, underConstruction, rallyX, rallyY, autoUpgrade, buildEnabled]`. Unit rows are `[type, owner, x, y, energy, baseLevel, stacks, order, hold]`, with `order` either null or `[move|attackMove, gx, gy]`. Compression and decompression use browser streams. Export and import never assemble the entire file into one string.
* Tests: `node tests/solo-snapshot.test.cjs`; scale/file round trip: `node --max-old-space-size=4096 tests/solo-scene-scale.test.cjs` (4 million unit records by default).

# Rust/WebAssembly kernels
* The heaviest simulation kernels (separation, acquisition scan) have Rust twins compiled to WebAssembly with SIMD (`wasm/src/lib.rs`). They are embedded in the generated `src/sim/sim_wasm_bin.js`.
* Rebuild after editing the Rust code (rustup + `rustup target add wasm32-unknown-unknown` once; on Windows: `winget install --id Rustlang.Rustup -e`):
  * `node wasm/build.cjs`
* Details, rules for the Rust code, switches and tests: [wasm/README.md](wasm/README.md).
* Local testing needs cross-origin isolation (shared memory): `python serve.py`.

# Perf fuzzer (slowdowns and leaks)
* `node tests/perf-fuzz.cjs [fixture] --hours=8` plays random UI and in-game actions in real Edge against a big match and records FPS, TPS, wasm heap, JS heaps, browser/GPU memory and more; the report names what each action costs and what leaks. Usage, metrics and options: [tests/perf-fuzz/README.md](tests/perf-fuzz/README.md); working log: [PERF_FUZZ_PROGRESS.md](PERF_FUZZ_PROGRESS.md).

# Touch interface (phones, tablets)
* On by itself on touch screens; **Settings > Touch controls**, or `?mobile=1` / `?mobile=0` in the address. Code: `src/audio_visual/mobile_ui.js`, `style/mobile_ui.css`; **Settings > Touch layout**: *Like on a PC* (the default, always in landscape: the desktop's panels at their places, scaled; an edge dragged to the side of the screen puts its panel away) or *Full map* (the game fills the screen, lists open over it; it borrows the desktop page's elements and gives them back when off). Loaded only when wanted (`touchUi` in `index.html`): a PC fetches no script or style of it and has no listener or timer of it.
* Tap: select, or order the selection. Drag: move the camera. Hold and drag: box select. Double tap: all of that kind in view. Two fingers: zoom and move, also while building. The rest is listed in the help window (menu > Touch controls).
* The tiles have places of their own on a touch screen (saved apart from a PC's). A top bar button held: what it does (the mouse's Ctrl/Shift hover text).
* Like on a PC, the top bar has the time (or whose turn it is and End Turn), the touch buttons, full screen and settings; view, sound, brightness, zoom, locks and the rest are under **⋯**. The right panel is there while something is selected, or with **Units**; the left one is only its map and resources until it has a thing to tell of.
* Test of the PC-like layout, and of dragging panel edges and tiles (unless locked: the two locks under the lock button in the top bar, one for the panels, one for the bottom bar's tiles; the latter is on at first on touch screens): `node tests/layout-ui.test.cjs`
* Test: `node tests/touch-ui.test.cjs` (Edge, a phone screen and real touches; `FUZZ=120` for two minutes of random ones).

# Arena (experimental)
* **Game Mode > Arena**: each round everybody gets the same army of one random unit, at the highest level and research (energy research stays at 0, so fights are short). Its stats are shown before the round; the first to so many rounds wins.
* The army follows your cursor: mouse, finger, WASD or arrows, or a gamepad. On screen: the top bar, the whole map, and one line with every team's rounds, units left and health.
* Code: `src/game/match_arena.js`, `src/audio_visual/arena_unit.js`, `src/audio_visual/local_players.js`. Tests: `PART=arena node tests/local-players.test.cjs`, `PART=solo ...`, `node tests/multiplayer-modes.test.cjs arena given moved`.

# Local multiplayer (experimental)
* **Play > + Add Local Player**: up to 4 at one device, with AIs and invited players. Everybody sees all of the map.
* Arena: at once. A cursor each, moved with four keys (double press: faster), a gamepad (the last player's; two: the last two's; stick or cross), or a finger or the mouse, which takes the nearest one.
* **Turns** (any mode but the arena; always with local players): the world stops, everybody decides, it goes on for a while, and again. Those at one device decide one after the other, whoever is elsewhere meanwhile. **Time to Decide**, **Time to Play**, **Next Player In**. Whose turn it is, its clock and End Turn are in the top bar.
* Code: `src/game/match_turns.js`, `src/audio_visual/local_players.js`. Tests: `node tests/local-players.test.cjs`, `node tests/multiplayer-ai.test.cjs local together keyboard crowd`.
