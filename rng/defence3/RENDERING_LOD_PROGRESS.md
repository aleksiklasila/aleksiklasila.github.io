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
