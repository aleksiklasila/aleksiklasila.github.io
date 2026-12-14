# Rendering / LOD progress

## 2026-12-12: 3D brightness dipped at middle zoom

Symptom: in the 3D view the scene looked right close up, about 20% darker at
middle zoom, then right again far out (scene
`defence3-scene-2026-12-12T12-32-45-904Z`: 128-tile islands, Team + history,
msaa / shadows high / ao low / outline / grade / sharpen, brightness .45).

### Measurement

Headed Edge (1600x900). The sim is paused (`matchStartWaitingForReady=true`).
The camera zooms about one world point in 1.2x (or 1.1x) wheel steps. Metric:
mean Rec.709 luma of the screenshot inside the projected outline of one fixed
4x4-tile ground square, in the middle of a solid gold-mine field (tiles
78-82 x 66.5-70.5). The tool was the session scratch script `bsweep.cjs`
(`AREA=80,68.5,2 ZMAX=3`).

Mean luma by zoom (zoom 3 = closest step, about 75 px panels; below about
.25 the baked far sprites take over):

| zoom | 3 | 2.08 | 1.45 | 1.0 | .84 | .58 | .40 | .34 | .28 | .23 | .195 | .165 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| before | 145.5 | 137.5 | 127.3 | 120.7 | 127.5 | 124.6 | 123.0 | 121.6 | 124.1 | 146.6 | 156.4 | 156.9 |
| after | 150.7 | 147.6 | 145.4 | 141.4 | 143.5 | 145.4 | 149.4 | 148.0 | 140.5 | 146.6 | 156.4 | 156.9 |

On a finer 1.1x sweep after the fix, every step is between 136 and 157. The
lowest, 136, is at zoom .28, at the hand-over to the far sprites. Before the
fix, the steps ranged from 120 to 157.

### Cause

The live model tiers (close models and GPU middle models) draw each
structure's or unit's 2D picture as a textured "panel" (figure shader,
`vSurface == 4`). The panels lived in mipmapped textures (the flat sprite
atlas, column panels, top textures) uploaded with **straight alpha**. Canvas
transparent texels are rgb 0, so every mip level averaged black into the edge
texels. The shader then did `discard if a < .1; mix(dark, rgb, a)`, which put
a dark band about one screen pixel wide around every panel shape. Close up
that is a hairline. On a 10-30 px panel it is a large fraction of the panel.
The bright-pixel share of the field fell from .69 to .55 while the brightest
values (p90) did not change.

Bisect: turning off AO, the shadow map, outline, grade or MSAA left the dip
in place. Taking the panel textures off mipmaps removed most of it.

The far tier matched the close tier only by coincidence. The baked far
sprites (LOD worker, same shader) carry the same darkened panel edges, offset
by `farGrow` (far buildings grow up to 30% below 14 px).

### Fix (renderer3d.js, renderer3d-lod-worker.js)

- Panel and sprite textures are uploaded **premultiplied**. This covers
  `FlatSpriteAtlas.upload`/`warmPanels` and both `getTopTexture` uploads.
  Every sampler that reads them (figure panel and status icon, textured cube
  top and side, flat sprite batch) un-premultiplies.
- Live panels: cut at half coverage and draw the panel's own colour. What
  sits under the panel shows elsewhere, so a panel and its surroundings
  average the same at any size.
- Live panels never sample mips coarser than level 3 (a sample bias computed
  from the UV derivatives). From level 4 on (6x6 texels for a 96 px panel),
  the panel's transparent margin averages to more than half coverage. The
  panel then filled its whole quad, and the gaps between buildings went
  yellow (+12% at zoom .34-.40). The middle tier ends at about 6 px, where
  level 3 is only about 2x minified.
- Bakes keep the old compositing. The new figure uniform `uBakedPanel` is 1
  only in the LOD worker, which keeps straight-alpha uploads and
  `mix(dark, rgb, a)`. Letting the bakes use the new path made far views
  25-35% brighter, because the far look and `farGrow` were tuned against the
  darkened edges. Far sprites are therefore unchanged. Before/after at
  .23/.195/.165 is identical.

Close-up change: the dark hairline around panel edges is gone. This raises
the mean at zoom 3 by 3%.

Rejected variants (measured):

- A 4x4 ordered-dither cut. This preserves coverage, but the coarse-mip smear
  pushed coverage over the dark gaps: +15% at middle zoom.
- A plain .5 cut without the mip clamp: +11% at zoom .34-.40.
- Premultiplied textures with the old `< .1` discard and dark mix: still 10%
  dark at middle zoom.
- Any change inside the bakes: far views +25-35%.

### FPS

Same scene in headed Edge, run uncapped (`--disable-gpu-vsync
--disable-frame-rate-limit`), 2 s per zoom step, two runs each, alternating:

| zoom | 3 | 2.08 | 1.45 | 1.0 | .70 | .49 | .34 | .23 | .165 |
|---|---|---|---|---|---|---|---|---|---|
| before, run 1 | 100 | 96 | 95 | 96 | 100 | 100 | 103 | 104 | 103 |
| before, run 2 | 100 | 97 | 91 | 92 | 99 | 95 | 99 | 101 | 101 |
| after, run 1 | 100 | 96 | 96 | 97 | 100 | 100 | 103 | 103 | 102 |
| after, run 2 | 99 | 96 | 95 | 97 | 101 | 100 | 103 | 103 | 104 |

FPS is unchanged. The extra shader work is a few operations per panel
fragment: `textureSize`, two derivatives and a `log2`. With vsync capping
FPS, both versions hold 119-121 at every zoom.

### Tests

These pass:

- `tests/lod-*.test.cjs` (9 tests)
- `tests/renderer3d-*.test.cjs` (5 tests)
- `tests/flat-gpu-renderer.test.cjs`
- `tests/lod-strip-browser.cjs`: no GL errors. The LOD views' colour energy is
  within 1-3% of the full-model references.
- `tests/lod-startup-browser.cjs`

### Tilted zoom-outs over structure fields: no brightness steps (3D)

User scene `tests/defence3-scene-2026-12-13T19-00-43-976Z.json` (arena, ★ and gold
strips at the map edges), tilted camera, zooming out: bright near, darker, lighter
again, with clear steps between the tiers. Scratch tools: `tier.cjs` (POSES
"cx,cy,zoom,pitch,yaw", VARIANTS of JS, AREA = a world rect's mean luma, DSF =
device scale factor, ROOT = another tree's files) in headed Edge.

Three causes, each fixed where it starts:

- **Middle models in Full visibility were lit by the vision count.**
  `fetchStructSlot` took `min(1, vis / uSLightNorm)` with no `uSFull` case: in
  Full visibility a field away from any of your things drew 35% dark between
  the close models and the sprites. Now 1 in Full visibility, .14 for
  remembered ones, as the close models are lit.
- **The baked far pictures' small levels had their own brightness.** Each atlas
  level is drawn natively at its own size (sharp, but its own coverage): against
  level 0 the 16 px level read +5-14%, 8 px +10-26%, 4 px -32% to +25%, by model
  and view. The LOD worker (`unpack`) now scales each level's premultiplied
  mean colour and coverage to level 0's (clamped, the rest spread over the
  pixels with room in a second round; a level drawn empty gets the mean colour).
  Every level is 1.00 / 1.00 of level 0 after it (checked per level in the
  worker).
- **The sprites' edges.** 3D structure sprites were cut per pixel. They are now
  two passes in `drawFrameColumns`: the picture's core (alpha >= .8) opaque with
  depth, then its soft edges blended under it with no depth writes.
  `Defence3Renderer3D.structEdges = 'cut'` gives the old cut for comparison;
  `structCore` the core's threshold (a core of .5 read 12-19% too bright
  against the middle models, .8 matched them best; alpha to coverage and the
  cut read darker).

★ field (252,40), pitch .8, zoom 1.2 to .098: luma 123-134 all the way (before:
88-136 with the steps). Middle models and sprites forced on the same views
(zoom .4, DSF 2): .95-1.04 of each other at pitches .35-1.4.

The far "dashes" in mine fields are the mines' own gaps: close up a mine
field is ~25% dark gap per axis; far out the gaps alias at pixel phase. The
sprites' frames tile without gaps, and the dash pixels have alpha < .01 in every
sprite that covers them. Frame AA, a coarser mip bias and padding did not help or
moved the brightness: reverted. Drawing the bake panels with their coverage
(alpha to coverage in the bake, two-pass bakes, natural mips) made every tier
brighter than the reference: reverted.

Cost: blended edges against the old cut, uncapped headed Edge, the user scene
in Full visibility, three rounds each (`fpsab.cjs`): 9.89 / 9.82 ms a frame at
(128,128) zoom .1, 9.99 / 10.01 ms at the gold strip zoom .25, 9.66 / 9.65 ms at
zoom .05. No measurable cost.

### New buildings white for a moment (3D, Team visibility)

A new house showed its no-owner colour (#c8ced8, white) for a while and then
its owner's. On the page, a new building's row comes a few ticks before its
tile's owner: in a default solo match, 12 houses placed at once had tile owner
-1 for ~120 ms, some for over a second. In Team visibility (live grid) the close
models took their tint and panel owner from the tile (`renderCellValue(cell,
'owner')`), and the object built in that gap stayed cached until the house's panel
changed (construction progress, or up to 200 ticks). Team + history (the
default) never had it: its 3D grid has no cells, and the item's own owner was
used.

`renderCellItemOwner(cell)` (map.js): the item's own owner (the structure
table's, set as it is placed), else the tile's. Used for the close models' tint,
panel and stand-in keys, the far floor items, the own-items and structure lists,
the floor items' vision, and the two places Team + history copies a tile's owner
into its records (visibility_history.js). Forced check (`houseforce.cjs`: the
houses' tile owner held at -1 for 1.5 s after placing): Team, old code 12 of 12
houses #c8ced8, still white after the owner came; new code 12 of 12 blue. Full
and Team + history blue either way.

### Remaining

- A slow drift from 150 at zoom 3 to 141 at zoom 1.0. It comes from post and
  ink passes with fixed pixel widths. With AO, shadows, outline, grade,
  sharpen and ink off, the close tier is flat.
- A 136-140 notch at zoom .28-.30, where the middle models hand over to the
  far sprites.
- The farthest views are 4% brighter than close up, the same as before the
  fix.

## 2026-12-12: the closest-to-second transition (2D first, then 3D tilted)

User report: in 2D a disc of detailed models around the view's middle (a
"bloom"), detail handed over too early, and the switch was obvious: labels,
bars and darkening overlays vanished, so brightness and colour jumped. 3D
with a tilted camera showed something similar.

### Tools

- `tests/make-grid-scene.cjs`: an isolated scene of N x N of one thing in the
  middle of a flat map. It takes a building type (`--mixed=1` stacks
  1/4/16/64), `mine:energy` or `unit:<type>`. At most 32768 buildings a team,
  so 180x180 for non-floor buildings.
- Scratchpad `lodpair.cjs` (not in the repo): the same view rendered all
  detailed (budgets 1e9) and all glyph (no detail), in headed Edge. It writes
  PNGs and luma/rgb, with optional uncapped FPS. Its server serves
  `renderer.js` with the budget `const`s as `var`s, so the repo keeps
  `const`.

### Measured (luma near / glyph, same view)

| view | before | after |
|---|---|---|
| user scene base (30,112) z.8, 2D | 81.9 / 114.1 | 99.0 / 97.9 |
| user scene base z1.2, 2D | - | 114.7 / 114.8 |
| towers (73,104) z1.2, 2D | 61.2 / 84.1 | 71.2 / 72.0 |
| house grid z1.2 | 75.2 / 84.0 | 83.7 / 84.9 |
| sniper / lava / farm grids z1.2 | - | within 1 |
| unit grids (norm, tank, healer) z1.6 | 70.8 / 92.4 (norm) | 70.8 / 70.8, 53.2 / 54.1, 34.6 / 34.4 |
| 3D pitch .6, base z1.2 / z.8 | - | 77.3 / 78.6, 57.4 / 57.8 |

Uncapped FPS at base: all-detailed 97 / 93 / 89 and all-glyph 94 / 102 / 101
at z1 / .6 / .4. The default budgets give 102 / 106 / 96. These differences
are within run noise.

### Changes

- **Size:** a building's glyph is now the size of its detailed panel. The
  canonical layer's extent is 96/88 of the tile; it was 1.35, a quarter
  larger. Floor items' and mines' panels now carry `_flatWorldSize` 96/88, as
  buildings' do; they were shown 8% smaller.
- **No darkening:** puddles' black centre and the energy-bucket sprites are
  gone. So is the 0.3 black over upgrading floor items, and the
  under-construction tower's '#333' plate and 0.35 alpha. So is the 0.5 black
  over upgrading towers. State is shown by the bar, label and hammer.
- **Labels on the GPU (2D):** `renderer3d.js drawStructureLabels`. One point
  per slot reads the label column (`label`: level, effective, potential,
  researched max) and composes `simLabelText`'s text in the shader. The
  characters come from a glyph atlas in the same canvas font as
  `_getBuildingLevelTextSprite` (8 px, or 6 px when blocked), with advances
  from `measureText`. The blocked part is red. It is drawn over every
  building whatever its LOD, under the units, faded in from zoom .56 to .68.
  2D panels leave their label out (`_panelRaster2D`) and out of their
  signature. Remembered rows carry their label (`HISTORY_COLUMNS` +=
  `label`).
- **Bars on the GPU (2D):** `drawStructureBars`, with the rules of
  `drawBuildingEnergyProgressBar` and the per-type places: energy or build or
  upgrade progress, the stack bar above it, and the spawn-queue bar. It reads
  the live table's columns as texture arrays by slot (`_slotColumnsTexture`:
  maxEnergy, stackWork, stackReq, spawnTimer, spawnCooldown / stacks,
  mstacks, label / level, qlen), uploaded when the table changes. 2D panels
  draw no bars, and their signature no longer holds energy, stack or queue
  progress, so they are not re-rasterized as these move. Remembered ghosts
  show no bars.
- **One LOD per 2D view:** `_detailPickFlat`. From above every building is the
  same size, so the budget's best were those nearest the middle. Now the view
  is all detailed while the candidates fit the budget (a quarter over it if
  the view was detailed before), else none. Applies to structures and units.
  `tests/lod-visible-budget.test.cjs` is updated to this rule.
- **Units (2D):** the glyph's picture is sized from the unit's radius
  (`aRadius * 64/22`): its detailed body size. It was 1.35 times the
  estimated size, 20-30% too big. The glyph body is outlined in its owner's
  colour, as the detailed picture is; the dark outline and the owner ring are
  gone.
- GL details: 3D texture uploads from arrays need FLIP_Y and premultiply off
  and no unpack buffer. Uploads go on their own texture units: unit 0 holds
  the visibility, and an integer texture there broke the next draw.

### Remaining

- 3D: the second tier's units (baked sprites) look pale and blurry next to the
  near models, with their owner markings missing.
- 2D: glyph owner rims fade between zoom .8 and .45. Mips of 16 px and less
  come from the bare picture (`BARE_MIP_SIZE`) by design. The fade is gradual,
  not a switch.
- 2D unit health bars and labels are still in the detailed tier only.
- The label column upload is the whole column each tick, as the structure
  columns' is. A changed-slot upload would be O(changed).

## 2026-12-13: LOD switch without speckle, far colour, motion smoothness

Scene `defence3-scene-2026-12-12T12-32-45-904Z`, headed Edge 1600x900, 120 Hz
main screen, vsync on (uncapped runs are bimodal and say nothing).

### LOD switch of structures (3D)

The user saw neighbouring mines alternate between bright meshes and darker
pictures at the switch. Two per-instance mechanisms caused the alternation,
and a colour mismatch made it visible:

- **Near pick:** `_detailScore` gave a structure already in the near set +2 and
  a lower minimum size, so the near/middle edge was ragged per structure.
  3D structures now score by on-screen size without a cap and with no
  retained bonus (`_structureDetailScore`), so the cut is one depth contour.
  2D keeps its all-or-none pick.
- **Middle mesh vs picture:** a per-tile hash spread the threshold over +/-20%
  of depth (`structMidFraction` in `STRUCT_MID_GLSL` and its JS twin in
  `drawColumnModels`). Structures now use one threshold. Units keep their
  per-id spread (they move, so a contour would sweep across a crowd).
- **Colour:** baked far pictures were drawn with a straight-alpha mix toward
  dark (`uBakedPanel`), about 15-17% darker than the middle meshes. Bakes now
  draw panels as the live models do (premultiplied upload, half-coverage cut,
  coarsest mip 3). Picture vs mesh crop luma: 107.3 -> 123.0 at zoom .55
  (mesh 123.1), 98.2 -> 107.3 at .8 (mesh 106.9). The zoom sweep is unchanged
  within 1 luma down to zoom .36, and brighter (closer to the mesh) below that.
- The 4x4 ordered alpha cut for sprites under 8 px stays: it only thins
  sub-8-px sprites.

### Panel rasters in camera motion (3D)

- Tile panels (floor items, mines: `_get3DExact2DTilePanel`) now share the
  buildings' per-frame raster budget. While it is spent, the item keeps its own
  previous panel. Before, a camera's first sweep over a field of mines
  rasterized hundreds in one frame (6-15 ms).
- Bar fills in a panel's signature use 24 steps (the 2D bars are 24 world px
  wide), with full kept apart. At 96 texels it was 4 signatures for one
  picture.
- First pass over the scene, before -> after: frames over 33 ms 11 -> 5-7,
  max 66-75 -> ~50 ms. Later passes: 119 fps, p99 8.6-10 ms.
- Cold-cache passes (caches cleared, JIT warm) still have 2-10 frames over
  33 ms, max 50-58 ms. The cost is spread over structure rebuilds
  (`structureStep`, `pushSpawner`, signatures, `_pageStructCol` getters) and
  panel uploads, with no single hot spot.

### Slot textures copy only written rows

`_cmSlotTextures` copied all 13 unit columns of every slot (PBO ->
texture) each time anything was uploaded. Each unit-column `bufferSubData`
now marks its 1024-slot chunks (`_colDirty`, `S.chunkDirty`), and the copy
takes only the runs of marked rows. It copies everything after a full upload,
a new allocation, or when the columns move in the buffer. Checked by reading
back all 13 textures against the column buffer after motion: every slot
matches (about 150k values per check, 3 checks). In the copy frames, the
column-models pass went from 3.56 to 3.15 ms of GPU on average.

### Where the remaining missed frames come from

Real input (held pan keys, wheel bursts, middle-drag turns; scratch
`inputmotion.cjs`) gives 119 fps with perfectly even panning, and 6-12 frames
per 10 s over 12 ms (25 ms each, none over 33). The page's work is not the
cause: the frames around them have ~2 ms of GPU and ~1 ms of `render()`. The
Chrome trace shows the GPU process blocked 12-15 ms in
`D3DImageBacking::PresentSwapChain`: the low-latency (desynchronized)
canvas's present. With `?desync=0` the same run has 1-5 frames over 12 ms per
10 s and max 16.7 ms. The low-latency canvas is what fixed the fullscreen
latency on the 60 Hz TV (2026-10-12), so the default is unchanged. The TV was
not available to measure this trade-off there.

GPU per frame in this motion: p50 ~3.2 ms, p90 ~6 ms. Single passes
occasionally spike (`_cmStructGpu` 0.1 ms one frame, 6-8 ms the next, same
view). With `gpuStructModels=false` GPU p90 is 4.5 ms, but the missed frames
are unchanged.

The build at 62281254 is not smoother: first pass max 66.6 ms, later passes
max 41-58 ms.

### Void tiles

Tried and reverted (user: the lines did not work well): a dark violet floor with
one diagonal line a tile, and a parallax pit in 3D. Void is black again; a
look to tell it from unseen ground is still open.

### Area outlines

They were not broken in a new game. In this scene only 50 of 2016 areas are
active, because an area is active only when its buildings are all of one type,
and inactive areas draw grey at alpha 26.

### Scene without units

A scene with no units (a mines-only test grid) drew nothing. The presentation
failed to start ("simPresentationBind: Cannot read properties of null (reading
'heap')", then every tick in `simPresentTickEnd`). The solo restore reserved
the population's unit slots only when the scene had units
(`utils_solo_snapshot.js`), so no unit columns were made. It now reserves them
always, as a new match does (`main.js`: `simUnitStateReserve(n, population)`).
The scene loads without errors and draws.

## 2026-12-13 (later): first sweeps without spikes, low latency only in fullscreen

### First sight of a region

Profiled the first camera sweep over the scene (motion.cjs rep 0, sampling
CPU profile; frames2.cjs per task):

- **Stand-in tops made in the frame:** while the 6-a-frame panel budget is
  spent, a structure without a panel shows its type's plain top, and those
  were drawn at first sight (building emblems in canvas text, 5-8 ms of a
  40-60 ms frame). `_prewarm3DStandIns` makes them all with the other match
  prewarms (towers by type, spawners, barracks by unit type, floor items, the
  workshop signs; the match's teams) and keeps them out of eviction
  (`panel._keep`, cleared when a pooled canvas is reused). Floor items now take
  the plain stand-in too (they took a status one, made per status).
- **Waiting structures rebuilt every frame:** a structure shown with its
  stand-in was rebuilt each frame (signature, object, stand-in) until the budget
  reached it: hundreds a frame for a second. While the budget is spent its
  object is reused as it is (`_reuseStatic3DObject` `waiting`; still drawn per
  frame, not put in the static layer).
- **Signature twice:** a structure's panel signature (~30 column reads) once a
  frame for structures (`entity._r3dSig.frame`), not again for its cache entry.
  Units are not memoized: the ticks ask for theirs between frames.
- **View sweep at match start** (`_maybeViewSweep`): under the loading overlay,
  the camera visits the map's structures (views at zoom >= 1.2, densest
  first), one view a frame, for up to 2.5 s of its own frames' time (the other
  prewarms share the first frames). The camera is set for that frame only. The
  overlay's hide waits for it (`viewSweepBusy`), for new matches and scene
  imports alike. This scene: 27 views in 1.7 s.

First pass over the scene (3D, vsync, 120 Hz), before -> after these:
max 83 -> 33 ms, frames over 33 ms 13 -> 2, p99 33 -> 17 ms, longest page
task 58 -> 17.5 ms. Later passes: max 17-25 ms, none over 33.

### Low latency in fullscreen only

On the TV (real fullscreen, `.claude/real_fullscreen_probe.cjs` with
`POS=-200,-1100`; the TV is at (-523,-1440) in these coordinates now),
10000-160 fixture, 20-25 s in fullscreen:

| canvas | frames/s | gaps > 12 ms /s | input to presented p50 / p90 |
| --- | --- | --- | --- |
| plain WebGL (`?desync=0` then) | 60 after 5.5 s | 60 | 64 / 72 |
| low-latency WebGL (the old default) | 120 | 0.2 | 40 / 40 |
| plain WebGL + fullscreen copy (now) | 120 | 0.1 | 32 / 32 |

Windowed on the 120 Hz screen, real input in the scene (inputmotion.cjs,
12 s): the low-latency WebGL canvas 8-9 frames over 12 ms (25 ms each); plain
1 or 0 (max 16.6 ms). Its present blocks the GPU process now and then there.

Now: the WebGL context is plain (`?desync=1` for the old one). In fullscreen
(`document.fullscreenElement` or `display-mode: fullscreen`, not the window's
size), each frame is copied into a low-latency 2D canvas over it, the WebGL
canvas hidden (`_lowLatencyCopyFrame`, `?lowcopy=0` off). The FPS readout's
hover says which. Making a new context on the switch instead was measured at
~1 s (a 0.4 s shader compile, the 2D renderer drawing meanwhile).

### Structures' middle models: changed rows only (Team + history)

The struct pass was 6-8 ms of GPU in about one frame a tick. Three causes, all in
a remembered (Team + history) frame:

- `_cmStructGpu` made its groups again (every slot's style, 12 group buffers)
  at each new `structMver`, about a tick. Now kept when every slot holds the
  same kind, type, unit type, owner and tile (`_cmStructSameMembers`): 0
  rebuilds in 12 s of motion.
- `historyStructureFrame` copied every row of each new page table and started a
  new upload stream, so the GPU took all columns whole. Now the page keeps the
  last 8 tables' changed-slot lists (`sim_frame_world.js
  pageStructChangesSince`); a new table without membership changes copies only
  those rows (ghosts keep theirs), and the turrets' angles when they turned.
  Unknown links, full applies or membership changes take the whole copy as
  before. `tests/history-columns-model.test.cjs` now runs half its matches
  with lists, two tables between passes and lost links (403 tables by their
  rows; a broken copy fails it).
- `_cmStructTextures` copied all 9 column textures; now the rows of changed
  1024-slot chunks (`_colDirty`), as the units' slot textures.

User scene, 3D, 12 s of motion: struct bytes 33.6 -> 12.5 MB, struct pass in
upload frames p50 2.0 -> 0.32 ms; buffer and textures read back equal to the
frame (6246 slots, every column). The p90 of ~6 ms left shows in every pass
alike (background 0.16 / 6.9 max, present 0.30 / 6.1), with 120 fps held:
the GPU shared with composition, not the pass.

### Label and bar columns by changed rows (2D GPU view)

The level labels' column and the structure bars' ten columns went up whole
with each new table. Now `_tableRowRuns` uploads the 256-slot rows of the slots
the tables between changed (the same page list), whole on an unknown link,
growth, or a remembered frame's labels (changed in place). User scene, 2D,
12 s: bars ~95 KB a table (45 % of whole: spawn timers change most rows),
labels 11 of 25 KB; both textures read back equal to their table in Team +
history and Full visibility.

### Middle-zoom units (3D)

What the "pale, blurry units" were, measured in one page task (both pictures
of the same frame: `unitMidPx` 1 = every unit a middle mesh, 1e6 = every unit a
picture; mean HSV saturation and edge energy of the middle 500x300):

| view | mesh sat / edges | picture sat / edges |
|---|---|---|
| z .8, pitch 1.1 | 142 / 58 | 129 / 52 |
| z .8, pitch .75 | 140 / 58 | 132 / 50 |
| z .55, pitch .9 | 116 / 60 | 109 / 55 |
| z 1.6, pitch .8 | 188 / 66 | 183 / 55 |
| z 2.4, pitch 1.1 | 177 / 63 | 175 / 61 |

Close up the colours agree: the bake is right; at 12-16 px the picture's
filtering mixes the owner's top into the blue sides. Changes:

- Units chose mesh or picture each by its own threshold (10-15 px by id): a band
  where neighbours of one size were sharp meshes and soft pictures by turns (the
  salt-and-pepper look next to the structures' one contour). Now one threshold,
  12 px (`Defence3Renderer3D.unitMidPx`), in both unit paths.
- A unit picture's four baked views are blended only in the middle third
  between two (`viewSharpen` 3; 1 = even): edges +1..3, no pop while turning.
  Structures keep the even blend (one view each drew sectors in fields).
- Tried: one view only (edges 53, sat +2), the footprint's mean axis for the
  mip (no change), mip bias -.5 (+1..2): the rest is the 32 px bake and the
  view interpolation. `spriteMipMean` / `spriteMipBias` stay as knobs (0).

Motion, user scene, headed Edge: 3D 0 frames over 12 ms in two reps (max 8.9
ms), 2D 1 and 0.

### 2D unit health bars for every unit

Only units drawn in detail had bars, in their panels: none at all in Team +
history (the 2D view has no detailed units there; the user scene: 2702 damaged
units, no bar at any zoom), and a damaged unit's panel was rastered again at
each change of its health. Now `drawUnitBars` (renderer3d.js) draws every
unit's bar on the GPU in the 2D view, one point a slot from the units' column
buffer (things/unit.js's bar: 2r + 4 wide, 2 high, 7 above the body, dark red
under green; faded in from zoom .42 as the buildings' bars; none under an 8 px
body, which may be hidden under its claim cell's holder). The 2D panel leaves
the bar out (`_panelRaster2D`) and its key no longer holds the health (3D
panels keep both). `maxEnergy` is the units' 17th change-marked column
(presentation_worker.js DIRTY_COLS, pres_fill.rs DIRTY_N, a metadata column),
uploaded by changed blocks; `tests/column-dirty-upload.test.cjs` checks it on
the GPU bit for bit, `structure-render-hotspots` the 2D key.

Motion (this session's display ran at ~100 Hz, a blank page 97 fps): 2D 103
fps, 0 frames over 12 ms in two reps; 3D 1 and 0.

### First draws at load: programs and their ANGLE variants

A 2-minute perf fuzz on the user scene flagged `scn.holdBigSelection`: frames of
180 and 140 ms at the first zoom in of 2D (past a zoom of .42). A page profile:
the structure bars', unit bars' and labels' programs linked in that frame
(51 + 76 + 41 ms); they now link in `prewarmPrograms` while the match loads.
Frames of 80-95 ms were left, the page idle in them: a trace showed D3DCompile
in the GPU process at their first draw (60, 29, 93 ms). ANGLE on D3D11 builds a
program's vertex shader again for its real attribute formats (the columns'
integer owner / flags / id / alive). Only a real draw warms that, and the load
sweep (`_maybeViewSweep`) drew in the match's own dimension only: a match
loaded in 3D had never drawn a 2D frame. Its first two views (the densest) are
now drawn in the other dimension (the mode restored with the camera after the
frame; the last views in the match's own, so its panels are as it draws them).
Wrapping `linkProgram` / `getProgramParameter` through a 2D and 3D play run:
no program linked in play; traced: no D3DCompile in play.

### Camera slide without garbage

Promoted garbage on the page (sampling heap profile, objects that outlived the
scavenges): 46.7 MB in 20 s of panning, half of it the camera slide built after
every drawn frame (26 matrix strings per layer, two animations, ~400 small
arrays from the warp math and the reach search). A full GC every ~8 s (10-13 ms)
and, now and then, the memory reducer's (~50 ms + a 25 ms Blink epilogue: a
50 ms frame). The warp math now writes scratch arrays (`_cameraSlideWarpInto`,
`_m3invInto`, `cameraPanTravel(..., out)` without a closure), and a slide with
the same warps as the one on screen keeps its animations, only their start time
moved: a steady pan's camera move cancels out of base · shift · base⁻¹. That is
80 % of slides in 2D and 3D. Checked against HEAD's builder on 400 random
2D / 3D frames: rebuilt keyframes within 2e-9 px, kept ones within 0.021 px.
After: 7.4 MB promoted in the same 20 s, full GCs every 12-14 s, pan regularity
unchanged (panOff25 0).

### Bottom bar: first menus painted while the match loads

Fuzz `bar.menus` (seed 91731): a 242 ms frame at a first bottom-bar menu, no long
task. Reproduced with real input (right click a tile: its type selected; click:
its menu; Escape): 194 ms at the first menu, 175 ms at its close, 59-78 ms at the
first type selected. A trace: `RendererRasterWorker` flushes of 165-205 ms in
the GPU process over Dawn worker tasks, i.e. Skia Graphite compiling the raster
pipelines of what the menu first paints (kept in the GPU disk cache after: once
a browser profile, but every time in a fresh one). The selection prewarm
(renderer.js `_maybePrewarmSelection`, under the load overlay, which is
translucent: what is under it is rastered) now goes on with the bar as a player
uses it: each category's first owned thing (bottom_bar.js
`bottomBarPrewarmTargets`) selected and its menu opened, held 8 frames and until
the info pack answered, then cleared and closed. After: the shrine's 194 / 175 ms
frames gone, a barrack's first menu 50-67 ms (still a Dawn compile: not the
canvases, not the menu host, not the panels' clocks; likely the real input's
hover / press states). The overlay hides 1.4 s later (25.2 s from the restore).

### What starts the page's full GCs

Tools (scratchpad, headed Edge, the user's scene): `gcidle.cjs` (a pan, traced),
`gcscan.cjs` (each full GC of the page in a large trace), `limits.cjs` (V8's
limit records: Blink's allocation speed `embedder_mutator_speed`, V8's
old-generation speed), `blinkrate.cjs` (Blink's used heap polled with CDP
`Runtime.getHeapUsage`, its growth a window, while page functions are stubbed one
after another: a subsystem's Blink allocation in seconds), `reducecost.cjs`,
`compactexp.cjs`, `domcensus.cjs`, `apicount*.cjs`, `glviews.cjs`.

- The regular full GCs (every 12-14 s, 10-12 ms) start at "approaching global
  allocation limit": V8 old generation ~45 MB, Blink ~44 MB, external ~220 MB,
  ~35 MB of room. Old-generation promotion was only ~0.35 MB/s; Blink allocated
  2.2-3.8 MB/s. Not buffers (KBs a second arrive; shared buffers are not counted),
  not typed arrays made on the page (2 KB/s).
- The memory reducer's GC (45-55 ms, twice in 3 min) is mostly Blink's:
  `CppGC.AtomicCompact` 27 ms (compacting its vector / hash-table arenas) and a
  10 ms epilogue. Compaction grows with live layout data: the info panel's 68
  hidden sections keep their layout (`content-visibility: hidden`, what makes
  select-all show 71 sections at once); with them `display: none` it is 9-10 ms
  instead of 18-25. Kept: instant panels are the rule. 24k DOM nodes alone are
  ~25 ms of an atomic GC (synthetic page); the page has 23.8k (info panel 11.3k,
  research popup 9.6k).
- Changes:
  - Stat entries (data_dynamic.js `_flatThingStatEntry`): each schema's entries
    begin with a property of their own (`_flatSchemaN`, not enumerable). All
    schemas began `_flatStats, _flatLevel, attack...` with other getters, so V8
    turned every schema but the first to dictionary mode: an accessor pair per
    property, 234k on the page. After: 0 (`node --allow-natives-syntax`:
    entries fast-mode; keys / spread unchanged). Page heap 765 → 708 MB of
    snapshot, 1.73M → 1.50M nodes.
  - Plotly (4.5 MB script, 6.6 MB of live heap, the game-over graph's only user):
    loaded at the graph's first draw (hud.js `_plotlyReady`), not with the page.
  - Presentation frames carry the string table only after it changed, a bind or
    the page's ask (`stringsWant` after a reset), with its length `strN` always;
    the page takes it as a frame arrives (sim_client.js `_simClientApplyStrings`):
    108 → 18 strings a frame, the biggest promoted-garbage site.
  - HUD (hud.js): the resource lines rebuilt only when tick, values, rates or
    the drain shown changed (strings and colours were made every frame); their
    value and rate written into kept spans (innerHTML of changed cells was ~40
    parses a second); population / buildings lines and the research label
    (bottom_bar.js) into kept text nodes.
  - Control-group bar (audio.js): group sizes compared in a typed array (a key
    string each frame), titles and classes written only on change (62 unchanged
    title writes and ~2000 classList calls a second).
  - Bottom-bar tiles `contain: size layout`: a rate change lays out its tile,
    not the grid.
  - Array uniforms set per draw by value (renderer3d.js `uniformFvCached`: the
    view matrix to each of ~64 structure groups a frame): 14.4k → 1.2k
    `uniformMatrix4fv` a second, 6.8k → 0.2k `uniform3fv`. Not Blink's garbage
    after all (no change in its rate), but ~20k binding calls a second less.
  - GPU timer queries pooled (one created and deleted a frame).
- After: full GCs every ~17 s (60 → 77 → 95 → 111 → 128 → 145 s), Blink 1.7-2.5
  MB/s, promotion ~0.25 MB/s; in 3 min of panning one long frame (the load's
  reducer GC) instead of 2-3 of 38-50 ms.

### Far fields of structures as bright as near (3D)

Scratch `bsweep.cjs` (AREA=80,68.5,2: a gold-mine field), 1.1x / 1.25x zoom
steps. The field's luma held 142-151 from zoom 3 to .32, then rose to 171,
200 and 210 at .256 / .205 / .165: far out each mine's sprite covered its whole
tile, the field a solid yellow disc (the ★ fields light grey), where the
middle models show the dark ground between the mines. The two tiers on the same
view (the hand-over moved with `midModelPx`) agreed at 8-12 px sprites and
parted below: the small-sprite rules covered sub-pixel gaps:

- far growth (`uFarGrow`, up to +30% below 14 px), tuned while the baked far
  pictures had dark panel edges; those went with the premultiplied bakes;
- the union of the four blended views' silhouettes below 16 px (a square mine
  and its 45° view: a star over the gaps);
- the alpha cut moving from the ordered 4x4 dither to a plain cut at a half from
  4 to 8 px: the blurred alpha in a gap was over a half.

With all three off for 3D structures (units keep them: wedges between their
views, shimmer of moving dithered sprites; units never grew in 3D) the field is
149.6 / 148.5 / 147.1 / 145.6 / 143.1 / 142.8 / 144.0 / 145.5 / 148.4 / 149.5 /
149.7 / 152.3 / 150.3 / 160.7 from zoom 3 to .165, and the whole frame matches
the middle models forced on the same far views within 0.5 luma (26.4 / 26.9 at
.205, 17.6 / 18.1 at .165). 2D keeps its growth. Tried and dropped: the bakes'
panel margins as sample coverage (alpha to coverage in the LOD worker): no
change. The dead straight-alpha bake branch (`uBakedPanel`, never set) removed.

### First 3D view in play: structure groups in wasm, unit slot rows

Found by the perf fuzz (chaos-300k-32k, `--actions=view.lowOrbit,cam.zoomLimits
--seed=5153`): the first switch to 3D in play (from 2D x1, then zoom limits and a
low orbit) was a 98 ms frame with an 89-114 ms long task. Later switches were ~20 ms
frames. Repro: `firstuse*.cjs` (scratch): 2D x1, wheel out and in, the switch to 3D,
a tilt, with a CPU profile and a long-task observer. Three costs in that frame:

- The structure groups (`_cmStructGpu`): each style's structures in chunk order,
  made again whenever structures come or go. At 53k structure slots the JS loop was
  27-34 ms cold and 3-5 ms after a few runs. Warming it at match load did not hold:
  the load-time frame is a plain ArrayBuffer table and the in-play one a shared heap
  table, so the compiled code deoptimized (16-69 ms). A run 13 s later was cold again
  (6.8 ms one run, 62.8 ms the next).
  Now a kernel, `wasm/src/sgr.rs` (`k_struct_groups`, `k_struct_same`), in the
  simulation's module on the page. It runs over the simulation's memory with its own
  stack and block: `sim_presentation.js simStructGroupsPayload`, laid out by
  `renderer3d.js structKernelLayout`. The block is asked for at match start, and the
  3D view prewarm waits for it. The page copies the six columns it needs
  (kind, type, utype, owner, gx, gy; ~0.2 ms) and gets back:
  - each group's slots and runs;
  - the chunk corners;
  - the eligible bits;
  - the towers that can sink.

  The last regroup's columns are the members, so the "same structures, new revision"
  check (each tick in Team + history) is one SIMD compare. It replaced a JS loop over
  every slot. Costs at 53k slots:
  - regroup: 2.6-4.7 ms in play (16-20 ms the first time at load, which includes
    making the groups);
  - copy plus same check: 0.1-0.6 ms.

  Until the kernel answers, structures' middle models are off; that happens only
  under the load overlay. `tests/struct-groups-kernel.test.cjs` checks the kernel
  against the old algorithm on random tables: groups, runs, chunks, owners, eligible
  bits, sinking towers, same members.
- Unit render slots (`renderer.js _uSlot`, the near units' cached records): typed
  arrays of 259 bytes a slot, indexed by unit slot and grown by doubling to the
  highest slot seen. In the first 3D frame of a 300k-unit match that was ~250 MB of
  copies (`_uSlotGrow` 22.7 ms) and a 33 ms GC after it. Now a slot → row index
  (4 bytes a slot, sized to the frame's unit table), with rows only for units drawn
  this way. The JS arrays of kinds and panels are dense too.
- Also fixed: the structure groups' GL buffers were not deleted when the frame
  columns were disposed (`disposeFrameColumns`).

After the change: the same first use is a 29 ms frame with no long task (perf fuzz:
0 flagged, 0 page errors). In the probe the longest busy stretch is 35-41 ms, spread
over frames. Middle-model brightness is unchanged (the zoom-3 → .165 mine-field
sweep within noise).

### Popups' first opens painted while the match loads

`popfirst.cjs` (scratch): each popup opener clicked with real input, Escape, twice
over, max rAF frame per open and close. First opens in a fresh profile:
- **Jukebox:** 210-293 ms (one run with a 65 ms task), 19-39 ms after. Without its
  YouTube iframe: 48 ms. So it is the iframe's first time on screen, in the GPU
  process.
- **Settings:** 86-89 ms, no task (raster).
- **Minimap fold:** ~80 ms the first time either way (the side's new layout).

Showing the jukebox dialog once beforehand fixes its cost if what is shown is
painted. At 1% opacity or under an opaque cover it counts: 50 ms after. At opacity 0
it is skipped: 97 ms. So the selection prewarm (`_maybePrewarmSelection`) has a
stage after the bar's (`_popupPrewarmSteps`):
- the settings popup, each tab 8 frames;
- the minimap folded and unfolded, by its own button;
- the jukebox dialog by `showModal`, 30 frames.

The popups are shown at 1% (`style.css .ui-prewarm`, backdrop too) under the 86%
load overlay, then closed. After, first opens: jukebox 38-58 ms, settings 11-20 ms,
minimap 11 ms. Perf fuzz `ui.settings,ui.popups` on the user's scene: first uses
25-33 ms, 0 flagged. Open: one unrepeated 1070 ms frame after a settings tab click
(no task). Edge's frame rate went from 102 to 120 right after it, likely the window
moving to the 120 Hz display. The popup leak check shows +260 MB private memory over
12 rounds, with nothing in the page heap or DOM (likely the YouTube frame's process).

### White discs among animated units in 3D (a shader index rounding)

In 3D at middle zoom (about .5-.65 on a 120 x 120 grid of units), some units drew
as round white discs: their flat 2D picture. The discs formed diagonal stripes,
moved with the animation and the camera, and showed only where units animate (the
nearer, bigger ones). Skipping draws one at a time put them in the unit sprite
pass. A temporary shader tint showed they took the "view not baked" fallback
(`min(meta.w) < .5` -> the canonical picture) while animated, with indices in
range. Every view was baked, and the GPU meta texture matched the CPU copy.
Cause: `ivec2(mod(i, grid), floor(i / grid))` in floats. ANGLE (D3D) computes
`i / grid` as `i * rcp(grid)`, which can land a hair under a whole row at
`i = grid * k` (grid 188 for the animation meta). The row then came out one
short, the column 188, and `texelFetch` past the texture edge returned 0: a
view "not baked".

Fix: `metaCell(index, grid)` in integers (`i % g`, `i / g`) for every meta fetch
(canonical, static and animated). `sampleView`'s code to cell size / block / atlas
origin is now in integers too (the same float pattern, `(layer - 1) / 3`). After:
no discs (white pixels at .55: ~4000 -> ~1150, the units' own tops). The user
scene's brightness sweep is unchanged within noise; the unit grid's full frame at
.63 is 62.4 -> 61.6. Renderer tests pass.

Also (2026-12-13):
- The steady 3D far view of chaos-300k-32k: p50 9.5 ms, p95 10.3 ms, max 20.8
  ms over 10 s. The 558-606 ms frames seen with a CPU profile were the
  profiler's own start (gone without it).
- The bottom bar's prewarm now opens one menu of every category, owned or
  not: the counts come with the info pack's first summary, often after it
  ran, and only the shrine's opened. A barrack's and a tower's first menus
  were 48 ms. After: one 58 ms frame left at a barrack's first menu (Graphite
  pipelines this surface still compiles in play), the rest under 40 ms.

### Structure frames as the units' (close 3D zoom in large scenes)

Workload: chaos-300k-32k (300k units, 52,768 structures), 3D at zoom 24 with
pans, 120 Hz, headed Edge (steady.cjs NOPROF). Before: ~97 FPS, p95 16.7 ms,
~16% of frames over 12 ms. Frames that applied a new tick were slow 34% of the
time (110/319), others 6%. The page's tick-frame JS was ~9-10 ms against ~3 ms.

Found: the structure table went to the page as a new shared buffer each tick,
copied whole by JS (copyTableRows), and the renderer uploaded every structure
column whole each tick (~2 MB, `_columnStoreUpload` ~1.9 ms of a tick frame), then
copied every row into the column textures (`_cmStructTextures`, ~0.7 ms). Only
~25 rows of the drawn columns change a tick. The change list (the slog ring from
k_pslot_changes) was not exact either: some changes listed a table early, some
energy / flags writes not at all.

Done (structures now take the units' path, as the user asked: "structures are
effectively stationary units"):
- Presentation worker: `structFrame` / `acquireStructs`
  (presentation_worker.js). Structure frames are regions of the worker's wasm
  memory (pmAlloc, returned by region id like unit frames, three held at most).
  The region that was built last is preferred, so it needs only the changed
  blocks.
- Kernel `k_pres_structs` (pres_fill.rs). It reads the simulation's table in
  place (memory 1) and compares it with the last frame by 8-byte loads. Each
  column's 256-row blocks that differ get the frame's seq. Rows that differ are
  listed exactly. Only blocks newer than the region's own frame are copied in.
  Stamps go after the table in the frame. The `order` column (a list of live
  slots, not rows) is copied and stamped but never listed.
- Build: a `pres_sim_i64` stand-in in wasm/build.cjs (`--pres`, seven loads now).
  A v128 stand-in did not work: the Rust ABI returned it through a pointer, which
  the text rewrite broke.
- Page: pageApplyStructures makes `F.dirty` from the stamps and returns the
  table by region id. The renderer uses `_columnStoreUploadChanged` for live
  structures too. `_cmStructTextures` copies only rows of written chunks (no
  longer every row on each new frame).
- The page's change list is now the kernel's exact list. The presentation
  worker's slog reader (structLogRead) was removed. The simulation still writes
  the slog ring (k_pslot_changes); nothing reads it now (left to remove).
- k_meta_structs (nfs.rs) wrote `orderTick = currentTick - 1` on every row it
  rewrote, and a metadata cycle rewrites them all. Now it writes it only when the
  row's serial or rally (x, y, target, rally flag) changed. Its only reader is
  the pending rally markers (renderer.js _pendingOrderTarget), and rally orders
  write theirs at once (_simPresentRallyCells). Change lists went ~8.4k -> ~540
  rows a table (max 52k -> 3.6k). Most of the rest are real changes: tower
  cooldowns (~930 a tick), angles, energy.
- Tests: new tests/struct-frame-upload.test.cjs. Over 400 random ticks (rows
  changed in every column type, rows added and dropped, a bigger table, order
  rewrites, frames held and released) it checks: frames equal the table byte for
  byte, change lists are exact, and the GPU buffer equals the drawn frame;
  uploads are 9% of whole columns. meta-structs-kernel's reference follows the
  new orderTick rule. Passing: presentation-worker, presentation-delta,
  presentation-helpers, history-structure-columns, snapshot-pooled-structure,
  structure-render-hotspots, column-dirty-upload, struct-groups-kernel,
  meta-structs-kernel.

Measured after (same view): page JS frames over 8 ms 159 -> 70 of ~1000, JS
p90 9.1 -> 7.2 ms; `_columnStoreUpload` 1.87 -> ~1.5 ms (units' near uploads
are most of what is left); `_cmStructTextures` 0.72 -> 0.37 ms;
pageApplyStructures ~0.7 ms. Displayed slow frames (over 12 ms) did not change:
117-144 of ~820 in 8 s, run to run. One run had 4, which looks like variance.

What did not help (measured, reverted or left as is):
- Skipping all structure uploads (an upper bound) left frame drops unchanged.
- `Defence3Renderer3D.nearColumnUploads = false` (units' per-frame near
  uploads, ~160 calls / 105 kB a frame while panning): no difference.
- Turning off the GPU timer queries (renderer3d.js gpuTimerBegin, ~8 query
  calls a frame): no difference.
- Earlier this session: turning off GPU passes, skipping redundant uniform /
  bind calls (~70% of them), upload gap sizes 2-64 kB: no difference.
- A busy-wait of 2 ms a frame costs little, 4 ms a lot. The main thread has
  ~2-4 ms of headroom. Slow frames sit on tick frames, but less JS there did
  not reduce them.

Where it stands: at this zoom the GPU process is the limit. CrGpuMain is busy
~97% of the time: CommandBufferService:PutChanged 50% (ANGLE executing the
WebGL commands), Present 18%, SwapBuffers 11%. A frame has ~2,200 GL calls
(725 uniform1f, 319 uniform1i, 271 activeTexture, 233 bindTexture, ~36
instanced draws, ~84 bufferSubData, ~55-72 texSubImage2D from the units' slot
textures `_cmSlotTextures`). The user scene (small) stays smooth at every zoom
(0-1 slow frames of ~960); real games may be much bigger, so the large scene is
the target.

### Remaining

- Close 3D zoom in large scenes (above): find what PutChanged spends its time
  on. Next steps:
  - Read `gpuFrameMs` at zooms 24 / 6 / 1 (the GPU's own time) to tell the GPU
    hardware from ANGLE's command processing / waits.
  - Count draws and state changes per pass (drawColumnModels, _cmStructGpu,
    _cmDrawSlotGroups) and fold the uniforms into uniform buffers or textures.
  - Batch `_cmSlotTextures`' per-column texSubImage2D runs.
  - `drawFrameColumns` re-specifies the 1x1 visibility texture every frame
    (texImage2D) in full visibility: `columnVisibilityWidth` is never set
    there. Cheap; fix it.
  - The detail masks' bufferData (reallocation, ~70 kB at times): bufferSubData
    into a buffer of the table's capacity.
- Tick-frame JS left: units' `_columnStoreUploadNear` (~1.2 ms on tick frames),
  `_simClientUpdateStableSlots` (~0.8 ms), `_cmStructGpu` (~1.65 vs 0.7 ms),
  `_minimapStaticFromTable` (~0.7 ms), pageGonePutMany / pageUnitsFreeze.
- Remove the simulation's slog ring (k_pslot_changes' ring and cur writes,
  `_simStructLog*` in sim_presentation.js): nothing reads it since the
  structure frames.

- Void: a look that tells it from unseen ground (lines reverted).
- Unit pictures: drawn below 12 px only (meshes from there); forced above it they
  are softer than meshes (the 32 px bake). A 64 px bake would take the atlas from
  ~733 MB (3 colours) to ~2.3 GB of GPU memory: not done.
- At the farthest zoom (.165) a mine field is still ~8% brighter than near
  (the middle models forced there: +12%): sub-pixel gaps of both tiers.
- Gold field, steep camera (pitch 1.25), zoom .3-.45: the sprites read ~4-8%
  brighter than the middle models at 4x resolution (156-160 vs 150-151; equal
  by .28). A core of .95 / .995 did not change it. Far unit sprites: the level
  normalization applies to them too, the frizz not measured on its own.
- 2D: the same field is 170-172 down to zoom .8, 175-180 to .26, 205-218 at
  the farthest steps (a tile ~2.7 px: the 3 px minimum sprite, blended blurred
  edges over each other; growth ~10 of it). The 2D growth is a deliberate look
  (fields not falling apart into dots): left as is.
- The memory reducer's GC: ~45-55 ms when it compacts (Blink's arenas, see
  above). 2026-12-13, user scene, 2D with pans: 4 major GCs in 120 s (93 ms in
  all). The two reducer ones (45.5, 28.1 ms) come in the first ~20 s of play,
  shrinking the heap after the load; later ones are 8-11 ms. Blink still allocates ~2 MB/s with no UI shown; V8's young generation
  ~10 MB/s, two thirds in renderer3d's render (`blinkrate.cjs`: stub it).
- The main thread waits ~1.5 ms a frame in Commit for the compositor thread (busy
  cores: the helpers), with or without UI.
- First-use GPU raster pipelines (Graphite) of UI surfaces not yet warmed: a
  barrack's first menu 50-67 ms in a fresh browser profile; the bottom bar's
  first use in the fuzz 98 ms (popups, settings and the minimap are warmed now).

## 2026-12-14: far fields of structures without moire (3D)

User report: far out (whole map, mines and grey fields) the 3D view showed
lines and arcs across fields of structures that moved with the camera (W/S);
close and middle zoom fine, 2D stable. Scene
`tests/defence3-scene-2026-12-13T23-00-58-884Z.gz` (untracked).

### Measurement

Scratch `moire.cjs` (session scratchpad): loads the scene in headed Edge
1600x900, freezes it (`?simauto=0` and `matchInitializationCanRunTick`
stubbed false: `matchStartWaitingForReady` does not stop a solo match, the
worker's autopilot takes the ticks; `gameOver = true` shows the match end),
full visibility, then per zoom (and optional camera steps) the luma inside a
field's projected disc (70% radius): mean, the SD of BxB block means (moire
bands), and across camera steps the SD of the mean (pumping). Variants run in
one load (`VARIANTS`), alternated to see run noise; frozen runs repeat to the
decimal.

### Cause

From ~6 CSS px a tile down, 3D structures are sprites (meshes above,
`STRUCT_MID_PX`). The gaps between far mines are a fraction of a pixel. Each
pixel showed the ground or not by where its centre fell (the opaque core cut
at .8 plus two half-covered edges blended "over" each other), and that phase
beats across a regular field: dark specks in lines and arcs that swept as the
camera moved. The middle meshes forced far (MSAA 4x) alias the same way. 2D
grows its far sprites, so its fields are solid (and brighter than near).

### Change (renderer3d.js column program)

A 3D structure sprite fills its own tile: a pixel whose centre's ground point
(one per-frame screen-to-ground homography, `uGroundH`,
`groundHomography`) lies on its tile is its own, opaque. A field's tiles
partition the screen: no overlap and no gap. Over its own pixels:

- **Solid** (full at the mesh switch, `fieldFill` .x-.y = 6-9 CSS px a tile):
  its picture's colour, with the seams drawn analytically. The body is a square
  of side sqrt(aTile) centred in the tile, the field taken as periodic. Each
  axis is box filtered over the pixel's ground footprint (screen derivatives),
  so a seam wider than a pixel stays sharp and a narrower one fades to its share
  (fully below ~.25 px). aTile is the tile's average coverage: each view's
  picture averaged over its cell (4 samples of its 4x4 mip, in the vertex
  shader), by the picture's area over the tile's (sin(e) deep).
- **Flat** (2.5-4 px): the body's average colour (no detail left to resolve).
- Its picture past its tile in the colour of the tile it lies over. Over a
  neighbour that changes nothing; past a field's edge it gives a soft edge. In
  its own lighter colour, a row's tops over the row behind made faint light
  lines along the rows.
- Blended from the plain sprite as premultiplied colours, so the gaps' share
  of ground is the same at every step (a first version mixed colour and
  coverage separately: +10 luma in the hand-over band).
- Team colours only: the fill's body colour recoloured as the texels are.

Tried and dropped: a flat tile average from the mesh switch down (uniform but
mustard: the meshes just above show bright bodies and dark seams); wider seam
filters (`seamBlur` 1.5 / 2: less beat, but the seams wash out well before the
meshes' crisp ones; default 1).

### Results (gold field, pitch .92, luma)

| zoom | before: mean / block SD | after |
|---|---|---|
| .041 (min) | 159.0 / 16.8 | 167.7 / 0 |
| .0625 | 163.6 / 20.7 | 167.7 / 0 |
| .1 | 162.3 / 8.6 | 167.7 / 0 |
| .15 | 162.9 / 11.4 | 167.1 / 2.3 (seams, B=4) |
| .25 (sprites) | 165.1 / 16.6 | 162.6 / 16.0 (seams, B=4) |
| .4 (meshes) | 160.5 | 160.5 |

Grey field: SD 9-10 -> 0 at far zooms, mean 118.4 -> 114.9 to near. Camera
slide (10 steps of .37 tile): pumping 0.5-1.6 -> 0 at .04-.1, block SD 0 on
every step. 16 px blocks at .15-.25: SD 0.7-3.5 (the seam grid's faint beat).

GPU (`gpuFrameMs`, whole-map views, vsync 120 Hz): fill within run noise of
off (6.5-8.3 ms both). Three ray inversions a fragment cost ~+1 ms before the
homography uniform and `dFdx`.

Tests: flat-gpu-renderer, lod-* (8), render-frame-stability pass.

### Remaining

- Middle meshes (6-10 px a tile), tilted camera: grey fields' rows alias into
  horizontal stripes (the seams under 4 MSAA samples).
- The seam grid's faint beat at .2-.25 (seams ~.8 px, a 1-pixel box).
- Field borders are cut per pixel at the tile edge, softened only by the
  sprite's own blur past its tile.
- Zoom .15-.25 in this scene: 64 fps (GPU ~16 ms) with or without the fill.
