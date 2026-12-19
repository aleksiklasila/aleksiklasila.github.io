# High-population tick spikes

For settled gameplay attribution, let the scene run before starting the
profiler. This captures tick 59 so the first measured tick has a previous
tick available; recurring rally, queue and other action bursts stay enabled:

```powershell
node --max-old-space-size=8192 tests/chaos-spikes.bench.cjs --population=524288 --units=1000000 --structures=65536 --map=1024 --ticks=160 --warmup=60 --profile-start=59 --helpers=11 --dk=1 --profile --helper-profile --timeline --kernels --system-metrics --out=tests/test-runs/chaos-spikes/settled.json
node tests/chaos-spike-profile.cjs tests/test-runs/chaos-spikes/settled.json
```

Use a separate run without profiling for latency comparisons. `prepareMs`
records the world-dependent cache preparation performed after synthetic
placement, matching the production loading/import path. It does not advance
gameplay or consume orders. Early ticks are retained but are not the target
of the settled gameplay comparison.

Run performance comparisons serially, with no other builds or test runners:

```powershell
node --max-old-space-size=8192 tests/chaos-spikes.bench.cjs --population=524288 --units=1000000 --structures=65536 --map=1024 --ticks=240 --helpers=11 --dk=1 --kernels --system-metrics --out=tests/test-runs/chaos-spikes/latest.json
```

The real simulation runs on a 1024-square arena with real shared-memory helpers and WASM32. It selects a population from the actual menu, then derives the building limit and reservations from the production memory budget. The default selects 524,288 units per team, starts about one million units, and caps the requested structures at the derived limit (currently 65,536 total). `menuLimits` records the applied settings and initial/final unit slots. Historical ten-million-building overrides are removed. All army/barrack/turret types, farms, mines, worker buildings, traps and sixteen cloud portal endpoints remain represented. Every worker profession starts with at least 30,000 units total. Collector farms surround drop-off buildings; research, production/healer, construction and salvage districts supply nearby jobs. Staggered solid turret runs and alternating-owner checkerboards create choke points. Research levels span seeded R0–R10; boosts and recurring player orders exercise changing stats, construction, rally points, queues, targeted attacks and movement.

The line fixture's original capacity silently left most large armies at base. The dense generator now positions and orders the remainder too. Worker placement establishes normal exclusive reservations; oversupply exercises no-work searches. `activity.roles` distinguishes targeted, carrying, transfer-cooldown and idle workers. `work` counts successful research/collector transfers, births, completions and destroyed structures. Assignment alone does not prove useful work. Population caps are recorded alongside counts.

Initial population is approximate because of integer rounding. Deaths and normal paid production remain enabled: a large initial population is **not** a promise that the measured window remains at one million. Report `population.min/max`, births/deaths and actual work with every timing. Adaptive `dk=20` advances twenty base ticks per sample and can thin armies heavily; compare it separately from `dk=1` or `dk=4`. No units are silently replenished outside timing.

`--layout=front` adds facing barracks/healer rows with gaps, sparse turret support and cross-front rally points. Most starting reserve units travel behind the lines while paid queues feed the front; mixed workers continue behind it. Birth/death counters reveal whether production actually keeps up. This is a secondary workload; use the fully mixed layout first when optimizing.

The default run takes 240 steps and excludes its first 20 from steady-state statistics. Startup and individual early ticks remain in the output. No forced GC, memory prefaulting or machine cleanup is performed. Rendering and transport are excluded; synthetic player-input generation is outside tick timing, while processing those inputs is inside it.

The event loop yields between steps, as a simulation worker receiving successive messages does. `wallMs` includes that yield and any associated GC delay, so moving a pause between ticks does not hide it. `ms` measures input processing plus `gameTick` itself. `wall`, `steady`, `worst`, `outliers` and all raw rows are saved in JSON; the `.jsonl` sidecar is updated every step. TPS means completed simulation steps per second; `dk` records the base ticks advanced by each step.

For in-game GC and allocation work, add `--worker-post --no-census`:
`--worker-post` runs what the browser's simulation worker does around each
tick on its own heap (packed sound/effect/alert events instead of local
presentation, `simPresentTickEnd` and `_simPostResult` inside the timing, a
presentation metadata pass every 5 steps outside it); `--no-census` drops the
harness's 10-tick worker census, whose own survivors otherwise dominate the
benchmark's scavenge pauses. Run with `node --trace-gc-nvp` to see each
pause's phases and surviving bytes.

Useful options:

- `--mass-at=20 --mass-clicks=2 --mass-gap=1 --mass-followup-units=1000`
  sends a whole-selection move/rally burst, followed on the next step by a
  new destination for 1,000 surviving units only. `rows[].response` reports
  selected, applied, moved and dead counts, plus elapsed milliseconds from
  simulation receipt. Application checks the requested target; movement
  requires a changed position after application. These are end-of-tick
  observations, not sub-tick timestamps or input-to-render latency. Units
  already at the destination, blocked units and dead units need separate
  interpretation. The optional per-unit observations are outside the tick
  timer and add diagnostic overhead; use ordinary runs for acceptance TPS.
  `mass.queuedUnits`, backlog counts and unapplied rallies still track the
  larger command. This option changes follow-up clicks to one new point and
  omits building orders from those clicks.

- `--allocation-survivors` (with `--allocation-profile`) samples only objects that survived a scavenge: what scavenge pauses copy. `--live-heap` writes a `.liveheap` sampling profile of the JavaScript heap still alive at the end, attributed from before match start.
- `--restore-at=N` (diagnostic) encodes and decodes the whole state in place before step N, outside the timing, as a resync does; the restore lays unit slots out dense. At 1M starting units this did not finish in 40 minutes; 524k starting units took ~13 s.

- `--warmup=N`, `--ticks=N`, `--units=N`, `--helpers=N`, `--dk=N`, `--burst-every=N` control the workload and measurement window.
- `--structures=N` controls the dense structural target (default 250000, capped by the derived match capacity); `--worker-min=N` sets each profession's total minimum (default 30000). `--unit-level-offset=N` raises normal starting unit levels (default 8 in the dense workload). `--structures=0 --worker-min=0 --unit-level-offset=0 --dk=20` retains the older sparse structural fixture.
- `--tower-mode=js` measures scalar turret searches; `auto` uses the batched SoA/WASM SIMD kernel when available, and `verify` additionally compares every batched answer against the scalar live query. Verification timing includes both paths and is diagnostic.
- `--worker-brain=js` disables the native return-spawner brain batch for an isolated comparison. The default batches snapshot decisions on helpers and consumes numeric handles during the unit-event phase. `workerBrain` records decisions consumed, stale-target fallbacks and index/record bytes. `towerBatch.native/prepared` and sparse `stationary` rows verify that the shared preparation tier actually activated; a run that stayed on its cold/limited fallback is not a native-path speedup measurement.
- `--chunk-trace` records every kernel chunk on every thread after the warm-up and prints, by kernel, how long one holds its thread (`<out>.chunks.json`). A foreground kernel gets a helper only when that helper's background chunk ends.
- `--kernels` separates foreground kernels, occupancy phases, background waits and index construction mode.
- `--system-metrics` records process CPU, free physical memory, JS heap size and GC time overlapping each measured step.
- For GC comparisons, run `node tests/chaos-gc-summary.cjs RUN.json [RUN.json ...]`.
  It measures runtime GC events by their own timestamps and durations across
  the continuous settled window, including gaps between tick timers. Report
  pause counts, longest pauses and GC milliseconds per second. Tick overlap
  is useful for attribution when investigating an individual slow tick. The
  observer covers the benchmark's simulation isolate. Helper CPU profiles
  can show GC samples, and browser presentation and transport are separate.
- `--memory-stats` records per-tick WASM live/peak/capacity, unit slot and worker/status record counts, bound array bytes by subsystem, atlas availability and destination-field bytes. With `--system-metrics`, RSS, external and ArrayBuffer bytes are recorded too. RSS includes the harness and helper threads; it is not the WASM heap size. `SIM_HEAP_SITES=1` plus `ROWX='([..._simHeapSiteTotals].map(([site,t])=>[t.bytes-t.freedBytes,site]))'` adds allocation-site attribution outside tick timing. Use attribution separately from acceptance timing, and retain the `.json.jsonl` sidecar if an exhausted heap prevents the final JSON from being written.
- `--profile` profiles only the steady window. `--helper-profile` also saves each helper's CPU profile. `--profile-interval=5000` sets the sampling interval in microseconds (the default); use a longer interval to limit profiling overhead on large matches.
- `--profile-start=300` delays CPU profiling until step 300 to investigate late-game outliers without accumulating a whole run's profiling overhead. The analyzer selects its worst step from the captured window.
- `--profile-start=19 --warmup=20` also captures the previous tick if the first steady tick is the worst one. Profiles retain their export/function-index names so later rebuilds cannot relabel numeric V8 frames; stripped internal functions still remain numeric.
- `--timeline` records phase intervals for profile slicing with `--phase=kernel:8`, `--phase=kernel:89:0` or `--phase=simMoveRun` in the analyzer.
  Use `--phase=kernel:89:*` to combine the four occupancy passes, and
  `--stack=mv_move_occupancy` to restrict attribution to that kernel. Per-thread
  `outsideStackMs` records non-idle samples in the phase with a different stack.
- `--allocation-profile` samples JavaScript allocations during the steady window, including objects later collected, into a `.heapprofile` sidecar. Sampling stops after the final gameplay step, before report generation and optional exact hashing. Use this diagnostic separately from unprofiled timing comparisons.
- `--event-metrics` counts event codes, worker AI states/transitions, budget deferrals and fast route commits per tick. It adds per-event wrapper overhead; use it for attribution separately from acceptance timings.
- `--no-delta` and `--no-merge` compare index construction strategies; `--no-yield` deliberately stresses an uninterrupted headless loop.
- `DEFENCE_TEST_SOURCE_OVERRIDES` selects historical source/binary snapshots without replacing working files.

Prioritize p99, maximum wall time, slow-step counts and the phases inside those steps. An average improvement alone does not establish that the outliers improved. Keep runs with GC and OS stalls in the results, and repeat comparisons in both orders when assessing small changes.

Slice all captured threads around the slowest steady step and a nearby step with the same command-burst status:

```powershell
node tests/chaos-spike-profile.cjs tests/test-runs/chaos-spikes/latest.json
```

Use `--step=N` and `--reference=N` to inspect another pair. The analyzer writes a `.spike-analysis.json` sidecar and includes the immediately **previous and next tick**, with phase timings and sampled attribution for every captured thread. Always inspect that neighborhood when hunting gameplay spikes: determine which phase expands only on the slow tick, whether work spills into adjacent ticks, and whether GC or scheduling contributes. Compare against a nearby normal tick with the same action-burst status as well. Browser matches have the existing `?simtrace=1` per-tick phase trace in `window.__simTrace`.

Sampled thread times are aggregated across concurrent threads and are not elapsed tick time; use the recorded phases and process CPU metrics alongside them. Profiling every helper changes timing and memory use, so establish tail latency with an unprofiled run as well. Loading/setup happens before the timed loop; warmup statistics and individual early gameplay ticks are retained separately rather than silently discarded.

When WASM samples only show numeric function names, make a separate diagnostic binary with `node wasm/build.cjs --wasm32 --features=prof --keep-names --target-dir=target-chaos-profile --out=tests/test-runs/named-wasm32.js` and select it through `DEFENCE_TEST_SOURCE_OVERRIDES` for `src/sim/sim_wasm_bin.js`. For memory64, use `--wasm64` and override `src/sim/sim_wasm64_bin.js` instead. Keep these profiling binaries separate from production; use regular builds for final latency comparisons. `--helper-profile --timeline --kernels` captures the helper threads and phase boundaries needed for full attribution. After changing Rust, rebuild both production variants with `node wasm/build.cjs`.

Summarize sampled allocations with `node tests/chaos-allocation-profile.cjs tests/test-runs/chaos-spikes/latest.json`. Its sidecar separates simulation stacks from synthetic command generation. The simulation total retains nested benchmark wrappers for comparison with older captures. For tagged captures, use `instrumentationInSimulationMiB` and the `benchmarkInstrumentation` rows to distinguish wrapper allocations from gameplay when choosing a target. Check `sampleCount` and `largestSampleMiB` to distinguish isolated backing-store growth from repeated small allocation samples. All categories can contribute to later GC.

The serial matrix includes mixed chaos at dk=1/4/20, production fronts at dk=1/20, and the original million-unit combat checkerboard at dk=1/20:

```powershell
node tests/chaos-tps-matrix.bench.cjs --scenarios=chaos-dk1,chaos-dk20 --compare-towers --repeats=2 --ticks=140 --warmup=20 --hash --out=tests/test-runs/tower-comparison
```

Comparisons alternate order on repeated runs. `--hash` records legacy state hashes as diagnostics; `--require-match` explicitly makes matching a gate. Correct intended behavior and determinism of the retained implementation are required; historical bit identity is optional. `--reference-dir=DIR` compares saved `baseline-worker.js`, `baseline-projectile.js`, `baseline-tower.js` and `baseline-chunk.js` instead of selecting turret modes. Profiling and timing runs are separate.

Initialization-boundary validation: after a serial run, use
`node tests/init-loading-report.cjs <run.json> [<repeat.json> ...]` to replay
production's automatic initialization work-cost rule against the raw ticks.
It reports the selected first gameplay tick relative to the post-boundary
mean, tail timings and actual population/work throughput. This replay does
not include network barrier waits or rendering; multiplayer startup tests
separately exercise completion acknowledgements, worker dispatch and release.
Keep the full raw startup rows: do not silently remove the warm-up cost from
loading totals or describe this as a reduction in steady simulation cost.

Background-lane and occupancy diagnostics (2026-11-10): add `--kernels
--occ-jobs` to a chaos-spikes run to record, per tick in `row.occ`, each
occupancy phase's wall / summed job time / heaviest job (par.ctrace) and
every background-lane wait over 1 ms with the stage it was stuck on (lane,
chain `kernel x chunks`, running stage, done/total). `ACQ_EAGER=1` waits for
the acquisition chain right after its post and records per-stage helper
walls (`acqStages`): it changes the schedule, so use it only to cost the
chain, never for timing comparisons.

Rendered spike runs (2026-11-10): headed Edge only (headless starves helpers),
`HEADED=1 QUERY=simtrace=1 DUMP=tests/perf-fuzz/simtrace-dump.js node
.claude/scene_tps_probe.cjs scenes/chaos-1m-250k.gz 90 > out.txt`, then
`node tests/simtrace-spikes.cjs out.txt` (per-step totals with dk, chunk
stalls >10/20 ms, fps; each step over 1.35x its 17-step window median with
the phases that grew against its previous and next steps). Add `&simhelpers=N`
to QUERY to compare helper counts. For GC: `TRACE=trace.json
TRACE_CATS=devtools.timeline,blink.user_timing,disabled-by-default-v8.gc` and
`node tests/trace-gc-steps.cjs trace.json out.txt` (MinorGC/MajorGC time of
the simulation worker per step). A chunk taking far longer than its work (a
dead-mark or 80-unit occupancy chunk at 20-60 ms) is a descheduled thread,
not content: check helper oversubscription before optimizing that kernel.
`node tests/trace-thread-load.cjs trace.json out.txt [factor]` (same trace)
gives every traced thread's busy share of the step window (page, presentation
worker, compositor, thread pool), slow steps against normal ones: what else
ran while a step was slow. (Helpers running only wasm show no events; the GPU
process is not in the renderer trace.) Rendered runs vary a lot run to run
(one of three identical runs had p95 251 ms against 195/197): repeat a run
before comparing.

## Clouds (cloud portals)

`tests/cloud-portal.bench.cjs` is the most load the clouds can get, by itself: `--mode=units` (armies packed round their
portals, rallied near the partners across a big map; crossings a second) and `--mode=structures` (both players' building
limit in one chained group, a portal lost and rebuilt over and over; ticks until the new group size applies). The same
with `--clouds=0` is the cost without them, `--profile` the helpers' time by function. Its first numbers are in
`OPTIMIZATION_PROGRESS.md`, 2026-12-19. `checkerboard-tps.bench.cjs` takes `--clouds=4 --cross=4000`, and `--pace=50` to start
its steps a match's 50 ms apart.
