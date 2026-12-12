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

### Remaining

- Void: a look that tells it from unseen ground (lines reverted).
- `_cmStructGpu` GPU spikes (0.1 ms one frame, 6-8 ms the next, same view).
- From before: pale middle-zoom units in 3D, 2D unit bars in the detailed tier
  only, label column uploads not O(changed).
